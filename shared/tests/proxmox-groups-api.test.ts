/**
 * HTTP API of the resource pools, the tags and the actions on a group of
 * Proxmox: the reads, which answer as their commands, the operations with the
 * plan, the typed confirmations and the progress of each guest, the run tied
 * to the guests of its plan, the OpenAPI document and the refusals (spec 0108,
 * AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = [
  "bulk reboot", "bulk shutdown", "bulk start", "bulk stop", "bulk suspend",
  "node guests migrate", "node guests start", "node guests stop",
  "pool add", "pool create", "pool drop", "pool remove", "pool set",
  "tag add", "tag remove",
];
const READ_PATHS = ["pools", "pools/detail", "tags", "tags/detail", "bulk/selection"];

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

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
let down = false;

const pve: ProxmoxDeps = {
  fetch: async (raw, init) => {
    if (down) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const { pathname, search } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  },
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, ...pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor: Executor | undefined = realCommand) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
/** `action` is the words after `proxmox`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...action.split(" ")], args, options: { connection: "casa", ...options }, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, { auth, connection = "casa" }: { auth?: "none"; connection?: string } = {}) => fx.call("GET", `/api/v1/proxmox/${connection}/${path}`, auth ? { auth } : {});
const command = async (...argv: string[]) => (await runCommand(["proxmox", ...argv, "--connection", "casa"])).data as Row;

/** Plans an operation and, unless the plan is refused, runs it; returns it when it ends. */
async function plan(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
  return planned.json.data;
}
async function run(action: string, args: string[], options: Record<string, unknown>, planId: string, runOptions = options) {
  const reply = await operate(action, args, runOptions, { confirm: true, plan_id: planId });
  if (reply.status !== 202) return { reply };
  const { id } = reply.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return { reply, ended: (await fx.call("GET", `/api/v1/operations/${id}`)).json.data };
}
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await plan(action, args, options);
  return (await run(action, args, options, planned.id)).ended;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  down = false;
  Object.assign(proxmoxDeps, pve);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

/** Each read with the command that answers the same and the parameters of the route. */
const READS: Array<[string, string[], string[]]> = [
  ["pools", ["pool", "list"], []],
  ["pools/detail?pool=producao", ["pool", "show", "producao"], ["pool"]],
  ["tags", ["tag", "list"], []],
  ["tags/detail?tag=web", ["tag", "show", "web"], ["tag"]],
  ["bulk/selection?tag=web", ["bulk", "plan", "start", "--tag", "web"], ["action", "tag", "pool", "node", "type", "vmid", "parallel"]],
];

describe("reads", () => {
  // SPECSFY: SPEC-0108 AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(...argv));
    }
    expect((await read("pools")).json.data.pools).toEqual([
      { poolid: "outro", comment: "Outro", vms: 1, containers: 0, storages: 0 },
      { poolid: "producao", comment: "Clientes", vms: 2, containers: 1, storages: 1 },
      { poolid: "vazio", comment: "Sem membros", vms: 0, containers: 0, storages: 0 },
    ]);
    expect((await read("pools/detail?pool=producao")).json.data.pool).toMatchObject({ poolid: "producao", guests: [{ vmid: 100 }, { vmid: 101 }, { vmid: 102 }], storages: [{ storage: "local-lvm" }] });
    expect((await read("tags")).json.data).toMatchObject({ tags: [{ tag: "db", count: 1 }, { tag: "prod", count: 1, registered: true }, { tag: "web", count: 4 }], rules: { userAllow: "free", registeredTags: ["prod"] } });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-012
  test("AC-012 tag, pool, node, vmid and type work in the selection as the options of the command", async () => {
    await start();
    for (const [path, argv] of [
      ["bulk/selection?tag=web&tag=prod", ["bulk", "plan", "start", "--tag", "web", "--tag", "prod"]],
      ["bulk/selection?tag=web,prod", ["bulk", "plan", "start", "--tag", "web", "--tag", "prod"]],
      ["bulk/selection?pool=producao&node=pve1", ["bulk", "plan", "start", "--pool", "producao", "--node", "pve1"]],
      ["bulk/selection?type=lxc&tag=web", ["bulk", "plan", "start", "--type", "lxc", "--tag", "web"]],
      ["bulk/selection?vmid=100,102&vmid=101", ["bulk", "plan", "start", "--vmid", "100", "--vmid", "102", "--vmid", "101"]],
      ["bulk/selection?action=shutdown&pool=producao&parallel=3", ["bulk", "plan", "shutdown", "--pool", "producao", "--parallel", "3"]],
    ] as Array<[string, string[]]>) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual(await command(...argv));
    }
    const { plan: started } = (await read("bulk/selection?tag=web")).json.data;
    // Templates never enter, and a guest already on is left out with the reason.
    expect(started.targets.map((t: Row) => t.vmid)).toEqual([102, 101]);
    expect(started.excluded.map((e: Row) => [e.vmid, e.reason])).toEqual([[100, "already-in-state"], [104, "template"]]);
    expect((await read("bulk/selection?action=shutdown&pool=producao&parallel=3")).json.data.plan).toMatchObject({ action: "shutdown", parallel: 3, requiresConfirmCount: true, targets: [{ vmid: 100 }] });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-012
  test("AC-012 the document describes the routes, their parameters, every field and the operations", async () => {
    await start();
    const bodies: Array<[string, string[], any]> = [];
    for (const [path, , params] of READS) bodies.push([path.split("?")[0]!, params, (await read(path)).json.data]);
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      const own = schema.anyOf?.find((s: any) => s.type === (Array.isArray(data) ? "array" : "object")) ?? schema;
      if (Array.isArray(data)) {
        for (const item of data) if (typeof item === "object" && item !== null) compare(own.items, item, `${at}[]`);
        return;
      }
      expect(Object.keys(own.properties).filter((k) => k in data || !(own.required ?? []).length || (own.required ?? []).includes(k)).sort(), at).toEqual(expect.arrayContaining(Object.keys(data).sort()));
      for (const name of Object.keys(data)) {
        const field = own.properties[name];
        expect(field, `${at}.${name}`).toBeDefined();
        if (name !== "connection" || at !== "") expect(field.description ?? field.anyOf?.[0]?.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const doc = openApiDocument(edition);
      const at = (path: string) => (doc.paths as Record<string, any>)[`/api/v1/proxmox/{connection}/${path}`]?.get;
      for (const [path, params, body] of bodies) {
        expect(at(path), `${edition} ${path}`).toBeDefined();
        expect(at(path).summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(at(path).responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        expect((at(path).parameters ?? []).map((p: Row) => p.name).sort(), path).toEqual(["connection", ...params].sort());
        for (const p of at(path).parameters) if (p.name !== "connection") expect(p.description, `${path} ${p.name}`).toBeTruthy();
        const data = at(path).responses["200"].content["application/json"].schema.properties.data;
        for (const name of Object.keys(body)) if (name !== "connection") expect(data.properties[name]?.description, `${path}.${name}`).toBeTruthy();
        compare({ properties: data.properties }, Object.fromEntries(Object.entries(body).filter(([k]) => k !== "connection")), path);
      }
      const described = bodies.map(([path]) => at(path).description).join("\n");
      for (const name of OPERATIONS) expect(described, name).toContain(`proxmox ${name.split(" ").slice(0, name.startsWith("node") ? 3 : 2).join(" ")}`);
      for (const text of ["`confirm-count`", "`confirm-name`", "`plan_mismatch`", "`move`", "`parallel`", "Pool.Allocate", "VM.Config.Options", "VM.PowerMgmt", "VM.Migrate"]) expect(described).toContain(text);
      const examples = (doc.paths as Record<string, any>)["/api/v1/operations"].post.requestBody.content["application/json"].examples;
      expect(Object.keys(examples)).toEqual(expect.arrayContaining(["proxmoxPoolCreate", "proxmoxTagAdd", "proxmoxBulkStart", "proxmoxBulkShutdown", "proxmoxNodeGuestsMigrate"]));
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => READ_PATHS.some((r) => p.endsWith(`/${r}`))), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: SPEC-0108 AC-013
  test("AC-013 the catalog takes the fifteen writes in the four editions, each one with a real plan, and no read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && (["pool", "tag", "bulk"].includes(e.path[1]!) || (e.path[1] === "node" && e.path[2] === "guests")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
      const having = (option: string) => entries.filter((e) => e.options.includes(option)).map((e) => e.path.slice(1).join(" ")).sort();
      expect(having("--confirm-name")).toEqual(["node guests migrate", "node guests stop", "pool remove"]);
      expect(having("--confirm-count")).toEqual(["bulk reboot", "bulk shutdown", "bulk stop", "bulk suspend"]);
    }
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
    await start();
    for (const action of ["pool list", "pool show", "tag list", "tag show", "bulk plan"]) {
      const reply = await operate(action, action.endsWith("show") ? ["producao"] : action === "bulk plan" ? ["start"] : []);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: SPEC-0108 AC-013
  test("AC-013 each one plans without writing and runs with the confirmation, the typed ones from the request", async () => {
    await start();
    for (const [action, args, options, write] of [
      ["pool create", ["novo"], { comment: "Novo" }, ["POST /pools", { poolid: "novo", comment: "Novo" }]],
      ["pool set", ["producao"], { comment: "Pagantes" }, ["PUT /pools/producao", { comment: "Pagantes" }]],
      ["pool add", ["vazio"], { vmid: ["103"], move: true }, ["PUT /pools/vazio", { vms: "103", "allow-move": "1" }]],
      ["pool drop", ["producao"], { vmid: "102", storage: ["local-lvm"] }, ["PUT /pools/producao", { vms: "102", storage: "local-lvm", delete: "1" }]],
      ["pool remove", ["vazio"], { "confirm-name": "vazio" }, ["DELETE /pools/vazio", {}]],
      ["tag add", ["novo"], { vmid: ["103"] }, ["PUT /nodes/pve1/qemu/103/config", { tags: "db;novo" }]],
      ["tag remove", ["prod"], { tag: "prod" }, ["PUT /nodes/pve1/qemu/100/config", { tags: "web" }]],
      ["bulk start", [], { tag: "web", type: "lxc" }, ["POST /nodes/pve1/lxc/101/status/start", {}]],
      ["bulk shutdown", [], { tag: "prod", "confirm-count": "1" }, ["POST /nodes/pve1/qemu/100/status/shutdown", {}]],
      ["node guests start", ["pve2"], {}, ["POST /nodes/pve2/startall", {}]],
      ["node guests stop", ["pve1"], { "confirm-name": "pve1" }, ["POST /nodes/pve1/stopall", {}]],
      ["node guests migrate", ["pve1"], { target: "pve2", "confirm-name": "pve1" }, ["POST /nodes/pve1/migrateall", { target: "pve2" }]],
    ] as Array<[string, string[], Record<string, unknown>, [string, Row]]>) {
      server = cluster();
      const planned = await plan(action, args, options);
      expect(planned.plan.data, action).toMatchObject({ dryRun: true });
      expect(server.sent(), action).toEqual([]);
      const ended = (await run(action, args, options, planned.id)).ended;
      expect(ended.status, `${action} ${JSON.stringify(ended.result)}`).toBe("succeeded");
      const [line, form] = write;
      expect(server.sent().find(([sent]) => sent === line), `${action} ${JSON.stringify(server.sent())}`).toBeDefined();
      expect(server.sent().find(([sent]) => sent === line)![1], action).toMatchObject(form);
    }
  }, 60_000);

  // SPECSFY: SPEC-0108 AC-013
  test("AC-013 a shutdown without the count, or with another, ends as failed with the reason, and nothing is sent", async () => {
    await start();
    for (const action of ["bulk shutdown", "bulk stop", "bulk reboot", "bulk suspend"]) {
      for (const count of [undefined, "2", "0"]) {
        server = cluster();
        const options = { pool: "producao", ...(count === undefined ? {} : { "confirm-count": count }) };
        const planned = await plan(action, [], options);
        expect(planned.plan.data.plan, action).toMatchObject({ requiresConfirmCount: true, targets: [{ vmid: 100 }] });
        const ended = (await run(action, [], options, planned.id)).ended;
        expect([ended.status, ended.exit_code], `${action} ${count}`).toEqual(["failed", ExitCode.USAGE]);
        expect(ended.result.error.message, `${action} ${count}`).toContain(count === undefined ? "--confirm-count 1" : "Selection changed");
        expect(server.sent(), action).toEqual([]);
      }
    }
    // A flag is not a count typed again: even the plan is refused.
    server = cluster();
    const flag = await operate("bulk stop", [], { pool: "producao", "confirm-count": true }, { dry_run: true });
    expect([flag.json.data.status, flag.json.data.result.error.message]).toEqual(["failed", "Option --confirm-count requires a value <count>."]);
    expect(server.sent()).toEqual([]);
  }, 60_000);

  // SPECSFY: SPEC-0108 AC-013
  test("AC-013 the run acts only on the guests of its plan, and is refused when they changed, even with the same count", async () => {
    await start();
    // Shutdown of the guests with web: only 100 is on. Then 100 goes off and 102 comes on: one guest, but another.
    const options = { tag: "web", "confirm-count": "1" };
    let planned = await plan("bulk shutdown", [], options);
    expect(planned.plan.data.plan.targets.map((t: Row) => t.vmid)).toEqual([100]);
    server.byVmid(100).status = "stopped";
    server.byVmid(102).status = "running";
    const { reply } = await run("bulk shutdown", [], options, planned.id);
    expect([reply.status, reply.json.error?.code], reply.text).toEqual([409, "plan_mismatch"]);
    expect(reply.json.error.message).toContain("The selection changed since the plan");
    expect(reply.json.error.details).toMatchObject({ planned: [100], now: [102] });
    expect(reply.json.error.message).toContain("the plan had 100, and now it has 102");
    expect(server.sent()).toEqual([]);
    // A selection that grew is another selection: the plan had 102 and 101, and 103 got the tag.
    server = cluster();
    planned = await plan("bulk start", [], { tag: "web" });
    server.byVmid(103).tags = "db;web";
    const grew = (await run("bulk start", [], { tag: "web" }, planned.id)).reply;
    expect([grew.status, grew.json.error?.code]).toEqual([409, "plan_mismatch"]);
    expect(grew.json.error.details).toMatchObject({ planned: [102, 101], now: [102, 101, 103] });
    expect(server.sent()).toEqual([]);
    // The same list runs, with the vmids of the plan in the command.
    server = cluster();
    planned = await plan("bulk start", [], { tag: "web" });
    const ended = (await run("bulk start", [], { tag: "web" }, planned.id)).ended;
    expect(ended.status, JSON.stringify(ended.result)).toBe("succeeded");
    expect(server.sent().map(([line]) => line).sort()).toEqual(["POST /nodes/pve1/lxc/101/status/start", "POST /nodes/pve2/qemu/102/status/start"]);
    // A tag that changes no guest has nothing to run.
    server = cluster();
    planned = await plan("tag add", ["web"], { vmid: ["100"] });
    const nothing = (await run("tag add", ["web"], { vmid: ["100"] }, planned.id)).reply;
    expect([nothing.status, nothing.json.error?.code]).toEqual([400, "invalid_argument"]);
    expect(server.sent()).toEqual([]);
  }, 60_000);

  // SPECSFY: SPEC-0108 AC-013
  test("AC-013 the events of the operation bring each guest, and the result has every guest of the plan", async () => {
    await start();
    server.fail["POST /nodes/pve2/qemu/102/status/start"] = { status: 500, message: "storage local-lvm is offline, password=hunter2" };
    const ended = await execute("bulk start", [], { pool: "producao", parallel: 1 });
    expect([ended.status, ended.exit_code]).toEqual(["failed", ExitCode.NETWORK_OR_API]);
    const messages = (ended.events as Array<{ event: Row }>).map((e) => String(e.event.message ?? e.event.data?.message ?? "")).filter(Boolean);
    for (const vmid of [101, 102]) expect(messages.some((m: string) => m.includes(`guest ${vmid}`)), `${vmid} ${JSON.stringify(messages)}`).toBe(true);
    expect(messages.some((m: string) => m.includes("guest 102") && m.includes("failed"))).toBe(true);
    const { results } = ended.result.data;
    expect(results.map((r: Row) => [r.vmid, r.status])).toEqual([[102, "failed"], [101, "ok"]]);
    expect(JSON.stringify(ended)).not.toContain("hunter2");
  }, 60_000);
});

describe("refusals", () => {
  // SPECSFY: SPEC-0108 AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start("server", undefined);
    const replies = [await operate("bulk shutdown", [], { tag: "web" }, {}, "none"), await operate("pool create", ["novo"], {}, {}, "none")];
    for (const [path] of READS) replies.push(await read(path, { auth: "none" }));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: SPEC-0108 AC-014
  test("AC-014 a connection, a pool, a tag or a vmid that does not exist is 404, and what is missing or invalid is 400", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, { connection: "sumiu" });
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const path of ["pools/detail?pool=sumiu", "tags/detail?tag=nenhuma", "bulk/selection?pool=sumiu", "bulk/selection?vmid=999"]) {
      const reply = await read(path);
      expect([reply.status, reply.json.error.code], `${path} ${reply.text}`).toEqual([404, "not_found"]);
    }
    for (const [path, field] of [
      ["bulk/selection", "tag"], ["bulk/selection?action=start", "tag"], ["pools/detail", "pool"], ["tags/detail", "tag"],
      ["bulk/selection?tag=web&action=destroy", "action"], ["bulk/selection?type=ct", "type"], ["bulk/selection?vmid=abc", "vmid"], ["bulk/selection?tag=web&parallel=9", "parallel"], ["bulk/selection?tag=web&parallel=x", "parallel"],
      ["pools/detail?pool=com%20espaco", "pool"], ["tags/detail?tag=Web!", "tag"], ["bulk/selection?tag=web&follow=1", undefined],
    ] as Array<[string, string | undefined]>) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(400);
      if (field) expect([reply.json.error.code, reply.json.error.details?.field], path).toEqual(["invalid_argument", field]);
    }
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-014
  test("AC-014 the selection identifies each guest, a refusal of Proxmox comes whole and masked, and a server that does not answer is 502", async () => {
    await start();
    const { plan: selected } = (await read("bulk/selection?pool=producao&action=stop")).json.data;
    for (const guest of [...selected.targets, ...selected.excluded]) expect(Object.keys(guest), JSON.stringify(guest)).toEqual(expect.arrayContaining(["vmid", "name", "type", "node", "status"]));
    expect(selected.excluded.map((e: Row) => [e.vmid, e.reason, e.detail.length > 0])).toEqual([[101, "already-in-state", true], [102, "already-in-state", true]]);
    server.fail["GET /pools"] = { status: 403, message: "Permission check failed (/pool, Pool.Audit), token=PVEAPIToken=root@pam!x=11111111-2222-3333-4444-555555555555" };
    const forbidden = await read("pools");
    expect(forbidden.status, forbidden.text).toBe(403);
    expect(forbidden.json.error.message).toContain("Pool.Audit");
    expect(forbidden.text).not.toContain("11111111-2222-3333-4444-555555555555");
    down = true;
    for (const [path] of READS) {
      const reply = await read(path);
      expect([reply.status, reply.json.error.code], path).toEqual([502, "unreachable"]);
    }
  });
});
