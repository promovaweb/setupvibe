/**
 * Proxmox migration of VMs and containers through the command, over a fake API
 * (spec 0092, AC-012 to AC-014).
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
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

/** Simulated cluster that moves guests. With `ha`, the task ends before the guest moves. */
function cluster(task: { polls?: number; exitstatus?: string; ha?: boolean } = {}) {
  const guests: Record<number, { type: string; name: string; status: string; node: string }> = {
    100: { type: "qemu", name: "web", status: "running", node: "pve1" },
    101: { type: "lxc", name: "banco", status: "running", node: "pve1" },
    102: { type: "qemu", name: "velha", status: "stopped", node: "pve1" },
    103: { type: "lxc", name: "ct-velho", status: "stopped", node: "pve1" },
    104: { type: "qemu", name: "disco-local", status: "running", node: "pve1" },
  };
  const conditions: Record<number, Record<string, unknown>> = {
    100: { running: 1, allowed_nodes: ["pve2", "pve3"], not_allowed_nodes: { pve4: { unavailable_storages: ["local-lvm"], "unavailable-resources": ["hostpci0"] } }, local_disks: [] },
    102: { running: 0, allowed_nodes: ["pve2"], not_allowed_nodes: {}, local_disks: [] },
    104: { running: "1", allowed_nodes: ["pve2"], local_disks: [{ volid: "local-lvm:vm-104-disk-0", size: "34359738368", cdrom: 0 }] },
  };
  const calls: string[] = [];
  let polls = 0;
  const self = {
    guests, conditions, calls, clock: 0, refuse: undefined as string | undefined,
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }, { node: "pve4", status: "online" }],
    writes: () => calls.filter((c) => !c.startsWith("GET")),
    async handle(method: string, path: string, params: Record<string, string>): Promise<unknown> {
      const query = new URLSearchParams(params).toString();
      calls.push(`${method} ${path}${query ? `?${query}` : ""}`);
      if (path === "/nodes") return self.nodes;
      if (path === "/cluster/resources") {
        if (params.type === "storage") return ["pve1", "pve2"].flatMap((node) => [{ node, storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", status: "available" }, { node, storage: "local", plugintype: "dir", content: "iso", status: "available" }]);
        return Object.entries(guests).map(([vmid, g]) => ({ vmid: Number(vmid), ...g }));
      }
      if (path.includes("/tasks/")) return ++polls > (task.polls ?? 1) ? { status: "stopped", exitstatus: task.exitstatus ?? "OK" } : { status: "running" };
      const m = path.match(/^\/nodes\/[^/]+\/(qemu|lxc)\/(\d+)\/(status\/current|migrate)$/);
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return { digest: "x" };
      if (!m) throw new Error(`no route ${method} ${path}`);
      const vmid = Number(m[2]);
      if (m[3] === "status/current") return { status: guests[vmid]!.status };
      if (method === "GET") return conditions[vmid];
      polls = 0;
      if (!task.ha) guests[vmid]!.node = params.target!;
      return `UPID:pve1:0001:0002:0003:${m[1] === "qemu" ? "qmigrate" : "vzmigrate"}:${vmid}:root@pam:`;
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-migrate-"));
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

async function migrate(vmid: string, options: Record<string, string | boolean>) {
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
  for (const name of ["guest", "migrate"]) command = command.subcommands!.find((c) => c.name === name)!;
  try {
    const r = (await withEdition("linux", () => command.run!({ args: [vmid], options, json: false, path: ["proxmox", "guest", "migrate"], stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox guest migrate", () => {
  // SPECSFY: AC-012
  test("AC-012 the plan of a running VM shows source, target and the online mode, and writes nothing", async () => {
    const plan = await migrate("100", { target: "pve2", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(pve.calls).toContain("GET /nodes/pve1/qemu/100/migrate");
    expect(plan.data).toMatchObject({ dryRun: true, plan: { vmid: 100, type: "vm", node: "pve1", target: "pve2", mode: "online", localDisks: [], needsLocalDisks: false, warning: null, method: "POST", path: "/nodes/pve1/qemu/100/migrate" } });
    for (const part of ["100", "web", "pve1", "pve2", "online", "none"]) expect(plan.text).toContain(part);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the plan with a local disk says that it is copied and asks for the option", async () => {
    const plan = await migrate("104", { target: "pve2", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan).toMatchObject({ needsLocalDisks: true, localDisks: [{ volid: "local-lvm:vm-104-disk-0", sizeBytes: 34359738368 }] });
    for (const part of ["local-lvm:vm-104-disk-0", "copied", "--with-local-disks"]) expect(plan.text).toContain(part);
    const accepted = await migrate("104", { target: "pve2", "with-local-disks": true, "dry-run": true });
    expect(accepted.data.plan).toMatchObject({ needsLocalDisks: false, warning: null, params: { "with-local-disks": 1 } });
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 a stopped VM goes offline and a running container restarts", async () => {
    expect((await migrate("102", { target: "pve2", "dry-run": true })).data.plan.mode).toBe("offline");
    const ct = await migrate("101", { target: "pve2", "dry-run": true });
    expect(ct.data.plan.mode).toBe("restart");
    expect(ct.data.plan.warning).toMatch(/restarts/);
    expect(ct.text).toContain(ct.data.plan.warning);
    expect((await migrate("103", { target: "pve2", "dry-run": true })).data.plan).toMatchObject({ mode: "offline", warning: null });
  });

  // SPECSFY: AC-012
  test("AC-012 a server that does not list the nodes of a running VM does not stop the plan", async () => {
    // Proxmox VE 8 only sends allowed_nodes for a stopped VM.
    pve.conditions[100] = { running: 1, local_disks: [] };
    expect((await migrate("100", { target: "pve4", "dry-run": true })).code).toBe(0);
  });

  // SPECSFY: AC-013
  test("AC-013 a running VM goes with online and the result has the new node", async () => {
    const done = await migrate("100", { target: "pve2", yes: true });
    expect(done.code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/100/migrate?target=pve2&online=1"]);
    expect(done.data).toMatchObject({ upid: "UPID:pve1:0001:0002:0003:qmigrate:100:root@pam:", exitStatus: "OK", node: "pve2" });
    expect(done.text).toContain("pve2");
  });

  // SPECSFY: AC-013
  test("AC-013 a stopped VM sends targetstorage, without online", async () => {
    expect((await migrate("102", { target: "pve2", "target-storage": "local-lvm", yes: true })).code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/102/migrate?target=pve2&targetstorage=local-lvm"]);
  });

  // SPECSFY: AC-013
  test("AC-013 a container sends restart when running and target-storage with a hyphen", async () => {
    await migrate("101", { target: "pve2", yes: true });
    await migrate("103", { target: "pve2", "target-storage": "local-lvm", yes: true });
    expect(pve.writes()).toEqual(["POST /nodes/pve1/lxc/101/migrate?target=pve2&restart=1", "POST /nodes/pve1/lxc/103/migrate?target=pve2&target-storage=local-lvm"]);
  });

  // SPECSFY: AC-013
  test("AC-013 local disks go with the option", async () => {
    expect((await migrate("104", { target: "pve2", "with-local-disks": true, yes: true })).code).toBe(0);
    expect(pve.writes()).toEqual(["POST /nodes/pve1/qemu/104/migrate?target=pve2&online=1&with-local-disks=1"]);
  });

  // SPECSFY: AC-013
  test("AC-013 waits 1800 s by default, then says it goes on, with the UPID", async () => {
    pve = cluster({ polls: 100_000 });
    const late = await migrate("100", { target: "pve2", yes: true });
    expect(late.code).toBe(ExitCode.NETWORK_OR_API);
    expect(late.text).toMatch(/migration.*continues in Proxmox.*UPID:/);
    expect(pve.clock).toBe(1_800_000);
  });

  // SPECSFY: AC-013
  test("AC-013 under high availability the task ends first: the answer does not claim the new node", async () => {
    pve = cluster({ ha: true });
    const done = await migrate("100", { target: "pve2", yes: true });
    expect(done.code).toBe(0);
    expect(done.data.node).toBe("pve1");
    expect(done.text).toMatch(/still on node pve1/);
  });

  // SPECSFY: AC-014
  test("AC-014 refuses a missing target, the same node, an unknown node and an offline one", async () => {
    const none = await migrate("100", { yes: true });
    expect(none.code).toBe(ExitCode.USAGE);
    expect(none.text).toContain("--target");
    const same = await migrate("100", { target: "pve1", yes: true });
    expect(same.code).toBe(ExitCode.USAGE);
    expect(same.text).toMatch(/already on node pve1/);
    const unknown = await migrate("100", { target: "pve9", yes: true });
    expect(unknown.code).toBe(ExitCode.NOT_FOUND);
    expect(unknown.text).toContain("pve9");
    expect((await migrate("100", { target: "pve3", yes: true })).text).toMatch(/pve3 is offline/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a local disk is refused without the option, and a local CD even with it", async () => {
    const disk = await migrate("104", { target: "pve2", yes: true });
    expect(disk.code).toBe(ExitCode.USAGE);
    expect(disk.text).toContain("--with-local-disks");
    pve.conditions[104] = { running: 1, allowed_nodes: ["pve2"], local_disks: [{ volid: "local:iso/debian.iso", cdrom: 1 }] };
    const cd = await migrate("104", { target: "pve2", "with-local-disks": true, yes: true });
    expect(cd.code).toBe(ExitCode.USAGE);
    expect(cd.text).toMatch(/local:iso\/debian\.iso.*eject/i);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a server with one node needs a cluster", async () => {
    pve.nodes = [{ node: "pve1", status: "online" }];
    const refused = await migrate("100", { target: "pve2", yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/cluster with another node/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a node that Proxmox does not allow is refused with its reason", async () => {
    const refused = await migrate("100", { target: "pve4", yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    for (const part of ["pve4", "unavailable storages: local-lvm", "unavailable resources: hostpci0"]) expect(refused.text).toContain(part);
    pve.conditions[100]!.not_allowed_nodes = { pve4: { "blocking-ha-resources": [{ sid: "vm:200", cause: "resource-affinity" }] } };
    expect((await migrate("100", { target: "pve4", yes: true })).text).toContain("blocking ha resources: vm:200 (resource-affinity)");
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a target storage that is missing or keeps no disks is refused, options of VMs do not serve a container", async () => {
    expect((await migrate("102", { target: "pve2", "target-storage": "sumiu", yes: true })).code).toBe(ExitCode.NOT_FOUND);
    expect((await migrate("102", { target: "pve2", "target-storage": "local", yes: true })).text).toMatch(/"local" does not take VM disks/);
    expect((await migrate("103", { target: "pve2", "with-local-disks": true, yes: true })).text).toMatch(/container/);
    expect(pve.writes()).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 the refusal of Proxmox arrives whole, and without a terminal it asks for --yes", async () => {
    expect((await migrate("100", { target: "pve2" })).text).toContain("--yes");
    pve.refuse = "can't migrate VM which uses local devices: hostpci0";
    expect((await migrate("100", { target: "pve2", yes: true })).text).toContain("can't migrate VM which uses local devices: hostpci0");
  });
});
