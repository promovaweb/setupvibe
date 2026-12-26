/**
 * Cloud-init drive of Proxmox VMs, regeneration of the image and the generated
 * configuration, through the commands and the real parser, over a fake API
 * (spec 0097, AC-010 to AC-015).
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
import { maskSecrets } from "../proxmox/cloudinit";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const HASH = "$5$abc$FAKEHASH";
const VM = "/nodes/pve1/qemu/100";
const NO_DRIVE = "/nodes/pve1/qemu/110";
const CLOUDINIT = "local-lvm:vm-100-cloudinit";
const ISO = "local:iso/debian.iso,media=cdrom";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/**
 * Simulated node with a VM with cloud-init, one without the drive and a
 * container. Proxmox deletes the volume of a removed drive by itself;
 * `leavesUnused` is a server that keeps it as an unused disk.
 */
function cluster(task: { exitstatus?: string; leavesUnused?: boolean } = {}) {
  let polls = 0;
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" },
      { vmid: 110, type: "qemu", name: "bare", status: "stopped", node: "pve1" },
      { vmid: 200, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
    ] as Array<Record<string, any>>,
    configs: {
      100: { name: "web", scsi0: "local-lvm:vm-100-disk-0,size=32G", ide2: `${CLOUDINIT},media=cdrom,size=4M`, net0: "virtio=BC:24:11:AA:BB:CC,bridge=vmbr0", ciuser: "deploy" },
      110: { name: "bare", scsi0: "local-lvm:vm-110-disk-0,size=10G" },
      200: { hostname: "app01", rootfs: "local-lvm:vm-200-disk-0,size=8G" },
    } as Record<number, Record<string, any>>,
    pending: [{ key: "ciuser", value: "deploy", pending: "admin" }, { key: "nameserver", pending: "9.9.9.9" }] as unknown[],
    dump: { user: `#cloud-config\nhostname: web\nuser: deploy\npassword: ${HASH}\nchpasswd:\n  expire: False\n`, network: "version: 1\nconfig:\n", meta: "instance-id: 0123\n" } as Record<string, string>,
    fail: {} as Record<string, { status: number; message: string }>,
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
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }]);
      if (path === "/cluster/resources") {
        return ok(params.type !== "storage" ? self.guests : [["backups", "backup"], ["local-lvm", "images,rootdir"], ["ssd", "images"]].map(([storage, content]) => ({ node: "pve1", storage, content, plugintype: "dir", status: "available" })));
      }
      if (path.includes("/tasks/")) return ok(++polls > 1 ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" });
      const [, id, rest] = path.match(/^\/nodes\/pve1\/(?:qemu|lxc)\/(\d+)\/(status\/current|config|cloudinit|cloudinit\/dump)$/) ?? [];
      if (!id) throw new Error(`no route ${method} ${path}`);
      if (rest === "status/current") return ok({ status: self.guests.find((g) => g.vmid === Number(id))!.status });
      if (rest === "cloudinit/dump") return ok(self.dump[params.type!]);
      if (rest === "cloudinit") return ok(method === "GET" ? self.pending : null);
      const config = self.configs[Number(id)]!;
      if (method === "GET") return ok(config);
      const { delete: gone, ...set } = params;
      for (const [key, value] of Object.entries(set)) config[key] = value.replace(/:cloudinit$/, `:vm-${id}-cloudinit,media=cdrom,size=4M`);
      if (gone) {
        if (task.leavesUnused && !gone.startsWith("unused")) config.unused0 = String(config[gone]).split(",")[0];
        delete config[gone];
      }
      polls = 0;
      return ok(`UPID:pve1:0001:0002:0003:qmconfig:${id}:root@pam:`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-cloudinit-drive-"));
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
const cloudinit = (...argv: string[]) => guest("cloudinit", ...argv);

/** Refused with the message and without a write. */
async function refused(result: Promise<{ code: number; data: unknown; text: string }>, message: RegExp, code: number = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.writes()).toEqual([]);
  return r;
}

const drive = (...argv: string[]) => cloudinit("drive", ...argv);
const LVM = ["--storage", "local-lvm"];

describe("proxmox guest cloudinit drive", () => {
  // SPECSFY: AC-010
  test("AC-010 the plan of a new drive shows the VM, ide2 and the storage, and writes nothing", async () => {
    const plan = await drive("110", ...LVM, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { vmid: 110, node: "pve1", action: "create", drive: "ide2", storage: "local-lvm", warning: null, method: "POST", path: `${NO_DRIVE}/config` } });
    for (const part of ["vm 110 (bare)", "ide2", "local-lvm"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 with ide2 taken it chooses the next free position and says which", async () => {
    pve.configs[110]!.ide2 = ISO;
    const plan = await drive("110", ...LVM, "--dry-run");
    expect(plan.data.plan.drive).toBe("ide0");
    expect(plan.text).toContain("ide0");
    for (const id of ["ide0", "ide1", "ide3"]) pve.configs[110]![id] = ISO;
    expect((await drive("110", ...LVM, "--dry-run")).data.plan.drive).toBe("sata0");
  });

  // SPECSFY: AC-010
  test("AC-010 the plan of a removal shows the drive, the volume that is deleted and that the fields stay", async () => {
    const plan = await drive("100", "--remove", "--dry-run");
    expect(plan.data.plan).toMatchObject({ action: "remove", drive: "ide2", volume: CLOUDINIT, storage: "local-lvm" });
    expect(plan.text).toContain("ide2");
    expect(plan.text).toMatch(new RegExp(`! .*${CLOUDINIT} is deleted.*fields.*stay`));
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 on a running VM the change may wait until it stops", async () => {
    for (const g of pve.guests) g.status = "running";
    expect((await drive("110", ...LVM, "--dry-run")).text).toMatch(/! .*running.*pending/);
    expect((await drive("100", "--remove", "--dry-run")).text).toMatch(/! .*running.*pending/);
  });

  // SPECSFY: AC-011
  test("AC-011 creates the drive, waits for the task and returns the position and the volume", async () => {
    const done = await drive("110", ...LVM, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${NO_DRIVE}/config`, { ide2: "local-lvm:cloudinit" }]]);
    expect(pve.calls.filter((c) => c.includes("/tasks/"))).toHaveLength(2);
    expect(done.data).toMatchObject({ changed: true, exitStatus: "OK", drive: { id: "ide2", volume: "local-lvm:vm-110-cloudinit", storage: "local-lvm" } });
    expect(done.data.upid).toStartWith("UPID:");
    expect(done.text).toContain("local-lvm:vm-110-cloudinit");
  });

  // SPECSFY: AC-011
  test("AC-011 --drive chooses the position", async () => {
    await drive("110", "--storage", "ssd", "--drive", "scsi1", "--yes");
    expect(pve.sent()).toEqual([[`POST ${NO_DRIVE}/config`, { scsi1: "ssd:cloudinit" }]]);
  });

  // SPECSFY: AC-011
  test("AC-011 removes the drive; Proxmox deletes the volume itself", async () => {
    const done = await drive("100", "--remove", "--yes");
    expect(pve.sent()).toEqual([[`POST ${VM}/config`, { delete: "ide2" }]]);
    expect(done.data).toMatchObject({ changed: true, drive: null, destroyed: true });
    expect(pve.configs[100]!.ciuser).toBe("deploy");
  });

  // SPECSFY: AC-011
  test("AC-011 a volume left as an unused disk is deleted next, and only that one", async () => {
    pve = cluster({ leavesUnused: true });
    pve.configs[100]!.unused1 = "local-lvm:vm-100-disk-9";
    const done = await drive("100", "--remove", "--yes");
    expect(pve.sent()).toEqual([[`POST ${VM}/config`, { delete: "ide2" }], [`POST ${VM}/config`, { delete: "unused0" }]]);
    expect(done.data).toMatchObject({ changed: true, destroyed: true });
    expect(done.data.tasks).toHaveLength(2);
  });

  // SPECSFY: AC-011
  test("AC-011 on a running VM it does not say that the volume is gone", async () => {
    pve.guests[0]!.status = "running";
    const done = await drive("100", "--remove", "--yes");
    expect(done.data.destroyed).toBe(false);
    expect(done.text).toMatch(/until the VM stops/);
  });

  // SPECSFY: AC-011
  test("AC-011 a failed task brings the message of Proxmox and the UPID", async () => {
    pve = cluster({ exitstatus: "storage is full" });
    const failed = await drive("110", ...LVM, "--yes");
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toMatch(/storage is full.*UPID:/);
  });

  // SPECSFY: AC-012
  test("AC-012 needs one of --storage and --remove, and not both", async () => {
    await refused(drive("110", "--yes"), /--storage or --remove/);
    await refused(drive("110", ...LVM, "--remove", "--yes"), /--storage or --remove, not both/);
    await refused(drive("100", "--remove", "--drive", "ide2", "--yes"), /--drive.*--storage/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a storage that is not on the node or does not take disks of a VM", async () => {
    await refused(drive("110", "--storage", "nao-existe", "--yes"), /No storage "nao-existe".*local-lvm, ssd/, ExitCode.NOT_FOUND);
    await refused(drive("110", "--storage", "backups", "--yes"), /"backups" does not take VM disks/);
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a taken position and one that is not of a disk", async () => {
    await refused(drive("110", ...LVM, "--drive", "scsi0", "--yes"), /"scsi0" is taken/);
    for (const id of ["net0", "ide4", "sata6", "scsi31", "virtio0"]) await refused(drive("110", ...LVM, "--drive", id, "--yes"), new RegExp(`"${id}" is not a position`));
  });

  // SPECSFY: AC-012
  test("AC-012 refuses a second drive, the removal of none, a container and a run without --yes", async () => {
    await refused(drive("100", ...LVM, "--yes"), /already has a cloud-init drive.*ide2/);
    await refused(drive("110", "--remove", "--yes"), /no cloud-init drive/);
    await refused(drive("200", ...LVM, "--yes"), /200 is a container.*cloud-init/);
    await refused(drive("110", ...LVM), /--yes/);
  });
});

describe("proxmox guest cloudinit regenerate", () => {
  // SPECSFY: AC-013
  test("AC-013 the plan lists the fields that go to the image, and writes nothing", async () => {
    const plan = await cloudinit("regenerate", "100", "--dry-run");
    expect(plan.data.plan).toMatchObject({ vmid: 100, drive: "ide2", pending: ["user", "nameserver"], method: "PUT", path: `${VM}/cloudinit` });
    expect(plan.text).toContain("user, nameserver");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 makes the image again", async () => {
    const done = await cloudinit("regenerate", "100", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${VM}/cloudinit`, {}]]);
    expect(done.data).toMatchObject({ changed: true, hadPending: true });
    expect(done.text).toMatch(/Regenerated.*user, nameserver/);
  });

  // SPECSFY: AC-013
  test("AC-013 without a pending change it makes it anyway and says so", async () => {
    pve.pending = [{ key: "ciuser", value: "deploy" }];
    const done = await cloudinit("regenerate", "100", "--yes");
    expect(pve.writes()).toHaveLength(1);
    expect(done.data.hadPending).toBe(false);
    expect(done.text).toMatch(/no pending change/);
  });
});

describe("proxmox guest cloudinit dump", () => {
  // SPECSFY: AC-014
  test("AC-014 brings the user data, which is the default type", async () => {
    for (const argv of [["100", "--type", "user"], ["100"]]) {
      const dump = await cloudinit("dump", ...argv);
      expect(pve.calls.at(-1)).toBe(`GET ${VM}/cloudinit/dump?type=user`);
      expect(dump.data).toMatchObject({ connection: "casa", vmid: 100, type: "user" });
      expect(dump.text).toContain("hostname: web");
    }
  });

  // SPECSFY: AC-014
  test("AC-014 reads the network and the metadata", async () => {
    for (const type of ["network", "meta"]) {
      const dump = await cloudinit("dump", "100", "--type", type);
      expect(pve.calls.at(-1)).toBe(`GET ${VM}/cloudinit/dump?type=${type}`);
      expect(dump.data).toMatchObject({ type, text: pve.dump[type] });
    }
  });

  // SPECSFY: AC-014
  test("AC-014 the password comes out masked, in text and in JSON", async () => {
    for (const argv of [["100"], ["100", "--json"]]) {
      const dump = await cloudinit("dump", ...argv);
      expect(dump.data.text).toBe("#cloud-config\nhostname: web\nuser: deploy\npassword: (oculta)\nchpasswd:\n  expire: False\n");
      expect(`${JSON.stringify(dump.data)}${dump.text}`).not.toContain("FAKEHASH");
    }
  });

  // SPECSFY: AC-014
  test("AC-014 maskSecrets covers every way to write a password and leaves the rest", () => {
    const cases: Array<[string, string]> = [
      ["password: X1", "password: (oculta)"],
      ["  passwd: X1", "  password: (oculta)"],
      ["  - hashed_passwd: X1", "  - password: (oculta)"],
      ["    \"plain_text_passwd\": 'X1'", "    password: (oculta)"],
      ["password: |\n  X1\n  X2\nuser: a", "password: (oculta)\nuser: a"],
      ["password: >-\n  X1\n\n  X2\nuser: a", "password: (oculta)\nuser: a"],
      ["users:\n  - { name: a, passwd: X1 }", "users:\n  - { name: a, password: (oculta)"],
      ["chpasswd:\n  list: |\n    root:X1\n    a:X2\n  expire: False", "chpasswd:\n  password: (oculta)\n  expire: False"],
      ["chpasswd:\n  list:\n  - root:X1\n  - a:X2\n  expire: False", "chpasswd:\n  password: (oculta)\n  expire: False"],
      ["chpasswd: { list: 'root:X1', expire: False }", "password: (oculta)"],
      ["chpasswd:\r\n  list: |\r\n    root:X1\r\nuser: a", "chpasswd:\n  password: (oculta)\nuser: a"],
    ];
    for (const [text, masked] of cases) {
      expect(maskSecrets(text)).toBe(masked);
      expect(maskSecrets(maskSecrets(text))).toBe(masked);
    }
    const plain = "chpasswd:\n  expire: False\nlock_passwd: true\nssh_pwauth: false\npackages:\n  list: a\nssh_authorized_keys:\n  - ssh-ed25519 AAAA a@b\n";
    expect(maskSecrets(plain)).toBe(plain);
  });

  // SPECSFY: AC-015
  test("AC-015 regenerate refuses a VM without the drive, a container and a guest that does not exist", async () => {
    await refused(cloudinit("regenerate", "110", "--yes"), /no cloud-init drive/);
    await refused(cloudinit("regenerate", "200", "--yes"), /200 is a container.*cloud-init/);
    await refused(cloudinit("regenerate", "999", "--yes"), /No VM or container 999/, ExitCode.NOT_FOUND);
    await refused(cloudinit("regenerate", "100"), /--yes/);
  });

  // SPECSFY: AC-015
  test("AC-015 dump refuses another type and a container", async () => {
    await refused(cloudinit("dump", "100", "--type", "vendor"), /user, network, meta/);
    await refused(cloudinit("dump", "200"), /200 is a container.*cloud-init/);
  });

  // SPECSFY: AC-015
  test("AC-015 a refusal of Proxmox is a permission denied with its message", async () => {
    pve.fail[`PUT ${VM}/cloudinit`] = { status: 403, message: "Permission check failed (/vms/100, VM.Config.Cloudinit)" };
    const failed = await cloudinit("regenerate", "100", "--yes");
    expect(failed.code).toBe(ExitCode.PERMISSION);
    expect(failed.text).toContain("Permission check failed (/vms/100, VM.Config.Cloudinit)");
  });
});
