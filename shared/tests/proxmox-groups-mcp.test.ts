/**
 * Resource pools, tags and groups of Proxmox in the MCP: the read tool, with
 * each resource as its command, the action tool, by default only planned,
 * what is left to a person (the group shutdown, stop, reboot and suspend, the
 * removal of a pool and the actions on every guest of a node), the editions,
 * HTTP and the parity (spec 0108, AC-015 to AC-017).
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
import { GROUP_SURFACES, groupSurfaces, parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const READ = "proxmox_groups";
const ACTION = "proxmox_groups_action";
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
/** What a person does, in the CLI, in the TUI or in the web, and never an agent. */
const PERSON = ["bulk shutdown", "bulk stop", "bulk reboot", "bulk suspend", "pool remove", "node guests start", "node guests stop", "node guests migrate"];

type Row = Record<string, any>;

/** Two nodes, three pools and five guests; the writes change the state, as Proxmox does. */
function cluster() {
  let taskSeq = 1;
  const guest = (vmid: number, type: string, name: string, node: string, status: string, tags: string, pool?: string, more: Row = {}): Row => ({ id: `${type}/${vmid}`, type, vmid, name, node, status, maxcpu: 2, maxmem: 2_147_483_648, maxdisk: 21_474_836_480, tags, ...(pool ? { pool } : {}), ...more });
  const self = {
    pools: [{ poolid: "producao", comment: "Clientes" }, { poolid: "vazio", comment: "Sem membros" }, { poolid: "outro", comment: "Outro" }] as Row[],
    resources: [
      guest(100, "qemu", "web-1", "pve1", "running", "web;prod", "producao"),
      guest(101, "lxc", "proxy-1", "pve1", "stopped", "web", "producao"),
      guest(102, "qemu", "worker-1", "pve2", "stopped", "web", "producao"),
      guest(103, "qemu", "db-1", "pve1", "stopped", "db", "outro"),
      guest(104, "qemu", "modelo", "pve1", "stopped", "web", undefined, { template: 1 }),
      { id: "storage/pve1/local-lvm", type: "storage", storage: "local-lvm", node: "pve1", status: "available", pool: "producao" },
    ] as Row[],
    storages: { producao: ["local-lvm"] } as Record<string, string[]>,
    startup: { 100: "order=2", 102: "order=1" } as Record<number, string>,
    options: { "user-tag-access": "user-allow=free", "registered-tags": "prod" } as Row,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Row }>,
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    byVmid: (vmid: number) => self.resources.find((r) => r.vmid === vmid)!,
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method === "GET") {
        if (path === "/pools") return ok(self.pools);
        if (path.startsWith("/pools/")) {
          const poolid = path.slice("/pools/".length);
          const pool = self.pools.find((p) => p.poolid === poolid);
          if (!pool) return Response.json({ data: null, message: `pool '${poolid}' does not exist` }, { status: 404 });
          const members = [...self.resources.filter((r) => r.pool === poolid && r.type !== "storage"), ...(self.storages[poolid] ?? []).map((storage) => ({ id: `storage/pve1/${storage}`, type: "storage", storage, node: "pve1", status: "available", maxdisk: 100, disk: 10 }))];
          return ok({ comment: pool.comment, members });
        }
        if (path === "/cluster/resources") return ok(form.type === "vm" ? self.resources.filter((r) => r.type === "qemu" || r.type === "lxc") : self.resources);
        if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
        if (path === "/cluster/options") return ok(self.options);
        if (path === "/cluster/ha/resources" || path === "/cluster/ha/status/current") return ok([]);
        if (path === "/access/permissions") return ok({ [form.path ?? "/"]: { "VM.Audit": 1, "Sys.Audit": 1 } });
        const cfg = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/config$/);
        if (cfg) {
          const r = self.byVmid(Number(cfg[1]));
          return ok({ name: r.name, tags: r.tags, ...(self.startup[r.vmid] ? { startup: self.startup[r.vmid] } : {}) });
        }
        if (/\/qemu\/\d+\/migrate$/.test(path)) return ok({ running: 0, allowed_nodes: ["pve2"], local_disks: [] });
        if (/\/tasks\/UPID[^/]*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: "OK" });
        if (/\/tasks\/UPID[^/]*\/log$/.test(path)) return ok([{ n: 1, t: "TASK OK" }]);
        return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
      }
      const power = path.match(/^\/nodes\/([^/]+)\/(?:qemu|lxc)\/(\d+)\/status\/(start|shutdown|stop|reboot|suspend)$/);
      const all = path.match(/^\/nodes\/([^/]+)\/(startall|stopall|migrateall)$/);
      if (power || all) {
        if (power) self.byVmid(Number(power[2])).status = ["start", "reboot"].includes(power[3]!) ? "running" : power[3] === "suspend" ? "paused" : "stopped";
        const id = (taskSeq++).toString(16).padStart(8, "0").toUpperCase();
        return ok(`UPID:${(power ?? all)![1]}:${id}:00000001:676E9A00:qm${(power ?? all)![power ? 3 : 2]}:${power?.[2] ?? ""}:root@pam:`);
      }
      const config = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/config$/);
      if (method === "PUT" && config) self.byVmid(Number(config[1])).tags = form.tags ?? "";
      if (method === "POST" && path === "/pools") self.pools.push({ poolid: form.poolid, comment: form.comment ?? null });
      if (method === "PUT" && path.startsWith("/pools/")) {
        const poolid = path.slice("/pools/".length);
        const pool = self.pools.find((p) => p.poolid === poolid)!;
        if (form.comment !== undefined) pool.comment = form.comment;
        for (const vmid of String(form.vms ?? "").split(",").filter(Boolean)) self.byVmid(Number(vmid)).pool = form.delete ? undefined : poolid;
      }
      if (method === "DELETE" && path.startsWith("/pools/")) self.pools = self.pools.filter((p) => p.poolid !== path.slice("/pools/".length));
      return ok(null);
    },
  };
  return self;
}

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let server: ReturnType<typeof cluster>;
let calls: string[][];
let clients: Client[];

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (url: string, init: { method: string; body?: string }) => server.handle(init.method, decodeURIComponent(new URL(url).pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? new URL(url).search)));
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, sleep: async () => {} })] } as Command;
  try {
    const { code = 0, data, text } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    // A group with a failed guest answers its data with the code of the failure, as core/cli/index.ts prints it.
    const copy = JSON.parse(JSON.stringify(data ?? null));
    return { exitCode: code, envelope: code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data: copy } : { ok: true, data: copy } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect())).callTool({ name, arguments: input })) as unknown as Reply;
const read = (input: Record<string, unknown>, client?: Client) => call(READ, { connection: "casa", ...input }, client);
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, { connection: "casa", ...input }, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};
const command = async (...argv: string[]) => (await runCli(["server", "proxmox", ...argv, "--connection", "casa"])).envelope!.data;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-groups-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  server = cluster();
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

/** Each read with the words of its command after `proxmox`. */
const READS: Array<[Record<string, unknown>, string[]]> = [
  [{ resource: "pools" }, ["pool", "list"]], [{ resource: "pool", pool: "producao" }, ["pool", "show", "producao"]],
  [{ resource: "tags" }, ["tag", "list"]], [{ resource: "tag", tag: "web" }, ["tag", "show", "web"]],
  [{ resource: "selection", tags: ["web"] }, ["bulk", "plan", "start", "--tag", "web"]],
  [{ resource: "selection", tags: ["web", "prod"], node: "pve1" }, ["bulk", "plan", "start", "--tag", "web", "--tag", "prod", "--node", "pve1"]],
  [{ resource: "selection", bulk_action: "shutdown", pool: "producao", type: "vm", parallel: 3 }, ["bulk", "plan", "shutdown", "--pool", "producao", "--type", "vm", "--parallel", "3"]],
  [{ resource: "selection", vmids: [101, 100] }, ["bulk", "plan", "start", "--vmid", "101", "--vmid", "100"]],
];

describe("tools", () => {
  // SPECSFY: SPEC-0108 AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 114", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed).toHaveLength(54);
      }
    }
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect(catalog.tools).toHaveLength(114);
  });

  // SPECSFY: SPEC-0108 AC-015
  test("AC-015 each resource answers as its command, with every criterion, and sends nothing", async () => {
    const client = await connect();
    for (const [input, argv] of READS) {
      const data = succeeded(await read(input, client));
      expect(data, JSON.stringify(input)).toEqual(await command(...argv));
    }
    expect(succeeded(await read({ resource: "selection", tags: ["web"] }, client)).plan).toMatchObject({ targets: [{ vmid: 102 }, { vmid: 101 }], excluded: [{ vmid: 100, reason: "already-in-state" }, { vmid: 104, reason: "template" }] });
    expect(succeeded(await read({ resource: "pool", pool: "producao" }, client)).pool.guests.map((g: Row) => g.vmid)).toEqual([100, 101, 102]);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-015
  test("AC-015 a field the resource does not take, one it needs and a selection without criterion are refused before the command", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { pool: "producao", tag: "web", bulk_action: "stop", parallel: 2, tags: ["web"], node: "pve1", type: "vm", vmids: [100] };
    for (const [resource, own] of [["pools", []], ["tags", []], ["pool", ["pool"]], ["tag", ["tag"]], ["selection", ["bulk_action", "parallel", "tags", "pool", "node", "type", "vmids"]]] as Array<[string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await read({ resource, ...(resource === "pool" ? { pool: "producao" } : resource === "tag" ? { tag: "web" } : resource === "selection" ? { tags: ["web"] } : {}), [field]: values[field] }, client), `${resource} does not take ${field}`);
    }
    for (const [input, text] of [
      [{ resource: "pool" }, "pool needs pool"], [{ resource: "tag" }, "tag needs tag"], [{ resource: "selection" }, "selection needs at least one of tags, pool, node, type, vmids"],
      [{ resource: "selection", bulk_action: "stop" }, "needs at least one"], [{}, "resource"], [{ resource: "groups" }, "resource"], [{ resource: "tag", tag: "Web!" }, "tag"],
      [{ resource: "pool", pool: "--json" }, "pool"], [{ resource: "selection", vmids: [] }, "vmids"], [{ resource: "selection", tags: ["web"], parallel: 9 }, "parallel"], [{ resource: "selection", tags: ["web"], follow: true }, "follow"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await read(input, client), text);
    expect([calls, server.calls]).toEqual([[], []]);
    // What only the command knows: a pool or a vmid that does not exist.
    refusedBy(await read({ resource: "pool", pool: "sumiu" }, client), "sumiu");
    refusedBy(await read({ resource: "selection", vmids: [999] }, client), "999");
  });

  // SPECSFY: SPEC-0108 AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { connection: "casa", resource: "pools" }], [READ, { connection: "casa", resource: "selection", tags: ["web"] }], [ACTION, { connection: "casa", resource: "pool", action: "create", pool: "novo" }], [ACTION, { connection: "casa", resource: "group", action: "start", tags: ["web"], ...REAL }]] as const;
    for (const [name, input] of inputs) {
      server = cluster();
      succeeded(await call(name, input, stdio));
    }
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations, t.description] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT * FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "bulk", "start"]]]);
    } finally {
      await fx.stop();
    }
  });
});

const CREATE = { resource: "pool", action: "create", pool: "novo", comment: "Novo" };
const SET = { resource: "pool", action: "set", pool: "producao", comment: "Pagantes" };
const ADD = { resource: "pool", action: "add", pool: "vazio", vmids: [103], move: true };
const DROP = { resource: "pool", action: "drop", pool: "producao", vmids: [102], storages: ["local-lvm"] };
const TAG_ADD = { resource: "tag", action: "add", tag: "novo", vmids: [103] };
const TAG_REMOVE = { resource: "tag", action: "remove", tag: "prod", tags: ["prod"] };
const START = { resource: "group", action: "start", tags: ["web"] };
const ALL = [CREATE, SET, ADD, DROP, TAG_ADD, TAG_REMOVE, START];

describe("actions with a plan", () => {
  // SPECSFY: SPEC-0108 AC-016
  test("AC-016 without dry_run the answer is the plan, confirm alone runs nothing, and nothing is sent", async () => {
    const client = await connect();
    expect(succeeded(await action(CREATE, client))).toMatchObject({ dryRun: true });
    expect(succeeded(await action(TAG_ADD, client))).toMatchObject({ dryRun: true, plan: { changes: [{ vmid: 103 }] } });
    expect(succeeded(await action(START, client))).toMatchObject({ dryRun: true, plan: { action: "start", targets: [{ vmid: 102 }, { vmid: 101 }] } });
    for (const input of ALL) expect(succeeded(await action({ ...input, confirm: true }, client)), JSON.stringify(input)).toMatchObject({ dryRun: true });
    expect(new Set(calls.map((argv) => argv.at(-1)))).toEqual(new Set(["--dry-run"]));
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-016
  test("AC-016 with confirm each action runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line, form] of [
      [CREATE, "POST /pools", { poolid: "novo", comment: "Novo" }],
      [SET, "PUT /pools/producao", { comment: "Pagantes" }],
      [ADD, "PUT /pools/vazio", { vms: "103", "allow-move": "1" }],
      [DROP, "PUT /pools/producao", { vms: "102", storage: "local-lvm", delete: "1" }],
      [TAG_ADD, "PUT /nodes/pve1/qemu/103/config", { tags: "db;novo" }],
      [TAG_REMOVE, "PUT /nodes/pve1/qemu/100/config", { tags: "web" }],
      [{ ...START, type: "lxc", parallel: 1, stop_on_error: true, timeout: 30 }, "POST /nodes/pve1/lxc/101/status/start", {}],
    ] as Array<[Record<string, unknown>, string, Row]>) {
      server = cluster();
      succeeded(await action({ ...input, ...REAL }, client));
      const own = server.sent().find(([sent]) => sent === line);
      expect(own, `${JSON.stringify(input)} ${JSON.stringify(server.sent())}`).toBeDefined();
      expect(own![1], line).toMatchObject(form);
    }
    expect(calls.at(-1)).toEqual(["server", "proxmox", "bulk", "start", "--connection", "casa", "--tag", "web", "--type", "lxc", "--parallel", "1", "--timeout", "30", "--stop-on-error", "--yes"]);
    // A group sends one request per guest, and the result has every guest of the plan.
    server = cluster();
    server.fail["POST /nodes/pve2/qemu/102/status/start"] = { status: 500, message: "storage offline" };
    const failed = await action({ ...START, ...REAL }, client);
    expect(failed.isError).toBe(true);
    expect(server.sent().map(([line]) => line).sort()).toEqual(["POST /nodes/pve1/lxc/101/status/start", "POST /nodes/pve2/qemu/102/status/start"]);
  });

  // SPECSFY: SPEC-0108 AC-016
  test("AC-016 a field of another action is refused, not ignored, what an action needs is asked for, and a real run needs confirm", async () => {
    const client = await connect();
    const values: Record<string, unknown> = { comment: "x", storages: ["local"], move: true, tag: "web", tags: ["web"], node: "pve1", type: "vm", parallel: 2, stop_on_error: true, timeout: 30 };
    for (const [input, own] of [
      [CREATE, ["comment"]], [SET, ["comment"]], [ADD, ["storages", "move"]], [DROP, ["storages"]],
      [TAG_ADD, ["tag", "tags", "node", "type"]], [TAG_REMOVE, ["tag", "tags", "node", "type"]], [START, ["tags", "node", "type", "parallel", "stop_on_error", "timeout"]],
    ] as Array<[Record<string, unknown>, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ ...input, [field]: values[field] }, client), `${input.resource} ${input.action} does not take ${field}`);
    }
    for (const [input, text] of [
      [{ resource: "pool", pool: "novo" }, "Send the action"], [{ action: "create", pool: "novo" }, "resource"], [{ ...CREATE, pool: undefined }, "pool create needs pool"], [{ ...SET, comment: undefined }, "pool set needs comment"],
      [{ resource: "pool", action: "add", pool: "vazio" }, "needs at least one of vmids, storages"], [{ resource: "tag", action: "add", tag: "web" }, "needs at least one of tags, pool, node, type, vmids"],
      [{ resource: "group", action: "start" }, "needs at least one"], [{ resource: "tag", action: "add", vmids: [100] }, "tag add needs tag"],
      [{ resource: "tag", action: "create", tag: "web", vmids: [100] }, "tag takes add, remove, not create"], [{ resource: "pool", action: "start", pool: "x" }, "pool takes create, set, add, drop, not start"],
      [{ ...CREATE, pool: "com espaco" }, "pool"], [{ ...TAG_ADD, tag: "Web!" }, "tag"], [{ ...START, vmids: [99] }, "vmids"],
      ...ALL.map((input) => [{ ...input, dry_run: false }, "confirm: true"]),
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect([calls, server.calls]).toEqual([[], []]);
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "resource", "pool", "comment", "vmids", "storages", "move", "tag", "tags", "node", "type", "parallel", "stop_on_error", "timeout"].sort());
  });
});

describe("limits, editions and parity", () => {
  // SPECSFY: SPEC-0108 AC-017
  test("AC-017 shutting down, stopping, rebooting and suspending a group, removing a pool and a whole node are left to a person", async () => {
    const client = await connect();
    for (const extra of [{}, REAL]) {
      for (const what of ["shutdown", "stop", "reboot", "suspend"]) refusedBy(await action({ resource: "group", action: what, tags: ["web"], ...extra }, client), "CLI", "TUI", "web");
      refusedBy(await action({ resource: "pool", action: "remove", pool: "vazio", ...extra }, client), "Removing a pool is not here", "CLI", "TUI", "web");
      for (const input of [{ resource: "node", action: "start", node: "pve1" }, { resource: "group", action: "migrate", node: "pve1" }, { resource: "guests", action: "start" }]) refusedBy(await action({ ...input, ...extra }, client), "CLI", "TUI", "web");
      for (const [field, value] of [["confirm_count", 1], ["confirm_name", "vazio"], ["force", true], ["target", "pve2"]] as const) refusedBy(await action({ ...START, ...extra, [field]: value }, client), field);
    }
    expect([calls, server.calls]).toEqual([[], []]);
    for (const tool of (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name))) {
      expect(Object.keys(tool.inputSchema.properties!).filter((f) => /confirm_|force|target|max_workers/.test(f)), tool.name).toEqual([]);
      expect(tool.description, tool.name).toContain("does not shut down, stop, reboot or suspend a group, does not remove a pool and does not act on every guest of a node");
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema as { properties: Record<string, { enum?: string[]; default?: unknown }> };
    expect([properties.resource!.enum, properties.action!.enum, properties.dry_run!.default]).toEqual([["pool", "tag", "group"], ["create", "set", "add", "drop", "remove", "start"], true]);
  });

  // SPECSFY: SPEC-0108 AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const edition of WITHOUT) for (const [name, input] of [[READ, { resource: "pools" }], [ACTION, CREATE]] as const) expect((await call(name, { edition, ...input }, open)).structuredContent, `${edition} ${name}`).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: SPEC-0108 AC-017
  test("AC-017 the table has the twenty commands in the four editions, each one with its route or operation, and the tools reach all but what is left to a person", async () => {
    expect(GROUP_SURFACES).toHaveLength(20);
    const names = GROUP_SURFACES.map((s) => s.command);
    for (const edition of WITH) {
      const { actions: rows } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      const row = (name: string) => rows.find((a) => (a.command?.join(" ") ?? a.label) === `proxmox ${name}`);
      for (const surface of GROUP_SURFACES) {
        expect(commandShape(edition, ["proxmox", ...surface.command.split(" ")]), `${edition} ${surface.command}`).toBeDefined();
        expect(row(surface.command), `${edition} ${surface.command}`).toMatchObject(surface.web === "operation" ? { operation: true, changes: true } : { route: surface.web, changes: false });
        expect(Boolean(surface.mcp) !== PERSON.includes(surface.command), surface.command).toBe(true);
      }
      const places = groupSurfaces(edition);
      expect(places.map((p) => p.command).sort()).toEqual([...names].sort());
      for (const place of places) expect(place.surfaces.tui).toMatchObject({ at: expect.stringMatching(/^proxmox \[.\]$/) });
    }
    for (const edition of WITHOUT) expect(groupSurfaces(edition), edition).toEqual([]);
    const client = await connect();
    for (const [input] of READS) await read(input, client);
    for (const input of ALL) await action(input, client);
    const reached = new Set(calls.map((argv) => names.find((name) => argv.slice(2).join(" ").startsWith(name))));
    expect([...reached].sort()).toEqual(names.filter((n) => !PERSON.includes(n)).sort());
  });
});
