/**
 * Real time of the API (spec 0031, FR-008, NFR-002 and NFR-003).
 *
 * One hub of topics feeds two transports:
 *
 * - WebSocket `/api/v1/live`: the client sends
 *   `{ type: "subscribe" | "unsubscribe", topics: [...] }` (`channels` is
 *   accepted too, the name the web of spec 0033 uses) and receives
 *   `{ topic, channel, at, data }`.
 * - SSE `GET /api/v1/events?topics=stats,operations`: starts with
 *   `retry: 5000`, sends `event: <topic>` and `data: <same message>`, and a
 *   `: keepalive` comment after 15 s without traffic.
 *
 * Topics: `stats` (each LiveSampler reading, every 2 s), `docker` (each
 * collector cycle, only with the Docker access on), `operations` (each
 * event of an operation, then its final status and result) and `overview`
 * (module summary of shared/overview.ts at each cycle). At most 32 clients
 * share both transports (503 `too_many_clients` before the upgrade or the
 * stream); a client with more than 1 MiB waiting loses `stats` messages
 * until it catches up. Every 5 s the guard of spec 0030 checks each
 * client's credential again; a client whose session or key stopped working
 * is closed with 4401 (the stream simply ends for SSE). A session upgrade
 * whose Origin is another host is refused with 403 `cross_origin`.
 */
import type { ServerWebSocket } from "bun";
import { onCycle } from "../collector.ts";
import type { CycleData } from "../types.ts";
import type { RouteContext, Router, WebSocketData } from "../router.ts";
import { apiError, errorResponse } from "./errors.ts";
import { ownHosts } from "../auth/rate-limit.ts";
import type { ApiRoute, ApiRuntime, LiveSource, MeasuredReading } from "./runtime.ts";
import { liveData } from "./routes/stats.ts";
import { LiveSampler } from "../../system/live.ts";

export const TOPICS = ["stats", "docker", "operations", "overview"] as const;
export type Topic = (typeof TOPICS)[number];

export const MAX_CLIENTS = 32;
export const STATS_MS = 2000;
export const KEEPALIVE_MS = 15_000;
export const REVALIDATE_MS = 5000;
/** Buffered bytes above which `stats` messages are dropped for a client. */
export const BACKPRESSURE_BYTES = 1024 * 1024;
/** Close codes of the WebSocket. */
export const CLOSE_REVOKED = 4401;
export const CLOSE_TOO_MANY = 1013;

/** Live source of the service: one LiveSampler read every `ms`. */
export class SamplerLive implements LiveSource {
  private sampler?: LiveSampler;
  private timer?: ReturnType<typeof setInterval>;
  private reading?: MeasuredReading;
  private readonly listeners = new Set<(reading: MeasuredReading) => void>();

  constructor(private readonly ms = STATS_MS) {}

  latest() {
    return this.reading;
  }

  onReading(listener: (reading: MeasuredReading) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  start() {
    if (this.timer) return;
    this.sampler = new LiveSampler();
    this.timer = setInterval(() => {
      try {
        this.reading = { ...this.sampler!.tick(), measuredAt: Date.now() };
      } catch {
        return;
      }
      for (const listener of this.listeners) listener(this.reading);
    }, this.ms);
    this.timer.unref?.();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}

interface Client {
  kind: "ws" | "sse";
  topics: Set<Topic>;
  ip: string;
  headers: Record<string, string>;
  url: string;
  /** Sends one message; `droppable` messages give way under backpressure. */
  send(message: string, topic: Topic, droppable: boolean): void;
  close(code: number, reason: string): void;
}

/** Names of the topics in a list, or the bad name. */
function parseTopics(value: unknown): { topics: Topic[] } | { bad: string } {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",").map((t) => t.trim()).filter(Boolean) : [];
  for (const topic of list) if (!TOPICS.includes(topic as Topic)) return { bad: String(topic) };
  return { topics: list as Topic[] };
}

/** Host of an Origin header, or "" when it is not a URL. */
function originHost(origin: string): string {
  try {
    return origin === "null" ? "" : new URL(origin).host.toLowerCase();
  } catch {
    return "";
  }
}

export interface LiveHubOptions {
  router: Router;
  runtime: ApiRuntime;
  maxClients?: number;
  keepaliveMs?: number;
  revalidateMs?: number;
  /** Module summary for the `overview` topic. */
  overview?: () => unknown;
}

/** Topics, clients and the two transports. */
export class LiveHub {
  private readonly clients = new Set<Client>();
  private readonly sockets = new Map<ServerWebSocket<WebSocketData>, Client>();
  private readonly stops: Array<() => void> = [];
  private readonly maxClients: number;
  private readonly keepaliveMs: number;
  private readonly revalidateMs: number;

  constructor(private readonly options: LiveHubOptions) {
    this.maxClients = options.maxClients ?? MAX_CLIENTS;
    this.keepaliveMs = options.keepaliveMs ?? KEEPALIVE_MS;
    this.revalidateMs = options.revalidateMs ?? REVALIDATE_MS;
  }

  /** Connected clients of both transports. */
  count(): number {
    return this.clients.size;
  }

  /** Sends a message of a topic to every client that subscribed to it. */
  publish(topic: string, data: unknown): void {
    if (!TOPICS.includes(topic as Topic)) return;
    const message = JSON.stringify({ topic, channel: topic, at: new Date().toISOString(), data });
    for (const client of this.clients) if (client.topics.has(topic as Topic)) client.send(message, topic as Topic, topic === "stats");
  }

  /** Starts the sources of the topics and the credential check. */
  start(): void {
    const { runtime } = this.options;
    runtime.live.start();
    this.stops.push(runtime.live.onReading((reading) => this.publish("stats", liveData(reading))));
    this.stops.push(onCycle((cycle: CycleData) => {
      if (cycle.docker && runtime.dockerEnabled()) this.publish("docker", { at: new Date(cycle.ts * 1000).toISOString(), docker: cycle.docker, containers: cycle.containers ?? [] });
      void this.overview().then((data) => data !== undefined && this.publish("overview", data));
    }));
    const timer = setInterval(() => void this.revalidate(), this.revalidateMs);
    timer.unref?.();
    this.stops.push(() => clearInterval(timer));
    this.stops.push(() => runtime.live.stop());
  }

  /** Stops the sources and closes every client. */
  stop(): void {
    for (const stop of this.stops.splice(0)) stop();
    for (const client of [...this.clients]) client.close(1001, "Service stopping.");
    this.clients.clear();
    this.sockets.clear();
  }

  private async overview(): Promise<unknown> {
    try {
      return await this.options.overview?.();
    } catch {
      return undefined;
    }
  }

  /** Checks every client's credential again with the guard; closes those that no longer pass. */
  async revalidate(): Promise<void> {
    for (const client of [...this.clients]) {
      const request = new Request(client.url, { headers: client.headers });
      const ctx: RouteContext = { request, url: new URL(client.url), params: {}, ip: client.ip, auth: "session-or-key" };
      let ok = false;
      try {
        ok = (await this.options.router.checkAuth("session-or-key", ctx)).ok;
      } catch {
        ok = false;
      }
      if (!ok) client.close(CLOSE_REVOKED, "Credential no longer valid.");
    }
  }

  /** First message of a topic right after subscribing, when there is one. */
  private async greet(client: Client, topics: Topic[]): Promise<void> {
    const reading = this.options.runtime.live.latest();
    if (topics.includes("stats") && reading) client.send(JSON.stringify({ topic: "stats", channel: "stats", at: new Date().toISOString(), data: liveData(reading) }), "stats", true);
    if (topics.includes("overview")) {
      const data = await this.overview();
      if (data !== undefined) client.send(JSON.stringify({ topic: "overview", channel: "overview", at: new Date().toISOString(), data }), "overview", false);
    }
  }

  /** WebSocket handlers registered on the router. */
  websocket() {
    return {
      beforeUpgrade: (ctx: RouteContext): Response | undefined => {
        const principal = ctx.principal as { kind?: string } | undefined;
        const origin = ctx.request.headers.get("origin");
        if (principal?.kind === "session" && origin !== null) {
          // Behind Tailscale Serve the origin is the name in the tailnet (spec 0054).
          if (!ownHosts(ctx.request, ctx.ip).includes(originHost(origin))) return errorResponse(403, "cross_origin", "Requests from another origin cannot open the live channel.");
        }
        if (this.clients.size >= this.maxClients) return errorResponse(503, "too_many_clients", `The service already serves ${this.maxClients} live clients.`);
        return undefined;
      },
      open: (ws: ServerWebSocket<WebSocketData>) => {
        const client: Client = {
          kind: "ws",
          topics: new Set(),
          ip: ws.data.ip,
          headers: ws.data.headers ?? {},
          url: `http://${ws.data.headers?.host ?? "localhost"}/api/v1/live`,
          send: (message, _topic, droppable) => {
            if (droppable && ws.getBufferedAmount() > BACKPRESSURE_BYTES) return;
            ws.send(message);
          },
          close: (code, reason) => {
            this.forget(client);
            try {
              ws.close(code, reason);
            } catch {
              // Already closed.
            }
          },
        };
        if (this.clients.size >= this.maxClients) {
          client.close(CLOSE_TOO_MANY, "Too many live clients.");
          return;
        }
        this.clients.add(client);
        this.sockets.set(ws, client);
      },
      message: (ws: ServerWebSocket<WebSocketData>, raw: string | Buffer) => {
        const client = this.sockets.get(ws);
        if (!client) return;
        let message: { type?: unknown; topics?: unknown; channels?: unknown };
        try {
          message = JSON.parse(String(raw));
        } catch {
          ws.send(JSON.stringify({ topic: "error", error: { code: "usage", message: "Send JSON messages." } }));
          return;
        }
        const parsed = parseTopics(message.topics ?? message.channels);
        if ("bad" in parsed || (message.type !== "subscribe" && message.type !== "unsubscribe")) {
          ws.send(JSON.stringify({ topic: "error", error: { code: "usage", message: `Messages are subscribe or unsubscribe with topics among ${TOPICS.join(", ")}.` } }));
          return;
        }
        if (message.type === "subscribe") {
          for (const topic of parsed.topics) client.topics.add(topic);
          void this.greet(client, parsed.topics);
        } else for (const topic of parsed.topics) client.topics.delete(topic);
      },
      close: (ws: ServerWebSocket<WebSocketData>) => {
        const client = this.sockets.get(ws);
        if (client) this.forget(client);
      },
    };
  }

  private forget(client: Client): void {
    this.clients.delete(client);
    for (const [ws, c] of this.sockets) if (c === client) this.sockets.delete(ws);
  }

  /** SSE stream for one request. */
  events(ctx: RouteContext): Response {
    const parsed = parseTopics(ctx.url.searchParams.get("topics") ?? "stats,operations");
    if ("bad" in parsed) throw apiError("usage", `Unknown topic: ${parsed.bad}.`, { field: "topics", accepted: [...TOPICS] });
    if (this.clients.size >= this.maxClients) throw apiError("too_many_clients", `The service already serves ${this.maxClients} live clients.`);
    // A stream lives longer than the idle limit of Bun.serve.
    ctx.server?.timeout(ctx.request, 0);
    const encoder = new TextEncoder();
    const headers: Record<string, string> = {};
    for (const name of ["cookie", "authorization", "origin", "host"]) {
      const value = ctx.request.headers.get(name);
      if (value !== null) headers[name] = value;
    }
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    let keepalive: ReturnType<typeof setInterval> | undefined;
    let last = Date.now();
    const client: Client = {
      kind: "sse",
      topics: new Set(parsed.topics),
      ip: ctx.ip,
      headers,
      url: ctx.url.href,
      send: (message, topic, droppable) => {
        if (droppable && (controller.desiredSize ?? 0) <= 0) return;
        last = Date.now();
        try {
          controller.enqueue(encoder.encode(`event: ${topic}\ndata: ${message}\n\n`));
        } catch {
          this.forget(client);
        }
      },
      close: () => {
        this.forget(client);
        if (keepalive) clearInterval(keepalive);
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      },
    };
    const stream = new ReadableStream<Uint8Array>(
      {
        start: (c) => {
          controller = c;
          c.enqueue(encoder.encode("retry: 5000\n\n"));
          this.clients.add(client);
          keepalive = setInterval(() => {
            if (Date.now() - last < this.keepaliveMs) return;
            last = Date.now();
            try {
              c.enqueue(encoder.encode(": keepalive\n\n"));
            } catch {
              client.close(1000, "");
            }
          }, Math.max(10, Math.floor(this.keepaliveMs / 2)));
          keepalive.unref?.();
          void this.greet(client, parsed.topics);
        },
        cancel: () => {
          this.forget(client);
          if (keepalive) clearInterval(keepalive);
        },
      },
      { highWaterMark: BACKPRESSURE_BYTES, size: (chunk) => chunk?.byteLength ?? 0 },
    );
    return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream; charset=utf-8", Connection: "keep-alive" } });
  }
}

/** Route of the SSE stream; the hub is looked up per request. */
export function liveRoutes(hub: () => LiveHub): ApiRoute[] {
  return [
    {
      method: "GET",
      path: "/api/v1/events",
      summary: "Server-sent events of the topics stats, docker, operations and overview.",
      tag: "live",
      raw: "text/event-stream",
      errors: [400, 503],
      handler: ({ ctx }) => hub().events(ctx),
    },
  ];
}
