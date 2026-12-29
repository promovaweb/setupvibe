/**
 * Proxmox snapshots: list, create, rollback and remove through the commands,
 * over a fake API and a fake `pvesh` (spec 0091, AC-001 to AC-008).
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

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
const CURRENT = { name: "current", description: "You are here!", parent: "antes-upgrade", running: 1 };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster: three guests with their snapshots and the requests it received. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const guests: Record<number, { type: string; name: string; status: string; node: string }> = {
    100: { type: "qemu", name: "web", status: "running", node: "pve1" },
    101: { type: "lxc", name: "db", status: "running", node: "pve1" },
    102: { type: "qemu", name: "off", status: "stopped", node: "pve1" },
    300: { type: "qemu", name: "far", status: "running", node: "pve2" },
  };
  // Perl sends numbers as text now and then: both forms are here.
  const snapshots: Record<number, Array<Record<string, unknown>>> = {
    100: [
      { name: "limpo", description: "", snaptime: 1766577600, vmstate: 0 },
      CURRENT,
      { name: "antes-upgrade", description: "antes do upgrade\n", snaptime: "1766664000", parent: "limpo", vmstate: "1" },
    ],
    101: [{ name: "ct-limpo", snaptime: 1766577600 }, CURRENT],
    102: [CURRENT],
  };
  const calls: string[] = [];
  let polls = 0;
  const self = {
    guests, snapshots, calls, clock: 0,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    async handle(method: string, path: string, params: Record<string, string>): Promise<unknown> {
      const query = new URLSearchParams(params).toString();
      calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "offline" }];
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g }));
      if (path.includes("/tasks/")) return ++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" };
      const m = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/(status\/current|snapshot)(?:\/([^/]+))?(\/rollback)?$/);
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return { digest: "x" };
      if (!m) throw new Error(`no route ${method} ${path}`);
      const vmid = Number(m[1]);
      if (m[2] === "status/current") return { status: guests[vmid]!.status };
      if (method === "GET") return snapshots[vmid];
      polls = 0;
      if (method === "DELETE") snapshots[vmid] = snapshots[vmid]!.filter((s) => s.name !== m[3]);
      // Without the memory in the snapshot, Proxmox leaves the guest stopped.
      else if (m[4]) guests[vmid]!.status = "stopped";
      else snapshots[vmid]!.push({ name: params.snapname, description: params.description, snaptime: 1766700000, vmstate: Number(params.vmstate ?? 0) });
      return `UPID:pve1:0001:0002:0003:${method === "DELETE" ? "qmdelsnapshot" : m[4] ? "qmrollback" : "qmsnapshot"}:${vmid}:root@pam:`;
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-snap-"));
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

async function snapshot(action: string, args: string[], options: Record<string, string | boolean> = {}, deps: ProxmoxDeps = {}, json = false) {
  const server = pve;
  let command: Command = createProxmoxCommand({
    db,
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return Response.json({ data: await server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search))) });
    },
    clock: () => server.clock,
    sleep: async (ms) => { server.clock += ms; },
    ...deps,
  });
  for (const name of ["snapshot", action]) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json, path: ["proxmox", "snapshot", action], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox snapshots", () => {
  // SPECSFY: AC-001
  test("AC-001 lists name, description, date, parent and memory, newest first", async () => {
    const listed = await snapshot("list", ["100"]);
    expect(listed.code).toBe(0);
    expect(listed.data).toMatchObject({ connection: "casa", vmid: 100 });
    expect(listed.data.snapshots).toEqual([
      { name: "antes-upgrade", description: "antes do upgrade", createdAt: "2025-12-25T12:00:00.000Z", parent: "limpo", vmstate: true },
      { name: "limpo", description: null, createdAt: "2025-12-24T12:00:00.000Z", parent: null, vmstate: false },
    ]);
  });

  // SPECSFY: AC-001
  test("AC-001 the current entry of Proxmox is not a snapshot", async () => {
    const listed = await snapshot("list", ["100"]);
    expect(listed.text).toContain("antes-upgrade");
    expect(listed.text).not.toContain("current");
    expect(listed.text).not.toContain("You are here");
  });

  // SPECSFY: AC-001
  test("AC-001 reads the snapshot path of the VM and writes nothing", async () => {
    await snapshot("list", ["100"]);
    expect(pve.calls).toContain("GET /nodes/pve1/qemu/100/snapshot");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-002
  test("AC-002 a guest with only the current entry has no snapshot and ends with 0", async () => {
    const listed = await snapshot("list", ["102"]);
    expect(listed.code).toBe(0);
    expect(listed.data.snapshots).toEqual([]);
    expect(listed.text).toMatch(/no snapshot/i);
  });

  // SPECSFY: AC-002
  test("AC-002 a container uses the lxc path and never keeps memory", async () => {
    const listed = await snapshot("list", ["101"]);
    expect(pve.calls).toContain("GET /nodes/pve1/lxc/101/snapshot");
    expect(listed.data.snapshots).toMatchObject([{ name: "ct-limpo", vmstate: false }]);
  });

  // SPECSFY: AC-002
  test("AC-002 an unknown guest, an offline node and a strange answer have a readable cause", async () => {
    expect((await snapshot("list", ["999"])).code).toBe(ExitCode.NOT_FOUND);
    expect((await snapshot("list", ["300"])).text).toContain("pve2");
    pve.snapshots[102] = [{ description: "no name" }];
    const strange = await snapshot("list", ["102"]);
    expect(strange.code).toBe(ExitCode.NETWORK_OR_API);
    expect(strange.text).toContain("unexpected format");
  });

  // SPECSFY: AC-003
  test("AC-003 the dry run shows guest, node, name and description and writes nothing", async () => {
    const plan = await snapshot("create", ["100", "novo"], { "dry-run": true, description: "antes do kernel" });
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { connection: "casa", vmid: 100, node: "pve1", type: "vm", action: "create", name: "novo", description: "antes do kernel", vmstate: false, method: "POST", path: "/nodes/pve1/qemu/100/snapshot" } });
    for (const part of ["casa", "pve1", "100", "web", "novo", "antes do kernel"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 sends name and description, follows the task and returns the snapshot", async () => {
    pve = cluster({ polls: 2 });
    const done = await snapshot("create", ["100", "novo"], { yes: true, description: "antes do kernel" });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot?snapname=novo&description=antes+do+kernel"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmsnapshot:100:root@pam:", exitStatus: "OK", snapshot: { name: "novo", description: "antes do kernel" } });
    expect(done.text).toContain("OK");
    expect(pve.clock).toBe(2000);
  });

  // SPECSFY: AC-003
  test("AC-003 --vmstate goes only when asked, on a running VM", async () => {
    const done = await snapshot("create", ["100", "com-memoria"], { yes: true, vmstate: true });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot?snapname=com-memoria&vmstate=1"]);
  });

  // SPECSFY: AC-003
  test("AC-003 without a terminal it asks for --yes, and a failed task keeps its message", async () => {
    const refused = await snapshot("create", ["100", "novo"]);
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("--yes");
    expect(pve.writes()).toEqual([]);
    pve = cluster({ exitstatus: "snapshot feature is not available" });
    const failed = await snapshot("create", ["100", "novo"], { yes: true });
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain("snapshot feature is not available");
    expect(failed.text).toContain("UPID:");
  });

  // SPECSFY: AC-004
  test("AC-004 refuses an invalid name before any write", async () => {
    for (const name of ["9inicio", "com espaço", "a", "x".repeat(41), "a/b", "-a", "current", "pending"]) {
      const refused = await snapshot("create", ["100", name], { yes: true });
      expect(refused.code, name).toBe(ExitCode.USAGE);
    }
    expect((await snapshot("create", ["100", "9inicio"], { yes: true })).text).toMatch(/start with a letter/);
    expect((await snapshot("create", ["100", "com espaço"], { yes: true })).text).toMatch(/letters, digits, hyphens and underscores/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses a name that already exists", async () => {
    const refused = await snapshot("create", ["100", "antes-upgrade"], { yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("already has a snapshot");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses --vmstate on a stopped VM", async () => {
    const refused = await snapshot("create", ["102", "parada"], { yes: true, vmstate: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/memory.*running/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 refuses --vmstate on a container", async () => {
    const refused = await snapshot("create", ["101", "ct"], { yes: true, vmstate: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("container");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 the rollback plan warns about the loss and writes nothing", async () => {
    const plan = await snapshot("rollback", ["100", "limpo"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.text).toMatch(/changed after "limpo".*lost/);
    expect(plan.data.plan).toMatchObject({ action: "rollback", name: "limpo", method: "POST", path: "/nodes/pve1/qemu/100/snapshot/limpo/rollback" });
    expect(plan.data.plan.warning).toMatch(/lost/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-005
  test("AC-005 with the name typed it goes back and reports the task and the new state", async () => {
    const done = await snapshot("rollback", ["100", "limpo"], { confirm: "limpo" });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/snapshot/limpo/rollback"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmrollback:100:root@pam:", exitStatus: "OK", status: "stopped" });
    expect(done.text).toContain("stopped");
  });

  // SPECSFY: AC-005
  test("AC-005 at the time limit it gives the UPID and says the task goes on", async () => {
    pve = cluster({ polls: 1000 });
    const late = await snapshot("rollback", ["101", "ct-limpo"], { confirm: "ct-limpo", timeout: "5" });
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/still running in Proxmox/);
    expect(late.text).toContain("UPID:");
    expect(pve.clock).toBe(5000);
  });

  // SPECSFY: AC-006
  test("AC-006 --yes does not replace the name, with or without --json", async () => {
    for (const json of [false, true]) {
      const refused = await snapshot("rollback", ["100", "limpo"], { yes: true }, {}, json);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("--confirm limpo");
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 refuses a confirmation different from the name", async () => {
    for (const confirm of ["outro", "LIMPO", ""]) expect((await snapshot("rollback", ["100", "limpo"], { confirm })).code).toBe(ExitCode.USAGE);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 a snapshot that does not exist is refused with the ones that do", async () => {
    const refused = await snapshot("rollback", ["100", "sumiu"], { confirm: "sumiu" });
    expect(refused.code).toBe(ExitCode.NOT_FOUND);
    for (const part of ["sumiu", "antes-upgrade", "limpo"]) expect(refused.text).toContain(part);
    expect((await snapshot("rollback", ["102", "sumiu"], { confirm: "sumiu" })).text).toMatch(/no snapshot/i);
    expect((await snapshot("rollback", ["100", "current"], { confirm: "current" })).code).toBe(ExitCode.NOT_FOUND);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 with the name typed it deletes the snapshot and waits for the task", async () => {
    const done = await snapshot("remove", ["100", "limpo"], { confirm: "limpo" });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["DELETE /nodes/pve1/qemu/100/snapshot/limpo"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmdelsnapshot:100:root@pam:", exitStatus: "OK" });
    expect((await snapshot("list", ["100"])).data.snapshots.map((s: any) => s.name)).toEqual(["antes-upgrade"]);
  });

  // SPECSFY: AC-007
  test("AC-007 --yes does not replace the name", async () => {
    const refused = await snapshot("remove", ["100", "limpo"], { yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("--confirm limpo");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 the parser takes --yes on rollback and remove, so the answer asks for the name", () => {
    const root: Command = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db })] };
    for (const action of ["rollback", "remove"]) {
      const { command, options } = parse(root, ["proxmox", "snapshot", action, "100", "limpo", "--yes"]);
      expect(command.name).toBe(action);
      expect(options.yes).toBe(true);
      expect(command.options!.find((o) => o.name === "--yes")!.hidden).toBe(true);
    }
  });

  // SPECSFY: AC-007
  test("AC-007 the plan shows the DELETE, and a missing snapshot is refused", async () => {
    const plan = await snapshot("remove", ["101", "ct-limpo"], { "dry-run": true });
    expect(plan.data.plan).toMatchObject({ method: "DELETE", path: "/nodes/pve1/lxc/101/snapshot/ct-limpo" });
    const refused = await snapshot("remove", ["100", "sumiu"], { confirm: "sumiu" });
    expect(refused.code).toBe(ExitCode.NOT_FOUND);
    expect(refused.text).toContain("limpo");
    expect(pve.writes()).toEqual([]);
  });

  /** Runs one action on a local connection and returns the `pvesh` writes and task reads. */
  async function local(action: string, name: string, options: Record<string, string | boolean>) {
    addConnection({ name: "no", local: true }, { db, which: () => true });
    const argvs: string[][] = [];
    const deps: ProxmoxDeps = {
      isRoot: () => true,
      run: async (argv) => {
        argvs.push(argv);
        const params: Record<string, string> = {};
        for (let i = 3; i < argv.length - 2; i += 2) params[argv[i]!.slice(2)] = argv[i + 1]!;
        const method = ({ get: "GET", create: "POST", delete: "DELETE" } as Record<string, string>)[argv[1]!]!;
        return { code: 0, stdout: JSON.stringify(await pve.handle(method, argv[2]!, params)), stderr: "" };
      },
    };
    const done = await snapshot(action, ["100", name], { connection: "no", ...options }, deps);
    expect(done.code).toBe(0);
    expect(done.data.exitStatus).toBe("OK");
    return { writes: argvs.filter((a) => a[1] !== "get"), polls: argvs.filter((a) => a[1] === "get" && a[2] === `/nodes/pve1/tasks/${done.data.upid}/status`).length };
  }

  // SPECSFY: AC-008
  test("AC-008 creates through pvesh create and follows the task with pvesh", async () => {
    const { writes, polls } = await local("create", "novo", { yes: true, description: "a b" });
    expect(writes).toEqual([["pvesh", "create", "/nodes/pve1/qemu/100/snapshot", "--snapname", "novo", "--description", "a b", "--output-format", "json"]]);
    expect(polls).toBe(2);
  });

  // SPECSFY: AC-008
  test("AC-008 goes back through pvesh create on the rollback path", async () => {
    const { writes, polls } = await local("rollback", "limpo", { confirm: "limpo" });
    expect(writes).toEqual([["pvesh", "create", "/nodes/pve1/qemu/100/snapshot/limpo/rollback", "--output-format", "json"]]);
    expect(polls).toBe(2);
  });

  // SPECSFY: AC-008
  test("AC-008 deletes through pvesh delete", async () => {
    const { writes, polls } = await local("remove", "limpo", { confirm: "limpo" });
    expect(writes).toEqual([["pvesh", "delete", "/nodes/pve1/qemu/100/snapshot/limpo", "--output-format", "json"]]);
    expect(polls).toBe(2);
  });
});
