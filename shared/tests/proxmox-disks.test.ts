/**
 * Physical disks of a Proxmox node, SMART and pools: lists, details and
 * refusals, through the commands and the real parser, over a fake API (spec
 * 0105, AC-001 to AC-004).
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
const TB = 1_000_204_886_016;

const disk = (devpath: string, serial: string, more: Row = {}): Row => ({ devpath, serial, model: `Model ${serial}`, vendor: "ATA", wwn: "unknown", size: TB, type: "ssd", gpt: 0, health: "PASSED", wearout: 97, osdid: -1, ...more });
const part = (parent: string, n: number | string, used?: string, more: Row = {}): Row => ({ devpath: `${parent}${n}`, parent, type: "partition", size: 500_000_000, gpt: 1, osdid: -1, ...(used ? { used } : {}), ...more });

/** Two online nodes and one offline. Text and numbers come mixed, as Perl sends them. */
function cluster() {
  const self = {
    disks: {
      pve1: [
        disk("/dev/sda", "SYS1", { used: "partitions", gpt: 1, wearout: "88" }), part("/dev/sda", 1, "BIOS boot"), part("/dev/sda", 2, "EFI", { mounted: 1 }), part("/dev/sda", 3, "LVM"),
        disk("/dev/sdb", "FREE1", { size: String(TB), type: "hdd", wearout: "N/A" }),
        disk("/dev/sdc", "ZFSA", { used: "partitions", gpt: 1, health: "FAILED!", by_id_link: "/dev/disk/by-id/ata-Model_ZFSA" }), part("/dev/sdc", 1, "ZFS"), part("/dev/sdc", 9, "ZFS reserved"),
        disk("/dev/sdd", "ZFSB", { used: "partitions", gpt: 1, wearout: 4 }), part("/dev/sdd", 1, "ZFS"), part("/dev/sdd", 9, "ZFS reserved"),
        disk("/dev/sde", "THIN", { used: "LVM" }),
        disk("/dev/sdf", "DIR1", { used: "partitions", gpt: 1 }), part("/dev/sdf", 1, "ext4", { mounted: 1 }),
        disk("/dev/sdg", "unknown", { type: "usb", health: "UNKNOWN", wearout: "N/A", used: "surprise" }),
        disk("/dev/nvme0n1", "NVME", { type: "nvme", wearout: 99.5 }),
      ],
      pve2: [disk("/dev/sda", "SYS2", { used: "partitions", gpt: 1 }), part("/dev/sda", 1, "EFI"), disk("/dev/sdb", "FREE2")],
    } as Record<string, Row[]>,
    smart: {
      "/dev/sda": { health: "PASSED", type: "ata", attributes: [{ id: "  5", name: "Reallocated_Sector_Ct", flags: "PO--CK", value: 100, normalized: 100, worst: 99, threshold: 10, fail: "-", raw: "0" }] },
      "/dev/nvme0n1": { health: "PASSED", type: "text", text: "Critical Warning: 0x00\nPercentage Used: 0.5%\n", wearout: 99.5 },
      "/dev/sdg": { health: "UNKNOWN" },
    } as Record<string, Row>,
    lvm: {
      pve1: [
        { name: "pve", size: 900, free: 100, lvcount: 3, leaf: 0, children: [{ name: "/dev/sda3", size: 900, free: 100, leaf: 1 }] },
        { name: "fast", size: "1000", free: "10", lvcount: 1, leaf: 0, children: [{ name: "/dev/sde", size: 1000, free: 10, leaf: 1 }] },
      ],
    } as Record<string, Row[]>,
    thin: { pve1: [{ lv: "data", vg: "pve", lv_size: 700, used: 200, metadata_size: 10, metadata_used: 1 }, { lv: "fast", vg: "fast", lv_size: "900", used: "300" }] } as Record<string, Row[]>,
    zfs: { pve1: [{ name: "tank", size: 2000, alloc: 500, free: 1500, frag: 3, dedup: 1, health: "DEGRADED" }] } as Record<string, Row[]>,
    tank: {
      name: "tank", state: "DEGRADED", status: "One or more devices has errors.", action: "Replace the device.", scan: "scrub repaired 0B in 00:10:00 with 0 errors on Sun Dec 13 00:34:00 2026", errors: "No known data errors",
      children: [{ name: "tank", state: "DEGRADED", read: 0, write: 0, cksum: 0, msg: "", children: [{ name: "mirror-0", state: "DEGRADED", read: 0, write: 0, cksum: 0, msg: "", children: [
        { name: "/dev/disk/by-id/ata-Model_ZFSA-part1", state: "FAULTED", read: 3, write: "7", cksum: 12, msg: "too many errors", leaf: 1 },
        { name: "/dev/sdd1", state: "ONLINE", read: 0, write: 0, cksum: 0, msg: "", leaf: 1 },
      ] }] }],
    } as Row,
    directories: { pve1: [{ unitfile: "/etc/systemd/system/mnt-pve-backups.mount", path: "/mnt/pve/backups", device: "/dev/disk/by-uuid/1234", type: "ext4", options: "defaults" }] } as Record<string, Row[]>,
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "rootdir,images", nodes: "pve1" },
      { storage: "vms", type: "zfspool", pool: "tank/vm", content: "images", nodes: "pve1" },
      { storage: "backups", type: "dir", path: "/mnt/pve/backups", content: "backup", nodes: "pve1" },
    ] as Row[],
    /** Refusals by path; a function answers by itself. */
    fail: {} as Record<string, { status: number; message: string } | ((query: Row) => Response | undefined)>,
    calls: [] as string[],
    handle(method: string, path: string, query: Row): Response {
      self.calls.push(`${method} ${path}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      const answer = typeof refusal === "function" ? refusal(query) : refusal && Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (answer) return answer;
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }]);
      if (path === "/storage") return ok(self.storages);
      const [, node, rest] = path.match(/^\/nodes\/(pve[12])\/(.+)$/) ?? [];
      if (rest === "storage") return ok([{ storage: "backups", active: 1, enabled: 1, total: 5000, used: 1000, avail: 4000 }]);
      if (rest === "disks/list") return ok(self.disks[node!]!.filter((d) => query["include-partitions"] === "1" || !d.parent));
      if (rest === "disks/smart") return ok(self.smart[query.disk] ?? { health: "UNKNOWN" });
      if (rest === "disks/lvm") return ok({ leaf: 0, children: self.lvm[node!] ?? [] });
      if (rest === "disks/lvmthin") return ok(self.thin[node!] ?? []);
      if (rest === "disks/zfs") return ok(self.zfs[node!] ?? []);
      if (rest === "disks/zfs/tank") return ok(self.tank);
      if (rest === "disks/directory") return ok(self.directories[node!] ?? []);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-disks-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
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

/** `setupvibe proxmox disk <argv>`, from the parser to the result. */
async function disks(...argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["disk", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
afterEach(() => expect(pve.calls.filter((c) => !c.startsWith("GET"))).toEqual([]));

const of = (r: { data: any }, path: string, node = "pve1") => r.data.disks.find((d: Row) => d.path === path && d.node === node);

describe("proxmox disk list", () => {
  // SPECSFY: AC-001
  test("AC-001 each disk has node, path, model, serial, size, type, use, GPT, health and wear", async () => {
    const r = await disks("list", "--json");
    expect(r.code).toBe(0);
    expect(r.data.disks.map((d: Row) => `${d.node} ${d.path}`)).toEqual(["pve1 /dev/nvme0n1", ...["a", "b", "c", "d", "e", "f", "g"].map((l) => `pve1 /dev/sd${l}`), "pve2 /dev/sda", "pve2 /dev/sdb"]);
    expect(of(r, "/dev/sdb")).toMatchObject({ model: "Model FREE1", vendor: "ATA", serial: "FREE1", wwn: null, sizeBytes: TB, type: "hdd", used: null, unused: true, system: false, gpt: false, health: "PASSED", healthy: true, wearoutUsedPercent: null });
    // Proxmox tells what is left; this tells what was used.
    expect(of(r, "/dev/sda").wearoutUsedPercent).toBe(12);
    expect(of(r, "/dev/nvme0n1")).toMatchObject({ type: "nvme", wearoutUsedPercent: 0.5 });
    expect(of(r, "/dev/sdg")).toMatchObject({ type: "usb", serial: null, health: null, healthy: null });
  });

  // SPECSFY: AC-001
  test("AC-001 --node and --unused leave only the free disks of the node", async () => {
    const r = await disks("list", "--node", "pve1", "--unused");
    expect(r.data.disks.map((d: Row) => d.path)).toEqual(["/dev/nvme0n1", "/dev/sdb"]);
    expect(r.text).toContain("FREE1");
    expect(pve.calls.join()).not.toContain("/nodes/pve2");
    pve.disks.pve1 = [];
    expect((await disks("list", "--node", "pve1", "--unused")).text).toMatch(/no unused disk/i);
  });

  // SPECSFY: AC-001
  test("AC-001 the disk of the system is marked, and the others have the use Proxmox tells", async () => {
    const r = await disks("list");
    expect(r.data.disks.filter((d: Row) => d.system).map((d: Row) => `${d.node} ${d.path}`)).toEqual(["pve1 /dev/sda", "pve2 /dev/sda"]);
    expect(of(r, "/dev/sda")).toMatchObject({ used: "BIOS boot, EFI, LVM", unused: false });
    expect(of(r, "/dev/sde")).toMatchObject({ used: "LVM", unused: false });
    // What is not recognized is in use.
    expect(of(r, "/dev/sdg")).toMatchObject({ used: "surprise", unused: false });
    expect(r.text).toMatch(/\/dev\/sda\s.*system/);
  });

  // SPECSFY: AC-001
  test("AC-001 every disk of the volume group or of the pool of the system is of the system", async () => {
    pve.lvm.pve1![0]!.children.push({ name: "/dev/sdb", size: 1, free: 1 });
    pve.disks.pve1!.find((d) => d.devpath === "/dev/sdb")!.used = "LVM";
    expect(of(await disks("list"), "/dev/sdb").system).toBe(true);
    // Without a boot partition, a mounted file system may be the root.
    pve.disks.pve2 = [disk("/dev/vda", "OLD", { used: "partitions" }), part("/dev/vda", 1, "ext4", { mounted: 1 })];
    expect(of(await disks("list"), "/dev/vda", "pve2").system).toBe(true);
  });

  // SPECSFY: AC-001
  test("AC-001 bad health and high wear are marked", async () => {
    const r = await disks("list");
    expect(of(r, "/dev/sdc")).toMatchObject({ healthy: false, attention: ["health"] });
    expect(of(r, "/dev/sdd")).toMatchObject({ wearoutUsedPercent: 96, attention: ["wearout"] });
    expect(r.text).toMatch(/! .*\/dev\/sdc.*pve1.*FAILED/);
    expect(r.text).toMatch(/! .*\/dev\/sdd.*96%/);
  });
});

describe("proxmox disk show", () => {
  // SPECSFY: AC-002
  test("AC-002 the disk, its partitions and the attributes of SMART", async () => {
    const r = await disks("show", "/dev/sda", "--node", "pve1", "--json");
    expect(r.data.disk).toMatchObject({ path: "/dev/sda", serial: "SYS1", system: true, partitions: [{ path: "/dev/sda1", used: "BIOS boot", mounted: false }, { path: "/dev/sda2", used: "EFI", mounted: true }, { path: "/dev/sda3", used: "LVM" }] });
    expect(r.data.disk.smart).toEqual({ available: true, health: "PASSED", healthy: true, type: "ata", text: null, reason: null, attributes: [{ id: 5, name: "Reallocated_Sector_Ct", value: 100, worst: 99, threshold: 10, failed: null, raw: "0", flags: "PO--CK" }] });
    expect(r.text).toContain("Reallocated_Sector_Ct");
    expect(r.text).toContain("/dev/sda3");
  });

  // SPECSFY: AC-002
  test("AC-002 of an NVMe the text comes as Proxmox gave it", async () => {
    const r = await disks("show", "/dev/nvme0n1", "--node", "pve1");
    expect(r.data.disk.smart).toMatchObject({ available: true, type: "text", attributes: [], text: "Critical Warning: 0x00\nPercentage Used: 0.5%\n" });
    expect(r.text).toContain("Percentage Used: 0.5%");
  });

  // SPECSFY: AC-002
  test("AC-002 a disk without SMART says so and does not fail", async () => {
    const without = await disks("show", "/dev/sdg", "--node", "pve1");
    expect(without.code).toBe(0);
    expect(without.data.disk.smart).toMatchObject({ available: false, health: null, healthy: null });
    expect(without.text).toMatch(/does not report its health/);
    pve.fail["/nodes/pve1/disks/smart"] = { status: 500, message: "Error getting S.M.A.R.T. data: Exit code: 2" };
    const failed = await disks("show", "/dev/sdg", "--node", "pve1");
    expect(failed.code).toBe(0);
    expect(failed.data.disk.smart.reason).toContain("Exit code: 2");
  });
});

const poolOf = (r: { data: any }, kind: string, name: string) => r.data.pools.find((p: Row) => p.kind === kind && p.name === name);

describe("proxmox disk pool list and show", () => {
  // SPECSFY: AC-003
  test("AC-003 the four kinds with name, size, free space and disks", async () => {
    const r = await disks("pool", "list", "--json");
    expect(r.data.pools.map((p: Row) => `${p.node} ${p.kind} ${p.name}`)).toEqual(["pve1 lvm fast", "pve1 lvm pve", "pve1 lvmthin data", "pve1 lvmthin fast", "pve1 zfs tank", "pve1 directory backups"]);
    expect(poolOf(r, "lvm", "fast")).toMatchObject({ sizeBytes: 1000, freeBytes: 10, disks: [{ path: "/dev/sde", serial: "THIN" }], system: false });
    expect(poolOf(r, "lvmthin", "data")).toMatchObject({ volumeGroup: "pve", sizeBytes: 700, freeBytes: 500, disks: [{ path: "/dev/sda" }], system: true });
    expect(poolOf(r, "zfs", "tank")).toMatchObject({ sizeBytes: 2000, freeBytes: 1500, health: "DEGRADED", healthy: false, disks: [{ path: "/dev/sdc" }, { path: "/dev/sdd" }] });
    // Proxmox tells the file system of a directory, and only one disk has it.
    expect(poolOf(r, "directory", "backups")).toMatchObject({ mountPoint: "/mnt/pve/backups", filesystem: "ext4", sizeBytes: 5000, freeBytes: 4000, disks: [{ path: "/dev/sdf" }] });
  });

  // SPECSFY: AC-003
  test("AC-003 --kind zfs --node pve1 leaves only those, with the health", async () => {
    const r = await disks("pool", "list", "--kind", "zfs", "--node", "pve1");
    expect(r.data.pools.map((p: Row) => p.name)).toEqual(["tank"]);
    expect(r.text).toMatch(/tank.*DEGRADED/);
  });

  // SPECSFY: AC-003
  test("AC-003 the detail of a ZFS pool has state, tree with errors and last check", async () => {
    const r = await disks("pool", "show", "tank", "--kind", "zfs", "--node", "pve1");
    expect(r.data.pool.zfs).toMatchObject({ state: "DEGRADED", action: "Replace the device.", scan: expect.stringContaining("scrub repaired"), errors: "No known data errors" });
    expect(r.data.pool.zfs.devices[0].children[0].children[0]).toMatchObject({ name: "/dev/disk/by-id/ata-Model_ZFSA-part1", state: "FAULTED", read: 3, write: 7, checksum: 12, message: "too many errors" });
    expect(r.text).toMatch(/ZFSA-part1\s+FAULTED\s+3\s+7\s+12/);
    expect(r.text).toContain("scrub repaired");
    expect((await disks("pool", "show", "data", "--kind", "lvmthin")).data.pool).toMatchObject({ name: "data", zfs: null });
  });

  // SPECSFY: AC-003
  test("AC-003 each pool tells the storage of Proxmox over it", async () => {
    const r = await disks("pool", "list");
    const names = (kind: string, name: string) => poolOf(r, kind, name).storages.map((s: Row) => s.name);
    expect([names("lvmthin", "data"), names("lvm", "pve"), names("zfs", "tank"), names("directory", "backups"), names("lvm", "fast")]).toEqual([["local-lvm"], ["local-lvm"], ["vms"], ["backups"], []]);
    expect(r.text).toMatch(/tank.*vms/);
  });

  // SPECSFY: AC-003
  test("AC-003 a node without ZFS and a token that does not read the storages still give the list", async () => {
    pve.fail["/nodes/pve1/disks/zfs"] = { status: 500, message: "zfsutils-linux not installed" };
    pve.fail["/storage"] = { status: 403, message: "Permission check failed" };
    const r = await disks("pool", "list");
    expect(r.data.pools.map((p: Row) => p.kind)).toEqual(["lvm", "lvm", "lvmthin", "lvmthin", "directory"]);
    expect(r.data.pools[0].storages).toBeNull();
    expect(r.text).toMatch(/! .*storages.*Datastore\.Audit/);
  });
});

describe("reads of disks that fail", () => {
  // SPECSFY: AC-004
  test.each([
    [["show", "/dev/sdz", "--node", "pve1"], /No disk "\/dev\/sdz".*\/dev\/sda, \/dev\/sdb/, ExitCode.NOT_FOUND],
    [["show", "sda", "--node", "pve1"], /starts? with \/dev\//, ExitCode.USAGE],
    [["show", "/dev/sda1", "--node", "pve1"], /partition of \/dev\/sda/, ExitCode.USAGE],
    [["show", "/dev/sda"], /--node/, ExitCode.USAGE],
    [["pool", "list", "--kind", "raid"], /kind.*lvm, lvmthin, zfs, directory/, ExitCode.USAGE],
    [["pool", "show", "nada", "--kind", "zfs"], /no pool "nada".*tank/i, ExitCode.NOT_FOUND],
    [["pool", "show", "fast"], /--kind/, ExitCode.USAGE],
    [["list", "--node", "nada"], /No node "nada".*pve1/, ExitCode.NOT_FOUND],
    [["list", "--node", "pve3"], /pve3 is offline/, ExitCode.NETWORK_OR_API],
  ] as Array<[string[], RegExp, ExitCode]>)("AC-004 %j is refused with the reason", async (argv, message, code) => {
    const r = await disks(...argv);
    expect(r.text).toMatch(message);
    expect(r.code).toBe(code);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without the permission is told the privilege", async () => {
    pve.fail["/nodes/pve1/disks/list"] = { status: 403, message: "Permission check failed" };
    for (const argv of [["list"], ["show", "/dev/sda", "--node", "pve1"], ["pool", "list"]]) {
      const r = await disks(...argv);
      expect(r.code).toBe(ExitCode.PERMISSION);
      expect(r.text).toContain("Sys.Audit");
    }
  });

  // SPECSFY: AC-004
  test("AC-004 an offline node, and one that does not answer, become a warning", async () => {
    const r = await disks("list");
    expect(r.data.offlineNodes).toEqual(["pve3"]);
    expect(r.text).toMatch(/! Offline, not read: pve3/);
    pve.fail["/nodes/pve2/disks/list"] = { status: 595, message: "No route to host" };
    const one = await disks("list");
    expect(one.data.nodesNotRead).toEqual(["pve2"]);
    expect(one.data.disks.every((d: Row) => d.node === "pve1")).toBe(true);
    expect((await disks("pool", "list")).text).toMatch(/! Could not be read: pve2/);
  });

  // SPECSFY: AC-004
  test("AC-004 when SMART takes too long the disks still come, without the health", async () => {
    pve.fail["/nodes/pve1/disks/list"] = (query) => {
      if (query.skipsmart === "1") return undefined;
      throw Object.assign(new Error("late"), { name: "TimeoutError" });
    };
    const r = await disks("list", "--node", "pve1");
    expect(r.code).toBe(0);
    expect(r.data.healthNotRead).toEqual(["pve1"]);
    expect(of(r, "/dev/sda")).toMatchObject({ health: null, healthy: null, wearoutUsedPercent: null });
    expect(r.text).toMatch(/! .*health.*pve1/);
  });
});
