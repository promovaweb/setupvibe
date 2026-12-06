/**
 * Settings of the service (spec 0030, US-003 and US-004): the view without
 * secrets, the API and Docker switches, the audited PATCH, and the password
 * change.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Collector, setDockerAccess, dockerAccessEnabled } from "../service/collector";
import { SystemSource } from "../service/sources/system";
import { validatePassword } from "../service/auth/passwords";
import { FakeClock, fakeCpus, fakeProc, fakeStatfs, startFakeEngine } from "./fixtures/service-fakes";
import { call, createAccount, login, PASSWORD, persistedText, startAuthService, tempHome, type TestService } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;

beforeEach(() => {
  env = tempHome("sv-set-");
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  setDockerAccess(() => false);
  env.restore();
});

const hashOf = (s: TestService) => (s.handle.db.query("SELECT password_hash FROM account").get() as { password_hash: string }).password_hash;

describe("settings", () => {
  // SPECSFY: SPEC-0030 AC-010 US-003 FR-006 NFR-001
  test("settings lista permissões e prefixo sem segredos", async () => {
    service = await startAuthService({ auth: { dockerSocket: join(env.home, "missing.sock") } });
    const cookie = await createAccount(service);
    const created = await call(service.base, "POST", "/api/v1/settings/api-key", { cookie });
    const key = created.json.data.key as string;
    const reply = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(reply.status).toBe(200);
    const data = reply.json.data;
    expect(data).toMatchObject({ username: "luiz", apiEnabled: true, dockerEnabled: false, docker: { socketAccessible: false } });
    expect(data.apiKey).toMatchObject({ exists: true, prefix: key.slice(0, 8), lastUsedAt: null });
    expect(typeof data.apiKey.createdAt).toBe("string");
    for (const leak of [key, key.slice(8), PASSWORD, "password", "digest", "token", "hash"]) expect(reply.text).not.toContain(leak);
    const withKey = await call(service.base, "GET", "/api/v1/settings", { headers: { Authorization: `Bearer ${key}` } });
    expect(withKey.status).toBe(403);
    expect(withKey.json.error.code).toBe("session_required");
  });

  // SPECSFY: SPEC-0030 AC-011 US-003 FR-007 FR-009
  test("API desligada recusa a chave e mantém a sessão", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const bearer = { Authorization: `Bearer ${key}` };
    expect((await call(service.base, "GET", "/api/v1/test/echo", { headers: bearer })).status).toBe(200);
    const off = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { apiEnabled: false } });
    expect(off.status).toBe(200);
    expect(off.json.data.apiEnabled).toBe(false);
    const refused = await call(service.base, "GET", "/api/v1/test/echo", { headers: bearer });
    expect(refused.status).toBe(403);
    expect(refused.json.error.code).toBe("api_disabled");
    const bySession = await call(service.base, "GET", "/api/v1/test/echo", { cookie });
    expect(bySession.status).toBe(200);
    expect(bySession.json.data.principal).toMatchObject({ kind: "session", username: "luiz" });
    await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { apiEnabled: true } });
    const back = await call(service.base, "GET", "/api/v1/test/echo", { headers: bearer });
    expect(back.status).toBe(200);
    expect(back.json.data.principal).toMatchObject({ kind: "key" });
  });

  // SPECSFY: SPEC-0030 AC-012 US-003 FR-007 NFR-004
  test("Docker ligado e desligado muda as conexões do coletor", async () => {
    const engine = startFakeEngine({ socket: join(env.home, "docker.sock") });
    try {
      service = await startAuthService({ auth: { dockerSocket: engine.socket } });
      const cookie = await createAccount(service, { dockerEnabled: false });
      const clock = new FakeClock(Date.UTC(2026, 11, 6, 12, 0, 0));
      const step = () => Math.floor(clock.now() / 60_000);
      const system = new SystemSource({ readFile: fakeProc(step), statfs: fakeStatfs, cpus: fakeCpus(step), now: clock.now });
      const collector = new Collector({ db: service.handle.db, clock, system, directories: () => [], dockerSocket: engine.socket });
      await collector.runCycle();
      expect(engine.calls.filter((c) => c !== "/_ping")).toHaveLength(0);
      const on = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { dockerEnabled: true } });
      expect(on.status).toBe(200);
      expect(on.json.data.docker.socketAccessible).toBe(true);
      expect(dockerAccessEnabled()).toBe(true);
      await clock.advance(60_000);
      await collector.runCycle();
      const connected = engine.calls.filter((c) => c !== "/_ping").length;
      expect(connected).toBeGreaterThan(0);
      await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { dockerEnabled: false } });
      expect(dockerAccessEnabled()).toBe(false);
      const before = engine.calls.length;
      await clock.advance(60_000);
      await collector.runCycle();
      expect(engine.calls.length).toBe(before);
    } finally {
      engine.stop();
    }

    // A socket the service user cannot read: the choice is kept, with a hint.
    await service?.stop();
    const blocked = join(env.home, "blocked.sock");
    writeFileSync(blocked, "");
    chmodSync(blocked, 0o000);
    service = await startAuthService({ auth: { dockerSocket: blocked } });
    const cookie = await login(service);
    const reply = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { dockerEnabled: true } });
    expect(reply.status).toBe(200);
    expect(reply.json.data.dockerEnabled).toBe(true);
    expect(reply.json.data.docker.socketAccessible).toBe(false);
    expect(reply.json.data.docker.hint).toContain("docker");
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).json.data.dockerEnabled).toBe(true);
  });

  // SPECSFY: SPEC-0030 AC-013 US-003 FR-006 FR-011 FR-005
  test("PATCH registra o evento e recusa campo, chave e outra origem", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const changed = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { apiEnabled: false }, headers: { "X-Forwarded-For": "10.0.0.9" } });
    expect(changed.status).toBe(200);
    const event = service.handle.db.query("SELECT ip, detail FROM auth_events WHERE event = 'settings_changed'").get() as { ip: string; detail: string };
    expect(event.ip).toBe("10.0.0.9");
    expect(JSON.parse(event.detail)).toEqual({ field: "apiEnabled", from: true, to: false });
    for (const bad of [{ apiEnabled: "sim" }, { outra: true }]) {
      const r = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: bad });
      expect(r.status).toBe(400);
      expect(r.json.error.code).toBe("validation");
    }
    await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { apiEnabled: true } });
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const byKey = await call(service.base, "PATCH", "/api/v1/settings", { body: { apiEnabled: false }, headers: { Authorization: `Bearer ${key}` } });
    expect(byKey.status).toBe(403);
    expect(byKey.json.error.code).toBe("session_required");
    const cross = await call(service.base, "PATCH", "/api/v1/settings", { cookie, body: { apiEnabled: false }, headers: { Origin: "https://evil.example" } });
    expect(cross.status).toBe(403);
    expect(cross.json.error.code).toBe("cross_origin");
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).json.data.apiEnabled).toBe(true);
  });

  // SPECSFY: SPEC-0030 AC-014 US-004 FR-008 FR-011 NFR-001
  test("troca de senha revoga as outras sessões", async () => {
    service = await startAuthService();
    const first = await createAccount(service);
    const second = await login(service);
    const before = hashOf(service);
    const newPassword = "outra-senha-bem-longa";
    const reply = await call(service.base, "POST", "/api/v1/settings/password", { cookie: first, body: { currentPassword: PASSWORD, newPassword } });
    expect(reply.status).toBe(200);
    expect(reply.json.data).toEqual({ sessionsRevoked: 1 });
    for (const leak of [PASSWORD, newPassword, "$argon2id"]) expect(reply.text).not.toContain(leak);
    expect(hashOf(service)).not.toBe(before);
    expect((service.handle.db.query("SELECT password_changed_at AS t, created_at AS c FROM account").get() as { t: string }).t).toBeTruthy();
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie: second })).status).toBe(401);
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie: first })).status).toBe(200);
    const persisted = persistedText(service);
    expect(persisted).toContain("password_changed");
    expect(persisted).not.toContain(newPassword);
    expect(persisted).not.toContain(PASSWORD);
    expect(await login(service, newPassword)).toStartWith("setupvibe_session=");
  });

  // SPECSFY: SPEC-0030 AC-015 US-004 FR-008 NFR-002
  test("senha atual errada dá 403 e conta no limite", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    await login(service);
    const before = hashOf(service);
    for (let i = 0; i < 5; i++) {
      const r = await call(service.base, "POST", "/api/v1/settings/password", { cookie, body: { currentPassword: "nao-e-a-senha-1", newPassword: "outra-senha-bem-longa" } });
      expect(r.status).toBe(403);
      expect(r.json.error.code).toBe("invalid_current_password");
    }
    expect(hashOf(service)).toBe(before);
    expect((service.handle.db.query("SELECT COUNT(*) AS n FROM sessions").get() as { n: number }).n).toBe(2);
    const limited = await call(service.base, "POST", "/api/v1/settings/password", { cookie, body: { currentPassword: PASSWORD, newPassword: "outra-senha-bem-longa" } });
    expect(limited.status).toBe(429);
    const loginLimited = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD } });
    expect(loginLimited.status).toBe(429);
    expect(hashOf(service)).toBe(before);
  });

  // SPECSFY: SPEC-0030 AC-016 US-004 FR-008 NFR-001
  test("nova senha curta, longa ou igual dá 400", async () => {
    expect(validatePassword("x".repeat(11))).toBe("too_short");
    expect(validatePassword("x".repeat(12))).toBeUndefined();
    expect(validatePassword("x".repeat(256))).toBeUndefined();
    expect(validatePassword("x".repeat(257))).toBe("too_long");
    service = await startAuthService();
    const cookie = await createAccount(service);
    const before = hashOf(service);
    const cases: Array<[string, string]> = [["x".repeat(11), "too_short"], ["x".repeat(257), "too_long"], [PASSWORD, "same_as_current"]];
    for (const [newPassword, code] of cases) {
      const r = await call(service.base, "POST", "/api/v1/settings/password", { cookie, body: { currentPassword: PASSWORD, newPassword } });
      expect(r.status).toBe(400);
      expect(r.json.error.code).toBe("validation");
      expect(r.json.error.fields).toEqual({ newPassword: code });
      expect(r.text).not.toContain(newPassword);
    }
    expect(hashOf(service)).toBe(before);
  });
});
