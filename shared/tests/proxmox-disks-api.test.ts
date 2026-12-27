/**
 * HTTP API of the physical disks of Proxmox and of the pools over them: the
 * reads, the four operations with their protections, the OpenAPI document and
 * the refusals (spec 0105, AC-012 to AC-014).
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
const OPERATIONS = ["disk init", "disk pool create", "disk pool remove", "disk wipe"];
const TB = 1_000_000_000_000;
const UPID = "UPID:pve1:0001:0002:0003:disks:sdb:root@pam:";
const NODE = { node: "pve1" };

type Row = Record<string, any>;

const disk = (letter: string, more: Row = {}): Row => ({ devpath: `/dev/sd${letter}`, serial: `SN-${letter.toUpperCase()}`, model: "WD Red", vendor: "ATA", wwn: `0x5000${letter}`, size: TB, type: "hdd", gpt: 0, health: "PASSED", wearout: "N/A", osdid: -1, ...more });
const part = (letter: string, n: number, used?: string, more: Row = {}): Row => ({ devpath: `/dev/sd${letter}${n}`, parent: `/dev/sd${letter}`, type: "partition", size: 1000, gpt: 1, osdid: -1, ...(used ? { used } : {}), ...more });

/**
 * The node of proxmox-disks-write.test.ts, smaller: sda is of the system, sdb
 * and sdc are free, sdg has leftovers, sdh is the volume group `dados`, with
 * the disk of a machine, sdi the pool `tank` and sdl the volume group `livre`.
 */
function cluster() {
  const self = {
    disks: [
      disk("a", { used: "partitions", gpt: 1 }), part("a", 1, "BIOS boot"), part("a", 2, "EFI"), part("a", 3, "LVM"), disk("b"), disk("c"),
      disk("g", { used: "partitions", gpt: 1 }), part("g", 1, "ntfs"), disk("h", { used: "LVM" }), disk("i", { used: "partitions", gpt: 1 }), part("i", 1, "ZFS"), disk("l", { used: "LVM" }),
    ] as Row[],
    calls: [] as Array<{ line: string; form: Row }>,
    /** Called before each read of the disks, with how many there were. */
    onList: undefined as ((reads: number) => void) | undefined,
    reads: 0,
    sent: () => self.calls.filter((c) => !c.line.startsWith("GET")).map((c) => [c.line, c.form]),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ line: `${method} ${path}`, form });
      const ok = (data: unknown) => Response.json({ data });
      if (method !== "GET") return ok(UPID);
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }]);
      if (path === "/storage") return ok([{ storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images", nodes: "pve1" }, { storage: "dados", type: "lvm", vgname: "dados", content: "images", nodes: "pve1" }]);
      if (path === "/cluster/resources") return ok([{ vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" }]);
      if (path === "/access/permissions") return ok({ [form.path]: { "/vms": { "VM.Audit": 1 }, "/storage": { "Datastore.Audit": 1 } }[form.path as string] ?? {} });
      if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: "OK" });
      const rest = path.replace("/nodes/pve1/", "");
      if (rest === "qemu/100/config") return ok({ scsi0: "dados:vm-100-disk-0,size=8G" });
      if (rest === "storage/dados/content") return ok([{ volid: "dados:vm-100-disk-0", content: "images", vmid: 100 }]);
      if (rest === "storage") return ok(["local-lvm", "dados"].map((storage) => ({ storage, active: 1, enabled: 1, total: 10, used: 1, avail: 9 })));
      if (rest === "disks/list") {
        self.onList?.(++self.reads);
        return ok(self.disks);
      }
      if (rest === "disks/smart") return ok({ health: "PASSED", type: "ata", attributes: [{ id: "  5", name: "Reallocated_Sector_Ct", value: 100, worst: 100, threshold: 10, fail: "-", raw: "0", flags: "PO--CK" }] });
      if (rest === "disks/lvm") return ok({ children: [{ name: "pve", size: 900, free: 100, lvcount: 3, children: [{ name: "/dev/sda3" }] }, { name: "dados", size: 1000, free: 10, lvcount: 1, children: [{ name: "/dev/sdh" }] }, { name: "livre", size: 1000, free: 1000, lvcount: 0, children: [{ name: "/dev/sdl" }] }] });
      if (rest === "disks/lvmthin") return ok([{ lv: "data", vg: "pve", lv_size: 700, used: 200 }]);
      if (rest === "disks/zfs") return ok([{ name: "tank", size: 2000, free: 1500, health: "ONLINE" }]);
      if (rest === "disks/zfs/tank") return ok({ name: "tank", state: "ONLINE", errors: "No known data errors", children: [{ name: "tank", state: "ONLINE", children: [{ name: "/dev/sdi1", state: "ONLINE" }] }] });
      if (rest === "disks/directory") return ok([]);
      return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
    },
  };
  return self;
}

const savedKey = process.env[MASTER_KEY_VARIABLE];
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
/** Status of every answer of the server, or `down`. */
let failure: number | "down" | undefined;

/** The API of the connection `casa` and the pvesh of the connection `no`, over the same server. */
const pve: ProxmoxDeps = {
  fetch: async (raw, init) => {
    if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
    const { pathname, search } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  },
  isRoot: () => true,
  run: async (command) => {
    const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
    const body = (await server.handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
    return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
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

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
  addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
}
/** `action` is the words after `proxmox`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...action.split(" ")], args, options: { connection: "casa", ...options }, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, auth?: "none", connection = "casa") => fx.call("GET", `/api/v1/proxmox/${connection}/${path}`, auth ? { auth } : {});

/** Plans an operation and, unless the plan is refused, runs it; returns it when it ends. */
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect(planned.status, planned.text).toBe(201);
  if (planned.json.data.status !== "planned") return planned.json.data;
  const run = await operate(action, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

/** The operation ends as failed with the reason, and nothing was sent. */
async function refused(action: string, args: string[], options: Record<string, unknown>, ...reasons: string[]) {
  const ended = await execute(action, args, options);
  expect([ended.status, ended.exit_code ?? ExitCode.USAGE], `${action} ${JSON.stringify(ended)}`).toEqual(["failed", ExitCode.USAGE]);
  for (const reason of reasons) expect(ended.result.error.message, action).toContain(reason);
  expect(server.sent(), action).toEqual([]);
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  failure = undefined;
  Object.assign(proxmoxDeps, pve);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

/** Each read with the command that answers the same. */
const READS: Array<[string, string[]]> = [
  ["disks", ["list"]], ["disks/detail?disk=/dev/sdb&node=pve1", ["show", "/dev/sdb", "--node", "pve1"]], ["disk-pools", ["pool", "list"]], ["disk-pools/detail?name=tank&node=pve1&kind=zfs", ["pool", "show", "tank", "--node", "pve1", "--kind", "zfs"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual((await runCommand(["proxmox", "disk", ...argv, "--connection", "casa"])).data);
    }
    expect((await read("disks")).json.data).toMatchObject({ connection: "casa", offlineNodes: ["pve2"], disks: [{ path: "/dev/sda", system: true }, { path: "/dev/sdb", serial: "SN-B", unused: true }, {}, {}, {}, {}, {}] });
    expect((await read(READS[1]![0])).json.data).toMatchObject({ disk: { path: "/dev/sdb", smart: { available: true, attributes: [{ id: 5 }] } } });
    expect((await read(READS[3]![0])).json.data).toMatchObject({ pool: { name: "tank", kind: "zfs", zfs: { state: "ONLINE" } } });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 node, unused and kind filter as the options of the commands", async () => {
    await start();
    for (const [path, argv, names] of [
      ["disks?unused=true", ["list", "--unused"], ["/dev/sdb", "/dev/sdc"]], ["disks?unused=true&node=pve1", ["list", "--unused", "--node", "pve1"], ["/dev/sdb", "/dev/sdc"]],
      ["disk-pools?kind=zfs", ["pool", "list", "--kind", "zfs"], ["tank"]], ["disk-pools?kind=lvm&node=pve1", ["pool", "list", "--kind", "lvm", "--node", "pve1"], ["dados", "livre", "pve"]], ["disk-pools?kind=directory", ["pool", "list", "--kind", "directory"], []],
    ] as Array<[string, string[], string[]]>) {
      const { data } = (await read(path)).json;
      expect(data, path).toEqual((await runCommand(["proxmox", "disk", ...argv, "--connection", "casa"])).data);
      expect((data.disks ?? data.pools).map((d: Row) => d.path ?? d.name), path).toEqual(names);
    }
    expect((await read("disks?unused=false")).json.data.disks).toHaveLength(7);
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    const bodies: Array<[string, string[], any]> = [];
    for (const [i, params] of [["node", "unused"], ["disk", "node"], ["kind", "node"], ["kind", "name", "node", "volume_group"]].entries()) bodies.push([READS[i]![0].split("?")[0]!, params, (await read(READS[i]![0])).json.data]);
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      const kind = Array.isArray(data) ? "array" : "object";
      const own = schema.anyOf?.find((s: any) => s.type === kind) ?? schema;
      if (Array.isArray(data)) {
        for (const item of data) if (typeof item === "object") compare(own.items, item, `${at}[]`);
        return;
      }
      expect(Object.keys(own.properties).sort(), at).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(own.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const doc = openApiDocument(edition);
      const at = (path: string) => (doc.paths as Record<string, any>)[`/api/v1/proxmox/{connection}/${path}`].get;
      for (const [path, params, body] of bodies) {
        expect(at(path).summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(at(path).responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        expect(at(path).parameters.map((p: Row) => p.name).sort(), path).toEqual(["connection", ...params].sort());
        for (const p of at(path).parameters) if (p.name !== "connection") expect(p.description, `${path} ${p.name}`).toBeTruthy();
        compare(at(path).responses["200"].content["application/json"].schema.properties.data, body, path);
      }
      const described = bodies.map(([path]) => at(path).description).join("\n");
      for (const command of OPERATIONS) expect(described, command).toContain(`proxmox ${command}`);
      for (const text of ["`confirm`", "`confirm-name`", "`cleanup-config`", "`cleanup-disks`", "`volume-group`", "`expect-serial`", "`expectSerial`", "`no-storage`", "`ashift`", "`raid`", "`compression`", "`filesystem`", "Sys.Audit", "Sys.Modify", "Datastore.Allocate"]) expect(described).toContain(text);
      // The devices of ZFS have devices: the schema repeats them, because a reference would point outside the document.
      expect(JSON.stringify(bodies.map(([path]) => at(path).responses["200"]))).not.toContain("$ref");
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => /\/disk/.test(p) && p.includes("proxmox")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the four writes, each one with a real plan, and no read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "disk");
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
      const having = (option: string) => entries.filter((e) => e.options.includes(option)).map((e) => e.path.slice(1).join(" ")).sort();
      expect(having("--confirm")).toEqual(["disk wipe"]);
      expect(having("--confirm-name")).toEqual(["disk pool remove"]);
    }
    await start();
    for (const action of ["disk list", "disk show", "disk pool list", "disk pool show"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    for (const [action, args, options, write] of [
      ["disk init", ["/dev/sdb"], NODE, ["POST /nodes/pve1/disks/initgpt", { disk: "/dev/sdb" }]],
      ["disk wipe", ["/dev/sdg"], { ...NODE, connection: "no", confirm: "/dev/sdg" }, ["PUT /nodes/pve1/disks/wipedisk", { disk: "/dev/sdg" }]],
      ["disk pool create", ["novo"], { ...NODE, kind: "zfs", device: ["/dev/sdb", "/dev/sdc"], raid: "mirror", ashift: 13, compression: "zstd", "no-storage": true }, ["POST /nodes/pve1/disks/zfs", { name: "novo", devices: "/dev/sdb,/dev/sdc", raidlevel: "mirror", ashift: "13", compression: "zstd", add_storage: "0" }]],
      ["disk pool create", ["backups"], { ...NODE, kind: "directory", device: "/dev/sdb", filesystem: "xfs" }, ["POST /nodes/pve1/disks/directory", { name: "backups", device: "/dev/sdb", filesystem: "xfs", add_storage: "1" }]],
      ["disk pool remove", ["livre"], { ...NODE, kind: "lvm", "confirm-name": "livre", "cleanup-config": true, "cleanup-disks": true }, ["DELETE /nodes/pve1/disks/lvm/livre", { "cleanup-config": "1", "cleanup-disks": "1" }]],
    ] as Array<[string, string[], Record<string, unknown>, unknown]>) {
      server = cluster();
      const planned = await operate(action, args, options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true, plan: { node: "pve1" } });
      expect(server.sent(), action).toEqual([]);
      const done = await execute(action, args, options);
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(server.sent(), action).toEqual([write as never]);
    }
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 a wipe without the path and a removal without the name end as failed, with the reason", async () => {
    await start("server", realCommand);
    for (const confirm of [undefined, "/dev/sdb", "sdg"]) await refused("disk wipe", ["/dev/sdg"], { ...NODE, connection: "no", confirm }, "/dev/sdg", "SN-G", "--confirm /dev/sdg");
    for (const name of [undefined, "dados"]) await refused("disk pool remove", ["livre"], { ...NODE, kind: "lvm", "confirm-name": name }, "livre", "--confirm-name livre");
    // A flag is not a name typed again.
    await refused("disk wipe", ["/dev/sdg"], { ...NODE, connection: "no", confirm: true }, "--confirm requires a value");
    await refused("disk pool remove", ["livre"], { ...NODE, kind: "lvm", "confirm-name": true }, "--confirm-name requires a value");
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 the disk of the system, one in use, a pool of the system and one with the disk of a machine are refused with any option", async () => {
    await start("server", realCommand);
    const local = { ...NODE, connection: "no" };
    const all = { "cleanup-config": true, "cleanup-disks": true };
    await refused("disk wipe", ["/dev/sda"], { ...local, confirm: "/dev/sda" }, "disk of the system", "SN-A");
    await refused("disk init", ["/dev/sda"], local, "disk of the system");
    await refused("disk pool create", ["novo"], { ...local, kind: "lvm", device: "/dev/sda" }, "disk of the system");
    await refused("disk wipe", ["/dev/sdi"], { ...local, confirm: "/dev/sdi" }, "ZFS pool tank");
    await refused("disk init", ["/dev/sdh"], local, "in use", "volume group dados");
    await refused("disk pool create", ["novo"], { ...local, kind: "zfs", device: ["/dev/sdb", "/dev/sdi"], raid: "mirror" }, "in use", "SN-I");
    await refused("disk pool remove", ["pve"], { ...local, ...all, kind: "lvm", "confirm-name": "pve" }, "of the system");
    await refused("disk pool remove", ["data"], { ...local, ...all, kind: "lvmthin", "volume-group": "pve", "confirm-name": "data" }, "of the system");
    await refused("disk pool remove", ["dados"], { ...local, ...all, kind: "lvm", "confirm-name": "dados" }, "100 (web)");
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 a token has the plan of a wipe with the refusal, and its run ends as failed with where to do it", async () => {
    await start("server", realCommand);
    const planned = await operate("disk wipe", ["/dev/sdg"], NODE, { dry_run: true });
    expect(planned.json.data.plan.data.plan, planned.text).toMatchObject({ disk: { serial: "SN-G" }, refusal: expect.stringContaining("only root@pam itself") });
    await refused("disk wipe", ["/dev/sdg"], { ...NODE, confirm: "/dev/sdg" }, "only root@pam itself", "on the node");
  });

  // SPECSFY: AC-013
  test("AC-013 a disk that is another one between the plan and the write ends as failed, and nothing is sent", async () => {
    await start("server", realCommand);
    for (const [action, args, options, letter] of [
      ["disk init", ["/dev/sdb"], NODE, "b"], ["disk wipe", ["/dev/sdg"], { ...NODE, connection: "no", confirm: "/dev/sdg" }, "g"], ["disk pool create", ["novo"], { ...NODE, kind: "lvm", device: ["/dev/sdb"] }, "b"], ["disk pool remove", ["livre"], { ...NODE, kind: "lvm", "confirm-name": "livre" }, "l"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      for (const change of [{ serial: "SN-NOVO" }, { size: 2 * TB }]) {
        server = cluster();
        // The first read is of the operation with dry_run, the second one of the plan of the run and the third one of the write.
        server.onList = (reads) => {
          if (reads === 3) Object.assign(server.disks.find((d) => d.devpath === `/dev/sd${letter}`)!, change);
        };
        await refused(action, args, options, "changed after the plan", `/dev/sd${letter}`);
        expect(server.reads, action).toBe(3);
      }
    }
  }, 60_000);

  /** The three writes that take the check, with the options of the plan that the person saw. */
  const CHECKED: Array<[string, string[], Record<string, unknown>, string | string[], string]> = [
    ["disk init", ["/dev/sdb"], NODE, "SN-B", "b"], ["disk wipe", ["/dev/sdg"], { ...NODE, connection: "no", confirm: "/dev/sdg" }, "SN-G", "g"],
    ["disk pool create", ["novo"], { ...NODE, kind: "zfs", device: ["/dev/sdb", "/dev/sdc"], raid: "mirror" }, ["SN-B", "SN-C"], "c"],
  ];

  // SPECSFY: AC-013
  test("AC-013 the plan answers expectSerial, which goes back as expect-serial, and the run goes on when it matches", async () => {
    await start("server", realCommand);
    for (const [action, args, options, serial] of CHECKED) {
      server = cluster();
      const { expectSerial } = (await operate(action, args, options, { dry_run: true })).json.data.plan.data.plan;
      expect(expectSerial, action).toEqual(serial);
      const done = await execute(action, args, { ...options, "expect-serial": expectSerial });
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(server.sent(), action).toHaveLength(1);
    }
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 a disk exchanged between the plan and the request of the run is refused with both serial numbers", async () => {
    await start("server", realCommand);
    for (const [action, args, options, serial, letter] of CHECKED) {
      server = cluster();
      const checked = { ...options, "expect-serial": serial };
      const planned = await operate(action, args, checked, { dry_run: true });
      expect(planned.json.data.status, planned.text).toBe("planned");
      // Before the run even starts: its own plan already sees the new disk, so only the number tells it.
      server.disks.find((d) => d.devpath === `/dev/sd${letter}`)!.serial = "SN-NOVO";
      const run = await operate(action, args, checked, { confirm: true, plan_id: planned.json.data.id });
      expect(run.status, run.text).toBe(202);
      await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(run.json.data.id) as { status: string }).status !== "running");
      const ended = (await fx.call("GET", `/api/v1/operations/${run.json.data.id}`)).json.data;
      expect(ended.status, action).toBe("failed");
      for (const text of [`/dev/sd${letter}`, [serial].flat().at(-1)!, "SN-NOVO"]) expect(ended.result.error.message, action).toContain(text);
      expect(server.sent(), action).toEqual([]);
    }
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 a disk without a serial number is refused, and an expect-serial without a value never turns the check off", async () => {
    await start("server", realCommand);
    for (const [action, args, options, serial, letter] of CHECKED) {
      server = cluster();
      server.disks.find((d) => d.devpath === `/dev/sd${letter}`)!.serial = "unknown";
      const planned = await operate(action, args, options, { dry_run: true });
      expect(planned.json.data.plan.data.plan.expectSerial, action).toBeNull();
      await refused(action, args, { ...options, "expect-serial": serial }, `/dev/sd${letter}`, "does not report a serial number");
      // The null of the plan sent back as it came must not pass for "no check".
      for (const none of [null, false, true, "", [], [null], ["SN-B", ""]]) {
        const reply = await operate(action, args, { ...options, "expect-serial": none }, { dry_run: true });
        expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], `${action} ${JSON.stringify(none)}`).toEqual([400, "invalid_argument", "--expect-serial"]);
      }
      expect(server.sent(), action).toEqual([]);
    }
  }, 60_000);
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    const replies = [await operate("disk wipe", ["/dev/sdg"], {}, {}, "none"), await operate("disk pool remove", ["livre"], {}, {}, "none")];
    for (const [path] of READS) replies.push(await read(path, "none"));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 what does not exist is 404, with what does", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, undefined, "sumiu");
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const [path, text] of [["disks/detail?disk=/dev/sdz&node=pve1", "/dev/sdb"], ["disks/detail?disk=/dev/sdb&node=pve9", "pve1"], ["disks?node=pve9", "pve1"], ["disk-pools?node=pve9", "pve1"], ["disk-pools/detail?name=nada", "tank"], ["disk-pools/detail?name=tank&kind=lvm", "dados"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, "not_found"]);
      expect(reply.json.error.message, path).toContain(text);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a value that is missing or invalid is 400 with its field, before any request", async () => {
    await start();
    for (const [path, field] of [
      ["disks/detail", "disk"], ["disks/detail?node=pve1", "disk"], ["disks/detail?disk=", "disk"], ["disks/detail?disk=sdb&node=pve1", "disk"], ["disks/detail?disk=/dev/disk/by-id/wwn-1", "disk"],
      ["disk-pools?kind=btrfs", "kind"], ["disk-pools/detail?name=tank&kind=btrfs", "kind"], ["disk-pools/detail", "name"], ["disk-pools/detail?name=", "name"], ["disks?unused=talvez", "unused"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
    }
    for (const path of ["disks?kind=zfs", "disks/detail?disk=/dev/sdb&unused=true", "disk-pools?name=tank", "disk-pools/detail?name=tank&disk=/dev/sdb"]) expect((await read(path)).status, path).toBe(400);
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a partition, and a disk or a pool that needs the node or the kind, are 400 with the field", async () => {
    await start();
    const { handle } = server;
    // A second node with the same disks and pools, and a group with the name of the pool.
    server.handle = (method, path, form) => {
      if (path === "/nodes") return Response.json({ data: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }] });
      return handle(method, path.replace("/nodes/pve2/", "/nodes/pve1/"), form);
    };
    for (const [path, field, text] of [["disks/detail?disk=/dev/sda1&node=pve1", "disk", "partition of /dev/sda"], ["disks/detail?disk=/dev/sdb", "node", "pve1, pve2"], ["disk-pools/detail?name=tank", "node", "pve1, pve2"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
      expect(reply.json.error.message).toContain(text);
      expect(reply.json.error.message).not.toContain("--");
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a thin pool with the name of another group is 400 with the groups, which the list tells apart", async () => {
    await start();
    const { handle } = server;
    server.handle = (method, path, form) => (path.endsWith("/disks/lvmthin") ? Response.json({ data: ["pve", "dados"].map((vg) => ({ lv: "data", vg, lv_size: 700, used: 200 })) }) : handle(method, path, form));
    const reply = await read("disk-pools/detail?name=data&kind=lvmthin&node=pve1");
    expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], reply.text).toEqual([400, "invalid_argument", "volume_group"]);
    expect(reply.json.error.message).toMatch(/Choose one with volume_group: dados, pve/);
    for (const group of ["dados", "pve"]) {
      const one = await read(`disk-pools/detail?name=data&kind=lvmthin&node=pve1&volume_group=${group}`);
      expect(one.json.data, one.text).toEqual((await runCommand(["proxmox", "disk", "pool", "show", "data", "--kind", "lvmthin", "--node", "pve1", "--volume-group", group, "--connection", "casa"])).data);
      expect(one.json.data.pool.volumeGroup).toBe(group);
    }
    expect((await read("disk-pools/detail?name=data&volume_group=none")).status).toBe(404);
    const wrong = await read("disk-pools/detail?name=tank&kind=zfs&volume_group=pve");
    expect([wrong.status, wrong.json.error?.details.field]).toEqual([400, "volume_group"]);
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400 unknown_option", async () => {
    await start();
    for (const [action, args, options, option] of [
      ["disk init", ["/dev/sdb"], { force: true }, "--force"], ["disk init", ["/dev/sdb"], { confirm: "/dev/sdb" }, "--confirm"], ["disk wipe", ["/dev/sdg"], { force: true }, "--force"], ["disk wipe", ["/dev/sdg"], { "confirm-name": "/dev/sdg" }, "--confirm-name"],
      ["disk pool create", ["novo"], { "cleanup-disks": true }, "--cleanup-disks"], ["disk pool remove", ["livre"], { force: true }, "--force"], ["disk pool remove", ["livre"], { device: "/dev/sdb" }, "--device"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(action, args, options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    for (const device of [[], [1], "", true]) {
      const reply = await operate("disk pool create", ["novo"], { kind: "zfs", device });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], JSON.stringify(device)).toEqual([400, "invalid_argument", "--device"]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403 with its name", async () => {
    await start();
    for (const [path] of READS) {
      failure = "down";
      const down = await read(path);
      expect([down.status, down.json.error?.code], `${path} ${down.text}`).toEqual([502, "unreachable"]);
      failure = 403;
      const denied = await read(path);
      expect(denied.status, `${path} ${denied.text}`).toBe(403);
      expect(denied.json.error.message, path).toContain("Sys.Audit on /");
    }
  });
});
