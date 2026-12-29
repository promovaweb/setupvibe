/**
 * MCP tool of the console of Proxmox guests and nodes: the address and the
 * command by guest or by node, the same over stdio and HTTP, and no way to
 * open a session (spec 0098, AC-013 to AC-015).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const TOOL = "proxmox_console";
/** Tools of spec 0099, counted in proxmox-network-mcp.test.ts. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_network", "proxmox_network_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const BASE = "https://pve.casa:8006";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: string[];
let calls: string[][];
let clients: Client[];

/** Two nodes: VM 100 has a serial port, VM 110 has none and container 200 runs. */
async function pve(raw: string, init: { method: string }): Promise<Response> {
  const path = decodeURIComponent(new URL(raw).pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  const ok = (data: unknown) => Response.json({ data });
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve3", status: "offline" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" }, { vmid: 110, type: "qemu", node: "pve1", name: "bare", status: "running" }, { vmid: 200, type: "lxc", node: "pve1", name: "app01", status: "running" }]);
  if (path.endsWith("/status/current")) return ok({ status: "running" });
  if (path === "/nodes/pve1/qemu/100/config") return ok({ name: "web", serial0: "socket" });
  if (path === "/nodes/pve1/qemu/110/config") return ok({ name: "bare" });
  if (path === "/nodes/pve1/lxc/200/config") return ok({ hostname: "app01" });
  throw new Error(`no route ${init.method} ${path}`);
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const refuse = () => { throw new Error("a session was opened"); };
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch: pve, sleep: async () => {}, openSocket: refuse, runProgram: refuse })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory. Without an edition, each call names its own. */
async function connect(edition?: EditionId): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect("server"))).callTool({ name: TOOL, arguments: input })) as unknown as Reply;
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, text: string) => {
  expect(reply.isError, text).toBe(true);
  expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-console-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: BASE, tokenId: TOKEN_ID, secret: SECRET }, { db });
  requests = [];
  calls = [];
  clients = [];
});
afterEach(async () => {
  for (const client of clients) await client.close();
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("tool", () => {
  // SPECSFY: AC-013
  test("AC-013 the four editions have it, whatever the Docker access, and SetupVibe registers 83 tools", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toContain(TOOL);
        expect(listed.filter((n) => !AFTER.includes(n))).toHaveLength(34);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect((catalog.tools as Array<{ name: string }>).filter((t) => !AFTER.includes(t.name))).toHaveLength(83);
  });

  // SPECSFY: AC-013
  test("AC-013 with vmid it brings the console of the guest, the data of the command with --link", async () => {
    const data = succeeded(await call({ vmid: 100 }));
    expect(data).toEqual({
      connection: "casa", vmid: 100, name: "web", node: "pve1",
      console: { kind: "serial", mode: null, text: true, reason: null, url: `${BASE}/?console=kvm&novnc=1&vmid=100&vmname=web&node=pve1&resize=off`, command: "setupvibe proxmox guest console 100" },
    });
    expect(data).toEqual((await runCli(["server", "proxmox", "guest", "console", "100", "--link"])).envelope!.data);
    expect(succeeded(await call({ vmid: 110, connection: "casa" })).console).toMatchObject({ kind: "graphical", text: false, reason: "no-serial", command: null });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "guest", "console", "110", "--connection", "casa", "--link"]);
  });

  // SPECSFY: AC-013
  test("AC-013 with node it brings the shell of the node", async () => {
    expect(succeeded(await call({ node: "pve1" }))).toEqual({ connection: "casa", node: "pve1", console: { url: `${BASE}/?console=shell&xtermjs=1&node=pve1`, command: "setupvibe proxmox node console pve1", online: true } });
    expect(succeeded(await call({ node: "pve3", connection: "casa" })).console.online).toBe(false);
    expect(calls).toEqual([["server", "proxmox", "node", "console", "pve1", "--link"], ["server", "proxmox", "node", "console", "pve3", "--connection", "casa", "--link"]]);
  });

  // SPECSFY: AC-013
  test("AC-013 HTTP has the same schema and answer as stdio, and records no operation", async () => {
    const stdio = await connect("server");
    const inputs = [{ vmid: 100 }, { node: "pve1" }];
    // Before the service starts: it has a home, and a vault, of its own.
    const near: Reply[] = [];
    for (const input of inputs) near.push(await call(input, stdio));
    // The executor of the service prints what the command answered to the same argv.
    const envelopes = near.map(({ structuredContent }) => JSON.stringify({ ok: true, data: structuredContent!.data }));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      fx.exec.script = (argv) => ({ lines: [envelopes[argv.includes("guest") ? 0 : 1]!], exitCode: 0 });
      const http = await fx.client();
      const definition = async (client: Client) => (await client.listTools()).tools.find((t) => t.name === TOOL);
      expect(await definition(http)).toEqual((await definition(stdio))!);
      for (const [index, input] of inputs.entries()) {
        const far = await call(input, http);
        succeeded(near[index]!);
        expect([far.structuredContent, far.content, far.isError]).toEqual([near[index]!.structuredContent, near[index]!.content, false]);
      }
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      expect(fx.db.query("SELECT * FROM operations").all()).toEqual([]);
    } finally {
      await fx.stop();
    }
  });
});

describe("no session", () => {
  // SPECSFY: AC-014
  test("AC-014 it is a read whose strict schema has no field to open a session or send keys", async () => {
    const client = await connect("server");
    const tool = (await client.listTools()).tools.find((t) => t.name === TOOL)!;
    expect(tool.annotations?.readOnlyHint).toBe(true);
    expect(Object.keys(tool.inputSchema.properties!).sort()).toEqual(["connection", "edition", "node", "vmid"]);
    expect((tool.inputSchema as { additionalProperties?: unknown }).additionalProperties).toBe(false);
    for (const field of ["link", "open", "keys", "input", "ticket", "dry_run", "confirm"]) refusedBy(await call({ vmid: 100, [field]: "x" }, client), field);
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 every call goes with --link, asks for no session and answers without a ticket or a credential", async () => {
    for (const input of [{ vmid: 100 }, { vmid: 110 }, { vmid: 200 }, { node: "pve1" }]) {
      const reply = await call(input);
      succeeded(reply);
      expect(calls.at(-1)).toContain("--link");
      const text = JSON.stringify(reply);
      for (const hidden of [SECRET, TOKEN_ID, "root@pam", "PVEAPIToken", "ticket"]) expect(text, hidden).not.toContain(hidden);
    }
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.filter((r) => /termproxy|vncwebsocket/.test(r) || !r.startsWith("GET"))).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 the answer says that a person opens the session, in the CLI or in the TUI", async () => {
    for (const [input, command] of [[{ vmid: 200 }, "setupvibe proxmox guest console 200"], [{ node: "pve1" }, "setupvibe proxmox node console pve1"], [{ vmid: 110 }, null]] as const) {
      const reply = await call(input);
      const { note } = reply.structuredContent!;
      for (const word of ["person", "CLI", "TUI"]) expect(note).toContain(word);
      if (command) expect(note).toContain(command);
      else expect(note).not.toContain("null");
      expect(reply.content[0]!.text).toContain(note);
    }
  });
});

describe("editions, parity and refusals", () => {
  // SPECSFY: AC-015
  test("AC-015 macos, windows and wsl do not have it and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name), edition).not.toContain(TOOL);
    const open = await connect();
    for (const edition of WITHOUT) expect((await call({ edition, vmid: 100 }, open)).structuredContent, edition).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(calls).toEqual([]);
    succeeded(await call({ edition: "linux", vmid: 100 }, open));
  });

  // SPECSFY: AC-015
  test("AC-015 the table has both commands in the four editions, and the tool runs each one", async () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const kind of ["guest", "node"]) {
        expect(commandShape(edition, ["proxmox", kind, "console"])?.options, `${edition} ${kind}`).toContain("--link");
        expect(actions.filter((a) => a.command?.join(" ") === `proxmox ${kind} console`), `${edition} ${kind}`).toEqual([expect.objectContaining({ terminalOnly: true, changes: false })]);
      }
    }
    await call({ vmid: 100 });
    await call({ node: "pve1" });
    expect(calls.map((argv) => argv.slice(1, 4).join(" "))).toEqual(["proxmox guest console", "proxmox node console"]);
  });

  // SPECSFY: AC-015
  test("AC-015 vmid with node, neither of them and a bad name are refused before the command", async () => {
    refusedBy(await call({ vmid: 100, node: "pve1" }), "not both");
    refusedBy(await call({}), "Send vmid");
    refusedBy(await call({ connection: "casa" }), "Send vmid");
    refusedBy(await call({ node: "--link" }), "node");
    refusedBy(await call({ vmid: 1 }), "vmid");
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-015
  test("AC-015 a guest or a node that does not exist is the error of the command, without the note", async () => {
    const guest = await call({ vmid: 999 });
    refusedBy(guest, "No VM or container 999");
    const node = await call({ node: "pve9" });
    refusedBy(node, "pve9");
    for (const reply of [guest, node]) {
      expect(reply.structuredContent).toMatchObject({ ok: false, exitCode: ExitCode.NOT_FOUND });
      expect(reply.structuredContent).not.toHaveProperty("note");
    }
  });
});
