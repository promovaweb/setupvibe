/**
 * Fixture of the API tests (spec 0031): the real service of spec 0029 on an
 * ephemeral loopback port with a fresh SETUPVIBE_HOME, the API installed on
 * its own router, a fake authentication guard with the contract of spec 0030
 * (session cookie, `Authorization: Bearer svk_...`, API switch, origin check,
 * five failures per IP), a fake live source, a fake command executor and,
 * when asked, a Docker Engine answered on a temporary Unix socket.
 *
 * The fake guard stands in for `installAuth` of spec 0030 until it lands;
 * the decisions and codes are the ones of its section 10.
 */
import "../../../main.ts";
import type { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../../core/config/paths";
import type { EditionId } from "../../core/app/edition";
import { openServiceLog } from "../../service/log";
import { Router, type AuthDecision, type AuthGuard, type RouteContext } from "../../service/router";
import { startService, type ServiceHandle } from "../../service/server";
import type { LiveReading } from "../../system/live";
import { startFakeEngine, type FakeEngineOptions } from "./service-fakes";

export const SESSION_TOKEN = "sess-0031-token-abcdefghijklmnop";
export const SESSION_COOKIE = `setupvibe_session=${SESSION_TOKEN}`;
export const API_KEY = "svk_live0031_9f8e7d6c5b4a3210fedcba9876543210";
export const API_KEY_PREFIX = "svk_live0031";
export const KEY_DIGEST = "d1g3st0031d1g3st0031d1g3st0031d1g3st0031";

/** A port nobody listens on right now. */
export function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") });
  const port = probe.port!;
  probe.stop(true);
  return port;
}

/** Guard with the decisions of spec 0030, driven by the test. */
export class FakeGuard {
  account = true;
  apiEnabled = true;
  sessions = new Set([SESSION_TOKEN]);
  keys = new Map([[API_KEY, API_KEY_PREFIX]]);
  failures = new Map<string, number>();
  calls = 0;

  private refuse(status: 401 | 403 | 409 | 429, code: string, message: string, headers?: Record<string, string>): AuthDecision {
    return { ok: false, status, code, message, ...(headers ? { headers } : {}) };
  }

  guard: AuthGuard = (rule, ctx: RouteContext) => {
    this.calls++;
    if (rule === "first-run") return this.account ? this.refuse(409, "already_configured", "Configured.") : { ok: true };
    if (!this.account) return this.refuse(409, "setup_required", "Create the account first.");
    if ((this.failures.get(ctx.ip) ?? 0) >= 5) return this.refuse(429, "too_many_attempts", "Too many attempts.", { "Retry-After": "900" });
    const authorization = ctx.request.headers.get("authorization") ?? "";
    if (rule === "session-or-key" && authorization.startsWith("Bearer ")) {
      const prefix = this.keys.get(authorization.slice(7));
      if (!prefix) {
        this.failures.set(ctx.ip, (this.failures.get(ctx.ip) ?? 0) + 1);
        return this.refuse(401, "invalid_key", "Invalid API key.");
      }
      if (!this.apiEnabled) return this.refuse(403, "api_disabled", "The API is disabled.");
      return { ok: true, principal: { kind: "key", prefix } };
    }
    const cookie = ctx.request.headers.get("cookie") ?? "";
    const token = /(?:^|;\s*)setupvibe_session=([^;]+)/.exec(cookie)?.[1];
    if (!token || !this.sessions.has(token)) return this.refuse(401, "session_required", "Sign in first.");
    const origin = ctx.request.headers.get("origin");
    const writes = ctx.request.method !== "GET" || ctx.request.headers.get("upgrade")?.toLowerCase() === "websocket";
    if (writes && origin && new URL(origin).host !== ctx.url.host) return this.refuse(403, "cross_origin", "Cross-origin request refused.");
    return { ok: true, principal: { kind: "session", username: "luiz", sessionId: [...this.sessions].indexOf(token) + 1 } };
  };
}

/** Live readings pushed by the test. */
export class FakeLive {
  private reading?: LiveReading & { measuredAt: number };
  private listeners = new Set<(reading: LiveReading & { measuredAt: number }) => void>();
  started = false;
  latest() {
    return this.reading;
  }
  onReading(listener: (reading: LiveReading & { measuredAt: number }) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.started = false;
  }
  push(partial: Partial<LiveReading> = {}) {
    this.reading = { ...sampleReading(), ...partial, measuredAt: Date.now() };
    for (const listener of this.listeners) listener(this.reading);
  }
}

/** One complete live reading. */
export function sampleReading(): LiveReading {
  return {
    cpu: 12.5,
    perCore: [10, 15],
    memUsed: 4e9,
    memTotal: 8e9,
    swapUsed: 1e8,
    swapTotal: 2e9,
    load: [0.5, 0.4, 0.3],
    net: [{ name: "eth0", rxPerSec: 1000, txPerSec: 500, rxTotal: 1e6, txTotal: 5e5 }],
    disks: [{ name: "sda", readPerSec: 4096, writePerSec: 8192 }],
    temps: [{ name: "cpu", celsius: 45 }],
    processes: [{ pid: 1, name: "init", cpu: 0.1, mem: 0.1, rssKb: 1000 }],
    processCount: 120,
    uptimeSec: 3600,
    cpuHistory: [12.5],
    memHistory: [50],
  };
}

export interface FakeRun {
  argv: string[];
  signals: string[];
  /** What the API wrote to stdin (the stdin_secret of user create), when anything. */
  stdin?: string;
  /** The sudo password the API handed over on the sudo channel (spec 0036), when any. */
  sudo?: string;
}

export interface FakeScript {
  lines?: string[];
  exitCode?: number;
  /** Keeps the process alive until a signal arrives. */
  hang?: boolean;
  delayMs?: number;
}

/** Executor that records each argv and answers from a script. */
export class FakeExecutor {
  runs: FakeRun[] = [];
  script: (argv: string[]) => FakeScript = (argv) => {
    const dry = argv.includes("--dry-run");
    const envelope = { ok: true, command: argv.slice(1, -1).filter((a) => !a.startsWith("-")).join(" "), data: dry ? { dryRun: true, steps: [{ id: "step-1", description: "Install docker" }] } : { installed: ["docker"] } };
    return { lines: dry ? [JSON.stringify(envelope)] : [JSON.stringify({ event: "step", id: "step-1", status: "start" }), JSON.stringify({ event: "step", id: "step-1", status: "ok" }), JSON.stringify(envelope)], exitCode: 0 };
  };

  exec = (argv: string[], onLine: (line: string) => void, stdin?: string, sudo?: string) => {
    const run: FakeRun = { argv, signals: [], ...(stdin !== undefined ? { stdin } : {}), ...(sudo !== undefined ? { sudo } : {}) };
    this.runs.push(run);
    const script = this.script(argv);
    let finish!: (value: { exitCode: number; stdout: string }) => void;
    const done = new Promise<{ exitCode: number; stdout: string }>((resolve) => (finish = resolve));
    const lines = script.lines ?? [];
    void (async () => {
      if (script.delayMs) await Bun.sleep(script.delayMs);
      for (const line of lines) {
        onLine(line);
        await Bun.sleep(1);
      }
      if (!script.hang) finish({ exitCode: script.exitCode ?? 0, stdout: lines.join("\n") });
    })();
    return {
      done,
      kill: (signal: string) => {
        run.signals.push(signal);
        finish({ exitCode: 130, stdout: lines.join("\n") });
      },
    };
  };

  /** Runs that went without --dry-run. */
  realRuns(): FakeRun[] {
    return this.runs.filter((r) => !r.argv.includes("--dry-run"));
  }
}

export interface FixtureOptions {
  edition?: EditionId;
  docker?: boolean;
  engine?: Omit<FakeEngineOptions, "socket"> | false;
  revalidateMs?: number;
  keepaliveMs?: number;
  statsMs?: number;
  seed?: (db: Database) => void;
  /** Executor in place of the fake one (the real binary, in the tests of the indented envelope). */
  executor?: import("../../service/api/runtime").Executor;
}

export interface Reply {
  status: number;
  headers: Headers;
  text: string;
  json: any;
  ms: number;
}

export interface ApiFixture {
  url: string;
  host: string;
  home: string;
  router: Router;
  handle: ServiceHandle;
  db: Database;
  guard: FakeGuard;
  live: FakeLive;
  exec: FakeExecutor;
  engine?: ReturnType<typeof startFakeEngine>;
  dockerSocket: string;
  dockerEnabled: { value: boolean };
  logPath: string;
  log(): string;
  call(method: string, path: string, init?: { auth?: "session" | "key" | "none"; body?: unknown; raw?: string; headers?: Record<string, string> }): Promise<Reply>;
  stop(): Promise<void>;
}

/** Starts the service with the API for one test. */
export async function startApiFixture(options: FixtureOptions = {}): Promise<ApiFixture> {
  // RED cause before spec 0031 exists: the API module.
  await import("../../service/api/routes");
  const saved = process.env[HOME_VARIABLE];
  const home = mkdtempSync(join(tmpdir(), "sv-api-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  const dockerSocket = join(home, "docker.sock");
  const engine = options.engine === false || options.engine === undefined ? undefined : startFakeEngine({ socket: dockerSocket, ...options.engine });
  const router = new Router();
  const guard = new FakeGuard();
  router.setAuthGuard(guard.guard);
  const live = new FakeLive();
  const exec = new FakeExecutor();
  const dockerEnabled = { value: options.docker ?? false };
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router,
    handleSignals: false,
    collector: false,
    // The fake guard stands in for spec 0030; the real one is exercised in service-api-auth.
    auth: false,
    log,
    api: {
      edition: options.edition ?? "server",
      live,
      executor: options.executor ?? exec.exec,
      dockerSocket,
      dockerEnabled: () => dockerEnabled.value,
      revalidateMs: options.revalidateMs,
      keepaliveMs: options.keepaliveMs,
      statsMs: options.statsMs,
    },
  } as Parameters<typeof startService>[0]);
  options.seed?.(handle.db);
  const url = handle.url;
  const call: ApiFixture["call"] = async (method, path, init = {}) => {
    const headers: Record<string, string> = {};
    const auth = init.auth ?? "session";
    if (auth === "session") headers.Cookie = SESSION_COOKIE;
    if (auth === "key") headers.Authorization = `Bearer ${API_KEY}`;
    let body: string | undefined;
    if (init.raw !== undefined) body = init.raw;
    else if (init.body !== undefined) body = JSON.stringify(init.body);
    if (body !== undefined) headers["Content-Type"] = "application/json";
    Object.assign(headers, init.headers ?? {});
    const started = performance.now();
    const response = await fetch(`${url}${path}`, { method, headers, body });
    const text = await response.text();
    const ms = performance.now() - started;
    let json: any;
    try {
      json = JSON.parse(text);
    } catch {
      json = undefined;
    }
    return { status: response.status, headers: response.headers, text, json, ms };
  };
  return {
    url,
    host: new URL(url).host,
    home,
    router,
    handle,
    db: handle.db,
    guard,
    live,
    exec,
    engine,
    dockerSocket,
    dockerEnabled,
    logPath: log.path,
    log: () => {
      try {
        return readFileSync(log.path, "utf8");
      } catch {
        return "";
      }
    },
    call,
    stop: async () => {
      await handle.stop();
      engine?.stop();
      rmSync(home, { recursive: true, force: true });
      if (saved === undefined) delete process.env[HOME_VARIABLE];
      else process.env[HOME_VARIABLE] = saved;
    },
  };
}

/** Waits until `check` is true or the time runs out. */
export async function until(check: () => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error("condition not met in time");
    await Bun.sleep(10);
  }
}

/** Seven days of cpu samples, one per minute, ending one minute before `end` (seconds). */
export function seedCpuWeek(db: Database, end: number): void {
  const start = end - 7 * 86_400;
  const insert = db.prepare("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, ?, 0.5, 0.4, 0.3, 4e9, 8e9, 1e8, 2e9, 100)");
  db.transaction(() => {
    for (let ts = start; ts < end; ts += 60) insert.run(ts, (ts / 60) % 100);
  })();
}
