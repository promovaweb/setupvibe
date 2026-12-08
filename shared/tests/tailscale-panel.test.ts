/**
 * Painel no Tailscale (spec 0054): o SetupVibe publicado pelo nome da
 * máquina na tailnet com o Tailscale Serve. Cada caso roda os commands neste
 * processo contra o cliente falso de fake-tailscale.ts no começo do PATH; o
 * tailscale real da máquina nunca é chamado. O endereço e o estado do
 * serviço vêm de `panelDeps`, e o registro do Painel fica num HOME temporário.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Options } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { operationCatalog } from "../service/api/operations/catalog";
import { webCommandAllowed } from "../parity";
import { registerSetupVibeTools } from "../mcp/tools";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";
import { HOST, installFakeTailscale, serveFixture, statusFixture, type FakeTailscale } from "./fake-tailscale";

// Carregado na execução: o módulo ausente falha uma asserção, não o import.
const panel = (await import("../tailscale/panel.ts").catch(() => ({}))) as {
  panelDeps?: { address: () => { host: string; port: number }; running: () => boolean };
};

const URL = `https://${HOST}`;
let fake: FakeTailscale | undefined;
let fx: ApiFixture | undefined;
let home = "";
let savedHome: string | undefined;
const savedDeps = { ...(panel.panelDeps ?? {}) };

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-panel-"));
  savedHome = process.env[HOME_VARIABLE];
  process.env[HOME_VARIABLE] = home;
  service({ port: 7650 });
});
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  fake?.restore();
  fake = undefined;
  if (panel.panelDeps) Object.assign(panel.panelDeps, savedDeps);
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
  rmSync(home, { recursive: true, force: true });
});

/** Serviço de ensaio: host, porta e se está rodando. */
function service({ host = "0.0.0.0", port = 7650, running = true }: { host?: string; port?: number; running?: boolean }) {
  if (!panel.panelDeps) return;
  panel.panelDeps.address = () => ({ host, port });
  panel.panelDeps.running = () => running;
}

function client(initial: Record<string, unknown> = {}) {
  fake = installFakeTailscale(initial);
  return fake;
}

/** O command num caminho da árvore tailscale de uma edição. */
function find(path: string[], id: EditionId = "server", top = "tailscale"): Command | undefined {
  return withEdition(id, () => {
    let node: Command | undefined = root.subcommands?.find((c) => c.name === top);
    for (const name of path) node = node?.subcommands?.find((c) => c.name === name);
    return node;
  });
}

interface Outcome { code: number; data: any; text: string; message: string }

async function run(path: string[], options: Options = {}, id: EditionId = "server", top = "tailscale"): Promise<Outcome> {
  const command = find(path, id, top);
  if (!command?.run) return { code: -1, data: undefined, text: "", message: `missing command ${top} ${path.join(" ")}` };
  const ctx: Context = { path: [top, ...path], args: [], json: true, interactive: false, stdout() {}, stderr() {}, options };
  try {
    const r = await withEdition(id, async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data, text, message: text };
  } catch (error) {
    const e = error as { code?: number; message?: string };
    return { code: e.code ?? 1, data: undefined, text: "", message: String(e.message ?? error) };
  }
}

const panelServe = (port = 7650, extra: Record<string, unknown> = {}) => ({
  TCP: { "443": { HTTPS: true } },
  Web: { [`${HOST}:443`]: { Handlers: { "/": { Proxy: `http://127.0.0.1:${port}` } } } },
  ...extra,
});

describe("leitura", () => {
  // SPECSFY: SPEC-0054 AC-001 US-001 US-002 FR-001
  test("AC-001 o estado desligado mostra o endereço previsto e o destino local", async () => {
    expect(panel.panelDeps).toBeDefined();
    const c = client({ serve: {} });
    const r = await run(["panel", "status"]);
    expect(r.code, r.message).toBe(0);
    expect(r.data).toMatchObject({ enabled: false, url: URL, target: "http://127.0.0.1:7650", port: 7650, aligned: true, impediments: [] });
    expect(c.writes()).toEqual([]);
    service({ host: "100.64.0.1", port: 7650 });
    expect((await run(["panel", "status"])).data.target).toBe("http://100.64.0.1:7650");
  });

  // SPECSFY: SPEC-0054 AC-002 US-001 US-003 FR-001
  test("AC-002 o Painel reconhece um encaminhamento que já existe", async () => {
    expect(panel.panelDeps).toBeDefined();
    client({ serve: panelServe() });
    const r = await run(["panel", "status"]);
    expect(r.data).toMatchObject({ enabled: true, url: URL, aligned: true, entry: { listen: 443, path: "/", target: "http://127.0.0.1:7650" } });
    // A /app aponta para outra porta: não é o Painel, e / com outro destino é conflito.
    fake!.set({ serve: serveFixture() });
    service({ port: 3000 });
    const other = await run(["panel", "status"]);
    expect(other.data.entry).toMatchObject({ path: "/app", target: "http://127.0.0.1:3000" });
    expect(other.data.url).toBe(`${URL}/app`);
    // Publicado em outra porta da tailnet: reconhecido, com a URL dessa porta.
    service({ port: 4000 });
    fake!.set({ serve: { TCP: { "8443": { HTTPS: true } }, Web: { [`${HOST}:8443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:4000" } } } } } });
    expect((await run(["panel", "status"])).data).toMatchObject({ enabled: true, url: `${URL}:8443` });
  });

  // SPECSFY: SPEC-0054 AC-003 US-001 FR-001 NFR-001
  test("AC-003 cada impedimento tem código, explicação e próximo passo", async () => {
    expect(panel.panelDeps).toBeDefined();
    const codes = async () => ((await run(["panel", "status"])).data?.impediments ?? []).map((i: { code: string }) => i.code);
    const c = client({ serve: {}, status: statusFixture({ BackendState: "Stopped" }) });
    expect(await codes()).toContain("not_connected");
    fake!.set({ status: { ...statusFixture(), CertDomains: [], Self: { ...statusFixture().Self, Capabilities: [], CapMap: {} } } });
    expect(await codes()).toContain("https_off");
    fake!.set({ status: statusFixture() });
    service({ running: false });
    expect(await codes()).toContain("service_down");
    service({ port: 7650 });
    fake!.set({ serve: panelServe(3000) });
    const conflict = (await run(["panel", "status"])).data;
    expect(conflict.impediments.map((i: { code: string }) => i.code)).toContain("conflict");
    expect(conflict.conflict).toMatchObject({ target: "http://127.0.0.1:3000" });
    fake!.set({ serve: panelServe(3000, { AllowFunnel: { [`${HOST}:443`]: true } }) });
    expect(await codes()).toContain("funnel_open");
    for (const item of (await run(["panel", "status"])).data.impediments) {
      expect(item.message, item.code).toMatch(/[a-zà-ú]/);
      expect(item.next, item.code).toBeTruthy();
    }
    expect(c.writes()).toEqual([]);
    fake!.restore();
    fake = undefined;
    const saved = process.env.PATH;
    process.env.PATH = home;
    try {
      expect(await codes()).toContain("not_installed");
    } finally {
      process.env.PATH = saved;
    }
  });
});

describe("escrita", () => {
  // SPECSFY: SPEC-0054 AC-004 US-001 US-002 FR-002
  test("AC-004 ligar começa por um plano e confere o estado depois", async () => {
    expect(panel.panelDeps).toBeDefined();
    const c = client({ serve: {} });
    const dry = await run(["panel", "on"], { "dry-run": true });
    expect(dry.code, dry.message).toBe(0);
    expect(dry.data.dryRun).toBe(true);
    expect(dry.data.argv).toEqual(["tailscale", "serve", "--bg", "--https=443", "--set-path=/", "http://127.0.0.1:7650"]);
    expect(dry.data.url).toBe(URL);
    expect(c.writes()).toEqual([]);
    const on = await run(["panel", "on"]);
    expect(on.code, on.message).toBe(0);
    expect(c.writes()).toEqual([["serve", "--bg", "--https=443", "--set-path=/", "http://127.0.0.1:7650"]]);
    expect(c.state().serve.Web[`${HOST}:443`].Handlers["/"].Proxy).toBe("http://127.0.0.1:7650");
    expect(on.data).toMatchObject({ enabled: true, url: URL });
    // Já ligado: não escreve de novo.
    await run(["panel", "on"]);
    expect(c.writes().length).toBe(1);
  });

  // SPECSFY: SPEC-0054 AC-005 US-002 FR-002 NFR-001
  test("AC-005 outro destino só é substituído com --replace e o Funnel nunca", async () => {
    expect(panel.panelDeps).toBeDefined();
    const c = client({ serve: panelServe(3000) });
    const refused = await run(["panel", "on"]);
    expect(refused.code).toBe(2);
    expect(refused.message).toContain("http://127.0.0.1:3000");
    expect(refused.message).toContain("--replace");
    expect(c.writes()).toEqual([]);
    const plan = await run(["panel", "on"], { replace: true, "dry-run": true });
    expect(plan.data.replaces).toBe("http://127.0.0.1:3000");
    expect((await run(["panel", "on"], { replace: true })).code).toBe(0);
    expect(c.state().serve.Web[`${HOST}:443`].Handlers["/"].Proxy).toBe("http://127.0.0.1:7650");
    fake!.set({ serve: panelServe(3000, { AllowFunnel: { [`${HOST}:443`]: true } }) });
    const before = c.writes().length;
    const funnel = await run(["panel", "on"], { replace: true });
    expect(funnel.code).toBe(3);
    expect(funnel.message).toMatch(/Funnel/);
    expect(c.writes().length).toBe(before);
  });

  // SPECSFY: SPEC-0054 AC-006 US-001 FR-003 NFR-001
  test("AC-006 desligar remove só a entrada do Painel", async () => {
    expect(panel.panelDeps).toBeDefined();
    service({ port: 7373 });
    const c = client({ serve: serveFixture() });
    const dry = await run(["panel", "off"], { "dry-run": true });
    expect(dry.data.argv).toEqual(["tailscale", "serve", "--bg", "--https=443", "--set-path=/", "off"]);
    expect(c.writes()).toEqual([]);
    expect((await run(["panel", "off"])).code).toBe(0);
    expect(c.writes()).toEqual([["serve", "--bg", "--https=443", "--set-path=/", "off"]]);
    const s = c.state().serve;
    expect(s.Web[`${HOST}:443`].Handlers["/app"].Proxy).toBe("http://127.0.0.1:3000");
    expect(s.Web[`${HOST}:80`]).toBeDefined();
    expect(s.TCP["5432"]).toBeDefined();
    expect(s.Services["svc:grafana"]).toBeDefined();
    const again = await run(["panel", "off"]);
    expect(again.code).toBe(0);
    expect(again.data.enabled).toBe(false);
    expect(c.writes().length).toBe(1);
  });

  // SPECSFY: SPEC-0054 AC-007 US-001 FR-001 FR-002
  test("AC-007 com a porta do serviço mudada, o Painel acusa e corrige", async () => {
    expect(panel.panelDeps).toBeDefined();
    service({ port: 7373 });
    const c = client({ serve: {} });
    expect((await run(["panel", "on"])).code).toBe(0);
    service({ port: 7650 });
    const status = await run(["panel", "status"]);
    expect(status.data).toMatchObject({ enabled: true, aligned: false });
    expect(JSON.stringify(status.data)).toContain("7373");
    const fix = await run(["panel", "on"]);
    expect(fix.code, fix.message).toBe(0);
    expect(c.state().serve.Web[`${HOST}:443`].Handlers["/"].Proxy).toBe("http://127.0.0.1:7650");
    expect((await run(["panel", "status"])).data.aligned).toBe(true);
  });
});

describe("serviço, API e MCP", () => {
  // SPECSFY: SPEC-0054 AC-008 US-003 FR-004
  test("AC-008 service url e a URL do MCP mostram o endereço da tailnet", async () => {
    expect(panel.panelDeps).toBeDefined();
    client({ serve: {} });
    const off = await run(["url"], {}, "server", "service");
    expect(off.code, off.message).toBe(0);
    expect(off.data.urls.some((u: { panel?: boolean }) => u.panel)).toBe(false);
    fake!.set({ serve: panelServe() });
    const on = await run(["url"], {}, "server", "service");
    expect(on.data.urls[0]).toMatchObject({ url: URL, interface: "tailscale serve", tailscale: true, panel: true });
    expect(on.data.api.urls.page).toBe(`${URL}/api-docs`);
  });

  // SPECSFY: SPEC-0054 AC-010 US-002 FR-005
  test("AC-010 a API devolve o estado do Painel nas edições com serviço", async () => {
    expect(panel.panelDeps).toBeDefined();
    client({ serve: panelServe() });
    fx = await startApiFixture({ edition: "server" });
    const r = await fx.call("GET", "/api/v1/tailscale/panel", { auth: "key" });
    expect(r.status).toBe(200);
    for (const key of ["enabled", "url", "target", "port", "aligned", "impediments"]) expect(r.json.data, key).toHaveProperty(key);
    const doc = await fx.call("GET", "/api/v1/openapi.json", { auth: "key" });
    expect(Object.keys(doc.json.paths ?? doc.json.data?.paths ?? {})).toContain("/api/v1/tailscale/panel");
  });

  // SPECSFY: SPEC-0054 AC-011 US-002 FR-005
  test("AC-011 a tool tailscale_manage lê e muda o Painel com confirmação", async () => {
    const handlers: Record<string, (a: Record<string, unknown>) => Promise<{ structuredContent: Record<string, any>; isError?: boolean }>> = {};
    const calls: string[][] = [];
    const server = { registerTool: (name: string, _d: unknown, h: never) => void (handlers[name] = h), registerResource: () => undefined };
    registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition: "server" } as never, async (args) => {
      calls.push(args);
      return { exitCode: 0, envelope: { ok: true, data: {} } };
    });
    const manage = handlers.tailscale_manage!;
    await manage({ edition: "server", operation: { action: "panel_status" } });
    expect(calls.at(-1)).toEqual(expect.arrayContaining(["tailscale", "panel", "status"]));
    await manage({ edition: "server", operation: { action: "panel_on" } });
    expect(calls.at(-1)).toEqual(expect.arrayContaining(["tailscale", "panel", "on", "--dry-run"]));
    const before = calls.length;
    const missing = await manage({ edition: "server", operation: { action: "panel_on", dry_run: false } });
    expect(JSON.stringify(missing.structuredContent)).toContain("confirm");
    const noReplace = await manage({ edition: "server", operation: { action: "panel_on", dry_run: false, confirm: true, replace: true } });
    expect(JSON.stringify(noReplace.structuredContent)).toContain("confirm_replace");
    expect(calls.length).toBe(before);
    await manage({ edition: "server", operation: { action: "panel_on", dry_run: false, confirm: true, replace: true, confirm_replace: true } });
    expect(calls.at(-1)).toEqual(expect.arrayContaining(["tailscale", "panel", "on", "--replace"]));
    await manage({ edition: "server", operation: { action: "panel_off", dry_run: false, confirm: true } });
    expect(calls.at(-1)).toEqual(expect.arrayContaining(["tailscale", "panel", "off"]));
  });

  // SPECSFY: SPEC-0054 AC-015 US-002 FR-005
  test("AC-015 edições sem serviço não têm o Painel", async () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as EditionId[]) {
      const names = (find(["panel"], id)?.subcommands ?? []).map((c) => c.name);
      expect(names, id).toEqual(["status", "on", "off"]);
      expect(operationCatalog(id).some((e) => e.path.join(" ") === "tailscale panel on"), id).toBe(true);
      expect(webCommandAllowed(id, ["tailscale", "panel", "on", "--replace"]), id).toBe(true);
    }
    for (const id of ["macos", "windows", "wsl"] as EditionId[]) expect(find(["panel"], id), id).toBeUndefined();
  });
});
