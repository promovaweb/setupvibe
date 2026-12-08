/**
 * O serviço atrás do Tailscale Serve (spec 0054, FR-004): o proxy chega pelo
 * loopback com X-Forwarded-Proto https, X-Forwarded-Host com o nome da
 * máquina na tailnet e X-Forwarded-For com o IP da pessoa. Com o guarda real,
 * a entrada marca o cookie Secure, a mudança de estado e o WebSocket ao vivo
 * aceitam a origem https://<nome>, a conexão é dita segura e uma origem
 * estranha continua recusada.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { createAccount, createSession } from "../service/auth/store";
import { digest, newSessionToken } from "../service/auth/tokens";
import { hashPassword } from "../service/auth/passwords";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api";

const NAME = "vps-01.tail1234.ts.net";
const ORIGIN = `https://${NAME}`;
const PROXY = { "X-Forwarded-Proto": "https", "X-Forwarded-Host": NAME, "X-Forwarded-For": "100.64.0.3" };
const PIN = "482915";

let handle: ServiceHandle | undefined;
let home: string | undefined;
let saved: string | undefined;

afterEach(async () => {
  await handle?.stop();
  handle = undefined;
  if (saved === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved;
  if (home) rmSync(home, { recursive: true, force: true });
  home = undefined;
});

async function start() {
  saved = process.env[HOME_VARIABLE];
  home = mkdtempSync(join(tmpdir(), "sv-proxy-panel-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router: new Router(),
    handleSignals: false,
    collector: false,
    log: openServiceLog({ stdout: false }),
    auth: { announce: () => {} },
    api: { edition: "server", live: new FakeLive(), executor: new FakeExecutor().exec, revalidateMs: 100 },
  });
  createAccount(handle.db, { pinHash: await hashPassword(PIN), settings: { apiEnabled: true, dockerEnabled: false } });
  return handle;
}

const upgrade = { Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" };

describe("serviço atrás do Tailscale Serve", () => {
  // SPECSFY: SPEC-0054 AC-009 US-003 FR-004 NFR-001
  test("AC-009 o serviço funciona atrás do proxy do Tailscale Serve", async () => {
    const s = await start();
    const login = await fetch(`${s.url}/api/v1/auth/login`, { method: "POST", headers: { ...PROXY, Origin: ORIGIN, Host: new URL(s.url).host, "Content-Type": "application/json" }, body: JSON.stringify({ pin: PIN }) });
    expect(login.status).toBe(200);
    const cookieHeader = login.headers.get("set-cookie") ?? "";
    expect(cookieHeader).toContain("Secure");
    const cookie = cookieHeader.split(";")[0]!;

    const settings = await fetch(`${s.url}/api/v1/settings`, { headers: { ...PROXY, Cookie: cookie } });
    expect(((await settings.json()) as any).data.connection).toMatchObject({ secure: true, reason: "https" });

    const change = await fetch(`${s.url}/api/v1/operations`, { method: "POST", headers: { ...PROXY, Cookie: cookie, Origin: ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ command: ["tailscale", "panel", "on"], args: [], dry_run: true }) });
    expect(change.status, await change.clone().text()).not.toBe(403);

    const foreign = await fetch(`${s.url}/api/v1/operations`, { method: "POST", headers: { ...PROXY, Cookie: cookie, Origin: "https://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ command: ["install"], args: ["docker"], dry_run: true }) });
    expect(foreign.status).toBe(403);

    const token = newSessionToken();
    createSession(s.db, digest(token), Math.floor(Date.now() / 1000), "127.0.0.1", "test");
    const ws = new WebSocket(`${s.url.replace("http", "ws")}/api/v1/live`, { headers: { ...PROXY, Cookie: `setupvibe_session=${token}`, Origin: ORIGIN } } as unknown as string[]);
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error("o WebSocket não abriu pela origem da tailnet"));
    });
    ws.close();
    const refused = await fetch(`${s.url}/api/v1/live`, { headers: { ...upgrade, ...PROXY, Cookie: `setupvibe_session=${token}`, Origin: "https://evil.example" } });
    expect(refused.status).toBe(403);
  });
});
