/**
 * HTTP API of the service (spec 0031): registration of every route.
 *
 * `installApi` registers the declared routes of the running edition on the
 * router of spec 0029, all with the rule `session-or-key` (the guard of spec
 * 0030 decides), plus the WebSocket `/api/v1/live`, the SSE stream
 * `/api/v1/events` and `/api/v1/openapi.json`. Each handler runs inside a
 * wrapper that checks the query against the zod schema (400 `usage` with
 * `details.field`), wraps the result in `{ ok: true, data }` and turns any
 * failure into the error envelope with its details. Routes already on the
 * router are kept, so a second start in the same process does not fail.
 *
 * Machine changes only go through `POST /api/v1/operations`, which runs the
 * registered SetupVibe commands of the closed catalog; no route builds a
 * shell command. The addition of a Proxmox connection (spec 0090) has its own
 * route because its secret cannot be stored with an operation, and so do the
 * values and the keys of Ansible (spec 0109) and the Tailscale credential
 * (spec 0117).
 */
import type { Database } from "bun:sqlite";
import { withEdition, type EditionId } from "../../core/app/edition.ts";
import { dockerAccessEnabled, onCycle } from "../collector.ts";
import { serviceDb } from "../db.ts";
import type { ServiceLog } from "../log.ts";
import { secure, type RouteContext, type Router } from "../router.ts";
import { DEFAULT_DOCKER_SOCKET, DockerClient } from "../sources/docker.ts";
import { apiError, toErrorResponse } from "./errors.ts";
import { LiveHub, liveRoutes, SamplerLive } from "./live.ts";
import { buildOpenApi } from "./openapi.ts";
import { operationRoutes, stopOperations } from "./operations/index.ts";
import { spawnExecutor } from "./operations/runner.ts";
import { pruneOperations } from "./operations/store.ts";
import { ansibleRoutes } from "./routes/ansible.ts";
import { dockerRoutes } from "./routes/docker.ts";
import { proxmoxRoutes } from "./routes/proxmox.ts";
import { tailscaleNetworkRoutes } from "./routes/tailscale.ts";
import { machinesRoutes } from "./routes/machines.ts";
import { migrationRoutes } from "./routes/migration.ts";
import { modulesData, moduleRoutes } from "./routes/modules.ts";
import { statsRoutes } from "./routes/stats.ts";
import { refreshInstalled, refreshUpdate, systemRoutes } from "./routes/system.ts";
import { manifest } from "../../core/app/manifest.ts";
import { writeServiceRuntime } from "../installed.ts";
import { Answer, type ApiRoute, type ApiRuntime, type Executor, type LiveSource } from "./runtime.ts";
import { z } from "zod";

export type { ApiRoute, ApiRuntime } from "./runtime.ts";

/** Period of the background update check of the running service (the cache of checkForUpdate lasts 6 hours). */
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;

/** Shorter retry interval when a background update check failed offline (spec 0068). */
export const OFFLINE_RETRY_MS = 5 * 60 * 1000;

/** Period of the probe of the executable on disk (spec 0038); it creates a process only when the file changed. */
export const INSTALLED_CHECK_MS = 60_000;

/** Module summary of the TUI Home and the web (spec 0033). */
async function overviewData(edition: EditionId): Promise<unknown> {
  const { overview } = await import("../../overview.ts");
  // overview() takes a machine snapshot, not the edition: it reads the edition of the context.
  return withEdition(edition, () => overview());
}

const overviewRoute: ApiRoute = {
  method: "GET",
  path: "/api/v1/overview",
  summary: "Summary of each module and the next step, as the TUI Home shows them.",
  tag: "modules",
  data: z.record(z.string(), z.unknown()),
  handler: ({ runtime }) => overviewData(runtime.edition),
};

/** Edition test of a route; an edition that is not registered (bare tests) keeps only the routes without one. */
function availableIn(route: ApiRoute, edition: EditionId): boolean {
  try {
    return route.available!(edition);
  } catch {
    return false;
  }
}

/**
 * Declared routes of an edition, the live ones included (spec 0050: the
 * OpenAPI document is built from them with or without a running service);
 * `hub` is read only when a live route answers.
 */
export function editionRoutes(edition: EditionId, hub: () => LiveHub = () => {
  throw new Error("No live hub: the routes were built for the OpenAPI document only.");
}): ApiRoute[] {
  return [...apiRoutes(), ...liveRoutes(hub)].filter((r) => !r.available || availableIn(r, edition));
}

/** Every declared route (before the edition filter). */
export function apiRoutes(): ApiRoute[] {
  return [...systemRoutes, ...moduleRoutes, ...migrationRoutes, overviewRoute, ...statsRoutes, ...dockerRoutes, ...proxmoxRoutes, ...ansibleRoutes, ...tailscaleNetworkRoutes, ...machinesRoutes, ...operationRoutes];
}

export interface InstallApiOptions {
  router: Router;
  edition: EditionId;
  db?: Database | (() => Database);
  log?: ServiceLog;
  live?: LiveSource;
  executor?: Executor;
  dockerSocket?: string;
  dockerEnabled?: () => boolean;
  now?: () => number;
  /** Live stats period (LiveSampler). Default 2000 ms. */
  statsMs?: number;
  keepaliveMs?: number;
  revalidateMs?: number;
  maxClients?: number;
  /**
   * Refresh the update state of GET /system through the network at start and every 6 hours, probe the
   * executable on disk at start and every minute, and write state/service-runtime.json (the real service; off in tests).
   */
  checkUpdates?: boolean;
}

export interface ApiHandle {
  runtime: ApiRuntime;
  routes: ApiRoute[];
  hub: LiveHub;
  /** Modules of the edition with their read routes. */
  modules(): Array<{ id: string; title: string; route: string; access: "session-or-key" | "session" }>;
  /** Starts the live sources (stats, cycle topics, credential check). */
  start(): void;
  stop(): void;
}

/** Wraps a declared route into a router handler. */
function handlerOf(route: ApiRoute, runtime: ApiRuntime) {
  return async (ctx: RouteContext): Promise<Response> => {
    try {
      let query: Record<string, unknown> = {};
      if (route.query) {
        const raw = Object.fromEntries(ctx.url.searchParams);
        const parsed = route.query.safeParse(raw);
        if (!parsed.success) {
          const field = String(parsed.error.issues[0]?.path[0] ?? "query");
          throw apiError("usage", `Invalid query parameter: ${field}.`, { field });
        }
        query = parsed.data as Record<string, unknown>;
      }
      const result = await route.handler({ ctx, runtime, query, params: ctx.params });
      if (result instanceof Response) return result;
      const status = result instanceof Answer ? result.status : route.success ?? 200;
      const data = result instanceof Answer ? result.data : result;
      return new Response(JSON.stringify({ ok: true, data }), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}

/** Registers the API of an edition on a router. */
export function installApi(options: InstallApiOptions): ApiHandle {
  const { router, edition } = options;
  let client: DockerClient | undefined;
  const socket = options.dockerSocket ?? DEFAULT_DOCKER_SOCKET;
  let hub!: LiveHub;
  const runtime: ApiRuntime = {
    edition,
    router,
    db: () => {
      const db = typeof options.db === "function" ? options.db() : options.db ?? serviceDb();
      if (!db) throw apiError("generic_error", "The service database is not open.");
      return db;
    },
    log: options.log,
    now: options.now ?? Date.now,
    live: options.live ?? new SamplerLive(options.statsMs),
    docker: () => (client ??= new DockerClient(socket)),
    dockerEnabled: options.dockerEnabled ?? dockerAccessEnabled,
    executor: options.executor ?? spawnExecutor,
    hub: { publish: (topic, data) => hub.publish(topic, data) },
  };
  hub = new LiveHub({ router, runtime, keepaliveMs: options.keepaliveMs, revalidateMs: options.revalidateMs, maxClients: options.maxClients, overview: () => overviewData(edition) });
  const routes = editionRoutes(edition, () => hub);
  for (const route of routes) {
    if (router.has(route.method, route.path)) continue;
    router.registerRoute({ method: route.method, path: route.path, auth: "session-or-key", handler: handlerOf(route, runtime), maxBody: route.maxBody, binaryBody: route.binaryBody });
  }
  if (!router.has("GET", "/api/v1/openapi.json")) {
    let document: unknown;
    router.registerRoute({
      method: "GET",
      path: "/api/v1/openapi.json",
      auth: "session-or-key",
      handler: () => secure(new Response(JSON.stringify((document ??= buildOpenApi(routes, edition, router))), { headers: { "Content-Type": "application/json; charset=utf-8" } })),
    });
  }
  if (!router.routes().some((r) => r.method === "WS" && r.path === "/api/v1/live")) router.upgradeWebSocket("/api/v1/live", "session-or-key", hub.websocket());
  const stops: Array<() => void> = [];
  return {
    runtime,
    routes,
    hub,
    modules: () => modulesData(edition),
    start() {
      hub.start();
      if (options.checkUpdates) {
        let updateTimer: ReturnType<typeof setTimeout> | undefined;
        let stopped = false;
        const runUpdateCheck = (force: boolean) => {
          void refreshUpdate({ force }).then((status) => {
            if (stopped) return;
            const delay = !status || status.source === "offline" ? OFFLINE_RETRY_MS : UPDATE_CHECK_MS;
            updateTimer = setTimeout(() => runUpdateCheck(true), delay);
            updateTimer.unref?.();
          });
        };
        runUpdateCheck(false);
        stops.push(() => {
          stopped = true;
          if (updateTimer) clearTimeout(updateTimer);
        });
        // Spec 0038: the registry the TUI reads and the probe of the executable on disk.
        writeServiceRuntime({ pid: process.pid, version: manifest.version, executable: process.execPath, edition, startedAt: new Date().toISOString() });
        void refreshInstalled(edition);
        const probeTimer = setInterval(() => void refreshInstalled(edition), INSTALLED_CHECK_MS);
        probeTimer.unref?.();
        stops.push(() => clearInterval(probeTimer));
      }
      stops.push(onCycle(() => {
        try {
          pruneOperations(runtime.db(), runtime.now());
        } catch {
          // The database is closing.
        }
      }));
    },
    stop() {
      for (const stop of stops.splice(0)) stop();
      hub.stop();
      stopOperations(runtime);
    },
  };
}
