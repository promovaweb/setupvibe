/**
 * Proxmox backups: list, create, remove and restore through the commands, over
 * a fake API and a fake `pvesh` (spec 0092, AC-001 to AC-011).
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
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const VM_OLD = "local:backup/vzdump-qemu-100-2026_12_20-03_00_00.vma.zst";
const VM_PBS = "pbs:backup/vm/100/2026-12-21T03:00:00Z";
const CT = "local:backup/vzdump-lxc-101-2026_12_19-03_00_00.tar.zst";
const CT_FREE = "local:backup/vzdump-lxc-103-2026_12_18-03_00_00.tar.zst";
const at = (iso: string) => Date.parse(iso) / 1000;

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster with a folder and a Backup Server. `refuse` is the 500 of the next write. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const guests: Record<number, { type: string; name: string; status: string; node: string }> = {
    100: { type: "qemu", name: "web", status: "running", node: "pve1" },
    101: { type: "lxc", name: "banco", status: "running", node: "pve1" },
    102: { type: "qemu", name: "velha", status: "stopped", node: "pve1" },
    103: { type: "lxc", name: "ct-velho", status: "stopped", node: "pve1" },
    200: { type: "qemu", name: "outra", status: "stopped", node: "pve2" },
    300: { type: "qemu", name: "far", status: "running", node: "pve3" },
  };
  const row = (node: string, storage: string, plugintype: string, content: string, shared = 0, status = "available") => ({ node, storage, plugintype, content, shared, status });
  const storages = [
    row("pve1", "local", "dir", "iso,backup,vztmpl"),
    row("pve1", "local-lvm", "lvmthin", "images,rootdir"),
    row("pve1", "ssd", "lvmthin", "images"),
    row("pve1", "pbs", "pbs", "backup", 1),
    row("pve2", "pbs", "pbs", "backup", 1),
    row("pve2", "local-lvm", "lvmthin", "images,rootdir"),
    row("pve3", "pbs", "pbs", "backup", 1, "unknown"),
  ];
  // Perl sends numbers as text now and then: both forms are here.
  const content: Record<string, Array<Record<string, unknown>>> = {
    "pve1/local": [
      { volid: CT, vmid: "101", ctime: String(at("2026-12-19T03:00:00Z")), size: "1073741824", format: "tar.zst", content: "backup", protected: "1", notes: "banco\n" },
      { volid: VM_OLD, vmid: 100, ctime: at("2026-12-20T03:00:00Z"), size: 2147483648, format: "vma.zst", content: "backup", subtype: "qemu", notes: "antes do kernel" },
      { volid: CT_FREE, vmid: 103, ctime: at("2026-12-18T03:00:00Z"), size: 1024, format: "tar.zst", content: "backup" },
    ],
    pbs: [{ volid: VM_PBS, vmid: 100, ctime: at("2026-12-21T03:00:00Z"), size: 4096, format: "pbs-vm", content: "backup" }],
  };
  const calls: string[] = [];
  let polls = 0;
  const self = {
    guests, content, calls, storages, clock: 0, refuse: undefined as string | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    reads: () => calls.filter((c) => c.includes("/content")),
    drop: (name: string) => { self.storages = self.storages.filter((s) => s.storage !== name); },
    async handle(method: string, path: string, params: Record<string, string>): Promise<unknown> {
      const query = new URLSearchParams(params).toString();
      calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }];
      if (path === "/cluster/nextid") return "105";
      if (path === "/cluster/resources") return params.type === "storage" ? self.storages : Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g }));
      if (path.includes("/tasks/")) return ++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" };
      const upid = (kind: string, id: string | number) => { polls = 0; return `UPID:pve1:0001:0002:0003:${kind}:${id}:root@pam:`; };
      const store = path.match(/^\/nodes\/([^/]+)\/storage\/([^/]+)\/content(?:\/(.+))?$/);
      if (store) {
        const key = store[2] === "pbs" ? "pbs" : `${store[1]}/${store[2]}`;
        if (method === "DELETE") {
          content[key] = content[key]!.filter((b) => b.volid !== store[3]);
          return upid("imgdel", store[2]!);
        }
        return (content[key] ?? []).filter((b) => !params.vmid || String(b.vmid) === params.vmid);
      }
      if (method === "POST" && path.endsWith("/vzdump")) {
        const kind = guests[Number(params.vmid)]!.type;
        const key = params.storage === "pbs" ? "pbs" : `pve1/${params.storage}`;
        content[key]!.push({ volid: `${params.storage}:backup/vzdump-${kind}-${params.vmid}-novo`, vmid: Number(params.vmid), ctime: at("2026-12-25T12:00:00Z"), size: 10, format: "vma.zst", protected: Number(params.protected ?? 0) });
        return upid("vzdump", params.vmid!);
      }
      const m = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)(?:\/(\d+)\/status\/current)?$/);
      if (!m) throw new Error(`no route ${method} ${path}`);
      if (m[3]) return { status: guests[Number(m[3])]!.status };
      guests[Number(params.vmid)] = { type: m[2]!, name: "restaurada", status: "stopped", node: m[1]! };
      return upid(m[2] === "qemu" ? "qmrestore" : "vzrestore", params.vmid!);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-backup-"));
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

type Options = Record<string, string | boolean>;

async function backup(action: string, args: string[], options: Options = {}, json = false, deps: ProxmoxDeps = {}) {
  const server = pve;
  let command: Command = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      if (init.method !== "GET" && server.refuse) return Response.json({ data: null, message: server.refuse }, { status: 500 });
      const { pathname, search } = new URL(url);
      return Response.json({ data: await server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search))) });
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
    ...deps,
  });
  for (const name of ["backup", action]) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json, path: ["proxmox", "backup", action], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const list = (options?: Options) => backup("list", [], options);
const create = (vmid: string, options: Options) => backup("create", [vmid], options);
const remove = (volume: string, options: Options, json = false) => backup("remove", [volume], options, json);
const restore = (volume: string, options: Options, json = false) => backup("restore", [volume], options, json);

describe("proxmox backup list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings volume, storage, node, vmid, type, date, size, notes and protection", async () => {
    const listed = await list();
    expect(listed.code).toBe(0);
    expect(listed.data.connection).toBe("casa");
    expect(listed.data.backups).toEqual([
      { volid: VM_PBS, storage: "pbs", node: "pve1", vmid: 100, type: "qemu", createdAt: "2026-12-21T03:00:00.000Z", size: 4096, format: "pbs-vm", notes: null, protected: false },
      { volid: VM_OLD, storage: "local", node: "pve1", vmid: 100, type: "qemu", createdAt: "2026-12-20T03:00:00.000Z", size: 2147483648, format: "vma.zst", notes: "antes do kernel", protected: false },
      { volid: CT, storage: "local", node: "pve1", vmid: 101, type: "lxc", createdAt: "2026-12-19T03:00:00.000Z", size: 1073741824, format: "tar.zst", notes: "banco", protected: true },
      { volid: CT_FREE, storage: "local", node: "pve1", vmid: 103, type: "lxc", createdAt: "2026-12-18T03:00:00.000Z", size: 1024, format: "tar.zst", notes: null, protected: false },
    ]);
    for (const part of [VM_PBS, VM_OLD, CT]) expect(listed.text).toContain(part);
  });

  // SPECSFY: AC-001
  test("AC-001 reads only the storage that takes backups, and a shared one once", async () => {
    await list();
    expect(pve.reads().sort()).toEqual(["GET /nodes/pve1/storage/local/content?content=backup", "GET /nodes/pve1/storage/pbs/content?content=backup"]);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 a shared storage is read from an online node", async () => {
    pve.storages = [...pve.storages.filter((s) => s.storage === "pbs" && s.node === "pve3").map((s) => ({ ...s, status: "available" })), ...pve.storages.filter((s) => s.storage === "pbs" && s.node === "pve2")];
    await list();
    expect(pve.reads()).toEqual(["GET /nodes/pve2/storage/pbs/content?content=backup"]);
  });

  // SPECSFY: AC-001
  test("AC-001 a file with a name of its own keeps null where Proxmox knows nothing", async () => {
    pve.drop("pbs");
    pve.content["pve1/local"] = [{ volid: "local:backup/copia.tgz", format: "tgz" }, { volid: "local:backup/solto.bin" }];
    expect((await list()).data.backups).toMatchObject([
      { volid: "local:backup/copia.tgz", vmid: null, type: "lxc", createdAt: null, size: null },
      { volid: "local:backup/solto.bin", vmid: null, type: null, format: null },
    ]);
  });

  // SPECSFY: AC-002
  test("AC-002 --vmid keeps the guest, newest first", async () => {
    const listed = await list({ vmid: "100" });
    expect(listed.data.backups.map((b: any) => b.volid)).toEqual([VM_PBS, VM_OLD]);
    expect(pve.reads()).toContain("GET /nodes/pve1/storage/local/content?content=backup&vmid=100");
    expect((await list({ vmid: "abc" })).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: AC-002
  test("AC-002 --storage reads only that one", async () => {
    expect((await list({ storage: "pbs" })).data.backups.map((b: any) => b.volid)).toEqual([VM_PBS]);
    expect(pve.reads()).toEqual(["GET /nodes/pve1/storage/pbs/content?content=backup"]);
  });

  // SPECSFY: AC-002
  test("AC-002 without a backup it says so and ends with 0", async () => {
    for (const key of Object.keys(pve.content)) pve.content[key] = [];
    const listed = await list();
    expect(listed.code).toBe(0);
    expect(listed.data.backups).toEqual([]);
    expect(listed.text).toMatch(/no backup/i);
  });

  // SPECSFY: AC-002
  test("AC-002 a storage that is missing, takes no backup or is down has a readable cause", async () => {
    expect((await list({ storage: "sumiu" })).code).toBe(ExitCode.NOT_FOUND);
    expect((await list({ storage: "ssd" })).text).toContain("does not take backups");
    pve.storages = pve.storages.map((s) => (s.storage === "pbs" ? { ...s, status: "unknown" } : s));
    expect((await list({ storage: "pbs" })).text).toContain("not active");
    pve.content["pve1/local"] = [{ size: 1 }];
    expect((await list({ storage: "local" })).text).toContain("unexpected format");
  });
});

describe("proxmox backup create", () => {
  // SPECSFY: AC-003
  test("AC-003 the plan shows guest, node, storage, mode and compression, and writes nothing", async () => {
    pve.drop("pbs");
    const plan = await create("100", { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { connection: "casa", vmid: 100, type: "vm", name: "web", node: "pve1", storage: "local", mode: "snapshot", compress: "zstd", method: "POST", path: "/nodes/pve1/vzdump" } });
    for (const part of ["100", "web", "pve1", "local", "snapshot", "zstd"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 sends the request, follows the task and returns the new volume", async () => {
    pve = cluster({ polls: 2 });
    const done = await create("100", { storage: "local", yes: true });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/vzdump?vmid=100&storage=local&mode=snapshot&remove=0&compress=zstd"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:vzdump:100:root@pam:", exitStatus: "OK", backup: { volid: "local:backup/vzdump-qemu-100-novo", vmid: 100 } });
    expect(done.text).toContain("local:backup/vzdump-qemu-100-novo");
    expect(pve.clock).toBe(2000);
  });

  // SPECSFY: AC-003
  test("AC-003 the retention of the storage never deletes an older backup on its own", async () => {
    const plan = await create("100", { storage: "local", "dry-run": true });
    expect(plan.data.plan.params.remove).toBe(0);
    expect(plan.text).toMatch(/older backups are kept/i);
  });

  // SPECSFY: AC-003
  test("AC-003 without a terminal it asks for --yes, and a failed task keeps its message", async () => {
    expect((await create("100", { storage: "local" })).text).toContain("--yes");
    expect(pve.writes()).toEqual([]);
    pve = cluster({ exitstatus: "job errors: no space left on device" });
    const failed = await create("100", { storage: "local", yes: true });
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain("no space left on device");
  });

  // SPECSFY: AC-004
  test("AC-004 refuses a guest that does not exist or whose node is offline", async () => {
    const missing = await create("999", { yes: true });
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain("999");
    expect((await create("300", { yes: true })).text).toContain("offline");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses a storage that takes no backups or is not on the node", async () => {
    const wrong = await create("100", { storage: "ssd", yes: true });
    expect(wrong.code).toBe(ExitCode.USAGE);
    expect(wrong.text).toMatch(/"ssd" does not take backups/);
    const missing = await create("100", { storage: "sumiu", yes: true });
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toMatch(/"sumiu".*pve1/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses an unknown mode or compression, with the ones that exist", async () => {
    const mode = await create("100", { storage: "local", mode: "rapido", yes: true });
    expect(mode.code).toBe(ExitCode.USAGE);
    expect(mode.text).toContain("snapshot, suspend, stop");
    const compress = await create("100", { storage: "local", compress: "brotli", yes: true });
    expect(compress.code).toBe(ExitCode.USAGE);
    expect(compress.text).toContain("zstd, gzip, lzo, none");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 mode, compression, notes and protection go in the request, and stop warns", async () => {
    const options = { storage: "local", mode: "stop", compress: "gzip", notes: "antes da troca", protected: true };
    const plan = await create("101", { ...options, "dry-run": true });
    expect(plan.data.plan.warning).toMatch(/off while/);
    expect(plan.text).toContain("antes da troca");
    await create("101", { ...options, yes: true });
    expect(pve.writes()).toEqual(["POST /nodes/pve1/vzdump?vmid=101&storage=local&mode=stop&remove=0&compress=gzip&notes-template=antes+da+troca&protected=1"]);
  });

  // SPECSFY: AC-005
  test("AC-005 none goes as 0, and notes are escaped into one line", async () => {
    await create("100", { storage: "local", compress: "none", notes: "a\\b\nc", yes: true });
    const sent = new URLSearchParams(pve.writes()[0]!.split("?")[1]);
    expect(sent.get("compress")).toBe("0");
    expect(sent.get("notes-template")).toBe("a\\\\b\\nc");
  });

  // SPECSFY: AC-005
  test("AC-005 with more than one storage it asks for the choice, with their names", async () => {
    const refused = await create("100", { yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    for (const part of ["--storage", "local", "pbs"]) expect(refused.text).toContain(part);
    pve.drop("local");
    pve.drop("pbs");
    expect((await create("100", { yes: true })).text).toMatch(/no active storage.*backups/i);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 a Backup Server takes no compression, and the plan says why", async () => {
    const plan = await create("100", { storage: "pbs", compress: "gzip", "dry-run": true });
    expect(plan.data.plan.compress).toBeNull();
    expect(plan.data.plan.params).not.toHaveProperty("compress");
    expect(plan.text).toMatch(/Backup Server compresses/);
  });

  // SPECSFY: AC-005
  test("AC-005 waits 1800 s by default or --timeout, then says it goes on, with the UPID", async () => {
    pve = cluster({ polls: 100_000 });
    const late = await create("100", { storage: "local", yes: true });
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/backup.*continues in Proxmox/);
    expect(late.text).toContain("UPID:pve1:0001:0002:0003:vzdump:100:root@pam:");
    expect(pve.clock).toBe(1_800_000);
    pve = cluster({ polls: 100_000 });
    expect((await create("100", { storage: "local", yes: true, timeout: "5" })).text).toContain("5 s");
    expect(pve.clock).toBe(5000);
  });
});

describe("proxmox backup remove", () => {
  // SPECSFY: AC-006
  test("AC-006 the plan shows guest, date, size and that there is no way back", async () => {
    const plan = await remove(VM_OLD, { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ volume: VM_OLD, vmid: 100, node: "pve1", method: "DELETE", path: `/nodes/pve1/storage/local/content/${VM_OLD}`, backup: { size: 2147483648 } });
    for (const part of ["100", "2026-12-20T03:00:00.000Z", "2.0 GB", "cannot be undone"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 with the volume typed it deletes, waits for the task and the backup is gone", async () => {
    const done = await remove(VM_OLD, { confirm: VM_OLD });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual([`DELETE /nodes/pve1/storage/local/content/${VM_OLD}`]);
    expect(done.data).toMatchObject({ removed: true, upid: "UPID:pve1:0001:0002:0003:imgdel:local:root@pam:", exitStatus: "OK" });
    expect((await list()).data.backups.map((b: any) => b.volid)).not.toContain(VM_OLD);
  });

  // SPECSFY: AC-006
  test("AC-006 the volume goes encoded in the address", async () => {
    const urls: string[] = [];
    const server = pve;
    await backup("remove", [VM_PBS], { confirm: VM_PBS }, false, {
      fetch: async (url, init) => {
        if (init.method === "DELETE") urls.push(url);
        const { pathname, search } = new URL(url);
        return Response.json({ data: await server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(search))) });
      },
    });
    expect(urls).toEqual(["https://pve.casa:8006/api2/json/nodes/pve1/storage/pbs/content/pbs%3Abackup/vm/100/2026-12-21T03%3A00%3A00Z"]);
  });

  // SPECSFY: AC-007
  test("AC-007 a protected backup is refused, telling to take the protection off", async () => {
    for (const options of [{ confirm: CT }, { "dry-run": true }] as Options[]) {
      const refused = await remove(CT, options);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toMatch(/protected.*in Proxmox/);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 --yes does not replace the volume, with or without --json, nor does another one", async () => {
    for (const json of [false, true]) {
      const refused = await remove(VM_OLD, { yes: true }, json);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain(`--confirm ${VM_OLD}`);
    }
    for (const confirm of [VM_PBS, "", "100"]) expect((await remove(VM_OLD, { confirm })).code).toBe(ExitCode.USAGE);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 a volume that does not exist is refused, naming the storage", async () => {
    const gone = "local:backup/vzdump-qemu-100-sumiu.vma.zst";
    const refused = await remove(gone, { confirm: gone });
    expect(refused.code).toBe(ExitCode.NOT_FOUND);
    expect(refused.text).toMatch(/no backup.*"local"/i);
    expect((await remove("sumiu:backup/x", { confirm: "sumiu:backup/x" })).code).toBe(ExitCode.NOT_FOUND);
    expect((await remove("sem-storage", { confirm: "sem-storage" })).code).toBe(ExitCode.USAGE);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 the same volume on the local storage of two nodes is not guessed", async () => {
    pve.storages.push({ node: "pve2", storage: "local", plugintype: "dir", content: "backup", shared: 0, status: "available" });
    pve.content["pve2/local"] = [{ volid: VM_OLD, vmid: 100 }];
    const refused = await remove(VM_OLD, { confirm: VM_OLD });
    expect(refused.code).toBe(ExitCode.USAGE);
    for (const part of ["pve1", "pve2"]) expect(refused.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 the parser takes --yes on remove and restore, so the answer asks for the text", () => {
    const root: Command = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db })] };
    expect(parse(root, ["proxmox", "backup", "remove", VM_OLD, "--yes"]).options.yes).toBe(true);
    expect(parse(root, ["proxmox", "backup", "restore", VM_OLD, "--vmid", "102", "--force", "--yes"]).options).toMatchObject({ yes: true, force: true, vmid: "102" });
  });
});

describe("proxmox backup restore", () => {
  // SPECSFY: AC-008
  test("AC-008 the plan takes the next free id and shows backup, node and storage", async () => {
    const plan = await restore(VM_OLD, { storage: "local-lvm", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(pve.calls).toContain("GET /cluster/nextid");
    expect(plan.data.plan).toMatchObject({ volume: VM_OLD, vmid: 105, type: "vm", node: "pve1", storage: "local-lvm", replaces: null, warning: null, method: "POST", path: "/nodes/pve1/qemu" });
    for (const part of [VM_OLD, "105", "pve1", "local-lvm"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-008
  test("AC-008 a VM goes with archive and returns the new guest", async () => {
    const done = await restore(VM_OLD, { storage: "local-lvm", yes: true });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "105", archive: VM_OLD, storage: "local-lvm", unique: "1" })}`]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmrestore:105:root@pam:", exitStatus: "OK", guest: { vmid: 105, name: "restaurada", type: "vm", node: "pve1", status: "stopped" } });
    expect(done.text).toContain("105");
  });

  // SPECSFY: AC-008
  test("AC-008 a container goes with ostemplate and restore, and a protected backup can be restored", async () => {
    expect((await restore(CT, { storage: "local-lvm", yes: true })).code).toBe(0);
    expect(pve.writes()).toEqual([`POST /nodes/pve1/lxc?${new URLSearchParams({ vmid: "105", ostemplate: CT, restore: "1", storage: "local-lvm", unique: "1" })}`]);
  });

  // SPECSFY: AC-008
  test("AC-008 --vmid is used as given, and the wait is 1800 s", async () => {
    pve = cluster({ polls: 100_000 });
    const late = await restore(VM_OLD, { vmid: "120", yes: true });
    expect(pve.calls).not.toContain("GET /cluster/nextid");
    expect(pve.writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "120", archive: VM_OLD, unique: "1" })}`]);
    expect(late.text).toMatch(/restore.*continues in Proxmox.*UPID:/);
    expect(pve.clock).toBe(1_800_000);
  });

  // SPECSFY: AC-008
  test("AC-008 a copy gets new MAC addresses, and the plan says so; a replaced guest keeps the ones of the backup", async () => {
    for (const [volume, vmid] of [[VM_OLD, "120"], [CT, "121"]] as const) {
      const copy = await restore(volume, { vmid, "dry-run": true });
      expect(copy.data.plan, volume).toMatchObject({ unique: true, params: { unique: 1 } });
      expect(copy.text).toMatch(/new MAC addresses/);
    }
    // --force on a free id replaces nothing, so it is a copy too.
    expect((await restore(VM_OLD, { vmid: "120", force: true, "dry-run": true })).data.plan.params).toMatchObject({ unique: 1 });
    for (const [volume, vmid] of [[VM_OLD, "102"], [CT, "103"]] as const) {
      const over = await restore(volume, { vmid, force: true, "dry-run": true });
      expect(over.data.plan.unique, volume).toBe(false);
      expect(over.data.plan.params).not.toHaveProperty("unique");
      expect(over.text).not.toMatch(/new MAC addresses/);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 the plan says that the disks of the guest are replaced", async () => {
    const plan = await restore(VM_OLD, { vmid: "102", force: true, "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ vmid: 102, replaces: { vmid: 102, name: "velha", status: "stopped" } });
    expect(plan.data.plan.warning).toMatch(/disks of vm 102.*replaced/);
    for (const part of ["velha", VM_OLD, plan.data.plan.warning]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 with the vmid typed it sends force", async () => {
    const done = await restore(VM_OLD, { vmid: "102", force: true, confirm: "102" });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual([`POST /nodes/pve1/qemu?${new URLSearchParams({ vmid: "102", archive: VM_OLD, force: "1" })}`]);
  });

  // SPECSFY: AC-009
  test("AC-009 without --force an id in use is refused, telling how to overwrite", async () => {
    const refused = await restore(VM_OLD, { vmid: "102", yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/102 is already in use/);
    expect(refused.text).toContain("--force --confirm 102");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 the restore runs on the node of the guest, which must reach the backup", async () => {
    expect((await restore(VM_PBS, { vmid: "200", force: true, confirm: "200" })).code).toBe(0);
    expect(pve.writes()).toEqual([`POST /nodes/pve2/qemu?${new URLSearchParams({ vmid: "200", archive: VM_PBS, force: "1" })}`]);
    const refused = await restore(VM_OLD, { vmid: "200", force: true, confirm: "200" });
    expect(refused.code).toBe(ExitCode.USAGE);
    for (const part of ["pve1", "pve2"]) expect(refused.text).toContain(part);
    expect(pve.writes()).toHaveLength(1);
  });

  // SPECSFY: AC-010
  test("AC-010 a running guest is refused, telling to shut it down", async () => {
    const refused = await restore(VM_OLD, { vmid: "100", force: true, confirm: "100" });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/shut it down/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 --force needs the vmid typed; --yes and another id do not serve", async () => {
    for (const json of [false, true]) expect((await restore(VM_OLD, { vmid: "102", force: true, yes: true }, json)).text).toContain("--confirm 102");
    expect((await restore(VM_OLD, { vmid: "102", force: true, confirm: "100" })).code).toBe(ExitCode.USAGE);
    expect((await restore(VM_OLD, { force: true, yes: true })).text).toContain("--vmid");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 an id out of the range and a guest of the other type are refused", async () => {
    for (const vmid of ["99", "1000000000", "abc", ""]) {
      const refused = await restore(VM_OLD, { vmid, yes: true });
      expect(refused.code, vmid).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("100 to 999999999");
    }
    const other = await restore(VM_OLD, { vmid: "103", force: true, confirm: "103" });
    expect(other.code).toBe(ExitCode.USAGE);
    expect(other.text).toMatch(/backup is of a VM.*103 is a container/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 a storage that does not keep these disks is refused, and so is a missing backup", async () => {
    expect((await restore(CT, { storage: "ssd", yes: true })).text).toMatch(/"ssd" does not take container disks/);
    expect((await restore(VM_OLD, { storage: "sumiu", yes: true })).code).toBe(ExitCode.NOT_FOUND);
    expect((await restore("local:backup/sumiu", { yes: true })).code).toBe(ExitCode.NOT_FOUND);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 the refusal of Proxmox arrives whole", async () => {
    pve.refuse = "Permission check failed (/vms/105, VM.Allocate)";
    expect((await restore(VM_OLD, { yes: true })).text).toContain("Permission check failed (/vms/105, VM.Allocate)");
  });
});

describe("proxmox backups through pvesh", () => {
  /** Runs one action on a local connection and returns the `pvesh` calls. */
  async function local(action: string, args: string[], options: Options) {
    addConnection({ name: "no", local: true }, { db, which: () => true });
    const argvs: string[][] = [];
    const done = await backup(action, args, { connection: "no", ...options }, false, {
      isRoot: () => true,
      run: async (argv) => {
        argvs.push(argv);
        const params: Record<string, string> = {};
        for (let i = 3; i < argv.length - 2; i += 2) params[argv[i]!.slice(2)] = argv[i + 1]!;
        const method = ({ get: "GET", create: "POST", delete: "DELETE" } as Record<string, string>)[argv[1]!]!;
        return { code: 0, stdout: JSON.stringify(await pve.handle(method, argv[2]!, params)), stderr: "" };
      },
    });
    expect(done.code).toBe(0);
    return { done, argvs, writes: argvs.filter((a) => a[1] !== "get"), polls: argvs.filter((a) => a[2] === `/nodes/pve1/tasks/${done.data.upid}/status`).length };
  }
  const JSON_FORMAT = ["--output-format", "json"];

  // SPECSFY: AC-011
  test("AC-011 lists with pvesh get", async () => {
    const { done, argvs } = await local("list", [], {});
    expect(done.data.backups).toHaveLength(4);
    expect(argvs).toContainEqual(["pvesh", "get", "/nodes/pve1/storage/local/content", "--content", "backup", ...JSON_FORMAT]);
  });

  // SPECSFY: AC-011
  test("AC-011 creates with pvesh create and follows the task with pvesh", async () => {
    const { writes, polls } = await local("create", ["100"], { storage: "local", yes: true });
    expect(writes).toEqual([["pvesh", "create", "/nodes/pve1/vzdump", "--vmid", "100", "--storage", "local", "--mode", "snapshot", "--remove", "0", "--compress", "zstd", ...JSON_FORMAT]]);
    expect(polls).toBe(2);
  });

  // SPECSFY: AC-011
  test("AC-011 restores with pvesh create", async () => {
    const { writes, polls } = await local("restore", [VM_OLD], { yes: true });
    expect(writes).toEqual([["pvesh", "create", "/nodes/pve1/qemu", "--vmid", "105", "--archive", VM_OLD, "--unique", "1", ...JSON_FORMAT]]);
    expect(polls).toBe(2);
  });

  // SPECSFY: AC-011
  test("AC-011 removes with pvesh delete, the volume as it is", async () => {
    const { writes, polls } = await local("remove", [VM_OLD], { confirm: VM_OLD });
    expect(writes).toEqual([["pvesh", "delete", `/nodes/pve1/storage/local/content/${VM_OLD}`, ...JSON_FORMAT]]);
    expect(polls).toBe(2);
  });
});
