/**
 * History of use that Proxmox keeps (spec 0107): processor, memory, network, disk
 * and space of each node, guest and storage, with the summary, the trend, the top
 * consumers and the forecast of when a storage fills. Everything here only reads.
 *
 * - Proxmox leaves out of a point what it has no data for, and a guest that is off
 *   has none: that is a gap (null), never zero;
 * - each point has its `span`, the time it stands for. Proxmox 8 keeps about 70
 *   points for any period and Proxmox 9 up to 1440, and right after the update both
 *   come in the same answer, so every average is weighted by time;
 * - the summary and the trend come from every point, before the series is reduced;
 * - the processor is a fraction of all the cores of the target, and network and
 *   disk are bytes per second.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { maskText } from "./node.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { findGuest, guestPath, listGuests, listNodes, listStorage, read, requireReachable, type GuestStatus, type GuestType, type ProxmoxGuest, type ProxmoxNode, type ProxmoxStorage } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

export const METRIC_TIMEFRAMES = ["hour", "day", "week", "month", "year"] as const;
export type MetricTimeframe = (typeof METRIC_TIMEFRAMES)[number];
/** How Proxmox joins the readings of a point. */
export const METRIC_CONSOLIDATIONS = ["average", "max"] as const;
export type MetricConsolidation = (typeof METRIC_CONSOLIDATIONS)[number];
export const TOP_METRICS = ["cpu", "memory", "network", "disk-io"] as const;
export type TopMetric = (typeof TOP_METRICS)[number];

export const METRIC_POINTS = 70;
export const METRIC_POINTS_MAX = 500;
export const TOP_LIMIT = 10;
export const TOP_LIMIT_MAX = 50;
/** Guests that `topConsumers` reads at most: each one is a request. */
export const GUESTS_MAX = 200;
export const READS_AT_ONCE = 4;
export const FORECAST_THRESHOLD = 100;
export const FORECAST_NOTE = "This is an estimate from a straight line over the history, and it may be wrong.";

const DAY = 86_400;
/** Points with data from which a trend can be told. */
const TREND_POINTS = 4;
/** Change in the period, as a fraction of the average, below which a series is stable (DEC-007). */
const STABLE_FRACTION = 0.05;
/** A week, less an hour: a week of Proxmox 9 comes without the point that is still open. */
const FORECAST_HISTORY = 7 * DAY - 3600;
/** Change in the period, as a fraction of the size, below which a storage does not grow, unless it fills soon. */
const GROWTH_FRACTION = 0.005;
const SOON_DAYS = 90;
const TEN_YEARS_DAYS = 3650;

export type MetricUnit = "ratio" | "bytes" | "bytes-per-second" | "count";
export type MetricName = "cpu" | "iowait" | "load" | "memory" | "swap" | "rootfs" | "net-in" | "net-out" | "disk-read" | "disk-write" | "usage";

interface Field {
  metric: MetricName;
  unit: MetricUnit;
  /** Name in Proxmox, the same in versions 8 and 9. */
  key: string;
  totalKey?: string;
  /** Proxmox writes 0 where it did not measure. */
  zeroIsGap?: true;
}

const NETWORK: Field[] = [{ metric: "net-in", unit: "bytes-per-second", key: "netin" }, { metric: "net-out", unit: "bytes-per-second", key: "netout" }];
const DISK_IO: Field[] = [{ metric: "disk-read", unit: "bytes-per-second", key: "diskread" }, { metric: "disk-write", unit: "bytes-per-second", key: "diskwrite" }];
const CPU: Field = { metric: "cpu", unit: "ratio", key: "cpu" };
const GUEST_MEMORY: Field = { metric: "memory", unit: "bytes", key: "mem", totalKey: "maxmem" };
const NODE_FIELDS: Field[] = [
  CPU,
  { metric: "iowait", unit: "ratio", key: "iowait" },
  { metric: "load", unit: "count", key: "loadavg" },
  { metric: "memory", unit: "bytes", key: "memused", totalKey: "memtotal" },
  { metric: "swap", unit: "bytes", key: "swapused", totalKey: "swaptotal" },
  { metric: "rootfs", unit: "bytes", key: "rootused", totalKey: "roottotal" },
  ...NETWORK,
];
const VM_FIELDS: Field[] = [CPU, GUEST_MEMORY, ...NETWORK, ...DISK_IO];
/** The use inside the disk is only measured in a container, and it is 0 while the container is off. */
const CONTAINER_FIELDS: Field[] = [CPU, GUEST_MEMORY, { metric: "rootfs", unit: "bytes", key: "disk", totalKey: "maxdisk", zeroIsGap: true }, ...NETWORK, ...DISK_IO];
const STORAGE_FIELDS: Field[] = [{ metric: "usage", unit: "bytes", key: "used", totalKey: "total" }];
const TOP_FIELDS: Record<TopMetric, Field[]> = { cpu: [CPU], memory: [GUEST_MEMORY], network: NETWORK, "disk-io": DISK_IO };

const namesOf = (fields: Field[]) => fields.map((f) => f.metric);
export const NODE_METRICS: MetricName[] = namesOf(NODE_FIELDS);
/** Of a VM or a container; `rootfs` is only of a container. */
export const GUEST_METRICS: MetricName[] = namesOf(CONTAINER_FIELDS);
export const STORAGE_METRICS: MetricName[] = namesOf(STORAGE_FIELDS);

/** One reading; `span` is the time it stands for, in seconds. */
export interface MetricPoint {
  /** Start, in seconds since 1970. */
  epoch: number;
  value: number | null;
  span: number;
}

export interface MetricSummary {
  min: number;
  average: number;
  max: number;
  /** The last value with data. */
  last: number;
  maxAt: string;
  maxEpoch: number;
  lastAt: string;
  lastEpoch: number;
  /** Part of the period that has data. */
  coveragePercent: number;
  /** Of the total; null on a metric without one. */
  percent: { min: number; average: number; max: number; last: number } | null;
  /** What went through while there was data; null when it is not a rate or when the points are maximums. */
  transferredBytes: number | null;
}

export interface MetricTrend {
  direction: "rising" | "falling" | "stable" | "unknown";
  /** In the unit of the metric; null when unknown. */
  perDay: number | null;
}

export interface MetricSeries {
  metric: MetricName;
  unit: MetricUnit;
  /** The latest one; null on a metric without a total. */
  total: number | null;
  /** The total at each point when it changed in the period; null when `total` holds for all of them. */
  totals: Array<number | null> | null;
  /** One for each instant; null is a gap. */
  values: Array<number | null>;
  summary: MetricSummary | null;
  /** Why there is no summary. */
  reason: string | null;
  trend: MetricTrend;
}

export type MetricTarget =
  | { kind: "node"; name: string }
  | { kind: "guest"; vmid: number; name: string; type: GuestType; node: string; status: GuestStatus }
  | { kind: "storage"; name: string; node: string; type: string; shared: boolean };

export interface MetricHistory {
  target: MetricTarget;
  timeframe: MetricTimeframe;
  cf: MetricConsolidation;
  /** Usual time between two points; null with less than two. After an update to Proxmox 9 the older ones are farther apart. */
  stepSeconds: number | null;
  /** Start of each point, in ISO 8601 (UTC). */
  times: string[];
  /** The same, in seconds since 1970. */
  epochs: number[];
  series: MetricSeries[];
  warnings: string[];
}

/* ----------------------------------------------------------------- Request */

/** Values as they come from a command line or a query: they are checked here. */
export interface HistoryRequest {
  timeframe?: string;
  cf?: string;
  metrics?: string[];
  points?: string | number;
}

function oneOf<T extends string>(value: string | undefined, values: readonly T[], fallback: T, option: string): T {
  if (value === undefined) return fallback;
  if (!(values as readonly string[]).includes(value)) throw error.usage(`Invalid ${option} "${value}". Use ${values.join(", ")}.`, { option });
  return value as T;
}

function wholeOf(value: string | number | undefined, fallback: number, max: number, option: string): number {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d{0,5}$/.test(String(value)) || Number(value) > max) throw error.usage(`Invalid ${option} "${value}". Use a whole number, 1 to ${max}.`, { option });
  return Number(value);
}

/** The fields asked for, once each and in the usual order. */
function fieldsOf(fields: Field[], metrics: string[] | undefined): Field[] {
  if (!metrics?.length) return fields;
  for (const metric of metrics) oneOf(metric, namesOf(fields), fields[0]!.metric, "--metric");
  return fields.filter((f) => metrics.includes(f.metric));
}

const checkRequest = (request: HistoryRequest) => ({
  timeframe: oneOf(request.timeframe, METRIC_TIMEFRAMES, "day", "--timeframe"),
  cf: oneOf(request.cf, METRIC_CONSOLIDATIONS, "average", "--cf"),
  points: wholeOf(request.points, METRIC_POINTS, METRIC_POINTS_MAX, "--points"),
});

/* ------------------------------------------------------------------- Reads */

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const iso = (epoch: number) => new Date(epoch * 1000).toISOString();
const round = (value: number) => Math.round(value * 10) / 10;

/** Runs `work` with every message of Proxmox masked, and the privilege named when it is what is missing. */
async function guarded<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? maskText(value) : value]));
    throw new ProxmoxError(e.kind, `${maskText(e.message)}${e.kind === "forbidden" ? ` This needs the privilege ${needs}.` : ""}`, details);
  }
}

const nodesOf = (transport: ProxmoxTransport) => guarded("Sys.Audit on /", () => listNodes(transport));

/** A node that exists and is not offline. */
function requireOnline(nodes: ProxmoxNode[], name: string): void {
  const node = nodes.find((n) => n.name === name);
  if (!node) throw unknownNode(name, nodes);
  if (node.status === "offline") throw offlineError(name);
}

interface HistoryRow {
  epoch: number;
  span: number;
  raw: Record<string, unknown>;
}

/** A number that is not negative; what Proxmox did not measure, or wrote as anything else, is null. */
function valueOf(raw: unknown): number | null {
  const value = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : Number.NaN;
  return Number.isFinite(value) && value >= 0 ? value : null;
}

const historySchema = z.array(z.record(z.string(), z.unknown())).nullish().transform((v) => v ?? []);

/** Points of one route by time, each instant once: the old and the new history of Proxmox 9 may meet in one. */
async function readHistory(transport: ProxmoxTransport, path: string, needs: string, timeframe: MetricTimeframe, cf: MetricConsolidation): Promise<HistoryRow[]> {
  const found = await guarded(needs, () => read(transport, historySchema, `${path}/rrddata`, { timeframe, cf: cf === "max" ? "MAX" : "AVERAGE" })).catch((e: unknown) => {
    // Proxmox has no file of what was just created: a history without data, not a failure.
    if (e instanceof ProxmoxError && /RRD error: opening .*No such file/i.test(e.message)) return [];
    throw e;
  });
  const rows = new Map<number, Record<string, unknown>>();
  for (const raw of found) {
    const epoch = valueOf(raw.time);
    if (epoch !== null) rows.set(epoch, { ...rows.get(epoch), ...raw });
  }
  const epochs = [...rows.keys()].sort((a, b) => a - b);
  const spanAt = (i: number) => epochs[i + 1]! - epochs[i]!;
  // The last one is as long as the one before it; alone, it is the shortest of Proxmox.
  return epochs.map((epoch, i) => ({ epoch, raw: rows.get(epoch)!, span: i < epochs.length - 1 ? spanAt(i) : i > 0 ? spanAt(i - 1) : 60 }));
}

/** Points of one field, or of the sum of some: without one of them there is no sum. */
function pointsOf(rows: HistoryRow[], fields: Field[]): MetricPoint[] {
  return rows.map(({ epoch, span, raw }) => {
    const values = fields.map(({ key, zeroIsGap }) => {
      const value = valueOf(raw[key]);
      return value === 0 && zeroIsGap ? null : value;
    });
    return { epoch, span, value: values.reduce((sum, v) => (sum === null || v === null ? null : sum + v), 0) };
  });
}

/* ---------------------------------------------------------------- Analysis */

type Measured = MetricPoint & { value: number };
const measured = (points: MetricPoint[]) => points.filter((p): p is Measured => p.value !== null);
const time = (points: MetricPoint[]) => points.reduce((sum, p) => sum + p.span, 0);
/** Average weighted by the time of each point. */
const averageOf = (points: Measured[]) => points.reduce((sum, p) => sum + p.value * p.span, 0) / time(points);
const highest = (points: Measured[]) => points.reduce((a, b) => (b.value > a.value ? b : a));

/** Joins neighbours until at most `max` points are left: the average of each part, or its maximum. A part with only gaps stays a gap. */
export function downsample(points: MetricPoint[], max: number, cf: MetricConsolidation): MetricPoint[] {
  const size = Math.ceil(points.length / max);
  if (size <= 1) return points;
  return partsOf(points, size).map((part) => {
    const data = measured(part);
    return { epoch: part[0]!.epoch, span: time(part), value: !data.length ? null : cf === "max" ? highest(data).value : averageOf(data) };
  });
}

const partsOf = <T>(items: T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** Numbers of the period; null without any data. */
export function summarize(points: MetricPoint[], { unit, total = null, cf = "average" }: { unit: MetricUnit; total?: number | null; cf?: MetricConsolidation }): MetricSummary | null {
  const data = measured(points);
  if (!data.length) return null;
  const top = highest(data);
  const latest = data.at(-1)!;
  const numbers = { min: data.reduce((a, b) => Math.min(a, b.value), Infinity), average: averageOf(data), max: top.value, last: latest.value };
  const percent = (value: number) => round((value / total!) * 100);
  return {
    ...numbers,
    maxAt: iso(top.epoch), maxEpoch: top.epoch, lastAt: iso(latest.epoch), lastEpoch: latest.epoch,
    coveragePercent: round((time(data) / time(points)) * 100),
    percent: total ? { min: percent(numbers.min), average: percent(numbers.average), max: percent(numbers.max), last: percent(numbers.last) } : null,
    transferredBytes: unit === "bytes-per-second" && cf === "average" ? Math.round(numbers.average * time(data)) : null,
  };
}

/** Straight line over the points with data: the change per day and in the whole period. Null with too few. */
function lineOf(points: MetricPoint[]): { perDay: number; change: number; average: number } | null {
  const data = measured(points);
  if (data.length < TREND_POINTS) return null;
  const start = data[0]!.epoch;
  const days = (p: Measured) => (p.epoch - start) / DAY;
  const average = averageOf(data);
  const middle = averageOf(data.map((p) => ({ ...p, value: days(p) })));
  const [shared, spread] = data.reduce(([a, b], p) => [a + p.span * (days(p) - middle) * (p.value - average), b + p.span * (days(p) - middle) ** 2], [0, 0]);
  const perDay = shared! / spread!;
  return { perDay, change: perDay * days(data.at(-1)!), average };
}

export function trendOf(points: MetricPoint[]): MetricTrend {
  const line = lineOf(points);
  if (!line) return { direction: "unknown", perDay: null };
  const { perDay, change, average } = line;
  return { direction: Math.abs(change) <= STABLE_FRACTION * average ? "stable" : change > 0 ? "rising" : "falling", perDay };
}

/* ----------------------------------------------------------------- History */

function historyOf(target: MetricTarget, rows: HistoryRow[], all: Field[], asked: Field[], { timeframe, cf, points: max }: ReturnType<typeof checkRequest>, noData: string): MetricHistory {
  const sampled = downsample(rows.map(({ epoch, span }) => ({ epoch, span, value: null })), max, cf);
  const size = Math.max(1, Math.ceil(rows.length / max));
  // A target that is off sends nothing: only next to data, a field that never comes is one this version does not have.
  const live = all.some((f) => measured(pointsOf(rows, [f])).length > 0);
  const absent = live ? asked.filter((f) => rows.every(({ raw }) => raw[f.key] === undefined || raw[f.key] === null)) : [];
  const gaps = sampled.slice(1).map((p, i) => p.epoch - sampled[i]!.epoch).sort((a, b) => a - b);
  return {
    target, timeframe, cf,
    stepSeconds: gaps[Math.floor(gaps.length / 2)] ?? null,
    times: sampled.map((p) => iso(p.epoch)),
    epochs: sampled.map((p) => p.epoch),
    series: asked.filter((f) => !absent.includes(f)).map((field): MetricSeries => {
      const { metric, unit, totalKey } = field;
      const points = pointsOf(rows, [field]);
      const totals = totalKey === undefined ? [] : partsOf(rows, size).map((part) => part.map(({ raw }) => valueOf(raw[totalKey])).findLast((v) => v !== null) ?? null);
      const total = totals.findLast((v) => v !== null) ?? null;
      const summary = summarize(points, { unit, total, cf });
      return {
        metric, unit, total,
        totals: totals.some((v) => v !== null && v !== total) ? totals : null,
        values: downsample(points, max, cf).map((p) => p.value),
        summary, reason: summary ? null : noData, trend: trendOf(points),
      };
    }),
    warnings: absent.length ? [`Proxmox does not send ${absent.map((f) => f.metric).join(", ")} here.`] : [],
  };
}

const NO_DATA = "There is no data in the period.";
const nodePrivilege = (node: string) => `Sys.Audit on /nodes/${node}`;
const guestPrivilege = (vmid: number) => `VM.Audit on /vms/${vmid}`;
const storagePrivilege = (storage: string) => `Datastore.Audit on /storage/${storage}`;

/** History of a node. */
export async function readNodeMetrics(transport: ProxmoxTransport, name: string, request: HistoryRequest = {}): Promise<MetricHistory> {
  const options = checkRequest(request);
  const fields = fieldsOf(NODE_FIELDS, request.metrics);
  requireOnline(await nodesOf(transport), name);
  const rows = await readHistory(transport, `/nodes/${name}`, nodePrivilege(name), options.timeframe, options.cf);
  return historyOf({ kind: "node", name }, rows, NODE_FIELDS, fields, options, NO_DATA);
}

/** History of a VM or container, from the node where it is now. */
export async function readGuestMetrics(transport: ProxmoxTransport, connection: string, vmid: number, request: HistoryRequest = {}): Promise<MetricHistory> {
  const options = checkRequest(request);
  // Whatever the type is, a name that neither has is refused before the read.
  fieldsOf(CONTAINER_FIELDS, request.metrics);
  const guest = await guarded(guestPrivilege(vmid), () => findGuest(transport, connection, vmid));
  const all = guest.type === "vm" ? VM_FIELDS : CONTAINER_FIELDS;
  const fields = fieldsOf(all, request.metrics);
  requireReachable(guest);
  const rows = await readHistory(transport, guestPath(guest), guestPrivilege(vmid), options.timeframe, options.cf);
  const { name, type, node, status } = guest;
  return historyOf({ kind: "guest", vmid, name, type, node, status }, rows, all, fields, options, status === "running" ? NO_DATA : `There is no data in the period, and the guest is ${status} now.`);
}

const storagesOf = (transport: ProxmoxTransport) => guarded("Datastore.Audit on /storage", () => listStorage(transport));

function requireStorage(storages: ProxmoxStorage[], name: string): ProxmoxStorage[] {
  const found = storages.filter((s) => s.name === name);
  if (!found.length) throw new ProxmoxError("not-found", `No storage "${name}" in use on a node. Existing: ${[...new Set(storages.map((s) => s.name))].sort(byName).join(", ") || "none that this token can see"}.`, { storage: name });
  return found;
}

/** History of a storage. A shared one is read from any node that reaches it; one that each node has on its own needs the node. */
export async function readStorageMetrics(transport: ProxmoxTransport, name: string, { node, ...request }: HistoryRequest & { node?: string } = {}): Promise<MetricHistory> {
  const options = checkRequest(request);
  const fields = fieldsOf(STORAGE_FIELDS, request.metrics);
  const [nodes, storages] = await Promise.all([nodesOf(transport), storagesOf(transport)]);
  if (node !== undefined) requireOnline(nodes, node);
  const found = requireStorage(storages, name);
  const nodesWithIt = found.map((s) => s.node).join(", ");
  if (node === undefined && found.length > 1 && !found.some((s) => s.shared)) throw error.usage(`Each node has its own "${name}". Choose one with --node: ${nodesWithIt}.`, { option: "--node" });
  const reached = found.filter((s) => node === undefined || s.node === node).sort((a, b) => Number(b.active) - Number(a.active));
  const chosen = reached[0];
  if (!chosen) throw new ProxmoxError("not-found", `Storage "${name}" is not on node ${node}. It is on: ${nodesWithIt}.`, { storage: name, node });
  requireOnline(nodes, chosen.node);
  const rows = await readHistory(transport, `/nodes/${chosen.node}/storage/${name}`, storagePrivilege(name), options.timeframe, options.cf);
  return historyOf({ kind: "storage", name, node: chosen.node, type: chosen.type, shared: chosen.shared }, rows, STORAGE_FIELDS, fields, options, chosen.active ? NO_DATA : "There is no data in the period, and the storage is not active now.");
}

/* ------------------------------------------------------------- Many reads */

/** Runs `work` for each item, a few at a time. */
async function pooled<T>(items: T[], work: (item: T) => Promise<void>): Promise<void> {
  const queue = items.values();
  await Promise.all(Array.from({ length: Math.min(READS_AT_ONCE, items.length) }, async () => {
    for (const item of queue) await work(item);
  }));
}

/** What failed among many reads: a node that does not answer is not asked again. */
function failures() {
  const down = new Map<string, string>();
  const refused: Array<{ what: string; reason: string }> = [];
  let first: ProxmoxError | undefined;
  return {
    isDown: (node: string) => down.has(node),
    /** Reads of one node; undefined when it failed. */
    async attempt<T>(node: string, what: string, work: () => Promise<T>): Promise<T | undefined> {
      try {
        return await work();
      } catch (e) {
        if (!(e instanceof ProxmoxError)) throw e;
        first ??= e;
        if (e.kind === "unreachable" || e.kind === "timeout") down.set(node, down.get(node) ?? e.message);
        else refused.push({ what, reason: e.message });
        return undefined;
      }
    },
    /** With nothing read there is no list to show: the first failure tells why. */
    requireSome(read: number): void {
      if (!read && first) throw first;
    },
    warnings: (): string[] => [
      ...[...down].sort(([a], [b]) => byName(a, b)).map(([node, reason]) => `Node ${node} did not answer, and the rest of it was left out: ${reason}`),
      ...(refused.length ? [`Not read: ${refused.map((r) => r.what).join(", ")}. ${refused[0]!.reason}`] : []),
    ],
  };
}

/* ----------------------------------------------------------- Top consumers */

export interface TopRequest {
  metric?: string;
  /** What orders the list. */
  by?: string;
  node?: string;
  limit?: string | number;
  timeframe?: string;
}

export interface TopConsumer {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  /** Of the guest: its processor is a fraction of them. */
  cores: number | null;
  average: number;
  /** The highest point, which is itself the average of a few minutes or hours. */
  max: number;
  maxAt: string;
  total: number | null;
  percent: { average: number; max: number } | null;
  coveragePercent: number;
}

export interface TopConsumers {
  metric: TopMetric;
  unit: MetricUnit;
  by: MetricConsolidation;
  timeframe: MetricTimeframe;
  node: string | null;
  limit: number;
  consumers: TopConsumer[];
  guestsRead: number;
  guestsWithoutData: number;
  warnings: string[];
}

const guestsText = (count: number) => `${count} ${count === 1 ? "guest" : "guests"}`;

/** Guests that used the most in the period. */
export async function topConsumers(transport: ProxmoxTransport, request: TopRequest = {}): Promise<TopConsumers> {
  const metric = oneOf(request.metric, TOP_METRICS, "cpu", "--metric");
  const by = oneOf(request.by, METRIC_CONSOLIDATIONS, "average", "--by");
  const timeframe = oneOf(request.timeframe, METRIC_TIMEFRAMES, "day", "--timeframe");
  const limit = wholeOf(request.limit, TOP_LIMIT, TOP_LIMIT_MAX, "--limit");
  const { node } = request;
  if (node !== undefined) requireOnline(await nodesOf(transport), node);
  const guests = (await guarded("VM.Audit on /vms", () => listGuests(transport, { node }))).filter((g) => !g.template);
  const silent = [...new Set(guests.filter((g) => g.status === "unknown").map((g) => g.node))].sort(byName);
  // One that is off may have used a lot before, but the ones that are on come first under the ceiling.
  const isOff = (g: ProxmoxGuest) => Number(g.status === "stopped" || g.status === "suspended");
  const known = guests.filter((g) => g.status !== "unknown").sort((a, b) => isOff(a) - isOff(b) || a.vmid - b.vmid);
  const fields = TOP_FIELDS[metric];
  const { unit, totalKey } = fields[0]!;
  const consumers: TopConsumer[] = [];
  const failed = failures();
  let guestsRead = 0;
  await pooled(known.slice(0, GUESTS_MAX), async (guest) => {
    if (failed.isDown(guest.node)) return;
    const rows = await failed.attempt(guest.node, `guest ${guest.vmid}`, () => readHistory(transport, guestPath(guest), guestPrivilege(guest.vmid), timeframe, "average"));
    if (!rows) return;
    guestsRead++;
    const total = totalKey === undefined ? null : (rows.map(({ raw }) => valueOf(raw[totalKey])).findLast((v) => v !== null) ?? null);
    const summary = summarize(pointsOf(rows, fields), { unit, total });
    if (!summary) return;
    const { vmid, name, type, status, cores } = guest;
    const { average, max, maxAt, percent, coveragePercent } = summary;
    consumers.push({ vmid, name, type, node: guest.node, status, cores, average, max, maxAt, total, percent: percent && { average: percent.average, max: percent.max }, coveragePercent });
  });
  failed.requireSome(guestsRead);
  const guestsWithoutData = guestsRead - consumers.length;
  return {
    metric, unit, by, timeframe, node: node ?? null, limit,
    consumers: consumers.sort((a, b) => b[by] - a[by] || a.vmid - b.vmid).slice(0, limit),
    guestsRead, guestsWithoutData,
    warnings: [
      ...(guestsWithoutData ? [`${guestsText(guestsWithoutData)} left out: no data in the period.`] : []),
      ...(known.length > GUESTS_MAX ? [`Only the first ${GUESTS_MAX} of ${known.length} guests were read, the ones that are on first. Choose a node to read fewer.`] : []),
      ...(silent.length ? [`The guests of ${silent.join(", ")} were not read: the node is offline or did not report them.`] : []),
      ...failed.warnings(),
    ],
  };
}

/* ---------------------------------------------------------------- Forecast */

export type ForecastState = "filling" | "stable" | "shrinking" | "insufficient";

export interface Forecast {
  state: ForecastState;
  /** Growth per day, negative when it shrinks; null without enough history. */
  perDayBytes: number | null;
  /** Days to the threshold; null when it does not grow, when it cannot be told and after ten years. */
  daysLeft: number | null;
  reachesAt: string | null;
  /** It grows, but takes more than ten years. */
  overTenYears: boolean;
  /** The use is already at the threshold. */
  reached: boolean;
  /** Days with data. */
  historyDays: number;
}

export interface StorageForecast extends Forecast {
  storage: string;
  /** The one that was read; a shared storage is the same on the others. */
  node: string;
  type: string;
  shared: boolean;
  usedBytes: number;
  totalBytes: number;
  usedPercent: number;
}

export interface StorageForecasts {
  timeframe: MetricTimeframe;
  /** Percentage of the size. */
  threshold: number;
  /** Always: the numbers are not a promise. */
  estimate: true;
  note: string;
  storages: StorageForecast[];
  warnings: string[];
}

/** When the use reaches the threshold, by a straight line over the history from the use of now. */
export function forecastOf(points: MetricPoint[], { used, total, threshold, now }: { used: number; total: number; threshold: number; now: Date }): Forecast {
  const covered = time(measured(points));
  const left = (total * threshold) / 100 - used;
  const known = { reached: left <= 0, historyDays: round(covered / DAY) };
  const none = { daysLeft: null, reachesAt: null, overTenYears: false };
  const line = covered < FORECAST_HISTORY ? null : lineOf(points);
  if (!line) return { state: "insufficient", perDayBytes: null, ...none, ...known };
  const perDayBytes = Math.round(line.perDay);
  const days = line.perDay > 0 ? Math.max(0, left) / line.perDay : Infinity;
  const grows = line.change >= GROWTH_FRACTION * total || (left > 0 && days <= SOON_DAYS);
  if (!grows) return { state: line.change <= -GROWTH_FRACTION * total ? "shrinking" : "stable", perDayBytes, ...none, ...known };
  if (days > TEN_YEARS_DAYS) return { state: "filling", perDayBytes, ...none, overTenYears: true, ...known };
  const daysLeft = round(days);
  return { state: "filling", perDayBytes, daysLeft, reachesAt: new Date(now.getTime() + daysLeft * DAY * 1000).toISOString(), overTenYears: false, ...known };
}

export interface ForecastRequest {
  storage?: string;
  node?: string;
  threshold?: string | number;
  timeframe?: string;
}

const STATE_ORDER: ForecastState[] = ["filling", "stable", "shrinking", "insufficient"];

/** The one that fills first comes first. */
const byUrgency = (a: StorageForecast, b: StorageForecast) =>
  STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity) || b.usedPercent - a.usedPercent || byName(a.storage, b.storage) || byName(a.node, b.node);

/** Forecast of each storage, a shared one once. */
export async function forecastStorage(transport: ProxmoxTransport, request: ForecastRequest = {}, now = new Date()): Promise<StorageForecasts> {
  const timeframe = oneOf(request.timeframe, METRIC_TIMEFRAMES, "month", "--timeframe");
  const threshold = wholeOf(request.threshold, FORECAST_THRESHOLD, 100, "--threshold");
  const { node, storage } = request;
  const [nodes, all] = await Promise.all([nodesOf(transport), storagesOf(transport)]);
  if (node !== undefined) requireOnline(nodes, node);
  const found = (storage === undefined ? all : requireStorage(all, storage)).filter((s) => node === undefined || s.node === node);
  if (storage !== undefined && !found.length) throw new ProxmoxError("not-found", `Storage "${storage}" is not on node ${node}.`, { storage, node });
  const offline = new Set(nodes.filter((n) => n.status === "offline").map((n) => n.name));
  // Each group is one storage, with the nodes that can answer for it.
  const groups = new Map<string, ProxmoxStorage[]>();
  for (const s of found.filter((f) => !offline.has(f.node))) {
    const key = s.shared ? s.name : `${s.name}\n${s.node}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const storages: StorageForecast[] = [];
  const unread: string[] = [];
  const failed = failures();
  await pooled([...groups.values()], async (group) => {
    const active = group.filter((s) => s.active && s.usedBytes !== null && s.totalBytes);
    if (!active.length) {
      unread.push(`${group[0]!.name} (${group.map((s) => s.node).join(", ")})`);
      return;
    }
    for (const s of active) {
      if (failed.isDown(s.node)) continue;
      const rows = await failed.attempt(s.node, `storage ${s.name} of ${s.node}`, () => readHistory(transport, `/nodes/${s.node}/storage/${s.name}`, storagePrivilege(s.name), timeframe, "average"));
      if (!rows) continue;
      const usedBytes = s.usedBytes!;
      const totalBytes = s.totalBytes!;
      storages.push({ storage: s.name, node: s.node, type: s.type, shared: s.shared, usedBytes, totalBytes, usedPercent: round((usedBytes / totalBytes) * 100), ...forecastOf(pointsOf(rows, STORAGE_FIELDS), { used: usedBytes, total: totalBytes, threshold, now }) });
      return;
    }
  });
  failed.requireSome(storages.length);
  const silent = [...new Set(found.filter((s) => offline.has(s.node)).map((s) => s.node))].sort(byName);
  return {
    timeframe, threshold, estimate: true, note: FORECAST_NOTE,
    storages: storages.sort(byUrgency),
    warnings: [
      ...(unread.length ? [`Left out, because it is not active or does not tell its use: ${unread.sort(byName).join(", ")}.`] : []),
      ...(silent.length ? [`Offline, not read: ${silent.join(", ")}.`] : []),
      ...failed.warnings(),
    ],
  };
}
