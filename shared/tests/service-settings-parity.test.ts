/**
 * Settings of the service outside the web (spec 0030, FR-012 to FR-014):
 * the CLI commands the TUI and the web need for parity (`service api-key
 * create|revoke`, `service settings`, the fields of `service status
 * --json`), the routes of the MCP URL under `/api/v1/settings/mcp-url` and
 * the limiter of wrong API keys, separate from the login limiter and from
 * the MCP one.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { AppError } from "../core/app/errors";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { openServiceDb } from "../service/db";
import { serviceDeps } from "../commands/service";
import { call, createAccount, persistedText, PIN, startAuthService, tempHome, type TestService } from "./fixtures/service-auth";

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;
const saved = { runner: serviceDeps.runner, unitDir: serviceDeps.unitDir };

beforeEach(() => {
  env = tempHome("sv-set-");
  // service status asks systemctl: a unit folder without the unit and a quiet runner keep the test off the host.
  serviceDeps.unitDir = env.home;
  serviceDeps.runner = { exec: async () => ({ code: 1, stdout: "", stderr: "" }) } as unknown as typeof serviceDeps.runner;
});
afterEach(async () => {
  await service?.stop();
  service = undefined;
  Object.assign(serviceDeps, saved);
  env.restore();
});

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

/** Runs `setupvibe <id> service <path...>` in process with --json. */
async function cli(id: EditionId, path: string[], options: Record<string, string | boolean> = {}) {
  const command = find(id, ["service", ...path]);
  if (!command?.run) return { code: -1, data: {} as Record<string, any>, text: "missing command" };
  const ctx: Context = { args: [], options, json: true, path: ["service", ...path], stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await withEdition(id, () => command.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: (r.data ?? {}) as Record<string, any>, text: typeof r.text === "function" ? r.text() : r.text ?? "" };
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, data: {} as Record<string, any>, text: error.message };
    throw error;
  }
}

const keyRow = (s: TestService) => s.handle.db.query("SELECT prefix, digest FROM credentials WHERE kind = 'api_key'").get() as { prefix: string; digest: Uint8Array } | null;

describe("CLI das configurações do serviço", () => {
  // SPECSFY: SPEC-0030 AC-026 US-005 FR-012 FR-009 NFR-001 NFR-003
  test("AC-026 service api-key create mostra a chave uma vez e revoke a invalida", async () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as const) {
      expect(find(id, ["service", "api-key", "create"])?.name, id).toBe("create");
      expect(find(id, ["service", "api-key", "revoke"])?.name, id).toBe("revoke");
      expect(find(id, ["service", "settings"])?.name, id).toBe("settings");
    }
    const none = await cli("server", ["api-key", "create"]);
    expect(none.code).toBe(ExitCode.NOT_FOUND);

    service = await startAuthService();
    const cookie = await createAccount(service);
    const dry = await cli("server", ["api-key", "create"], { "dry-run": true });
    expect(dry.code).toBe(0);
    expect(dry.data.dryRun).toBe(true);
    expect(JSON.stringify(dry.data)).not.toMatch(/svk_[A-Za-z0-9_-]{43}/);
    expect(keyRow(service)).toBeNull();

    const created = await cli("server", ["api-key", "create"]);
    expect(created.code).toBe(0);
    const key = created.data.key as string;
    expect(key).toMatch(/^svk_[A-Za-z0-9_-]{43}$/);
    expect(created.data.prefix).toBe(key.slice(0, 8));
    expect(Buffer.from(keyRow(service)!.digest).toString("hex")).toBe(createHash("sha256").update(key).digest("hex"));
    expect((await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } })).status).toBe(200);

    // The key is shown once: neither the status, the settings route, the log nor the tables carry it.
    const status = await cli("server", ["status"]);
    expect(JSON.stringify(status.data)).not.toContain(key);
    expect(status.data.apiKey).toEqual({ exists: true, prefix: key.slice(0, 8) });
    expect((await call(service.base, "GET", "/api/v1/settings", { cookie })).text).not.toContain(key);
    expect(persistedText(service)).not.toContain(key);

    const revoked = await cli("server", ["api-key", "revoke"]);
    expect([revoked.code, revoked.data.revoked]).toEqual([0, true]);
    expect(keyRow(service)).toBeNull();
    expect((await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } })).status).toBe(401);
    const again = await cli("server", ["api-key", "revoke"]);
    expect([again.code, again.data.revoked]).toEqual([0, false]);
    const events = service.handle.db.query("SELECT event FROM auth_events WHERE event LIKE 'api_key_%' ORDER BY id").all() as Array<{ event: string }>;
    expect(events.map((e) => e.event)).toEqual(["api_key_created", "api_key_revoked"]);
  });

  // SPECSFY: SPEC-0030 AC-027 US-003 FR-012 FR-007 NFR-003
  test("AC-027 service settings lê e grava as duas permissões com --dry-run e recusa valor errado", async () => {
    service = await startAuthService();
    expect((await cli("server", ["settings"])).code).toBe(ExitCode.NOT_FOUND);
    await createAccount(service, { apiEnabled: false, dockerEnabled: false });
    const read = await cli("server", ["settings"]);
    expect(read.code).toBe(0);
    expect(read.data).toMatchObject({ apiEnabled: false, dockerEnabled: false });
    expect(typeof read.data.docker.socketAccessible).toBe("boolean");

    const preview = await cli("server", ["settings"], { api: "on", "dry-run": true });
    expect([preview.code, preview.data.dryRun, preview.data.apiEnabled]).toEqual([0, true, true]);
    expect((await cli("server", ["settings"])).data.apiEnabled).toBe(false);

    const written = await cli("server", ["settings"], { api: "on", docker: "on" });
    expect(written.code).toBe(0);
    expect(written.data).toMatchObject({ apiEnabled: true, dockerEnabled: true });
    expect(written.data.changed.sort()).toEqual(["apiEnabled", "dockerEnabled"]);
    const view = await call(service.base, "GET", "/api/v1/settings", { cookie: await (await import("./fixtures/service-auth")).login(service) });
    expect(view.json.data).toMatchObject({ apiEnabled: true, dockerEnabled: true });
    const events = service.handle.db.query("SELECT detail FROM auth_events WHERE event = 'settings_changed'").all() as Array<{ detail: string }>;
    expect(events).toHaveLength(2);

    const bad = await cli("server", ["settings"], { api: "talvez" });
    expect(bad.code).toBe(ExitCode.USAGE);
    expect((await cli("server", ["settings"], { docker: "off" })).data.dockerEnabled).toBe(false);
  });

  // SPECSFY: SPEC-0030 AC-028 US-003 US-005 FR-012 NFR-001
  test("AC-028 service status --json informa API, Docker, chave e URL do MCP só pelo prefixo", async () => {
    const empty = await cli("server", ["status"]);
    expect(empty.data.api).toEqual({ enabled: false });
    expect(empty.data.docker).toEqual({ enabled: false });
    expect(empty.data.apiKey).toEqual({ exists: false });
    expect(empty.data.mcpUrl).toEqual({ enabled: false });

    service = await startAuthService();
    const cookie = await createAccount(service, { apiEnabled: true, dockerEnabled: true });
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    const url = (await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie })).json.data.url as string;
    const hash = url.split("/mcp/")[1]!;
    const status = await cli("server", ["status"]);
    expect(status.data.api).toEqual({ enabled: true });
    expect(status.data.docker).toEqual({ enabled: true });
    expect(status.data.apiKey).toEqual({ exists: true, prefix: key.slice(0, 8) });
    expect(status.data.mcpUrl).toEqual({ enabled: true, prefix: hash.slice(0, 8) });
    const text = JSON.stringify(status.data);
    expect(text).not.toContain(key);
    expect(text).not.toContain(hash);
  });
});

describe("URL do MCP nas configurações", () => {
  // SPECSFY: SPEC-0030 AC-029 US-005 FR-013 NFR-001
  test("AC-029 POST cria e troca a URL, que aparece só na resposta", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    const before = await call(service.base, "GET", "/api/v1/settings/mcp-url", { cookie });
    expect(before.status).toBe(200);
    expect(before.json.data).toEqual({ enabled: false, prefix: null, created_at: null, last_used_at: null });
    const created = await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie });
    expect(created.status).toBe(201);
    const url = created.json.data.url as string;
    const hash = url.split("/mcp/")[1]!;
    expect(hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.startsWith("http://")).toBe(true);
    expect(created.json.data.prefix).toBe(hash.slice(0, 8));
    const status = await call(service.base, "GET", "/api/v1/settings/mcp-url", { cookie });
    expect(status.json.data.enabled).toBe(true);
    expect(status.text).not.toContain(hash);
    const settings = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(settings.json.data.mcpUrl).toMatchObject({ enabled: true, prefix: hash.slice(0, 8) });
    expect(settings.text).not.toContain(hash);
    const rotated = await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie });
    expect(rotated.status).toBe(201);
    expect(rotated.json.data.url).not.toBe(url);
    const { verifyMcpHash } = await import("../service/mcp-http/token");
    expect(verifyMcpHash(hash, service.handle.db)).toBeUndefined();
    expect(verifyMcpHash(rotated.json.data.url.split("/mcp/")[1], service.handle.db)).toBeDefined();
    expect(persistedText(service)).not.toContain(hash);
    expect(readFileSync(service.logPath, "utf8")).not.toContain(rotated.json.data.url.split("/mcp/")[1]);
  });

  // SPECSFY: SPEC-0030 AC-030 US-005 FR-013 NFR-004
  test("AC-030 DELETE revoga a URL de forma idempotente e registra o evento", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service);
    await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie });
    const revoked = await call(service.base, "DELETE", "/api/v1/settings/mcp-url", { cookie });
    expect(revoked.status).toBe(204);
    expect((await call(service.base, "GET", "/api/v1/settings/mcp-url", { cookie })).json.data.enabled).toBe(false);
    expect((await call(service.base, "DELETE", "/api/v1/settings/mcp-url", { cookie })).status).toBe(204);
    const events = service.handle.db.query("SELECT event FROM auth_events WHERE event LIKE 'mcp_url_%' ORDER BY id").all() as Array<{ event: string }>;
    expect(events.map((e) => e.event)).toEqual(["mcp_url_created", "mcp_url_revoked"]);
  });

  // SPECSFY: SPEC-0030 AC-031 US-005 FR-013 FR-005 FR-006
  test("AC-031 as rotas da URL do MCP aceitam só sessão e a própria origem", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service, { apiEnabled: true });
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    for (const method of ["GET", "POST", "DELETE"]) {
      const withKey = await call(service.base, method, "/api/v1/settings/mcp-url", { headers: { Authorization: `Bearer ${key}` } });
      expect([withKey.status, withKey.json.error.code], method).toEqual([403, "session_required"]);
      const anonymous = await call(service.base, method, "/api/v1/settings/mcp-url");
      expect(anonymous.status, method).toBe(401);
    }
    const cross = await call(service.base, "POST", "/api/v1/settings/mcp-url", { cookie, headers: { Origin: "http://evil.example" } });
    expect([cross.status, cross.json.error.code]).toEqual([403, "cross_origin"]);
    expect(service.router.routes().filter((r) => r.path === "/api/v1/settings/mcp-url").map((r) => r.auth)).toEqual(["session", "session", "session"]);
  });
});

describe("limitador de chave da API inválida", () => {
  /** Service with an account, the API on, a valid key and five wrong keys already sent from the test IP. */
  async function fiveWrongKeys() {
    service = await startAuthService();
    const cookie = await createAccount(service, { apiEnabled: true });
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;
    for (let i = 0; i < 5; i++) {
      const wrong = await call(service.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer svk_${"x".repeat(43)}` } });
      expect([wrong.status, wrong.json.error.code]).toEqual([401, "invalid_key"]);
    }
    return { cookie, key };
  }

  // SPECSFY: SPEC-0030 AC-032 US-005 FR-014 NFR-002
  test("AC-032 cinco chaves erradas do mesmo IP levam a 429 mesmo com a chave certa", async () => {
    const { key } = await fiveWrongKeys();
    const blocked = await call(service!.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } });
    expect([blocked.status, blocked.json.error.code]).toEqual([429, "too_many_attempts"]);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(persistedText(service!)).not.toContain(key);
    expect(persistedText(service!)).toContain("api_key_rate_limited");
  });

  // SPECSFY: SPEC-0030 AC-033 US-002 FR-014 FR-009
  // SPECSFY: SPEC-0039 AC-017 NFR-003 FR-003
  test("AC-033 o limite da chave é próprio: sessão e login do mesmo IP seguem e login_attempts fica vazio", async () => {
    const { cookie } = await fiveWrongKeys();
    expect((await call(service!.base, "GET", "/api/v1/test/echo", { cookie })).status).toBe(200);
    expect((await call(service!.base, "POST", "/api/v1/auth/login", { body: { pin: PIN } })).status).toBe(200);
    expect((service!.handle.db.query("SELECT COUNT(*) AS n FROM auth_attempts").get() as { n: number }).n).toBe(0);
  });

  // SPECSFY: SPEC-0030 AC-034 US-005 FR-014
  test("AC-034 passados 15 minutos da falha mais antiga a chave certa volta a responder", async () => {
    const { key } = await fiveWrongKeys();
    service!.clock.advance(15 * 60_000 + 1000);
    expect((await call(service!.base, "GET", "/api/v1/test/echo", { headers: { Authorization: `Bearer ${key}` } })).status).toBe(200);
  });
});
