/**
 * The SetupVibe service process (spec 0029, FR-001 and FR-002).
 *
 * `startService()` takes `service.lock`, opens the service log and
 * `service.db`, starts `Bun.serve` on `service.host:service.port` (default
 * 0.0.0.0:7373, the options win over the keys), starts the collector and,
 * with `handleSignals`, stops cleanly on SIGTERM or SIGINT: the collector
 * finishes or drops its cycle, the server stops accepting connections, the
 * database checkpoints and closes, and the lock is removed.
 *
 * Startup errors carry their exit code and always release the lock: LOCKED
 * (30) when another live process holds `service.lock`, NETWORK_OR_API (5)
 * when the port does not open, CONFIG (3) for an invalid key or a newer or
 * corrupted database. `GET /healthz` answers without authentication and
 * without version, edition, host name or path. Unless `auth: false`,
 * `installAuth` (spec 0030) adds the setup, session and settings routes,
 * the guard and the setup code before the server opens the port. Unless
 * `mcp: false`, `installMcpHttp` (spec 0032) adds `/mcp/:hash`.
 *
 * Once the port is open, the host and the port it listens on go into
 * `service.lock` after the PID (spec 0043, FR-001), so `service status`,
 * `service url` and `service mcp-url` show the address in use, which a
 * `--host` or `--port` may have changed, through `effectiveServiceAddress()`.
 */
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { definitionOf, getPath, readSettings } from "../core/config/settings.ts";
import { processAlive } from "../state/lock.ts";
import { ensureStateDirs, statePath } from "../state/store.ts";
import { Collector, type CollectorOptions } from "./collector.ts";
import { openServiceDb, setServiceDb } from "./db.ts";
import { openServiceLog, type ServiceLog } from "./log.ts";
import { defaultRouter, jsonError, jsonOk, Router, secure, type WebSocketData } from "./router.ts";
import { serveWeb } from "./web/serve.ts";
import { parseDirectories } from "./sources/sizes.ts";
import { installAuth, type AuthHandle, type InstallAuthOptions } from "./auth/index.ts";
import { installApi, type ApiHandle, type InstallApiOptions } from "./api/routes.ts";
import { markInterrupted } from "./api/operations/store.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { installMcpHttp, type McpHttpHandle, type McpHttpOptions } from "./mcp-http/handler.ts";
import { SamplerLive } from "./api/live.ts";
import { spawnExecutor } from "./api/operations/runner.ts";
import { DockerClient } from "./sources/docker.ts";
import { dockerLogsMaxMb } from "../docker/log-history.ts";
import { dockerAccessEnabled } from "./auth/index.ts";

/** Default address of the service. */
export const DEFAULT_SERVICE_HOST = "0.0.0.0";
export const DEFAULT_SERVICE_PORT = 7373;

/** Bun has no limit of its own: the router compares the Content-Length with the limit of the route, and `readBody` counts the bytes of a body without one. An upload is passed on in pieces (spec 0104). */
const BUN_BODY_LIMIT = Number.MAX_SAFE_INTEGER;

export interface ServiceAddress {
  host: string;
  port: number;
}

function checked(key: string, value: unknown): unknown {
  const problem = definitionOf(key)?.validate?.(value);
  if (problem) throw new AppError(ExitCode.CONFIG, problem, { key });
  return value;
}

/**
 * Address of the service: options first, then `service.host` and
 * `service.port`, then 0.0.0.0:7373.
 *
 * @throws AppError CONFIG for an invalid host or port
 */
export function serviceAddress(overrides: { host?: string; port?: number | string } = {}): ServiceAddress {
  const settings = readSettings();
  const host = overrides.host ?? getPath(settings, "service.host") ?? DEFAULT_SERVICE_HOST;
  const rawPort = overrides.port ?? getPath(settings, "service.port") ?? DEFAULT_SERVICE_PORT;
  const port = typeof rawPort === "string" ? Number(rawPort) : rawPort;
  return { host: checked("service.host", host) as string, port: checked("service.port", port) as number };
}

/** Absolute directories of `service.directories`. @throws AppError CONFIG for a relative path */
export function serviceDirectories(): string[] {
  const value = getPath(readSettings(), "service.directories") ?? "";
  checked("service.directories", value);
  return parseDirectories(value);
}

/** Path of the service lock. */
export function serviceLockPath(): string {
  return statePath("service.lock");
}

/**
 * `service.lock` holds the PID of the service on the first line and, once
 * the server listens, the host and the port on the next two (spec 0043,
 * FR-001). An older reader takes the PID with parseInt and ignores the rest.
 */
function readLock(): { pid: number; host?: string; port?: number } | undefined {
  try {
    const [pidLine, host, portLine] = readFileSync(serviceLockPath(), "utf8").split("\n").map((line) => line.trim());
    const pid = Number.parseInt(pidLine ?? "", 10);
    if (!pid || !processAlive(pid)) return undefined;
    const port = Number(portLine);
    return host && Number.isInteger(port) && port > 0 && port < 65536 ? { pid, host, port } : { pid };
  } catch {
    return undefined;
  }
}

/** PID of the live process holding `service.lock`, or undefined. */
export function serviceLockOwner(): number | undefined {
  return readLock()?.pid;
}

/** Address the live service listens on, read from `service.lock`; undefined when no service runs or it has not bound yet. */
export function runningServiceAddress(): (ServiceAddress & { pid: number }) | undefined {
  const lock = readLock();
  return lock?.host && lock.port ? { pid: lock.pid, host: lock.host, port: lock.port } : undefined;
}

/** Where a shown address comes from: the live service, or the settings when none runs. */
export type AddressSource = "running" | "settings";

/**
 * Address to show and to build URLs on (spec 0043, FR-001): the one the live
 * service listens on, which a --host or --port of `service run` may have
 * changed, or `serviceAddress()` from the settings when no service runs.
 */
export function effectiveServiceAddress(): { address: ServiceAddress; source: AddressSource } {
  const running = runningServiceAddress();
  return running ? { address: { host: running.host, port: running.port }, source: "running" } : { address: serviceAddress(), source: "settings" };
}

/** Records the bound address in `service.lock`, after the PID; only the owner writes. */
function recordLockAddress(host: string, port: number, pid = process.pid): void {
  try {
    const path = serviceLockPath();
    if (readFileSync(path, "utf8").split("\n")[0]?.trim() !== String(pid)) return;
    writeFileSync(path, `${pid}\n${host}\n${port}\n`, { mode: 0o600 });
  } catch {
    // The address is a convenience for the other commands; the service runs without it.
  }
}

/**
 * Takes `service.lock`; a lock left by a dead process is taken over.
 *
 * @returns the release function
 * @throws AppError LOCKED when a live process holds it
 */
export function acquireServiceLock(pid = process.pid): () => void {
  ensureStateDirs();
  const path = serviceLockPath();
  const owner = serviceLockOwner();
  if (owner && owner !== pid) throw new AppError(ExitCode.LOCKED, `Another SetupVibe service (PID ${owner}) holds ${path}.`, { pid: owner, path });
  writeFileSync(path, String(pid), { mode: 0o600 });
  return () => {
    try {
      if (existsSync(path) && readFileSync(path, "utf8").split("\n")[0]?.trim() === String(pid)) rmSync(path);
    } catch {
      // Already gone.
    }
  };
}

export interface ServiceOptions {
  host?: string;
  port?: number;
  /** Route table; the process router by default. */
  router?: Router;
  /** Stop on SIGTERM and SIGINT and resolve `done`. Default true. */
  handleSignals?: boolean;
  /** Collector settings, or false to run without a collector. */
  collector?: Partial<Omit<CollectorOptions, "db">> | false;
  log?: ServiceLog;
  /** Authentication settings (spec 0030), or false to run without the auth routes and guard. */
  auth?: Partial<Omit<InstallAuthOptions, "router" | "db" | "log">> | false;
  /** HTTP API settings (spec 0031), or false to run without the API routes. */
  api?: Partial<Omit<InstallApiOptions, "router" | "db" | "log">> | false;
  /** MCP over HTTP settings (spec 0032), or false to run without /mcp/; by default it reuses the API runtime. */
  mcp?: Partial<McpHttpOptions> | false;
  /** Path of service.db; statePath("service.db") by default. */
  dbPath?: string;
}

export interface ServiceHandle {
  host: string;
  port: number;
  /** Local address to reach the service, such as http://127.0.0.1:7373. */
  url: string;
  db: Database;
  collector?: Collector;
  /** Stops everything; safe to call twice. */
  stop(): Promise<void>;
  /** Resolves after `stop()` finishes, from a signal or a direct call. */
  done: Promise<void>;
}

function bindError(error: unknown, host: string, port: number): AppError {
  const code = (error as { code?: string }).code;
  const reason = code === "EADDRINUSE" ? "the port is in use" : code === "EADDRNOTAVAIL" ? "the address does not exist on this machine" : code === "EACCES" ? "permission denied" : (error as Error)?.message ?? String(error);
  return new AppError(ExitCode.NETWORK_OR_API, `Cannot listen on ${host}:${port}: ${reason}.`, { host, port, ...(code ? { reason: code } : {}) });
}

/**
 * Starts the service.
 *
 * @throws AppError LOCKED, NETWORK_OR_API or CONFIG; the lock is released before the error leaves
 */
export async function startService(options: ServiceOptions = {}): Promise<ServiceHandle> {
  const { host, port } = serviceAddress({ host: options.host, port: options.port });
  const router = options.router ?? defaultRouter;
  const directories = options.collector === false ? [] : options.collector?.directories ? undefined : serviceDirectories();
  const release = acquireServiceLock();
  let db: Database | undefined;
  let auth: AuthHandle | undefined;
  let api: ApiHandle | undefined;
  let mcp: McpHttpHandle | undefined;
  let ownLive: SamplerLive | undefined;
  let ready = false;
  try {
    const log = options.log ?? openServiceLog();
    db = openServiceDb(options.dbPath ? { path: options.dbPath } : {});
    setServiceDb(db);
    if (options.auth !== false) auth = installAuth({ router, db, log, ...options.auth });
    if (options.api !== false) {
      markInterrupted(db);
      const openDb = db;
      api = installApi({ router, log, edition: currentEditionId(), ...options.api, db: () => openDb });
    }
    if (options.mcp !== false) {
      // The MCP over HTTP reads the same runtime as the API: live readings, Docker switch, executor and hub.
      const runtime = api?.runtime;
      const openDb = db;
      const docker = new DockerClient();
      mcp = installMcpHttp(router, {
        edition: runtime?.edition ?? currentEditionId(),
        db: runtime ? () => runtime.db() : () => openDb,
        log,
        live: runtime?.live ?? (ownLive = new SamplerLive()),
        docker: runtime ? () => runtime.docker() : () => docker,
        dockerEnabled: runtime ? () => runtime.dockerEnabled() : dockerAccessEnabled,
        executor: runtime?.executor ?? spawnExecutor,
        ...(runtime ? { hub: runtime.hub } : {}),
        ...options.mcp,
      });
    }
    if (!router.has("GET", "/healthz")) {
      router.registerRoute({
        method: "GET",
        path: "/healthz",
        auth: "none",
        handler: () => (ready ? jsonOk({ status: "ok" }) : jsonError(503, "starting", "The service is starting.")),
      });
    }
    let server: ReturnType<typeof Bun.serve<WebSocketData>>;
    try {
      server = Bun.serve<WebSocketData>({
        hostname: host,
        port,
        maxRequestBodySize: BUN_BODY_LIMIT,
        development: false,
        async fetch(request, srv) {
          const started = performance.now();
          const ip = srv.requestIP(request)?.address ?? "";
          let response = await router.handle(request, srv, ip);
          const path = new URL(request.url).pathname;
          // The embedded web answers what the router does not know: its files and the routes of the application (spec 0033, FR-014).
          if (response?.status === 404 && (request.method === "GET" || request.method === "HEAD")) {
            const page = serveWeb(request);
            if (page && page.status !== 404) response = page;
          }
          log.write({ event: "http", method: request.method, path, code: response?.status ?? 101, ms: Math.round(performance.now() - started), ip });
          return response;
        },
        error() {
          return secure(jsonError(500, "internal_error", "Internal error."));
        },
        websocket: router.websocketHandler(),
      });
    } catch (error) {
      throw bindError(error, host, port);
    }
    const collector = options.collector === false
      ? undefined
      : new Collector({
          db,
          log,
          ...(directories ? { directories: () => directories } : {}),
          logHistory: { maxMb: dockerLogsMaxMb },
          ...options.collector,
        });
    collector?.start();
    api?.start();
    recordLockAddress(host, server.port ?? port);
    ready = true;
    log.write({ event: "start", message: `Service listening on ${host}:${server.port}.` });

    let resolveDone!: () => void;
    const done = new Promise<void>((resolve) => (resolveDone = resolve));
    let stopping: Promise<void> | undefined;
    const openDb = db;
    const onSignal = () => void handle.stop();
    const stop = () => {
      stopping ??= (async () => {
        ready = false;
        if (options.handleSignals !== false) {
          process.off("SIGTERM", onSignal);
          process.off("SIGINT", onSignal);
        }
        await collector?.stop();
        mcp?.dispose();
        ownLive?.stop();
        api?.stop();
        auth?.dispose();
        await server.stop(true);
        try {
          openDb.exec("PRAGMA wal_checkpoint(TRUNCATE)");
        } catch {
          // Closing still flushes the WAL.
        }
        openDb.close();
        setServiceDb(undefined);
        log.write({ event: "stop", message: "Service stopped." });
        release();
        resolveDone();
      })();
      return stopping;
    };
    const handle: ServiceHandle = {
      host,
      port: server.port ?? port,
      url: `http://${host === "0.0.0.0" ? "127.0.0.1" : host.includes(":") ? `[${host}]` : host}:${server.port}`,
      db,
      collector,
      stop,
      done,
    };
    if (options.handleSignals !== false) {
      process.on("SIGTERM", onSignal);
      process.on("SIGINT", onSignal);
    }
    return handle;
  } catch (error) {
    mcp?.dispose();
    ownLive?.stop();
    api?.stop();
    auth?.dispose();
    try {
      db?.close();
    } catch {
      // Already closed.
    }
    setServiceDb(undefined);
    release();
    throw error;
  }
}
