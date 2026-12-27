/**
 * Defined storages of Proxmox: list, detail, secrets and refusals, through the
 * commands and the real parser, over a fake API (spec 0100, AC-001 to AC-004).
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

const PASSWORD = "Hunter2-secret";
const KEY = "aa:bb:cc:dd:ee:ff:00:11";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Two online nodes and one offline. Text and numbers come mixed, as Perl sends them. */
function cluster() {
  const self = {
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup,vztmpl", "prune-backups": "keep-all=1", digest: "d1" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "rootdir,images", nodes: "pve1", digest: "d1" },
      { storage: "nas", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", path: "/mnt/pve/nas", options: "vers=4.2", content: "backup,iso", shared: 1, "prune-backups": "keep-daily=7,keep-last=3", digest: "d1" },
      { storage: "pbs", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", namespace: "lab/a", fingerprint: FINGERPRINT, content: "backup", shared: 1, "encryption-key": KEY, digest: "d1" },
      { storage: "smb", type: "cifs", server: "10.0.0.5", share: "pve", username: "pve", domain: "CASA", smbversion: "3.0", content: "images", disable: 1, shared: 1, digest: "d1" },
      { storage: "ceph", type: "rbd", pool: "vms", username: "admin", content: "images", shared: 1, digest: "d1" },
    ] as Array<Record<string, any>>,
    usage: {
      pve1: [
        { storage: "local", active: 1, enabled: 1, total: "1000", used: 400, avail: "600" },
        { storage: "local-lvm", active: 1, enabled: 1, total: 2000, used: 500, avail: 1500 },
        { storage: "nas", active: 1, enabled: 1, total: 9000, used: 1000, avail: 8000 },
        { storage: "pbs", active: 1, enabled: 1, total: 5000, used: 100, avail: 4900 },
        { storage: "smb", active: 0, enabled: 0, total: 0, used: 0, avail: 0 },
      ],
      pve2: [
        { storage: "local", active: 1, enabled: 1, total: 1000, used: 100, avail: 900 },
        { storage: "local-lvm", active: 0, enabled: 0, total: 0, used: 0, avail: 0 },
        { storage: "nas", active: 0, enabled: 1, total: 0, used: 0, avail: 0 },
      ],
    } as Record<string, Array<Record<string, any>>>,
    content: {
      "pve1/local": [{ volid: "local:iso/debian.iso", content: "iso" }, { volid: "local:vztmpl/debian.tar.zst", content: "vztmpl" }, { volid: "local:backup/a.vma.zst", content: "backup" }],
      "pve2/local": [{ volid: "local:iso/debian.iso", content: "iso" }, { volid: "local:snippets/x.yaml", content: "snippets" }],
      "pve1/local-lvm": [{ volid: "local-lvm:vm-100-disk-0", content: "images", vmid: 100 }, { volid: "local-lvm:vm-102-disk-0", content: "rootdir", vmid: "102" }],
      "pve1/nas": [{ volid: "nas:backup/b.vma.zst", content: "backup" }],
      "pve1/pbs": [],
      "pve1/ceph": [],
    } as Record<string, Array<Record<string, any>>>,
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 102, type: "lxc", name: "app01", status: "stopped", node: "pve1" },
      { vmid: 103, type: "qemu", name: "other", status: "stopped", node: "pve2" },
    ],
    configs: {
      100: { scsi0: "local-lvm:vm-100-disk-0,size=8G", ide2: "local:iso/debian.iso,media=cdrom" },
      102: { rootfs: "local-lvm:vm-102-disk-0,size=4G" },
      103: { scsi0: "ceph:vm-103-disk-0,size=4G" },
    } as Record<string, Record<string, string>>,
    jobs: [{ id: "nightly", schedule: "02:00", storage: "nas", all: 1, enabled: 1 }, { id: "weekly", schedule: "sun 03:00", storage: "pbs", all: 1, enabled: 0 }] as Array<Record<string, any>>,
    /** Refusals by path. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as string[],
    writes: () => self.calls.filter((c) => !c.startsWith("GET")),
    handle(method: string, path: string): Response {
      self.calls.push(`${method} ${path}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/storage") return ok(self.storages);
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/backup") return ok(self.jobs);
      const node = path.match(/^\/nodes\/([^/]+)\/storage$/)?.[1];
      if (node) return ok(self.usage[node]);
      const [, at, name] = path.match(/^\/nodes\/([^/]+)\/storage\/([^/]+)\/content$/) ?? [];
      if (at) return ok(self.content[`${at}/${name}`] ?? []);
      const vmid = path.match(/\/(?:qemu|lxc)\/(\d+)\/config$/)?.[1];
      if (vmid) return ok(self.configs[vmid]);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-storage-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.168.1.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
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

/** `setupvibe proxmox storage <argv>`, from the parser to the result. */
async function storage(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({ db, fetch: async (url, init) => server.handle(init.method, decodeURIComponent(new URL(url).pathname.replace("/api2/json", ""))) });
  try {
    const { command, args, options, path } = parse(root, ["storage", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: text + JSON.stringify(r.data) };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) };
  }
}
const names = (r: { data: any }) => r.data.storages.map((s: any) => s.name);
const one = (r: { data: any }, name: string) => r.data.storages.find((s: any) => s.name === name);

describe("proxmox storage list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings each storage with type, content, nodes, sharing, state and usage per node", async () => {
    const r = await storage("list", "--json");
    expect(r.code).toBe(0);
    expect(names(r)).toEqual(["ceph", "local", "local-lvm", "nas", "pbs", "smb"]);
    expect(one(r, "nas")).toEqual({
      name: "nas", type: "nfs", rawType: "nfs", content: ["backup", "iso"], nodes: null, shared: true, enabled: true, editable: true, system: false,
      hasPassword: false, hasEncryptionKey: false,
      fields: { server: "10.0.0.5", export: "/volume1/pve", mountOptions: "vers=4.2", pruneBackups: "keep-last=3,keep-daily=7" },
      usage: [{ node: "pve1", active: true, total: 9000, used: 1000, available: 8000 }, { node: "pve2", active: false, total: null, used: null, available: null }],
    });
    expect(one(r, "local")).toMatchObject({ system: true, shared: false, usage: [{ node: "pve1", total: 1000, used: 400, available: 600 }, { node: "pve2" }] });
    expect(one(r, "ceph")).toMatchObject({ type: "other", rawType: "rbd", editable: false });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 --type, --content and --node filter the list", async () => {
    expect(names(await storage("list", "--type", "nfs", "--content", "backup"))).toEqual(["nas"]);
    expect(names(await storage("list", "--content", "backup"))).toEqual(["local", "nas", "pbs"]);
    expect(names(await storage("list", "--type", "nfs", "--content", "images"))).toEqual([]);
    const pve2 = await storage("list", "--node", "pve2");
    expect(names(pve2)).not.toContain("local-lvm");
    expect(one(pve2, "local").usage.map((u: any) => u.node)).toEqual(["pve2"]);
  });

  // SPECSFY: AC-001
  test("AC-001 one that is off shows as off, and one that does not answer as inactive on that node", async () => {
    const r = await storage("list");
    expect(one(r, "smb")).toMatchObject({ enabled: false, usage: [] });
    expect(one(r, "local-lvm")).toMatchObject({ nodes: ["pve1"], usage: [{ node: "pve1", active: true }] });
    expect(r.text).toMatch(/smb .*\boff\b/);
    expect(r.text).toMatch(/nas .*pve2: inactive/);
  });

  // SPECSFY: AC-001
  test("AC-001 `proxmox storage` alone stays as it was: the usage per node", async () => {
    pve.handle = () => Response.json({ data: [{ storage: "local", node: "pve1", plugintype: "dir", content: "iso", disk: 1, maxdisk: 2, status: "available" }] });
    const r = await storage("--node", "pve1");
    expect(r.data).toEqual({ connection: "casa", storage: [{ name: "local", node: "pve1", type: "dir", content: ["iso"], usedBytes: 1, totalBytes: 2, active: true, shared: false }] });
    expect((await storage("fita")).code).toBe(ExitCode.USAGE);
  });
});

describe("proxmox storage show", () => {
  // SPECSFY: AC-002
  test("AC-002 a folder and an NFS show their fields", async () => {
    const local = await storage("show", "local");
    expect(local.data.storage.fields).toEqual({ path: "/var/lib/vz", pruneBackups: "keep-all=1" });
    for (const part of ["/var/lib/vz", "backup, iso, vztmpl", "all", "keep-all=1"]) expect(local.text).toContain(part);
    const nas = await storage("show", "nas");
    for (const part of ["10.0.0.5", "/volume1/pve", "vers=4.2"]) expect(nas.text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 a Proxmox Backup Server shows server, datastore, user, namespace and fingerprint", async () => {
    const r = await storage("show", "pbs");
    expect(r.data.storage.fields).toEqual({ server: "10.0.0.9", datastore: "casa", namespace: "lab/a", username: "backup@pbs", fingerprint: FINGERPRINT, pruneBackups: null });
    for (const part of ["10.0.0.9", "casa", "backup@pbs", "lab/a", FINGERPRINT]) expect(r.text).toContain(part);
  });

  // SPECSFY: AC-002
  test("AC-002 tells who uses it: volumes per node, machines and backup jobs", async () => {
    const lvm = (await storage("show", "local-lvm")).data.storage.usedBy;
    expect(lvm.nodes).toEqual([{ node: "pve1", disks: 2, images: 0, backups: 0, snippets: 0 }]);
    expect(lvm.guests).toEqual([
      { vmid: 100, name: "web", type: "vm", node: "pve1", status: "running", running: true },
      { vmid: 102, name: "app01", type: "lxc", node: "pve1", status: "stopped", running: false },
    ]);
    const local = (await storage("show", "local")).data.storage.usedBy;
    expect(local.nodes).toEqual([{ node: "pve1", disks: 0, images: 2, backups: 1, snippets: 0 }, { node: "pve2", disks: 0, images: 1, backups: 0, snippets: 1 }]);
    // An ISO in the CD drive is not a disk.
    expect(local.guests).toEqual([]);
    const nas = await storage("show", "nas");
    // Shared: the same files on every node, read once.
    expect(nas.data.storage.usedBy).toMatchObject({ nodes: [{ node: "pve1", backups: 1 }], jobs: [{ id: "nightly", enabled: true }] });
    expect(nas.text).toContain("nightly");
  });

  // SPECSFY: AC-002
  test("AC-002 what cannot be read is named, and does not take the detail down", async () => {
    pve.fail["/nodes/pve1/storage/local-lvm/content"] = { status: 500, message: "gone" };
    pve.fail["/nodes/pve1/qemu/100/config"] = { status: 500, message: "gone" };
    pve.fail["/cluster/backup"] = { status: 403, message: "Permission check failed (/, Sys.Audit)" };
    const { usedBy } = (await storage("show", "local-lvm")).data.storage;
    // Off, or on a node that is offline: not read is not empty.
    expect((await storage("show", "smb")).data.storage.usedBy).toMatchObject({ nodes: [], nodesNotRead: ["pve1", "pve2", "pve3"] });
    expect((await storage("show", "local")).data.storage.usedBy.nodesNotRead).toEqual(["pve3"]);
    expect(usedBy).toMatchObject({ nodes: [], nodesNotRead: ["pve1"], guestsNotRead: [100], jobs: null, guests: [{ vmid: 102 }] });
  });
});

describe("secrets in the read", () => {
  // SPECSFY: AC-003
  test("AC-003 a password and a key are only said to exist", async () => {
    pve.storages.find((s) => s.storage === "pbs")!.password = PASSWORD;
    for (const r of [await storage("show", "pbs"), await storage("list")]) {
      expect(r.code).toBe(0);
      expect(r.all).not.toContain(PASSWORD);
      expect(r.all).not.toContain(KEY);
    }
    const shown = await storage("show", "pbs");
    expect(shown.data.storage).toMatchObject({ hasPassword: true, hasEncryptionKey: true });
    expect(shown.text).toMatch(/Password\s+set/);
    expect(shown.text).toMatch(/Encryption\s+key set/);
  });

  // SPECSFY: AC-003
  test("AC-003 a CIFS shows its user and only that there is a password", async () => {
    pve.storages.find((s) => s.storage === "smb")!.options = `vers=3.0,password=${PASSWORD}`;
    const r = await storage("show", "smb");
    expect(r.data.storage).toMatchObject({ hasPassword: true, hasEncryptionKey: false, fields: { username: "pve", domain: "CASA", smbVersion: "3.0", mountOptions: "vers=3.0,password=***" } });
    expect(r.all).not.toContain(PASSWORD);
  });

  // SPECSFY: AC-003
  test("AC-003 an error of Proxmox that quotes a secret comes masked", async () => {
    for (const quoted of [`password=${PASSWORD}`, `"password":"${PASSWORD}"`, `password: ${PASSWORD}`]) {
      pve.fail["/storage"] = { status: 500, message: `mount error with ${quoted} on 10.0.0.5` };
      const r = await storage("show", "smb");
      expect(r.code).toBe(ExitCode.NETWORK_OR_API);
      expect(r.text).toContain("mount error with");
      expect(r.text).toContain("on 10.0.0.5");
      expect(r.all).not.toContain(PASSWORD);
    }
  });
});

describe("reads that fail", () => {
  // SPECSFY: AC-004
  test("AC-004 an unknown storage, type, content or node is refused with what exists", async () => {
    const missing = await storage("show", "nada");
    expect(missing).toMatchObject({ code: ExitCode.NOT_FOUND });
    expect(missing.text).toMatch(/"nada".*local-lvm.*nas/);
    const type = await storage("list", "--type", "fita");
    expect(type.code).toBe(ExitCode.USAGE);
    expect(type.text).toMatch(/fita.*dir, nfs, cifs, pbs, lvm, lvmthin, zfspool/);
    const content = await storage("list", "--content", "tudo");
    expect(content.code).toBe(ExitCode.USAGE);
    expect(content.text).toMatch(/tudo.*images.*backup/);
    const node = await storage("list", "--node", "pve9");
    expect(node.code).toBe(ExitCode.NOT_FOUND);
    expect(node.text).toMatch(/pve9.*pve1, pve2, pve3/);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without permission is told the privilege it lacks", async () => {
    pve.fail["/storage"] = { status: 403, message: "Permission check failed" };
    const refused = await storage("list");
    expect(refused.code).toBe(ExitCode.PERMISSION);
    expect(refused.text).toContain("Datastore.Audit");
    // Proxmox always has `local`: an empty answer is what the token may not see.
    delete pve.fail["/storage"];
    pve.storages = [];
    const empty = await storage("list");
    expect(empty.code).toBe(ExitCode.PERMISSION);
    expect(empty.text).toContain("Datastore.Audit");
  });

  // SPECSFY: AC-004
  test("AC-004 the nodes that are offline or do not answer are named, and the rest comes", async () => {
    pve.fail["/nodes/pve2/storage"] = { status: 595, message: "Connection timed out" };
    const r = await storage("list");
    expect(r.data).toMatchObject({ offlineNodes: ["pve3"], nodesNotRead: ["pve2"] });
    expect(r.text).toMatch(/Offline, not read: pve3/);
    expect(r.text).toMatch(/Could not be read: pve2/);
    expect(one(r, "local").usage).toHaveLength(1);
    expect((await storage("list", "--node", "pve3")).text).toMatch(/pve3 is offline/);
  });
});
