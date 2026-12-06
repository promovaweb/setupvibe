/**
 * Service HTTP server (spec 0029): health check, lock and port errors,
 * unregistered routes with the security headers, and SIGTERM in a real
 * child process.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { serviceAddress, startService, type ServiceHandle } from "../service/server";
import { Router } from "../service/router";

let home: string;
let handle: ServiceHandle | undefined;
const saved = process.env[HOME_VARIABLE];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-srv-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
});
afterEach(async () => {
  await handle?.stop();
  handle = undefined;
  rmSync(home, { recursive: true, force: true });
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
});

/** A port nobody listens on right now. */
function freePort(): number {
  const probe = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") });
  const port = probe.port!;
  probe.stop(true);
  return port;
}

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "no-referrer",
  "cache-control": "no-store",
};

describe("service server", () => {
  // SPECSFY: SPEC-0029 AC-001 US-001 FR-001 NFR-002
  test("sobe em 0.0.0.0:7373 e responde /healthz", async () => {
    expect(serviceAddress()).toEqual({ host: "0.0.0.0", port: 7373 });
    const port = freePort();
    handle = await startService({ port, router: new Router(), handleSignals: false });
    expect(handle.host).toBe("0.0.0.0");
    expect(handle.port).toBe(port);
    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toBe("{\"ok\":true,\"data\":{\"status\":\"ok\"}}");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(response.headers.get(name)).toBe(value);
    const everything = `${body} ${[...response.headers].join(" ")}`;
    for (const leak of ["linux", "server", "2.0.0", home, process.env.HOSTNAME ?? "no-hostname-set"]) expect(everything.toLowerCase()).not.toContain(leak.toLowerCase());
    expect(existsSync(join(home, ".setupvibe", "service.lock"))).toBe(true);
  });

  // SPECSFY: SPEC-0029 AC-003 US-001 FR-002 NFR-003
  test("lock ocupado sai com 30 e porta ocupada com 5", async () => {
    const owner = Bun.spawn(["sleep", "30"]);
    try {
      mkdirSync(join(home, ".setupvibe"), { recursive: true, mode: 0o700 });
      writeFileSync(join(home, ".setupvibe", "service.lock"), String(owner.pid));
      const locked = await startService({ port: freePort(), router: new Router(), handleSignals: false }).then(() => undefined, (e: unknown) => e);
      expect(locked).toBeInstanceOf(AppError);
      expect((locked as AppError).code).toBe(ExitCode.LOCKED);
      expect((locked as AppError).message).toContain(String(owner.pid));
    } finally {
      owner.kill();
    }
    await owner.exited;

    // The owner is gone: the stale lock is taken over, and a busy port fails with 5 and frees the lock.
    const busy = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("busy") });
    try {
      const failed = await startService({ host: "127.0.0.1", port: busy.port, router: new Router(), handleSignals: false }).then(() => undefined, (e: unknown) => e);
      expect(failed).toBeInstanceOf(AppError);
      expect((failed as AppError).code).toBe(ExitCode.NETWORK_OR_API);
      expect((failed as AppError).message).toContain(`127.0.0.1:${busy.port}`);
      expect(existsSync(join(home, ".setupvibe", "service.lock"))).toBe(false);
    } finally {
      busy.stop(true);
    }
  });

  // SPECSFY: SPEC-0029 AC-004 US-001 FR-001 NFR-002
  test("rota sem registro dá 404 com cabeçalhos de segurança", async () => {
    const router = new Router();
    expect(() => router.registerRoute({ method: "GET", path: "/no-auth", handler: () => new Response("") } as never)).toThrow(/auth/);
    expect(() => router.registerRoute({ method: "GET", path: "/bad-auth", auth: "maybe", handler: () => new Response("") } as never)).toThrow(/auth/);
    router.registerRoute({ method: "GET", path: "/private", auth: "session", handler: () => Response.json({ ok: true, data: "secret" }) });
    const port = freePort();
    // Without the spec 0030 guard, to check the 503 of a protected route, and without the API of spec 0031, so /api/v1/system has no route.
    handle = await startService({ host: "127.0.0.1", port, router, handleSignals: false, auth: false, api: false });
    const base = `http://127.0.0.1:${port}`;

    for (const response of [await fetch(`${base}/api/v1/system`), await fetch(`${base}/qualquer`, { method: "POST", body: "{}" })]) {
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ ok: false, error: { code: "not_found", message: "Not found." } });
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(response.headers.get(name)).toBe(value);
      expect(response.headers.has("server")).toBe(false);
    }
    const wrongMethod = await fetch(`${base}/healthz`, { method: "DELETE" });
    expect(wrongMethod.status).toBe(405);
    const noGuard = await fetch(`${base}/private`);
    expect(noGuard.status).toBe(503);
    expect(JSON.stringify(await noGuard.json())).not.toContain("secret");

    const big = await fetch(`${base}/qualquer`, { method: "POST", body: new Uint8Array(2 * 1024 * 1024) });
    expect(big.status).toBe(413);
    expect(big.headers.get("x-content-type-options")).toBe("nosniff");

    const log = join(home, ".setupvibe", "logs", "service.log");
    await Bun.sleep(20);
    const lines = (await Bun.file(log).text()).trim().split("\n").map((l) => JSON.parse(l) as Record<string, unknown>);
    const http = lines.filter((l) => l.event === "http");
    expect(http.some((l) => l.path === "/api/v1/system" && l.code === 404 && l.method === "GET")).toBe(true);
    expect(statSync(log).mode & 0o777).toBe(0o600);
    await fetch(`${base}/healthz?token=abc123`);
    await Bun.sleep(20);
    expect(await Bun.file(log).text()).not.toContain("abc123");
  });

  // SPECSFY: SPEC-0029 AC-020 US-001 FR-001 NFR-003
  test("SIGTERM fecha o banco, solta o lock e sai com 0", async () => {
    const port = freePort();
    const data = join(home, ".setupvibe");
    const child = Bun.spawn(["bun", "run", resolve(import.meta.dir, "../../main.ts"), "linux", "service", "run", "--host", "127.0.0.1", "--port", String(port)], {
      env: { ...process.env, [HOME_VARIABLE]: data, HOME: home, SETUPVIBE_LANG: "en" },
      stdout: "pipe",
      stderr: "pipe",
    });
    let up = false;
    for (let i = 0; i < 100 && !up; i++) {
      await Bun.sleep(100);
      up = await fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.ok, () => false);
    }
    expect(up).toBe(true);
    expect(existsSync(join(data, "service.lock"))).toBe(true);
    const started = Date.now();
    child.kill("SIGTERM");
    const code = await child.exited;
    expect(code).toBe(0);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(existsSync(join(data, "service.lock"))).toBe(false);
    expect(existsSync(join(data, "service.db"))).toBe(true);
    expect(existsSync(join(data, "service.db-wal")) ? statSync(join(data, "service.db-wal")).size : 0).toBe(0);
    expect(await fetch(`http://127.0.0.1:${port}/healthz`).then(() => "open", () => "closed")).toBe("closed");
  }, 30_000);
});
