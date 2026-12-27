/**
 * Summary, trend, gaps, top consumers and forecast of the history of Proxmox: the
 * pure functions, and the commands over a fake API (spec 0107, AC-005 to AC-011).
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
import { downsample, forecastOf, GUESTS_MAX, READS_AT_ONCE, summarize, trendOf, type MetricPoint } from "../proxmox/metrics";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

type Row = Record<string, any>;
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const GB = 1024 ** 3;
const DAY = 86_400;

const history = (count: number, step: number, row: (i: number) => Row = () => ({})): Row[] => Array.from({ length: count }, (_, i) => ({ time: EPOCH - (count - i) * step, ...row(i) }));
/** Points of one metric, one each `step` seconds. */
const points = (values: Array<number | null>, step = 3600): MetricPoint[] => values.map((value, i) => ({ epoch: EPOCH - (values.length - i) * step, value, span: step }));
/** 60 points of 12 hours, as a month of Proxmox 8, from `start` GB with `perDay` GB more each day. */
const month = (start: number, perDay: number, total = 100) => history(60, DAY / 2, (i) => ({ used: (start + (perDay * i) / 2) * GB, total: total * GB }));

const guest = (vmid: number, node = "pve1", more: Row = {}) => ({ id: `qemu/${vmid}`, vmid, type: "qemu", node, status: "running", name: `g${vmid}`, maxcpu: 2, maxmem: 4 * GB, ...more });
const storage = (name: string, node: string, used: number, more: Row = {}) => ({ storage: name, node, type: "storage", plugintype: "dir", content: "images", status: "available", disk: used * GB, maxdisk: 100 * GB, shared: 0, ...more });
const usage = (cpu: number, mem: number, net = 1, disk = 1): Row => ({ cpu, mem: mem * GB, maxmem: 4 * GB, netin: net, netout: net, diskread: disk, diskwrite: disk });

function cluster() {
  const self = {
    offline: ["pve3"],
    guests: [guest(100), guest(101, "pve2", { type: "lxc" }), guest(102), guest(103, "pve1", { status: "stopped" }), guest(104, "pve1", { status: "stopped", template: 1 }), guest(105, "pve3")] as Row[],
    storages: [
      storage("fast", "pve1", 80), storage("slow", "pve1", 40), storage("flat", "pve1", 50), storage("less", "pve2", 30), storage("new", "pve2", 10),
      storage("nas", "pve1", 70, { shared: 1 }), storage("nas", "pve2", 70, { shared: 1 }), storage("gone", "pve2", 0, { status: "unknown" }), storage("fast", "pve3", 1, { status: "unknown" }),
    ] as Row[],
    history: {
      "/nodes/pve1/qemu/100/rrddata": history(10, 1800, (i) => usage(i === 9 ? 0.9 : 0.1, 3, 100)),
      "/nodes/pve2/lxc/101/rrddata": history(10, 1800, () => usage(0.5, 1, 10, 500)),
      "/nodes/pve1/qemu/102/rrddata": history(10, 1800, () => usage(0.3, 2, 50, 5)),
      "/nodes/pve1/qemu/103/rrddata": history(10, 1800, () => ({ maxmem: 4 * GB })),
      "/nodes/pve1/storage/fast/rrddata": month(50, 1),
      "/nodes/pve1/storage/slow/rrddata": month(39, 0.01, 1000),
      "/nodes/pve1/storage/flat/rrddata": month(50, 0),
      "/nodes/pve2/storage/less/rrddata": month(60, -1),
      "/nodes/pve2/storage/new/rrddata": history(60, DAY / 2, (i) => (i < 54 ? {} : { used: i * GB, total: 100 * GB })),
      "/nodes/pve1/storage/nas/rrddata": month(10, 2),
      "/nodes/pve2/storage/nas/rrddata": month(10, 2),
    } as Record<string, Row[]>,
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; query: Row }>,
    active: 0,
    peak: 0,
    reads: () => self.calls.map((c) => c.path).filter((p) => p.endsWith("/rrddata")),
    async handle(method: string, path: string, query: Row): Promise<Response> {
      self.calls.push({ method, path, query });
      // Nothing here may write.
      if (method !== "GET") throw new Error(`write ${method} ${path}`);
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok(["pve1", "pve2", "pve3"].map((node) => ({ node, status: self.offline.includes(node) ? "offline" : "online" })));
      if (path === "/cluster/resources") return ok(query.type === "vm" ? self.guests : self.storages);
      self.peak = Math.max(self.peak, ++self.active);
      await Bun.sleep(1);
      self.active--;
      if (self.history[path]) return ok(self.history[path]);
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-analysis-"));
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

function rootCommand(): Command {
  const fake = pve;
  return createProxmoxCommand({
    db, now: () => NOW,
    fetch: (url, init) => {
      const { pathname, searchParams } = new URL(url);
      return fake.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
    },
  });
}

/** `setupvibe proxmox metrics <argv>`, from the parser to the result. */
async function metrics(...argv: string[]) {
  try {
    const { command, args, options, path } = parse(rootCommand(), ["metrics", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

const top = async (...argv: string[]) => (await metrics("top", ...argv, "--json")).data.top;
const ids = (t: Row) => t.consumers.map((c: Row) => c.vmid);
const forecast = async (...argv: string[]) => (await metrics("forecast", ...argv, "--json")).data.forecast;
const storageOf = (f: Row, name: string) => f.storages.find((s: Row) => s.storage === name);

describe("summary", () => {
  // SPECSFY: AC-005
  test("AC-005 minimum, average, maximum, last value and when the maximum was", () => {
    expect(summarize(points([0.2, 0.8, 0.4, 0.2]), { unit: "ratio" })).toMatchObject({
      min: 0.2, average: 0.4, max: 0.8, last: 0.2, maxEpoch: EPOCH - 3 * 3600, maxAt: "2026-12-27T09:00:00.000Z", coveragePercent: 100, percent: null, transferredBytes: null,
    });
  });

  // SPECSFY: AC-005
  test("AC-005 memory and disk also have the percentage of the total", () => {
    expect(summarize(points([2 * GB, 4 * GB]), { unit: "bytes", total: 8 * GB })!.percent).toEqual({ min: 25, average: 37.5, max: 50, last: 50 });
  });

  // SPECSFY: AC-005
  test("AC-005 a rate has the average and what went through in the period", () => {
    expect(summarize(points([100, 300, null], 60), { unit: "bytes-per-second" })).toMatchObject({ average: 200, transferredBytes: 24_000 });
    // From maximums there is no way to tell how much went through.
    expect(summarize(points([100, 300], 60), { unit: "bytes-per-second", cf: "max" })!.transferredBytes).toBeNull();
  });

  // SPECSFY: AC-005
  test("AC-005 a point that stands for more time weighs more, as after an update to Proxmox 9", () => {
    const mixed: MetricPoint[] = [{ epoch: 0, value: 10, span: 900 }, { epoch: 900, value: 20, span: 100 }];
    expect(summarize(mixed, { unit: "ratio" })!.average).toBe(11);
  });

  // SPECSFY: AC-005
  test("AC-005 the command brings the summary of each metric", async () => {
    pve.history["/nodes/pve1/rrddata"] = history(4, 1800, (i) => ({ cpu: [0.1, 0.5, 0.2, 0.2][i], memused: 4 * GB, memtotal: 16 * GB, netin: 10 }));
    const { series } = (await metrics("node", "pve1", "--timeframe", "day", "--json")).data.metrics;
    const of = (name: string) => series.find((s: Row) => s.metric === name).summary;
    expect(of("cpu")).toMatchObject({ min: 0.1, average: 0.25, max: 0.5, last: 0.2, maxAt: "2026-12-27T10:30:00.000Z" });
    expect(of("memory").percent.average).toBe(25);
    expect(of("net-in")).toMatchObject({ average: 10, transferredBytes: 72_000 });
  });
});

describe("trend", () => {
  // SPECSFY: AC-006
  test("AC-006 a series that grows is rising, with the change per day", () => {
    const { direction, perDay } = trendOf(points([10, 11, 12, 13, 14]));
    expect(direction).toBe("rising");
    expect(perDay).toBeCloseTo(24);
  });

  // SPECSFY: AC-006
  test("AC-006 one that goes down is falling", () => {
    const { direction, perDay } = trendOf(points([14, 13, null, 11, 10]));
    expect(direction).toBe("falling");
    expect(perDay).toBeCloseTo(-24);
  });

  // SPECSFY: AC-006
  test("AC-006 one that moves less than 5% of its average is stable", () => {
    expect(trendOf(points([100, 101, 99, 100, 101])).direction).toBe("stable");
    expect(trendOf(points([100, 101, 102, 103, 104])).direction).toBe("stable");
    expect(trendOf(points([100, 102, 104, 106, 108])).direction).toBe("rising");
    expect(trendOf(points([0, 0, 0, 0])).direction).toBe("stable");
  });

  // SPECSFY: AC-006
  test("AC-006 less than four points with data is unknown", () => {
    expect(trendOf(points([1, 2, null, null, 3]))).toEqual({ direction: "unknown", perDay: null });
    expect(trendOf([])).toEqual({ direction: "unknown", perDay: null });
  });
});

describe("gaps", () => {
  // SPECSFY: AC-007
  test("AC-007 the summary leaves the gaps out and tells the coverage", () => {
    expect(summarize(points([null, 10, null, 20]), { unit: "count" })).toMatchObject({ min: 10, average: 15, last: 20, coveragePercent: 50 });
    // The last value with data, and when it was.
    expect(summarize(points([10, 20, null, null]), { unit: "count" })).toMatchObject({ last: 20, lastEpoch: EPOCH - 3 * 3600 });
  });

  // SPECSFY: AC-007
  test("AC-007 a part with only gaps stays a gap, and one with some data is their average", () => {
    expect(downsample(points([null, null, 10, null, 20, 40]), 3, "average").map((p) => p.value)).toEqual([null, 10, 30]);
    expect(downsample(points([null, null, 10, null, 20, 40]), 3, "max").map((p) => p.value)).toEqual([null, 10, 40]);
    expect(downsample(points([1, 2]), 500, "average")).toEqual(points([1, 2]));
  });

  // SPECSFY: AC-007
  test("AC-007 an empty series has no summary, the reason, and ends well", async () => {
    expect(summarize(points([null, null]), { unit: "ratio" })).toBeNull();
    for (const rows of [history(5, 1800), []]) {
      pve.history["/nodes/pve1/rrddata"] = rows;
      const r = await metrics("node", "pve1", "--json");
      expect(r.code).toBe(0);
      expect(r.data.metrics.series[0]).toMatchObject({ metric: "cpu", summary: null, trend: { direction: "unknown" } });
      expect(r.data.metrics.series[0].reason).toMatch(/no data/i);
    }
    // Proxmox has no file yet for what was just created.
    pve.fail["/nodes/pve1/rrddata"] = { status: 500, message: "RRD error: opening '/var/lib/rrdcached/db/pve-node-9.0/pve1': No such file or directory" };
    expect((await metrics("node", "pve1", "--json")).code).toBe(0);
  });

  // SPECSFY: AC-007
  test("AC-007 a negative value or one that is not a number is a gap, never zero", async () => {
    pve.history["/nodes/pve1/rrddata"] = history(6, 1800, (i) => ({ cpu: [-1, "NaN", null, "abc", 0, "0.5"][i] }));
    const [cpu] = (await metrics("node", "pve1", "--metric", "cpu", "--json")).data.metrics.series;
    expect(cpu.values).toEqual([null, null, null, null, 0, 0.5]);
    expect(cpu.summary).toMatchObject({ min: 0, average: 0.25 });
  });
});

describe("proxmox metrics top", () => {
  // SPECSFY: AC-008
  test("AC-008 by processor, with the guest, its node, the average and the maximum", async () => {
    const t = await top("--metric", "cpu", "--timeframe", "day");
    expect(ids(t)).toEqual([101, 102, 100]);
    expect(t).toMatchObject({ metric: "cpu", by: "average", timeframe: "day", unit: "ratio" });
    expect(t.consumers[0]).toMatchObject({ vmid: 101, name: "g101", type: "lxc", node: "pve2", average: 0.5, max: 0.5 });
    expect(t.consumers[2].average).toBeCloseTo(0.18);
    expect(pve.calls.find((c) => c.path.endsWith("/100/rrddata"))!.query).toMatchObject({ timeframe: "day", cf: "AVERAGE" });
    const { text } = await metrics("top");
    for (const part of ["VMID", "g101", "pve2", "50.0%", "█"]) expect(text).toContain(part);
  });

  // SPECSFY: AC-008
  test("AC-008 by memory, with the percentage of the total", async () => {
    const t = await top("--metric", "memory");
    expect(ids(t)).toEqual([100, 102, 101]);
    expect(t.consumers[0]).toMatchObject({ average: 3 * GB, total: 4 * GB, percent: { average: 75, max: 75 } });
  });

  // SPECSFY: AC-008
  test("AC-008 the limit, which is 10 unless asked", async () => {
    expect(ids(await top("--limit", "2"))).toEqual([101, 102]);
    pve.guests = Array.from({ length: 12 }, (_, i) => guest(200 + i));
    for (const { vmid } of pve.guests) pve.history[`/nodes/pve1/qemu/${vmid}/rrddata`] = history(5, 1800, () => usage(vmid / 1000, 1));
    const t = await top();
    expect(t.consumers).toHaveLength(10);
    expect(ids(t)[0]).toBe(211);
  });

  // SPECSFY: AC-009
  test("AC-009 only the guests of one node", async () => {
    const t = await top("--node", "pve1");
    expect(ids(t)).toEqual([102, 100]);
    expect(pve.reads().some((p) => p.includes("pve2"))).toBe(false);
    // The one that is offline is no reason to warn here.
    expect(t.warnings.join()).not.toContain("pve3");
  });

  // SPECSFY: AC-009
  test("AC-009 by the maximum of the period", async () => {
    const t = await top("--by", "max");
    expect(t.by).toBe("max");
    expect(ids(t)).toEqual([100, 101, 102]);
  });

  // SPECSFY: AC-009
  test("AC-009 network and disk are the sum of both ways", async () => {
    const network = await top("--metric", "network");
    expect(ids(network)).toEqual([100, 102, 101]);
    expect(network.consumers[0]).toMatchObject({ average: 200, percent: null });
    const disk = await top("--metric", "disk-io");
    expect(ids(disk)).toEqual([101, 102, 100]);
    expect(disk).toMatchObject({ unit: "bytes-per-second" });
    expect(disk.consumers[0].average).toBe(1000);
  });

  // SPECSFY: AC-009
  test("AC-009 a guest without data is out and counted; a template and an offline node are not read", async () => {
    const t = await top();
    expect(ids(t)).not.toContain(103);
    expect(t.guestsWithoutData).toBe(1);
    expect(t.warnings.join("\n")).toMatch(/1 guest .*no data/);
    expect(t.warnings.join("\n")).toContain("pve3");
    expect(pve.reads().some((p) => /\/(104|105)\//.test(p))).toBe(false);
    expect((await metrics("top")).text).toMatch(/! .*no data/);
  });

  // SPECSFY: AC-009
  test("AC-009 few reads at once and a ceiling of guests, with a warning", async () => {
    pve.guests = Array.from({ length: GUESTS_MAX + 5 }, (_, i) => guest(200 + i, "pve1", { status: i < 5 ? "stopped" : "running" }));
    for (const { vmid } of pve.guests) pve.history[`/nodes/pve1/qemu/${vmid}/rrddata`] = history(5, 1800, () => usage(0.1, 1));
    const t = await top();
    expect(pve.reads()).toHaveLength(GUESTS_MAX);
    // The ones that are on come first.
    expect(pve.reads().some((p) => p.includes("/200/"))).toBe(false);
    expect(pve.peak).toBe(READS_AT_ONCE);
    expect(t.warnings.join()).toContain(String(GUESTS_MAX));
  });

  // SPECSFY: AC-009
  test("AC-009 a node that stops answering is a warning, and it is not asked again", async () => {
    pve.guests = [guest(100), ...Array.from({ length: 10 }, (_, i) => guest(300 + i, "pve2"))];
    for (let i = 0; i < 10; i++) pve.fail[`/nodes/pve2/qemu/${300 + i}/rrddata`] = { status: 595, message: "no route to host" };
    const t = await top();
    expect(ids(t)).toEqual([100]);
    expect(t.warnings.join()).toContain("pve2");
    expect(pve.reads().filter((p) => p.includes("pve2")).length).toBeLessThanOrEqual(READS_AT_ONCE);
    // With no answer at all there is no list to show.
    pve.guests.shift();
    expect((await metrics("top")).code).toBe(ExitCode.NETWORK_OR_API);
  });
});

describe("proxmox metrics forecast", () => {
  // SPECSFY: AC-010
  test("AC-010 one that grows has the use, the growth per day and the days left", async () => {
    const f = await forecast();
    expect(f).toMatchObject({ timeframe: "month", threshold: 100, estimate: true });
    const fast = storageOf(f, "fast");
    expect(fast).toMatchObject({ node: "pve1", state: "filling", usedBytes: 80 * GB, totalBytes: 100 * GB, usedPercent: 80, daysLeft: 20, reachesAt: "2027-01-16T12:00:00.000Z", overTenYears: false });
    expect(fast.perDayBytes / GB).toBeCloseTo(1);
  });

  // SPECSFY: AC-010
  test("AC-010 stable and shrinking have no number", async () => {
    const f = await forecast();
    expect(storageOf(f, "flat")).toMatchObject({ state: "stable", daysLeft: null, reachesAt: null });
    expect(storageOf(f, "less")).toMatchObject({ state: "shrinking", daysLeft: null, reachesAt: null });
  });

  // SPECSFY: AC-010
  test("AC-010 less than a week of data is insufficient", async () => {
    expect(storageOf(await forecast(), "new")).toMatchObject({ state: "insufficient", daysLeft: null, perDayBytes: null });
    const at = { used: 50, total: 100, threshold: 100, now: NOW };
    const growing = (days: number) => points(Array.from({ length: days * 2 }, (_, i) => 10 + i), DAY / 2);
    expect(forecastOf(growing(6), at).state).toBe("insufficient");
    expect(forecastOf(growing(7), at).state).toBe("filling");
  });

  // SPECSFY: AC-010
  test("AC-010 from the one that fills first to the last, each shared storage once", async () => {
    const f = await forecast();
    // nas: 30 GB left at 2 GB a day. A storage of a few bytes a day still has its place.
    expect(f.storages.map((s: Row) => s.storage)).toEqual(["nas", "fast", "flat", "slow", "less", "new"]);
    expect(storageOf(f, "nas")).toMatchObject({ daysLeft: 15, shared: true });
    expect(pve.reads().filter((p) => p.includes("/nas/"))).toHaveLength(1);
    expect(f.warnings.join()).toContain("gone");
    expect(f.warnings.join()).toContain("pve3");
  });

  // SPECSFY: AC-010
  test("AC-010 the days to a threshold, and one that already passed it", async () => {
    const f = await forecast("--threshold", "90");
    expect(f.threshold).toBe(90);
    expect(storageOf(f, "fast").daysLeft).toBe(10);
    expect(storageOf(await forecast("--threshold", "75"), "fast")).toMatchObject({ daysLeft: 0, reached: true });
  });

  // SPECSFY: AC-010
  test("AC-010 more than ten years is told, without a number", () => {
    const slow = points(Array.from({ length: 60 }, (_, i) => 100 + i / 10), DAY / 2);
    expect(forecastOf(slow, { used: 106, total: 1000, threshold: 100, now: NOW })).toMatchObject({ state: "filling", overTenYears: true, daysLeft: null, reachesAt: null });
  });

  // SPECSFY: AC-010
  test("AC-010 filters by storage and node, and another node answers for a shared one", async () => {
    expect((await forecast("--storage", "fast")).storages.map((s: Row) => s.storage)).toEqual(["fast"]);
    expect((await forecast("--node", "pve2")).storages.map((s: Row) => [s.storage, s.node])).toEqual([["nas", "pve2"], ["less", "pve2"], ["new", "pve2"]]);
    pve.fail["/nodes/pve1/storage/nas/rrddata"] = { status: 595, message: "no route to host" };
    expect(storageOf(await forecast("--storage", "nas"), "nas")).toMatchObject({ node: "pve2", daysLeft: 15 });
  });
});

describe("proxmox metrics: refusals and no write", () => {
  // SPECSFY: AC-011
  test.each([
    [["top", "--metric", "nada"], ExitCode.USAGE, /nada.*cpu, memory, network, disk-io/],
    [["top", "--limit", "0"], ExitCode.USAGE, /--limit.*1 to 50/],
    [["top", "--limit", "51"], ExitCode.USAGE, /--limit.*1 to 50/],
    [["top", "--by", "mediana"], ExitCode.USAGE, /mediana.*average, max/],
    [["top", "--node", "nada"], ExitCode.NOT_FOUND, /nada.*pve1/],
    [["top", "--node", "pve3"], ExitCode.NETWORK_OR_API, /pve3 is offline/],
    [["forecast", "--threshold", "0"], ExitCode.USAGE, /--threshold.*1 to 100/],
    [["forecast", "--threshold", "101"], ExitCode.USAGE, /--threshold.*1 to 100/],
    [["forecast", "--storage", "nada"], ExitCode.NOT_FOUND, /nada.*fast/],
    [["forecast", "--node", "nada"], ExitCode.NOT_FOUND, /nada.*pve1/],
  ])("AC-011 %j is refused with the reason", async (argv, code, reason) => {
    const r = await metrics(...argv);
    expect(r.code).toBe(code);
    expect(r.text).toMatch(reason);
    expect(pve.reads()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 no command has --yes or --dry-run, and none sends anything but GET", async () => {
    const group = rootCommand().subcommands!.find((c) => c.name === "metrics")!;
    expect(group.subcommands!.map((c) => c.name)).toEqual(["node", "guest", "storage", "top", "forecast"]);
    for (const command of group.subcommands!) {
      const options = command.options!.flatMap((o) => [o.name, ...(o.aliases ?? [])]);
      for (const name of ["--yes", "-y", "--dry-run", "--confirm"]) expect(options).not.toContain(name);
    }
    pve.history["/nodes/pve1/rrddata"] = [];
    for (const argv of [["node", "pve1"], ["guest", "100"], ["storage", "fast", "--node", "pve1"], ["top"], ["forecast"]]) expect((await metrics(...argv)).code).toBe(0);
    expect(new Set(pve.calls.map((c) => c.method))).toEqual(new Set(["GET"]));
  });

  // SPECSFY: AC-011
  test("AC-011 the output says that the forecast is an estimate and may be wrong", async () => {
    const r = await metrics("forecast");
    expect(r.text).toMatch(/estimate.*straight line.*may be wrong/i);
    for (const part of ["fast", "20 days", "stable", "shrinking", "not enough history"]) expect(r.text).toContain(part);
    expect((await metrics("forecast", "--json")).data.forecast.note).toMatch(/straight line/);
  });
});
