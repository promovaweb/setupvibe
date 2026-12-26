/**
 * HTTP API of the CD drive, of the boot order, of the move of a disk and of
 * the run of a backup job: the four operations, the boot order in the guest
 * detail, the OpenAPI document and the refusals (spec 0096, AC-013 to AC-015).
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
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = ["backup job run", "guest boot", "guest disk move", "guest media"];
const ALPINE = "local:iso/alpine.iso";
const DEBIAN = "local:iso/debian.iso";
const JOB = "backup-a1b2";
const MOVE = { disk: "scsi1", storage: "ssd" };
const DETAIL = "/api/v1/proxmox/casa/guests";

const GUESTS = [
  { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "stopped" },
  { vmid: 200, type: "lxc", node: "pve1", name: "app01", status: "stopped" },
  { vmid: 300, type: "lxc", node: "pve2", name: "db", status: "stopped" },
];
const STORAGES = [["pve1", "local", "iso"], ["pve1", "local-lvm", "images,rootdir"], ["pve1", "ssd", "images,rootdir"], ["pve1", "backups", "backup"], ["pve2", "backups", "backup"]]
  .map(([node, storage, content]) => ({ node, storage, content, plugintype: "dir", status: "available" }));
const CONFIGS: Record<string, Record<string, string>> = {
  100: { name: "web", boot: "order=scsi0;ide2;net0", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G", ide2: `${DEBIAN},media=cdrom`, net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0", usb0: "host=0951:1666" },
  200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G" },
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let requests: string[];
/** End of the task of each node; `OK` when it is not here. */
let ends: Record<string, string>;
const writes = () => requests.filter((r) => !r.startsWith("GET"));

const pve: ProxmoxFetch = async (raw, init) => {
  const url = new URL(raw);
  const path = decodeURIComponent(url.pathname.replace("/api2/json", ""));
  requests.push(`${init.method} ${path}`);
  const ok = (data: unknown) => Response.json({ data });
  const [, node = "", rest = ""] = path.match(/^\/nodes\/([^/]+)\/(.+)$/) ?? [];
  if (init.method !== "GET") return ok(`UPID:${node}:0001:0002:0003:task::root@pam:`);
  if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
  if (path === "/cluster/resources") return ok(url.searchParams.get("type") === "storage" ? STORAGES : GUESTS);
  if (path === `/cluster/backup/${JOB}`) return ok({ id: JOB, schedule: "sat 03:00", enabled: 1, vmid: "100,200,300", storage: "backups", mode: "snapshot", compress: "zstd", protected: 1 });
  if (rest.startsWith("tasks/")) return ok({ status: "stopped", exitstatus: ends[node] ?? "OK" });
  if (rest === "storage/local/content") return ok([{ volid: ALPINE, size: 1 }, { volid: DEBIAN, size: 1 }]);
  const [, id = "", what] = rest.match(/^(?:qemu|lxc)\/(\d+)\/(.+)$/) ?? [];
  if (what === "status/current") return ok({ status: "stopped" });
  if (what === "config") return ok(CONFIGS[id]);
  return Response.json({ message: `no route ${path}` }, { status: 500 });
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] } as Command;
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
  addConnection({ name: "casa", url: "https://casa.example.com", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
const operate = (command: string, args: string[], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...command.split(" ")], args, options, ...extra }, ...(auth ? { auth } : {}) });

/** Plans and runs an operation, and returns it when it ends. */
async function execute(command: string, args: string[], options: Record<string, unknown> = {}) {
  const planned = await operate(command, args, options);
  expect(planned.json.data?.status, planned.text).toBe("planned");
  const run = await operate(command, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  requests = [];
  ends = {};
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

describe("operations and boot order", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes the four commands, each one with a real plan", () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && OPERATIONS.includes(e.path.slice(1).join(" ")));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each command answers 201 with its plan and writes nothing", async () => {
    await start("server", realCommand);
    for (const [command, args, options, plan] of [
      ["guest media", ["100"], { iso: ALPINE }, { drive: "ide2", current: DEBIAN, next: ALPINE }],
      ["guest media", ["100"], { eject: true, drive: "ide2" }, { next: null }],
      ["guest boot", ["100"], { order: "ide2,scsi0" }, { current: ["scsi0", "ide2", "net0"], next: ["ide2", "scsi0"] }],
      ["guest disk move", ["100"], { ...MOVE, "delete-source": true, format: "qcow2" }, { source: "local-lvm", target: "ssd", deleteSource: true, format: "qcow2" }],
      ["backup job run", [JOB], {}, { id: JOB, options: { protected: 1 }, runs: [{ node: "pve1", vmids: [100, 200] }, { node: "pve2", vmids: [300] }] }],
    ] as const) {
      const reply = await operate(command, [...args], options);
      expect([reply.status, reply.json.data?.status], `${command} ${reply.text}`).toEqual([201, "planned"]);
      expect(reply.json.data.plan.data, command).toMatchObject({ dryRun: true, plan });
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 the options reach the command, with the limit in seconds and --yes", async () => {
    await start();
    for (const [command, args, options, argv] of [
      ["guest media", ["100"], { iso: ALPINE, drive: "ide2", eject: false }, ["guest", "media", "100", "--drive", "ide2", "--iso", ALPINE]],
      ["guest boot", ["100"], { order: "ide2,scsi0", connection: "casa" }, ["guest", "boot", "100", "--connection", "casa", "--order", "ide2,scsi0"]],
      ["guest disk move", ["100"], { ...MOVE, "delete-source": true, timeout: 60 }, ["guest", "disk", "move", "100", "--delete-source", "--disk", "scsi1", "--storage", "ssd", "--timeout", "60"]],
      ["backup job run", [JOB], { node: "pve2", timeout: 60 }, ["backup", "job", "run", JOB, "--node", "pve2", "--timeout", "60"]],
    ] as const) {
      await execute(command, [...args], options);
      expect(fx.exec.realRuns().at(-1)!.argv.slice(2), command).toEqual([...argv, "--yes", "--json"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 the guest detail brings the boot order and its devices, and a container has neither", async () => {
    await start();
    const vm = await fx.call("GET", `${DETAIL}/100`);
    expect(vm.status, vm.text).toBe(200);
    expect(vm.json.data.guest.bootOrder).toEqual(["scsi0", "ide2", "net0"]);
    expect(vm.json.data.guest.bootDevices).toEqual([
      { id: "ide2", kind: "cdrom", label: DEBIAN }, { id: "scsi0", kind: "disk", label: "local-lvm:vm-100-disk-0" }, { id: "scsi1", kind: "disk", label: "local-lvm:vm-100-disk-1" },
      { id: "net0", kind: "net", label: "vmbr0" }, { id: "usb0", kind: "usb", label: "0951:1666" },
    ]);
    expect(vm.json.data.guest.bootDevices).toEqual(((await runCommand(["proxmox", "guest", "boot", "100"])).data as { devices: unknown[] }).devices);
    expect((await fx.call("GET", `${DETAIL}/200`)).json.data.guest).toMatchObject({ bootOrder: null, bootDevices: [] });
  });

  // SPECSFY: AC-013
  test("AC-013 the document describes the fields and the four operations", () => {
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const detail = paths["/api/v1/proxmox/{connection}/guests/{vmid}"].get;
      const { bootOrder, bootDevices } = detail.responses["200"].content["application/json"].schema.properties.data.properties.guest.properties;
      expect(bootOrder.description).toContain("Boot order");
      expect(bootDevices.items.properties.kind.enum).toEqual(["disk", "cdrom", "net", "usb", "pci"]);
      for (const command of ["guest media", "guest boot", "guest disk move"]) expect(detail.description, command).toContain(`proxmox ${command}`);
      expect(paths["/api/v1/proxmox/{connection}/backup-jobs"].get.description).toContain("proxmox backup job run");
    }
  });
});

describe("the operation waits for the task", () => {
  // SPECSFY: AC-014
  test("AC-014 moving a disk ends with the task and brings the UPID", async () => {
    await start("server", realCommand);
    const done = await execute("guest disk move", ["100"], MOVE);
    expect(done.status).toBe("succeeded");
    expect(done.result.data).toMatchObject({ changed: true, exitStatus: "OK", upid: expect.stringMatching(/^UPID:pve1:/) });
    expect(JSON.stringify(done.events)).toContain("Task UPID:pve1:");
    expect(writes()).toEqual(["POST /nodes/pve1/qemu/100/move_disk"]);
  });

  // SPECSFY: AC-014
  test("AC-014 a task that fails ends the operation with the message of Proxmox", async () => {
    await start("server", realCommand);
    ends.pve1 = "storage migration failed: no space left";
    const failed = await execute("guest disk move", ["100"], MOVE);
    expect([failed.status, failed.exit_code]).toEqual(["failed", ExitCode.NETWORK_OR_API]);
    expect(failed.result.error.message).toMatch(/no space left.*UPID:pve1:/);
  });

  // SPECSFY: AC-014
  test("AC-014 a backup job brings one line per node, with the UPID and the state", async () => {
    await start("server", realCommand);
    const done = await execute("backup job run", [JOB]);
    expect(done.status).toBe("succeeded");
    expect(done.result.data.runs).toMatchObject([{ node: "pve1", vmids: [100, 200], ok: true, errorKind: null }, { node: "pve2", vmids: [300], ok: true }]);
    for (const run of done.result.data.runs) expect(run.upid).toStartWith(`UPID:${run.node}:`);
    expect(writes()).toEqual(["POST /nodes/pve1/vzdump", "POST /nodes/pve2/vzdump"]);
  });

  // SPECSFY: AC-014
  test("AC-014 a job that fails on one node ends as failed and keeps the lines of both", async () => {
    await start("server", realCommand);
    ends.pve1 = "job errors";
    const mixed = await execute("backup job run", [JOB]);
    expect([mixed.status, mixed.exit_code, mixed.result.ok]).toEqual(["failed", ExitCode.NETWORK_OR_API, false]);
    expect(mixed.result.error.message).toMatch(/pve1.*job errors/);
    expect(mixed.result.data).toMatchObject({ failed: true, runs: [{ node: "pve1", ok: false, errorKind: "task-failed" }, { node: "pve2", ok: true, errorKind: null }] });
  });
});

describe("refusals", () => {
  // SPECSFY: AC-015
  test("AC-015 without a session or a key each operation is 401 and nothing runs", async () => {
    await start();
    for (const [command, args, options] of [["guest media", ["100"], { eject: true }], ["guest boot", ["100"], { order: "scsi0" }], ["guest disk move", ["100"], MOVE], ["backup job run", [JOB], {}]] as const) {
      const reply = await operate(command, [...args], options, {}, "none");
      expect([reply.status, reply.json.error.code], command).toEqual([401, "session_required"]);
    }
    expect([fx.exec.runs, requests]).toEqual([[], []]);
  });

  // SPECSFY: AC-015
  test("AC-015 a media without iso or eject, or with both, and a boot without an order are 400 invalid_argument", async () => {
    await start();
    for (const [command, options, option] of [
      ["guest media", {}, "--iso"], ["guest media", { eject: false }, "--iso"], ["guest media", { iso: ALPINE, eject: true }, "--iso"],
      ["guest boot", {}, "--order"], ["guest boot", { order: "" }, "--order"],
    ] as const) {
      const reply = await operate(command, ["100"], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], `${command} ${JSON.stringify(options)}`).toEqual([400, "invalid_argument", option]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 an option that the command does not have is 400 and nothing runs", async () => {
    await start();
    for (const [command, args, options, option] of [
      ["guest media", ["100"], { eject: true, timeout: 60 }, "--timeout"],
      ["guest boot", ["100"], { order: "scsi0", disk: "scsi0" }, "--disk"],
      ["guest disk move", ["100"], { ...MOVE, destroy: true }, "--destroy"],
      ["backup job run", [JOB], { storage: "backups" }, "--storage"],
    ] as const) {
      const reply = await operate(command, [...args], options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], command).toEqual([400, "unknown_option", option]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-015
  // What only the command can check comes as a failed plan, as in every other operation: 201 with the refusal in `result`.
  test("AC-015 a device or a connection that does not exist gives a failed plan, which cannot be run", async () => {
    await start("server", realCommand);
    for (const [command, options, message] of [
      ["guest boot", { order: "scsi9" }, /no boot device "scsi9"/],
      ["guest disk move", { ...MOVE, connection: "sumiu" }, /No Proxmox connection "sumiu"/],
    ] as const) {
      const reply = await operate(command, ["100"], options);
      expect([reply.status, reply.json.data.status, reply.json.data.plan], command).toEqual([201, "failed", null]);
      expect(reply.json.data.result.error).toMatchObject({ code: ExitCode.NOT_FOUND, message: expect.stringMatching(message) });
      const run = await operate(command, ["100"], options, { confirm: true, plan_id: reply.json.data.id });
      expect([run.status, run.json.error.code]).toEqual([409, "plan_mismatch"]);
    }
    expect(writes()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 an edition without Proxmox has none of the operations", async () => {
    for (const edition of WITHOUT) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox"), edition).toEqual([]);
    await start("macos");
    const reply = await operate("guest boot", ["100"], { order: "scsi0" });
    expect([reply.status, reply.json.error.code]).toEqual([403, "command_not_allowed"]);
  });
});
