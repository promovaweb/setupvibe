/**
 * Writes of Proxmox resource pools, tags, bulk power actions and node-wide
 * guest operations, through the commands and the real parser, over a fake API
 * (spec 0108, AC-005 to AC-011).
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

function cluster() {
  let taskSeq = 1;
  const self = {
    pools: [
      { poolid: "producao", comment: "Clientes" },
      { poolid: "vazio", comment: "Sem membros" },
      { poolid: "outro", comment: "Outro" },
    ] as Row[],
    poolMembers: {
      producao: [
        { id: "qemu/100", type: "qemu", vmid: 100, name: "web-1", node: "pve1", status: "running", maxcpu: 4, maxmem: 4_294_967_296, maxdisk: 34_359_738_368, tags: "web;prod" },
        { id: "lxc/101", type: "lxc", vmid: 101, name: "proxy-1", node: "pve1", status: "running", maxcpu: 2, maxmem: 1_073_741_824, maxdisk: 8_589_934_592, tags: "web" },
        { id: "qemu/102", type: "qemu", vmid: 102, name: "worker-1", node: "pve2", status: "stopped", maxcpu: 2, maxmem: 2_147_483_648, maxdisk: 21_474_836_480, tags: "web" },
      ],
      vazio: [],
      outro: [
        { id: "qemu/103", type: "qemu", vmid: 103, name: "db-1", node: "pve1", status: "stopped", maxcpu: 4, maxmem: 8_589_934_592, maxdisk: 68_719_476_736, tags: "db" },
      ],
    } as Record<string, Row[]>,
    resources: [
      { id: "qemu/100", type: "qemu", vmid: 100, name: "web-1", node: "pve1", status: "running", maxcpu: 4, maxmem: 4_294_967_296, maxdisk: 34_359_738_368, tags: "web;prod", pool: "producao" },
      { id: "lxc/101", type: "lxc", vmid: 101, name: "proxy-1", node: "pve1", status: "running", maxcpu: 2, maxmem: 1_073_741_824, maxdisk: 8_589_934_592, tags: "web", pool: "producao" },
      { id: "qemu/102", type: "qemu", vmid: 102, name: "worker-1", node: "pve2", status: "stopped", maxcpu: 2, maxmem: 2_147_483_648, maxdisk: 21_474_836_480, tags: "web", pool: "producao" },
      { id: "qemu/103", type: "qemu", vmid: 103, name: "db-1", node: "pve1", status: "stopped", maxcpu: 4, maxmem: 8_589_934_592, maxdisk: 68_719_476_736, tags: "db", pool: "outro" },
      { id: "qemu/104", type: "qemu", vmid: 104, name: "solta-1", node: "pve1", status: "stopped", maxcpu: 2, maxmem: 2_147_483_648, maxdisk: 21_474_836_480, tags: "" },
    ] as Row[],
    nodes: [
      { node: "pve1", status: "online" },
      { node: "pve2", status: "online" },
    ] as Row[],
    options: {
      "user-tag-access": "user-allow=free",
      "registered-tags": "prod",
    } as Row,
    configs: {
      100: { name: "web-1", tags: "web;prod", startup: "order=2" },
      101: { hostname: "proxy-1", tags: "web" },
      102: { name: "worker-1", tags: "web", startup: "order=1" },
      103: { name: "db-1", tags: "db" },
      104: { name: "solta-1" },
    } as Record<number, Row>,
    migrateCheck: {
      100: { running: 1, allowed_nodes: ["pve2"], local_disks: [] },
      103: { running: 0, allowed_nodes: ["pve2"], local_disks: [{ volid: "local-lvm:vm-103-disk-0", size: 10_000 }] },
      104: { running: 0, allowed_nodes: [], not_allowed_nodes: { pve2: { unavailable_storages: ["local-only"] } }, local_disks: [] },
    } as Record<number, Row>,
    ha: [] as Row[],
    permissions: { "/vms": { "VM.Audit": 1 } } as Record<string, Record<string, number>>,
    fail: {} as Record<string, { status: number; message: string }>,
    taskFail: {} as Record<string, string>,
    taskLog: ["migration finished", "all done"] as string[],
    calls: [] as Array<{ method: string; path: string; form: Row }>,
    sent: () => self.calls.filter((c) => c.method !== "GET").map((c) => [`${c.method} ${c.path}`, c.form]),
    handle(method: string, path: string, form: Row): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[`${method} ${path}`] ?? self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });

      if (method === "GET") {
        if (path === "/pools") return ok(self.pools);
        if (path.startsWith("/pools/")) {
          const poolid = path.slice("/pools/".length);
          const pool = self.pools.find((p) => p.poolid === poolid);
          if (!pool) return Response.json({ data: null, message: `pool '${poolid}' does not exist` }, { status: 404 });
          return ok({ comment: pool.comment, members: self.poolMembers[poolid] ?? [] });
        }
        if (path === "/cluster/resources") {
          const rows = form.type === "vm"
            ? self.resources.filter((r) => r.type === "qemu" || r.type === "lxc")
            : self.resources;
          return ok(rows);
        }
        if (path === "/nodes") return ok(self.nodes);
        if (path === "/cluster/options") return ok(self.options);
        if (path === "/cluster/ha/resources") return ok(self.ha);
        if (path === "/cluster/ha/status/current") return ok([]);
        if (path === "/access/permissions") {
          const key = form.path ?? "/";
          return ok({ [key]: self.permissions[key] ?? {} });
        }
        const cfg = path.match(/^\/nodes\/[^/]+\/(?:qemu|lxc)\/(\d+)\/config$/);
        if (cfg) return ok(self.configs[Number(cfg[1])] ?? {});
        const mig = path.match(/^\/nodes\/[^/]+\/qemu\/(\d+)\/migrate$/);
        if (mig) return ok(self.migrateCheck[Number(mig[1])] ?? { running: 0, allowed_nodes: ["pve1", "pve2"], local_disks: [] });
        const taskStatus = path.match(/^\/nodes\/[^/]+\/tasks\/(UPID:[^/]+)\/status$/);
        if (taskStatus) {
          const upid = taskStatus[1]!;
          return ok({ status: "stopped", exitstatus: self.taskFail[upid] ?? "OK" });
        }
        const taskLog = path.match(/^\/nodes\/[^/]+\/tasks\/(UPID:[^/]+)\/log$/);
        if (taskLog) return ok(self.taskLog.map((t, i) => ({ n: i + 1, t })));
        throw new Error(`no GET route ${path}`);
      }

      if (method === "POST" || method === "PUT" || method === "DELETE") {
        if (/\/status\/(start|shutdown|stop|reboot|suspend)$/.test(path) || /\/(startall|stopall|migrateall)$/.test(path)) {
          const node = path.split("/")[2] ?? "pve1";
          const id = (taskSeq++).toString(16).padStart(8, "0").toUpperCase();
          const upid = `UPID:${node}:${id}:00000001:676E9A00:bulk:0:root@pam:`;
          return ok(upid);
        }
        return ok(null);
      }
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-groups-write-"));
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

async function proxmox(...argv: string[]) {
  const root = createProxmoxCommand({
    db, clock: () => 0, sleep: async () => {},
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      const path = decodeURIComponent(pathname.replace("/api2/json", ""));
      const form = Object.fromEntries(new URLSearchParams(init.body ?? search));
      return pve.handle(init.method, path, form);
    },
  });
  try {
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

describe("proxmox pool create, set and remove", () => {
  // SPECSFY: SPEC-0108 AC-005
  test("AC-005 dry-run plans pool creation without sending a write, and --yes creates it", async () => {
    const dry = await proxmox("pool", "create", "clientes", "--comment", "Clientes", "--dry-run", "--json");
    expect(dry.code).toBe(0);
    expect(dry.data.dryRun).toBe(true);
    expect(dry.data.plan).toMatchObject({ poolid: "clientes", comment: "Clientes" });
    expect(pve.sent()).toEqual([]);

    const run = await proxmox("pool", "create", "clientes", "--comment", "Clientes", "--yes");
    expect(run.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /pools", { poolid: "clientes", comment: "Clientes" }]]);
  });

  // SPECSFY: SPEC-0108 AC-005
  test("AC-005 edits pool comment via PUT /pools/{poolid}", async () => {
    const r = await proxmox("pool", "set", "producao", "--comment", "Clientes pagantes", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /pools/producao", { comment: "Clientes pagantes" }]]);
  });

  // SPECSFY: SPEC-0108 AC-005
  test("AC-005 removes an empty pool with --confirm-name and refuses non-empty pools listing members", async () => {
    const nonEmpty = await proxmox("pool", "remove", "producao", "--confirm-name", "producao");
    expect(nonEmpty.code).toBe(ExitCode.USAGE);
    expect(nonEmpty.text).toMatch(/100.*101|not empty/i);
    expect(pve.sent()).toEqual([]);

    const empty = await proxmox("pool", "remove", "vazio", "--confirm-name", "vazio");
    expect(empty.code).toBe(0);
    expect(pve.sent()).toEqual([["DELETE /pools/vazio", {}]]);
  });
});

describe("proxmox pool add & drop members", () => {
  // SPECSFY: SPEC-0108 AC-006
  test("AC-006 adds guests and storage to a pool and drops members with delete=1", async () => {
    const add = await proxmox("pool", "add", "vazio", "--vmid", "104", "--storage", "local-lvm", "--yes");
    expect(add.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /pools/vazio", { vms: "104", storage: "local-lvm" }]]);

    pve.calls.length = 0;
    const drop = await proxmox("pool", "drop", "producao", "--vmid", "100", "--yes");
    expect(drop.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /pools/producao", { vms: "100", delete: "1" }]]);
  });

  // SPECSFY: SPEC-0108 AC-006
  test("AC-006 refuses moving a guest from another pool without --move and allows with --move", async () => {
    const refused = await proxmox("pool", "add", "producao", "--vmid", "103", "--yes");
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/outro.*--move/i);
    expect(pve.sent()).toEqual([]);

    const moved = await proxmox("pool", "add", "producao", "--vmid", "103", "--move", "--yes");
    expect(moved.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /pools/producao", { vms: "103", "allow-move": "1" }]]);
  });

  // SPECSFY: SPEC-0108 AC-006
  test("AC-006 reports when a member is already in the pool and sends nothing", async () => {
    const r = await proxmox("pool", "add", "producao", "--vmid", "100", "--yes");
    expect(r.code).toBe(0);
    expect(r.data.changed).toBe(false);
    expect(pve.sent()).toEqual([]);
  });
});

describe("proxmox tag add & remove", () => {
  // SPECSFY: SPEC-0108 AC-007
  test("AC-007 dry-run shows before and after tags per guest and --yes sends full tag list", async () => {
    const dry = await proxmox("tag", "add", "frontend", "--vmid", "100", "--vmid", "104", "--dry-run", "--json");
    expect(dry.code).toBe(0);
    expect(dry.data.plan.changes).toEqual([
      expect.objectContaining({ vmid: 100, before: ["prod", "web"], after: ["frontend", "prod", "web"] }),
      expect.objectContaining({ vmid: 104, before: [], after: ["frontend"] }),
    ]);
    expect(pve.sent()).toEqual([]);

    const run = await proxmox("tag", "add", "frontend", "--vmid", "100", "--vmid", "104", "--yes");
    expect(run.code).toBe(0);
    expect(pve.sent()).toEqual([
      ["PUT /nodes/pve1/qemu/100/config", { tags: "frontend;prod;web" }],
      ["PUT /nodes/pve1/qemu/104/config", { tags: "frontend" }],
    ]);
  });

  // SPECSFY: SPEC-0108 AC-007
  test("AC-007 removes a tag sending the remaining tags and skips guests without it", async () => {
    const r = await proxmox("tag", "remove", "prod", "--vmid", "100", "--vmid", "101", "--yes");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /nodes/pve1/qemu/100/config", { tags: "web" }]]);
    expect(r.data.plan.skipped.map((s: any) => s.vmid)).toEqual([101]);
  });

  // SPECSFY: SPEC-0108 AC-007
  test("AC-007 applies a tag by pool selection and skips guests that already have it", async () => {
    const r = await proxmox("tag", "add", "web", "--pool", "producao", "--yes");
    expect(r.code).toBe(0);
    expect(r.data.changed).toBe(false);
    expect(pve.sent()).toEqual([]);
  });
});

describe("proxmox bulk start", () => {
  // SPECSFY: SPEC-0108 AC-008
  test("AC-008 dry-run shows stopped guests to start, running guests excluded, boot order and parallel limit", async () => {
    const r = await proxmox("bulk", "start", "--tag", "web", "--dry-run", "--json");
    expect(r.code).toBe(0);
    expect(r.data.plan.targets.map((g: any) => g.vmid)).toEqual([102]);
    expect(r.data.plan.excluded.map((g: any) => g.vmid)).toEqual([100, 101]);
    expect(r.data.plan.parallel).toBe(2);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-008
  test("AC-008 starts stopped guests respecting --parallel and returns per-guest results", async () => {
    const r = await proxmox("bulk", "start", "--vmid", "102", "--vmid", "103", "--vmid", "104", "--parallel", "2", "--yes", "--json");
    expect(r.code).toBe(0);
    expect(r.data.succeeded).toBe(3);
    expect(r.data.failed).toBe(0);
    expect(pve.sent().map(([req]) => req)).toEqual([
      "POST /nodes/pve2/qemu/102/status/start",
      "POST /nodes/pve1/qemu/103/status/start",
      "POST /nodes/pve1/qemu/104/status/start",
    ]);
  });

  // SPECSFY: SPEC-0108 AC-008
  test("AC-008 continues after one guest fails by default, returns error code, and stops early with --stop-on-error", async () => {
    pve.fail["POST /nodes/pve2/qemu/102/status/start"] = { status: 500, message: "start failed on 102" };
    const cont = await proxmox("bulk", "start", "--vmid", "102", "--vmid", "103", "--parallel", "1", "--yes", "--json");
    expect(cont.code).not.toBe(0);
    expect(cont.data.failed).toBe(1);
    expect(cont.data.succeeded).toBe(1);

    pve.calls.length = 0;
    const stop = await proxmox("bulk", "start", "--vmid", "102", "--vmid", "103", "--parallel", "1", "--stop-on-error", "--yes", "--json");
    expect(stop.code).not.toBe(0);
    expect(stop.data.failed).toBe(1);
    expect(stop.data.succeeded).toBe(0);
    expect(pve.sent().map(([req]) => req)).toEqual(["POST /nodes/pve2/qemu/102/status/start"]);
  });
});

describe("proxmox bulk shutdown, stop, reboot and suspend", () => {
  // SPECSFY: SPEC-0108 AC-009
  test("AC-009 refuses shutdown without --confirm-count and refuses when count changed", async () => {
    const noCount = await proxmox("bulk", "shutdown", "--pool", "producao", "--yes");
    expect(noCount.code).toBe(ExitCode.USAGE);
    expect(noCount.text).toMatch(/--confirm-count 2/);
    expect(pve.sent()).toEqual([]);

    const mismatch = await proxmox("bulk", "shutdown", "--pool", "producao", "--confirm-count", "3");
    expect(mismatch.code).toBe(ExitCode.USAGE);
    expect(mismatch.text).toMatch(/changed|expected 3/i);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-009
  test("AC-009 runs shutdown with --timeout and runs stop, reboot and suspend with --confirm-count", async () => {
    const sd = await proxmox("bulk", "shutdown", "--pool", "producao", "--timeout", "45", "--confirm-count", "2");
    expect(sd.code).toBe(0);
    expect(pve.sent()).toEqual([
      ["POST /nodes/pve1/qemu/100/status/shutdown", { timeout: "45" }],
      ["POST /nodes/pve1/lxc/101/status/shutdown", { timeout: "45" }],
    ]);

    pve.calls.length = 0;
    expect((await proxmox("bulk", "stop", "--tag", "web", "--confirm-count", "2")).code).toBe(0);
    expect(pve.sent().map(([req]) => req)).toEqual([
      "POST /nodes/pve1/qemu/100/status/stop",
      "POST /nodes/pve1/lxc/101/status/stop",
    ]);

    pve.calls.length = 0;
    expect((await proxmox("bulk", "reboot", "--tag", "web", "--confirm-count", "2")).code).toBe(0);
    expect(pve.sent().map(([req]) => req)).toEqual([
      "POST /nodes/pve1/qemu/100/status/reboot",
      "POST /nodes/pve1/lxc/101/status/reboot",
    ]);

    pve.calls.length = 0;
    // LXC 101 is excluded from suspend; only VM 100 is suspended.
    expect((await proxmox("bulk", "suspend", "--tag", "web", "--confirm-count", "1")).code).toBe(0);
    expect(pve.sent().map(([req]) => req)).toEqual(["POST /nodes/pve1/qemu/100/status/suspend"]);
  });

  // SPECSFY: SPEC-0108 AC-009
  test("AC-009 warns in plan when a guest is protected or managed by HA", async () => {
    pve.configs[100] = { ...pve.configs[100], protection: 1 };
    pve.ha = [{ sid: "vm:100", state: "started" }];
    const r = await proxmox("bulk", "shutdown", "--vmid", "100", "--dry-run", "--json");
    expect(r.code).toBe(0);
    expect(r.data.plan.targets[0].protection).toBe(true);
    expect(r.data.plan.targets[0].ha).toBe(true);
    const text = (await proxmox("bulk", "shutdown", "--vmid", "100", "--dry-run")).text;
    expect(text).toMatch(/protection|high availability/i);
  });
});

describe("proxmox node guests start, stop and migrate", () => {
  // SPECSFY: SPEC-0108 AC-010
  test("AC-010 starts all guests on a node via POST /nodes/{node}/startall", async () => {
    const r = await proxmox("node", "guests", "start", "pve1", "--yes", "--json");
    expect(r.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/startall", {}]]);
    expect(r.data.upid).toMatch(/^UPID:pve1:/);
  });

  // SPECSFY: SPEC-0108 AC-010
  test("AC-010 stops all guests on a node only with --confirm-name", async () => {
    const refused = await proxmox("node", "guests", "stop", "pve1", "--yes");
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toMatch(/--confirm-name pve1/);
    expect(pve.sent()).toEqual([]);

    const ok = await proxmox("node", "guests", "stop", "pve1", "--confirm-name", "pve1");
    expect(ok.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/stopall", {}]]);
  });

  // SPECSFY: SPEC-0108 AC-010
  test("AC-010 plans migrateall with live/restart/blocked guests and executes with target and maxworkers", async () => {
    const dry = await proxmox("node", "guests", "migrate", "pve1", "--target", "pve2", "--dry-run", "--json");
    expect(dry.code).toBe(0);
    const g100 = dry.data.plan.guests.find((g: any) => g.vmid === 100);
    const g103 = dry.data.plan.guests.find((g: any) => g.vmid === 103);
    const g104 = dry.data.plan.guests.find((g: any) => g.vmid === 104);
    expect(g100).toMatchObject({ mode: "online", canMigrate: true });
    expect(g103).toMatchObject({ canMigrate: false });
    expect(g103.reason).toMatch(/local disk/i);
    expect(g104).toMatchObject({ canMigrate: false });
    expect(g104.reason).toMatch(/local-only|not allow/i);
    expect(pve.sent()).toEqual([]);

    const noName = await proxmox("node", "guests", "migrate", "pve1", "--target", "pve2", "--yes");
    expect(noName.code).toBe(ExitCode.USAGE);
    expect(noName.text).toMatch(/--confirm-name pve1/);

    const ok = await proxmox("node", "guests", "migrate", "pve1", "--target", "pve2", "--max-workers", "3", "--confirm-name", "pve1");
    expect(ok.code).toBe(0);
    expect(pve.sent()).toEqual([["POST /nodes/pve1/migrateall", { target: "pve2", maxworkers: "3" }]]);
  });
});

describe("proxmox groups validation and error masking", () => {
  // SPECSFY: SPEC-0108 AC-011
  test("AC-011 refuses invalid inputs before sending any write request", async () => {
    const cases: string[][] = [
      ["pool", "create", "meu pool", "--yes"],
      ["pool", "create", "producao", "--yes"],
      ["pool", "add", "producao", "--vmid", "999", "--yes"],
      ["pool", "add", "producao", "--yes"],
      ["pool", "remove", "vazio", "--confirm-name", "outro"],
      ["tag", "add", "Minha Tag", "--vmid", "100", "--yes"],
      ["tag", "add", "web", "--yes"],
      ["bulk", "start", "--tag", "web", "--parallel", "0", "--yes"],
      ["bulk", "start", "--tag", "web", "--parallel", "50", "--yes"],
      ["node", "guests", "migrate", "pve1", "--target", "pve1", "--confirm-name", "pve1"],
      ["node", "guests", "migrate", "pve1", "--target", "nada", "--confirm-name", "pve1"],
    ];
    for (const argv of cases) {
      const r = await proxmox(...argv);
      expect(r.code, argv.join(" ")).not.toBe(0);
    }
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-011
  test("AC-011 warns in plan when datacenter restricts tags to registered or list", async () => {
    pve.options["user-tag-access"] = "user-allow=list,user-allow-list=approved";
    const r = await proxmox("tag", "add", "custom", "--vmid", "104", "--dry-run", "--json");
    expect(r.code).toBe(0);
    expect(r.data.plan.warning).toMatch(/may refuse|restrict/i);
  });

  // SPECSFY: SPEC-0108 AC-011
  test("AC-011 forwards Proxmox write error with secrets masked", async () => {
    pve.fail["POST /pools"] = { status: 500, message: "failed with token=super-secret-value-123" };
    const r = await proxmox("pool", "create", "novo", "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).not.toContain("super-secret-value-123");
    expect(r.text).toContain("***");
  });
});

describe("what a group never hides", () => {
  // SPECSFY: SPEC-0108 AC-011
  test("AC-011 a typed vmid that does not exist is refused, even when the others match", async () => {
    for (const argv of [["bulk", "start", "--vmid", "103", "--vmid", "999", "--yes"], ["tag", "add", "web", "--vmid", "103", "--vmid", "999", "--yes"]]) {
      const r = await proxmox(...argv);
      expect(r.code).toBe(ExitCode.NOT_FOUND);
      expect(r.text).toContain("999");
    }
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: SPEC-0108 AC-007
  test("AC-007 taking the last tag deletes the field instead of sending an empty list", async () => {
    expect((await proxmox("tag", "remove", "db", "--vmid", "103", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([["PUT /nodes/pve1/qemu/103/config", { delete: "tags" }]]);
  });

  // SPECSFY: SPEC-0108 AC-008
  test("AC-008 a failed task keeps its UPID and the guests left waiting have a result", async () => {
    pve.taskFail["UPID:pve2:00000001:00000001:676E9A00:bulk:0:root@pam:"] = "start failed";
    const r = await proxmox("bulk", "start", "--vmid", "102", "--vmid", "103", "--parallel", "1", "--stop-on-error", "--yes", "--json");
    expect(r.data.results.map((g: Row) => [g.vmid, g.status])).toEqual([[102, "failed"], [103, "skipped"]]);
    expect(r.data.results[0].upid).toStartWith("UPID:pve2:");
    expect(r.data.skipped).toBe(1);
  });

  // SPECSFY: SPEC-0108 AC-008
  test("AC-008 a paused guest stays out of a start, with the way out", async () => {
    pve.resources.find((g) => g.vmid === 103)!.status = "paused";
    const r = await proxmox("bulk", "start", "--vmid", "103", "--dry-run", "--json");
    expect(r.data.plan.targets).toEqual([]);
    expect(r.data.plan.excluded[0].detail).toContain("resume");
  });

  // SPECSFY: SPEC-0108 AC-010
  test("AC-010 starting a whole node says that only the guests set to start at boot will start", async () => {
    expect((await proxmox("node", "guests", "start", "pve1", "--dry-run", "--json")).data.plan.warning).toContain("--force");
    expect((await proxmox("node", "guests", "start", "pve1", "--force", "--dry-run", "--json")).data.plan.warning).toBeNull();
  });
});
