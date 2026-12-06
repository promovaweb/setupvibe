/**
 * First run of the service (spec 0030, US-001): setup state, account
 * creation with the terminal code, wrong codes, concurrency, field rules
 * and the code shown only on the terminal.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { dockerAccessEnabled } from "../service/collector";
import { serviceDeps } from "../commands/service";
import { dryRunner } from "../exec/runner";
import { call, freePort, PASSWORD, persistedText, startAuthService, storedSetupCode, tempHome, type TestService } from "./fixtures/service-auth";
import { validatePassword, validateUsername } from "../service/auth/passwords";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;
const savedDeps = { ...serviceDeps };

beforeEach(() => {
  env = tempHome("sv-setup-");
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  Object.assign(serviceDeps, savedDeps);
  env.restore();
});

const body = (s: TestService, extra: Record<string, unknown> = {}) => ({ setupCode: storedSetupCode(s), username: "luiz", password: "x".repeat(16), apiEnabled: true, dockerEnabled: false, ...extra });
const accounts = (s: TestService) => (s.handle.db.query("SELECT COUNT(*) AS n FROM account").get() as { n: number }).n;

describe("first run", () => {
  // SPECSFY: SPEC-0030 AC-001 US-001 FR-001 FR-002
  test("sem conta exige configuração e protege as rotas", async () => {
    service = await startAuthService();
    const setup = await call(service.base, "GET", "/api/v1/setup");
    expect(setup.status).toBe(200);
    expect(setup.text).toBe("{\"ok\":true,\"data\":{\"required\":true}}");
    const settings = await call(service.base, "GET", "/api/v1/settings");
    expect(settings.status).toBe(409);
    expect(settings.json.error.code).toBe("setup_required");
    const echo = await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: "Bearer svk_x" } });
    expect(echo.status).toBe(409);
    const page = await call(service.base, "GET", "/dashboard");
    expect(page.status).toBe(303);
    expect(page.headers.get("location")).toBe("/setup");
    expect((await call(service.base, "GET", "/healthz")).status).toBe(200);
  });

  // SPECSFY: SPEC-0030 AC-002 US-001 FR-001 FR-007 NFR-001
  test("criação com código abre sessão e grava permissões", async () => {
    service = await startAuthService();
    const code = storedSetupCode(service);
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{10}$/);
    const password = "senha-de-16-cars";
    const reply = await call(service.base, "POST", "/api/v1/setup", { body: { setupCode: `${code.slice(0, 5).toLowerCase()}-${code.slice(5)}`, username: "luiz", password, apiEnabled: true, dockerEnabled: false } });
    expect(reply.status).toBe(201);
    expect(reply.json.data).toMatchObject({ username: "luiz", apiEnabled: true, dockerEnabled: false });
    const cookie = reply.headers.get("set-cookie") ?? "";
    expect(cookie).toStartWith("setupvibe_session=");
    for (const leak of [password, "password", "hash", "digest", code, "setupCode"]) expect(reply.text).not.toContain(leak);
    const row = service.handle.db.query("SELECT password_hash FROM account WHERE id = 1").get() as { password_hash: string };
    expect(row.password_hash).toStartWith("$argon2id$");
    expect(storedSetupCode(service)).toBe("");
    expect(dockerAccessEnabled()).toBe(false);
    expect(persistedText(service)).not.toContain(password);
    const session = await call(service.base, "GET", "/api/v1/auth/session", { cookie: reply.cookie });
    expect(session.json.data).toMatchObject({ authenticated: true, username: "luiz", setupRequired: false, apiEnabled: true, dockerEnabled: false });
  });

  // SPECSFY: SPEC-0030 AC-003 US-001 FR-001 NFR-001 NFR-002
  test("código errado dá 403 e o sexto dá 429", async () => {
    service = await startAuthService();
    const missing = await call(service.base, "POST", "/api/v1/setup", { body: { username: "luiz", password: PASSWORD, apiEnabled: false, dockerEnabled: false } });
    expect(missing.status).toBe(403);
    expect(missing.json.error.code).toBe("invalid_setup_code");
    for (let i = 0; i < 4; i++) {
      const wrong = await call(service.base, "POST", "/api/v1/setup", { body: body(service, { setupCode: "AAAAAAAAAA" }) });
      expect(wrong.status).toBe(403);
      expect(wrong.json.error.code).toBe("invalid_setup_code");
    }
    expect(accounts(service)).toBe(0);
    const sixth = await call(service.base, "POST", "/api/v1/setup", { body: body(service) });
    expect(sixth.status).toBe(429);
    expect(Number(sixth.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(accounts(service)).toBe(0);
  });

  // SPECSFY: SPEC-0030 AC-004 US-001 FR-001 FR-002 NFR-004
  test("segunda criação dá 409 e envios simultâneos criam uma conta", async () => {
    service = await startAuthService();
    const valid = body(service);
    const replies = await Promise.all([call(service.base, "POST", "/api/v1/setup", { body: valid }), call(service.base, "POST", "/api/v1/setup", { body: valid })]);
    expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(replies.find((r) => r.status === 409)!.json.error.code).toBe("already_configured");
    expect(accounts(service)).toBe(1);
    const again = await call(service.base, "POST", "/api/v1/setup", { body: valid });
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("already_configured");
    expect((await call(service.base, "GET", "/api/v1/setup")).json.data).toEqual({ required: false });
  });

  // SPECSFY: SPEC-0030 AC-005 US-001 FR-001 NFR-001
  test("campos fora da regra dão 400 com error.fields", async () => {
    expect(validateUsername("Lu")).toBe("too_short");
    expect(validateUsername("luiz@x")).toBe("invalid_format");
    expect(validateUsername("x".repeat(33))).toBe("too_long");
    expect(validateUsername("luiz.eof_1-a")).toBeUndefined();
    expect(validatePassword("curta")).toBe("too_short");
    expect(validatePassword("x".repeat(257))).toBe("too_long");
    expect(validatePassword(undefined)).toBe("required");
    service = await startAuthService();
    const cases: Array<[string, string, string]> = [
      ["Lu", "senha-boa-e-longa-1", "username"],
      ["luiz@x", "senha-boa-e-longa-1", "username"],
      ["luiz", "curta", "password"],
      ["luiz", "y".repeat(257), "password"],
    ];
    for (const [username, password, field] of cases) {
      const reply = await call(service.base, "POST", "/api/v1/setup", { body: body(service, { username, password }) });
      expect(reply.status).toBe(400);
      expect(reply.json.error.code).toBe("validation");
      expect(Object.keys(reply.json.error.fields)).toContain(field);
      expect(reply.text).not.toContain(password);
    }
    const typed = await call(service.base, "POST", "/api/v1/setup", { body: body(service, { apiEnabled: "sim" }) });
    expect(typed.status).toBe(400);
    expect(typed.json.error.fields.apiEnabled).toBeDefined();
    const broken = await call(service.base, "POST", "/api/v1/setup", { raw: "{\"password\":\"segredo-quebrado" });
    expect(broken.status).toBe(400);
    expect(broken.json.error.code).toBe("validation");
    expect(broken.text).not.toContain("segredo-quebrado");
    expect(accounts(service)).toBe(0);
  });

  // SPECSFY: SPEC-0030 AC-024 US-001 FR-001 NFR-001 NFR-003
  test("código aparece no terminal e nunca no HTTP", async () => {
    const port = freePort();
    service = await startAuthService({ port });
    const code = storedSetupCode(service);
    const shown = service.announced.filter((line) => line.includes(`${code.slice(0, 5)}-${code.slice(5)}`));
    expect(shown).toHaveLength(1);
    expect(service.announced.join("\n")).toMatch(/[0-9A-Z]{5}-[0-9A-Z]{5}/);
    serviceDeps.runner = dryRunner({});
    const status = (await withEdition("server", () => {
      let c: Command | undefined = root;
      for (const name of ["service", "status"]) c = c?.subcommands?.find((s) => s.name === name);
      const ctx: Context = { args: [], options: {}, json: true, path: ["service", "status"], stdout: () => {}, stderr: () => {}, interactive: false };
      return c!.run!(ctx);
    })) as Result;
    expect((status.data as Record<string, unknown>).setupCode).toBe(`${code.slice(0, 5)}-${code.slice(5)}`);
    expect((status.data as Record<string, unknown>).setupRequired).toBe(true);
    const log = readFileSync(service.logPath, "utf8");
    expect(log).toContain("setup_pending");
    expect(log).not.toContain(code);
    expect(log).not.toContain(code.slice(5));
    const replies = await Promise.all(["/api/v1/setup", "/api/v1/auth/session", "/api/v1/settings", "/healthz", "/nope"].map((p) => call(service!.base, "GET", p)));
    for (const r of replies) expect(`${r.text} ${[...r.headers].join(" ")}`).not.toContain(code);
    const created = await call(service.base, "POST", "/api/v1/setup", { body: body(service) });
    expect(created.text).not.toContain(code);
    const after = (await withEdition("server", () => {
      let c: Command | undefined = root;
      for (const name of ["service", "status"]) c = c?.subcommands?.find((s) => s.name === name);
      return c!.run!({ args: [], options: {}, json: true, path: ["service", "status"], stdout: () => {}, stderr: () => {}, interactive: false });
    })) as Result;
    expect((after.data as Record<string, unknown>).setupCode).toBeUndefined();
    expect((after.data as Record<string, unknown>).setupRequired).toBe(false);
  });
});
