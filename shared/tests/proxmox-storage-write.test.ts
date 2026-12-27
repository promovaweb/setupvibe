/**
 * Definition of the Proxmox storages: create, change and remove, the password
 * and the protections, through the commands and the real parser, over a fake
 * API (spec 0100, AC-005 to AC-011).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, removeConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const PASSWORD = "Hunter2 &+secret";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

function cluster() {
  const self = {
    storages: [
      { storage: "local", type: "dir", path: "/var/lib/vz", content: "iso,backup,vztmpl", digest: "d1" },
      { storage: "local-lvm", type: "lvmthin", vgname: "pve", thinpool: "data", content: "rootdir,images", digest: "d1" },
      { storage: "nas", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", options: "vers=4.2", content: "iso,backup", nodes: "pve2,pve1", shared: 1, "prune-backups": "keep-last=3", digest: "d1" },
      { storage: "pbs", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", content: "backup", shared: 1, digest: "d1" },
      { storage: "guestsmb", type: "cifs", server: "10.0.0.5", share: "pub", content: "iso", shared: 1, digest: "d1" },
      { storage: "ceph", type: "rbd", pool: "vms", content: "images", shared: 1, digest: "d1" },
    ] as Array<Record<string, any>>,
    content: {
      "pve1/nas": [{ volid: "nas:backup/b.vma.zst", content: "backup" }, { volid: "nas:iso/debian.iso", content: "iso" }],
      "pve1/local-lvm": [{ volid: "local-lvm:vm-100-disk-0", content: "images", vmid: 100 }],
    } as Record<string, Array<Record<string, any>>>,
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 102, type: "lxc", name: "app01", status: "stopped", node: "pve2" },
    ] as Array<Record<string, any>>,
    configs: { 100: { scsi0: "local-lvm:vm-100-disk-0,size=8G" }, 102: { rootfs: "other:vm-102-disk-0", unused0: "local-lvm:vm-102-disk-1" } } as Record<string, Record<string, string>>,
    jobs: [{ id: "nightly", schedule: "02:00", storage: "nas", all: 1, enabled: 1 }] as Array<Record<string, any>>,
    /** What `/access/permissions` answers for this token. */
    permissions: { "/vms": { "VM.Audit": 1 } } as Record<string, Record<string, number>>,
    /** Refusals by `METHOD path`. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string>; url: string }>,
    /** Writes as `METHOD path` and form. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    handle(method: string, path: string, form: Record<string, string>, url: string): Response {
      self.calls.push({ method, path, form, url });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (method !== "GET" && path.startsWith("/storage")) return ok(null);
      if (path === "/storage") return ok(self.storages);
      if (path === "/access/permissions") return ok(self.permissions);
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }]);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/backup") return ok(self.jobs);
      if (/^\/nodes\/[^/]+\/storage$/.test(path)) return ok(self.storages.map((s) => ({ storage: s.storage, active: s.disable ? 0 : 1, enabled: s.disable ? 0 : 1, total: 10, used: 1, avail: 9 })));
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
  home = mkdtempSync(join(tmpdir(), "sv-pve-storage-write-"));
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

let stdin = "";
let stdinReads = 0;
let env: Record<string, string> = {};
beforeEach(() => {
  stdin = `${PASSWORD}\n`;
  stdinReads = 0;
  env = { SMB_PASS: PASSWORD };
});

/** `setupvibe proxmox storage <argv>`, from the parser to the result. */
async function storage(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db, env,
    readStdin: async () => { stdinReads += 1; return stdin; },
    isRoot: () => true,
    run: async (command) => {
      const response = server.handle(command[1] === "get" ? "GET" : "POST", command[2]!, {}, command.join(" "));
      return { code: 0, stdout: JSON.stringify(((await response.json()) as { data: unknown }).data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)), url);
    },
  });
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

/** Every file of the data folder, with the run logs and the database, as text. */
const filesText = () => readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

/** The password is in no output, in no file and in no address. */
function expectHidden(...results: Array<{ all: string }>) {
  const everything = [...results.map((r) => r.all), filesText(), ...pve.calls.map((c) => c.url)].join("\n");
  for (const form of [PASSWORD, encodeURIComponent(PASSWORD), new URLSearchParams({ p: PASSWORD }).toString().slice(2)]) expect(everything).not.toContain(form);
}

/** Refused with the message and without a write. */
async function refused(result: ReturnType<typeof storage>, message: RegExp, code: ExitCode = ExitCode.USAGE) {
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toEqual([]);
  return r;
}

const NFS = ["create", "nas2", "--type", "nfs", "--server", "10.0.0.5", "--export", "/volume1/pve"];
const PBS = ["create", "pbs2", "--type", "pbs", "--server", "10.0.0.9", "--datastore", "casa", "--username", "backup@pbs", "--fingerprint", FINGERPRINT];
const CIFS = ["create", "smb", "--type", "cifs", "--server", "10.0.0.5", "--share", "pve"];

describe("proxmox storage create: folder and NFS", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan shows name, type, server, export and content, and writes nothing", async () => {
    const plan = await storage(...NFS, "--content", "backup,iso", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { name: "nas2", type: "nfs", content: ["backup", "iso"], contentDefault: false, method: "POST", path: "/storage", password: null } });
    for (const part of ["nas2", "nfs", "10.0.0.5", "/volume1/pve", "backup, iso"]) expect(plan.text).toContain(part);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 --yes creates an NFS and a folder with the values given", async () => {
    const nfs = await storage(...NFS, "--content", "backup,iso", "--mount-options", "vers=4.2", "--prune-backups", "keep-daily=7,keep-last=3", "--yes");
    expect(nfs.code).toBe(0);
    const dir = await storage("create", "dados", "--type", "dir", "--path", "/mnt/dados", "--content", "images,rootdir", "--nodes", "pve1", "--disable", "--yes");
    expect(dir.data).toMatchObject({ changed: true, plan: { name: "dados" } });
    expect(pve.sent()).toEqual([
      ["POST /storage", { storage: "nas2", type: "nfs", server: "10.0.0.5", export: "/volume1/pve", options: "vers=4.2", "prune-backups": "keep-last=3,keep-daily=7", content: "backup,iso" }],
      ["POST /storage", { storage: "dados", type: "dir", path: "/mnt/dados", content: "images,rootdir", nodes: "pve1", disable: "1" }],
    ]);
  });

  // SPECSFY: AC-005
  test("AC-005 without --content the default of the type is used, and the plan says which", async () => {
    const nfs = await storage(...NFS, "--dry-run");
    expect(nfs.data.plan).toMatchObject({ content: ["images"], contentDefault: true });
    expect(nfs.text).toMatch(/images \(the default of nfs\)/);
    await storage("create", "dados", "--type", "dir", "--path", "/mnt/dados", "--yes");
    expect(pve.sent()[0]![1]).toMatchObject({ content: "images,rootdir" });
  });

  // SPECSFY: AC-005
  test("AC-005 without --yes nothing is sent in a run without a person", async () => {
    await refused(storage(...NFS), /needs confirmation.*--yes/);
  });
});

describe("proxmox storage create: with a password", () => {
  // SPECSFY: AC-006
  test("AC-006 a Proxmox Backup Server takes it from stdin, and it shows nowhere", async () => {
    const plan = await storage(...PBS, "--password-stdin", "--dry-run", "--json");
    expect(plan.data.plan.password).toBe("set");
    expect(plan.text).toMatch(/Password\s+set/);
    const done = await storage(...PBS, "--password-stdin", "--yes", "--json");
    expect(done.code).toBe(0);
    expect(stdinReads).toBe(2);
    expect(pve.sent()).toEqual([["POST /storage", { storage: "pbs2", type: "pbs", server: "10.0.0.9", datastore: "casa", username: "backup@pbs", fingerprint: FINGERPRINT, content: "backup", password: PASSWORD }]]);
    expectHidden(plan, done);
  });

  // SPECSFY: AC-006
  test("AC-006 a CIFS takes it from an environment variable", async () => {
    const done = await storage(...CIFS, "--username", "pve", "--domain", "CASA", "--smb-version", "3.0", "--password-env", "SMB_PASS", "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()[0]![1]).toMatchObject({ share: "pve", username: "pve", domain: "CASA", smbversion: "3.0", password: PASSWORD });
    expectHidden(done);
    // Without a user it is a guest, which has none.
    expect((await storage(...CIFS, "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-006
  test("AC-006 the password as the value of an option is refused without repeating it", async () => {
    const secret = "Hunter2-secret";
    for (const argv of [["--password", secret], [`--password=${secret}`], [`--password-stdin=${secret}`], ["--password-env", secret]]) {
      const r = await refused(storage(...PBS, ...argv, "--yes"), /--password/);
      expect(r.all).not.toContain(secret);
    }
    const mount = await refused(storage(...CIFS, "--mount-options", `password=${secret}`, "--yes"), /--password-stdin/);
    expect(mount.all).not.toContain(secret);
  });

  // SPECSFY: AC-006
  test("AC-006 without a password, or with an empty one, it is refused with the two ways to give it", async () => {
    await refused(storage(...PBS, "--yes"), /--password-stdin.*--password-env/);
    await refused(storage(...CIFS, "--username", "pve", "--yes"), /--password-stdin.*--password-env/);
    stdin = "\n";
    await refused(storage(...PBS, "--password-stdin", "--yes"), /password is empty/);
    stdin = "two\nlines\n";
    await refused(storage(...PBS, "--password-stdin", "--yes"), /one line/);
    await refused(storage(...PBS, "--password-stdin", "--password-env", "SMB_PASS", "--yes"), /not both/);
    await refused(storage(...CIFS, "--password-env", "SMB_PASS", "--yes"), /--username/);
    await refused(storage(...NFS, "--password-env", "SMB_PASS", "--yes"), /nfs.*password/);
  });

  // SPECSFY: AC-006
  test("AC-006 a local connection refuses it: pvesh would have it as an argument", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "casa", local: true }, { db, which: () => true });
    const r = await refused(storage(...PBS, "--password-stdin", "--yes"), /pvesh/);
    expectHidden(r);
    expect((await storage(...NFS, "--yes")).code).toBe(0);
  });
});

describe("proxmox storage create: over what the node has", () => {
  // SPECSFY: AC-007
  test("AC-007 LVM goes with its volume group", async () => {
    await storage("create", "vg1", "--type", "lvm", "--vgname", "vg1", "--content", "images", "--yes");
    expect(pve.sent()).toEqual([["POST /storage", { storage: "vg1", type: "lvm", vgname: "vg1", content: "images" }]]);
  });

  // SPECSFY: AC-007
  test("AC-007 LVM thin and ZFS go with their pool", async () => {
    await storage("create", "thin1", "--type", "lvmthin", "--vgname", "pve", "--thinpool", "data", "--yes");
    await storage("create", "tank", "--type", "zfspool", "--pool", "tank/vm", "--yes");
    expect(pve.sent()).toEqual([
      ["POST /storage", { storage: "thin1", type: "lvmthin", vgname: "pve", thinpool: "data", content: "images,rootdir" }],
      ["POST /storage", { storage: "tank", type: "zfspool", pool: "tank/vm", content: "images,rootdir" }],
    ]);
  });

  // SPECSFY: AC-007
  test("AC-007 the plan says that what is below must exist and that nothing is formatted", async () => {
    for (const argv of [["vg1", "--type", "lvm", "--vgname", "vg1"], ["thin1", "--type", "lvmthin", "--vgname", "pve", "--thinpool", "data"], ["tank", "--type", "zfspool", "--pool", "tank"]]) {
      const plan = await storage("create", ...argv, "--dry-run");
      expect(plan.text).toMatch(/must already exist on the node.*nothing is created or formatted/);
    }
  });
});

describe("proxmox storage set", () => {
  // SPECSFY: AC-008
  test("AC-008 the plan shows the present and the new value of each field", async () => {
    const plan = await storage("set", "nas", "--content", "backup,iso,vztmpl", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "content", current: "backup, iso", next: "backup, iso, vztmpl" }]);
    expect(plan.text).toContain("backup, iso → backup, iso, vztmpl");
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 --yes sends only what changed, with the digest that was read", async () => {
    const done = await storage("set", "nas", "--content", "backup,iso,vztmpl", "--mount-options", "vers=4.2", "--yes");
    expect(done.data.changed).toBe(true);
    expect(pve.sent()).toEqual([["PUT /storage/nas", { content: "backup,iso,vztmpl", digest: "d1" }]]);
  });

  // SPECSFY: AC-008
  test("AC-008 --disable turns it off, and --enable takes the field out", async () => {
    await storage("set", "nas", "--disable", "--yes");
    pve.storages.find((s) => s.storage === "nas")!.disable = 1;
    await storage("set", "nas", "--enable", "--yes");
    expect(pve.sent()).toEqual([["PUT /storage/nas", { disable: "1", digest: "d1" }], ["PUT /storage/nas", { delete: "disable", digest: "d1" }]]);
    expect((await storage("set", "nas", "--enable", "--disable", "--yes")).text).toMatch(/not both/);
  });

  // SPECSFY: AC-008
  test("AC-008 an empty value takes the field out", async () => {
    await storage("set", "nas", "--nodes=", "--yes");
    await storage("set", "nas", "--mount-options=", "--prune-backups=", "--yes");
    expect(pve.sent()).toEqual([["PUT /storage/nas", { delete: "nodes", digest: "d1" }], ["PUT /storage/nas", { delete: "options,prune-backups", digest: "d1" }]]);
  });

  // SPECSFY: AC-008
  test("AC-008 without a change it says so and sends nothing", async () => {
    const same = await storage("set", "nas", "--content", "iso,backup", "--nodes", "pve1,pve2", "--server", "10.0.0.5", "--yes");
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.sent()).toEqual([]);
    await refused(storage("set", "nas", "--yes"), /Nothing to change/);
  });

  // SPECSFY: AC-008
  test("AC-008 what Proxmox does not let change is refused with the way to do it", async () => {
    await refused(storage("set", "nas", "--server", "10.0.0.6", "--yes"), /--server.*Remove .*create it again/);
    await refused(storage("set", "local-lvm", "--thinpool", "other", "--yes"), /--thinpool.*Remove .*create it again/);
    await refused(storage("set", "nas", "--type", "cifs", "--yes"), /--type.*Remove .*create it again/);
    await refused(storage("set", "ceph", "--disable", "--yes"), /rbd.*only read/);
    await refused(storage("set", "nada", "--disable", "--yes"), /No storage "nada"/, ExitCode.NOT_FOUND);
  });
});

describe("proxmox storage remove", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan says that only the definition goes and that the data stays", async () => {
    const plan = await storage("remove", "nas", "--dry-run");
    expect(plan.text).toMatch(/Only the definition.*data stays where it is/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 --yes removes the definition", async () => {
    expect((await storage("remove", "nas", "--yes")).data).toMatchObject({ changed: true, plan: { name: "nas" } });
    expect(pve.sent()).toEqual([["DELETE /storage/nas", {}]]);
  });

  // SPECSFY: AC-009
  test("AC-009 one with disks of machines is refused with their list, also when detached", async () => {
    await refused(storage("remove", "local-lvm", "--yes"), /vm 100 \(web\).*lxc 102 \(app01\)/);
    pve.configs = { 102: { rootfs: "other:x" } };
    pve.fail["GET /nodes/pve1/qemu/100/config"] = { status: 595, message: "no route" };
    await refused(storage("remove", "local-lvm", "--yes"), /100 could not be read/);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan warns of images, backups, jobs and disks that no configuration has", async () => {
    const plan = await storage("remove", "nas", "--dry-run");
    expect(plan.data.plan.warning).toMatch(/1 image and 1 backup/);
    expect(plan.data.plan.warning).toMatch(/nightly.*without a destination/);
    pve.storages.find((s) => s.storage === "nas")!.disable = 1;
    expect((await storage("remove", "nas", "--dry-run")).data.plan.warning).toMatch(/could not be read on pve1, pve2/);
    pve.configs = { 100: {}, 102: {} };
    expect((await storage("remove", "local-lvm", "--dry-run")).data.plan.warning).toMatch(/1 disk .*no present configuration/);
  });
});

describe("a token that does not see the machines", () => {
  // Without VM.Audit Proxmox leaves the machines out of the list, with no error.
  const blind = () => {
    pve.permissions = { "/vms": {} };
    pve.guests = [];
  };

  // SPECSFY: AC-009
  test("AC-009 a storage with disks is not removed when the token has no VM.Audit", async () => {
    blind();
    await refused(storage("remove", "local-lvm", "--yes"), /1 disk.*does not see every machine.*VM\.Audit/);
  });

  // SPECSFY: AC-009
  test("AC-009 one without disks is still removed by that token", async () => {
    blind();
    expect((await storage("remove", "nas", "--yes")).data).toMatchObject({ changed: true });
    expect(pve.sent()).toEqual([["DELETE /storage/nas", {}]]);
  });

  // SPECSFY: AC-010
  test("AC-010 turning off one with disks asks for --force when the token has no VM.Audit", async () => {
    blind();
    await refused(storage("set", "local-lvm", "--disable", "--yes"), /does not see every machine.*--force/);
    expect((await storage("set", "local-lvm", "--disable", "--force", "--yes")).data).toMatchObject({ changed: true });
  });

  // SPECSFY: AC-010
  test("AC-010 permissions that cannot be read leave the protection as it was", async () => {
    pve.fail["GET /access/permissions"] = { status: 501, message: "not implemented" };
    pve.configs = { 100: {}, 102: {} };
    expect((await storage("remove", "local-lvm", "--dry-run")).data.plan.warning).toMatch(/1 disk .*no present configuration/);
  });
});

describe("password and storages of the system", () => {
  // SPECSFY: AC-010
  test("AC-010 changes the password, and the plan only says that it changes", async () => {
    const plan = await storage("set", "pbs", "--password-stdin", "--dry-run", "--json");
    expect(plan.data.plan).toMatchObject({ password: "changed", changes: [] });
    expect(plan.text).toMatch(/Password\s+changed/);
    const done = await storage("set", "pbs", "--password-stdin", "--yes", "--json");
    expect(pve.sent()).toEqual([["PUT /storage/pbs", { password: PASSWORD, digest: "d1" }]]);
    expectHidden(plan, done);
    await refused2(storage("set", "nas", "--password-stdin", "--yes"), /nfs.*password/);
    await refused2(storage("set", "guestsmb", "--password-stdin", "--yes"), /--username/);
    await refused2(storage("set", "guestsmb", "--username", "pve", "--yes"), /--password-stdin.*--password-env/);
  });

  // SPECSFY: AC-010
  test("AC-010 the local storage is neither removed nor turned off, also with --force", async () => {
    await refused(storage("remove", "local", "--yes"), /storage of the system/);
    await refused(storage("set", "local", "--disable", "--force", "--yes"), /storage of the system/);
    await refused(storage("set", "local", "--nodes", "pve1", "--force", "--yes"), /storage of the system/);
  });

  // SPECSFY: AC-010
  test("AC-010 turning off one in use by running machines needs --force", async () => {
    const plan = await storage("set", "local-lvm", "--disable", "--dry-run");
    expect(plan.data.plan).toMatchObject({ needsForce: true });
    await refused(storage("set", "local-lvm", "--disable", "--yes"), /vm 100 \(web\).*--force/);
    // Leaving the node of the machine out has the same effect.
    await refused(storage("set", "local-lvm", "--nodes", "pve2", "--yes"), /vm 100 \(web\).*--force/);
    expect((await storage("set", "local-lvm", "--disable", "--force", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /storage/local-lvm", { disable: "1", digest: "d1" }]]);
    pve.guests[0]!.status = "stopped";
    expect((await storage("set", "local-lvm", "--disable", "--dry-run")).data.plan.needsForce).toBe(false);
  });

  // SPECSFY: AC-010
  test("AC-010 taking out a content in use warns that it stops appearing", async () => {
    const plan = await storage("set", "nas", "--content", "iso", "--dry-run");
    expect(plan.data.plan.warning).toMatch(/1 backup .*no longer appear/);
    expect((await storage("set", "nas", "--content", "backup,iso,vztmpl", "--dry-run")).data.plan.warning).toBeNull();
  });
});

/** Refused, after other writes were already sent in the same case. */
async function refused2(result: ReturnType<typeof storage>, message: RegExp) {
  const before = pve.sent().length;
  const r = await result;
  expect(r.text).toMatch(message);
  expect(r.code).toBe(ExitCode.USAGE);
  expect(pve.sent()).toHaveLength(before);
}

describe("values refused before the request", () => {
  // SPECSFY: AC-011
  test("AC-011 the name, the type, the fields and the content of the type", async () => {
    const nfs = ["--type", "nfs", "--server", "10.0.0.5"];
    const dir = ["--type", "dir", "--path", "/mnt/x"];
    for (const [argv, message] of [
      [["1nas", ...nfs, "--export", "/a"], /starts with a letter/],
      [["x", ...nfs, "--export", "/a"], /two characters or more/],
      [["xx", "--type", "fita"], /fita.*dir, nfs, cifs, pbs, lvm, lvmthin, zfspool/],
      [["xx"], /--type/],
      [["xx", ...nfs], /--export/],
      [["xx", "--type", "dir", "--path", "dados"], /absolute/],
      [["xx", ...dir, "--content", "fotos"], /fotos.*images/],
      [["xx", ...dir, "--content", "none,iso"], /none/],
      [["xx", "--type", "lvm", "--vgname", "vg1", "--content", "backup"], /lvm.*does not take.*backup.*images, rootdir/],
      [["xx", ...nfs, "--export", "/a", "--share", "b"], /--share.*nfs/],
      [["xx", "--type", "nfs", "--server", "a b", "--export", "/a"], /--server/],
      [["xx", ...dir, "--prune-backups", "keep-all=1,keep-last=2"], /--prune-backups/],
    ] as Array<[string[], RegExp]>) await refused(storage("create", ...argv, "--yes"), message);
    // All of them come before the first request.
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 the fingerprint and the values of a Proxmox Backup Server", async () => {
    const pbs = ["create", "pbs2", "--type", "pbs", "--server", "10.0.0.9", "--datastore", "casa", "--password-stdin", "--yes"];
    await refused(storage(...pbs, "--fingerprint", "AA:BB"), /--fingerprint.*32/);
    await refused(storage(...pbs, "--username", "backup"), /user@realm/);
    await refused(storage(...pbs, "--namespace", "/a"), /--namespace/);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 a name that exists and a node that does not", async () => {
    await refused(storage("create", "local", "--type", "dir", "--path", "/mnt/x", "--yes"), /local already exists/);
    await refused(storage("create", "xx", "--type", "dir", "--path", "/mnt/x", "--nodes", "pve1,pve9", "--yes"), /No node "pve9".*pve1, pve2/, ExitCode.NOT_FOUND);
    await refused(storage("set", "nas", "--nodes", "pve9", "--yes"), /No node "pve9"/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-011
  test("AC-011 the message of Proxmox comes whole, with the password masked", async () => {
    pve.fail["POST /storage"] = { status: 500, message: `create storage failed: login with '${PASSWORD}' refused by 10.0.0.9` };
    const r = await storage(...PBS, "--password-stdin", "--yes", "--json");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("create storage failed: login with '***' refused by 10.0.0.9");
    expectHidden(r);
    pve.fail["POST /storage"] = { status: 403, message: "Permission check failed" };
    const denied = await storage(...NFS, "--yes");
    expect(denied.code).toBe(ExitCode.PERMISSION);
    expect(denied.text).toContain("Datastore.Allocate");
  });
});

// SPECSFY: AC-006
test("the parser does not repeat a value typed after --password-stdin", () => {
  const source = readFileSync(new URL("../core/cli/parser.ts", import.meta.url), "utf8");
  const line = source.split("\n").find((l) => l.includes("Too many arguments"))!;
  expect(line).not.toContain("args.slice");
  expect(line).toContain("were given");
});
