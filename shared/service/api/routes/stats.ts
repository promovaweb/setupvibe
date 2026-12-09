/**
 * Statistics of the API (spec 0031, FR-004, NFR-002 and NFR-003).
 *
 * - `GET /api/v1/stats/live`: the last reading of the service LiveSampler
 *   (every 2 s), or 503 `no_reading` with `Retry-After: 2` before the first.
 * - `GET /api/v1/stats/history`: one metric between `from` and `to` (ISO 8601
 *   or ms; at most 7 days back), grouped by `step` seconds (at least 60, at
 *   most 10,080 points) into `avg`, `min` and `max`, read from the series
 *   tables of spec 0029. Buckets start at `from`; the range is `[from, to)`.
 * - `GET /api/v1/disks`: mount points of the last collector cycle.
 * - `GET /api/v1/directories`: last size of each directory measured by the
 *   collector (`size_measurements`, kind `directory`).
 *
 * The data functions are exported for the MCP tools of spec 0032.
 */
import type { Database } from "bun:sqlite";
import { z } from "zod";
import { machineInfo } from "../../../system/info.ts";
import { latestMeasurements } from "../../db.ts";
import { computeForecast, DEFAULT_HORIZON_HOURS, MAX_HORIZON_HOURS, type ForecastResult } from "../../forecast.ts";
import { apiError } from "../errors.ts";
import type { ApiRoute, ApiRuntime, MeasuredReading } from "../runtime.ts";

const WEEK_SECONDS = 7 * 86_400;
/** Clock drift accepted on `from` and `to`, in seconds. */
const SLACK_SECONDS = 120;
export const MIN_STEP_SECONDS = 60;
export const MAX_POINTS = 10_080;

/** Live reading in the field names of the API. */
export function liveData(reading: MeasuredReading) {
  return {
    cpu: reading.cpu,
    per_core: reading.perCore,
    mem: { used: reading.memUsed, total: reading.memTotal },
    swap: { used: reading.swapUsed, total: reading.swapTotal },
    load: reading.load,
    net: reading.net.map((n) => ({ name: n.name, rx_per_sec: n.rxPerSec, tx_per_sec: n.txPerSec, rx_total: n.rxTotal, tx_total: n.txTotal })),
    disks: reading.disks.map((d) => ({ name: d.name, read_per_sec: d.readPerSec, write_per_sec: d.writePerSec })),
    temps: reading.temps,
    processes: reading.processes,
    process_count: reading.processCount,
    uptime_sec: reading.uptimeSec,
    measured_at: new Date(reading.measuredAt).toISOString(),
  };
}

/** Last reading or 503 no_reading. */
export function statsLive(runtime: ApiRuntime) {
  const reading = runtime.live.latest();
  if (!reading) throw apiError("no_reading", "The service has no live reading yet; try again in 2 seconds.", undefined, { "Retry-After": "2" });
  return liveData(reading);
}

/** One metric: table, column and, for per-item metrics, the filter column. */
interface MetricSource {
  table: "samples" | "disk_samples" | "net_samples" | "container_samples";
  column: string;
  key?: string;
}

const PLAIN: Readonly<Record<string, MetricSource>> = Object.freeze({
  cpu: { table: "samples", column: "cpu_pct" },
  load1: { table: "samples", column: "load1" },
  load5: { table: "samples", column: "load5" },
  load15: { table: "samples", column: "load15" },
  mem_used: { table: "samples", column: "mem_used" },
  swap_used: { table: "samples", column: "swap_used" },
});

const PER_ITEM: Readonly<Record<string, MetricSource>> = Object.freeze({
  disk_used: { table: "disk_samples", column: "used_bytes", key: "mount" },
  net_rx: { table: "net_samples", column: "rx_bps", key: "iface" },
  net_tx: { table: "net_samples", column: "tx_bps", key: "iface" },
  container_cpu: { table: "container_samples", column: "cpu_pct", key: "name" },
  container_mem: { table: "container_samples", column: "mem_used", key: "name" },
});

/** Metric names the history accepts; the per-item ones take `:<item>`. */
export const METRICS: readonly string[] = Object.freeze([...Object.keys(PLAIN), ...Object.keys(PER_ITEM).map((m) => `${m}:<item>`)]);

function resolveMetric(metric: unknown): { source: MetricSource; item?: string } {
  if (typeof metric === "string") {
    if (PLAIN[metric]) return { source: PLAIN[metric]! };
    const at = metric.indexOf(":");
    const base = at > 0 ? metric.slice(0, at) : "";
    const item = metric.slice(at + 1);
    if (PER_ITEM[base] && item && item.length <= 256) return { source: PER_ITEM[base]!, item };
  }
  throw apiError("usage", "Unknown metric.", { field: "metric", accepted: METRICS });
}

/** Seconds from an ISO 8601 date or a number of ms. */
function seconds(value: unknown, field: string, fallback: number): number {
  if (value === undefined || value === "") return fallback;
  const text = String(value);
  const ms = /^\d+$/.test(text) ? Number(text) : Date.parse(text);
  if (!Number.isFinite(ms)) throw apiError("usage", `${field} takes an ISO 8601 date or a number of milliseconds.`, { field });
  return Math.floor(ms / 1000);
}

export type HistoryPeriodKey = "24h" | "48h" | "72h" | "7d";

/** Shorthand periods for `/api/v1/stats/history` (spec 0059). */
export const HISTORY_PERIODS: Readonly<Record<HistoryPeriodKey, { spanSeconds: number; defaultStep: number }>> = Object.freeze({
  "24h": { spanSeconds: 24 * 3600, defaultStep: 300 },
  "48h": { spanSeconds: 48 * 3600, defaultStep: 600 },
  "72h": { spanSeconds: 72 * 3600, defaultStep: 900 },
  "7d": { spanSeconds: 7 * 86_400, defaultStep: 3600 },
});

export interface HistoryQuery {
  metric?: unknown;
  period?: unknown;
  from?: unknown;
  to?: unknown;
  step?: unknown;
}

/** Checked history query, in seconds. */
export function historyRange(query: HistoryQuery, nowMs: number) {
  const { source, item } = resolveMetric(query.metric);
  const now = Math.floor(nowMs / 1000);
  const to = seconds(query.to, "to", now);
  let defaultFrom = to - 3600;
  let defaultStep = MIN_STEP_SECONDS;
  if (query.period !== undefined && query.period !== "") {
    const p = String(query.period) as HistoryPeriodKey;
    const spec = HISTORY_PERIODS[p];
    if (!spec) throw apiError("usage", "period takes 24h, 48h, 72h or 7d.", { field: "period", accepted: Object.keys(HISTORY_PERIODS) });
    defaultFrom = to - spec.spanSeconds;
    defaultStep = spec.defaultStep;
  }
  const from = seconds(query.from, "from", defaultFrom);
  if (to > now + SLACK_SECONDS) throw apiError("usage", "to cannot be in the future.", { field: "to" });
  if (from >= to) throw apiError("usage", "from must come before to.", { field: "from" });
  if (from < now - WEEK_SECONDS - SLACK_SECONDS || to - from > WEEK_SECONDS + SLACK_SECONDS) throw apiError("usage", "The history keeps 7 days: from cannot be older than that.", { field: "from" });
  const stepText = query.step === undefined || query.step === "" ? String(defaultStep) : String(query.step);
  const step = /^\d+$/.test(stepText) ? Number(stepText) : Number.NaN;
  if (!Number.isInteger(step) || step < MIN_STEP_SECONDS) throw apiError("usage", `step takes whole seconds, at least ${MIN_STEP_SECONDS}.`, { field: "step" });
  if (Math.ceil((to - from) / step) > MAX_POINTS) throw apiError("usage", `The range and step give more than ${MAX_POINTS} points.`, { field: "step" });
  return { source, item, from, to, step };
}

/** History points of one metric. */
export function statsHistory(db: Database, query: HistoryQuery, nowMs = Date.now()) {
  const { source, item, from, to, step } = historyRange(query, nowMs);
  // Table and columns come from the fixed lists above, never from the request.
  const filter = source.key ? ` AND ${source.key} = ?` : "";
  const sql = `SELECT ? + ((ts - ?) / ?) * ? AS at, AVG(${source.column}) AS avg, MIN(${source.column}) AS min, MAX(${source.column}) AS max
    FROM ${source.table} WHERE ts >= ? AND ts < ?${filter} GROUP BY at ORDER BY at`;
  const params: Array<string | number> = [from, from, step, step, from, to, ...(item !== undefined ? [item] : [])];
  const rows = db.query(sql).all(...params) as Array<{ at: number; avg: number; min: number; max: number }>;
  return {
    metric: String(query.metric),
    step,
    from: new Date(from * 1000).toISOString(),
    to: new Date(to * 1000).toISOString(),
    points: rows.map((r) => ({ at: new Date(r.at * 1000).toISOString(), avg: r.avg, min: r.min, max: r.max })),
  };
}

/** Mount points of the last collector cycle; `machineInfo` disks before the first cycle. */
export function disksData(db: Database) {
  const last = db.query("SELECT MAX(ts) AS ts FROM disk_samples").get() as { ts: number | null };
  if (last.ts !== null) {
    const rows = db.query("SELECT * FROM disk_samples WHERE ts = ? ORDER BY mount").all(last.ts) as Array<Record<string, number | string>>;
    return {
      measured_at: new Date(last.ts * 1000).toISOString(),
      disks: rows.map((r) => {
        const size = Number(r.size_bytes);
        const used = Number(r.used_bytes);
        return { mount: r.mount, device: r.device, fs_type: r.fs_type, size, used, available: Number(r.avail_bytes), percent: size ? Math.round((used / size) * 1000) / 10 : 0, read_per_sec: r.read_bps, write_per_sec: r.write_bps };
      }),
    };
  }
  return {
    measured_at: null,
    disks: machineInfo().disks.map((d) => ({ mount: d.mount, device: d.filesystem, fs_type: "", size: d.sizeKb * 1024, used: d.usedKb * 1024, available: d.availKb * 1024, percent: d.percent, read_per_sec: null, write_per_sec: null })),
  };
}

/** Last measured size of each configured directory. */
export function directoriesData(db: Database) {
  return latestMeasurements(db)
    .filter((m) => m.kind === "directory")
    .map((m) => ({ path: m.path ?? m.name, size_bytes: m.size_bytes, measured_at: new Date(m.measured_at * 1000).toISOString() }));
}

export interface ForecastQuery {
  metric?: unknown;
  horizon?: unknown;
}

/** 48-hour forecast of one metric over the up-to-7-day SQLite history (spec 0059). */
export function statsForecast(db: Database, query: ForecastQuery, nowMs = Date.now()): ForecastResult & { metric: string } {
  const { source, item } = resolveMetric(query.metric);
  const horizonRaw = query.horizon === undefined || query.horizon === "" ? String(DEFAULT_HORIZON_HOURS) : String(query.horizon);
  const horizonHours = /^\d+$/.test(horizonRaw) ? Number(horizonRaw) : Number.NaN;
  if (!Number.isInteger(horizonHours) || horizonHours < 1 || horizonHours > MAX_HORIZON_HOURS) {
    throw apiError("usage", `horizon takes whole hours between 1 and ${MAX_HORIZON_HOURS}.`, { field: "horizon" });
  }
  const nowSec = Math.floor(nowMs / 1000);
  const fromSec = nowSec - WEEK_SECONDS;
  const filter = source.key ? ` AND ${source.key} = ?` : "";
  const sql = `SELECT (ts / 3600) * 3600 AS bucket, AVG(${source.column}) AS value
    FROM ${source.table}
    WHERE ts >= ? AND ts <= ?${filter}
    GROUP BY bucket
    ORDER BY bucket`;
  const params: Array<string | number> = [fromSec, nowSec, ...(item !== undefined ? [item] : [])];
  const rows = db.query(sql).all(...params) as Array<{ bucket: number; value: number }>;

  let capacity: number | undefined;
  let maxBound: number | undefined;
  const metricName = String(query.metric);
  if (metricName === "cpu") {
    maxBound = 100;
  } else if (metricName === "mem_used") {
    const latest = db.query("SELECT mem_total FROM samples ORDER BY ts DESC LIMIT 1").get() as { mem_total: number } | null;
    if (latest?.mem_total) maxBound = latest.mem_total;
  } else if (metricName === "swap_used") {
    const latest = db.query("SELECT swap_total FROM samples ORDER BY ts DESC LIMIT 1").get() as { swap_total: number } | null;
    if (latest?.swap_total) maxBound = latest.swap_total;
  } else if (metricName.startsWith("disk_used:") && item) {
    const latest = db.query("SELECT size_bytes FROM disk_samples WHERE mount = ? ORDER BY ts DESC LIMIT 1").get(item) as { size_bytes: number } | null;
    if (latest?.size_bytes) {
      capacity = latest.size_bytes;
      maxBound = latest.size_bytes;
    }
  } else if (metricName.startsWith("container_mem:") && item) {
    const latest = db.query("SELECT mem_limit FROM container_samples WHERE name = ? ORDER BY ts DESC LIMIT 1").get(item) as { mem_limit: number } | null;
    if (latest?.mem_limit) maxBound = latest.mem_limit;
  }

  const result = computeForecast(
    rows.map((r) => ({ ts: r.bucket, value: r.value })),
    { nowSec, horizonHours, min: 0, max: maxBound, capacity },
  );
  return { metric: metricName, ...result };
}

/** Distinct mounts, network interfaces and Docker containers observed in the 7-day history (spec 0059). */
export function statsItems(db: Database, dockerEnabled: boolean, nowMs = Date.now()) {
  const cutoff = Math.floor(nowMs / 1000) - WEEK_SECONDS;
  const mounts = (
    db
      .query(
        `SELECT d.mount, d.device, d.fs_type, d.size_bytes, d.used_bytes, d.avail_bytes, d.ts
         FROM disk_samples d
         JOIN (SELECT mount, MAX(ts) AS max_ts FROM disk_samples WHERE ts >= ? GROUP BY mount) latest
           ON d.mount = latest.mount AND d.ts = latest.max_ts
         ORDER BY d.mount`,
      )
      .all(cutoff) as Array<{ mount: string; device: string; fs_type: string; size_bytes: number; used_bytes: number; avail_bytes: number; ts: number }>
  ).map((r) => ({
    mount: r.mount,
    device: r.device,
    fs_type: r.fs_type,
    size: r.size_bytes,
    used: r.used_bytes,
    available: r.avail_bytes,
    percent: r.size_bytes ? Math.round((r.used_bytes / r.size_bytes) * 1000) / 10 : 0,
    last_seen: new Date(r.ts * 1000).toISOString(),
  }));

  const interfaces = (
    db
      .query(
        `SELECT n.iface, n.rx_bps, n.tx_bps, n.ts
         FROM net_samples n
         JOIN (SELECT iface, MAX(ts) AS max_ts FROM net_samples WHERE ts >= ? GROUP BY iface) latest
           ON n.iface = latest.iface AND n.ts = latest.max_ts
         ORDER BY n.iface`,
      )
      .all(cutoff) as Array<{ iface: string; rx_bps: number; tx_bps: number; ts: number }>
  ).map((r) => ({
    iface: r.iface,
    rx_bps: r.rx_bps,
    tx_bps: r.tx_bps,
    last_seen: new Date(r.ts * 1000).toISOString(),
  }));

  const containers = (
    db
      .query(
        `SELECT c.name, c.image, c.state, c.cpu_pct, c.mem_used, c.mem_limit, c.ts
         FROM container_samples c
         JOIN (SELECT name, MAX(ts) AS max_ts FROM container_samples WHERE ts >= ? GROUP BY name) latest
           ON c.name = latest.name AND c.ts = latest.max_ts
         GROUP BY c.name
         ORDER BY c.name`,
      )
      .all(cutoff) as Array<{ name: string; image: string; state: string; cpu_pct: number; mem_used: number; mem_limit: number; ts: number }>
  ).map((r) => ({
    name: r.name,
    image: r.image,
    state: r.state,
    cpu_pct: Math.round(r.cpu_pct * 10) / 10,
    mem_used: r.mem_used,
    mem_limit: r.mem_limit,
    last_seen: new Date(r.ts * 1000).toISOString(),
  }));

  return { docker_enabled: dockerEnabled, mounts, interfaces, containers };
}

const any = z.record(z.string(), z.unknown());

export const statsRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/v1/stats/live",
    summary: "Last live reading: CPU, cores, memory, swap, load, network, disks, temperatures and processes.",
    tag: "stats",
    data: any,
    errors: [503],
    handler: ({ runtime }) => statsLive(runtime),
  },
  {
    method: "GET",
    path: "/api/v1/stats/history",
    summary: "History of one metric (7 days kept), grouped by step into avg, min and max.",
    tag: "stats",
    query: z.object({
      metric: z.string().describe(`Metric: ${METRICS.join(", ")}.`),
      period: z.string().optional().describe("Shorthand window: 24h, 48h, 72h or 7d."),
      from: z.string().optional().describe("Start, ISO 8601 or ms; one hour before to by default."),
      to: z.string().optional().describe("End (exclusive), ISO 8601 or ms; now by default."),
      step: z.string().optional().describe("Seconds per point, at least 60; 60 by default."),
    }),
    data: z.object({ metric: z.string(), step: z.number(), from: z.string(), to: z.string(), points: z.array(z.object({ at: z.string(), avg: z.number(), min: z.number(), max: z.number() })) }),
    errors: [400],
    handler: ({ runtime, query }) => statsHistory(runtime.db(), query, runtime.now()),
  },
  {
    method: "GET",
    path: "/api/v1/stats/forecast",
    summary: "48-hour forecast of one metric with uncertainty band and disk full ETA when applicable.",
    tag: "stats",
    query: z.object({
      metric: z.string().describe(`Metric: ${METRICS.join(", ")}.`),
      horizon: z.string().optional().describe("Forecast horizon in whole hours (1 to 72; 48 by default)."),
    }),
    data: z.object({
      metric: z.string(),
      status: z.enum(["ok", "insufficient_data"]),
      method: z.enum(["theil_sen_seasonal", "theil_sen_linear", "none"]),
      horizon_hours: z.number(),
      available_hours: z.number(),
      min_hours: z.number(),
      slope_per_day: z.number(),
      capacity: z.number().optional(),
      full_at: z.string().nullable().optional(),
      days_to_full: z.number().nullable().optional(),
      growth_per_day: z.number().nullable().optional(),
      points: z.array(z.object({ at: z.string(), value: z.number(), low: z.number(), high: z.number() })),
    }),
    errors: [400],
    handler: ({ runtime, query }) => statsForecast(runtime.db(), query, runtime.now()),
  },
  {
    method: "GET",
    path: "/api/v1/stats/items",
    summary: "Distinct mounts, network interfaces and Docker containers observed in the 7-day history.",
    tag: "stats",
    data: any,
    handler: ({ runtime }) => statsItems(runtime.db(), runtime.dockerEnabled(), runtime.now()),
  },
  {
    method: "GET",
    path: "/api/v1/disks",
    summary: "Mount points with size, use and read and write rates of the last cycle.",
    tag: "stats",
    data: any,
    handler: ({ runtime }) => disksData(runtime.db()),
  },
  {
    method: "GET",
    path: "/api/v1/directories",
    summary: "Last measured size of each directory of service.directories.",
    tag: "stats",
    data: z.array(z.object({ path: z.string(), size_bytes: z.number(), measured_at: z.string() })),
    handler: ({ runtime }) => directoriesData(runtime.db()),
  },
];
