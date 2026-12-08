/**
 * Tailscale as a manager in the service, the MCP and the manuals
 * (spec 0049): the parity row and the operations catalog, the read routes,
 * the read and write tools and the documentation. The reads go to the fake
 * client of fake-tailscale.ts; the MCP writes go to a recorded CLI.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { EditionId } from "../core/app/edition";
import { parityRows, webCommandAllowed } from "../parity";
import { machineCommands, operationCatalog } from "../service/api/operations/catalog";
import { registerSetupVibeTools } from "../mcp/tools";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";
import { installFakeTailscale, prefsFixture, serveFixture, type FakeTailscale } from "./fake-tailscale";

const ROOT = join(import.meta.dir, "../..");
const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const WRITES = ["tailscale serve add", "tailscale serve remove", "tailscale funnel on", "tailscale funnel off", "tailscale set", "tailscale up", "tailscale down", "tailscale logout"];

let fake: FakeTailscale | undefined;
let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  fake?.restore();
  fake = undefined;
});

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, any>; isError?: boolean }>;
/** The main MCP registry with a fake server and a recorded CLI. */
function registry(defaultEdition: EditionId, answer: (args: string[]) => unknown = () => ({})) {
  const handlers: Record<string, Handler> = {};
  const calls: string[][] = [];
  const server = {
    registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler),
    registerResource: () => undefined,
  };
  const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [] as Array<{ uri: string; name: string; description: string }> };
  registerSetupVibeTools({ server, catalog, defaultEdition } as never, async (args) => {
    calls.push(args);
    return { exitCode: 0, envelope: { ok: true, data: answer(args) } };
  });
  return { handlers, calls, catalog };
}

describe("parity and catalog", () => {
  // SPECSFY: SPEC-0049 AC-016 US-005 FR-009 FR-010 FR-013
  test("AC-016 a paridade e o catálogo do serviço listam cada ação do Tailscale", () => {
    for (const id of EDITIONS) {
      const row = parityRows(id).find((r) => r.tui === "tailscale");
      const commands = (row?.actions ?? []).filter((a) => a.operation).map((a) => a.command!.join(" "));
      for (const command of [...WRITES, "tailscale login"]) expect(commands, `${id} ${command}`).toContain(command);
      const catalog = operationCatalog(id);
      for (const command of WRITES) {
        const entry = catalog.find((e) => e.path.join(" ") === command);
        expect(entry, `${id} ${command}`).toBeDefined();
        expect(entry!.dryRun, `${id} ${command}`).toBe(true);
      }
      expect(catalog.some((e) => e.path.join(" ") === "tailscale login")).toBe(true);
      const machine = machineCommands(id).map((e) => e.path.join(" "));
      for (const command of WRITES) expect(machine, `${id} ${command}`).toContain(command);
      expect(webCommandAllowed(id, ["tailscale", "funnel", "on", "--listen", "443", "--confirm-public"])).toBe(true);
      expect(webCommandAllowed(id, ["tailscale", "serve", "reset"])).toBe(false);
    }
  });
});

describe("API", () => {
  // SPECSFY: SPEC-0049 AC-017 US-005 FR-009 FR-001 FR-004
  test("AC-017 a API lê serviços, Funnel e configurações", async () => {
    fake = installFakeTailscale({ serve: serveFixture(), prefs: prefsFixture({ OperatorUser: "someone-else", RouteAll: true }) });
    fx = await startApiFixture({ edition: "server" });
    const ts = await fx.call("GET", "/api/v1/tailscale", { auth: "key" });
    expect(ts.status).toBe(200);
    expect(Array.isArray(ts.json.data.services)).toBe(true);
    expect(ts.json.data.services.length).toBeGreaterThan(3);
    expect(ts.json.data.funnel).toMatchObject({ available: true, ports: [443, 8443, 10000] });
    const prefs = await fx.call("GET", "/api/v1/tailscale/prefs", { auth: "key" });
    expect(prefs.status).toBe(200);
    expect(prefs.json.data.settings.acceptRoutes).toBe(true);
    expect(typeof prefs.json.data.sudoRequired).toBe("boolean");
    expect(prefs.text).not.toContain("privkey");
    const plan = await fx.call("POST", "/api/v1/operations", { body: { command: ["tailscale", "funnel", "on"], options: { listen: "443", "confirm-public": true }, dry_run: true } });
    expect([200, 201]).toContain(plan.status);
    const refused = await fx.call("POST", "/api/v1/operations", { body: { command: ["tailscale", "funnel", "on"], options: { listen: "443", target: "/etc" }, dry_run: true } });
    expect(refused.status).toBe(400);
    expect(refused.json.error.code).toBe("unknown_option");
  }, 30_000);
});

describe("MCP", () => {
  // SPECSFY: SPEC-0049 AC-018 US-005 FR-010 FR-008
  test("AC-018 o MCP lê serviços, Funnel e configurações", async () => {
    fake = installFakeTailscale({ serve: serveFixture(), prefs: prefsFixture() });
    const { handlers } = registry("server", (args) => (args.includes("prefs") ? { settings: { acceptRoutes: false } } : args.includes("funnel") ? { available: true, listeners: [] } : { services: [] }));
    const read = await handlers.tailscale!({});
    expect(Array.isArray(read.structuredContent.services)).toBe(true);
    expect(read.structuredContent.funnel).toMatchObject({ ports: [443, 8443, 10000] });
    expect(typeof handlers.tailscale_manage).toBe("function");
    const prefs = await handlers.tailscale_manage!({ operation: { action: "prefs" } });
    expect(prefs.isError).toBeFalsy();
    expect(JSON.stringify(prefs.structuredContent)).not.toContain("privkey");
    for (const action of ["serve_list", "funnel_list"]) expect((await handlers.tailscale_manage!({ operation: { action } })).isError, action).toBeFalsy();
    for (const id of EDITIONS) expect(Object.keys(registry(id).handlers), id).toContain("tailscale_manage");
    for (const id of ["macos", "windows", "wsl"] as EditionId[]) expect(Object.keys(registry(id).handlers), id).not.toContain("tailscale_manage");
  });

  // SPECSFY: SPEC-0049 AC-019 US-005 FR-010 NFR-001
  test("AC-019 o MCP escreve só com plano e confirmação nomeada", async () => {
    const { handlers, calls } = registry("server");
    const manage = handlers.tailscale_manage;
    expect(typeof manage).toBe("function");
    const refusals: Array<[Record<string, unknown>, string]> = [
      [{ action: "serve_add", port: 3000, dry_run: false }, "confirm"],
      [{ action: "funnel_on", listen: 443, dry_run: false, confirm: true }, "confirm_public"],
      [{ action: "set", exit_node: "relay-01", dry_run: false, confirm: true }, "confirm_sensitive"],
      [{ action: "down", dry_run: false, confirm: true }, "confirm_disconnect"],
    ];
    for (const [operation, missing] of refusals) {
      const r = await manage!({ operation });
      expect(r.isError, missing).toBe(true);
      expect(JSON.stringify(r.structuredContent), missing).toContain(missing);
    }
    expect(calls).toEqual([]);
    await manage!({ operation: { action: "serve_add", port: 3000, path: "/app" } });
    expect(calls[0]).toEqual(expect.arrayContaining(["tailscale", "serve", "add", "--dry-run"]));
    await manage!({ operation: { action: "funnel_on", listen: 443, dry_run: false, confirm: true, confirm_public: true } });
    expect(calls[1]).toContain("--confirm-public");
    expect(calls[1]).not.toContain("--dry-run");
    await manage!({ operation: { action: "set", exit_node: "relay-01", dry_run: false, confirm: true, confirm_sensitive: true } });
    expect(calls[2]).toContain("--confirm-sensitive");
    await manage!({ operation: { action: "logout", dry_run: false, confirm: true, confirm_disconnect: true } });
    expect(calls[3]).toContain("--confirm-disconnect");
  });
});

describe("manuals", () => {
  // SPECSFY: SPEC-0049 AC-028 US-005 FR-010 FR-013 NFR-003
  test("AC-028 a documentação cobre commands, tools, rotas e telas", () => {
    const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
    for (const dir of ["remote/docs", "server/docs", "linux/docs", "omarchy/docs"]) {
      const cli = read(`${dir}/cli.md`);
      for (const command of ["tailscale funnel on", "tailscale funnel off", "tailscale prefs", "tailscale set", "tailscale down", "tailscale logout"]) expect(cli, `${dir} ${command}`).toContain(command);
      expect(read(`${dir}/mcp.md`), dir).toContain("tailscale_manage");
      expect(read(`${dir}/tui.md`), dir).toContain("Funnel");
    }
    for (const doc of ["docs/comandos.md", "docs/en/commands.md"]) expect(read(doc), doc).toContain("tailscale funnel on");
    expect(read("shared/docs/mcp.md")).toContain("tailscale_manage");
    expect(read("docs/user/12-servico-web-api-e-mcp.md")).toContain("GET /api/v1/tailscale/prefs");
    const glossary = read("docs/user/11-problemas-e-glossario.md");
    for (const term of ["Serve", "Funnel", "Exit node"]) expect(glossary, term).toContain(term);
  });
});
