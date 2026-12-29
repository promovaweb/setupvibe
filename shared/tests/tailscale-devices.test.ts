/**
 * The machines of the tailnet through the API (spec 0117, lot 1): list,
 * detail, approve, key expiry and remove. A fake HTTP transport and a fake
 * local client; the global fetch fails and `tailscale` never really runs.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Options } from "../core/cli/registry";
import { tailscaleDeps } from "../tailscale/manage.ts";

const api = (await import("../tailscale/api.ts").catch(() => ({}))) as Record<string, any>;
const devices = (await import("../tailscale/devices.ts").catch(() => ({}))) as Record<string, any>;
const network = (await import("../commands/tailscale-network.ts").catch(() => ({}))) as Record<string, any>;

const CLIENT_ID = "kPROBE0117CNTRL";
const CLIENT_SECRET = "tskey-client-kPROBE0117CNTRL-SecretProbeValue0117xyz";
const NOW = Date.parse("2026-12-29T12:00:00Z");

interface Call { method: string; path: string; body?: string }
interface Reply { status?: number; body?: unknown }

function fakeApi(routes: Record<string, Reply>) {
  const calls: Call[] = [];
  const fetch = async (url: string, init: any) => {
    const call: Call = { method: init?.method ?? "GET", path: new URL(url).pathname, body: init?.body === undefined ? undefined : String(init.body) };
    calls.push(call);
    const r = routes[`${call.method} ${call.path}`];
    if (!r) return new Response("{}", { status: 404 });
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

const DEVICES = [
  { id: "1001", nodeId: "nSELF1CNTRL", name: "vps-01.tail1234.ts.net", hostname: "vps-01", addresses: ["100.64.0.1", "fd7a::1"], tags: ["tag:server"], user: "ana@example.com", authorized: true, expires: "2027-06-01T00:00:00Z", keyExpiryDisabled: false, lastSeen: null, connectedToControl: true, updateAvailable: false, clientVersion: "1.104.6", os: "linux" },
  { id: "1002", nodeId: "nWEB2CNTRL", name: "web-2.tail1234.ts.net", hostname: "web-2", addresses: ["100.64.0.5"], tags: [], user: "ana@example.com", authorized: false, expires: "2027-01-05T00:00:00Z", keyExpiryDisabled: false, lastSeen: "2026-12-28T10:00:00Z", connectedToControl: false, updateAvailable: true, clientVersion: "1.100.0", os: "linux" },
  { id: "1003", nodeId: "nEVIL3CNTRL", name: "\u001b[31mevil\u001b[0m\u0007.tail1234.ts.net", hostname: "evil\u001b]0;pwned\u0007", addresses: ["100.64.0.9"], tags: ["tag:x"], user: "ops@example.com", authorized: true, expires: "2027-03-01T00:00:00Z", keyExpiryDisabled: true, lastSeen: "2026-12-29T11:00:00Z", connectedToControl: false, updateAvailable: false, clientVersion: "1.104.6", os: "windows" },
];

const routes = (extra: Record<string, Reply> = {}): Record<string, Reply> => ({
  "POST /api/v2/oauth/token": { body: { access_token: "AccessTokenProbe0117", expires_in: 3600, scope: "all" } },
  "GET /api/v2/tailnet/-/devices": { body: { devices: DEVICES } },
  "POST /api/v2/device/nWEB2CNTRL/authorized": { body: {} },
  "POST /api/v2/device/nWEB2CNTRL/key": { body: {} },
  "DELETE /api/v2/device/nWEB2CNTRL": { body: {} },
  ...extra,
});

let home = "";
let saved: Record<string, string | undefined> = {};
const savedApiDeps = { ...(api.tailscaleApiDeps ?? {}) };
const savedNetDeps = { ...(network.tailscaleNetworkDeps ?? {}) };
const savedTsDeps = { ...tailscaleDeps };
const savedFetch = globalThis.fetch;
let fake = fakeApi({});
let execCalls: Array<{ argv: string[] }> = [];
const localStatus = { BackendState: "Running", CurrentTailnet: { MagicDNSSuffix: "tail1234.ts.net" }, Self: { ID: "nSELF1CNTRL", HostName: "vps-01", DNSName: "vps-01.tail1234.ts.net.", TailscaleIPs: ["100.64.0.1"] } };

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), "sv-ts-devices-"));
  saved = { SETUPVIBE_HOME: process.env.SETUPVIBE_HOME, SETUPVIBE_MASTER_KEY: process.env.SETUPVIBE_MASTER_KEY };
  process.env.SETUPVIBE_HOME = home;
  delete process.env.SETUPVIBE_MASTER_KEY;
  globalThis.fetch = (() => Promise.reject(new Error("real network called"))) as unknown as typeof fetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, { now: () => NOW, sleep: async () => {} });
  execCalls = [];
  Object.assign(tailscaleDeps, {
    exec: async (cmd: { argv: string[] }) => {
      execCalls.push(cmd);
      if (cmd.argv.includes("status")) return { code: 0, stdout: JSON.stringify(localStatus), stderr: "" };
      throw new Error(`unexpected tailscale call ${cmd.argv.join(" ")}`);
    },
  });
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, { clientInstalled: () => true, readStdin: async () => `${CLIENT_ID}\n${CLIENT_SECRET}\n` });
  use(routes());
  await run(["credential", "connect"]);
  use(routes());
});

afterEach(() => {
  globalThis.fetch = savedFetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, savedApiDeps);
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, savedNetDeps);
  Object.assign(tailscaleDeps, savedTsDeps);
  for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  rmSync(home, { recursive: true, force: true });
});

function use(r: Record<string, Reply>) {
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

async function run(path: string[], options: Options = {}, args: string[] = []) {
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: "", message: `missing command tailscale ${path.join(" ")}` };
  const ctx: Context = { path: ["tailscale", ...path], args, json: true, interactive: false, stdout() {}, stderr() {}, options };
  try {
    const r = await withEdition("server", async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data as any, text, message: text };
  } catch (e) {
    const x = e as { code?: number; message?: string; details?: unknown };
    return { code: x.code ?? 1, data: x.details as any, text: "", message: String(x.message ?? e) };
  }
}

const changes = () => fake.calls.filter((c) => c.method !== "GET" && !c.path.endsWith("/oauth/token"));

describe("AC-019 máquinas da rede", () => {
  // SPECSFY: SPEC-0117 US-006 FR-008 NFR-004 AC-019
  test("AC-019 devices --json traz cada máquina com os campos e esta máquina marcada", async () => {
    const r = await run(["devices"]);
    expect(r.code).toBe(0);
    expect(r.data.available).toBe(true);
    const list = r.data.devices as Array<Record<string, unknown>>;
    expect(list.length).toBe(3);
    const self = list.find((d) => d.id === "nSELF1CNTRL")!;
    expect(self).toMatchObject({ name: "vps-01", tags: ["tag:server"], user: "ana@example.com", keyExpiry: "2027-06-01T00:00:00Z", keyExpiryDisabled: false, updateAvailable: false, authorized: true, self: true, connected: true, lastSeen: null });
    const web = list.find((d) => d.id === "nWEB2CNTRL")!;
    expect(web).toMatchObject({ name: "web-2", authorized: false, updateAvailable: true, self: false, connected: false, lastSeen: "2026-12-28T10:00:00Z" });
    expect(r.text).toMatch(/conectada agora/);
  });

  // SPECSFY: SPEC-0117 US-006 FR-008 NFR-004 AC-019
  test("AC-019 device show traz endereços, sistema e versão do cliente; nome de terceiro sai sem sequência de controle", async () => {
    const r = await run(["device", "show"], {}, ["web-2"]);
    expect(r.code).toBe(0);
    expect(r.data.device).toMatchObject({ id: "nWEB2CNTRL", addresses: ["100.64.0.5"], os: "linux", clientVersion: "1.100.0" });
    const list = (await run(["devices"])).data.devices as Array<Record<string, string>>;
    const evil = list.find((d) => d.id === "nEVIL3CNTRL")!;
    expect(JSON.stringify(evil)).not.toMatch(/\u001b|\u0007/);
    expect(evil.name).toBe("evil");
    expect((await run(["devices"])).text).not.toMatch(/[\u0000-\u0008\u000b-\u001f\u007f]/);
  });

  // SPECSFY: SPEC-0117 US-006 FR-008 NFR-004 AC-019
  test("AC-019 sem credencial ou sem permissão sai com 0, available false e o motivo com a permissão", async () => {
    use(routes({ "GET /api/v2/tailnet/-/devices": { status: 403, body: { message: "forbidden" } } }));
    const forbidden = await run(["devices"]);
    expect(forbidden.code).toBe(0);
    expect(forbidden.data).toMatchObject({ available: false });
    expect(String(forbidden.data.reason)).toContain("devices:core:read");
    await run(["credential", "remove"], { "confirm-name": "tail1234.ts.net", yes: true });
    const none = await run(["devices"]);
    expect(none.code).toBe(0);
    expect(none.data).toMatchObject({ available: false });
    expect(String(none.data.reason)).toContain("tailscale credential connect");
  });
});

describe("AC-020 aprovar e vencimento", () => {
  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-020
  test("AC-020 approve envia POST /api/v2/device/<id>/authorized com aprovação verdadeira", async () => {
    const r = await run(["device", "approve"], { yes: true }, ["web-2"]);
    expect(r.code).toBe(0);
    expect(changes().map((c) => `${c.method} ${c.path}`)).toEqual(["POST /api/v2/device/nWEB2CNTRL/authorized"]);
    expect(JSON.parse(changes()[0]!.body!)).toEqual({ authorized: true });
  });

  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-020
  test("AC-020 expiry off envia o vencimento desligado e o plano avisa que não pedirá novo login", async () => {
    const plan = await run(["device", "expiry"], { "dry-run": true }, ["web-2", "off"]);
    expect(plan.code).toBe(0);
    expect(plan.text + JSON.stringify(plan.data)).toMatch(/não pedirá novo login/);
    expect(changes().length).toBe(0);
    const r = await run(["device", "expiry"], { yes: true }, ["web-2", "off"]);
    expect(r.code).toBe(0);
    expect(changes().map((c) => `${c.method} ${c.path}`)).toEqual(["POST /api/v2/device/nWEB2CNTRL/key"]);
    expect(JSON.parse(changes()[0]!.body!)).toEqual({ keyExpiryDisabled: true });
    expect((await run(["device", "expiry"], { yes: true }, ["web-2", "maybe"])).code).toBe(2);
  });

  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-020
  test("AC-020 já no estado pedido: o plano diz que nada muda e nada é enviado", async () => {
    const approved = await run(["device", "approve"], { yes: true }, ["vps-01"]);
    expect(approved.code).toBe(0);
    expect(approved.data).toMatchObject({ changed: false });
    const expiry = await run(["device", "expiry"], { yes: true }, ["evil"]);
    expect(expiry.code).toBe(2);
    const same = await run(["device", "expiry"], { yes: true }, ["nEVIL3CNTRL", "off"]);
    expect(same.data).toMatchObject({ changed: false });
    expect(changes().length).toBe(0);
  });
});

describe("AC-021 remover máquina", () => {
  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-021
  test("AC-021 remove --yes sem o nome recusa e pede --confirm-name web-2", async () => {
    const r = await run(["device", "remove"], { yes: true }, ["web-2"]);
    expect(r.code).toBe(2);
    expect(r.message).toContain("--confirm-name web-2");
    expect(changes().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-021
  test("AC-021 com o nome certo envia DELETE e avisa que precisa de nova entrada", async () => {
    const r = await run(["device", "remove"], { yes: true, "confirm-name": "web-2" }, ["web-2"]);
    expect(r.code).toBe(0);
    expect(changes().map((c) => `${c.method} ${c.path}`)).toEqual(["DELETE /api/v2/device/nWEB2CNTRL"]);
    expect(r.text).toMatch(/nova entrada/);
  });

  // SPECSFY: SPEC-0117 US-006 FR-009 NFR-003 AC-021
  test("AC-021 esta máquina é sempre recusada e indica tailscale logout; ID com caractere especial vai codificado", async () => {
    const r = await run(["device", "remove"], { yes: true, "confirm-name": "vps-01" }, ["vps-01"]);
    expect(r.code).not.toBe(0);
    expect(r.message).toContain("tailscale logout");
    expect(changes().length).toBe(0);
    expect(typeof api.seg).toBe("function");
    expect(api.seg("../x/y?z#")).toBe("%2E%2E%2Fx%2Fy%3Fz%23");
  });
});
