/**
 * Proxmox clone and removal of VMs and containers through the commands, over a
 * fake API (spec 0091, AC-009 to AC-014).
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
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

interface FakeGuest { type: string; name: string; status: string; node: string; template?: number }

/** Simulated cluster that clones and deletes guests. `refuse` is the 500 of the next write. */
function cluster(task: { polls?: number; exitstatus?: string } = {}) {
  const guests: Record<number, FakeGuest> = {
    100: { type: "qemu", name: "web", status: "running", node: "pve1" },
    101: { type: "lxc", name: "banco", status: "running", node: "pve1" },
    102: { type: "qemu", name: "velha", status: "stopped", node: "pve1" },
    103: { type: "lxc", name: "ct-velho", status: "stopped", node: "pve1" },
    300: { type: "qemu", name: "far", status: "running", node: "pve3" },
    9000: { type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
  };
  const configs: Record<number, Record<string, unknown>> = {
    102: { name: "velha", scsi0: "local-lvm:vm-102-disk-0,size=32G", ide0: "local-lvm:vm-102-cloudinit,media=cdrom", ide2: "local:iso/debian.iso,media=cdrom,size=600M", unused0: "local-lvm:vm-102-disk-1" },
    103: { hostname: "ct-velho", rootfs: "local-lvm:vm-103-disk-0,size=8G", mp0: "/srv/dados,mp=/dados" },
    9000: { name: "base", scsi0: "local-lvm:base-9000-disk-0,size=10G" },
  };
  const calls: string[] = [];
  let polls = 0;
  const self = {
    guests, calls, clock: 0, refuse: undefined as string | undefined,
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    async handle(method: string, path: string, params: Record<string, string>): Promise<unknown> {
      const query = new URLSearchParams(params).toString();
      calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }];
      if (path === "/cluster/nextid") return "105";
      if (path === "/cluster/resources") return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g }));
      if (path.includes("/tasks/")) return ++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" };
      const m = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)\/(\d+)(?:\/(status\/current|config|clone))?$/);
      if (!m) throw new Error(`no route ${method} ${path}`);
      const vmid = Number(m[3]);
      if (m[4] === "status/current") return { status: guests[vmid]!.status };
      if (m[4] === "config") return configs[vmid] ?? {};
      polls = 0;
      if (method === "DELETE") delete guests[vmid];
      else guests[Number(params.newid)] = { type: m[2]!, name: (params.name ?? params.hostname)!, status: "stopped", node: params.target ?? m[1]! };
      return `UPID:pve1:0001:0002:0003:${method === "DELETE" ? "qmdestroy" : "qmclone"}:${vmid}:root@pam:`;
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-life-"));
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

async function run(path: string, args: string[], options: Record<string, string | boolean> = {}, json = false) {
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
  });
  for (const name of path.split(" ")) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args, options, json, path: ["proxmox", ...path.split(" ")], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}
const clone = (vmid: string, options: Record<string, string | boolean>) => run("guest clone", [vmid], options);
const remove = (vmid: string, options: Record<string, string | boolean>, json = false) => run("guest remove", [vmid], options, json);

describe("proxmox clone", () => {
  // SPECSFY: AC-009
  test("AC-009 the plan of a template takes the next free id and is linked", async () => {
    const plan = await clone("9000", { name: "web-02", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(pve.calls).toContain("GET /cluster/nextid");
    expect(plan.data).toMatchObject({ dryRun: true, plan: { vmid: 9000, newid: 105, newName: "web-02", mode: "linked", node: "pve1", target: "pve1", method: "POST", path: "/nodes/pve1/qemu/9000/clone" } });
    for (const part of ["9000", "105", "web-02", "linked", "pve1"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 a common guest is full by default and a template takes --full", async () => {
    expect((await clone("100", { name: "copia", "dry-run": true })).data.plan.mode).toBe("full");
    expect((await clone("9000", { name: "copia", full: true, "dry-run": true })).data.plan.mode).toBe("full");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 --newid is used as given, without asking for the next one", async () => {
    const plan = await clone("100", { name: "copia", newid: "120", target: "pve2", storage: "local-lvm", "dry-run": true });
    expect(plan.data.plan).toMatchObject({ newid: 120, target: "pve2", storage: "local-lvm" });
    expect(pve.calls).not.toContain("GET /cluster/nextid");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 a full clone sends id, name, mode, node and storage and returns the new guest", async () => {
    const done = await clone("100", { name: "web-copia", newid: "120", full: true, target: "pve2", storage: "local-lvm", yes: true });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/clone?newid=120&name=web-copia&full=1&target=pve2&storage=local-lvm"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmclone:100:root@pam:", exitStatus: "OK", guest: { vmid: 120, name: "web-copia", type: "vm", node: "pve2", status: "stopped" } });
    expect(done.text).toContain("120");
  });

  // SPECSFY: AC-010
  test("AC-010 a container sends hostname, and a linked clone sends full 0", async () => {
    expect((await clone("101", { name: "banco-copia", full: true, yes: true })).code).toBe(0);
    expect((await clone("9000", { name: "web-02", newid: "121", yes: true })).code).toBe(0);
    expect(pve.writes()).toEqual([
      "POST /nodes/pve1/lxc/101/clone?newid=105&hostname=banco-copia&full=1",
      "POST /nodes/pve1/qemu/9000/clone?newid=121&name=web-02&full=0",
    ]);
  });

  // SPECSFY: AC-010
  test("AC-010 waits up to 600 s by default, then says the clone goes on, with the UPID", async () => {
    pve = cluster({ polls: 100_000 });
    const late = await clone("100", { name: "copia", yes: true });
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/clone.*continues in Proxmox/);
    expect(late.text).toContain("UPID:pve1:0001:0002:0003:qmclone:100:root@pam:");
    expect(pve.clock).toBe(600_000);
  });

  // SPECSFY: AC-010
  test("AC-010 --timeout changes the limit, and without a terminal it asks for --yes", async () => {
    pve = cluster({ polls: 100_000 });
    expect((await clone("100", { name: "copia", yes: true, timeout: "5" })).text).toContain("5 s");
    expect(pve.clock).toBe(5000);
    pve = cluster();
    expect((await clone("100", { name: "copia" })).text).toContain("--yes");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 a linked clone only comes from a template, and takes no storage", async () => {
    const refused = await clone("100", { name: "copia", linked: true, yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("template");
    expect((await clone("9000", { name: "copia", storage: "local-lvm", yes: true })).text).toContain("--full");
    expect((await clone("9000", { name: "copia", full: true, linked: true, yes: true })).code).toBe(ExitCode.USAGE);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses an id in use on any node or out of the range", async () => {
    for (const newid of ["101", "300", "100"]) expect((await clone("100", { name: "copia", newid, yes: true })).text).toContain(`${newid} is already in use`);
    for (const newid of ["99", "1000000000", "abc", "1.5", "0100", ""]) {
      const refused = await clone("100", { name: "copia", newid, yes: true });
      expect(refused.code, newid).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("100 to 999999999");
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a missing or invalid name", async () => {
    expect((await clone("100", { yes: true })).text).toContain("--name");
    for (const name of ["com espaço", "a_b", "-a", "a-", "a..b", ""]) {
      const refused = await clone("100", { name, yes: true });
      expect(refused.code, name).toBe(ExitCode.USAGE);
      expect(refused.text).toMatch(/letters, digits, hyphens and dots/);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 refuses a target node that does not exist or is offline", async () => {
    const missing = await clone("100", { name: "copia", target: "pve9", yes: true });
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain("pve2");
    expect((await clone("100", { name: "copia", target: "pve3", yes: true })).text).toContain("offline");
    expect(pve.writes()).toEqual([]);
  });
});

describe("proxmox guest removal", () => {
  // SPECSFY: AC-012
  test("AC-012 the plan shows name, type, node, the disks and that there is no way back", async () => {
    const plan = await remove("102", { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ vmid: 102, name: "velha", type: "vm", node: "pve1", purge: false, method: "DELETE", path: "/nodes/pve1/qemu/102" });
    for (const part of ["velha", "vm", "pve1", "local-lvm:vm-102-disk-0", "cannot be undone"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the plan lists what is deleted: unused disks too, not the ISO nor a host folder", async () => {
    const disks = async (vmid: string) => (await remove(vmid, { "dry-run": true })).data.plan.disks.map((d: any) => d.source);
    expect(await disks("102")).toEqual(["local-lvm:vm-102-cloudinit", "local-lvm:vm-102-disk-0", "local-lvm:vm-102-disk-1"]);
    expect(await disks("103")).toEqual(["local-lvm:vm-103-disk-0"]);
  });

  // SPECSFY: AC-012
  test("AC-012 with the vmid typed it deletes, waits for the task and the guest is gone", async () => {
    const done = await remove("102", { confirm: "102" });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["DELETE /nodes/pve1/qemu/102"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmdestroy:102:root@pam:", exitStatus: "OK", removed: true });
    expect((await run("guests", [])).data.guests.map((g: any) => g.vmid)).not.toContain(102);
  });

  // SPECSFY: AC-013
  test("AC-013 a guest that is not stopped is refused, telling to shut it down", async () => {
    for (const status of ["running", "paused"]) {
      pve.guests[100]!.status = status;
      const refused = await remove("100", { confirm: "100" });
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toMatch(/shut it down/i);
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 --yes does not replace the vmid, with or without --json", async () => {
    for (const json of [false, true]) {
      const refused = await remove("102", { yes: true }, json);
      expect(refused.code).toBe(ExitCode.USAGE);
      expect(refused.text).toContain("--confirm 102");
    }
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 the parser takes --yes on the removal, so the answer asks for the vmid", () => {
    const root: Command = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db })] };
    expect(parse(root, ["proxmox", "guest", "remove", "102", "--yes"]).options.yes).toBe(true);
  });

  // SPECSFY: AC-013
  test("AC-013 another vmid in the confirmation is refused", async () => {
    for (const confirm of ["100", "0102", ""]) expect((await remove("102", { confirm })).code).toBe(ExitCode.USAGE);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 --purge cleans the references and the disks without one", async () => {
    const plan = await remove("102", { purge: true, "dry-run": true });
    expect(plan.data.plan.purge).toBe(true);
    expect(plan.text).toMatch(/backup jobs/);
    await remove("102", { purge: true, confirm: "102" });
    expect(pve.writes()).toEqual(["DELETE /nodes/pve1/qemu/102?purge=1&destroy-unreferenced-disks=1"]);
  });

  // SPECSFY: AC-014
  test("AC-014 a container uses the lxc path", async () => {
    expect((await remove("103", { confirm: "103" })).code).toBe(0);
    expect(pve.writes()).toEqual(["DELETE /nodes/pve1/lxc/103"]);
  });

  // SPECSFY: AC-014
  test("AC-014 the refusal of a template with linked clones arrives whole", async () => {
    const reason = "base volume 'local-lvm:base-9000-disk-0' is still in use by linked cloned volumes";
    pve.refuse = reason;
    const refused = await remove("9000", { confirm: "9000" });
    expect(refused.code).toBe(ExitCode.NETWORK_OR_API);
    expect(refused.text).toContain(reason);
    pve = cluster({ exitstatus: reason });
    const failed = await remove("9000", { confirm: "9000" });
    expect(failed.code).toBe(ExitCode.NETWORK_OR_API);
    expect(failed.text).toContain(reason);
  });
});
