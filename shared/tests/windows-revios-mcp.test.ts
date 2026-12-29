/**
 * ReviOS in the MCP (spec 0116, AC-010, AC-011 and AC-013): the read-only
 * tool `windows_revios_status` exists only for Windows and returns the same
 * row as `windows check revios`; the install tool refuses ReviOS before any
 * command runs; no tool downloads or opens it; and nothing of ReviOS reaches
 * the editions with a web service or the operations of their API.
 */
import "../../main.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { edition, type EditionId } from "../core/app/edition.ts";
import type { Context } from "../core/cli/registry.ts";
import { commandShape } from "../core/cli/lookup.ts";
import type { CmdResult } from "../exec/runner.ts";
import type { Inventory } from "../inventory.ts";
import { registerSetupVibeTools, REVIOS_MCP_REFUSAL, type CliRun } from "../mcp/tools.ts";
import { PARITY_EDITIONS, parityRows, webCommandAllowed, webOperations } from "../parity.ts";
import type { Host } from "../../platforms/native/host.ts";
import { windowsNativeCatalog } from "../../platforms/native/index.ts";
import { windowsCheck } from "../../platforms/native/windows-commands.ts";
import { REVIOS_REGISTRY, REVIOS_URLS, type ReviosDeps } from "../windows/revios.ts";

const savedHome = process.env.SETUPVIBE_HOME;
const dataHome = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "sv-revios-mcp-"));
process.env.SETUPVIBE_HOME = dataHome;
afterAll(() => {
  if (savedHome === undefined) delete process.env.SETUPVIBE_HOME;
  else process.env.SETUPVIBE_HOME = savedHome;
  rmSync(dataHome, { recursive: true, force: true });
});

const clients: Client[] = [];
afterEach(async () => { for (const client of clients.splice(0)) await client.close(); });

const OTHERS = ["linux", "server", "omarchy", "remote", "macos", "wsl"] as const;

function host(): Host {
  const source = edition("windows").inventory as Inventory;
  const inventory = source.items.some((i) => i.id === "openssh-client") ? source : windowsNativeCatalog(source);
  return {
    edition: "windows", env: {}, home: dataHome, inventory, arch: "x64", interactive: false, elevation: false, refresh() {}, which: () => null,
    detected: { id: "windows", system: "windows", name: "Windows 11", arch: "x64", version: "26100", wsl: false, headless: false, publicIp: false, variant: "desktop" } as never,
    runner: { dryRun: false, exec: async (): Promise<CmdResult> => ({ code: 1, stdout: "", stderr: "" }) },
  };
}

/** A Windows CLI in this process: `check` runs the real windowsCheck with an injected Registry; every other call is recorded. */
function windowsCli(registry: Record<string, string>) {
  const calls: string[][] = [];
  const deps: ReviosDeps = { fetch: async () => { throw new Error("no network in MCP tests"); }, folder: join(dataHome, "downloads", "revios"),
    readRegistry: async (key, value) => (key === REVIOS_REGISTRY.key ? registry[value] : undefined), launch: async () => { throw new Error("no launch in MCP tests"); } };
  const run = async (argv: string[]): Promise<CliRun> => {
    calls.push(argv);
    const [id, command, ...args] = argv;
    if (id === "windows" && command === "check") {
      const ctx: Context = { args, options: {}, json: true, interactive: false, path: [], stdout() {}, stderr() {} };
      const result = await windowsCheck(host(), ctx, deps);
      return { exitCode: result.code ?? 0, envelope: { ok: true, data: result.data } };
    }
    return { exitCode: 0, envelope: { ok: true, data: { argv } } };
  };
  return { run, calls, deps };
}

async function client(defaultEdition: EditionId | undefined, run: (argv: string[]) => Promise<CliRun>) {
  const server = new McpServer({ name: "test", version: "1.0.0" });
  const catalog = { tools: [] as { name: string }[], resources: [] };
  registerSetupVibeTools({ server, catalog, defaultEdition } as never, run);
  const c = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), c.connect(b)]);
  clients.push(c);
  return { client: c, catalog };
}

const data = (answer: unknown) => (answer as { structuredContent: Record<string, any> }).structuredContent;

describe("AC-010: windows_revios_status reads the state", () => {
  // SPECSFY: SPEC-0116 AC-010 US-003 FR-006 NFR-003 NFR-004
  test("on Windows it returns applied with the documented signals and the official addresses", async () => {
    const cli = windowsCli({ EditionSubVersion: "ReviOS", EditionSubManufacturer: "MeetRevision" });
    const { client: c } = await client("windows", cli.run);
    const answer = data(await c.callTool({ name: "windows_revios_status", arguments: {} }));
    expect(answer.ok).toBe(true);
    expect(answer.data).toMatchObject({ id: "revios", status: "applied", officialUrls: REVIOS_URLS });
    expect(answer.data.signals).toHaveLength(2);
    expect(cli.calls).toEqual([["windows", "check", "revios"]]);
  });

  // SPECSFY: SPEC-0116 AC-010 US-003 FR-006 NFR-003
  test("the tool gives the same row as windows check revios, unknown without a signal", async () => {
    const cli = windowsCli({});
    const { client: c } = await client("windows", cli.run);
    const answer = data(await c.callTool({ name: "windows_revios_status", arguments: {} }));
    const check = await cli.run(["windows", "check", "revios"]);
    const row = (check.envelope!.data as { results: unknown[] }).results.find((r) => (r as { id: string }).id === "revios");
    expect(answer.data).toEqual(row);
    expect(answer.data.status).toBe("unknown");
    expect(answer.data.status).not.toBe("installed");
  });

  // SPECSFY: SPEC-0116 AC-010 US-003 FR-006 NFR-004
  test.each(OTHERS)("the tool does not exist when MCP starts on the %s edition", async (id) => {
    const { client: c, catalog } = await client(id, windowsCli({}).run);
    const names = (await c.listTools()).tools.map((t) => t.name);
    expect(names).not.toContain("windows_revios_status");
    expect(catalog.tools.map((t) => t.name)).not.toContain("windows_revios_status");
  });

  // SPECSFY: SPEC-0116 AC-010 US-003 FR-006 NFR-003 NFR-004
  test("without a start edition the tool refuses any edition but windows, before any command", async () => {
    const cli = windowsCli({});
    const { client: c } = await client(undefined, cli.run);
    const tool = (await c.listTools()).tools.find((t) => t.name === "windows_revios_status")!;
    expect(tool.annotations?.readOnlyHint).toBe(true);
    const answer = data(await c.callTool({ name: "windows_revios_status", arguments: { edition: "linux" } }));
    expect(answer).toMatchObject({ ok: false, exitCode: 2 });
    expect(answer.error).toMatch(/only in the windows edition/);
    expect(cli.calls).toEqual([]);
  });
});

describe("AC-011: the MCP never downloads nor opens ReviOS", () => {
  // SPECSFY: SPEC-0116 AC-011 US-003 FR-004 FR-006 NFR-001 NFR-003
  test("install with revios is refused before any command, even as a dry run", async () => {
    const cli = windowsCli({});
    const { client: c } = await client("windows", cli.run);
    for (const args of [{ items: ["revios"] }, { items: ["git", "revios"], dry_run: false, confirm: true }]) {
      const answer = data(await c.callTool({ name: "install", arguments: args }));
      expect(answer).toMatchObject({ ok: false, exitCode: 2, officialUrls: REVIOS_URLS });
      expect(answer.error).toBe(REVIOS_MCP_REFUSAL);
    }
    expect(cli.calls).toEqual([]);
  });

  // SPECSFY: SPEC-0116 AC-011 US-003 FR-006 NFR-003
  test("no Windows tool takes the ReviOS confirmation or the Playbook file, and none is named to download or open it", async () => {
    const { client: c } = await client("windows", windowsCli({}).run);
    const tools = (await c.listTools()).tools;
    const text = JSON.stringify(tools.map((t) => ({ name: t.name, input: t.inputSchema })));
    expect(text).not.toMatch(/confirm_revios|confirm-revios|playbook_file|playbook-file/);
    expect(tools.map((t) => t.name).filter((n) => /revios|ame|playbook/i.test(n))).toEqual(["windows_revios_status"]);
  });

  // SPECSFY: SPEC-0116 AC-011 US-003 FR-004 FR-006 NFR-001
  test("the refusal explains where ReviOS is opened instead", () => {
    expect(REVIOS_MCP_REFUSAL).toMatch(/CLI or the TUI/);
    expect(REVIOS_MCP_REFUSAL).toMatch(/REVIOS/);
    expect(REVIOS_MCP_REFUSAL).toMatch(/windows_revios_status/);
  });
});

describe("AC-013: ReviOS stays out of the editions with a web service", () => {
  // SPECSFY: SPEC-0116 AC-013 US-003 FR-006 NFR-004
  test.each(PARITY_EDITIONS)("the parity and web operations of %s never name revios", (id) => {
    expect(JSON.stringify(parityRows(id))).not.toMatch(/revios/i);
    expect(JSON.stringify(webOperations(id))).not.toMatch(/revios/i);
    // Whatever the web sends, the edition has no revios item and its install has no --confirm-revios.
    expect(webCommandAllowed(id, ["windows_revios_status"])).toBe(false);
    expect((edition(id).inventory as Inventory).items.some((i) => i.id === "revios")).toBe(false);
    expect(commandShape(id, ["install"])?.options ?? []).not.toContain("--confirm-revios");
    expect(commandShape("windows", ["install"])?.options).toContain("--confirm-revios");
  });

  // SPECSFY: SPEC-0116 AC-013 US-003 FR-005 NFR-004
  test("the parity editions are the four with a service and windows is not one of them", () => {
    expect([...PARITY_EDITIONS].sort()).toEqual(["linux", "omarchy", "remote", "server"]);
    expect(PARITY_EDITIONS).not.toContain("windows");
  });
});
