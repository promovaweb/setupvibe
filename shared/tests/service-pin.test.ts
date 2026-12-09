/**
 * Entry by a 6-digit PIN (spec 0039): first run with the setup code and the
 * PIN, weak PINs refused, login, the limit of one IP, the global lock, the
 * PIN change, the state in `service status`, the migration of an account
 * with username and password, and the PIN never stored or written in clear.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setDockerAccess } from "../service/collector";
import { openServiceDb } from "../service/db";
import { checkPin, isWeakPin, validateNewPin } from "../service/auth/pins";
import { readLoginLock } from "../service/auth/store";
import { GLOBAL_MAX_FAILURES } from "../service/auth/rate-limit";
import { PIN_ROUTES } from "../service/api/openapi";
import { latestServiceSchema, SERVICE_MIGRATIONS } from "../../migrations/service/index.ts";
import { call, createAccount, login, PIN, persistedText, startAuthService, storedSetupCode, TEST_PASSWORD_PARAMS, tempHome, type TestService } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;

beforeEach(() => {
  env = tempHome("sv-pin-");
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  setDockerAccess(() => false);
  env.restore();
});

const WEAK = ["000000", "999999", "111111", "123456", "654321", "012345", "543210", "890123", "121212", "112233", "696969", "159753"];
const setupBody = (s: TestService, extra: Record<string, unknown> = {}) => ({ setupCode: storedSetupCode(s), pin: PIN, apiEnabled: true, dockerEnabled: false, ...extra });
const fromIp = (ip: string) => ({ "X-Forwarded-For": ip });
const sessions = (s: TestService) => (s.handle.db.query("SELECT COUNT(*) AS n FROM sessions").get() as { n: number }).n;

describe("first run with a PIN", () => {
  // SPECSFY: SPEC-0039 AC-001 US-001 FR-001 NFR-001
  test("AC-001: the code and a 6-digit PIN create the account, open the session and keep only the argon2id hash", async () => {
    service = await startAuthService();
    const reply = await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service) });
    expect(reply.status).toBe(201);
    expect(reply.cookie).toStartWith("setupvibe_session=");
    expect(reply.json.data.username).toBeUndefined();
    const row = service.handle.db.query("SELECT * FROM account").get() as Record<string, string>;
    expect(Object.keys(row).sort()).toEqual(["created_at", "id", "pin_changed_at", "pin_hash"]);
    expect(row.pin_hash).toStartWith("$argon2id$");
    expect(await Bun.password.verify(PIN, row.pin_hash!)).toBe(true);
    const session = await call(service.base, "GET", "/api/v1/auth/session", { cookie: reply.cookie });
    expect(session.json.data).toEqual({ authenticated: true, setupRequired: false, apiEnabled: true, dockerEnabled: false });
  });

  // SPECSFY: SPEC-0039 AC-001 US-001 FR-001 NFR-003
  test("AC-001: username and password are no longer fields of the setup", async () => {
    service = await startAuthService();
    const old = await call(service.base, "POST", "/api/v1/setup", { body: { setupCode: storedSetupCode(service), username: "luiz", password: "senha-boa-e-longa-1", apiEnabled: true, dockerEnabled: false } });
    expect(old.status).toBe(400);
    expect(old.json.error.fields).toMatchObject({ username: "unknown_field", password: "unknown_field" });
    expect((await call(service.base, "GET", "/api/v1/setup")).json.data.required).toBe(true);
  });

  // SPECSFY: SPEC-0039 AC-002 US-001 FR-001 FR-002
  test("AC-002: a PIN out of format is 400 invalid_pin with error.fields.pin", async () => {
    service = await startAuthService();
    for (const pin of ["48291", "4829150", "48a915", " 482915", 482915, ""]) {
      const reply = await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service, { pin }) });
      expect(reply.status).toBe(400);
      expect(reply.json.error.code).toBe("invalid_pin");
      expect(["invalid_pin", "invalid_type", "required"]).toContain(reply.json.error.fields.pin);
    }
    expect((await call(service.base, "GET", "/api/v1/setup")).json.data.required).toBe(true);
  });

  // SPECSFY: SPEC-0039 AC-003 US-001 FR-002 NFR-001
  test("AC-003: weak PINs are refused at creation with 400 weak_pin", async () => {
    service = await startAuthService();
    for (const pin of WEAK) {
      const reply = await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service, { pin }) });
      expect(reply.status).toBe(400);
      expect(reply.json.error).toMatchObject({ code: "weak_pin", fields: { pin: "weak_pin" } });
      expect(reply.text).not.toContain(pin);
    }
    expect(service.handle.db.query("SELECT COUNT(*) AS n FROM account").get()).toEqual({ n: 0 });
  });

  // SPECSFY: SPEC-0039 AC-003 FR-002 US-001
  test("AC-003: the weak rule covers repeats, runs up and down with wrap and the common list, and nothing else", () => {
    for (const pin of WEAK) expect(isWeakPin(pin)).toBe(true);
    for (const pin of [PIN, "730418", "205817", "918273", "135790"]) expect(isWeakPin(pin)).toBe(false);
    expect(validateNewPin("482915")).toBeUndefined();
    expect(validateNewPin("123456")).toBe("weak_pin");
    expect(validateNewPin("12345")).toBe("invalid_pin");
    expect(validateNewPin(undefined)).toBe("required");
  });

  // SPECSFY: SPEC-0039 AC-004 US-001 FR-001 NFR-003
  test("AC-004: the setup code of the terminal is still required", async () => {
    service = await startAuthService();
    expect(service.announced.join("\n")).toMatch(/setup code: [0-9A-Z]{5}-[0-9A-Z]{5}/);
    const missing = await call(service.base, "POST", "/api/v1/setup", { body: { pin: PIN, apiEnabled: true, dockerEnabled: false } });
    const wrong = await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service, { setupCode: "AAAAA-AAAAA" }) });
    for (const reply of [missing, wrong]) {
      expect(reply.status).toBe(403);
      expect(reply.json.error.code).toBe("invalid_setup_code");
    }
    expect((await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service) })).status).toBe(201);
  });
});

describe("login with the PIN", () => {
  // SPECSFY: SPEC-0039 AC-005 US-002 FR-003 NFR-001
  test("AC-005: the right PIN signs in and the answers carry no username", async () => {
    service = await startAuthService();
    await createAccount(service);
    const reply = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } });
    expect(reply.status).toBe(200);
    expect(Object.keys(reply.json.data)).toEqual(["expiresAt"]);
    const settings = await call(service.base, "GET", "/api/v1/settings", { cookie: reply.cookie });
    expect(settings.json.data.username).toBeUndefined();
    const echo = await call(service.base, "GET", "/api/v1/test/echo", { cookie: reply.cookie });
    expect(echo.json.data.principal).toEqual({ kind: "session", sessionId: expect.any(Number) });
  });

  // SPECSFY: SPEC-0039 AC-006 US-002 FR-003 FR-005
  test("AC-006: a wrong PIN is 401 invalid_credentials and counts; a PIN out of format is 400 and does not count", async () => {
    service = await startAuthService();
    await createAccount(service);
    const wrong = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" } });
    expect(wrong.status).toBe(401);
    expect(wrong.json.error.code).toBe("invalid_credentials");
    for (const pin of ["12", "abcdef", 482915]) {
      const bad = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin } });
      expect(bad.status).toBe(400);
      expect(bad.json.error.code).toBe("invalid_pin");
    }
    const old = await call(service.base, "POST", "/api/v1/auth/login", { body: { username: "luiz", password: "x" } });
    expect(old.status).toBe(400);
    expect(service.handle.db.query("SELECT kind, COUNT(*) AS n FROM auth_attempts GROUP BY kind").all()).toEqual([{ kind: "login", n: 1 }]);
  });

  // SPECSFY: SPEC-0039 AC-007 US-003 FR-005 NFR-002
  test("AC-007: the sixth wrong PIN from one IP is 429 too_many_attempts, even with the right PIN", async () => {
    service = await startAuthService();
    await createAccount(service);
    for (let i = 0; i < 5; i++) expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" } })).status).toBe(401);
    const limited = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } });
    expect(limited.status).toBe(429);
    expect(limited.json.error.code).toBe("too_many_attempts");
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    // Another address is not limited by this one.
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN }, headers: fromIp("100.64.0.9") })).status).toBe(200);
    service.clock.advance(15 * 60_000 + 1000);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } })).status).toBe(200);
  });
});

describe("global lock", () => {
  /** Sends `count` wrong PINs, four per address so the limit of one IP never answers. */
  async function spread(s: TestService, count: number, offset = 0) {
    for (let i = 0; i < count; i++) {
      const reply = await call(s.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" }, headers: fromIp(`10.0.${Math.floor((i + offset) / 4)}.1`) });
      expect(reply.status).toBe(401);
    }
  }

  // SPECSFY: SPEC-0039 AC-008 US-003 FR-006 NFR-002
  test("AC-008: 20 wrong PINs in one hour from many IPs lock the entry for everybody with 423 login_locked", async () => {
    service = await startAuthService();
    await createAccount(service);
    await spread(service, GLOBAL_MAX_FAILURES);
    const locked = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN }, headers: fromIp("192.168.7.7") });
    expect(locked.status).toBe(423);
    expect(locked.json.error.code).toBe("login_locked");
    expect(locked.json.error.retry_after).toBe(15 * 60);
    expect(locked.headers.get("retry-after")).toBe(String(15 * 60));
    expect(locked.headers.get("set-cookie")).toBeNull();
    const events = service.handle.db.query("SELECT detail FROM auth_events WHERE event = 'login_locked'").all() as Array<{ detail: string }>;
    expect(events).toHaveLength(1);
    expect(JSON.parse(events[0]!.detail)).toMatchObject({ failures: GLOBAL_MAX_FAILURES });
    expect(readFileSync(service.logPath, "utf8")).toContain("login_locked");
    // While locked the PIN is not even checked: a wrong one is not counted again.
    const before = (service.handle.db.query("SELECT COUNT(*) AS n FROM auth_attempts").get() as { n: number }).n;
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "111999" }, headers: fromIp("192.168.7.8") })).status).toBe(423);
    expect((service.handle.db.query("SELECT COUNT(*) AS n FROM auth_attempts").get() as { n: number }).n).toBe(before);
  });

  // SPECSFY: SPEC-0039 AC-008 US-003 FR-006 FR-004
  test("AC-008: the lock also refuses the PIN change, ends after 15 minutes and locks again on a new wrong PIN in the hour", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    await spread(service, 19);
    // The twentieth wrong PIN comes from the PIN change: it counts in the same global limit.
    const change = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: "730418", newPin: "205817" }, headers: fromIp("10.9.9.9") });
    expect(change.status).toBe(403);
    expect((await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "205817" } })).status).toBe(423);
    service.clock.advance(15 * 60_000 + 1000);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN }, headers: fromIp("10.8.8.8") })).status).toBe(200);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" }, headers: fromIp("10.8.8.9") })).status).toBe(401);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN }, headers: fromIp("10.8.8.10") })).status).toBe(423);
    service.clock.advance(61 * 60_000);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN }, headers: fromIp("10.8.8.11") })).status).toBe(200);
  });

  // SPECSFY: SPEC-0039 AC-023 US-003 FR-006 FR-008
  test("AC-023: the lock is read from service.db with its end and remaining seconds", async () => {
    service = await startAuthService();
    await createAccount(service);
    expect(readLoginLock(service.handle.db, Math.floor(service.clock.ms / 1000))).toEqual({ locked: false });
    await spread(service, GLOBAL_MAX_FAILURES);
    const now = Math.floor(service.clock.ms / 1000);
    const lock = readLoginLock(service.handle.db, now);
    expect(lock).toEqual({ locked: true, until: new Date((now + 900) * 1000).toISOString(), retryAfter: 900 });
    expect(readLoginLock(service.handle.db, now + 901)).toEqual({ locked: false });
  });
});

describe("change of the PIN", () => {
  // SPECSFY: SPEC-0039 AC-010 US-004 FR-004 NFR-001
  test("AC-010: POST /settings/pin with the current PIN stores the new hash and ends the other sessions", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const other = await login(service);
    const reply = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "205817" } });
    expect(reply.status).toBe(200);
    expect(reply.json.data).toEqual({ sessionsRevoked: 1 });
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie: other })).status).toBe(401);
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).status).toBe(200);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } })).status).toBe(401);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "205817" } })).status).toBe(200);
    expect(service.handle.db.query("SELECT COUNT(*) AS n FROM auth_events WHERE event = 'pin_changed'").get()).toEqual({ n: 1 });
    const gone = await call(service.base, "POST", "/api/v1/settings/password", { cookie, body: { currentPassword: "x", newPassword: "y" } });
    expect(gone.status).toBe(404);
  });

  // SPECSFY: SPEC-0039 AC-010 US-004 FR-004 FR-005
  test("AC-010: a wrong current PIN is 403 invalid_current_pin and counts in the limit of the IP", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    for (let i = 0; i < 5; i++) {
      const reply = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: "730418", newPin: "205817" } });
      expect(reply.status).toBe(403);
      expect(reply.json.error.code).toBe("invalid_current_pin");
    }
    expect((await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "205817" } })).status).toBe(429);
    expect(service.handle.db.query("SELECT kind, COUNT(*) AS n FROM auth_attempts GROUP BY kind").all()).toEqual([{ kind: "current_pin", n: 5 }]);
  });

  // SPECSFY: SPEC-0039 AC-010 US-004 FR-004 FR-002
  test("AC-010: a weak, malformed or repeated new PIN is 400 and nothing changes", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const weak = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "654321" } });
    expect(weak.json.error).toMatchObject({ code: "weak_pin", fields: { newPin: "weak_pin" } });
    const format = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "12ab56" } });
    expect(format.json.error).toMatchObject({ code: "invalid_pin", fields: { newPin: "invalid_pin" } });
    const same = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: PIN } });
    expect(same.json.error.fields).toEqual({ newPin: "same_as_current" });
    for (const reply of [weak, format, same]) expect(reply.status).toBe(400);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } })).status).toBe(200);
  });
});

describe("migration 0004", () => {
  /** A service.db at schema 3 with an account of username and password, sessions, key, MCP URL, permissions and one sample. */
  async function legacyDb(path: string): Promise<void> {
    const db = openServiceDb({ path, migrations: SERVICE_MIGRATIONS.slice(0, 3) });
    const hash = await Bun.password.hash("senha-antiga-longa", { algorithm: "argon2id", memoryCost: 1024, timeCost: 1 });
    const iso = new Date().toISOString();
    const now = Math.floor(Date.now() / 1000);
    db.query("INSERT INTO account (id, username, password_hash, created_at, password_changed_at) VALUES (1, 'luiz', ?, ?, ?)").run(hash, iso, iso);
    for (let i = 0; i < 2; i++) db.query("INSERT INTO sessions (token_digest, created_at, last_seen_at, expires_at) VALUES (?, ?, ?, ?)").run(new Uint8Array(32).fill(i + 1), now, now, now + 86_400);
    db.query("UPDATE service_settings SET value = 'true' WHERE key IN ('api.enabled', 'docker.enabled')").run();
    db.query("INSERT INTO credentials (kind, digest, prefix, created_at) VALUES ('api_key', ?, 'svk_abcd', ?)").run(new Uint8Array(32).fill(7), iso);
    db.query("INSERT INTO credentials (kind, digest, prefix, created_at) VALUES ('mcp_url', ?, 'Zm9vYmFy', ?)").run(new Uint8Array(32).fill(8), iso);
    db.query("INSERT INTO login_attempts (ip, ts, kind) VALUES ('1.2.3.4', ?, 'current_password')").run(now);
    db.query("INSERT INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, 1, 0, 0, 0, 1, 1, 0, 0, 1)").run(now);
    db.close();
  }

  // SPECSFY: SPEC-0039 AC-012 US-005 FR-009 NFR-001
  test("AC-012: an account with username and password goes back to the first run and keeps key, MCP URL, permissions and metrics", async () => {
    const path = join(env.home, ".setupvibe", "service.db");
    await legacyDb(path);
    const db = openServiceDb({ path });
    const n = (sql: string) => (db.query(sql).get() as { n: number }).n;
    // Spec 0059 added migration 0005; verify migration 0004 ran and the database reaches the latest schema.
    expect(n("SELECT COUNT(*) AS n FROM schema_migrations WHERE version = 4")).toBe(1);
    expect(n("SELECT MAX(version) AS n FROM schema_migrations")).toBe(latestServiceSchema());
    expect(n("SELECT COUNT(*) AS n FROM account")).toBe(0);
    expect(n("SELECT COUNT(*) AS n FROM sessions")).toBe(0);
    expect(n("SELECT COUNT(*) AS n FROM login_attempts")).toBe(0);
    const columns = (db.query("PRAGMA table_info(account)").all() as Array<{ name: string }>).map((c) => c.name);
    expect(columns).toEqual(["id", "pin_hash", "created_at", "pin_changed_at"]);
    expect(n("SELECT COUNT(*) AS n FROM credentials")).toBe(2);
    expect(n("SELECT COUNT(*) AS n FROM service_settings WHERE key IN ('api.enabled', 'docker.enabled') AND value = 'true'")).toBe(2);
    expect(n("SELECT COUNT(*) AS n FROM samples")).toBe(1);
    const code = (db.query("SELECT value FROM service_settings WHERE key = 'setup.code'").get() as { value: string }).value;
    expect(code).toMatch(/^[0-9A-Z]{10}$/);
    expect(JSON.parse((db.query("SELECT detail FROM auth_events WHERE event = 'pin_migration'").get() as { detail: string }).detail)).toEqual({ sessionsRevoked: 2 });
    const dump = JSON.stringify(db.query("SELECT * FROM account").all()) + JSON.stringify(db.query("SELECT * FROM auth_events").all());
    expect(dump).not.toContain("argon2id");
    expect(dump).not.toContain("luiz");
    db.close();
    // Applied once: opening again changes nothing.
    const again = openServiceDb({ path });
    expect((again.query("SELECT COUNT(*) AS n FROM schema_migrations WHERE version = 4").get() as { n: number }).n).toBe(1);
    expect((again.query("SELECT value FROM service_settings WHERE key = 'setup.code'").get() as { value: string }).value).toBe(code);
    again.close();
  });

  // SPECSFY: SPEC-0039 AC-019 US-005 FR-009 FR-001
  test("AC-019: after the migration the service shows the new code on the terminal and the setup takes the PIN", async () => {
    await legacyDb(join(env.home, ".setupvibe", "service.db"));
    service = await startAuthService();
    const code = storedSetupCode(service);
    expect(service.announced.join("\n")).toContain(`${code.slice(0, 5)}-${code.slice(5)}`);
    expect((await call(service.base, "GET", "/api/v1/auth/session")).json.data.setupRequired).toBe(true);
    expect((await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } })).status).toBe(409);
    expect((await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service) })).status).toBe(201);
    expect((await call(service.base, "GET", "/api/v1/auth/session")).json.data).toMatchObject({ setupRequired: false, apiEnabled: true });
  });

  // SPECSFY: SPEC-0039 AC-020 US-005 FR-009
  test("AC-020: a fresh database reaches schema 4 with an empty account and a setup code", () => {
    const db = openServiceDb({ path: join(env.home, ".setupvibe", "fresh.db") });
    // Spec 0059 added migration 0005; verify migration 0004 ran and a fresh database reaches the latest schema.
    expect((db.query("SELECT COUNT(*) AS n FROM schema_migrations WHERE version = 4").get() as { n: number }).n).toBe(1);
    expect((db.query("SELECT MAX(version) AS n FROM schema_migrations").get() as { n: number }).n).toBe(latestServiceSchema());
    expect(db.query("SELECT COUNT(*) AS n FROM account").get()).toEqual({ n: 0 });
    expect(db.query("SELECT COUNT(*) AS n FROM auth_events").get()).toEqual({ n: 0 });
    expect(db.query("SELECT 1 FROM service_settings WHERE key = 'setup.code'").get()).toBeTruthy();
    db.close();
  });
});

describe("secrecy and timing", () => {
  // SPECSFY: SPEC-0039 AC-013 NFR-001 US-002 FR-003
  test("AC-013: the PIN never reaches the log, the events, an answer or the database in clear text", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" } });
    const ok = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } });
    const change = await call(service.base, "POST", "/api/v1/settings/pin", { cookie, body: { currentPin: PIN, newPin: "205817" } });
    await call(service.base, "POST", "/api/v1/setup", { body: setupBody(service) });
    const persisted = persistedText(service);
    for (const pin of [PIN, "730418", "205817"]) {
      expect(persisted).not.toContain(pin);
      for (const reply of [ok, change]) expect(reply.text).not.toContain(pin);
    }
    expect(persisted).toContain("login_failed");
    expect(persisted).toContain("pin_changed");
  });

  // SPECSFY: SPEC-0039 AC-014 NFR-002 US-002 FR-003
  test("AC-014: a wrong PIN and a missing account both run one argon2id verification", async () => {
    const verify = spyOn(Bun.password, "verify");
    try {
      const hash = await Bun.password.hash(PIN, { algorithm: "argon2id", ...TEST_PASSWORD_PARAMS });
      verify.mockClear();
      expect(await checkPin("730418", hash, TEST_PASSWORD_PARAMS)).toBe(false);
      expect(await checkPin("730418", undefined, TEST_PASSWORD_PARAMS)).toBe(false);
      expect(await checkPin(PIN, hash, TEST_PASSWORD_PARAMS)).toBe(true);
      expect(verify).toHaveBeenCalledTimes(3);
      for (const args of verify.mock.calls) expect(args[2]).toBe("argon2id");
    } finally {
      verify.mockRestore();
    }
    service = await startAuthService();
    const spy = spyOn(Bun.password, "verify");
    try {
      const reply = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" } });
      expect(reply.status).toBe(409);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  // SPECSFY: SPEC-0039 AC-014 NFR-002 FR-005
  test("AC-014: wrong PIN answers are the same body for every wrong PIN", async () => {
    service = await startAuthService();
    await createAccount(service);
    const a = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "730418" } });
    const b = await call(service.base, "POST", "/api/v1/auth/login", { body: { pin: "000001" } });
    expect(a.status).toBe(401);
    expect(a.text).toBe(b.text);
  });
});

describe("contracts that stay", () => {
  // SPECSFY: SPEC-0039 AC-017 NFR-003 FR-003
  test("AC-017: the API key and the MCP URL keep working with a session opened by PIN", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const key = await call(service.base, "POST", "/api/v1/settings/api-key", { cookie });
    expect(key.status).toBe(201);
    const echo = await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key.json.data.key}` } });
    expect(echo.json.data.principal).toEqual({ kind: "key", credential: "api_key" });
    const mcp = await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie });
    expect(mcp.status).toBe(201);
    expect(mcp.json.data.url).toContain("/mcp/");
  });

  // SPECSFY: SPEC-0039 AC-018 FR-003 FR-004 FR-006
  test("AC-018: the OpenAPI document describes the PIN routes, the 423 lock and no username", () => {
    const text = JSON.stringify(PIN_ROUTES);
    expect(Object.keys(PIN_ROUTES).sort()).toEqual(["/api/v1/auth/login", "/api/v1/auth/session", "/api/v1/settings/pin", "/api/v1/setup"]);
    expect(text).toContain("login_locked");
    expect(text).toContain("weak_pin");
    expect(text).toContain("^[0-9]{6}$");
    expect(text).not.toContain("username");
    expect(text).not.toContain("password");
  });
});

