/**
 * The API behind the real guard of spec 0030 (spec 0031, FR-002): the other
 * API tests use a fake guard with the same decisions; this file checks the
 * same refusals and the actor with `installAuth`, its session cookie and its
 * API key, including the WebSocket upgrade and the 4401 close after the key
 * is deleted.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { createAccount, createSession, deleteCredential, replaceCredential, setSetting } from "../service/auth/store";
import { digest, newApiKey, newSessionToken } from "../service/auth/tokens";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService, type ServiceHandle } from "../service/server";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api";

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
  home = mkdtempSync(join(tmpdir(), "sv-api-real-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  const exec = new FakeExecutor();
  const live = new FakeLive();
  const log = openServiceLog({ stdout: false });
  handle = await startService({
    host: "127.0.0.1",
    port: freePort(),
    router: new Router(),
    handleSignals: false,
    collector: false,
    log,
    auth: { announce: () => {} },
    api: { edition: "server", live, executor: exec.exec, revalidateMs: 100 },
  });
  return { url: handle.url, db: handle.db, exec, log: () => readFileSync(log.path, "utf8") };
}

const upgrade = { Upgrade: "websocket", Connection: "Upgrade", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==", "Sec-WebSocket-Version": "13" };

describe("API with the real guard of spec 0030", () => {
  // SPECSFY: SPEC-0031 AC-017 AC-018 AC-019 AC-023 FR-002 FR-010 NFR-001
  test("setup_required, invalid_key, api_disabled, cross_origin e ator key:<prefixo> com o guarda real", async () => {
    const s = await start();
    const before = await fetch(`${s.url}/api/v1/system`);
    expect(before.status).toBe(409);
    expect(((await before.json()) as any).error.code).toBe("setup_required");

    createAccount(s.db, { username: "luiz", passwordHash: "not-used-here", settings: { apiEnabled: false, dockerEnabled: false } });
    const token = newSessionToken();
    createSession(s.db, digest(token), Math.floor(Date.now() / 1000), "127.0.0.1", "test");
    const cookie = `setupvibe_session=${token}`;
    expect((await fetch(`${s.url}/api/v1/system`, { headers: { Cookie: cookie } })).status).toBe(200);

    const { key, prefix } = newApiKey();
    const wrong = await fetch(`${s.url}/api/v1/system`, { headers: { Authorization: `Bearer ${newApiKey().key}` } });
    expect([wrong.status, ((await wrong.json()) as any).error.code]).toEqual([401, "invalid_key"]);
    replaceCredential(s.db, "api_key", digest(key), prefix);
    const disabled = await fetch(`${s.url}/api/v1/system`, { headers: { Authorization: `Bearer ${key}` } });
    expect([disabled.status, ((await disabled.json()) as any).error.code]).toEqual([403, "api_disabled"]);
    setSetting(s.db, "api.enabled", "true");
    expect((await fetch(`${s.url}/api/v1/system`, { headers: { Authorization: `Bearer ${key}` } })).status).toBe(200);

    const planned = await fetch(`${s.url}/api/v1/operations`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ command: ["install"], args: ["docker"], dry_run: true }) });
    expect(planned.status).toBe(201);
    const id = ((await planned.json()) as any).data.id;
    expect((s.db.query("SELECT actor FROM operations WHERE id = ?").get(id) as { actor: string }).actor).toBe(`key:${prefix}`);

    const foreign = await fetch(`${s.url}/api/v1/operations`, { method: "POST", headers: { Cookie: cookie, Origin: "http://evil.example", "Content-Type": "application/json" }, body: JSON.stringify({ command: ["install"], args: ["docker"], dry_run: true }) });
    expect([foreign.status, ((await foreign.json()) as any).error.code]).toEqual([403, "cross_origin"]);
    expect(s.exec.runs).toHaveLength(1);

    const log = s.log();
    expect(log).toContain(`key:${prefix}`);
    for (const secret of [key, token]) expect(log).not.toContain(secret);
  });

  // SPECSFY: SPEC-0031 AC-016 FR-002 FR-008
  test("upgrade com sessão de outra origem é recusado e a chave apagada fecha o socket com 4401", async () => {
    const s = await start();
    createAccount(s.db, { username: "luiz", passwordHash: "not-used-here", settings: { apiEnabled: true, dockerEnabled: false } });
    const token = newSessionToken();
    createSession(s.db, digest(token), Math.floor(Date.now() / 1000), "127.0.0.1", "test");
    const foreign = await fetch(`${s.url}/api/v1/live`, { headers: { ...upgrade, Cookie: `setupvibe_session=${token}`, Origin: "http://evil.example" } });
    expect([foreign.status, ((await foreign.json()) as any).error.code]).toEqual([403, "cross_origin"]);

    const { key, prefix } = newApiKey();
    replaceCredential(s.db, "api_key", digest(key), prefix);
    const ws = new WebSocket(`${s.url.replace("http", "ws")}/api/v1/live`, { headers: { Authorization: `Bearer ${key}` } } as unknown as string[]);
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error("socket did not open"));
    });
    const closed = new Promise<number>((resolve) => (ws.onclose = (event) => resolve(event.code)));
    const started = Date.now();
    deleteCredential(s.db, "api_key");
    expect(await closed).toBe(4401);
    expect(Date.now() - started).toBeLessThan(5000);
  });

  // SPECSFY: SPEC-0031 AC-018 US-005 FR-002 NFR-003
  test("AC-018 com o guarda real, cinco chaves erradas do mesmo IP levam a 429 mesmo com a chave certa", async () => {
    const s = await start();
    createAccount(s.db, { username: "luiz", passwordHash: "not-used-here", settings: { apiEnabled: true, dockerEnabled: false } });
    const { key, prefix } = newApiKey();
    replaceCredential(s.db, "api_key", digest(key), prefix);
    for (let i = 0; i < 5; i++) {
      const wrong = await fetch(`${s.url}/api/v1/system`, { headers: { Authorization: `Bearer ${newApiKey().key}` } });
      expect([wrong.status, ((await wrong.json()) as any).error.code]).toEqual([401, "invalid_key"]);
    }
    const blocked = await fetch(`${s.url}/api/v1/system`, { headers: { Authorization: `Bearer ${key}` } });
    expect([blocked.status, ((await blocked.json()) as any).error.code]).toEqual([429, "too_many_attempts"]);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(s.log()).not.toContain(key);
  });
});
