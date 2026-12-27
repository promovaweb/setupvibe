/**
 * History of a node, a guest and a storage of Proxmox, through the commands and
 * the real parser, over a fake API (spec 0107, AC-001 to AC-004).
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
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const GB = 1024 ** 3;

/** `count` rows, one each `step` seconds up to now; the one Proxmox has no data for only has its time. */
const history = (count: number, step: number, row: (i: number) => Row = () => ({})): Row[] => Array.from({ length: count }, (_, i) => ({ time: EPOCH - (count - i) * step, ...row(i) }));

/** pve1 and pve2 are online and pve3 is offline; 100 is a VM that is on, 101 a container and 102 a VM that is off. */
function cluster() {
  const guest = (vmid: number, type: string, node: string, status: string) => ({ id: `${type}/${vmid}`, vmid, type, node, status, name: `g${vmid}`, maxcpu: 2, maxmem: 4 * GB });
  const storage = (name: string, node: string, more: Row = {}) => ({ storage: name, node, type: "storage", plugintype: "lvmthin", content: "images", status: "available", disk: 40 * GB, maxdisk: 100 * GB, shared: 0, ...more });
  const self = {
    guests: [guest(100, "qemu", "pve1", "running"), guest(101, "lxc", "pve2", "running"), guest(102, "qemu", "pve1", "stopped"), guest(103, "qemu", "pve3", "running")] as Row[],
    storages: [storage("local-lvm", "pve1"), storage("local-lvm", "pve2"), storage("nas", "pve3", { shared: 1, status: "unknown" }), storage("nas", "pve2", { shared: 1 }), storage("only", "pve2")] as Row[],
    history: {
      "/nodes/pve1/rrddata": history(48, 1800, (i) => ({ cpu: i / 100, iowait: "0.01", loadavg: 1.5, maxcpu: 8, memused: 8 * GB, memtotal: 16 * GB, swapused: 0, swaptotal: 8 * GB, rootused: 30 * GB, roottotal: 100 * GB, netin: 1000, netout: 500, pressurecpusome: 1 })),
      "/nodes/pve1/qemu/100/rrddata": history(60, 60, () => ({ cpu: 0.5, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, disk: 0, maxdisk: 32 * GB, netin: 10, netout: 20, diskread: 30, diskwrite: 40 })),
      "/nodes/pve2/lxc/101/rrddata": history(48, 1800, (i) => ({ cpu: 0.1, mem: GB, maxmem: 2 * GB, disk: i < 2 ? 0 : 3 * GB, maxdisk: 8 * GB, netin: 1, netout: 2, diskread: 3, diskwrite: 4 })),
      "/nodes/pve1/qemu/102/rrddata": history(48, 1800, () => ({ maxcpu: 2, maxmem: 4 * GB, maxdisk: 32 * GB, disk: 0 })),
      "/nodes/pve1/storage/local-lvm/rrddata": history(56, 10_800, (i) => ({ used: (10 + i) * GB, total: (i < 28 ? 100 : 200) * GB })),
      "/nodes/pve2/storage/nas/rrddata": history(56, 10_800, () => ({ used: GB, total: 10 * GB })),
      "/nodes/pve2/storage/only/rrddata": history(56, 10_800, () => ({ used: GB, total: 10 * GB })),
    } as Record<string, Row[]>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; query: Row }>,
    query: (path: string) => self.calls.find((c) => c.path === path)?.query,
    handle(method: string, path: string, query: Row): Response {
      self.calls.push({ method, path, query });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok([{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }]);
      if (path === "/cluster/resources") return ok(query.type === "vm" ? self.guests : self.storages);
      if (self.history[path]) return ok(self.history[path]);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-metrics-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  expect(pve.calls.filter((c) => c.method !== "GET")).toEqual([]);
});

/** `setupvibe proxmox metrics <argv>`, from the parser to the result. */
async function metrics(...argv: string[]) {
  const fake = pve;
  const root = createProxmoxCommand({
    db, now: () => NOW,
    fetch: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["metrics", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

const seriesOf = (r: { data: any }, name: string) => r.data.metrics.series.find((s: Row) => s.metric === name);
const names = (r: { data: any }) => r.data.metrics.series.map((s: Row) => s.metric);

describe("proxmox metrics node", () => {
  // SPECSFY: AC-001
  test("AC-001 the series of the day has the instants and every metric of the node", async () => {
    const r = await metrics("node", "pve1", "--timeframe", "day", "--json");
    expect(r.code).toBe(0);
    expect(names(r)).toEqual(["cpu", "iowait", "load", "memory", "swap", "rootfs", "net-in", "net-out"]);
    expect(r.data).toMatchObject({ connection: "casa", metrics: { target: { kind: "node", name: "pve1" }, timeframe: "day", cf: "average", stepSeconds: 1800 } });
    const { times, epochs } = r.data.metrics;
    expect(times).toHaveLength(48);
    expect(times[0]).toBe("2026-12-26T12:00:00.000Z");
    expect(epochs[0]).toBe(EPOCH - 86_400);
    expect(seriesOf(r, "cpu").values).toHaveLength(48);
    expect(seriesOf(r, "cpu").values[10]).toBeCloseTo(0.1);
    // Proxmox may write a number as text.
    expect(seriesOf(r, "iowait").values[0]).toBe(0.01);
  });

  // SPECSFY: AC-001
  test("AC-001 each metric has its unit and the total when there is one", async () => {
    const r = await metrics("node", "pve1", "--json");
    expect(r.data.metrics.series.map((s: Row) => [s.metric, s.unit, s.total])).toEqual([
      ["cpu", "ratio", null], ["iowait", "ratio", null], ["load", "count", null], ["memory", "bytes", 16 * GB], ["swap", "bytes", 8 * GB], ["rootfs", "bytes", 100 * GB],
      ["net-in", "bytes-per-second", null], ["net-out", "bytes-per-second", null],
    ]);
  });

  // SPECSFY: AC-001
  test("AC-001 only the metrics asked for, once each and in the usual order", async () => {
    expect(names(await metrics("node", "pve1", "--metric", "cpu", "--json"))).toEqual(["cpu"]);
    expect(names(await metrics("node", "pve1", "--metric", "memory", "--metric", "cpu", "--metric", "memory", "--json"))).toEqual(["cpu", "memory"]);
  });

  // SPECSFY: AC-001
  test("AC-001 people get one line of blocks and the summary of each metric", async () => {
    pve.history["/nodes/pve1/rrddata"]![5] = { time: EPOCH - 43 * 1800 };
    const r = await metrics("node", "pve1");
    const chart = r.text.split("\n").find((l) => /[▁▂▃▄▅▆▇█]/.test(l))!;
    // The gap is a space between blocks, and the highest point is the full block.
    expect(chart).toMatch(/^ *\|[▁▂▃▄▅▆▇█]{5} [▁▂▃▄▅▆▇█]+█\|$/);
    for (const part of ["pve1", "cpu", "memory", "net-in", "min", "average", "max", "last", "rising"]) expect(r.text).toContain(part);
    expect(r.text).not.toContain("\u001b[");
  });

  // SPECSFY: AC-001
  test("AC-001 what this version of Proxmox does not send is absent, without an error", async () => {
    for (const row of pve.history["/nodes/pve1/rrddata"]!) delete row.iowait;
    const r = await metrics("node", "pve1", "--json");
    expect(r.code).toBe(0);
    expect(names(r)).not.toContain("iowait");
    expect(names(r)).toContain("cpu");
    const only = await metrics("node", "pve1", "--metric", "iowait", "--json");
    expect(only.code).toBe(0);
    expect(only.data.metrics.series).toEqual([]);
    expect(only.data.metrics.warnings.join()).toContain("iowait");
  });
});

describe("proxmox metrics guest and storage", () => {
  // SPECSFY: AC-002
  test("AC-002 a VM has processor, memory, network and disk", async () => {
    const r = await metrics("guest", "100", "--timeframe", "hour", "--json");
    expect(names(r)).toEqual(["cpu", "memory", "net-in", "net-out", "disk-read", "disk-write"]);
    expect(r.data.metrics.target).toEqual({ kind: "guest", vmid: 100, name: "g100", type: "vm", node: "pve1", status: "running" });
    expect(seriesOf(r, "disk-write")).toMatchObject({ unit: "bytes-per-second", total: null });
    expect(seriesOf(r, "disk-write").values[0]).toBe(40);
  });

  // SPECSFY: AC-002
  test("AC-002 the type and the node of a container are found, and its root disk is there", async () => {
    const r = await metrics("guest", "101", "--json");
    expect(pve.calls.map((c) => c.path)).toContain("/nodes/pve2/lxc/101/rrddata");
    expect(r.data.metrics.target).toMatchObject({ type: "lxc", node: "pve2" });
    // Proxmox writes 0 for the disk of a container that is off.
    expect(seriesOf(r, "rootfs")).toMatchObject({ total: 8 * GB });
    expect(seriesOf(r, "rootfs").values.slice(0, 3)).toEqual([null, null, 3 * GB]);
  });

  // SPECSFY: AC-002
  test("AC-002 a storage has the used space and the total along the period", async () => {
    const r = await metrics("storage", "local-lvm", "--node", "pve1", "--timeframe", "week", "--json");
    expect(r.data.metrics.target).toMatchObject({ kind: "storage", name: "local-lvm", node: "pve1", shared: false });
    const usage = seriesOf(r, "usage");
    expect(usage).toMatchObject({ unit: "bytes", total: 200 * GB });
    expect(usage.values[0]).toBe(10 * GB);
    expect([usage.totals[0], usage.totals.at(-1)]).toEqual([100 * GB, 200 * GB]);
    // One that did not change is told once.
    expect(seriesOf(await metrics("guest", "100", "--json"), "memory").totals).toBeNull();
  });

  // SPECSFY: AC-002
  test("AC-002 the node of a storage is only asked for when there is a choice", async () => {
    // Shared: any node that reaches it. In one node only: that one.
    expect((await metrics("storage", "nas", "--json")).data.metrics.target).toMatchObject({ node: "pve2", shared: true });
    expect((await metrics("storage", "only", "--json")).data.metrics.target.node).toBe("pve2");
    const r = await metrics("storage", "local-lvm");
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toMatch(/--node.*pve1, pve2/);
  });

  // SPECSFY: AC-002
  test("AC-002 a guest that is off has gaps, without an error", async () => {
    const r = await metrics("guest", "102", "--json");
    expect(r.code).toBe(0);
    expect(names(r)).toContain("cpu");
    expect(new Set(seriesOf(r, "cpu").values)).toEqual(new Set([null]));
    expect((await metrics("guest", "102")).text).toContain("no data");
  });
});

describe("proxmox metrics: period, consolidation and points", () => {
  // SPECSFY: AC-003
  test.each(["hour", "day", "week", "month", "year"])("AC-003 the period %s goes in the request", async (timeframe) => {
    const r = await metrics("node", "pve1", "--timeframe", timeframe, "--json");
    expect(r.data.metrics.timeframe).toBe(timeframe);
    expect(pve.query("/nodes/pve1/rrddata")).toMatchObject({ timeframe });
  });

  // SPECSFY: AC-003
  test("AC-003 the consolidation is the average unless the maximum is asked for", async () => {
    await metrics("node", "pve1", "--json");
    expect(pve.query("/nodes/pve1/rrddata")).toEqual({ timeframe: "day", cf: "AVERAGE" });
    pve.calls = [];
    const r = await metrics("node", "pve1", "--cf", "max", "--json");
    expect(pve.query("/nodes/pve1/rrddata")).toEqual({ timeframe: "day", cf: "MAX" });
    expect(r.data.metrics.cf).toBe("max");
  });

  // SPECSFY: AC-003
  test("AC-003 fewer points: each one is the average of its part, or the maximum", async () => {
    const r = await metrics("node", "pve1", "--points", "30", "--metric", "cpu", "--json");
    // 48 points in pairs.
    expect(seriesOf(r, "cpu").values).toHaveLength(24);
    expect(seriesOf(r, "cpu").values[0]).toBeCloseTo(0.005);
    expect(r.data.metrics).toMatchObject({ stepSeconds: 3600 });
    expect(r.data.metrics.epochs.slice(0, 2)).toEqual([EPOCH - 86_400, EPOCH - 82_800]);
    expect(seriesOf(await metrics("node", "pve1", "--points", "30", "--metric", "cpu", "--cf", "max", "--json"), "cpu").values[0]).toBeCloseTo(0.01);
    // The summary comes from all the points.
    expect(seriesOf(r, "cpu").summary.max).toBeCloseTo(0.47);
  });

  // SPECSFY: AC-003
  test("AC-003 70 points unless asked, and 500 at most", async () => {
    pve.history["/nodes/pve1/rrddata"] = history(1440, 60, () => ({ cpu: 0.1 }));
    const count = async (...argv: string[]) => (await metrics("node", "pve1", "--metric", "cpu", "--json", ...argv)).data.metrics.epochs.length;
    expect(await count()).toBeLessThanOrEqual(70);
    expect(await count()).toBeGreaterThan(60);
    expect(await count("--points", "500")).toBe(480);
    expect((await metrics("node", "pve1", "--points", "501")).code).toBe(ExitCode.USAGE);
  });
});

describe("proxmox metrics: reads that fail", () => {
  // SPECSFY: AC-004
  test.each([
    [["node", "nada"], ExitCode.NOT_FOUND, /nada.*pve1, pve2, pve3/],
    [["guest", "999"], ExitCode.NOT_FOUND, /999/],
    [["storage", "nada", "--node", "pve1"], ExitCode.NOT_FOUND, /nada.*local-lvm/],
    [["storage", "only", "--node", "pve1"], ExitCode.NOT_FOUND, /only.*pve1.*pve2/],
    [["storage", "nas", "--node", "nada"], ExitCode.NOT_FOUND, /nada.*pve1/],
    [["node", "pve1", "--timeframe", "decade"], ExitCode.USAGE, /decade.*hour, day, week, month, year/],
    [["node", "pve1", "--metric", "nada"], ExitCode.USAGE, /nada.*cpu, iowait, load/],
    [["guest", "100", "--metric", "rootfs"], ExitCode.USAGE, /rootfs.*cpu, memory/],
    [["node", "pve1", "--cf", "median"], ExitCode.USAGE, /median.*average, max/],
    [["node", "pve1", "--points", "0"], ExitCode.USAGE, /--points.*1 to 500/],
  ])("AC-004 %j is refused with the reason", async (argv, code, reason) => {
    const r = await metrics(...argv);
    expect(r.code).toBe(code);
    expect(r.text).toMatch(reason);
    expect(pve.calls.filter((c) => c.path.endsWith("rrddata"))).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without permission: the privilege that is missing", async () => {
    const refused = { status: 403, message: "Permission check failed" };
    pve.fail = { "/nodes/pve1/rrddata": refused, "/nodes/pve1/qemu/100/rrddata": refused, "/nodes/pve1/storage/local-lvm/rrddata": refused };
    for (const [argv, privilege] of [
      [["node", "pve1"], "Sys.Audit on /nodes/pve1"], [["guest", "100"], "VM.Audit on /vms/100"], [["storage", "local-lvm", "--node", "pve1"], "Datastore.Audit on /storage/local-lvm"],
    ] as const) {
      const r = await metrics(...argv);
      expect(r.code).toBe(ExitCode.PERMISSION);
      expect(r.text).toContain("Permission check failed");
      expect(r.text).toContain(privilege);
    }
  });

  // SPECSFY: AC-004
  test("AC-004 a node that is offline is told without waiting for it", async () => {
    for (const argv of [["node", "pve3"], ["guest", "103"], ["storage", "nas", "--node", "pve3"]]) {
      const r = await metrics(...argv);
      expect(r.code).toBe(ExitCode.NETWORK_OR_API);
      expect(r.text).toMatch(/pve3 is offline/);
    }
    expect(pve.calls.filter((c) => c.path.endsWith("rrddata"))).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 the failure of Proxmox arrives whole, without its secrets", async () => {
    pve.fail["/nodes/pve1/rrddata"] = { status: 500, message: "RRD error: disk full, password=hunter2" };
    const r = await metrics("node", "pve1");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("RRD error: disk full");
    expect(r.text).not.toContain("hunter2");
  });
});
