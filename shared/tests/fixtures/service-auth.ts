/**
 * Helpers for the authentication tests of specs 0030 and 0039 (the account
 * has a 6-digit PIN and no username since 0039): a service on an
 * ephemeral loopback port with a fresh SETUPVIBE_HOME, cheap argon2id
 * parameters, a captured terminal line for the setup code, a controllable
 * clock and a small HTTP client that keeps the session cookie.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../../core/config/paths";
import { jsonOk, Router } from "../../service/router";
import { openServiceLog } from "../../service/log";
import { startService, type ServiceHandle } from "../../service/server";
import type { InstallAuthOptions } from "../../service/auth/index";

/** argon2id parameters small enough for unit tests (production uses 64 MiB and 3 iterations). */
export const TEST_PASSWORD_PARAMS = { memoryCost: 1024, timeCost: 1 } as const;

/** PIN of the test account (spec 0039): six digits, not weak. */
export const PIN = "482915";
/** @deprecated alias kept for older tests: the account secret is the PIN. */
export const PASSWORD = PIN;

/** A port nobody listens on right now. */
export function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") });
  const port = probe.port!;
  probe.stop(true);
  return port;
}

/** Temporary SETUPVIBE_HOME, restored by the returned function. */
export function tempHome(prefix = "sv-auth-"): { home: string; restore: () => void } {
  const saved = process.env[HOME_VARIABLE];
  const home = mkdtempSync(join(tmpdir(), prefix));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  return {
    home,
    restore: () => {
      rmSync(home, { recursive: true, force: true });
      if (saved === undefined) delete process.env[HOME_VARIABLE];
      else process.env[HOME_VARIABLE] = saved;
    },
  };
}

/** Clock the tests move by hand. */
export class TestClock {
  constructor(public ms = Date.UTC(2026, 11, 6, 12, 0, 0)) {}
  now = () => this.ms;
  advance(ms: number): void {
    this.ms += ms;
  }
}

export interface TestService {
  handle: ServiceHandle;
  router: Router;
  base: string;
  announced: string[];
  clock: TestClock;
  logPath: string;
  stop(): Promise<void>;
}

/**
 * Starts the service with authentication, a test route `GET /api/v1/test/echo`
 * (`session-or-key`) and a page route `GET /dashboard` (`session`).
 */
export async function startAuthService(options: { auth?: Partial<InstallAuthOptions>; clock?: TestClock; port?: number } = {}): Promise<TestService> {
  const router = new Router();
  router.registerRoute({ method: "GET", path: "/api/v1/test/echo", auth: "session-or-key", handler: (ctx) => jsonOk({ principal: ctx.principal }) });
  router.registerRoute({ method: "GET", path: "/dashboard", auth: "session", handler: () => new Response("page") });
  const announced: string[] = [];
  const clock = options.clock ?? new TestClock();
  const log = openServiceLog({ stdout: false });
  const handle = await startService({
    host: "127.0.0.1",
    port: options.port ?? freePort(),
    router,
    handleSignals: false,
    collector: false,
    // The API routes of spec 0031 need a registered edition; these tests cover authentication only.
    api: false,
    log,
    auth: { passwordParams: TEST_PASSWORD_PARAMS, announce: (line) => announced.push(line), now: clock.now, ...options.auth },
  });
  return { handle, router, base: handle.url, announced, clock, logPath: log.path, stop: () => handle.stop() };
}

export interface Reply {
  status: number;
  headers: Headers;
  text: string;
  json: any;
  cookie?: string;
}

/** HTTP call; JSON body and Content-Type by default on mutations. */
export async function call(base: string, method: string, path: string, init: { body?: unknown; cookie?: string; headers?: Record<string, string>; raw?: string } = {}): Promise<Reply> {
  const headers: Record<string, string> = { ...(init.cookie ? { Cookie: init.cookie } : {}) };
  let body: string | undefined;
  if (init.raw !== undefined) body = init.raw;
  else if (init.body !== undefined) body = JSON.stringify(init.body);
  if (method !== "GET" && method !== "HEAD") headers["Content-Type"] = "application/json";
  Object.assign(headers, init.headers ?? {});
  for (const [name, value] of Object.entries(headers)) if (value === "") delete headers[name];
  const response = await fetch(`${base}${path}`, { method, headers, body, redirect: "manual" });
  const text = await response.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  const set = response.headers.get("set-cookie") ?? undefined;
  const cookie = set?.split(";")[0];
  return { status: response.status, headers: response.headers, text, json, cookie };
}

/** Setup code stored while there is no account. */
export function storedSetupCode(service: TestService): string {
  const row = service.handle.db.query("SELECT value FROM service_settings WHERE key = 'setup.code'").get() as { value: string } | null;
  return row?.value ?? "";
}

/** Creates the account through the API and returns the session cookie. */
export async function createAccount(service: TestService, extra: Record<string, unknown> = {}): Promise<string> {
  const reply = await call(service.base, "POST", "/api/v1/setup", {
    body: { setupCode: storedSetupCode(service), pin: PIN, apiEnabled: true, dockerEnabled: false, ...extra },
  });
  if (reply.status !== 201) throw new Error(`setup failed: ${reply.status} ${reply.text}`);
  return reply.cookie!;
}

/** Logs in and returns the session cookie. */
export async function login(service: TestService, pin = PIN): Promise<string> {
  const reply = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin } });
  if (reply.status !== 200) throw new Error(`login failed: ${reply.status} ${reply.text}`);
  return reply.cookie!;
}

/** Everything a leak scan must look at: the service log and every auth table. */
export function persistedText(service: TestService): string {
  const db = service.handle.db;
  const dump = ["account", "sessions", "service_settings", "credentials", "auth_attempts", "auth_events"]
    .map((t) => JSON.stringify(db.query(`SELECT * FROM ${t}`).all(), (_k, v) => (v instanceof Uint8Array ? Buffer.from(v).toString("hex") : v)))
    .join("\n");
  let log = "";
  try {
    log = require("node:fs").readFileSync(service.logPath, "utf8");
  } catch {
    log = "";
  }
  return `${dump}\n${log}`;
}
