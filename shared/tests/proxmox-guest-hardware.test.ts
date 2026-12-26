/**
 * Disks and network cards of Proxmox VMs and containers, through the commands
 * and the real parser, over a fake API (spec 0095, AC-010 to AC-018).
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
const MAC = "BC:24:11:AA:BB:CC";
const LVM = ["--storage", "local-lvm"];
const VM_CONFIG = "/nodes/pve1/qemu/100/config";
const CT_CONFIG = "/nodes/pve1/lxc/102/config";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/**
 * Simulated node with a VM, a container and a template. `POST` of a VM answers
 * with a task and `PUT` at once, as in Proxmox; a volume that is taken out of
 * the configuration becomes `unusedN`. `refuseDelete` is the 500 of a write
 * that deletes a key that matches it.
 */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  let polls = 0;
  let volumes = 5;
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 102, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
      { vmid: 110, type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
    ] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web", boot: "order=ide2;scsi0;net0", scsi0: "local-lvm:vm-100-disk-0,iothread=1,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G",
        ide2: "local:iso/debian.iso,media=cdrom,size=700M", net0: `virtio=${MAC},bridge=vmbr0`,
      },
      102: { hostname: "app01", rootfs: "local-lvm:vm-102-disk-0,size=8G", net0: `name=eth0,bridge=vmbr0,hwaddr=${MAC},ip=dhcp,type=veth` },
      110: { name: "base", scsi0: "local-lvm:base-110-disk-0,size=10G" },
    } as Record<number, Record<string, any>>,
    calls: [] as string[], clock: 0, refuse: undefined as string | undefined, refuseDelete: undefined as RegExp | undefined,
    /** A running guest may keep the change pending: the key goes, and no unused disk shows. */
    pending: false,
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
      const fail = (message: string) => Response.json({ data: null, message }, { status: 500 });
      if (method !== "GET" && self.refuse) return fail(self.refuse);
      if (method !== "GET" && self.refuseDelete?.test(params.delete ?? "")) return fail("volume is still in use by a snapshot");
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/resources") {
        return ok(params.type !== "storage" ? self.guests : [["local", "iso,vztmpl,backup"], ["local-lvm", "images,rootdir"], ["ssd", "images"]].map(([storage, content]) => ({ node: "pve1", storage, content, plugintype: "dir", status: "available" })));
      }
      if (path === "/nodes/pve1/network") return ok([{ iface: "vmbr0", active: 1 }, { iface: "vmbr1", active: 1 }]);
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, type, id, rest] = path.match(/^\/nodes\/pve1\/(qemu|lxc)\/(\d+)\/(status\/current|config)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      const config = self.configs[Number(id)]!;
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      if (method === "GET") return ok(config);
      const { delete: gone, ...set } = params;
      for (const [key, value] of Object.entries(set)) {
        const [, storage, size, more = ""] = value.match(/^([a-z-]+):(\d+)(,.*)?$/) ?? [];
        config[key] = storage ? `${storage}:vm-${id}-disk-${volumes++}${more},size=${size}G` : value;
      }
      if (gone) {
        const volume = String(config[gone]).split(",")[0]!;
        delete config[gone];
        if (/^(?:scsi|virtio|sata|mp)/.test(gone) && !volume.startsWith("/") && !self.pending) {
          let n = 0;
          while (config[`unused${n}`]) n++;
          config[`unused${n}`] = volume;
        }
      }
      polls = 0;
      return ok(type === "qemu" && method === "POST" ? `UPID:pve1:0001:0002:0003:qmconfig:${id}:root@pam:` : null);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-hardware-"));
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

/** `setupvibe proxmox guest <argv>`, from the parser to the result. */
async function guest(...argv: string[]) {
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
    const { command, args, options, path } = parse(root, ["guest", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const addDisk = (...argv: string[]) => guest("disk", "add", ...argv);
const removeDisk = (...argv: string[]) => guest("disk", "remove", ...argv);
const addNic = (...argv: string[]) => guest("nic", "add", ...argv);
const setNic = (...argv: string[]) => guest("nic", "set", ...argv);
const removeNic = (...argv: string[]) => guest("nic", "remove", ...argv);
const run = (vmid: number) => { pve.guests.find((g) => g.vmid === vmid)!.status = "running"; };

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox guest disk add", () => {
  // SPECSFY: AC-010
  test("AC-010 the plan shows the VM, the free position, the storage and the size, and writes nothing", async () => {
    delete pve.configs[100]!.scsi1;
    const plan = await addDisk("100", ...LVM, "--size", "50", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { vmid: 100, type: "vm", node: "pve1", disk: "scsi1", storage: "local-lvm", sizeGiB: 50, warning: null, method: "POST", path: VM_CONFIG } });
    for (const part of ["vm 100 (web)", "scsi1", "local-lvm", "50 GiB"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 sends the disk, waits for the task and returns it", async () => {
    delete pve.configs[100]!.scsi1;
    const done = await addDisk("100", ...LVM, "--size", "50", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${VM_CONFIG}`, { scsi1: "local-lvm:50" }]]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, exitStatus: "OK", disk: { id: "scsi1", storage: "local-lvm", sizeBytes: 50 * GIB } });
    expect(done.data.upid).toStartWith("UPID:");
  });

  // SPECSFY: AC-010
  test("AC-010 --bus chooses the first free position of that bus", async () => {
    expect((await addDisk("100", ...LVM, "--size", "5", "--bus", "virtio", "--dry-run")).data.plan.disk).toBe("virtio0");
    pve.configs[100]!.virtio0 = "local-lvm:vm-100-disk-3,size=1G";
    expect((await addDisk("100", ...LVM, "--size", "5", "--bus", "virtio", "--dry-run")).data.plan.disk).toBe("virtio1");
    // A CD drive takes a position too.
    pve.configs[100]!.sata0 = "none,media=cdrom";
    expect((await addDisk("100", ...LVM, "--size", "5", "--bus", "sata", "--dry-run")).data.plan.disk).toBe("sata1");
  });

  // SPECSFY: AC-010
  test("AC-010 --ssd and --discard go at the end of the value", async () => {
    await addDisk("100", ...LVM, "--size", "50", "--ssd", "--discard", "--yes");
    expect(pve.sent()).toEqual([[`POST ${VM_CONFIG}`, { scsi2: "local-lvm:50,ssd=1,discard=on" }]]);
  });

  // SPECSFY: AC-010
  test("AC-010 a running VM warns that the disk may wait for a restart", async () => {
    run(100);
    expect((await addDisk("100", ...LVM, "--size", "50", "--dry-run")).text).toMatch(/! .*running.*pending/);
  });

  // SPECSFY: AC-010
  test("AC-010 a failed task and the time limit bring the message and the UPID", async () => {
    pve = cluster({ exitstatus: "lvcreate: insufficient free space" });
    expect((await addDisk("100", ...LVM, "--size", "50", "--yes")).text).toMatch(/insufficient free space.*UPID:/);
    pve = cluster({ polls: 100_000 });
    expect((await addDisk("100", ...LVM, "--size", "50", "--timeout", "5", "--yes")).text).toMatch(/ 5 s.*UPID:/);
  });

  // SPECSFY: AC-011
  test("AC-011 a container gets a mount point at the first free mpN", async () => {
    const done = await addDisk("102", ...LVM, "--size", "8", "--path", "/dados", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${CT_CONFIG}`, { mp0: "local-lvm:8,mp=/dados" }]]);
    expect(done.data).toMatchObject({ changed: true, disk: { id: "mp0", mountPoint: "/dados", sizeBytes: 8 * GIB } });
    expect(done.data).not.toHaveProperty("upid");
    expect((await addDisk("102", ...LVM, "--size", "8", "--path", "/logs/", "--dry-run")).data.plan).toMatchObject({ disk: "mp1", mountPath: "/logs" });
  });

  // SPECSFY: AC-011
  test("AC-011 --no-backup leaves it out of the backups", async () => {
    await addDisk("102", ...LVM, "--size", "8", "--path", "/dados", "--no-backup", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${CT_CONFIG}`, { mp0: "local-lvm:8,mp=/dados,backup=0" }]]);
  });

  // SPECSFY: AC-011
  test("AC-011 a container without --path is refused", async () => {
    await refused(addDisk("102", ...LVM, "--size", "8", "--yes"), /container.*--path/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses the size, the storage and the bus that do not fit", async () => {
    for (const size of ["0", "1.5", "dez"]) await refused(addDisk("100", ...LVM, "--size", size, "--yes"), /--size.*whole number of GiB, 1 or more/);
    await refused(addDisk("100", "--storage", "local", "--size", "10", "--yes"), /"local" does not take VM disks.*local-lvm, ssd/);
    await refused(addDisk("102", "--storage", "ssd", "--size", "10", "--path", "/dados", "--yes"), /"ssd" does not take container disks.*local-lvm/);
    await refused(addDisk("100", ...LVM, "--size", "10", "--bus", "usb", "--yes"), /--bus.*scsi, virtio, sata/);
    await refused(addDisk("999", ...LVM, "--size", "10", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-012
  test("AC-012 each option only goes with its kind of guest", async () => {
    await refused(addDisk("100", ...LVM, "--size", "10", "--path", "/dados", "--yes"), /--path is only for containers/);
    await refused(addDisk("100", ...LVM, "--size", "10", "--no-backup", "--yes"), /--no-backup is only for containers/);
    for (const option of [["--bus", "scsi"], ["--ssd"], ["--discard"]]) {
      await refused(addDisk("102", ...LVM, "--size", "8", "--path", "/dados", ...option, "--yes"), new RegExp(`${option[0]} is only for VMs`));
    }
    // The virtio-blk disk has no such property in Proxmox.
    await refused(addDisk("100", ...LVM, "--size", "10", "--bus", "virtio", "--ssd", "--yes"), /--ssd.*virtio/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a mount path that is not absolute, is the main disk, is taken or breaks the value", async () => {
    const at = (path: string) => addDisk("102", ...LVM, "--size", "8", "--path", path, "--yes");
    await refused(at("dados"), /--path.*starts with \//);
    for (const root of ["/", "//"]) await refused(at(root), /main disk of the container/);
    for (const path of ["/dados,backup=0", "/a/../etc", "/a\nb"]) await refused(at(path), /Invalid --path/);
    pve.configs[102]!.mp0 = "local-lvm:vm-102-disk-1,mp=/dados,size=8G";
    for (const path of ["/dados", "/dados/"]) await refused(at(path), /"\/dados" is already.*mp0/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a full bus and a template", async () => {
    for (const n of [0, 1, 2, 3, 4, 5]) pve.configs[100]![`sata${n}`] = `local-lvm:vm-100-disk-1${n},size=1G`;
    await refused(addDisk("100", ...LVM, "--size", "10", "--bus", "sata", "--yes"), /no free position.*sata/);
    await refused(addDisk("110", ...LVM, "--size", "10", "--yes"), /template/);
  });
});

describe("proxmox guest disk remove", () => {
  // SPECSFY: AC-013
  test("AC-013 the plan shows the disk, the volume and that the volume is kept", async () => {
    const plan = await removeDisk("100", "--disk", "scsi1", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ vmid: 100, disk: "scsi1", volume: "local-lvm:vm-100-disk-1", destroy: false, sizeBytes: 50 * GIB });
    for (const part of ["scsi1", "local-lvm:vm-100-disk-1", "kept"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 detaches the disk and says where the volume is and how to delete it", async () => {
    const done = await removeDisk("100", "--disk", "scsi1", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${VM_CONFIG}`, { delete: "scsi1" }]]);
    expect(done.data).toMatchObject({ changed: true, destroyed: false, unused: "unused0", exitStatus: "OK" });
    expect(done.text).toMatch(/unused0.*guest disk remove 100 --disk unused0 --confirm 100/);
  });

  // SPECSFY: AC-013
  test("AC-013 a container uses PUT on the lxc path", async () => {
    pve.configs[102]!.mp0 = "local-lvm:vm-102-disk-1,mp=/dados,size=8G";
    const done = await removeDisk("102", "--disk", "mp0", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${CT_CONFIG}`, { delete: "mp0" }]]);
    expect(done.data).toMatchObject({ unused: "unused0" });
    expect(done.data).not.toHaveProperty("upid");
  });

  // SPECSFY: AC-013
  test("AC-013 a change that stays pending does not claim an unused disk", async () => {
    run(100);
    pve.pending = true;
    const done = await removeDisk("100", "--disk", "scsi1", "--yes");
    expect(done.code).toBe(0);
    expect(done.data.unused).toBeNull();
    expect(done.text).toMatch(/pending/);
  });

  // SPECSFY: AC-013
  test("AC-013 a folder of the node is only taken out of the container", async () => {
    pve.configs[102]!.mp0 = "/srv/dados,mp=/dados";
    await refused(removeDisk("102", "--disk", "mp0", "--destroy", "--confirm", "102"), /folder or device of the node/);
    const done = await removeDisk("102", "--disk", "mp0", "--yes");
    expect(done.data).toMatchObject({ changed: true, unused: null });
    expect(done.text).toMatch(/\/srv\/dados.*not changed/);
  });

  // SPECSFY: AC-014
  test("AC-014 --destroy asks for the typed id, which --yes does not replace", async () => {
    await refused(removeDisk("100", "--disk", "scsi1", "--destroy", "--yes"), /cannot be undone.*--confirm 100/);
  });

  // SPECSFY: AC-014
  test("AC-014 --destroy detaches and then deletes the unused disk that showed up", async () => {
    pve.configs[100]!.unused0 = "local-lvm:vm-100-disk-9";
    const done = await removeDisk("100", "--disk", "scsi1", "--destroy", "--confirm", "100");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${VM_CONFIG}`, { delete: "scsi1" }], [`POST ${VM_CONFIG}`, { delete: "unused1" }]]);
    expect(pve.configs[100]!.unused0).toBe("local-lvm:vm-100-disk-9");
    expect(done.data).toMatchObject({ changed: true, destroyed: true, unused: null });
    expect(done.data.tasks).toHaveLength(2);
    expect(done.text).toMatch(/local-lvm:vm-100-disk-1.*deleted/);
  });

  // SPECSFY: AC-014
  test("AC-014 an unused disk can only be deleted, in one request and with the typed id", async () => {
    pve.configs[100]!.unused0 = "local-lvm:vm-100-disk-9";
    await refused(removeDisk("100", "--disk", "unused0", "--yes"), /--confirm 100/);
    const done = await removeDisk("100", "--disk", "unused0", "--confirm", "100");
    expect(pve.sent()).toEqual([[`POST ${VM_CONFIG}`, { delete: "unused0" }]]);
    expect(done.data).toMatchObject({ destroyed: true, unused: null });
  });

  // SPECSFY: AC-014
  test("AC-014 when the second request fails it says that the volume is kept, and where", async () => {
    pve.refuseDelete = /^unused/;
    const failed = await removeDisk("100", "--disk", "scsi1", "--destroy", "--confirm", "100");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/scsi1 was detached.*still kept as unused0.*still in use by a snapshot/);
  });

  // SPECSFY: AC-014
  test("AC-014 without an unused disk to delete, nothing else is sent", async () => {
    run(100);
    pve.pending = true;
    const failed = await removeDisk("100", "--disk", "scsi1", "--destroy", "--confirm", "100");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/volume local-lvm:vm-100-disk-1 was not deleted/);
    expect(pve.writes()).toHaveLength(1);
  });

  // SPECSFY: AC-015
  test("AC-015 refuses a disk that does not exist, the main one, the CD and the boot one", async () => {
    await refused(removeDisk("100", "--disk", "scsi9", "--yes"), /no disk "scsi9".*scsi0, scsi1/, ExitCode.NOT_FOUND);
    await refused(removeDisk("102", "--disk", "rootfs", "--yes"), /rootfs.*main disk of the container/);
    await refused(removeDisk("100", "--disk", "ide2", "--yes"), /"ide2" is a CD drive/);
    await refused(removeDisk("100", "--disk", "scsi0", "--yes"), /"scsi0" is the boot disk.*boot order/);
  });

  // SPECSFY: AC-015
  test("AC-015 without a boot order, the boot disk is bootdisk or the first of scsi0, virtio0, sata0 and ide0", async () => {
    const config = pve.configs[100]!;
    delete config.boot;
    await refused(removeDisk("100", "--disk", "scsi0", "--yes"), /boot disk/);
    delete config.scsi0;
    config.virtio0 = "local-lvm:vm-100-disk-7,size=1G";
    config.sata0 = "local-lvm:vm-100-disk-8,size=1G";
    await refused(removeDisk("100", "--disk", "virtio0", "--yes"), /boot disk/);
    config.bootdisk = "sata0";
    await refused(removeDisk("100", "--disk", "sata0", "--yes"), /boot disk/);
    expect((await removeDisk("100", "--disk", "virtio0", "--dry-run")).code).toBe(0);
  });

  // SPECSFY: AC-015
  test("AC-015 without --disk it lists the disks, with the unused ones", async () => {
    pve.configs[100]!.unused0 = "local-lvm:vm-100-disk-9";
    await refused(removeDisk("100", "--yes"), /--disk.*scsi0, scsi1, unused0/);
  });

  // SPECSFY: AC-015
  test("AC-015 a running guest warns that the system may be using the disk", async () => {
    run(100);
    expect((await removeDisk("100", "--disk", "scsi1", "--dry-run")).text).toMatch(/! .*running.*may be using/);
  });
});

describe("proxmox guest nic add", () => {
  // SPECSFY: AC-016
  test("AC-016 a VM gets a virtio card at the first free netN", async () => {
    const done = await addNic("100", "--bridge", "vmbr1", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${VM_CONFIG}`, { net1: "virtio,bridge=vmbr1" }]]);
    expect(done.data).toMatchObject({ changed: true, nic: { id: "net1", bridge: "vmbr1" } });
  });

  // SPECSFY: AC-016
  test("AC-016 the VLAN, the firewall and the model go in the value", async () => {
    await addNic("100", "--bridge", "vmbr1", "--vlan", "20", "--firewall", "--model", "e1000", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${VM_CONFIG}`, { net1: "e1000,bridge=vmbr1,tag=20,firewall=1" }]]);
    expect((await addNic("100", "--bridge", "vmbr1", "--firewall", "false", "--dry-run")).data.plan.firewall).toBe(false);
  });

  // SPECSFY: AC-016
  test("AC-016 a container gets its interface and a fixed address", async () => {
    await addNic("102", "--bridge", "vmbr1", "--ip", "10.0.0.5/24", "--gateway", "10.0.0.1", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${CT_CONFIG}`, { net1: "name=eth1,bridge=vmbr1,ip=10.0.0.5/24,gw=10.0.0.1" }]]);
  });

  // SPECSFY: AC-016
  test("AC-016 a container without --ip uses dhcp", async () => {
    await addNic("102", "--bridge", "vmbr1", "--vlan", "20", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${CT_CONFIG}`, { net1: "name=eth1,bridge=vmbr1,ip=dhcp,tag=20" }]]);
  });

  // SPECSFY: AC-016
  test("AC-016 the plan writes nothing and a running guest warns about the network", async () => {
    run(100);
    const plan = await addNic("100", "--bridge", "vmbr1", "--dry-run");
    expect(plan.data.plan).toMatchObject({ nic: "net1", bridge: "vmbr1", model: "virtio", vlan: null });
    expect(plan.text).toMatch(/! .*running.*network/);
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox guest nic set", () => {
  const set = (...argv: string[]) => setNic("100", "--nic", "net0", ...argv);
  const value = () => (pve.sent()[0]![1] as Record<string, string>).net0;

  // SPECSFY: AC-017
  test("AC-017 the plan shows before and after", async () => {
    const plan = await set("--bridge", "vmbr1", "--vlan", "30", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "bridge", current: "vmbr0", next: "vmbr1" }, { field: "vlan", current: null, next: "30" }]);
    expect(plan.text).toContain("vmbr0 → vmbr1");
    expect(plan.text).toContain("not set → 30");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 sends the whole value with the same MAC", async () => {
    const done = await set("--bridge", "vmbr1", "--vlan", "30", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${VM_CONFIG}`, { net0: `virtio=${MAC},bridge=vmbr1,tag=30` }]]);
    expect(done.data).toMatchObject({ changed: true, nic: { id: "net0", mac: MAC, bridge: "vmbr1", vlan: 30 } });
  });

  // SPECSFY: AC-017
  test("AC-017 keeps the order and the options that were not mentioned", async () => {
    pve.configs[100]!.net0 = `virtio=${MAC},bridge=vmbr0,firewall=1,rate=10`;
    await set("--bridge", "vmbr1", "--yes");
    expect(value()).toBe(`virtio=${MAC},bridge=vmbr1,firewall=1,rate=10`);
  });

  // SPECSFY: AC-017
  test("AC-017 --vlan none and --firewall false take them out", async () => {
    pve.configs[100]!.net0 = `virtio=${MAC},bridge=vmbr0,firewall=1,tag=20`;
    await set("--vlan", "none", "--firewall", "false", "--yes");
    expect(value()).toBe(`virtio=${MAC},bridge=vmbr0`);
  });

  // SPECSFY: AC-017
  test("AC-017 another model keeps the MAC", async () => {
    await set("--model", "e1000", "--yes");
    expect(value()).toBe(`e1000=${MAC},bridge=vmbr0`);
  });

  // SPECSFY: AC-017
  test("AC-017 a container changes its address and keeps hwaddr; dhcp takes the gateway out", async () => {
    await setNic("102", "--nic", "net0", "--ip", "10.0.0.5/24", "--gateway", "10.0.0.1", "--yes");
    expect(value()).toBe(`name=eth0,bridge=vmbr0,hwaddr=${MAC},ip=10.0.0.5/24,type=veth,gw=10.0.0.1`);
    const plan = await setNic("102", "--nic", "net0", "--ip", "dhcp", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "ip", current: "10.0.0.5/24", next: "dhcp" }, { field: "gateway", current: "10.0.0.1", next: null }]);
  });

  // SPECSFY: AC-017
  test("AC-017 with everything already as asked nothing is sent", async () => {
    for (const option of [["--bridge", "vmbr0"], ["--vlan", "none"], ["--firewall", "false"], ["--model", "virtio"]]) {
      const same = await set(...option, "--yes");
      expect(same.code).toBe(0);
      expect(same.data.changed).toBe(false);
      expect(same.text).toMatch(/nothing to do/);
    }
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox guest nic remove", () => {
  // SPECSFY: AC-018
  test("AC-018 deletes the card", async () => {
    pve.configs[100]!.net1 = "virtio=BC:24:11:00:00:01,bridge=vmbr1";
    const done = await removeNic("100", "--nic", "net1", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${VM_CONFIG}`, { delete: "net1" }]]);
    expect(done.data).toMatchObject({ changed: true, removed: true });
  });

  // SPECSFY: AC-018
  test("AC-018 the last card warns that the guest is left without a network", async () => {
    expect((await removeNic("100", "--nic", "net0", "--dry-run")).text).toMatch(/! .*without a network/);
    pve.configs[100]!.net1 = "virtio=BC:24:11:00:00:01,bridge=vmbr1";
    expect((await removeNic("100", "--nic", "net0", "--dry-run")).data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-018
  test("AC-018 refuses the bridge, the VLAN and the model that do not exist", async () => {
    await refused(addNic("100", "--bridge", "vmbr9", "--yes"), /No bridge "vmbr9".*vmbr0, vmbr1/, ExitCode.NOT_FOUND);
    await refused(setNic("100", "--nic", "net0", "--bridge", "vmbr9", "--yes"), /No bridge "vmbr9"/, ExitCode.NOT_FOUND);
    for (const vlan of ["0", "5000", "x", "none"]) await refused(addNic("100", "--bridge", "vmbr0", "--vlan", vlan, "--yes"), /--vlan.*1 to 4094/);
    await refused(setNic("100", "--nic", "net0", "--vlan", "4095", "--yes"), /--vlan.*1 to 4094.*none/);
    await refused(addNic("100", "--bridge", "vmbr0", "--model", "rtl", "--yes"), /--model.*virtio, e1000, rtl8139, vmxnet3/);
  });

  // SPECSFY: AC-018
  test("AC-018 each option only goes with its kind of guest", async () => {
    await refused(addNic("100", "--bridge", "vmbr0", "--ip", "10.0.0.5/24", "--yes"), /--ip is only for containers/);
    await refused(addNic("100", "--bridge", "vmbr0", "--gateway", "10.0.0.1", "--yes"), /--gateway is only for containers/);
    await refused(addNic("102", "--bridge", "vmbr0", "--model", "e1000", "--yes"), /--model is only for VMs/);
    await refused(setNic("102", "--nic", "net0", "--model", "e1000", "--yes"), /--model is only for VMs/);
  });

  // SPECSFY: AC-018
  test("AC-018 refuses an address without its mask and a gateway without a fixed address", async () => {
    await refused(addNic("102", "--bridge", "vmbr0", "--ip", "10.0.0.5", "--yes"), /--ip.*mask/);
    await refused(addNic("102", "--bridge", "vmbr0", "--gateway", "10.0.0.1", "--yes"), /--gateway only goes with a fixed address/);
    await refused(setNic("102", "--nic", "net0", "--gateway", "10.0.0.1", "--yes"), /--gateway only goes with a fixed address/);
  });

  // SPECSFY: AC-018
  test("AC-018 refuses a card that does not exist, a change without options and a call without --nic", async () => {
    await refused(setNic("100", "--nic", "net7", "--bridge", "vmbr0", "--yes"), /no network card "net7".*net0/, ExitCode.NOT_FOUND);
    await refused(setNic("100", "--nic", "net0", "--yes"), /nothing to change/i);
    await refused(removeNic("100", "--yes"), /--nic.*net0/);
    await refused(removeNic("999", "--nic", "net0", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });
});
