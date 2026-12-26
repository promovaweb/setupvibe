/**
 * Moving a disk of a Proxmox VM or container to another storage, through the
 * command and the real parser, over a fake API (spec 0096, AC-007 to AC-009).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const GIB = 1024 ** 3;
const VM_MOVE = "POST /nodes/pve1/qemu/100/move_disk";
const CT_MOVE = "POST /nodes/pve1/lxc/200/move_volume";
const SCSI1 = ["100", "--disk", "scsi1", "--storage", "ssd"];

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated node with a VM and a container. `keepSource` is a deletion of the old volume that Proxmox could not do. */
function cluster(task: { polls?: number; exitstatus?: string; keepSource?: boolean } = {}) {
  let polls = 0;
  const storages = [["pve1", "local-lvm", "images,rootdir"], ["pve1", "ssd", "images,rootdir"], ["pve1", "isos", "iso"], ["pve2", "remote", "images,rootdir"]];
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 200, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
    ] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G", ide2: "local:iso/debian.iso,media=cdrom",
        unused0: "local-lvm:vm-100-disk-9",
      },
      200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G", mp0: "local-lvm:vm-200-disk-1,mp=/data,size=20G", mp1: "/srv/shared,mp=/shared" },
    } as Record<number, Record<string, any>>,
    calls: [] as string[], clock: 0, refuse: undefined as string | undefined,
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    /** Writes as path and form. */
    sent: () => self.writes().map((c) => {
      const [path, query] = c.split("?");
      return [path!, Object.fromEntries(new URLSearchParams(query))];
    }),
    handle(method: string, path: string, params: Record<string, string>): Response {
      const query = new URLSearchParams(params).toString();
      self.calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      if (method !== "GET" && self.refuse) return Response.json({ data: null, message: self.refuse }, { status: 500 });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
      if (path === "/cluster/resources") return ok(params.type !== "storage" ? self.guests : storages.map(([node, storage, content]) => ({ node, storage, content, plugintype: "dir", status: "available" })));
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, id, rest] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(status\/current|config|move_disk|move_volume)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      const config = self.configs[Number(id)]!;
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      if (rest === "config") return ok(config);
      const disk = (params.disk ?? params.volume)!;
      const old = String(config[disk]).split(",")[0]!;
      config[disk] = String(config[disk]).replace(old, `${params.storage}:vm-${id}-disk-0`);
      if (params.delete !== "1" || task.keepSource) config[config.unused0 ? "unused1" : "unused0"] = old;
      polls = 0;
      return ok(`UPID:pve1:0001:0002:0003:qmmove:${id}:root@pam:`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-move-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://pve.casa", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

/** `setupvibe proxmox guest disk move <argv>`, from the parser to the result. */
async function move(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
  });
  try {
    const { command, args, options, path } = parse(root, ["guest", "disk", "move", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const run = (vmid: number) => { pve.guests.find((g) => g.vmid === vmid)!.status = "running"; };

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox guest disk move", () => {
  // SPECSFY: AC-007
  test("AC-007 the plan shows the disk, the size, both storages and that the old volume is kept", async () => {
    const plan = await move(...SCSI1, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ vmid: 100, disk: "scsi1", volume: "local-lvm:vm-100-disk-1", sizeBytes: 50 * GIB, source: "local-lvm", target: "ssd", deleteSource: false, format: null });
    for (const part of ["scsi1", "50", "local-lvm → ssd"]) expect(plan.text).toContain(part);
    expect(plan.text).toMatch(/! .*local-lvm:vm-100-disk-1 is kept as an unused disk/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 --delete-source warns that the old volume is deleted after the copy", async () => {
    const plan = await move(...SCSI1, "--delete-source", "--dry-run");
    expect(plan.data.plan.deleteSource).toBe(true);
    expect(plan.text).toMatch(/! .*local-lvm:vm-100-disk-1 is deleted after the copy/);
  });

  // SPECSFY: AC-007
  test("AC-007 a running VM is copied in use, and a stopped container has no such warning", async () => {
    run(100);
    expect((await move(...SCSI1, "--dry-run")).text).toMatch(/! .*vm 100 is running: .*in use/);
    const stopped = await move("200", "--disk", "rootfs", "--storage", "ssd", "--dry-run");
    expect(stopped.data.plan).toMatchObject({ type: "lxc", disk: "rootfs" });
    expect(stopped.text).not.toContain("running");
  });

  // SPECSFY: AC-008
  test("AC-008 moves the disk of a VM, waits for the task and returns the new volume and where the old one is", async () => {
    const done = await move(...SCSI1, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[VM_MOVE, { disk: "scsi1", storage: "ssd" }]]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, exitStatus: "OK", disk: { id: "scsi1", source: "ssd:vm-100-disk-0", storage: "ssd" }, unused: "unused1" });
    expect(done.text).toMatch(/ssd:vm-100-disk-0.*unused1.*guest disk remove 100 --disk unused1 --confirm 100/);
  });

  // SPECSFY: AC-008
  test("AC-008 moves the volume of a container", async () => {
    const done = await move("200", "--disk", "mp0", "--storage", "ssd", "--yes");
    expect(pve.sent()).toEqual([[CT_MOVE, { volume: "mp0", storage: "ssd" }]]);
    expect(done.data).toMatchObject({ disk: { id: "mp0", mountPoint: "/data", storage: "ssd" }, unused: "unused0" });
  });

  // SPECSFY: AC-008
  test("AC-008 --delete-source and --format go in the request", async () => {
    const done = await move(...SCSI1, "--delete-source", "--format", "qcow2", "--yes");
    expect(pve.sent()).toEqual([[VM_MOVE, { disk: "scsi1", storage: "ssd", delete: "1", format: "qcow2" }]]);
    expect(done.data.unused).toBeNull();
    expect(done.text).toMatch(/local-lvm:vm-100-disk-1 was deleted/);
  });

  // SPECSFY: AC-008
  test("AC-008 an old volume that Proxmox could not delete is not reported as deleted", async () => {
    pve = cluster({ keepSource: true });
    const done = await move("200", "--disk", "mp0", "--storage", "ssd", "--delete-source", "--yes");
    expect(pve.sent()).toEqual([[CT_MOVE, { volume: "mp0", storage: "ssd", delete: "1" }]]);
    expect(done.data.unused).toBe("unused0");
    expect(done.text).toMatch(/not delete.*unused0/);
  });

  // SPECSFY: AC-008
  test("AC-008 a failed task, a refusal and the time limit bring the message of Proxmox and the UPID", async () => {
    pve = cluster({ exitstatus: "storage migration failed: no space left" });
    expect((await move(...SCSI1, "--yes")).text).toMatch(/no space left.*UPID:/);
    pve = cluster({ polls: 100_000 });
    const late = await move(...SCSI1, "--timeout", "5", "--yes");
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/ 5 s.*continues in Proxmox.*UPID:/);
    pve = cluster({ polls: 100_000 });
    expect((await move(...SCSI1, "--yes")).text).toMatch(/ 3600 s/);
    pve = cluster();
    pve.refuse = "cannot move volumes of a running container";
    expect((await move("200", "--disk", "mp0", "--storage", "ssd", "--yes")).text).toContain("cannot move volumes of a running container");
  });

  // SPECSFY: AC-009
  test("AC-009 needs the disk, with the ones that exist, and the storage", async () => {
    await refused(move("100", "--storage", "ssd", "--yes"), /--disk.*scsi0, scsi1\./);
    await refused(move("100", "--disk", "scsi1", "--yes"), /--storage/);
    await refused(move("100", "--disk", "scsi9", "--storage", "ssd", "--yes"), /no disk "scsi9".*scsi0, scsi1\./, ExitCode.NOT_FOUND);
    await refused(move("999", "--disk", "scsi1", "--storage", "ssd", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 refuses a CD drive, an unused disk and a folder of the node", async () => {
    await refused(move("100", "--disk", "ide2", "--storage", "ssd", "--yes"), /"ide2" is a CD drive/);
    await refused(move("100", "--disk", "unused0", "--storage", "ssd", "--yes"), /"unused0" is an unused disk/);
    await refused(move("200", "--disk", "mp1", "--storage", "ssd", "--yes"), /"mp1" is a folder or device of the node/);
  });

  // SPECSFY: AC-009
  test("AC-009 refuses the present storage, one that takes no disks and one of another node", async () => {
    await refused(move("100", "--disk", "scsi1", "--storage", "local-lvm", "--yes"), /"scsi1".*already on local-lvm/);
    await refused(move("100", "--disk", "scsi1", "--storage", "isos", "--yes"), /"isos" does not take VM disks.*local-lvm, ssd/);
    await refused(move("200", "--disk", "mp0", "--storage", "isos", "--yes"), /"isos" does not take container disks.*local-lvm, ssd/);
    await refused(move("100", "--disk", "scsi1", "--storage", "remote", "--yes"), /No storage "remote" on node pve1.*local-lvm, ssd/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 refuses a container that is on, in the plan and in the run, asking to shut it down", async () => {
    run(200);
    for (const last of ["--dry-run", "--yes"]) await refused(move("200", "--disk", "mp0", "--storage", "ssd", last), /lxc 200 is running.*Shut it down/);
  });

  // SPECSFY: AC-009
  test("AC-009 refuses a format of a container and one that does not exist", async () => {
    await refused(move("200", "--disk", "mp0", "--storage", "ssd", "--format", "qcow2", "--yes"), /--format is only for VMs/);
    await refused(move(...SCSI1, "--format", "iso", "--yes"), /--format.*raw, qcow2, vmdk/);
  });
});
