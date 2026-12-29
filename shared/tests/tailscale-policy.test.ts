/**
 * The tag:setupvibe tag in the tailnet policy (spec 0117, lot 1): the
 * HuJSON edit that keeps everything else byte for byte, the plan with the
 * diff and the validation, and the write over the version read. A fake
 * HTTP transport answers every call; the global fetch fails.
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
const policy = (await import("../tailscale/policy.ts").catch(() => ({}))) as Record<string, any>;
const network = (await import("../commands/tailscale-network.ts").catch(() => ({}))) as Record<string, any>;

const CLIENT_ID = "kPROBE0117CNTRL";
const CLIENT_SECRET = "tskey-client-kPROBE0117CNTRL-SecretProbeValue0117xyz";
const NOW = Date.parse("2026-12-29T12:00:00Z");
const ETAG = '"e0117-version-1"';

interface Call { method: string; path: string; headers: Record<string, string>; body?: string }
interface Reply { status?: number; body?: unknown; headers?: Record<string, string> }
type Route = Reply | ((call: Call, n: number) => Reply);

function fakeApi(routes: Record<string, Route>) {
  const calls: Call[] = [];
  const hits: Record<string, number> = {};
  const fetch = async (url: string, init: any) => {
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries((init?.headers ?? {}) as Record<string, string>)) headers[k.toLowerCase()] = String(v);
    const call: Call = { method: init?.method ?? "GET", path: new URL(url).pathname, headers, body: init?.body === undefined ? undefined : String(init.body) };
    calls.push(call);
    const key = `${call.method} ${call.path}`;
    hits[key] = (hits[key] ?? 0) + 1;
    const route = routes[key];
    if (!route) return new Response("{}", { status: 404 });
    const r = typeof route === "function" ? route(call, hits[key]!) : route;
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: r.headers ?? { "content-type": "application/json" } });
  };
  return { fetch, calls };
}

const POLICY = `// Example tailnet policy
{
  // Who may use each tag.
  "tagOwners": {
    "tag:server": ["ana@example.com"], // servers
    /* CI runners */
    "tag:ci": [],
  },
  "acls": [
    {"action": "accept", "src": ["*"], "dst": ["*:*"]}, // everything
  ],
}
`;

const base = (text: string, etag: string | undefined = ETAG, extra: Record<string, Route> = {}): Record<string, Route> => ({
  "POST /api/v2/oauth/token": { body: { access_token: "AccessTokenProbe0117", expires_in: 3600, scope: "all" } },
  "GET /api/v2/tailnet/-/devices": { body: { devices: [{ id: "1", nodeId: "nA", name: "vps-01.tail1234.ts.net", addresses: ["100.64.0.1"], tags: [], authorized: true }] } },
  "GET /api/v2/tailnet/-/acl": { body: text, headers: { "content-type": "application/hujson", ...(etag ? { etag } : {}) } },
  "POST /api/v2/tailnet/-/acl/validate": { body: {} },
  "POST /api/v2/tailnet/-/acl": { body: text, headers: { "content-type": "application/hujson" } },
  ...extra,
});

let home = "";
let saved: Record<string, string | undefined> = {};
const savedApiDeps = { ...(api.tailscaleApiDeps ?? {}) };
const savedNetDeps = { ...(network.tailscaleNetworkDeps ?? {}) };
const savedTsDeps = { ...tailscaleDeps };
const savedFetch = globalThis.fetch;
let fake = fakeApi({});

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), "sv-ts-policy-"));
  saved = { SETUPVIBE_HOME: process.env.SETUPVIBE_HOME, SETUPVIBE_MASTER_KEY: process.env.SETUPVIBE_MASTER_KEY };
  process.env.SETUPVIBE_HOME = home;
  delete process.env.SETUPVIBE_MASTER_KEY;
  globalThis.fetch = (() => Promise.reject(new Error("real network called"))) as unknown as typeof fetch;
  Object.assign(tailscaleDeps, { exec: async () => { throw new Error("tailscale must not run"); } });
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, { now: () => NOW, sleep: async () => {} });
  // A stored OAuth credential, saved through the command itself.
  use(base(POLICY));
  if (network.tailscaleNetworkDeps) network.tailscaleNetworkDeps.readStdin = async () => `${CLIENT_ID}\n${CLIENT_SECRET}\n`;
  await run(["credential", "connect"]);
});

afterEach(() => {
  globalThis.fetch = savedFetch;
  if (api.tailscaleApiDeps) Object.assign(api.tailscaleApiDeps, savedApiDeps);
  if (network.tailscaleNetworkDeps) Object.assign(network.tailscaleNetworkDeps, savedNetDeps);
  Object.assign(tailscaleDeps, savedTsDeps);
  for (const [k, v] of Object.entries(saved)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  rmSync(home, { recursive: true, force: true });
});

function use(routes: Record<string, Route>) {
  fake = fakeApi(routes);
  if (api.tailscaleApiDeps) api.tailscaleApiDeps.fetch = fake.fetch;
}

function find(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let node: Command | undefined = root.subcommands?.find((c) => c.name === "tailscale");
    for (const name of path) node = node?.subcommands?.find((c) => c.name === name);
    return node;
  });
}

async function run(path: string[], options: Options = {}) {
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: "", message: `missing command tailscale ${path.join(" ")}` };
  const ctx: Context = { path: ["tailscale", ...path], args: [], json: true, interactive: false, stdout() {}, stderr() {}, options };
  try {
    const r = await withEdition("server", async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data as any, text, message: text };
  } catch (e) {
    const x = e as { code?: number; message?: string; details?: unknown };
    return { code: x.code ?? 1, data: x.details as any, text: "", message: String(x.message ?? e) };
  }
}

const writes = () => fake.calls.filter((c) => c.method === "POST" && c.path === "/api/v2/tailnet/-/acl");

describe("AC-010 plano da etiqueta", () => {
  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 AC-010
  test("AC-010 --dry-run mostra a diferença só com a linha nova dentro de tagOwners", async () => {
    use(base(POLICY));
    const r = await run(["network", "prepare"], { "dry-run": true });
    expect(r.code).toBe(0);
    const diff = String(r.data?.diff ?? "");
    const added = diff.split("\n").filter((l) => l.startsWith("+") && !l.startsWith("+++"));
    const removed = diff.split("\n").filter((l) => l.startsWith("-") && !l.startsWith("---"));
    expect(added.length).toBe(1);
    expect(added[0]).toContain('"tag:setupvibe": []');
    expect(removed.length).toBe(0);
    expect(writes().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 AC-010
  test("AC-010 o plano valida a política nova pela API antes de pedir confirmação", async () => {
    use(base(POLICY));
    const r = await run(["network", "prepare"], { "dry-run": true });
    const validate = fake.calls.find((c) => c.path === "/api/v2/tailnet/-/acl/validate");
    expect(validate?.body).toContain('"tag:setupvibe": []');
    expect(validate?.headers["content-type"]).toContain("application/hujson");
    expect(r.data?.validation).toMatchObject({ ok: true });
    use(base(POLICY, ETAG, { "POST /api/v2/tailnet/-/acl/validate": { body: { message: "line 3: bad tag" } } }));
    const bad = await run(["network", "prepare"], { yes: true });
    expect(bad.code).not.toBe(0);
    expect(bad.message + JSON.stringify(bad.data ?? {})).toContain("bad tag");
    expect(writes().length).toBe(0);
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 AC-010
  test("AC-010 com a etiqueta já em tagOwners, em qualquer caixa, nada muda e nada é gravado", async () => {
    for (const text of [POLICY.replace('"tag:ci": [],', '"tag:ci": [],\n    "tag:setupvibe": [],'), POLICY.replace('"tag:ci"', '"Tag:SetupVibe"')]) {
      use(base(text));
      const r = await run(["network", "prepare"], { yes: true });
      expect(r.code).toBe(0);
      expect(r.data).toMatchObject({ changed: false });
      expect(writes().length).toBe(0);
      expect(fake.calls.some((c) => c.path.endsWith("/acl/validate"))).toBe(false);
    }
  });
});

describe("AC-011 gravação sobre a versão lida", () => {
  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 NFR-002 AC-011
  test("AC-011 --yes grava com If-Match do ETag lido e o tipo HuJSON", async () => {
    use(base(POLICY));
    const r = await run(["network", "prepare"], { yes: true });
    expect(r.code).toBe(0);
    expect(writes().length).toBe(1);
    expect(writes()[0]!.headers["if-match"]).toBe(ETAG);
    expect(writes()[0]!.headers["content-type"]).toContain("application/hujson");
    expect(r.data).toMatchObject({ changed: true, written: true });
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 NFR-002 AC-011
  test("AC-011 um 412 diz que a política mudou, não tenta de novo e relê para explicar", async () => {
    use(base(POLICY, ETAG, { "POST /api/v2/tailnet/-/acl": { status: 412, body: { message: "precondition failed" } } }));
    const r = await run(["network", "prepare"], { yes: true });
    expect(r.code).not.toBe(0);
    expect(r.message).toMatch(/mudou/);
    expect(writes().length).toBe(1);
    expect(fake.calls.filter((c) => c.method === "GET" && c.path === "/api/v2/tailnet/-/acl").length).toBe(2);
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 NFR-002 AC-011
  test("AC-011 sem ETag na leitura nada é gravado e o trecho para colar aparece", async () => {
    use(base(POLICY, ""));
    const r = await run(["network", "prepare"], { yes: true });
    expect(writes().length).toBe(0);
    expect(String(r.data?.snippet ?? r.message)).toContain('"tag:setupvibe": []');
    expect(r.data?.written ?? false).toBe(false);
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-003 NFR-002 AC-011
  test("AC-011 sem --yes fora de um terminal, nada é gravado", async () => {
    use(base(POLICY));
    const r = await run(["network", "prepare"]);
    expect(r.code).toBe(2);
    expect(r.message).toContain("--yes");
    expect(writes().length).toBe(0);
  });
});

describe("AC-012 HuJSON preservado", () => {
  const parse = (text: string) => policy.parseHujson(text);

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-004 AC-012
  test("AC-012 comentários e vírgulas finais ficam byte a byte, só com a linha nova", () => {
    expect(typeof policy.planTagEdit).toBe("function");
    const plan = policy.planTagEdit(POLICY);
    expect(plan.status).toBe("insert");
    const lines = (plan.text as string).split("\n");
    const original = POLICY.split("\n");
    expect(lines.length).toBe(original.length + 1);
    const extra = lines.findIndex((l, i) => l !== original[i]);
    expect(lines[extra]).toMatch(/^\s+"tag:setupvibe": \[\],?$/);
    expect([...lines.slice(0, extra), ...lines.slice(extra + 1)].join("\n")).toBe(POLICY);
    const before = parse(POLICY);
    expect(parse(plan.text)).toEqual({ ...before, tagOwners: { ...before.tagOwners, "tag:setupvibe": [] } });
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-004 AC-012
  test("AC-012 sem tagOwners, o bloco entra logo depois da primeira chave; vazio também recebe a etiqueta", () => {
    const without = `{\n\t// hosts\n\t"hosts": {"db": "100.64.0.9"},\n}\n`;
    const plan = policy.planTagEdit(without);
    expect(plan.status).toBe("insert");
    expect(parse(plan.text)).toEqual({ tagOwners: { "tag:setupvibe": [] }, hosts: { db: "100.64.0.9" } });
    expect((plan.text as string).startsWith("{\n")).toBe(true);
    expect((plan.text as string).endsWith(without.slice(2))).toBe(true);
    for (const empty of [`{"tagOwners": {}}`, `{\n  "TagOwners": {\n  },\n}`]) {
      const p = policy.planTagEdit(empty);
      expect(p.status).toBe("insert");
      const value = parse(p.text) as Record<string, Record<string, unknown>>;
      const key = Object.keys(value)[0]!;
      expect(value[key]).toEqual({ "tag:setupvibe": [] });
    }
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-004 AC-012
  test("AC-012 tagOwners duas vezes, que não é objeto ou política que não abre: não grava e explica com o trecho", async () => {
    for (const text of [`{"tagOwners": {}, "tagowners": {}}`, `{"tagOwners": []}`, `["not", "an", "object"]`, `{"tagOwners": {`, "x".repeat(1024 * 1024 + 1)]) {
      const plan = policy.planTagEdit(text);
      expect(plan.status).toBe("unsafe");
      expect(String(plan.reason).length).toBeGreaterThan(5);
      expect(plan.snippet).toContain('"tag:setupvibe": []');
    }
    use(base(`{"tagOwners": []}`));
    const r = await run(["network", "prepare"], { yes: true });
    expect(r.code).not.toBe(0);
    expect(writes().length).toBe(0);
    expect(String(r.data?.snippet ?? "") + r.message).toContain('"tag:setupvibe": []');
  });

  // SPECSFY: SPEC-0117 US-003 FR-005 NFR-004 AC-012
  test("AC-012 texto que parece comentário dentro de string não confunde a leitura", () => {
    const text = `{\n  "tagOwners": {\n    "tag:web": ["// not a comment", "/* nor this */"],\n  },\n}\n`;
    const plan = policy.planTagEdit(text);
    expect(plan.status).toBe("insert");
    expect(parse(plan.text)).toEqual({ tagOwners: { "tag:web": ["// not a comment", "/* nor this */"], "tag:setupvibe": [] } });
  });
});
