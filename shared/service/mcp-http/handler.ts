/**
 * The route of the MCP over HTTP (spec 0032, FR-001, FR-003, FR-007,
 * NFR-001 and NFR-003).
 *
 * `installMcpHttp(router, options)` registers `/mcp/:hash` on the service
 * router with `auth: "none"` in every method: the credential is the hash,
 * checked here. Each request goes through, in order:
 *
 * 1. the own failure limiter (`limiter.ts`): 429 with `Retry-After`;
 * 2. the hash (`token.ts`): a wrong, revoked or missing one answers 404 with
 *    the body of an unknown route and counts one failure;
 * 3. the method: only POST, otherwise 405 with `Allow: POST` (no session,
 *    so no GET stream and no DELETE);
 * 4. `Origin`: a value whose host differs from the request host answers 403
 *    (a web page cannot use a leaked URL through a browser);
 * 5. the body, read up to 1 MiB (413 above), and at most 8 requests at a
 *    time (the 9th gets 503 with `Retry-After: 5`);
 * 6. a new MCP server per request, built by `buildServer` with the stdio
 *    tools of the service edition run through `runner.ts`, plus the tools of
 *    `tools.ts` (the Docker ones only while `dockerEnabled()` is true), on the
 *    stateless Streamable HTTP transport of the SDK.
 *
 * A `tools/call` turns the idle timeout of its connection off, so a long
 * install is not cut, and writes one `mcp_tool` event (tool, isError,
 * duration_ms) to the service log, never its arguments. The access log
 * already masks the path as `/mcp/***` (`log.ts`).
 */
import type { Database } from "bun:sqlite";
import type { Server } from "bun";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { EditionId } from "../../core/app/edition.ts";
import { buildServer } from "../../core/mcp/server.ts";
import type { ServiceLog } from "../log.ts";
import { HTTP_METHODS, jsonError, MAX_BODY_BYTES, readBody, type RouteContext, type Router, type WebSocketData } from "../router.ts";
import type { DockerClient } from "../sources/docker.ts";
import type { Executor, LiveSource } from "../api/runtime.ts";
import { clientIp, ownHosts } from "../auth/rate-limit.ts";
import { McpFailureLimiter } from "./limiter.ts";
import { callContext, operationRunner } from "./runner.ts";
import { touchLastUsed, verifyMcpHash } from "./token.ts";
import { registerServiceTools } from "./tools.ts";

/** Path of the route; `:hash` is the credential. */
export const MCP_ROUTE = "/mcp/:hash";

/** Requests handled at the same time. */
export const MCP_MAX_CONCURRENT = 8;

/** What the route needs from the service. */
export interface McpHttpOptions {
  /** Edition of the service: the tools are its stdio tools. */
  edition: EditionId;
  db(): Database;
  /** Current time in ms. */
  now?: () => number;
  log?: ServiceLog;
  live: LiveSource;
  docker(): DockerClient;
  /** Read on every request (spec 0030). */
  dockerEnabled(): boolean;
  executor: Executor;
  /** Interval of notifications/progress, in ms (15 s). */
  progressMs?: number;
  maxConcurrent?: number;
  /** Topic hub of the API, when installed. */
  hub?: { publish(topic: string, data: unknown): void };
  /** Turns the idle timeout of one request off; `server.timeout(request, 0)` by default. */
  disableIdleTimeout?: (server: Server<WebSocketData>, request: Request) => void;
}

export interface McpHttpHandle {
  /** Stops answering: the route then behaves as an unknown hash. */
  dispose(): void;
}

interface State {
  options: McpHttpOptions;
  now: () => number;
  limiter: McpFailureLimiter;
  active: number;
}

const states = new WeakMap<Router, State>();

const NOT_FOUND = () => jsonError(404, "not_found", "Not found.");

/** True when the body holds a tools/call (alone or in a batch). */
function hasToolCall(body: unknown): boolean {
  const list = Array.isArray(body) ? body : [body];
  return list.some((m) => m && typeof m === "object" && (m as { method?: unknown }).method === "tools/call");
}

/** Host of an Origin header, or undefined when it is not a URL. */
function originHost(origin: string): string | undefined {
  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return undefined;
  }
}

/** Answers one request to `/mcp/:hash`. */
export async function handleMcp(ctx: RouteContext, state: State | undefined): Promise<Response> {
  if (!state) return NOT_FOUND();
  const { options } = state;
  const { request } = ctx;
  const ip = clientIp(request, ctx.ip);
  const wait = state.limiter.retryAfter(ip);
  if (wait > 0) return jsonError(429, "too_many_attempts", "Too many failed attempts from this address. Try again later.", { "Retry-After": String(wait) });

  const db = options.db();
  const row = verifyMcpHash(ctx.params.hash ?? "", db);
  if (!row) {
    state.limiter.fail(ip);
    return NOT_FOUND();
  }
  if (request.method !== "POST") return jsonError(405, "method_not_allowed", "Method not allowed.", { Allow: "POST" });
  const origin = request.headers.get("origin");
  // Behind Tailscale Serve the origin is the name in the tailnet (spec 0054).
  if (origin !== null && !ownHosts(request, ctx.ip).includes(originHost(origin) ?? "")) {
    return jsonError(403, "cross_origin", "Cross-origin request refused.");
  }
  const bytes = await readBody(request, MAX_BODY_BYTES);
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return Response.json({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error: the body is not JSON." }, id: null }, { status: 400 });
  }
  if (state.active >= (options.maxConcurrent ?? MCP_MAX_CONCURRENT)) {
    return jsonError(503, "busy", "Too many MCP requests at the same time. Try again in a few seconds.", { "Retry-After": "5" });
  }
  state.active++;
  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      state.active--;
    }
  };
  try {
    touchLastUsed(db, row, state.now());
    if (hasToolCall(body) && ctx.server) (options.disableIdleTimeout ?? ((server, req) => server.timeout(req, 0)))(ctx.server, request);
    const { server } = buildServer({
      defaultEdition: options.edition,
      runCli: operationRunner({ edition: options.edition, db: options.db, now: state.now, log: options.log, executor: options.executor, progressMs: options.progressMs, hub: options.hub }),
      dockerTools: options.dockerEnabled() ? "actions" : "none",
      extraTools: (r) => registerServiceTools(r, { db: options.db, now: state.now, live: options.live, docker: options.docker }, { docker: options.dockerEnabled() }),
      wrapTool: async (name, run, extra) => {
        const meta = (extra as { _meta?: { progressToken?: string | number }; sendNotification?: unknown } | undefined) ?? {};
        const started = performance.now();
        let isError = true;
        try {
          const result = await callContext.run({ ip, progressToken: meta._meta?.progressToken, sendNotification: meta.sendNotification as never }, run);
          isError = (result as { isError?: boolean } | undefined)?.isError === true;
          return result;
        } finally {
          options.log?.write({ event: "mcp_tool", tool: name, isError, duration_ms: Math.round(performance.now() - started), ip });
        }
      },
    });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody: body });
    const close = () => {
      release();
      void server.close().catch(() => {});
    };
    if (!response.body) {
      close();
      return response;
    }
    // Free the slot when the answer (JSON or event stream) has been sent or dropped.
    const relay = new TransformStream<Uint8Array, Uint8Array>({ flush: close });
    response.body.pipeTo(relay.writable).catch(close);
    return new Response(relay.readable, { status: response.status, statusText: response.statusText, headers: response.headers });
  } catch (error) {
    release();
    throw error;
  }
}

/** Registers the MCP route on the router (once) and points it at these options. */
export function installMcpHttp(router: Router, options: McpHttpOptions): McpHttpHandle {
  const now = options.now ?? Date.now;
  const state: State = { options, now, limiter: new McpFailureLimiter(now), active: 0 };
  states.set(router, state);
  if (!router.has("POST", MCP_ROUTE)) {
    for (const method of HTTP_METHODS) {
      router.registerRoute({ method, path: MCP_ROUTE, auth: "none", handler: (ctx) => handleMcp(ctx, states.get(router)) });
    }
  }
  return {
    dispose() {
      if (states.get(router) === state) states.delete(router);
    },
  };
}
