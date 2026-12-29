/**
 * MCP tools of the network of a Proxmox node: the reach by transport and
 * edition, the plan by default, the confirmation, the protection of the
 * management interface and the parity (spec 0099, AC-015 to AC-017).
 */
import "../../main.ts";
import { createHash } from "node:crypto";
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

const READ = "proxmox_network";
const ACTION = "proxmox_network_action";
const TOOLS = [READ, ACTION];
/** Tools of the later specs. */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_storage_config", "proxmox_storage_action", "proxmox_access", "proxmox_access_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const WRITES = ["create", "set", "remove", "apply", "revert"];
const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const REAL = { dry_run: false, confirm: true };
const NET = "/nodes/pve1/network";
const UPID = "UPID:pve1:0001:0002:0003:srvreload:networking:root@pam:";

const diff = (...lines: string[]) => ["--- /etc/network/interfaces\t2026-12-20", "+++ /etc/network/interfaces.new\t2026-12-26", ...lines, ""].join("\n");
const NEW_BRIDGE = diff("@@ -20,3 +20,8 @@", " \tbridge-stp off", " \tbridge-fd 0", " ", "+auto vmbr1", "+iface vmbr1 inet static", "+\taddress 10.0.1.1/24", "+\tbridge-ports none", "+");
const MANAGEMENT_CHANGE = diff("@@ -10,7 +10,7 @@", " auto vmbr0", " iface vmbr0 inet static", "-\taddress 192.168.1.10/24", "+\taddress 192.168.1.99/24", " \tgateway 192.168.1.1");

const digest = (difference: string) => createHash("sha256").update(difference).digest("hex");

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let requests: Array<{ line: string; params: Record<string, string> }>;
/** What waits on the node. */
let changes: string | undefined;
let calls: string[][];
let clients: Client[];

/** One simulated node: `vmbr0` is the management interface and `vmbr1` has a VM. */
async function pve(raw: string, init: { method: string; body?: string }): Promise<Response> {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  const params = Object.fromEntries(new URLSearchParams(init.body ?? url.search));
  requests.push({ line: `${init.method} ${path}`, params });
  const ok = (data: unknown) => Response.json({ data });
  if (init.method !== "GET") {
    const settles = path === NET && init.method !== "POST";
    changes = settles ? undefined : NEW_BRIDGE;
    return ok(settles && init.method === "PUT" ? UPID : null);
  }
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "192.168.1.10", local: 1 }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" }]);
  if (path === "/nodes/pve1/qemu/100/config") return ok({ net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr1" });
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  if (path === NET) {
    const network = [
      { iface: "eno1", type: "eth", active: 1, method: "manual" },
      ...["eno2", "eno3", "eno4", "eno5"].map((iface) => ({ iface, type: "eth", method: "manual" })),
      { iface: "vmbr0", type: "bridge", active: 1, autostart: 1, method: "static", cidr: "192.168.1.10/24", gateway: "192.168.1.1", bridge_ports: "eno1" },
      { iface: "vmbr1", type: "bridge", active: 1, autostart: 1, method: "static", method6: "static", cidr: "10.0.1.1/24", cidr6: "fd00::1/64", bridge_ports: "eno4", bridge_vlan_aware: 1, mtu: "9000", comments: "lab\n" },
    ];
    return Response.json({ data: params.type === "any_bridge" ? [] : network, ...(changes === undefined ? {} : { changes }) });
  }
  throw new Error(`no route ${init.method} ${path}`);
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch: pve, sleep: async () => {} })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory: the SDK checks each call against the schema, as over stdio. */
async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect())).callTool({ name, arguments: input })) as unknown as Reply;
const action = (input: Record<string, unknown>) => call(ACTION, input);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, text: string) => {
  expect(reply.isError, text).toBe(true);
  expect(reply.content[0]!.text).toContain(text);
};
const writes = () => requests.filter((r) => !r.line.startsWith("GET"));

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-network-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  requests = [];
  changes = undefined;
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

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registered 85 with them", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_") && !AFTER.includes(n));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(36);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [] as Array<{ name: string }>, resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools.filter((t) => !AFTER.includes(t.name))).toHaveLength(85);
  });

  // SPECSFY: AC-015
  test("AC-015 the read brings the interfaces, what is pending and the management interface", async () => {
    changes = NEW_BRIDGE;
    const data = succeeded(await call(READ, { node: "pve1" }));
    expect(data).toMatchObject({ connection: "casa", nodes: [{ node: "pve1", pending: NEW_BRIDGE, pendingKnown: true, management: ["eno1", "vmbr0"] }], offlineNodes: [] });
    expect(data.interfaces).toHaveLength(7);
    expect(data).toEqual((await runCli(["server", "proxmox", "network", "list", "--node", "pve1"])).envelope!.data);
    expect(succeeded(await call(READ, { connection: "casa", type: "bridge" })).interfaces.map((i: { name: string }) => i.name)).toEqual(["vmbr0", "vmbr1"]);
    expect(calls.at(-1)).toEqual(["server", "proxmox", "network", "list", "--connection", "casa", "--type", "bridge"]);
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 with iface it brings the detail and what uses it", async () => {
    const data = succeeded(await call(READ, { node: "pve1", iface: "vmbr1" }));
    expect(data.interface).toMatchObject({ name: "vmbr1", management: false, usedBy: { guests: [{ vmid: 100, nic: "net0" }], parent: null, vlans: [] } });
    expect(calls).toEqual([["server", "proxmox", "network", "show", "vmbr1", "--node", "pve1"]]);
    refusedBy(await call(READ, { iface: "vmbr1", type: "bridge" }), "type");
    refusedBy(await call(READ, { type: "wifi" }), "type");
    refusedBy(await call(READ, { iface: "--json" }), "iface");
    expect(calls).toHaveLength(1);
    refusedBy(await call(READ, { iface: "vmbr9" }), "Existing: eno1");
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, {}], [READ, { iface: "vmbr0" }], [ACTION, { action: "create", type: "bond", name: "bond0", members: ["eno2", "eno3"], ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations]).sort();
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2])).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command, options FROM operations").all() as Array<Record<string, string>>;
      expect(runs).toHaveLength(1);
      expect([runs[0]!.actor, runs[0]!.status, JSON.parse(runs[0]!.command!)]).toEqual(["mcp", "succeeded", ["proxmox", "network", "create"]]);
      expect(JSON.parse(runs[0]!.options!)["--members"]).toBe("eno2,eno3");
    } finally {
      await fx.stop();
    }
  });
});

describe("plan by default and confirmation", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run every action answers the plan and nothing is saved", async () => {
    changes = NEW_BRIDGE;
    expect(succeeded(await action({ action: "create", type: "bridge", name: "vmbr2", ports: ["eno2"] }))).toMatchObject({ dryRun: true, plan: { name: "vmbr2", params: { bridge_ports: "eno2" } } });
    expect(succeeded(await action({ action: "set", iface: "vmbr1", comment: "x" }))).toMatchObject({ dryRun: true, plan: { changes: [{ field: "comment", current: "lab", next: "x" }] } });
    expect(succeeded(await action({ action: "remove", iface: "vmbr1" }))).toMatchObject({ dryRun: true, plan: { warning: expect.stringContaining("100 (web)") } });
    expect(succeeded(await action({ action: "apply" }))).toMatchObject({ dryRun: true, plan: { pending: NEW_BRIDGE, touchesManagement: false } });
    // `confirm` alone does not run anything.
    expect(succeeded(await action({ action: "revert", confirm: true }))).toMatchObject({ dryRun: true, plan: { pending: NEW_BRIDGE } });
    expect(calls.map((argv) => argv.at(-1))).toEqual(Array(5).fill("--dry-run"));
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm the change is saved and pending, and only apply puts it in use", async () => {
    const created = succeeded(await action({ action: "create", node: "pve1", type: "bridge", name: "vmbr2", ports: ["eno2", "eno3"], vlan_aware: true, address: "10.0.2.1/24", address6: "fd00:2::1/64", mtu: 1500, autostart: false, comment: "-lab", ...REAL }));
    expect(created).toMatchObject({ changed: true, pending: true, applyCommand: expect.stringContaining("proxmox network apply --node pve1") });
    expect(writes()).toEqual([{ line: `POST ${NET}`, params: { iface: "vmbr2", type: "bridge", bridge_ports: "eno2 eno3", bridge_vlan_aware: "1", cidr: "10.0.2.1/24", cidr6: "fd00:2::1/64", mtu: "1500", autostart: "0", comments: "-lab" } }]);
    expect(succeeded(await action({ action: "apply", expect: digest(NEW_BRIDGE), ...REAL }))).toMatchObject({ changed: true, upid: UPID, network: { pending: null } });
    changes = NEW_BRIDGE;
    expect(succeeded(await action({ action: "revert", node: "pve1", expect: digest(NEW_BRIDGE), ...REAL }))).toMatchObject({ changed: true });
    expect(succeeded(await action({ action: "remove", iface: "vmbr1", ...REAL }))).toMatchObject({ pending: true });
    expect(writes().slice(1).map((w) => w.line)).toEqual([`PUT ${NET}`, `DELETE ${NET}`, `DELETE ${NET}/vmbr1`]);
  });

  // SPECSFY: AC-016
  test("AC-016 every field reaches its option, and an empty text takes the field out", async () => {
    succeeded(await action({ action: "create", type: "bond", name: "bond0", members: ["eno2", "eno3"], bond_mode: "active-backup", bond_primary: "eno2", autostart: true }));
    succeeded(await action({ action: "create", type: "vlan", name: "lab30", vlan_device: "vmbr1", vlan_id: 30, address: "10.0.3.1/24" }));
    succeeded(await action({ action: "create", type: "bridge", name: "vmbr3", vlan_aware: false }));
    succeeded(await action({ action: "set", connection: "casa", node: "pve1", iface: "vmbr1", ports: [], vlan_aware: false, address: "", gateway: "", address6: "", gateway6: "", mtu: "", autostart: false, comment: "", ...REAL }));
    expect(calls.map((argv) => argv.slice(3))).toEqual([
      ["create", "--type", "bond", "--name", "bond0", "--bond-mode", "active-backup", "--members=eno2,eno3", "--bond-primary=eno2", "--dry-run"],
      ["create", "--type", "vlan", "--name", "lab30", "--vlan-device", "vmbr1", "--vlan-id", "30", "--address=10.0.3.1/24", "--dry-run"],
      ["create", "--type", "bridge", "--name", "vmbr3", "--dry-run"],
      ["set", "vmbr1", "--connection", "casa", "--node", "pve1", "--ports=", "--address=", "--gateway=", "--address6=", "--gateway6=", "--mtu=", "--comment=", "--no-vlan-aware", "--no-autostart", "--yes"],
    ]);
    const [write] = writes();
    expect([write!.line, write!.params.autostart, write!.params.delete!.split(",").sort()]).toEqual([`PUT ${NET}/vmbr1`, "0", ["bridge_ports", "bridge_vlan_aware", "cidr", "cidr6", "comments", "mtu"]]);
  });

  // SPECSFY: AC-016
  test("AC-016 a real run without confirm is refused in every action", async () => {
    for (const input of [{ action: "create", type: "bridge", name: "vmbr2" }, { action: "set", iface: "vmbr1", comment: "x" }, { action: "remove", iface: "vmbr1" }, { action: "apply" }, { action: "revert" }]) refusedBy(await action({ ...input, dry_run: false }), "confirm: true");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 what touches the management interface needs allow_management, and its removal is always refused", async () => {
    changes = MANAGEMENT_CHANGE;
    for (const input of [{ action: "set", iface: "vmbr0", comment: "x" }, { action: "set", iface: "eno1", mtu: 1500 }, { action: "set", iface: "vmbr0", comment: "x", allow_management: false }, { action: "apply", expect: digest(MANAGEMENT_CHANGE) }]) {
      expect(succeeded(await action(input)).plan).toMatchObject({ touchesManagement: true, warning: expect.stringContaining("--allow-management") });
      refusedBy(await action({ ...input, ...REAL }), "--allow-management");
    }
    for (const input of [{}, REAL]) refusedBy(await action({ action: "remove", iface: "vmbr0", ...input }), "node pve1 is reached through it");
    refusedBy(await action({ action: "remove", iface: "vmbr0", allow_management: true, ...REAL }), "remove does not take allow_management");
    expect(writes()).toEqual([]);
    succeeded(await action({ action: "apply", allow_management: true, expect: digest(MANAGEMENT_CHANGE), ...REAL }));
    expect(calls.at(-1)!.slice(3)).toEqual(["apply", "--expect", digest(MANAGEMENT_CHANGE), "--allow-management", "--yes"]);
    expect(writes().map((w) => w.line)).toEqual([`PUT ${NET}`]);
  });
});

describe("lock of the difference", () => {
  // SPECSFY: AC-016
  test("AC-016 a real apply or revert needs the digest of the plan, which the plan brings", async () => {
    for (const name of ["apply", "revert"]) {
      changes = NEW_BRIDGE;
      calls = [];
      const refused = await action({ action: name, ...REAL });
      refusedBy(refused, `${name} needs expect`);
      refusedBy(refused, "pendingDigest");
      expect(calls).toEqual([]);
      const { pendingDigest } = succeeded(await action({ action: name })).plan;
      expect(pendingDigest).toBe(digest(NEW_BRIDGE));
      expect(succeeded(await action({ action: name, expect: pendingDigest, ...REAL })).changed, name).toBe(true);
      expect(calls.at(-1)!.slice(3)).toEqual([name, "--expect", pendingDigest, "--yes"]);
    }
    expect(writes().map((w) => w.line)).toEqual([`PUT ${NET}`, `DELETE ${NET}`]);
  });

  // SPECSFY: AC-016
  test("AC-016 a difference that changed since the plan is refused, and nothing is sent", async () => {
    for (const now of [MANAGEMENT_CHANGE, undefined]) {
      changes = now;
      for (const input of [{ action: "apply", allow_management: true }, { action: "revert" }]) refusedBy(await action({ ...input, expect: digest(NEW_BRIDGE), ...REAL }), "changed since the plan");
    }
    expect(writes()).toEqual([]);
  });
});

describe("editions, parity and refusals", () => {
  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const [name, input] of [[READ, {}], [ACTION, { action: "revert" }]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the seven commands in the four editions, and each one has its tool", async () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const base = "GET /api/v1/proxmox/:connection/network";
      expect(actions.find((a) => a.label === "proxmox network list"), edition).toMatchObject({ route: base, changes: false });
      expect(actions.find((a) => a.label === "proxmox network show"), edition).toMatchObject({ route: `${base}/:iface`, changes: false });
      for (const write of WRITES) {
        expect(commandShape(edition, ["proxmox", "network", write]), `${edition} ${write}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox network ${write}`), `${edition} ${write}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
    }
    await call(READ, {});
    await call(READ, { iface: "vmbr0" });
    await action({ action: "create", type: "bridge", name: "vmbr2" });
    for (const name of ["set", "remove"]) await action({ action: name, iface: "vmbr1", ...(name === "set" ? { comment: "x" } : {}) });
    for (const name of ["apply", "revert"]) await action({ action: name });
    expect(calls.map((argv) => argv[3])).toEqual(["list", "show", ...WRITES]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for", async () => {
    refusedBy(await action({ action: "create", name: "vmbr2" }), "create needs type");
    refusedBy(await action({ action: "create", type: "bridge" }), "create needs name");
    for (const name of ["set", "remove"]) refusedBy(await action({ action: name }), `${name} needs iface`);
    refusedBy(await action({ action: "set", iface: "vmbr1" }), "Nothing to change");
    refusedBy(await action({ action: "set", iface: "vmbr1", allow_management: true }), "Nothing to change");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 a field of another action is refused, not ignored, also when false or empty", async () => {
    const values = { ports: ["eno2"], members: ["eno2", "eno3"], vlan_aware: false, bond_mode: "802.3ad", bond_primary: "", vlan_device: "vmbr1", vlan_id: 30, address: "", gateway: "", address6: "", gateway6: "", mtu: "", autostart: false, comment: "" };
    for (const [name, base, foreign] of [
      ["create", { type: "bridge", name: "vmbr2" }, { iface: "vmbr1", allow_management: false, expect: digest("") }],
      ["set", { iface: "vmbr1", comment: "x" }, { type: "bridge", name: "vmbr2", expect: digest("") }],
      ["remove", { iface: "vmbr1" }, { expect: digest(""), type: "bridge", name: "vmbr2", allow_management: false, ...values }],
      ["apply", {}, { iface: "vmbr1", type: "bridge", name: "vmbr2", ...values }],
      ["revert", {}, { iface: "vmbr1", type: "bridge", name: "vmbr2", allow_management: false, ...values }],
    ] as const) {
      const client = await connect();
      for (const [field, value] of Object.entries(foreign)) refusedBy(await call(ACTION, { action: name, ...base, [field]: value }, client), `${name} does not take ${field}`);
    }
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 the schema is closed: an unknown field, an interface that is not a name and a value out of range are refused", async () => {
    const client = await connect();
    const listed = (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name));
    expect(Object.keys(listed.find((t) => t.name === READ)!.inputSchema.properties!).sort()).toEqual(["connection", "edition", "iface", "node", "type"]);
    expect(Object.keys(listed.find((t) => t.name === ACTION)!.inputSchema.properties!).sort()).toEqual([
      "action", "address", "address6", "allow_management", "autostart", "bond_mode", "bond_primary", "comment", "confirm", "connection", "dry_run", "edition", "expect", "gateway", "gateway6", "iface", "members", "mtu", "name", "node", "ports", "type", "vlan_aware", "vlan_device", "vlan_id",
    ]);
    for (const [field, value] of Object.entries({ force: true, timeout: 5, iface: "--yes", ports: ["eno2,eno3"], members: [], mtu: 100, vlan_id: 4095, bond_mode: "balance-slb", comment: "a\nb" })) refusedBy(await call(ACTION, { action: "set", iface: "vmbr1", [field]: value }, client), field);
    refusedBy(await call(ACTION, { action: "create", type: "eth", name: "eno9" }, client), "type");
    refusedBy(await call(ACTION, { action: "apply", expect: "abc" }, client), "expect");
    refusedBy(await call(READ, { vlan: 5 }, client), "vlan");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    refusedBy(await action({ action: "create", type: "bridge", name: "vmbr0", ...REAL }), "already exists");
    refusedBy(await action({ action: "create", type: "bridge", name: "vmbr2", members: ["eno2", "eno3"], ...REAL }), "--members is only for a bond");
    refusedBy(await action({ action: "set", iface: "vmbr9", comment: "x", ...REAL }), "Existing: eno1");
    refusedBy(await action({ action: "apply", node: "pve9", expect: digest(NEW_BRIDGE), ...REAL }), "Existing: pve1");
    expect(writes()).toEqual([]);
  });
});
