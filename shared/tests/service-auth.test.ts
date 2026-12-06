/**
 * Session of the service (spec 0030, US-002): login, uniform failures and
 * the attempt limit, end of session, other-origin requests, persistence
 * across restarts and the cost of argon2id under load.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { setDockerAccess, dockerAccessEnabled } from "../service/collector";
import { hashPassword, PASSWORD_PARAMS, verifyPassword } from "../service/auth/passwords";
import { call, createAccount, freePort, login, PASSWORD, persistedText, startAuthService, TestClock, tempHome, type TestService } from "./fixtures/service-auth";
import { SERVICE_MIGRATIONS } from "../../migrations/service/index.ts";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;

beforeEach(() => {
  env = tempHome("sv-sess-");
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  setDockerAccess(() => false);
  env.restore();
});

const sessionRows = (s: TestService) => s.handle.db.query("SELECT * FROM sessions").all() as Array<Record<string, unknown>>;

describe("session", () => {
  // SPECSFY: SPEC-0030 AC-006 US-002 FR-003 FR-004 NFR-001
  test("login correto devolve cookie seguro e guarda só o digest", async () => {
    service = await startAuthService();
    await createAccount(service);
    const reply = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD } });
    expect(reply.status).toBe(200);
    expect(reply.json.data.username).toBe("luiz");
    expect(typeof reply.json.data.expiresAt).toBe("string");
    const header = reply.headers.get("set-cookie") ?? "";
    expect(header).toStartWith("setupvibe_session=");
    for (const attribute of ["HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=604800"]) expect(header).toContain(attribute);
    expect(header).not.toContain("Secure");
    const token = reply.cookie!.split("=")[1]!;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const expected = createHash("sha256").update(token).digest("hex");
    const digests = sessionRows(service).map((r) => Buffer.from(r.token_digest as Uint8Array).toString("hex"));
    expect(digests).toContain(expected);
    expect(persistedText(service)).not.toContain(token);
    expect(reply.text).not.toContain(PASSWORD);
    const session = await call(service.base, "GET", "/api/v1/auth/session", { cookie: reply.cookie });
    expect(session.json.data).toMatchObject({ authenticated: true, username: "luiz" });
    const proxied = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD }, headers: { "X-Forwarded-Proto": "https" } });
    expect(proxied.headers.get("set-cookie")).toContain("Secure");
  });

  // SPECSFY: SPEC-0030 AC-007 US-002 FR-003 FR-011 NFR-002
  test("falha igual para senha errada e usuário inexistente e 429 na sexta", async () => {
    service = await startAuthService();
    await createAccount(service);
    const wrong = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: "senha-errada-123" } });
    const unknown = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "maria", password: "qualquer-senha-1" } });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.text).toBe(unknown.text);
    expect(wrong.json.error.code).toBe("invalid_credentials");
    const events = service.handle.db.query("SELECT event, ip, detail FROM auth_events WHERE event = 'login_failed'").all() as Array<{ event: string; ip: string; detail: string }>;
    expect(events).toHaveLength(2);
    for (const e of events) expect(e.ip).toBe("127.0.0.1");
    const persisted = persistedText(service);
    expect(persisted).toContain("login_failed");
    for (const leak of ["maria", "senha-errada-123", "qualquer-senha-1"]) expect(persisted).not.toContain(leak);
    for (let i = 0; i < 3; i++) await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: "senha-errada-123" } });
    const before = sessionRows(service).length;
    const limited = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD } });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(limited.headers.get("set-cookie")).toBeNull();
    expect(sessionRows(service).length).toBe(before);
    expect(persistedText(service)).toContain("login_rate_limited");
    service.clock.advance(15 * 60_000 + 1000);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD } })).status).toBe(200);
  });

  // SPECSFY: SPEC-0030 AC-008 US-002 FR-004 NFR-004
  test("logout, sessão vencida e cookie alterado dão 401", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const out = await call(service.base, "POST", "/api/v1/auth/logout", { cookie });
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(sessionRows(service)).toHaveLength(0);
    const reused = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(reused.status).toBe(401);
    expect(reused.json.error.code).toBe("session_required");

    const idle = await login(service);
    service.clock.advance(7 * 86_400_000 + 60_000);
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie: idle })).status).toBe(401);
    expect(sessionRows(service)).toHaveLength(0);

    const old = await login(service);
    for (let day = 0; day < 29; day++) {
      service.clock.advance(86_400_000);
      expect((await call(service.base, "GET", "/api/v1/settings", { cookie: old })).status).toBe(200);
    }
    // In use every day, but 30 days and 1 minute after its creation.
    service.clock.advance(86_400_000 + 60_000);
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie: old })).status).toBe(401);
    expect(sessionRows(service)).toHaveLength(0);

    const good = await login(service);
    const token = good.split("=")[1]!;
    const flipped = `setupvibe_session=${token[0] === "A" ? "B" : "A"}${token.slice(1)}`;
    const tampered = await call(service.base, "GET", "/api/v1/settings", { cookie: flipped });
    const garbage = await call(service.base, "GET", "/api/v1/settings", { cookie: "setupvibe_session=nada" });
    const doubled = await call(service.base, "GET", "/api/v1/settings", { cookie: `${good}; ${good}` });
    for (const r of [tampered, garbage, doubled]) {
      expect(r.status).toBe(401);
      expect(r.json.error.code).toBe("session_required");
    }
    expect(tampered.text).toBe(garbage.text);
  });

  // SPECSFY: SPEC-0030 AC-009 US-002 FR-005 NFR-001
  test("POST de outra origem dá 403 e sem JSON dá 415", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const evil = await call(service.base, "POST", "/api/v1/auth/logout", { cookie, headers: { Origin: "https://evil.example" } });
    expect(evil.status).toBe(403);
    expect(evil.json.error.code).toBe("cross_origin");
    const site = await call(service.base, "POST", "/api/v1/auth/logout", { cookie, headers: { "Sec-Fetch-Site": "cross-site" } });
    expect(site.status).toBe(403);
    const plain = await call(service.base, "POST", "/api/v1/auth/logout", { cookie, headers: { "Content-Type": "text/plain" } });
    expect(plain.status).toBe(415);
    const none = await call(service.base, "POST", "/api/v1/auth/logout", { cookie, headers: { "Content-Type": "" } });
    expect(none.status).toBe(415);
    expect(sessionRows(service)).toHaveLength(1);
    const read = await call(service.base, "GET", "/api/v1/auth/session", { cookie, headers: { Origin: "https://evil.example", "Sec-Fetch-Site": "cross-site" } });
    expect(read.status).toBe(200);
    expect(read.json.data.authenticated).toBe(true);
    const same = await call(service.base, "POST", "/api/v1/auth/logout", { cookie, headers: { Origin: service.base, "Sec-Fetch-Site": "same-origin" } });
    expect(same.status).toBe(204);
  });

  // SPECSFY: SPEC-0030 AC-023 US-002 FR-004 FR-007 NFR-004
  test("reinício mantém sessão e permissões e aplica a 0002 uma vez", async () => {
    const port = freePort();
    service = await startAuthService({ port });
    const fresh = await call(service.base, "GET", "/api/v1/auth/session");
    expect(fresh.json.data).toMatchObject({ authenticated: false, setupRequired: true, apiEnabled: false, dockerEnabled: false });
    expect(dockerAccessEnabled()).toBe(false);
    const cookie = await createAccount(service, { apiEnabled: true, dockerEnabled: true });
    expect(dockerAccessEnabled()).toBe(true);
    const clock = service.clock;
    await service.stop();
    setDockerAccess(() => false);
    service = await startAuthService({ port, clock });
    expect(dockerAccessEnabled()).toBe(true);
    const settings = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(settings.status).toBe(200);
    expect(settings.json.data).toMatchObject({ apiEnabled: true, dockerEnabled: true });
    const versions = service.handle.db.query("SELECT version FROM schema_migrations ORDER BY version").all() as Array<{ version: number }>;
    // 0002 applied exactly once; later specs append their own migrations after it.
    expect(versions.map((v) => v.version)).toEqual(SERVICE_MIGRATIONS.map((m) => m.version));
    expect(versions.filter((v) => v.version === 2)).toHaveLength(1);
  });

  // SPECSFY: SPEC-0030 AC-025 US-002 FR-003 NFR-002
  test("dez logins simultâneos ficam abaixo de 1 s e não seguram /healthz", async () => {
    expect(PASSWORD_PARAMS).toEqual({ memoryCost: 65536, timeCost: 3 });
    const hash = await hashPassword(PASSWORD, PASSWORD_PARAMS);
    expect(hash).toStartWith("$argon2id$v=19$m=65536,t=3");
    const started = performance.now();
    expect(await verifyPassword(PASSWORD, hash)).toBe(true);
    expect(performance.now() - started).toBeLessThan(1000);

    service = await startAuthService({ auth: { passwordParams: PASSWORD_PARAMS } });
    await createAccount(service);
    const logins = Array.from({ length: 10 }, async () => {
      const t = performance.now();
      const r = await call(service!.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: PASSWORD } });
      return { status: r.status, ms: performance.now() - t };
    });
    await Bun.sleep(5);
    const t = performance.now();
    const health = await call(service.base, "GET", "/healthz");
    const healthMs = performance.now() - t;
    const results = await Promise.all(logins);
    expect(health.status).toBe(200);
    expect(healthMs).toBeLessThan(200);
    for (const r of results) expect(r.status).toBe(200);
    // Each login, verification included, ends in under 1 s.
    expect(Math.max(...results.map((r) => r.ms))).toBeLessThan(1000);

    const huge = "z".repeat(10_000);
    const t2 = performance.now();
    const refused = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: huge } });
    expect(refused.status).toBe(400);
    expect(performance.now() - t2).toBeLessThan(100);
    expect(refused.text).not.toContain(huge);
    expect(readFileSync(service.logPath, "utf8")).not.toContain(huge);
  }, 30_000);
});
