/**
 * Physical disks of Proxmox and the pools over them in the MCP: the read, the
 * GPT and the new pool, by default only planned, what erases data and is left
 * to a person, the editions and the parity (spec 0105, AC-015 to AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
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

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const READ = "proxmox_disks";
const ACTION = "proxmox_disks_action";
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
const READ_COMMANDS = { list: "disks", show: "disks/detail", "pool list": "disk-pools", "pool show": "disk-pools/detail" };
const OPERATIONS = ["init", "wipe", "pool create", "pool remove"];
const TB = 1_000_000_000_000;
const INIT = { resource: "disk", action: "init", disk: "/dev/sdb", node: "pve1" };
const CREATE = { resource: "pool", action: "create", name: "novo", kind: "lvm", device: ["/dev/sdb"], node: "pve1" };

type Row = Record<string, any>;
const disk = (letter: string, more: Row = {}): Row => ({ devpath: `/dev/sd${letter}`, serial: `SN-${letter.toUpperCase()}`, model: "WD Red", wwn: `0x5000${letter}`, size: TB, type: "hdd", gpt: 0, health: "PASSED", wearout: "N/A", osdid: -1, ...more });
const part = (letter: string, n: number, used: string): Row => ({ devpath: `/dev/sd${letter}${n}`, parent: `/dev/sd${letter}`, type: "partition", size: 1000, gpt: 1, osdid: -1, used });

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let disks: Row[];
let reads: number;
/** Called before each read of the disks, with how many there were. */
let onList: ((reads: number) => void) | undefined;
let thin: Row[];
let requests: Array<{ line: string; form: Record<string, string> }>;
let calls: string[][];
let clients: Client[];
const sent = () => requests.filter((r) => !r.line.startsWith("GET")).map((r) => [r.line, r.form]);

/** Simulated node, as in proxmox-disks-api.test.ts: sda is of the system, sdb and sdc are free, sdg has leftovers and sdi is the pool `tank`. */
function handle(method: string, path: string, form: Record<string, string>): Response {
  requests.push({ line: `${method} ${path}`, form });
  const ok = (data: unknown) => Response.json({ data });
  if (method !== "GET") return ok("UPID:pve1:0001:0002:0003:disks:sdb:root@pam:");
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
  if (path === "/storage") return ok([{ storage: "tank", type: "zfspool", pool: "tank", content: "images", nodes: "pve1" }]);
  if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" }]);
  if (path === "/access/permissions") return ok({ [form.path!]: { "/vms": { "VM.Audit": 1 }, "/storage": { "Datastore.Audit": 1 } }[form.path!] ?? {} });
  if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
  const rest = path.replace("/nodes/pve1/", "");
  if (rest === "qemu/100/config") return ok({ scsi0: "tank:vm-100-disk-0,size=8G" });
  if (rest === "storage") return ok([{ storage: "tank", active: 1, enabled: 1, total: 10, used: 1, avail: 9 }]);
  if (rest === "disks/list") {
    onList?.(++reads);
    return ok(disks);
  }
  if (rest === "disks/smart") return ok({ health: "PASSED", type: "text", text: "SMART overall-health: PASSED" });
  if (rest === "disks/lvm") return ok({ children: [{ name: "pve", size: 900, free: 100, lvcount: 3, children: [{ name: "/dev/sda3" }] }] });
  if (rest === "disks/lvmthin") return ok(thin);
  if (rest === "disks/zfs") return ok([{ name: "tank", size: 2000, free: 1500, health: "ONLINE" }]);
  if (rest === "disks/zfs/tank") return ok({ name: "tank", state: "ONLINE", children: [{ name: "tank", state: "ONLINE", children: [{ name: "/dev/sdi1", state: "ONLINE" }] }] });
  if (rest === "disks/directory") return ok([]);
  return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
}

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (url: string, init: { method: string; body?: string }) => handle(init.method, decodeURIComponent(new URL(url).pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search)));
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, sleep: async () => {} })] } as Command;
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
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, { connection: "casa", ...input }, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-disks-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  disks = [
    disk("a", { used: "partitions", gpt: 1 }), part("a", 1, "BIOS boot"), part("a", 2, "EFI"), part("a", 3, "LVM"), disk("b"), disk("c"),
    disk("g", { used: "partitions", gpt: 1 }), part("g", 1, "ntfs"), disk("i", { used: "partitions", gpt: 1 }), part("i", 1, "ZFS"),
  ];
  thin = [{ lv: "data", vg: "pve", lv_size: 700, used: 200 }];
  reads = 0;
  onList = undefined;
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

/** Each read with the words of its command after `proxmox disk`. */
const READS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "disks" }, ["list"]], [{ resource: "disks", node: "pve1", unused: true }, ["list", "--node", "pve1", "--unused"]], [{ resource: "disk", disk: "/dev/sdb", node: "pve1" }, ["show", "/dev/sdb", "--node", "pve1"]],
  [{ resource: "pools" }, ["pool", "list"]], [{ resource: "pools", kind: "zfs", node: "pve1" }, ["pool", "list", "--kind", "zfs", "--node", "pve1"]], [{ resource: "pool", name: "tank" }, ["pool", "show", "tank"]], [{ resource: "pool", name: "data", kind: "lvmthin", node: "pve1" }, ["pool", "show", "data", "--kind", "lvmthin", "--node", "pve1"]], [{ resource: "pool", name: "data", volume_group: "pve" }, ["pool", "show", "data", "--volume-group", "pve"]],
];

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 100", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(51);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools).toHaveLength(100);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command", async () => {
    const client = await connect();
    for (const [input, argv] of READS) {
      const data = succeeded(await call(READ, { connection: "casa", ...input }, client));
      expect(calls.at(-1)!.slice(0, 4), JSON.stringify(input)).toEqual(["server", "proxmox", "disk", argv[0]!]);
      expect(data).toEqual((await runCli(["server", "proxmox", "disk", ...argv, "--connection", "casa"])).envelope!.data);
    }
    expect(succeeded(await call(READ, { resource: "disks", unused: true }, client)).disks.map((d: Row) => [d.path, d.serial])).toEqual([["/dev/sdb", "SN-B"], ["/dev/sdc", "SN-C"]]);
    expect(succeeded(await call(READ, { resource: "disk", disk: "/dev/sda" }, client)).disk).toMatchObject({ system: true, smart: { available: true, text: "SMART overall-health: PASSED" } });
    expect(succeeded(await call(READ, { resource: "pool", name: "tank" }, client)).pool).toMatchObject({ kind: "zfs", zfs: { state: "ONLINE" }, disks: [{ path: "/dev/sdi" }] });
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 a filter that the resource does not have, one it needs and a field out of the schema are refused", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { node: "pve1", unused: false, disk: "/dev/sdb", kind: "zfs", name: "tank", volume_group: "pve" };
    for (const [resource, own, needed] of [["disks", ["node", "unused"], undefined], ["disk", ["node", "disk"], "disk"], ["pools", ["node", "kind"], undefined], ["pool", ["node", "kind", "name", "volume_group"], "name"]] as Array<[string, string[], string | undefined]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await call(READ, { resource, [field]: values[field] }, client), `${resource} does not take ${field}`);
      if (needed) refusedBy(await call(READ, { resource }, client), `${resource} needs ${needed}`);
    }
    for (const [input, text] of [
      [{}, "resource"], [{ resource: "smart" }, "resource"], [{ resource: "pools", kind: "btrfs" }, "kind"], [{ resource: "disk", disk: "sdb" }, "disk"], [{ resource: "disk", disk: "/dev/sdb --json" }, "disk"], [{ resource: "pool", name: "--json" }, "name"], [{ resource: "disks", node: "--json" }, "node"], [{ resource: "disks", serial: "SN-B" }, "serial"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await call(READ, input, client), text);
    expect(calls).toEqual([]);
    // Two groups with a pool of the same name: volume_group tells them apart.
    thin.push({ ...thin[0]!, vg: "dados" });
    refusedBy(await call(READ, { resource: "pool", name: "data" }, client), "dados, pve");
    for (const group of ["dados", "pve"]) expect(succeeded(await call(READ, { resource: "pool", name: "data", volume_group: group }, client)).pool.volumeGroup).toBe(group);
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { connection: "casa", resource: "disks" }], [READ, { connection: "casa", resource: "pool", name: "tank" }], [ACTION, { connection: "casa", ...CREATE }], [ACTION, { connection: "casa", ...INIT, ...REAL }]] as const;
    for (const [name, input] of inputs) succeeded(await call(name, input, stdio));
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT * FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "disk", "init"]]]);
    } finally {
      await fx.stop();
    }
  });
});

describe("actions with a plan", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run the answer is the plan, which identifies the disks, and nothing is sent", async () => {
    const client = await connect();
    expect(succeeded(await action(CREATE, client))).toMatchObject({ dryRun: true, plan: { name: "novo", kind: "lvm", node: "pve1", addStorage: true, disks: [{ path: "/dev/sdb", model: "WD Red", serial: "SN-B", sizeBytes: TB }] } });
    expect(succeeded(await action(INIT, client))).toMatchObject({ dryRun: true, plan: { disk: { path: "/dev/sdb", model: "WD Red", serial: "SN-B", sizeBytes: TB } } });
    // `confirm` alone does not run anything.
    for (const input of [CREATE, INIT]) expect(succeeded(await action({ ...input, confirm: true }, client))).toMatchObject({ dryRun: true });
    expect(new Set(calls.map((argv) => argv.at(-1)))).toEqual(new Set(["--dry-run"]));
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line] of [
      [CREATE, ["POST /nodes/pve1/disks/lvm", { name: "novo", device: "/dev/sdb", add_storage: "1" }]],
      [{ ...CREATE, kind: "zfs", device: ["/dev/sdb", "/dev/sdc"], raid: "mirror", ashift: 13, compression: "zstd", no_storage: true, timeout: 60 }, ["POST /nodes/pve1/disks/zfs", { name: "novo", devices: "/dev/sdb,/dev/sdc", raidlevel: "mirror", ashift: "13", compression: "zstd", add_storage: "0" }]],
      [{ ...CREATE, kind: "directory", filesystem: "xfs", no_storage: false }, ["POST /nodes/pve1/disks/directory", { name: "novo", device: "/dev/sdb", filesystem: "xfs", add_storage: "1" }]],
      [{ ...INIT, timeout: 60 }, ["POST /nodes/pve1/disks/initgpt", { disk: "/dev/sdb" }]],
    ] as Array<[Record<string, unknown>, unknown]>) {
      requests = [];
      expect(succeeded(await action({ ...input, ...REAL }, client))).toMatchObject({ changed: true, exitStatus: "OK" });
      expect(sent(), JSON.stringify(input)).toEqual([line as never]);
    }
    expect(calls.filter((argv) => argv.includes("--timeout"))).toHaveLength(2);
  });

  // SPECSFY: AC-016
  test("AC-016 a disk in use, one with leftovers and the one of the system are refused with the reason, in the plan and in the run", async () => {
    const client = await connect();
    for (const extra of [{}, REAL]) {
      for (const [path, ...texts] of [["/dev/sdi", "in use", "ZFS pool tank", "SN-I"], ["/dev/sdg", "in use", "ntfs"], ["/dev/sda", "disk of the system", "SN-A"]] as Array<[string, ...string[]]>) {
        refusedBy(await action({ ...INIT, disk: path, ...extra }, client), path, ...texts);
        refusedBy(await action({ ...CREATE, device: [path], ...extra }, client), path, ...texts);
      }
    }
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a disk that is another one between the plan and the write is refused, and nothing is sent", async () => {
    const client = await connect();
    for (const input of [INIT, CREATE]) {
      for (const [field, value] of [["serial", "SN-NOVO"], ["size", 2 * TB]] as const) {
        const own = disks.find((d) => d.devpath === "/dev/sdb")!;
        const before = own[field];
        reads = 0;
        // The first read is of the plan of the command, and the second one of the write.
        onList = (n) => {
          if (n === 2) own[field] = value;
        };
        refusedBy(await action({ ...input, ...REAL }, client), "changed after the plan", "/dev/sdb");
        expect(reads).toBe(2);
        own[field] = before;
      }
    }
    expect(sent()).toEqual([]);
  });

  const MIRROR = { ...CREATE, kind: "zfs", device: ["/dev/sdb", "/dev/sdc"], raid: "mirror" };

  // SPECSFY: AC-016
  test("AC-016 expectSerial of the plan goes back as expect_serial, a text or a list, and the run goes on when it matches", async () => {
    const client = await connect();
    for (const [input, serial] of [[INIT, "SN-B"], [CREATE, ["SN-B"]], [MIRROR, ["SN-B", "SN-C"]]] as const) {
      requests = [];
      const { expectSerial } = succeeded(await action(input, client)).plan;
      expect(expectSerial).toEqual(serial as never);
      expect(succeeded(await action({ ...input, ...REAL, expect_serial: expectSerial }, client))).toMatchObject({ changed: true });
      expect(sent()).toHaveLength(1);
    }
    expect(succeeded(await action({ ...CREATE, ...REAL, expect_serial: "SN-B" }, client))).toMatchObject({ changed: true });
  });

  // SPECSFY: AC-016
  test("AC-016 a disk exchanged between the plan and the call of the run is refused with both serial numbers", async () => {
    const client = await connect();
    const plans = [INIT, MIRROR].map(async (input) => [input, succeeded(await action(input, client)).plan.expectSerial] as const);
    const seen = await Promise.all(plans);
    disks.find((d) => d.devpath === "/dev/sdb")!.serial = "SN-NOVO";
    for (const [input, expect_serial] of seen) refusedBy(await action({ ...input, ...REAL, expect_serial }, client), "/dev/sdb", "SN-B", "SN-NOVO");
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a disk without a serial number is refused with the reason, and an empty expect_serial never turns the check off", async () => {
    const client = await connect();
    disks.find((d) => d.devpath === "/dev/sdb")!.serial = "unknown";
    for (const input of [INIT, CREATE]) {
      expect(succeeded(await action(input, client)).plan.expectSerial).toBeNull();
      refusedBy(await action({ ...input, ...REAL, expect_serial: "SN-B" }, client), "/dev/sdb", "does not report a serial number");
      const before = calls.length;
      for (const none of [null, "", " ", [], [null], [""], "SN-B\nSN-C"]) refusedBy(await action({ ...input, ...REAL, expect_serial: none }, client), "expect_serial");
      expect(calls).toHaveLength(before);
    }
    expect(sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 a field of the other action is refused, not ignored, also when false, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { node: "pve1", disk: "/dev/sdb", name: "novo", kind: "zfs", device: ["/dev/sdb"], raid: "single", ashift: 12, compression: "on", filesystem: "ext4", no_storage: false, timeout: 60, expect_serial: "SN-B" };
    for (const [resource, what, own] of [["disk", "init", ["node", "disk", "timeout", "expect_serial"]], ["pool", "create", Object.keys(values).filter((f) => f !== "disk")]] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource, action: what, [field]: values[field] }, client), `${resource} ${what} does not take ${field}`);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "resource", ...Object.keys(values)].sort());
    expect(calls).toEqual([]);
    // What only goes with one kind is refused by the command.
    refusedBy(await action({ ...CREATE, raid: "mirror" }, client), "--raid only goes with --kind zfs");
    refusedBy(await action({ ...CREATE, kind: "zfs", filesystem: "xfs" }, client), "--filesystem only goes with --kind directory");
    expect(requests).toEqual([]);
  });
});

describe("limits, editions and parity", () => {
  // SPECSFY: AC-017
  test("AC-017 what erases data does not exist here and is left to a person, in the CLI, in the TUI or in the web", async () => {
    const client = await connect();
    for (const extra of [{}, REAL]) {
      for (const input of [{ resource: "disk", action: "wipe", disk: "/dev/sdg" }, { resource: "pool", action: "remove", name: "tank" }, { resource: "pool", action: "wipe", name: "tank" }, { resource: "disk", action: "remove", disk: "/dev/sdg" }]) refusedBy(await action({ ...input, ...extra }, client), "action", "CLI", "TUI", "web");
      for (const [field, value] of [["confirm_name", "novo"], ["cleanup_disks", true], ["cleanup_disks", false], ["cleanup_config", true], ["volume_group", "pve"], ["force", true]] as const) {
        for (const input of [INIT, CREATE]) refusedBy(await action({ ...input, ...extra, [field]: value }, client), field, "CLI", "TUI", "web");
      }
    }
    // The confirmation of a wipe is the path of the disk; here it is only true or false.
    refusedBy(await action({ ...INIT, dry_run: false, confirm: "/dev/sdb" }, client), "confirm", "CLI", "TUI", "web");
    expect([calls, requests]).toEqual([[], []]);
    for (const tool of (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name))) {
      expect(Object.keys(tool.inputSchema.properties!).filter((f) => /cleanup|confirm_|force|wipe/.test(f)), tool.name).toEqual([]);
      expect(tool.description, tool.name).not.toContain("--confirm");
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema as { properties: Record<string, { enum?: string[]; default?: unknown }> };
    expect([properties.resource!.enum, properties.action!.enum, properties.dry_run!.default]).toEqual([["disk", "pool"], ["init", "create"], true]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, a combination that does not exist is refused and a real run needs confirm", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "disk" }, "action"], [{ resource: "pool" }, "init for a disk, create for a pool"], [{ action: "init", disk: "/dev/sdb" }, "resource"],
      [{ resource: "disk", action: "create", name: "novo" }, "disk takes init, not create"], [{ resource: "pool", action: "init", disk: "/dev/sdb" }, "pool takes create, not init"],
      [{ resource: "disk", action: "init" }, "needs disk"], [{ resource: "pool", action: "create", name: "novo" }, "needs kind and device"], [{ resource: "pool", action: "create", kind: "zfs", device: ["/dev/sdb"] }, "needs name"], [{ ...CREATE, device: [] }, "device"],
      [{ ...INIT, disk: "sdb" }, "disk"], [{ ...CREATE, device: ["/dev/disk/by-id/x"] }, "device"], [{ ...CREATE, device: "/dev/sdb" }, "device"], [{ ...CREATE, ashift: 8 }, "ashift"], [{ ...CREATE, kind: "btrfs" }, "kind"],
      [{ ...INIT, dry_run: false }, "confirm: true"], [{ ...CREATE, dry_run: false }, "confirm: true"], [{ ...CREATE, dry_run: false, confirm: false }, "confirm: true"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const edition of WITHOUT) for (const [name, input] of [[READ, { resource: "disks" }], [ACTION, INIT]] as const) expect((await call(name, { edition, ...input }, open)).structuredContent, `${edition} ${name}`).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the eight commands in the four editions, each one with its route or operation, and the tools reach all but what erases data", async () => {
    for (const edition of WITH) {
      const { actions: rows } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const row = (name: string) => rows.find((a) => (a.command?.join(" ") ?? a.label) === `proxmox disk ${name}`);
      for (const name of [...Object.keys(READ_COMMANDS), ...OPERATIONS]) expect(commandShape(edition, ["proxmox", "disk", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
      for (const [name, route] of Object.entries(READ_COMMANDS)) expect(row(name), `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/${route}`, changes: false });
      for (const name of OPERATIONS) expect(row(name), `${edition} ${name}`).toMatchObject({ operation: true, changes: true });
    }
    const client = await connect();
    for (const [input] of READS) await call(READ, { connection: "casa", ...input }, client);
    for (const input of [INIT, CREATE]) await action(input, client);
    const names = [...Object.keys(READ_COMMANDS), ...OPERATIONS];
    expect([...new Set(calls.map((argv) => names.find((name) => argv.slice(3).join(" ").startsWith(name))))].sort()).toEqual(names.filter((n) => n !== "wipe" && n !== "pool remove").sort());
  });
});
