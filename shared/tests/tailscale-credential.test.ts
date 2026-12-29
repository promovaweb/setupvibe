/**
 * One Tailscale credential (spec 0117, lot 1): the API transport, the
 * connect, show and remove commands and the vault. Every case runs with a
 * fake HTTP transport, a fake local client, a fake clock and a temporary
 * SETUPVIBE_HOME; the global fetch fails, so nothing reaches the network,
 * and the real `tailscale` of the machine is never called.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Options } from "../core/cli/registry";
import { tailscaleDeps } from "../tailscale/manage.ts";

// Loaded at run time so a missing module fails an assertion, not the import.
const api = (await import("../tailscale/api.ts").catch(() => ({}))) as Record<string, any>;
const cred = (await import("../tailscale/credential.ts").catch(() => ({}))) as Record<string, any>;
const network = (await import("../commands/tailscale-network.ts").catch(() => ({}))) as Record<string, any>;

// Probe values: none of them may show up outside the vault.
const CLIENT_ID = "kPROBE0117CNTRL";
const CLIENT_SECRET = "tskey-client-kPROBE0117CNTRL-SecretProbeValue0117xyz";
const API_TOKEN = "tskey-api-kTOKEN0117CNTRL-TokenProbeValue0117xyz";
const ACCESS_TOKEN = "AccessTokenProbe0117OneHour";
const NOW = Date.parse("2026-12-29T12:00:00Z");

interface Call { method: string; url: string; path: string; headers: Record<string, string>; body?: string; redirect?: string; hasSignal: boolean }
interface Reply { status?: number; body?: unknown; headers?: Record<string, string> }
type Route = Reply | ((call: Call, n: number) => Reply | Promise<Reply>);

/** A fake HTTP transport keyed by "METHOD /path"; unknown routes answer 404. */
function fakeApi(routes: Record<string, Route>) {
  const calls: Call[] = [];
  const hits: Record<string, number> = {};
  const fetch = async (url: string, init: any) => {
    const u = new URL(url);
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries((init?.headers ?? {}) as Record<string, string>)) headers[k.toLowerCase()] = String(v);
    const call: Call = { method: init?.method ?? "GET", url, path: u.pathname, headers, body: init?.body === undefined ? undefined : String(init.body), redirect: init?.redirect, hasSignal: Boolean(init?.signal) };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    hits[key] = (hits[key] ?? 0) + 1;
    const route = routes[key];
    if (!route) return new Response(JSON.stringify({ message: "not found" }), { status: 404 });
    const r = typeof route === "function" ? await route(call, hits[key]!) : route;
    const body = typeof r.body === "string" ? r.body : JSON.stringify(r.body ?? {});
    return new Response(body, { status: r.status ?? 200, headers: r.headers ?? { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

const DEVICES = {
  devices: [
    { id: "1001", nodeId: "nSELF1CNTRL", name: "vps-01.tail1234.ts.net", hostname: "vps-01", addresses: ["100.64.0.1"], tags: ["tag:server"], user: "ana@example.com", authorized: true, expires: "2027-06-01T00:00:00Z", keyExpiryDisabled: false, lastSeen: null, connectedToControl: true, updateAvailable: false, clientVersion: "1.104.6", os: "linux" },
    { id: "1002", nodeId: "nWEB2CNTRL", name: "web-2.tail1234.ts.net", hostname: "web-2", addresses: ["100.64.0.5"], tags: [], user: "ana@example.com", authorized: false, expires: "2027-01-05T00:00:00Z", keyExpiryDisabled: false, lastSeen: "2026-12-28T10:00:00Z", connectedToControl: false, updateAvailable: true, clientVersion: "1.100.0", os: "linux" },
  ],
};

const oauthRoutes = (scope = "all"): Record<string, Route> => ({
  "POST /api/v2/oauth/token": { body: { access_token: ACCESS_TOKEN, token_type: "Bearer", expires_in: 3600, scope } },
  "GET /api/v2/tailnet/-/devices": { body: DEVICES },
});

let home = "";
let savedEnv: Record<string, string | undefined> = {};
const savedApiDeps = { ...(api.tailscaleApiDeps ?? {}) };
const savedNetDeps = { ...(network.tailscaleNetworkDeps ?? {}) };
const savedTsDeps = { ...tailscaleDeps };
const savedFetch = globalThis.fetch;
let execCalls: Array<{ argv: string[]; input?: string; env?: Record<string, string> }> = [];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-ts-cred-"));
  savedEnv = { SETUPVIBE_HOME: process.env.SETUPVIBE_HOME, SETUPVIBE_MASTER_KEY: process.env.SETUPVIBE_MASTER_KEY };
  process.env.SETUPVIBE_HOME = home;
  delete process.env.SETUPVIBE_MASTER_KEY;
  // NFR-002: the global fetch fails; only the injected transport answers.
  globalThis.fetch = (() => Promise.reject(new Error("real network called"))) as unknown as typeof fetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, { now: () => NOW, sleep: async () => {} });
  execCalls = [];
  Object.assign(tailscaleDeps, {
    exec: async (cmd: { argv: string[]; input?: string; env?: Record<string, string> }) => {
      execCalls.push(cmd);
      if (cmd.argv.includes("status")) return { code: 0, stdout: JSON.stringify({ BackendState: "NeedsLogin", Self: {} }), stderr: "" };
      throw new Error(`unexpected tailscale call ${cmd.argv.join(" ")}`);
    },
    detach: () => { throw new Error("detach not expected"); },
  });
});

afterEach(() => {
  globalThis.fetch = savedFetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, savedApiDeps);
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, savedNetDeps);
  Object.assign(tailscaleDeps, savedTsDeps);
  for (const [k, v] of Object.entries(savedEnv)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  rmSync(home, { recursive: true, force: true });
});

function useApi(routes: Record<string, Route>) {
  const fake = fakeApi(routes);
  if (api.tailscaleApiDeps) api.tailscaleApiDeps.fetch = fake.fetch;
  return fake;
}

function stdin(text: string) {
  if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readStdin = async () => text;
}

function find(path: string[], id: EditionId = "server"): Command | undefined {
  return withEdition(id, () => {
    let node: Command | undefined = root.subcommands?.find((c) => c.name === "tailscale");
    for (const name of path) node = node?.subcommands?.find((c) => c.name === name);
    return node;
  });
}

interface Outcome { code: number; data: any; text: string; message: string; out: string[]; err: string[] }

async function run(path: string[], options: Options = {}, args: string[] = [], interactive = false, json = true): Promise<Outcome> {
  const out: string[] = [];
  const err: string[] = [];
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined, text: "", message: `missing command tailscale ${path.join(" ")}`, out, err };
  const ctx: Context = { path: ["tailscale", ...path], args, json, interactive, stdout: (t) => out.push(t), stderr: (t) => err.push(t), options };
  try {
    const r = await withEdition("server", async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data, text, message: text, out, err };
  } catch (e) {
    const x = e as { code?: number; message?: string; details?: unknown };
    return { code: x.code ?? 1, data: x.details, text: "", message: String(x.message ?? e), out, err };
  }
}

/** Every file under the temporary home, as text. */
function homeFiles(): string {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [readFileSync(join(dir, e.name), "utf8")]));
  return existsSync(home) ? walk(home).join("\n") : "";
}

/** Everything a person or another program could see from a run. */
function surfaces(r: Outcome, fake?: { calls: Call[] }): string {
  return [
    JSON.stringify(r.data ?? null), r.text, r.message, ...r.out, ...r.err,
    JSON.stringify(execCalls), JSON.stringify(process.env), process.argv.join(" "),
    homeFiles(),
    ...(fake?.calls ?? []).filter((c) => c.path !== "/api/v2/oauth/token").map((c) => `${c.url} ${c.body ?? ""}`),
  ].join("\n");
}

const PROBES = [CLIENT_SECRET, API_TOKEN, ACCESS_TOKEN, "SecretProbeValue0117", "TokenProbeValue0117"];
const expectClean = (text: string) => { for (const p of PROBES) expect(text).not.toContain(p); };

const connectOauth = async (options: Options = {}, scope = "all") => {
  const fake = useApi(oauthRoutes(scope));
  stdin(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
  return { fake, r: await run(["credential", "connect"], options) };
};

describe("AC-001 passo a passo e formato", () => {
  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-001
  test("AC-001 num terminal sem credencial mostra os passos, o link, recomenda o OAuth com all e pede o valor oculto", async () => {
    useApi(oauthRoutes());
    const labels: string[] = [];
    let call = 0;
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readHidden = async (label: string) => { labels.push(label); return [CLIENT_ID, CLIENT_SECRET][call++] ?? ""; };
    stdin("must not be read");
    const r = await run(["credential", "connect"], {}, [], true, false);
    expect(r.code).toBe(0);
    const shown = [...r.err, ...r.out, r.text].join("\n");
    expect(shown).toContain("https://console.tailscale.com/admin/settings/trust-credentials");
    expect(shown).toMatch(/OAuth/);
    expect(shown).toMatch(/\ball\b/);
    expect(labels.length).toBe(2);
    expectClean(surfaces(r));
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-001
  test("AC-001 duas linhas são um cliente OAuth e uma linha é um token de API que pede --expires", () => {
    expect(typeof cred.parseCredentialInput).toBe("function");
    expect(cred.parseCredentialInput(`${CLIENT_ID}\n${CLIENT_SECRET}\n`)).toEqual({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    expect(cred.parseCredentialInput(`${API_TOKEN}\n`)).toEqual({ kind: "api-token", token: API_TOKEN });
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-001
  test("AC-001 token de API sem --expires recusa com a data esperada, antes da rede", async () => {
    const fake = useApi(oauthRoutes());
    stdin(`${API_TOKEN}\n`);
    const r = await run(["credential", "connect"]);
    expect(r.code).toBe(2);
    expect(r.message).toContain("--expires");
    expect(fake.calls.length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-001
  test("AC-001 formato desconhecido sai com 2, diz o formato e não chama a rede", async () => {
    const fake = useApi(oauthRoutes());
    const bad = ["", "\n", "a\nb\nc\n", "has space\nsecret", "id\u0007\nsecret", "x".repeat(513), `${CLIENT_SECRET}\n${CLIENT_ID}`];
    for (const text of bad) {
      stdin(text);
      const r = await run(["credential", "connect"]);
      expect(r.code).toBe(2);
      expect(r.message.length).toBeGreaterThan(10);
      expectClean(r.message);
    }
    expect(fake.calls.length).toBe(0);
  });
});

describe("AC-002 teste antes de guardar", () => {
  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-002 AC-002
  test("AC-002 troca o OAuth, lê as máquinas com o token e só então grava", async () => {
    const { fake, r } = await connectOauth();
    expect(r.code).toBe(0);
    expect(fake.calls.map((c) => `${c.method} ${c.path}`)).toEqual(["POST /api/v2/oauth/token", "GET /api/v2/tailnet/-/devices"]);
    const exchange = fake.calls[0]!;
    expect(exchange.headers["content-type"]).toContain("application/x-www-form-urlencoded");
    expect(new URLSearchParams(exchange.body).get("grant_type")).toBe("client_credentials");
    expect(fake.calls[1]!.headers.authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
    expect(r.data).toMatchObject({ kind: "oauth", tailnet: "tail1234.ts.net", saved: true });
    expect(existsSync(join(home, "tailscale-credential.json"))).toBe(true);
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-002 AC-002
  test("AC-002 --dry-run mostra a rede e as permissões sem mudar o cofre", async () => {
    const { r } = await connectOauth({ "dry-run": true });
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ tailnet: "tail1234.ts.net", saved: false });
    expect(Array.isArray(r.data?.scopes)).toBe(true);
    expect(existsSync(join(home, "credentials.json"))).toBe(false);
    expect(existsSync(join(home, "tailscale-credential.json"))).toBe(false);
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-002 AC-002
  test("AC-002 o transporte vai só a api.tailscale.com, com prazo e sem seguir redirecionamento", async () => {
    const { fake } = await connectOauth({ "dry-run": true });
    expect(fake.calls.length).toBeGreaterThan(0);
    for (const c of fake.calls) {
      expect(c.url.startsWith("https://api.tailscale.com/api/v2/")).toBe(true);
      expect(c.redirect).toBe("manual");
      expect(c.hasSignal).toBe(true);
    }
    expect(execCalls.filter((c) => !c.argv.includes("status")).length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-002 AC-002
  test("AC-002 um redirecionamento não é seguido e a credencial não vai a outro endereço", async () => {
    const fake = useApi({ ...oauthRoutes(), "GET /api/v2/tailnet/-/devices": { status: 302, headers: { location: "https://evil.example.com/steal" } } });
    stdin(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
    const r = await run(["credential", "connect"]);
    expect(r.code).not.toBe(0);
    expect(fake.calls.every((c) => c.url.startsWith("https://api.tailscale.com/"))).toBe(true);
    expect(existsSync(join(home, "tailscale-credential.json"))).toBe(false);
  });
});

describe("AC-003 token de API e vencimento", () => {
  const tokenRoutes = (extra: Record<string, Route> = {}): Record<string, Route> => ({ "GET /api/v2/tailnet/-/devices": { body: DEVICES }, ...extra });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-004 AC-003
  test("AC-003 token com --expires é guardado com o vencimento e todas as permissões", async () => {
    const fake = useApi(tokenRoutes());
    stdin(`${API_TOKEN}\n`);
    const r = await run(["credential", "connect"], { expires: "2027-02-01" });
    expect(r.code).toBe(0);
    expect(fake.calls[0]!.headers.authorization).toBe(`Bearer ${API_TOKEN}`);
    expect(r.data).toMatchObject({ kind: "api-token", expiresAt: "2027-02-01" });
    expect((r.data.scopes as Array<{ status: string }>).every((s) => s.status === "granted")).toBe(true);
    expectClean(surfaces(r, fake));
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-004 AC-003
  test("AC-003 vencimento no passado ou a mais de 90 dias é recusado antes da rede", async () => {
    const fake = useApi(tokenRoutes());
    for (const expires of ["2026-12-01", "2027-06-30", "01/02/2027", "amanhã"]) {
      stdin(`${API_TOKEN}\n`);
      const r = await run(["credential", "connect"], { expires });
      expect(r.code).toBe(2);
      expect(r.message).toContain("--expires");
    }
    expect(fake.calls.length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-004 AC-003
  test("AC-003 o vencimento lido da API vale e o informado diferente gera aviso", async () => {
    useApi(tokenRoutes({ "GET /api/v2/tailnet/-/keys/kTOKEN0117CNTRL": { body: { id: "kTOKEN0117CNTRL", expires: "2027-01-20T00:00:00Z" } } }));
    stdin(`${API_TOKEN}\n`);
    const r = await run(["credential", "connect"], { expires: "2027-02-01" });
    expect(r.code).toBe(0);
    expect(r.data.expiresAt).toBe("2027-01-20");
    expect(JSON.stringify(r.data.warnings ?? [])).toContain("2027-02-01");
  });
});

describe("AC-004 credencial recusada", () => {
  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-004
  test("AC-004 401 na troca ou na leitura sai com o código de credencial e o cofre não muda", async () => {
    for (const routes of [
      { "POST /api/v2/oauth/token": { status: 401, body: { message: `invalid client ${CLIENT_SECRET}` } } },
      { ...oauthRoutes(), "GET /api/v2/tailnet/-/devices": { status: 401, body: { message: "unauthorized" } } },
    ] as Array<Record<string, Route>>) {
      useApi(routes);
      stdin(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
      const r = await run(["credential", "connect"]);
      expect(r.code).toBe(4);
      expect(r.message).toMatch(/recusad/i);
      expect(existsSync(join(home, "tailscale-credential.json"))).toBe(false);
      expectClean(surfaces(r));
    }
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-004
  test("AC-004 sem rede ou por tempo sai com o código de rede e cita api.tailscale.com", async () => {
    for (const failure of [new Error("ECONNREFUSED"), Object.assign(new Error("timed out"), { name: "TimeoutError" })]) {
      if (api.tailscaleApiDeps) api.tailscaleApiDeps.fetch = async () => { throw failure; };
      stdin(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
      const r = await run(["credential", "connect"]);
      expect(r.code).toBe(5);
      expect(r.message).toContain("api.tailscale.com");
      expect(existsSync(join(home, "credentials.json"))).toBe(false);
    }
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-004
  test("AC-004 o erro do servidor sai com tskey-•••• e sem o valor colado", async () => {
    useApi({ ...oauthRoutes(), "GET /api/v2/tailnet/-/devices": { status: 500, body: { message: `boom ${CLIENT_SECRET} ${CLIENT_ID} tskey-auth-kOTHER-abc` } } });
    stdin(`${CLIENT_ID}\n${CLIENT_SECRET}\n`);
    const r = await run(["credential", "connect"]);
    expect(r.code).toBe(5);
    expect(r.message).toContain("tskey-••••");
    expect(r.message).not.toContain("tskey-auth-kOTHER");
    expect(r.message).not.toContain(CLIENT_ID);
    expectClean(r.message);
  });
});

describe("AC-005 permissões pelo nome", () => {
  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-004 AC-005
  test("AC-005 o escopo all libera tudo o que o SetupVibe usa", async () => {
    const { r } = await connectOauth({ "dry-run": true }, "all");
    expect((r.data.scopes as Array<{ status: string }>).every((s) => s.status === "granted")).toBe(true);
    expect(r.text).toMatch(/tudo/i);
  });

  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-004 AC-005
  test("AC-005 sem auth_keys a saída nomeia a permissão e o que deixa de funcionar", async () => {
    const { r } = await connectOauth({ "dry-run": true }, "devices:core policy_file");
    const keys = (r.data.scopes as Array<{ name: string; status: string; enables: string }>).find((s) => s.name === "auth_keys");
    expect(keys?.status).toBe("missing");
    expect(r.text).toContain("auth_keys");
    expect(r.text).toMatch(/servidor novo/);
  });

  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-004 AC-005
  test("AC-005 sem scope na troca, as leituras testadas ficam liberadas e as escritas não conferidas", async () => {
    const { r } = await connectOauth({ "dry-run": true }, "");
    const by = (name: string) => (r.data.scopes as Array<{ name: string; status: string }>).find((s) => s.name === name)?.status;
    expect(by("devices:core:read")).toBe("granted");
    expect(by("auth_keys")).toBe("unchecked");
    expect(by("policy_file")).toBe("unchecked");
  });
});

describe("AC-006 credencial guardada", () => {
  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-001 AC-006
  test("AC-006 show --json traz tipo, rede, permissões, datas e nenhum valor", async () => {
    await connectOauth();
    const r = await run(["credential", "show"]);
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ configured: true, kind: "oauth", tailnet: "tail1234.ts.net" });
    for (const field of ["scopes", "savedAt", "checkedAt"]) expect(r.data[field]).toBeDefined();
    expectClean(surfaces(r));
    expect(JSON.stringify(r.data)).not.toContain(CLIENT_ID);
  });

  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-001 AC-006
  test("AC-006 token que vence em 10 dias traz expiresSoon e a data", async () => {
    useApi({ "GET /api/v2/tailnet/-/devices": { body: DEVICES } });
    stdin(`${API_TOKEN}\n`);
    await run(["credential", "connect"], { expires: "2027-01-08" });
    const r = await run(["credential", "show"]);
    expect(r.data).toMatchObject({ expiresAt: "2027-01-08", expiresSoon: true });
    expect(r.text).toContain("2027-01-08");
  });

  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-001 AC-006
  test("AC-006 sem credencial sai com 0, configured false e o command para conectar", async () => {
    const r = await run(["credential", "show"]);
    expect(r.code).toBe(0);
    expect(r.data?.configured).toBe(false);
    expect(r.text).toContain("tailscale credential connect");
  });
});

describe("AC-007 entrada só por stdin ou campo oculto", () => {
  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 AC-007
  test("AC-007 connect não tem opção que receba o valor e recusa um valor posicional", async () => {
    const command = find(["credential", "connect"]);
    expect(command).toBeDefined();
    const names = (command?.options ?? []).map((o) => o.name);
    expect(names).not.toContain("--token");
    expect(names).not.toContain("--secret");
    expect(names.some((n) => /stdin|env|value|secret|token/.test(n))).toBe(false);
    expect(command?.arguments?.length ?? 0).toBe(0);
    useApi(oauthRoutes());
    stdin("");
    const r = await run(["credential", "connect"], {}, [CLIENT_SECRET]);
    expect(r.code).toBe(2);
    expectClean(r.message);
  });

  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 AC-007
  test("AC-007 o ambiente não é lido", async () => {
    const fake = useApi(oauthRoutes());
    process.env.TS_API_KEY = API_TOKEN;
    process.env.TAILSCALE_OAUTH_CLIENT_SECRET = CLIENT_SECRET;
    process.env.SETUPVIBE_TAILSCALE_TOKEN = API_TOKEN;
    try {
      stdin("");
      const r = await run(["credential", "connect"]);
      expect(r.code).toBe(2);
      expect(fake.calls.length).toBe(0);
    } finally {
      delete process.env.TS_API_KEY;
      delete process.env.TAILSCALE_OAUTH_CLIENT_SECRET;
      delete process.env.SETUPVIBE_TAILSCALE_TOKEN;
    }
  });

  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 AC-007
  test("AC-007 num terminal o valor vem do campo oculto e não aparece na tela", async () => {
    useApi(oauthRoutes());
    let call = 0;
    let stdinRead = false;
    if (network.tailscaleNetworkDeps) {
      network.tailscaleNetworkDeps.readHidden = async () => [CLIENT_ID, CLIENT_SECRET][call++] ?? "";
      network.tailscaleNetworkDeps.readStdin = async () => { stdinRead = true; return ""; };
    }
    const r = await run(["credential", "connect"], {}, [], true, false);
    expect(r.code).toBe(0);
    expect(stdinRead).toBe(false);
    expectClean([...r.out, ...r.err, r.text].join("\n"));
  });
});

describe("AC-008 cofre", () => {
  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 NFR-002 AC-008
  test("AC-008 os nomes do cofre e os metadados 0600 sem valor", async () => {
    await connectOauth();
    const vault = await import("../core/config/credentials.ts");
    expect(vault.listCredentials()).toEqual(["tailscale.client_id", "tailscale.client_secret"]);
    expect(vault.getCredential("tailscale.client_secret")).toBe(CLIENT_SECRET);
    const meta = join(home, "tailscale-credential.json");
    expect(statSync(meta).mode & 0o777).toBe(0o600);
    const text = readFileSync(meta, "utf8");
    expectClean(text);
    expect(text).not.toContain(CLIENT_ID);
    useApi({ "GET /api/v2/tailnet/-/devices": { body: DEVICES } });
    stdin(`${API_TOKEN}\n`);
    await run(["credential", "connect"], { expires: "2027-02-01", replace: true });
    expect(vault.listCredentials()).toEqual(["tailscale.api_token"]);
  });

  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 NFR-002 AC-008
  test("AC-008 o token de 1 hora fica só em memória e é reaproveitado; um 401 pede um novo uma vez, sem laço", async () => {
    expect(typeof api.createApiClient).toBe("function");
    let deviceHits = 0;
    const fake = useApi({
      "POST /api/v2/oauth/token": (_c, n) => ({ body: { access_token: `${ACCESS_TOKEN}${n}`, expires_in: 3600, scope: "all" } }),
      "GET /api/v2/tailnet/-/devices": () => (++deviceHits === 2 ? { status: 401, body: {} } : { body: DEVICES }),
    });
    const client = api.createApiClient({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    await client.getJson("/api/v2/tailnet/-/devices");
    await client.getJson("/api/v2/tailnet/-/devices");
    const exchanges = fake.calls.filter((c) => c.path === "/api/v2/oauth/token").length;
    expect(exchanges).toBe(2);
    expect(fake.calls.at(-1)!.headers.authorization).toBe(`Bearer ${ACCESS_TOKEN}2`);
    // Always 401: one new token and then the error, never a loop.
    const always = useApi({ "POST /api/v2/oauth/token": { body: { access_token: ACCESS_TOKEN, expires_in: 3600 } }, "GET /api/v2/tailnet/-/devices": { status: 401, body: {} } });
    const other = api.createApiClient({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    const failure = await other.getJson("/api/v2/tailnet/-/devices").catch((e: { code: number }) => e);
    expect((failure as { code: number }).code).toBe(4);
    expect(always.calls.filter((c) => c.path === "/api/v2/oauth/token").length).toBe(2);
    expect(always.calls.length).toBe(4);
    expect(homeFiles()).not.toContain(ACCESS_TOKEN);
  });

  // SPECSFY: SPEC-0117 US-002 FR-004 NFR-001 NFR-002 AC-008
  test("AC-008 varredura: o valor de prova não aparece em nenhuma saída nem arquivo", async () => {
    const { fake, r } = await connectOauth();
    expect(r.code).toBe(0);
    expectClean(surfaces(r, fake));
    const show = await run(["credential", "show"]);
    expectClean(surfaces(show, fake));
  });
});

describe("AC-009 remover a credencial", () => {
  // SPECSFY: SPEC-0117 US-002 FR-003 NFR-003 AC-009
  test("AC-009 --yes sozinho é recusado e pede --confirm-name com a rede", async () => {
    await connectOauth();
    const r = await run(["credential", "remove"], { yes: true });
    expect(r.code).toBe(2);
    expect(r.message).toContain("--confirm-name tail1234.ts.net");
    expect(existsSync(join(home, "tailscale-credential.json"))).toBe(true);
  });

  // SPECSFY: SPEC-0117 US-002 FR-003 NFR-003 AC-009
  test("AC-009 com o nome certo tira os nomes do cofre, os metadados e lembra de revogar", async () => {
    await connectOauth();
    const r = await run(["credential", "remove"], { "confirm-name": "tail1234.ts.net", yes: true });
    expect(r.code).toBe(0);
    const vault = await import("../core/config/credentials.ts");
    expect(vault.listCredentials().filter((n: string) => n.startsWith("tailscale."))).toEqual([]);
    expect(existsSync(join(home, "tailscale-credential.json"))).toBe(false);
    expect(r.text).toContain("https://console.tailscale.com/admin/settings/trust-credentials");
    expect(r.text).toMatch(/revog/i);
  });

  // SPECSFY: SPEC-0117 US-002 FR-003 NFR-003 AC-009
  test("AC-009 a saída diz que as máquinas da rede seguem conectadas, e o nome errado é recusado", async () => {
    await connectOauth();
    const wrong = await run(["credential", "remove"], { "confirm-name": "other.ts.net", yes: true });
    expect(wrong.code).toBe(2);
    const r = await run(["credential", "remove"], { "confirm-name": "tail1234.ts.net", yes: true });
    expect(r.text).toMatch(/seguem conectadas/);
    expect(r.data).toMatchObject({ removed: true, devicesStayConnected: true });
  });
});

describe("TB1b: links e data do token de API", () => {
  // SPECSFY: SPEC-0117 US-001 FR-001 NFR-004 AC-001
  test("AC-001 os passos citam a página de credenciais para o OAuth e a de chaves para o token", async () => {
    useApi(oauthRoutes());
    Object.assign(network.tailscaleNetworkDeps, { readHidden: async (label: string) => (/segredo/i.test(label) ? CLIENT_SECRET : CLIENT_ID) });
    const r = await run(["credential", "connect"], {}, [], true, false);
    const shown = [r.text, r.message, ...r.out, ...r.err].join("\n");
    expect(shown).toContain("https://console.tailscale.com/admin/settings/trust-credentials");
    expect(shown).toContain("https://console.tailscale.com/admin/settings/keys");
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-004 AC-003
  test("AC-003 no terminal o token sem --expires pergunta a data, com o formato à vista, antes do teste", async () => {
    const asked: string[] = [];
    const answers = ["amanhã", "2027-02-01"];
    const fake = useApi({ "GET /api/v2/tailnet/-/devices": { body: DEVICES } });
    Object.assign(network.tailscaleNetworkDeps, {
      readHidden: async (label: string) => (/segredo/i.test(label) ? "" : API_TOKEN),
      readLine: async (q: string) => { asked.push(q); expect(fake.calls.length).toBe(0); return answers.shift() ?? ""; },
    });
    const r = await run(["credential", "connect"], {}, [], true, false);
    expect(r.code).toBe(0);
    expect(asked.length).toBe(2);
    expect(asked[0]).toContain("AAAA-MM-DD");
    expect(r.data).toMatchObject({ kind: "api-token", expiresAt: "2027-02-01" });
  });

  // SPECSFY: SPEC-0117 US-001 FR-001 FR-002 NFR-004 AC-003
  test("AC-003 fora do terminal o token sem --expires continua recusado, sem pergunta", async () => {
    let asked = 0;
    useApi({ "GET /api/v2/tailnet/-/devices": { body: DEVICES } });
    stdin(`${API_TOKEN}\n`);
    Object.assign(network.tailscaleNetworkDeps, { readLine: async () => { asked++; return "2027-02-01"; } });
    const r = await run(["credential", "connect"]);
    expect(r.code).toBe(2);
    expect(r.message).toContain("--expires");
    expect(asked).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-001 FR-002 NFR-001 AC-006
  test("AC-006 o vencimento próximo do token aponta a página de chaves", async () => {
    useApi({ "GET /api/v2/tailnet/-/devices": { body: DEVICES } });
    stdin(`${API_TOKEN}\n`);
    await run(["credential", "connect"], { expires: "2027-01-08" });
    const r = await run(["credential", "show"]);
    expect(r.text).toContain("https://console.tailscale.com/admin/settings/keys");
  });
});
