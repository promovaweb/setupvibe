/**
 * This machine into the tailnet with the stored credential, and the entry
 * key for a new server (spec 0117, lot 1). A fake HTTP transport, a fake
 * local client in tailscaleDeps and a fake clock: the real `tailscale up`
 * never runs, because this machine depends on Tailscale.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Options } from "../core/cli/registry";
import { tailscaleDeps } from "../tailscale/manage.ts";

const api = (await import("../tailscale/api.ts").catch(() => ({}))) as Record<string, any>;
const keys = (await import("../tailscale/keys.ts").catch(() => ({}))) as Record<string, any>;
const network = (await import("../commands/tailscale-network.ts").catch(() => ({}))) as Record<string, any>;

const CLIENT_ID = "kPROBE0117CNTRL";
const CLIENT_SECRET = "tskey-client-kPROBE0117CNTRL-SecretProbeValue0117xyz";
const ENTRY_KEY = "tskey-auth-kENTRY0117CNTRL-EntryKeyProbeValue0117";
const NOW = Date.parse("2026-12-29T12:00:00Z");

interface Call { method: string; path: string; headers: Record<string, string>; body?: string }
interface Reply { status?: number; body?: unknown }
type Route = Reply | ((call: Call) => Reply);

function fakeApi(routes: Record<string, Route>) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: any) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries((init?.headers ?? {}) as Record<string, string>)) headers[k.toLowerCase()] = String(v);
    const call: Call = { method: init?.method ?? "GET", path: new URL(url).pathname, headers, body: init?.body === undefined ? undefined : String(init.body) };
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    if (!route) return new Response("{}", { status: 404 });
    const r = typeof route === "function" ? route(call) : route;
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

const keyReply = (call: Call): Reply => {
  const body = JSON.parse(call.body ?? "{}");
  return { body: { id: "kENTRY0117CNTRL", key: ENTRY_KEY, created: "2026-12-29T12:00:00Z", expires: new Date(NOW + body.expirySeconds * 1000).toISOString(), capabilities: body.capabilities } };
};

const routes = (extra: Record<string, Route> = {}): Record<string, Route> => ({
  "POST /api/v2/oauth/token": { body: { access_token: "AccessTokenProbe0117", expires_in: 3600, scope: "all" } },
  "GET /api/v2/tailnet/-/devices": { body: { devices: [{ id: "1", nodeId: "nOTHER", name: "relay-01.tail1234.ts.net", addresses: ["100.64.0.2"], tags: [], authorized: true }] } },
  "POST /api/v2/tailnet/-/keys": keyReply,
  "DELETE /api/v2/tailnet/-/keys/kENTRY0117CNTRL": { body: {} },
  ...extra,
});

/** Local `tailscale status --json` of this machine. */
const local = (state: string, suffix = "tail1234.ts.net", tags: string[] = []) => ({ BackendState: state, CurrentTailnet: state === "Running" ? { Name: "example.com", MagicDNSSuffix: suffix } : null, Self: state === "Running" ? { ID: "nSELF", HostName: "vps-01", DNSName: `vps-01.${suffix}.`, TailscaleIPs: ["100.64.0.1"], Tags: tags } : {} });

let home = "";
let saved: Record<string, string | undefined> = {};
const savedApiDeps = { ...(api.tailscaleApiDeps ?? {}) };
const savedNetDeps = { ...(network.tailscaleNetworkDeps ?? {}) };
const savedTsDeps = { ...tailscaleDeps };
const savedFetch = globalThis.fetch;
let fake = fakeApi({});
let execCalls: Array<{ argv: string[]; input?: string; env?: Record<string, string> }> = [];
let status: Record<string, unknown> = local("NeedsLogin");
let upCode = 0;
let upStderr = "";
/** debug prefs of this machine; undefined makes the read fail. */
let prefs: Record<string, unknown> | undefined = {};
const DEFAULT_PREFS = { ControlURL: "https://controlplane.tailscale.com", RouteAll: false, CorpDNS: true, RunSSH: false, ShieldsUp: false, Hostname: "", AdvertiseRoutes: null, ExitNodeID: "", ExitNodeIP: "", ExitNodeAllowLANAccess: false, OperatorUser: "", NetfilterMode: 2, NoSNAT: false, AutoUpdate: { Check: true, Apply: false }, Config: { PrivateNodeKey: "privkey:0000" } };

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), "sv-ts-enroll-"));
  saved = { SETUPVIBE_HOME: process.env.SETUPVIBE_HOME, SETUPVIBE_MASTER_KEY: process.env.SETUPVIBE_MASTER_KEY };
  process.env.SETUPVIBE_HOME = home;
  delete process.env.SETUPVIBE_MASTER_KEY;
  globalThis.fetch = (() => Promise.reject(new Error("real network called"))) as unknown as typeof fetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, { now: () => NOW, sleep: async () => {} });
  execCalls = [];
  status = local("NeedsLogin");
  upCode = 0;
  upStderr = "";
  prefs = { ...DEFAULT_PREFS };
  Object.assign(tailscaleDeps, {
    exec: async (cmd: { argv: string[]; input?: string; env?: Record<string, string> }) => {
      execCalls.push(cmd);
      const sub = cmd.argv[cmd.argv.indexOf("tailscale") + 1];
      if (sub === "status") return { code: 0, stdout: JSON.stringify(status), stderr: "" };
      if (sub === "debug") return prefs ? { code: 0, stdout: JSON.stringify(prefs), stderr: "" } : { code: 1, stdout: "", stderr: "failed" };
      if (sub === "up") {
        if (upCode === 0) status = local("Running", "tail1234.ts.net", ["tag:setupvibe"]);
        return { code: upCode, stdout: "", stderr: upCode ? upStderr || `backend error: invalid key ${ENTRY_KEY}` : "" };
      }
      throw new Error(`unexpected tailscale call ${cmd.argv.join(" ")}`);
    },
    isRoot: () => true,
    detach: () => { throw new Error("detach not expected"); },
  });
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, { clientInstalled: () => true, readStdin: async () => `${CLIENT_ID}\n${CLIENT_SECRET}\n`, stdoutIsTTY: () => false });
  use(routes());
  await run(["credential", "connect"]);
  use(routes());
  execCalls = [];
});

afterEach(() => {
  globalThis.fetch = savedFetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, savedApiDeps);
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, savedNetDeps);
  Object.assign(tailscaleDeps, savedTsDeps);
  for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  rmSync(home, { recursive: true, force: true });
});

function use(r: Record<string, Route>) {
  fake = fakeApi(r);
  if (api.tailscaleApiDeps) api.tailscaleApiDeps.fetch = fake.fetch;
}

function find(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let node: Command | undefined = root.subcommands?.find((c) => c.name === "tailscale");
    for (const name of path) node = node?.subcommands?.find((c) => c.name === name);
    return node;
  });
}

async function run(path: string[], options: Options = {}, interactive = false, json = true) {
  const out: string[] = [];
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: "", message: `missing command tailscale ${path.join(" ")}`, out };
  const ctx: Context = { path: ["tailscale", ...path], args: [], json, interactive, stdout: (t) => out.push(t), stderr: (t) => out.push(t), options };
  try {
    const r = await withEdition("server", async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data as any, text, message: text, out };
  } catch (e) {
    const x = e as { code?: number; message?: string; details?: unknown };
    return { code: x.code ?? 1, data: x.details as any, text: "", message: String(x.message ?? e), out };
  }
}

const keyPosts = () => fake.calls.filter((c) => c.method === "POST" && c.path === "/api/v2/tailnet/-/keys");
const keyDeletes = () => fake.calls.filter((c) => c.method === "DELETE" && c.path.startsWith("/api/v2/tailnet/-/keys/"));
const ups = () => execCalls.filter((c) => c.argv.includes("up"));
/** The entry key must stay out of everything except the stdin of tailscale up. */
const outside = (r: { data: unknown; text: string; message: string; out: string[] }) => [JSON.stringify(r.data ?? null), r.text, r.message, ...r.out, JSON.stringify(execCalls.map((c) => ({ argv: c.argv, env: c.env }))), JSON.stringify(process.env)].join("\n");

describe("AC-013 entrar com a credencial", () => {
  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 --dry-run mostra a rede, a etiqueta, uso único, pré-aprovada e 15 minutos, sem criar chave", async () => {
    const r = await run(["enroll"], { "dry-run": true });
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ dryRun: true, tailnet: "tail1234.ts.net", tag: "tag:setupvibe", key: { reusable: false, preauthorized: true, ephemeral: false, expirySeconds: 900 } });
    expect(keyPosts().length).toBe(0);
    expect(ups().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 --yes cria a chave pela API e entrega ao tailscale up só pelo stdin", async () => {
    const r = await run(["enroll"], { yes: true });
    expect(r.code).toBe(0);
    expect(keyPosts().length).toBe(1);
    const body = JSON.parse(keyPosts()[0]!.body!);
    expect(body).toMatchObject({ capabilities: { devices: { create: { reusable: false, ephemeral: false, preauthorized: true, tags: ["tag:setupvibe"] } } }, expirySeconds: 900 });
    expect(ups().length).toBe(1);
    const up = ups()[0]!;
    expect(up.argv).toEqual(expect.arrayContaining(["up", "--auth-key=file:/dev/stdin", "--advertise-tags=tag:setupvibe"]));
    expect(up.argv).not.toContain("--force-reauth");
    expect(up.input).toBe(ENTRY_KEY);
    expect(outside(r)).not.toContain(ENTRY_KEY);
    expect(r.data).toMatchObject({ keyId: "kENTRY0117CNTRL", state: "Running" });
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 se o tailscale up falha a chave é apagada e o resultado traz só o ID", async () => {
    upCode = 1;
    const r = await run(["enroll"], { yes: true });
    expect(r.code).not.toBe(0);
    expect(keyDeletes().map((c) => c.path)).toEqual(["/api/v2/tailnet/-/keys/kENTRY0117CNTRL"]);
    expect(r.message + JSON.stringify(r.data ?? {})).toContain("kENTRY0117CNTRL");
    expect(outside(r)).not.toContain(ENTRY_KEY);
    expect(r.message).not.toContain("EntryKeyProbeValue");
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 a falha ao apagar a chave é avisada com o ID, nunca com o valor", async () => {
    upCode = 1;
    use(routes({ "DELETE /api/v2/tailnet/-/keys/kENTRY0117CNTRL": { status: 500, body: { message: `cannot delete ${ENTRY_KEY}` } } }));
    const r = await run(["enroll"], { yes: true });
    expect(r.code).not.toBe(0);
    const all = r.message + JSON.stringify(r.data ?? {});
    expect(all).toContain("kENTRY0117CNTRL");
    expect(all).toMatch(/apagar/);
    expect(outside(r)).not.toContain(ENTRY_KEY);
  });
});

describe("AC-014 máquina já conectada", () => {
  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 Running na mesma rede: já está na rede, sem API nem cliente", async () => {
    status = local("Running");
    const r = await run(["enroll"], { yes: true });
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ already: true });
    expect(keyPosts().length).toBe(0);
    expect(ups().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 outra rede, ou a mesma sem etiqueta com --tag, recusa sem --confirm-disconnect", async () => {
    for (const [state, options] of [[local("Running", "tail9999.ts.net"), {}], [local("Running"), { tag: true }]] as const) {
      status = state;
      const r = await run(["enroll"], { yes: true, ...options });
      expect(r.code).toBe(2);
      expect(r.message).toContain("--confirm-disconnect");
      expect(r.message).toMatch(/cai|cair/);
    }
    expect(keyPosts().length).toBe(0);
    expect(ups().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 com --confirm-disconnect o cliente recebe também --force-reauth", async () => {
    status = local("Running", "tail9999.ts.net");
    const r = await run(["enroll"], { yes: true, "confirm-disconnect": true });
    expect(r.code).toBe(0);
    expect(ups()[0]!.argv).toContain("--force-reauth");
    expect(ups()[0]!.input).toBe(ENTRY_KEY);
  });
});

describe("AC-015 login por QR continua", () => {
  // SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
  test("AC-015 tailscale login segue sem a credencial e com as mesmas opções", () => {
    const login = find(["login"]);
    expect(login?.options?.map((o) => o.name)).toEqual(["--url-only"]);
    expect(String(login?.description)).toMatch(/QR/);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
  test("AC-015 o plano de entrada explica a diferença entre a conta e a credencial", async () => {
    const r = await run(["enroll"], { "dry-run": true });
    const explain = String(r.data?.explanation ?? "");
    expect(explain).toMatch(/notebook/);
    expect(explain).toMatch(/servidor/);
    expect(explain).toMatch(/etiqueta/);
    expect(explain).toContain("tailscale login");
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
  test("AC-015 o --help de enroll cita o login por QR para o notebook pessoal", () => {
    const enroll = find(["enroll"]);
    expect(enroll).toBeDefined();
    expect(String(enroll?.longDescription ?? "")).toMatch(/QR/);
    expect(String(enroll?.longDescription ?? "")).toMatch(/notebook/);
  });
});

describe("AC-016 chave para servidor novo", () => {
  // SPECSFY: SPEC-0117 US-005 FR-007 NFR-001 AC-016
  test("AC-016 sem --reveal e sem --dry-run recusa com USAGE, explica e não cria chave", async () => {
    const r = await run(["key", "create"], { yes: true });
    expect(r.code).toBe(2);
    expect(r.message).toContain("--reveal");
    expect(r.message).toContain("--dry-run");
    expect(keyPosts().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 NFR-001 AC-016
  test("AC-016 --reveal --yes num terminal cria uso único, pré-aprovada, com etiqueta, 1 hora", async () => {
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.stdoutIsTTY = () => true;
    const r = await run(["key", "create"], { yes: true, reveal: true }, true, false);
    expect(r.code).toBe(0);
    const body = JSON.parse(keyPosts()[0]!.body!);
    expect(body.capabilities.devices.create).toEqual({ reusable: false, ephemeral: false, preauthorized: true, tags: ["tag:setupvibe"] });
    expect(body.expirySeconds).toBe(3600);
    expect(r.data).toMatchObject({ id: "kENTRY0117CNTRL", tags: ["tag:setupvibe"] });
    expect(r.data.expires).toBeDefined();
    expect(JSON.stringify(r.data)).not.toContain(ENTRY_KEY);
    for (const hours of ["0", "25", "1.5", "x"]) expect((await run(["key", "create"], { yes: true, reveal: true, hours }, true, false)).code).toBe(2);
    expect(keyPosts().length).toBe(1);
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 NFR-001 AC-016
  test("AC-016 --reveal num terminal sem --json mostra a chave uma vez com o aviso", async () => {
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.stdoutIsTTY = () => true;
    const r = await run(["key", "create"], { yes: true, reveal: true }, true, false);
    expect(r.code).toBe(0);
    const shown = [r.text, ...r.out].join("\n");
    expect(shown.split(ENTRY_KEY).length - 1).toBe(1);
    expect(shown).toMatch(/até vencer/);
    expect(JSON.stringify(r.data)).not.toContain(ENTRY_KEY);
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 NFR-001 AC-016
  test("AC-016 --reveal com --json ou fora de terminal é recusado e nenhuma chave fica", async () => {
    for (const [interactive, json, tty] of [[true, true, true], [true, false, false], [false, false, true]] as const) {
      if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.stdoutIsTTY = () => tty;
      const r = await run(["key", "create"], { yes: true, reveal: true }, interactive, json);
      expect(r.code).toBe(2);
      expect(outside(r)).not.toContain(ENTRY_KEY);
    }
    expect(keyPosts().length).toBe(keyDeletes().length);
  });
});

describe("AC-017 contrato com a spec 0118", () => {
  // SPECSFY: SPEC-0117 US-005 FR-007 FR-008 NFR-002 AC-017
  test("AC-017 createEntryKey devolve ID, chave e vencimento só em memória", async () => {
    expect(typeof keys.createEntryKey).toBe("function");
    const client = api.createApiClient({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    const made = await keys.createEntryKey({ hours: 2, description: "web-3 by setupvibe" }, { client });
    expect(made).toMatchObject({ id: "kENTRY0117CNTRL", key: ENTRY_KEY });
    expect(Date.parse(made.expires) - NOW).toBe(2 * 3600 * 1000);
    expect(JSON.parse(keyPosts()[0]!.body!).description).toBeDefined();
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 FR-008 NFR-002 AC-017
  test("AC-017 listDevices devolve as máquinas com os campos de devices --json", async () => {
    const devices = await import("../tailscale/devices.ts").catch(() => ({}) as Record<string, any>);
    expect(typeof (devices as any).listDevices).toBe("function");
    const client = api.createApiClient({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
    const list = await (devices as any).listDevices({ client, local: { id: "nSELF", name: "vps-01", ip: "100.64.0.1" } });
    expect(list[0]).toMatchObject({ id: "nOTHER", name: "relay-01", self: false });
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 FR-008 NFR-002 AC-017
  test("AC-017 as duas funções usam o transporte e o relógio injetados", async () => {
    let fetched = 0;
    const client = api.createApiClient({ kind: "oauth", clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }, { fetch: async (u: string, i: any) => { fetched++; return fake.fetch(u, i); }, now: () => NOW + 1000, sleep: async () => {} });
    await keys.createEntryKey({ hours: 1, description: "x" }, { client });
    expect(fetched).toBeGreaterThan(0);
    await keys.deleteEntryKey("kENTRY0117CNTRL", { client });
    expect(keyDeletes().length).toBe(1);
  });
});

describe("AC-018 chave fora das outras superfícies", () => {
  // SPECSFY: SPEC-0117 US-005 FR-007 FR-010 FR-011 NFR-001 AC-018
  test("AC-018 sem --reveal nenhuma chave é criada e a recusa cita o command da CLI", async () => {
    const r = await run(["key", "create"], { yes: true }, false, false);
    expect(r.code).toBe(2);
    expect(r.message).not.toContain(ENTRY_KEY);
    expect(r.message).toContain("tailscale key create --reveal");
    expect(keyPosts().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 FR-010 FR-011 NFR-001 AC-018
  test("AC-018 key create --dry-run não cria chave e mostra o command para gerar", async () => {
    const r = await run(["key", "create"], { "dry-run": true });
    expect(r.code).toBe(0);
    expect(keyPosts().length).toBe(0);
    expect(String(r.data?.command ?? "")).toContain("tailscale key create --reveal");
  });

  // SPECSFY: SPEC-0117 US-005 FR-007 FR-010 FR-011 NFR-001 AC-018
  test("AC-018 key create sem --yes fora de terminal recusa sem criar", async () => {
    const r = await run(["key", "create"]);
    expect(r.code).toBe(2);
    expect(keyPosts().length).toBe(0);
  });
});

describe("TB1b: configurações próprias repetidas no tailscale up", () => {
  const custom = () => ({ ...DEFAULT_PREFS, RunSSH: true, RouteAll: true, CorpDNS: false, AdvertiseRoutes: ["10.0.0.0/24", "0.0.0.0/0", "::/0"], Hostname: "vps-x", OperatorUser: "ana", ExitNodeAllowLANAccess: true });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 em Stopped as preferências que não são padrão vão no argv do tailscale up", async () => {
    status = local("Stopped");
    prefs = custom();
    const r = await run(["enroll"], { yes: true });
    expect(r.code).toBe(0);
    const argv = ups()[0]!.argv;
    for (const flag of ["--ssh", "--accept-routes", "--accept-dns=false", "--advertise-routes=10.0.0.0/24", "--advertise-exit-node", "--hostname=vps-x", "--operator=ana", "--exit-node-allow-lan-access"]) expect(argv).toContain(flag);
    expect(argv).not.toContain("--shields-up");
    expect(argv.at(-1)).toBe("--timeout=30s");
    expect(argv.filter((a) => a.startsWith("--advertise-tags"))).toEqual(["--advertise-tags=tag:setupvibe"]);
    status = local("Stopped");
    const plan = await run(["enroll"], { "dry-run": true });
    expect(plan.data.argv).toContain("--ssh");
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 na reentrada as preferências também são lidas, e as padrão não aparecem", async () => {
    status = local("Running", "tail9999.ts.net");
    const r = await run(["enroll"], { yes: true, "confirm-disconnect": true });
    expect(r.code).toBe(0);
    const argv = ups()[0]!.argv;
    expect(argv).toContain("--force-reauth");
    expect(execCalls.some((c) => c.argv.includes("debug"))).toBe(true);
    expect(argv.some((a) => /^--(ssh|accept-routes|accept-dns|hostname|operator)/.test(a))).toBe(false);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 sem ler as preferências em Stopped nada é criado nem mudado", async () => {
    status = local("Stopped");
    prefs = undefined;
    const r = await run(["enroll"], { yes: true });
    expect(r.code).not.toBe(0);
    expect(r.message).toMatch(/nada mudou/i);
    expect(keyPosts().length).toBe(0);
    expect(ups().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 a recusa de flags não repetidas sai explicada em português, nada mudou e a chave é apagada", async () => {
    status = local("Stopped");
    upCode = 1;
    upStderr = "Error: changing settings via 'tailscale up' requires mentioning all\nnon-default flags. To proceed, either re-run your command with --reset or\nuse the command below to explicitly mention the current value of\nall non-default settings:\n\n\ttailscale up --ssh";
    const r = await run(["enroll"], { yes: true });
    expect(r.code).not.toBe(0);
    expect(r.message).toMatch(/configurações/);
    expect(r.message).toMatch(/nada mudou/i);
    expect(r.message).not.toContain("requires mentioning");
    expect(keyDeletes().length).toBe(1);
  });
});

describe("TB1b: enroll --after destacado", () => {
  const JOB = (after: number, argv: string[] = ["tailscale", "up", "--auth-key=file:/dev/stdin", "--advertise-tags=tag:setupvibe", "--timeout=30s"]) => JSON.stringify({ keyId: "kENTRY0117CNTRL", key: ENTRY_KEY, argv, after });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 --after cria a chave, passa só pelo stdin do processo destacado e responde na hora", async () => {
    status = local("Running", "tail9999.ts.net");
    const spawned: Array<{ argv: string[]; input: string }> = [];
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.spawnDetached = (argv: string[], input: string) => { spawned.push({ argv, input }); };
    const r = await run(["enroll"], { yes: true, "confirm-disconnect": true, after: "5" });
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ scheduled: true, after: 5, keyId: "kENTRY0117CNTRL" });
    expect(ups().length).toBe(0);
    expect(spawned.length).toBe(1);
    expect(spawned[0]!.argv).toContain("--detached-run");
    expect(spawned[0]!.argv.join(" ")).not.toContain(ENTRY_KEY);
    expect(spawned[0]!.input).toContain(ENTRY_KEY);
    expect(outside(r)).not.toContain(ENTRY_KEY);
    const before = keyPosts().length;
    for (const after of ["0", "61", "x"]) expect((await run(["enroll"], { yes: true, "confirm-disconnect": true, after })).code).toBe(2);
    expect(keyPosts().length).toBe(before);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 a chave chega inteira ao processo destacado mesmo quando o command sai em seguida", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-detach-"));
    try {
      const out = join(dir, "out");
      const child = join(dir, "child.ts");
      const parent = join(dir, "parent.ts");
      writeFileSync(child, `const t = await Bun.stdin.text(); await Bun.write(${JSON.stringify(out)}, String(t.length));`);
      writeFileSync(parent, `import { tailscaleNetworkDeps as d } from ${JSON.stringify(join(import.meta.dir, "../commands/tailscale-network.ts"))};
await d.spawnDetached([process.execPath, ${JSON.stringify(child)}], "x".repeat(2000));
process.exit(0);`);
      expect(await Bun.spawn([process.execPath, parent], { stdout: "ignore", stderr: "ignore", env: { ...process.env, SETUPVIBE_HOME: dir } }).exited).toBe(0);
      for (let i = 0; i < 100 && !(await Bun.file(out).exists()); i++) await Bun.sleep(50);
      await Bun.sleep(50);
      expect(readFileSync(out, "utf8")).toBe("2000");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 20_000);

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 --after apaga a chave quando o processo destacado não inicia", async () => {
    status = local("Running", "tail9999.ts.net");
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.spawnDetached = async () => { throw new Error(`ENOENT ${ENTRY_KEY}`); };
    const r = await run(["enroll"], { yes: true, "confirm-disconnect": true, after: "5" });
    expect(r.code).not.toBe(0);
    expect(keyDeletes().length).toBe(1);
    expect(outside(r)).not.toContain(ENTRY_KEY);
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-003 AC-014
  test("AC-014 o processo destacado espera, roda o up e grava o registro sem segredo", async () => {
    status = local("Stopped");
    let waited = 0;
    if (api.tailscaleApiDeps) api.tailscaleApiDeps.sleep = async (ms: number) => { waited += ms; };
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readStdin = async () => JOB(5);
    const r = await run(["enroll"], { "detached-run": true });
    expect(r.code).toBe(0);
    expect(waited).toBe(5000);
    expect(ups()[0]!.input).toBe(ENTRY_KEY);
    const record = readFileSync(join(home, "tailscale-enroll.json"), "utf8");
    expect(record).not.toContain(ENTRY_KEY);
    expect(JSON.parse(record)).toMatchObject({ ok: true, keyId: "kENTRY0117CNTRL", state: "Running" });
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 no processo destacado a falha apaga a chave e o registro diz por quê, sem o valor", async () => {
    status = local("Stopped");
    upCode = 1;
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readStdin = async () => JOB(1);
    const r = await run(["enroll"], { "detached-run": true });
    expect(r.code).not.toBe(0);
    expect(keyDeletes().length).toBe(1);
    const record = readFileSync(join(home, "tailscale-enroll.json"), "utf8");
    expect(record).not.toContain("EntryKeyProbeValue");
    expect(JSON.parse(record)).toMatchObject({ ok: false, keyId: "kENTRY0117CNTRL", keyDeleted: true });
  });

  // SPECSFY: SPEC-0117 US-004 FR-006 NFR-001 AC-013
  test("AC-013 o processo destacado recusa argv que não seja o tailscale up da entrada", async () => {
    if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readStdin = async () => JOB(1, ["sh", "-c", "id"]);
    execCalls = [];
    const r = await run(["enroll"], { "detached-run": true });
    expect(r.code).toBe(2);
    expect(execCalls.length).toBe(0);
  });
});
