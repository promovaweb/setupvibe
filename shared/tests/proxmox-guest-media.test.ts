/**
 * CD drive and boot order of Proxmox VMs, through the commands and the real
 * parser, over a fake API (spec 0096, AC-001 to AC-006).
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

const ALPINE = "local:iso/alpine.iso";
const DEBIAN = "local:iso/debian-13.iso";
const CONFIG = "/nodes/pve1/qemu/100/config";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated node with a VM, a VM without a CD drive and a container. `synchronous` answers a write without a task. */
function cluster(task: { polls?: number; exitstatus?: string; synchronous?: boolean } = {}) {
  let polls = 0;
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 110, type: "qemu", name: "nocd", status: "stopped", node: "pve1" },
      { vmid: 200, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
    ] as Array<Record<string, any>>,
    configs: {
      100: {
        name: "web", boot: "order=scsi0;ide2;net0", scsi0: "local-lvm:vm-100-disk-0,size=32G", scsi1: "local-lvm:vm-100-disk-1,size=50G",
        efidisk0: "local-lvm:vm-100-disk-2,size=4M", unused0: "local-lvm:vm-100-disk-9",
        ide2: `${DEBIAN},media=cdrom,size=700M`, net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0",
      },
      110: { name: "nocd", scsi0: "local-lvm:vm-110-disk-0,size=10G" },
      200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G" },
    } as Record<number, Record<string, any>>,
    isos: [ALPINE, DEBIAN],
    calls: [] as string[], clock: 0,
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
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/resources") {
        return ok(params.type !== "storage" ? self.guests : [["local", "iso,vztmpl"], ["local-lvm", "images,rootdir"]].map(([storage, content]) => ({ node: "pve1", storage, content, plugintype: "dir", status: "available" })));
      }
      if (path === "/nodes/pve1/storage/local/content") return ok(self.isos.map((volid) => ({ volid, size: 1024 })));
      if (path.includes("/tasks/")) return ok(++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, id, rest] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(status\/current|config)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      const config = self.configs[Number(id)]!;
      if (method === "GET") return ok(config);
      Object.assign(config, params);
      polls = 0;
      return ok(task.synchronous ? null : `UPID:pve1:0001:0002:0003:qmconfig:${id}:root@pam:`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-media-"));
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
const media = (...argv: string[]) => guest("media", ...argv);
const boot = (...argv: string[]) => guest("boot", ...argv);
const run = (vmid: number) => { pve.guests.find((g) => g.vmid === vmid)!.status = "running"; };

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
}

describe("proxmox guest media", () => {
  // SPECSFY: AC-001
  test("AC-001 the plan shows the VM, the drive, the present media and the new one, and writes nothing", async () => {
    const plan = await media("100", "--iso", ALPINE, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { vmid: 100, type: "vm", node: "pve1", drive: "ide2", current: DEBIAN, next: ALPINE, creates: false, warning: null, method: "POST", path: CONFIG } });
    for (const part of ["vm 100 (web)", "ide2", DEBIAN, ALPINE]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 the plan of an ejection leaves the drive empty", async () => {
    const plan = await media("100", "--eject", "--dry-run");
    expect(plan.data.plan).toMatchObject({ drive: "ide2", current: DEBIAN, next: null, creates: false });
    expect(plan.text).toMatch(/ide2[\s\S]*empty/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 a VM without a CD drive gets ide2", async () => {
    const plan = await media("110", "--iso", ALPINE, "--dry-run");
    expect(plan.data.plan).toMatchObject({ drive: "ide2", current: null, next: ALPINE, creates: true });
    expect(plan.text).toMatch(/ide2.*created|new drive/i);
  });

  // SPECSFY: AC-001
  test("AC-001 a new drive on a running VM may wait for a restart; a change of media does not", async () => {
    run(110);
    run(100);
    expect((await media("110", "--iso", ALPINE, "--dry-run")).text).toMatch(/! .*running.*pending/);
    expect((await media("100", "--iso", ALPINE, "--dry-run")).data.plan.warning).toBeNull();
  });

  // SPECSFY: AC-002
  test("AC-002 puts the ISO in the drive and waits for the task", async () => {
    const done = await media("100", "--iso", ALPINE, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${CONFIG}`, { ide2: `${ALPINE},media=cdrom` }]]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, exitStatus: "OK" });
    expect(done.data.upid).toStartWith("UPID:");
  });

  // SPECSFY: AC-002
  test("AC-002 an answer without a task ends the command", async () => {
    pve = cluster({ synchronous: true });
    const done = await media("100", "--iso", ALPINE, "--yes");
    expect(done.data.changed).toBe(true);
    expect(done.data).not.toHaveProperty("upid");
    expect(pve.calls.some((c) => c.includes("/tasks/"))).toBe(false);
  });

  // SPECSFY: AC-002
  test("AC-002 ejects without reading the ISOs", async () => {
    await media("100", "--eject", "--yes");
    expect(pve.sent()).toEqual([[`POST ${CONFIG}`, { ide2: "none,media=cdrom" }]]);
    expect(pve.calls.some((c) => c.includes("/storage/"))).toBe(false);
  });

  // SPECSFY: AC-002
  test("AC-002 --drive chooses the drive and leaves the other one", async () => {
    pve.configs[100]!.sata1 = "none,media=cdrom";
    await media("100", "--iso", ALPINE, "--drive", "sata1", "--yes");
    expect(pve.sent()).toEqual([[`POST ${CONFIG}`, { sata1: `${ALPINE},media=cdrom` }]]);
  });

  // SPECSFY: AC-002
  test("AC-002 a failed task brings the message of Proxmox and the UPID", async () => {
    pve = cluster({ exitstatus: "volume is locked" });
    const failed = await media("100", "--iso", ALPINE, "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/volume is locked.*UPID:/);
  });

  // SPECSFY: AC-003
  test("AC-003 needs one of --iso and --eject, and not both", async () => {
    await refused(media("100", "--yes"), /--iso or --eject/);
    await refused(media("100", "--iso", ALPINE, "--eject", "--yes"), /--iso or --eject, not both/);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses an ISO that is not on the node, with the ones that are, and a volume that is not an ISO", async () => {
    await refused(media("100", "--iso", "local:iso/missing.iso", "--yes"), /"local:iso\/missing.iso".*node pve1.*local:iso\/alpine.iso, local:iso\/debian-13.iso/, ExitCode.NOT_FOUND);
    await refused(media("100", "--iso", "local:vztmpl/debian.tar.zst", "--yes"), /is not an ISO/);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses a disk as the drive, a container and a guest that does not exist", async () => {
    await refused(media("100", "--iso", ALPINE, "--drive", "scsi0", "--yes"), /"scsi0" is a disk.*ide2/);
    await refused(media("100", "--iso", ALPINE, "--drive", "sata3", "--yes"), /no CD drive "sata3".*ide2/, ExitCode.NOT_FOUND);
    await refused(media("200", "--eject", "--yes"), /200 is a container.*CD drive/);
    await refused(media("999", "--eject", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-003
  test("AC-003 with a disk on ide2 and no CD drive it asks for a free position, and takes it", async () => {
    pve.configs[110]!.ide2 = "local-lvm:vm-110-disk-1,size=1G";
    await refused(media("110", "--iso", ALPINE, "--yes"), /ide2.*--drive.*ide0/);
    await refused(media("110", "--iso", ALPINE, "--drive", "scsi5", "--yes"), /--drive "scsi5".*ideN|sataN/);
    expect((await media("110", "--iso", ALPINE, "--drive", "sata0", "--dry-run")).data.plan).toMatchObject({ drive: "sata0", creates: true });
  });

  // SPECSFY: AC-003
  test("AC-003 never replaces the cloud-init drive, which Proxmox also writes as a CD", async () => {
    pve.configs[100]!.ide0 = "local-lvm:vm-100-cloudinit,media=cdrom,size=4M";
    expect((await media("100", "--eject", "--dry-run")).data.plan.drive).toBe("ide2");
    await refused(media("100", "--eject", "--drive", "ide0", "--yes"), /"ide0" is the cloud-init drive/);
  });

  // SPECSFY: AC-003
  test("AC-003 the same media sends nothing, nor does an ejection without a CD drive", async () => {
    pve.configs[100]!.sata1 = "none,media=cdrom";
    for (const argv of [["100", "--iso", DEBIAN], ["100", "--eject", "--drive", "sata1"], ["110", "--eject"]]) {
      const same = await media(...argv, "--yes");
      expect(same.code).toBe(0);
      expect(same.data.changed).toBe(false);
      expect(same.text).toMatch(/nothing to do/);
    }
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox guest boot", () => {
  // SPECSFY: AC-004
  test("AC-004 reads the order and the devices that can be in it, with their kinds", async () => {
    const read = await boot("100", "--json");
    expect(read.code).toBe(0);
    expect(read.data).toEqual({
      connection: "casa", vmid: 100, order: ["scsi0", "ide2", "net0"],
      devices: [
        { id: "ide2", kind: "cdrom", label: DEBIAN },
        { id: "scsi0", kind: "disk", label: "local-lvm:vm-100-disk-0" },
        { id: "scsi1", kind: "disk", label: "local-lvm:vm-100-disk-1" },
        { id: "net0", kind: "net", label: "vmbr0" },
      ],
    });
    for (const part of ["scsi0, ide2, net0", "cdrom", "vmbr0"]) expect(read.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 without an order, or in the old format, it is empty and Proxmox uses its default", async () => {
    for (const value of [undefined, "cdn", "legacy=cdn"]) {
      if (value === undefined) delete pve.configs[100]!.boot;
      else pve.configs[100]!.boot = value;
      const read = await boot("100");
      expect(read.data.order).toEqual([]);
      expect(read.text).toMatch(/default of Proxmox/);
    }
  });

  // SPECSFY: AC-004
  test("AC-004 the detail of the guest has the same list, and null on a container", async () => {
    const vm = await guest("show", "100", "--json");
    expect(vm.data.guest).toMatchObject({ bootOrder: ["scsi0", "ide2", "net0"], bootDisk: "scsi0" });
    expect(vm.text).toMatch(/Boot +scsi0, ide2, net0/);
    const ct = await guest("show", "200", "--json");
    expect(ct.data.guest.bootOrder).toBeNull();
    expect(ct.text).not.toMatch(/^Boot /m);
  });

  // SPECSFY: AC-004
  test("AC-004 the USB and PCI devices of the VM are among the ones that can be in the order", async () => {
    Object.assign(pve.configs[100]!, { boot: "order=usb0;scsi0;hostpci0", usb0: "host=0951:1666,usb3=1", usb1: "mapping=pendrive", hostpci0: "0000:01:00.0,pcie=1", hostpci1: "mapping=nvme" });
    const { data } = await boot("100", "--json");
    expect(data.order).toEqual(["usb0", "scsi0", "hostpci0"]);
    expect(data.devices.slice(-4)).toEqual([
      { id: "usb0", kind: "usb", label: "0951:1666" }, { id: "usb1", kind: "usb", label: "pendrive" },
      { id: "hostpci0", kind: "pci", label: "0000:01:00.0" }, { id: "hostpci1", kind: "pci", label: "nvme" },
    ]);
  });

  // SPECSFY: AC-004
  test("AC-004 the detail of the guest has the same devices, and none on a container", async () => {
    pve.configs[100]!.usb0 = "spice";
    const { data } = await guest("show", "100", "--json");
    expect(data.guest.bootDevices).toEqual((await boot("100", "--json")).data.devices);
    expect(data.guest.bootDevices.at(-1)).toEqual({ id: "usb0", kind: "usb", label: "spice" });
    expect((await guest("show", "200", "--json")).data.guest.bootDevices).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 the plan shows the present order and the new one, and writes nothing", async () => {
    const plan = await boot("100", "--order", "ide2,scsi0", "--dry-run");
    expect(plan.data.plan).toMatchObject({ vmid: 100, current: ["scsi0", "ide2", "net0"], next: ["ide2", "scsi0"], warning: null });
    expect(plan.text).toContain("scsi0, ide2, net0 → ide2, scsi0");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 sends the order and waits for the task", async () => {
    const done = await boot("100", "--order", "ide2, scsi0", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${CONFIG}`, { boot: "order=ide2;scsi0" }]]);
    expect(done.data).toMatchObject({ changed: true, order: ["ide2", "scsi0"], exitStatus: "OK" });
    expect(done.data.upid).toStartWith("UPID:");
  });

  // SPECSFY: AC-005
  test("AC-005 a running VM warns that it applies at the next start, and an order without a disk that it may not start", async () => {
    expect((await boot("100", "--order", "net0,ide2", "--dry-run")).text).toMatch(/! .*no disk.*may not start/);
    run(100);
    expect((await boot("100", "--order", "scsi0", "--dry-run")).text).toMatch(/! .*running.*next start/);
  });

  // SPECSFY: AC-005
  test("AC-005 a failed task brings the message of Proxmox and the UPID", async () => {
    pve = cluster({ exitstatus: "can't lock file" });
    const failed = await boot("100", "--order", "ide2,scsi0", "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/can't lock file.*UPID:/);
  });

  // SPECSFY: AC-006
  test("AC-006 refuses a device that does not exist, twice the same, an unused disk and an empty order", async () => {
    await refused(boot("100", "--order", "scsi9", "--yes"), /no boot device "scsi9".*ide2, scsi0, scsi1, net0/, ExitCode.NOT_FOUND);
    await refused(boot("100", "--order", "efidisk0", "--yes"), /no boot device "efidisk0"/, ExitCode.NOT_FOUND);
    await refused(boot("100", "--order", "scsi0,scsi0", "--yes"), /"scsi0" is in --order twice/);
    await refused(boot("100", "--order", "unused0", "--yes"), /"unused0" is an unused disk.*ide2, scsi0, scsi1, net0/);
    for (const order of ["", ",", " "]) await refused(boot("100", "--order", order, "--yes"), /--order.*at least one device/);
  });

  // SPECSFY: AC-006
  test("AC-006 takes the USB and PCI devices that the VM has, and refuses the ones it does not", async () => {
    Object.assign(pve.configs[100]!, { boot: "order=scsi0;usb0;hostpci0", usb0: "host=0951:1666", hostpci0: "0000:01:00.0" });
    await refused(boot("100", "--order", "usb1,scsi0", "--yes"), /no boot device "usb1".*net0, usb0, hostpci0/, ExitCode.NOT_FOUND);
    await refused(boot("100", "--order", "hostpci3", "--yes"), /no boot device "hostpci3"/, ExitCode.NOT_FOUND);
    await boot("100", "--order", "usb0,scsi0,hostpci0", "--yes");
    expect(pve.sent()).toEqual([[`POST ${CONFIG}`, { boot: "order=usb0;scsi0;hostpci0" }]]);
  });

  // SPECSFY: AC-006
  test("AC-006 the same order sends nothing", async () => {
    const same = await boot("100", "--order", "scsi0,ide2,net0", "--yes");
    expect(same.code).toBe(0);
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 a container has no boot order, to read or to change", async () => {
    await refused(boot("200", "--order", "rootfs", "--yes"), /200 is a container.*boot order/);
    await refused(boot("200"), /200 is a container.*boot order/);
  });

  // SPECSFY: AC-006
  test("AC-006 a change needs --yes in a run without a terminal", async () => {
    await refused(boot("100", "--order", "ide2,scsi0"), /--yes/);
    await refused(media("100", "--eject"), /--yes/);
  });
});
