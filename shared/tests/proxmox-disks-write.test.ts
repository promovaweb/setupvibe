/**
 * Writes on the physical disks of a Proxmox node: GPT, wipe, pools of the four
 * kinds and their protections, through the commands and the real parser, over a
 * fake API and a fake pvesh (spec 0105, AC-005 to AC-011).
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

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

type Row = Record<string, any>;
const TB = 1_000_000_000_000;
const UPID = "UPID:pve1:0001:0002:0003:disks:sdb:root@pam:";

const disk = (letter: string, more: Row = {}): Row => ({ devpath: `/dev/sd${letter}`, serial: `SN-${letter.toUpperCase()}`, model: "WD Red", vendor: "ATA", wwn: `0x5000${letter}`, size: TB, type: "hdd", gpt: 0, health: "PASSED", wearout: "N/A", osdid: -1, ...more });
const part = (letter: string, n: number, used?: string, more: Row = {}): Row => ({ devpath: `/dev/sd${letter}${n}`, parent: `/dev/sd${letter}`, type: "partition", size: 1000, gpt: 1, osdid: -1, ...(used ? { used } : {}), ...more });

/**
 * sda is of the system, sdb to sdf are free, sdg has leftovers, sdh is the
 * volume group `dados`, sdi the pool `tank`, sdj is mounted and sdk has a GPT.
 */
function cluster() {
  const self = {
    disks: [
      disk("a", { used: "partitions", gpt: 1 }), part("a", 1, "BIOS boot"), part("a", 2, "EFI"), part("a", 3, "LVM"),
      ...["b", "c", "d", "e", "f"].map((l) => disk(l)),
      disk("g", { used: "partitions", gpt: 1 }), part("g", 1, "ntfs"), part("g", 2),
      disk("h", { used: "LVM" }),
      disk("i", { used: "partitions", gpt: 1 }), part("i", 1, "ZFS"), part("i", 9, "ZFS reserved"),
      disk("j", { used: "partitions", gpt: 1 }), part("j", 1, "ext4", { mounted: 1 }),
      disk("k", { gpt: 1 }),
    ] as Row[],
    lvm: [
      { name: "pve", size: 900, free: 100, lvcount: 3, children: [{ name: "/dev/sda3", size: 900, free: 100 }] },
      { name: "dados", size: 1000, free: 10, lvcount: 1, children: [{ name: "/dev/sdh", size: 1000, free: 10 }] },
    ] as Row[],
    thin: [{ lv: "data", vg: "pve", lv_size: 700, used: 200 }] as Row[],
    zfs: [{ name: "tank", size: 2000, alloc: 500, free: 1500, health: "ONLINE" }] as Row[],
    zpool: { name: "tank", state: "ONLINE", errors: "No known data errors", children: [{ name: "tank", state: "ONLINE", children: [{ name: "/dev/sdi1", state: "ONLINE", leaf: 1 }] }] } as Row,
    directories: [] as Row[],
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images", nodes: "pve1" },
      { storage: "dados", type: "lvm", vgname: "dados", content: "images", nodes: "pve1" },
    ] as Row[],
    content: {} as Record<string, Row[]>,
    guests: [{ vmid: 100, type: "qemu", name: "web", status: "stopped", node: "pve1" }] as Row[],
    configs: { 100: { scsi0: "local-lvm:vm-100-disk-0,size=8G" } } as Record<string, Row>,
    permissions: { "/vms": { "VM.Audit": 1 }, "/storage": { "Datastore.Audit": 1 } } as Row,
    exitstatus: "OK",
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Row }>,
    /** Called before each read of the disks, with how many there were. */
    onList: undefined as ((reads: number) => void) | undefined,
    reads: 0,
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method !== "GET") return ok(UPID);
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
      if (path === "/storage") return ok(self.storages);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/access/permissions") return ok({ [form.path]: self.permissions[form.path] ?? {} });
      if (path.includes("/tasks/")) return ok({ status: "stopped", exitstatus: self.exitstatus });
      const vmid = path.match(/\/(?:qemu|lxc)\/(\d+)\/config$/)?.[1];
      if (vmid) return ok(self.configs[vmid] ?? {});
      const name = path.match(/^\/nodes\/pve1\/storage\/([^/]+)\/content$/)?.[1];
      if (name) return ok(self.content[name] ?? []);
      const rest = path.replace("/nodes/pve1/", "");
      if (rest === "storage") return ok(self.storages.map((s) => ({ storage: s.storage, active: 1, enabled: 1, total: 10, used: 1, avail: 9 })));
      if (rest === "disks/list") {
        self.onList?.(++self.reads);
        return ok(self.disks);
      }
      if (rest === "disks/lvm") return ok({ children: self.lvm });
      if (rest === "disks/lvmthin") return ok(self.thin);
      if (rest === "disks/zfs") return ok(self.zfs);
      if (rest === "disks/zfs/tank") return ok(self.zpool);
      if (rest === "disks/directory") return ok(self.directories);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}
const diskAt = (letter: string) => pve.disks.find((d) => d.devpath === `/dev/sd${letter}`)!;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-disks-write-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  addConnection({ name: "no", local: true }, { db, which: () => true });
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

const METHODS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox disk <argv>`, from the parser to the result. */
async function on(connection: "casa" | "no", argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true, clock: () => 0, sleep: async () => {},
    run: async (command) => {
      const [, verb, path, ...rest] = command;
      const form: Row = {};
      for (let i = 0; i < rest.length; i += 2) if (rest[i] !== "--output-format") form[rest[i]!.replace(/^--?/, "")] = rest[i + 1];
      const body = (await fake.handle(METHODS[verb!]!, path!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["disk", ...argv, "--connection", connection]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const api = (...argv: string[]) => on("casa", [...argv, "--node", "pve1"]);
const local = (...argv: string[]) => on("no", [...argv, "--node", "pve1"]);

/** Refused with the message and without a write. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE, connection: "casa" | "no" = "casa") {
  const r = await on(connection, [...argv, "--node", "pve1"]);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toEqual([]);
  return r;
}

const create = (name: string, kind: string, ...more: string[]) => ["pool", "create", name, "--kind", kind, ...more];
const devices = (letters: string) => [...letters].flatMap((l) => ["--device", `/dev/sd${l}`]);

describe("proxmox disk init", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan identifies the disk and sends nothing", async () => {
    const r = await api("init", "/dev/sdb", "--dry-run");
    expect(r.data.plan.disk).toMatchObject({ path: "/dev/sdb", model: "WD Red", serial: "SN-B", sizeBytes: TB, unused: true });
    for (const part of ["/dev/sdb", "WD Red", "SN-B", "POST /nodes/pve1/disks/initgpt"]) expect(r.text).toContain(part);
    expect(pve.sent()).toEqual([]);
    await refused(["init", "/dev/sdb"], /WD Red.*SN-B.*needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 sends the GPT with --yes and follows the task", async () => {
    const r = await api("init", "/dev/sdb", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/disks/initgpt", { disk: "/dev/sdb" }]]);
    expect(r.data).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK" });
    pve.exitstatus = "sgdisk failed";
    expect(await api("init", "/dev/sdc", "--yes")).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringContaining("sgdisk failed") });
  });

  // SPECSFY: AC-005
  test("AC-005 a disk with a GPT is already initialized, and one in use is refused with its use", async () => {
    await refused(["init", "/dev/sdk", "--yes"], /already initialized/);
    await refused(["init", "/dev/sdh", "--yes"], /in use.*LVM/);
    await refused(["init", "/dev/sda", "--yes"], /disk of the system/);
    diskAt("b").used = "something new";
    await refused(["init", "/dev/sdb", "--yes"], /in use.*something new/);
  });

  // SPECSFY: AC-005
  test("AC-005 a disk that changed between the plan and the write is refused", async () => {
    pve.onList = (reads) => { if (reads === 2) diskAt("b").serial = "OTHER"; };
    await refused(["init", "/dev/sdb", "--yes"], /\/dev\/sdb.*changed.*SN-B.*OTHER/);
    pve = cluster();
    pve.onList = (reads) => { if (reads === 2) diskAt("b").size = 5; };
    await refused(["init", "/dev/sdb", "--yes"], /changed/);
    pve = cluster();
    pve.onList = (reads) => { if (reads === 2) diskAt("b").used = "ext4"; };
    await refused(["init", "/dev/sdb", "--yes"], /in use/);
  });
});

describe("proxmox disk wipe", () => {
  // SPECSFY: AC-006
  test("AC-006 the plan shows the partitions and what they have, and that the data is lost", async () => {
    const r = await local("wipe", "/dev/sdg", "--dry-run");
    expect(r.data.plan.disk).toMatchObject({ serial: "SN-G", sizeBytes: TB, partitions: [{ path: "/dev/sdg1", used: "ntfs" }, { path: "/dev/sdg2", used: null }] });
    expect(r.text).toContain("/dev/sdg1");
    expect(r.text).toContain("ntfs");
    expect(r.text).toMatch(/! .*data.*lost/i);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 --confirm with the path sends it and follows the task; --yes alone does not", async () => {
    await refused(["wipe", "/dev/sdg", "--yes"], /SN-G.*--confirm \/dev\/sdg/, ExitCode.USAGE, "no");
    await refused(["wipe", "/dev/sdg", "--confirm", "/dev/sdb"], /--confirm \/dev\/sdg/, ExitCode.USAGE, "no");
    const r = await local("wipe", "/dev/sdg", "--confirm", "/dev/sdg");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /nodes/pve1/disks/wipedisk", { disk: "/dev/sdg" }]]);
    expect(r.data).toMatchObject({ changed: true, upid: UPID, exitStatus: "OK" });
  });

  // SPECSFY: AC-006
  test("AC-006 Proxmox takes a wipe from no token: the API shows the plan and refuses the rest", async () => {
    const plan = await api("wipe", "/dev/sdg", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.text).toMatch(/Not from here .*root@pam/);
    await refused(["wipe", "/dev/sdg", "--confirm", "/dev/sdg"], /only root@pam.*API token/);
  });

  // SPECSFY: AC-006
  test.each([
    ["a", /disk of the system/],
    ["h", /volume group dados.*remove.*first/i],
    ["i", /pool tank.*remove.*first/i],
    ["j", /mounted/],
  ])("AC-006 the disk sd%s is never wiped while it has an owner", async (letter, message) => {
    await refused(["wipe", `/dev/sd${letter}`, "--confirm", `/dev/sd${letter}`], message, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-006
  test("AC-006 RAID, Ceph, device mapper and what is not recognized are owners too", async () => {
    for (const [more, message] of [[{ used: "linux_raid_member" }, /RAID/], [{ osdid: 3, used: "LVM" }, /Ceph/], [{ used: "Device Mapper" }, /device mapper/i], [{ used: "novelty" }, /novelty/], [{ used: "partitions" }, /in use/]] as const) {
      pve.disks = [disk("a", { used: "partitions" }), part("a", 1, "EFI"), disk("b", more)];
      await refused(["wipe", "/dev/sdb", "--confirm", "/dev/sdb"], message, ExitCode.USAGE, "no");
    }
  });

  // SPECSFY: AC-006
  test("AC-006 the rest of an old pool is wiped, unless the pools could not all be read", async () => {
    Object.assign(diskAt("b"), { used: "ZFS" });
    Object.assign(diskAt("c"), { used: "LVM" });
    for (const path of ["/dev/sdb", "/dev/sdc"]) expect((await local("wipe", path, "--dry-run")).code).toBe(0);
    pve.zpool.children[0].children[0].name = "/dev/disk/by-id/something-else";
    await refused(["wipe", "/dev/sdb", "--confirm", "/dev/sdb"], /ZFS/, ExitCode.USAGE, "no");
    pve.fail["GET /nodes/pve1/disks/lvm"] = { status: 500, message: "vgs failed" };
    await refused(["wipe", "/dev/sdc", "--confirm", "/dev/sdc"], /LVM/, ExitCode.USAGE, "no");
  });

  // SPECSFY: AC-006
  test("AC-006 a disk given whole to a machine is of that machine", async () => {
    pve.configs[100]!.scsi1 = "/dev/disk/by-id/ata-WDC_WD10_SN-G,size=1T";
    await refused(["wipe", "/dev/sdg", "--confirm", "/dev/sdg"], /vm 100 \(web\)/, ExitCode.USAGE, "no");
    pve.configs[100]!.scsi1 = "/dev/sdb";
    await refused(["init", "/dev/sdb", "--yes"], /vm 100 \(web\)/);
  });
});

describe("--expect-serial", () => {
  const mirror = create("fast", "zfs", ...devices("bc"), "--raid", "mirror");

  // SPECSFY: AC-005
  test("AC-005 the plan has the serial numbers to send back, and with them each write runs", async () => {
    expect((await api("init", "/dev/sdb", "--dry-run")).data.plan.expectSerial).toBe("SN-B");
    expect((await local("wipe", "/dev/sdg", "--dry-run")).data.plan.expectSerial).toBe("SN-G");
    expect((await api(...mirror, "--dry-run")).data.plan.expectSerial).toEqual(["SN-B", "SN-C"]);
    expect((await api("init", "/dev/sdb", "--expect-serial", "SN-B", "--yes")).code).toBe(0);
    expect((await local("wipe", "/dev/sdg", "--expect-serial", "SN-G", "--confirm", "/dev/sdg")).code).toBe(0);
    expect((await api(...mirror, "--expect-serial", "SN-B", "--expect-serial", "SN-C", "--yes")).code).toBe(0);
    expect(pve.sent().map(([line]) => line)).toEqual(["POST /nodes/pve1/disks/initgpt", "PUT /nodes/pve1/disks/wipedisk", "POST /nodes/pve1/disks/zfs"]);
  });

  // SPECSFY: AC-005
  test("AC-005 another serial number is refused with the expected one and the one found, in the plan and in the run", async () => {
    for (const end of ["--dry-run", "--yes"]) {
      await refused(["init", "/dev/sdb", "--expect-serial", "OLD-1", end], /\/dev\/sdb.*expected.*OLD-1.*found.*SN-B/);
      // In the order of --device: the same two, exchanged, are not the same.
      await refused([...mirror, "--expect-serial", "SN-C", "--expect-serial", "SN-B", end], /\/dev\/sdb.*expected.*SN-C.*found.*SN-B/);
      await refused([...mirror, "--expect-serial", "SN-B", "--expect-serial", "OLD-1", end], /\/dev\/sdc.*expected.*OLD-1.*found.*SN-C/);
    }
    await refused(["wipe", "/dev/sdg", "--expect-serial", "OLD-1", "--confirm", "/dev/sdg"], /\/dev\/sdg.*expected.*OLD-1.*found.*SN-G/, ExitCode.USAGE, "no");
    // The disk is another one only at the read of the write.
    pve.onList = (reads) => { if (reads === 2) diskAt("b").serial = "OTHER"; };
    pve.reads = 0;
    await refused(["init", "/dev/sdb", "--expect-serial", "SN-B", "--yes"], /expected.*SN-B.*found.*OTHER/);
  });

  // SPECSFY: AC-005
  test("AC-005 a disk without a serial number is refused with the reason, and without the option it goes on as before", async () => {
    for (const serial of [undefined, "", "unknown"]) {
      diskAt("b").serial = serial;
      expect((await api("init", "/dev/sdb", "--dry-run")).data.plan.expectSerial).toBeNull();
      expect((await api(...mirror, "--dry-run")).data.plan.expectSerial).toBeNull();
      await refused(["init", "/dev/sdb", "--expect-serial", "SN-B", "--yes"], /\/dev\/sdb.*does not report a serial number.*SN-B/);
      await refused([...mirror, "--expect-serial", "SN-B", "--expect-serial", "SN-C", "--yes"], /\/dev\/sdb.*does not report a serial number/);
      // Not even the word that stands for none.
      await refused(["init", "/dev/sdb", "--expect-serial", "unknown", "--yes"], /does not report a serial number/);
    }
    expect((await api("init", "/dev/sdb", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-005
  test("AC-005 a number for each disk is needed, and an empty one is refused before any request", async () => {
    for (const argv of [["init", "/dev/sdb", "--expect-serial=", "--yes"], ["init", "/dev/sdb", "--expect-serial", " ", "--yes"], [...mirror, "--expect-serial", "SN-B", "--expect-serial=", "--yes"]]) await refused(argv, /--expect-serial.*empty/);
    await refused([...mirror, "--expect-serial", "SN-B", "--yes"], /2 disks.*1 came/);
    await refused(["init", "/dev/sdb", "--expect-serial", "SN-A", "--expect-serial", "SN-B", "--yes"], /1 disk.*2 came/);
    expect(pve.calls).toEqual([]);
  });
});

describe("proxmox disk pool create", () => {
  // SPECSFY: AC-007
  test("AC-007 the plan of an LVM has the kind, the name, the disk and the storage", async () => {
    const r = await api(...create("fotos", "lvm", ...devices("b")), "--dry-run");
    expect(r.data.plan).toMatchObject({ kind: "lvm", name: "fotos", addStorage: true, disks: [{ path: "/dev/sdb", serial: "SN-B", sizeBytes: TB }] });
    for (const part of ["fotos", "lvm", "/dev/sdb", "SN-B", "WD Red", "POST /nodes/pve1/disks/lvm"]) expect(r.text).toContain(part);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 sends the LVM and the LVM-thin and follows the task", async () => {
    const r = await api(...create("fotos", "lvm", ...devices("b")), "--yes");
    expect(r).toMatchObject({ code: 0, data: { changed: true, upid: UPID } });
    await api(...create("thin1", "lvmthin", ...devices("c")), "--yes");
    expect(pve.sent()).toEqual([
      ["POST /nodes/pve1/disks/lvm", { name: "fotos", device: "/dev/sdb", add_storage: "1" }],
      ["POST /nodes/pve1/disks/lvmthin", { name: "thin1", device: "/dev/sdc", add_storage: "1" }],
    ]);
  });

  // SPECSFY: AC-007
  test("AC-007 --no-storage registers none", async () => {
    const argv = create("fotos", "lvm", ...devices("b"), "--no-storage");
    expect((await api(...argv, "--dry-run")).data.plan.addStorage).toBe(false);
    await api(...argv, "--yes");
    expect(pve.sent()).toEqual([["POST /nodes/pve1/disks/lvm", { name: "fotos", device: "/dev/sdb", add_storage: "0" }]]);
  });

  // SPECSFY: AC-008
  test("AC-008 the plan of a ZFS mirror has level, disks, estimate, compression and ashift", async () => {
    const r = await api(...create("fast", "zfs", ...devices("bc"), "--raid", "mirror"), "--dry-run");
    expect(r.data.plan).toMatchObject({ raid: "mirror", ashift: 12, compression: "on", estimatedBytes: TB, disks: [{ serial: "SN-B" }, { serial: "SN-C" }] });
    expect(r.text).toMatch(/mirror/);
    expect(r.text).toMatch(/estimate/i);
  });

  // SPECSFY: AC-008
  test("AC-008 sends every disk and the options of ZFS", async () => {
    await api(...create("fast", "zfs", ...devices("bc"), "--raid", "mirror"), "--yes");
    await api(...create("solo", "zfs", ...devices("d"), "--compression", "zstd", "--ashift", "13"), "--yes");
    expect(pve.sent()).toEqual([
      ["POST /nodes/pve1/disks/zfs", { name: "fast", devices: "/dev/sdb,/dev/sdc", raidlevel: "mirror", ashift: "12", compression: "on", add_storage: "1" }],
      ["POST /nodes/pve1/disks/zfs", { name: "solo", devices: "/dev/sdd", raidlevel: "single", ashift: "13", compression: "zstd", add_storage: "1" }],
    ]);
  });

  // SPECSFY: AC-008
  test.each([
    ["single", "bc", /one disk/], ["mirror", "b", /2 disks or more/], ["raid10", "bc", /4 disks or more/], ["raid10", "bcdef", /pairs/],
    ["raidz", "bc", /3 disks or more/], ["raidz2", "bcd", /4 disks or more/], ["raidz3", "bcde", /5 disks or more/],
  ])("AC-008 %s with the disks %s is refused", async (raid, letters, message) => {
    await refused([...create("fast", "zfs", ...devices(letters), "--raid", raid), "--yes"], message);
  });

  // SPECSFY: AC-008
  test("AC-008 the estimate of each level, and the warning when the sizes differ", async () => {
    diskAt("c").size = TB / 2;
    const estimate = async (raid: string, letters: string) => (await api(...create("fast", "zfs", ...devices(letters), "--raid", raid), "--dry-run")).data.plan.estimatedBytes / TB;
    expect([await estimate("single", "b"), await estimate("mirror", "bc"), await estimate("raid10", "bcde"), await estimate("raidz", "bde"), await estimate("raidz2", "bdef"), await estimate("raidz3", "bcdef")]).toEqual([1, 0.5, 1.5, 2, 2, 1]);
    expect((await api(...create("fast", "zfs", ...devices("bc"), "--raid", "mirror"), "--dry-run")).text).toMatch(/! .*smallest/);
    expect((await api(...create("fast", "zfs", ...devices("bd"), "--raid", "mirror"), "--dry-run")).data.plan.warning ?? "").not.toMatch(/smallest/);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan of a directory has the file system and the mount point", async () => {
    const r = await api(...create("backups", "directory", ...devices("b")), "--dry-run");
    expect(r.data.plan).toMatchObject({ filesystem: "ext4", mountPoint: "/mnt/pve/backups" });
    expect(r.text).toContain("/mnt/pve/backups");
    expect(r.text).toContain("ext4");
  });

  // SPECSFY: AC-009
  test("AC-009 sends the directory with ext4 when nothing is said", async () => {
    expect((await api(...create("backups", "directory", ...devices("b")), "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/disks/directory", { name: "backups", device: "/dev/sdb", filesystem: "ext4", add_storage: "1" }]]);
  });

  // SPECSFY: AC-009
  test("AC-009 and with xfs", async () => {
    await api(...create("backups", "directory", ...devices("b"), "--filesystem", "xfs"), "--yes");
    expect(pve.sent()[0]![1]).toMatchObject({ filesystem: "xfs" });
  });
});

describe("proxmox disk pool remove", () => {
  const REMOVE = ["pool", "remove", "dados", "--kind", "lvm"];

  // SPECSFY: AC-010
  test("AC-010 the plan has the disks, the storage and what is lost", async () => {
    const r = await api(...REMOVE, "--dry-run");
    expect(r.data.plan).toMatchObject({ name: "dados", disks: [{ path: "/dev/sdh", serial: "SN-H" }], storages: [{ name: "dados" }], guests: [] });
    expect(r.text).toContain("SN-H");
    expect(r.text).toMatch(/! .*lost/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 --confirm-name sends it; --yes alone and another name do not", async () => {
    await refused([...REMOVE, "--yes"], /--confirm-name dados/);
    await refused([...REMOVE, "--confirm-name", "tank", "--yes"], /--confirm-name dados/);
    const r = await api(...REMOVE, "--confirm-name", "dados");
    expect(r).toMatchObject({ code: 0, data: { changed: true, upid: UPID } });
    expect(pve.sent()).toEqual([["DELETE /nodes/pve1/disks/lvm/dados", {}]]);
  });

  // SPECSFY: AC-010
  test("AC-010 --cleanup-config and --cleanup-disks go along, and the plan says the disks become empty", async () => {
    const argv = [...REMOVE, "--cleanup-config", "--cleanup-disks"];
    expect((await api(...argv, "--dry-run")).text).toMatch(/! .*\/dev\/sdh.*empty/);
    await api(...argv, "--confirm-name", "dados");
    expect(pve.sent()).toEqual([["DELETE /nodes/pve1/disks/lvm/dados", { "cleanup-config": "1", "cleanup-disks": "1" }]]);
  });

  // SPECSFY: AC-010
  test("AC-010 a pool with the disk of a machine is refused with any option", async () => {
    const all = [...REMOVE, "--confirm-name", "dados", "--yes", "--cleanup-config", "--cleanup-disks"];
    pve.configs[100] = { unused0: "dados:vm-100-disk-1" };
    await refused(all, /vm 100 \(web\)/);
    await refused([...REMOVE, "--dry-run"], /vm 100 \(web\)/);
    // The disk of a snapshot is in no present configuration.
    pve.configs[100] = {};
    pve.content.dados = [{ volid: "dados:vm-100-disk-0", content: "images", vmid: "100" }];
    await refused(all, /vm 100 \(web\)/);
    pve.content = {};
    pve.configs[100] = { scsi1: "/dev/dados/raw" };
    await refused(all, /vm 100 \(web\)/);
  });

  // SPECSFY: AC-010
  test("AC-010 what the token cannot see does not count as free", async () => {
    const all = [...REMOVE, "--confirm-name", "dados"];
    pve.content.dados = [{ volid: "dados:vm-105-disk-0", content: "images", vmid: 105 }];
    pve.permissions["/vms"] = {};
    await refused(all, /VM\.Audit/);
    pve.permissions = { "/vms": { "VM.Audit": 1 } };
    await refused(all, /Datastore\.Audit/);
    pve.permissions = cluster().permissions;
    pve.fail["GET /nodes/pve1/qemu/100/config"] = { status: 500, message: "broken" };
    await refused(all, /100.*could not be read/);
  });

  // SPECSFY: AC-010
  test("AC-010 an LVM-thin goes with its volume group, asked for when the name is in two", async () => {
    pve.thin.push({ lv: "dados", vg: "dados", lv_size: 1, used: 0 });
    await refused(["pool", "remove", "dados", "--confirm-name", "dados"], /--kind/);
    const thin = ["pool", "remove", "dados", "--kind", "lvmthin", "--confirm-name", "dados"];
    await api(...thin);
    expect(pve.sent()).toEqual([["DELETE /nodes/pve1/disks/lvmthin/dados", { "volume-group": "dados" }]]);
    pve.calls = [];
    pve.disks.push(disk("m", { used: "LVM" }));
    pve.lvm.push({ name: "other", size: 1, free: 0, children: [{ name: "/dev/sdm" }] });
    pve.thin.push({ lv: "dados", vg: "other", lv_size: 1, used: 0 });
    await refused(thin, /--volume-group.*dados, other/);
    await api(...thin, "--volume-group", "other");
    expect(pve.sent()[0]![1]).toEqual({ "volume-group": "other" });
  });

  // SPECSFY: AC-010
  test("AC-010 the pool of the system is never removed, and one that changed is refused", async () => {
    await refused(["pool", "remove", "pve", "--kind", "lvm", "--confirm-name", "pve"], /of the system/);
    await refused(["pool", "remove", "data", "--kind", "lvmthin", "--confirm-name", "data"], /of the system/);
    pve.onList = (reads) => { if (reads === 2) diskAt("h").serial = "OTHER"; };
    await refused([...REMOVE, "--confirm-name", "dados"], /changed/);
  });
});

describe("values the writes refuse", () => {
  // SPECSFY: AC-011
  test.each([
    [["init", "/dev/sdz"], /no disk "\/dev\/sdz"/i, ExitCode.NOT_FOUND],
    [["init", "/dev/sda1"], /partition/, ExitCode.USAGE],
    [create("fast", "lvm"), /--device/, ExitCode.USAGE],
    [create("fast", "lvm", "--device", "/dev/sda"), /disk of the system/, ExitCode.USAGE],
    [create("fast", "lvm", "--device", "/dev/sdj"), /in use/, ExitCode.USAGE],
    [create("da/dos", "lvm", "--device", "/dev/sdb"), /Invalid name "da\/dos"/, ExitCode.USAGE],
    [create("mirror1", "zfs", "--device", "/dev/sdb"), /ZFS keeps/, ExitCode.USAGE],
    [create("tank", "lvm", "--device", "/dev/sdb"), /already.*tank/i, ExitCode.USAGE],
    [create("local", "lvm", "--device", "/dev/sdb"), /already.*local/i, ExitCode.USAGE],
    [create("fast", "zfs", "--device", "/dev/sdb", "--raid", "raid5"), /raid.*single, mirror, raid10, raidz, raidz2, raidz3/, ExitCode.USAGE],
    [create("fast", "zfs", "--device", "/dev/sdb", "--device", "/dev/sdb", "--raid", "mirror"), /twice/, ExitCode.USAGE],
    [create("fast", "zfs", "--device", "/dev/sdb", "--ashift", "20"), /ashift.*9 to 16/, ExitCode.USAGE],
    [create("fast", "directory", "--device", "/dev/sdb", "--filesystem", "ntfs"), /filesystem.*ext4, xfs/, ExitCode.USAGE],
    [create("fast", "lvm", "--device", "/dev/sdb", "--device", "/dev/sdc"), /LVM takes one disk/, ExitCode.USAGE],
    [create("fast", "lvm", "--device", "/dev/sdb", "--raid", "mirror"), /--raid.*zfs/, ExitCode.USAGE],
    [["pool", "create", "fast", "--device", "/dev/sdb"], /--kind/, ExitCode.USAGE],
    [create("fast", "zfs", "--device", "/dev/sdb", "--device", "/dev/sdc"), /--raid/, ExitCode.USAGE],
    [["pool", "remove", "nada", "--confirm-name", "nada"], /no pool "nada"/i, ExitCode.NOT_FOUND],
  ] as Array<[string[], RegExp, ExitCode]>)("AC-011 %j is refused before any write", async (argv, message, code) => {
    await refused(argv[1] === "remove" ? argv : [...argv, "--yes"], message, code);
  });

  // SPECSFY: AC-011
  test("AC-011 --node is asked for when there is more than one", async () => {
    const r = await on("casa", ["init", "/dev/sdb", "--yes"]);
    expect(r).toMatchObject({ code: ExitCode.USAGE, text: expect.stringMatching(/--node.*pve1, pve2/) });
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 the refusal of Proxmox comes whole, without secrets and with the privilege", async () => {
    pve.fail["POST /nodes/pve1/disks/lvm"] = { status: 500, message: "device /dev/sdb is busy, password=Hunter2" };
    const r = await api(...create("fotos", "lvm", ...devices("b")), "--yes");
    expect(r.text).toContain("device /dev/sdb is busy");
    expect(r.all).not.toContain("Hunter2");
    pve.fail["POST /nodes/pve1/disks/lvm"] = { status: 403, message: "Permission check failed" };
    const denied = await api(...create("fotos", "lvm", ...devices("b")), "--yes");
    expect(denied).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringMatching(/Sys\.Modify.*Datastore\.Allocate/) });
  });
});
