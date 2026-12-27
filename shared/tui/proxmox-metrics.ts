/**
 * History of use of Proxmox in the TUI (spec 0107, FR-008): the keys, the parts,
 * the columns of a chart and what a number, a trend, a forecast and a warning say.
 * The panel is in `proxmox-metrics-panel.ts`. Everything here only reads.
 */
import type { Forecast, MetricConsolidation, MetricHistory, MetricName, MetricSeries, MetricTimeframe, MetricTrend, MetricUnit, StorageForecasts, TopConsumers, TopMetric } from "../proxmox/metrics.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr } from "./i18n.ts";
import type { StateLook } from "./proxmox-data.ts";
import { clean } from "./virtual-details.ts";

/**
 * `panel` opens the history from any place of the tab: no letter was left, and `%`
 * needs no dead key in a Brazilian keyboard, as `~` does. The others only act in it.
 */
export const METRIC_KEYS = { panel: "%", period: "p", value: "v", metric: "m", scope: "n", other: "o" } as const;

export const METRIC_PARTS = ["use", "top", "forecast"] as const;
export type MetricPart = (typeof METRIC_PARTS)[number];

/** What the charts are of. A storage that each node has on its own comes with the node. */
export type HistoryTarget = { kind: "node"; name: string } | { kind: "guest"; vmid: number; name: string } | { kind: "storage"; name: string; node?: string };

/** One read of the panel. The forecast is always of a month: a shorter period has not enough history. */
export type MetricRequest =
  | { part: "use"; target: HistoryTarget; timeframe: MetricTimeframe; cf: MetricConsolidation; points: number }
  | { part: "top"; metric: TopMetric; by: MetricConsolidation; timeframe: MetricTimeframe; node?: string }
  | { part: "forecast"; timeframe: "month" };
export interface MetricReads { use: MetricHistory; top: TopConsumers; forecast: StorageForecasts }

/* ------------------------------------------------------------------ Chart */

/** Sign of a stretch without data, on the base of the chart: a column of zero is the lowest block. */
export const GAP = "·";
const BLOCKS = "▁▂▃▄▅▆▇█";

/**
 * One value for each column of the chart, by time: right after the update to Proxmox 9
 * the older points are farther apart. The points whose middle is in a column make it,
 * and one without any has the value of the point that covers it.
 */
export function cellsOf({ epochs, stepSeconds }: Pick<MetricHistory, "epochs" | "stepSeconds">, values: ReadonlyArray<number | null>, width: number, cf: MetricConsolidation): Array<number | null> {
  if (!epochs.length) return [];
  const start = epochs[0]!;
  const ends = epochs.map((epoch, i) => epochs[i + 1] ?? epoch + (stepSeconds ?? 60));
  const size = (ends.at(-1)! - start) / width;
  return Array.from({ length: width }, (_, cell) => {
    const [from, to] = [start + cell * size, start + (cell + 1) * size];
    const inside = epochs.flatMap((epoch, i) => { const middle = (epoch + ends[i]!) / 2; return middle >= from && middle < to ? [i] : []; });
    if (!inside.length) return values[ends.findIndex((end) => (from + to) / 2 < end)] ?? null;
    const found = inside.map((i) => values[i]).filter((value): value is number => value !== null && value !== undefined);
    return !found.length ? null : cf === "max" ? Math.max(...found) : found.reduce((sum, value) => sum + value, 0) / found.length;
  });
}

/** Lines of the chart, the highest first, with `ceiling` at the top of `height` lines. */
export function columnsOf(cells: ReadonlyArray<number | null>, ceiling: number, height: number): string[] {
  const levels = cells.map((value) => (value === null ? null : Math.max(1, Math.min(height * 8, Math.round((value / ceiling) * height * 8)))));
  return Array.from({ length: height }, (_, row) => {
    const under = (height - 1 - row) * 8;
    return levels.map((level) => (level === null ? (under ? " " : GAP) : level <= under ? " " : BLOCKS[Math.min(8, level - under) - 1]!)).join("");
  });
}

/** What a full column is worth: a round part of the total or, without one, the highest value. */
export function ceilingOf(unit: MetricUnit, total: number | null, highest: number): { value: number; label: string } {
  const whole = unit === "ratio" ? 1 : total;
  const part = whole ? [0.05, 0.1, 0.25, 0.5, 1].find((n) => highest <= n * whole) : undefined;
  return part && whole ? { value: part * whole, label: `${part * 100}%` } : { value: highest || 1, label: numberText(highest, unit) };
}

/** Stretches without data, however long each one is. */
export const gapsOf = (values: ReadonlyArray<number | null>): number => values.filter((value, i) => value === null && (i === 0 || values[i - 1] !== null)).length;

/** The two series of a pair share their scale, and stay side by side where there is room. */
const PAIRS: Partial<Record<MetricName, MetricName>> = { "net-in": "net-out", "net-out": "net-in", "disk-read": "disk-write", "disk-write": "disk-read" };
export const pairOf = (metric: MetricName) => PAIRS[metric];
/** Lines of `columns` charts: a pair always starts its own. */
export function chartRows(series: MetricSeries[], columns: number): MetricSeries[][] {
  const rows: MetricSeries[][] = [];
  for (const item of series) {
    const last = rows.at(-1);
    const before = last?.at(-1);
    const joins = pairOf(item.metric) ? before?.metric === pairOf(item.metric) : before && !pairOf(before.metric);
    if (last && last.length < columns && joins) last.push(item); else rows.push([item]);
  }
  return rows;
}

/* ------------------------------------------------------------------- Texts */

/** With one decimal place; what is not full never reads 100%. */
export const percentText = (percent: number): string => `${(percent < 100 ? Math.min(99.9, percent) : percent).toFixed(1)}%`;

export function numberText(value: number, unit: MetricUnit): string {
  switch (unit) {
    case "ratio": return percentText(value * 100);
    case "bytes": return formatBytes(value);
    case "bytes-per-second": return `${formatBytes(value)}/s`;
    case "count": return value.toFixed(2);
  }
}

/** A value of a period: with the hour in the short ones, and with the day in the others. */
export const whenText = (iso: string, timeframe: MetricTimeframe): string =>
  timeframe === "hour" || timeframe === "day" ? tr("px.mt.s.at", { time: iso.slice(11, 16) }) : tr("px.mt.s.on", { date: iso.slice(0, 10) });

/** Start and end of what is on the screen, and how far apart its points are. */
export function rangeText({ epochs, stepSeconds }: Pick<MetricHistory, "epochs" | "stepSeconds">): string {
  if (!epochs.length) return "";
  const at = (epoch: number) => new Date(epoch * 1000).toISOString().slice(0, 16).replace("T", " ");
  const [minutes, hours, days] = [60, 3600, 86_400].map((size) => Math.round((stepSeconds ?? 0) / size)) as [number, number, number];
  const span = stepSeconds === null ? "" : stepSeconds < 3600 ? tr("px.mt.everyMinutes", { n: Math.max(1, minutes) }) : stepSeconds < 86_400 ? tr("px.mt.everyHours", { n: hours }) : days === 1 ? tr("px.mt.everyDay") : tr("px.mt.everyDays", { n: days });
  return [`${at(epochs[0]!)} → ${at(epochs.at(-1)! + (stepSeconds ?? 60))} UTC`, span].filter(Boolean).join(" · ");
}

const TREND_SIGNS: Record<MetricTrend["direction"], string> = { rising: "↑", falling: "↓", stable: "→", unknown: "?" };
export const trendText = ({ direction }: MetricTrend): string => `${TREND_SIGNS[direction]} ${tr(`px.mt.t.${direction}`)}`;

/** Under a week it is an error and under 30 days a warning, as in the web; the states without a date have no number. */
export function forecastState({ state, reached, overTenYears, daysLeft }: Forecast): StateLook {
  if (reached) return { symbol: "✗", word: tr("px.mt.fc.full"), tone: "error" };
  if (state === "stable") return { symbol: "→", word: tr("px.mt.fc.stable"), tone: "ok" };
  if (state === "shrinking") return { symbol: "↓", word: tr("px.mt.fc.shrinking"), tone: "ok" };
  if (state === "filling" && overTenYears) return { symbol: "↑", word: tr("px.mt.fc.years"), tone: undefined };
  if (state === "insufficient" || daysLeft === null) return { symbol: "?", word: tr("px.mt.fc.insufficient"), tone: "dim" };
  const days = Math.floor(daysLeft);
  const word = days < 1 ? tr("px.mt.fc.today") : days === 1 ? tr("px.mt.fc.day") : tr("px.mt.fc.days", { n: days });
  return daysLeft < 7 ? { symbol: "✗", word, tone: "error" } : daysLeft < 30 ? { symbol: "!", word, tone: "warn" } : { symbol: "↑", word, tone: undefined };
}

/** What is behind the state: the pace and the date or, without them, why there is no number. */
export function forecastBasis({ state, perDayBytes, reachesAt, reached, historyDays }: Forecast): string {
  if (state !== "filling") return reached ? "" : tr(`px.mt.fc.${state}Body`);
  return [
    perDayBytes === null ? "" : tr("px.mt.fc.perDay", { size: formatBytes(perDayBytes) }),
    reachesAt && !reached ? tr("px.mt.fc.around", { date: reachesAt.slice(0, 10) }) : "",
    tr("px.mt.fc.history", { n: Math.floor(historyDays) }),
  ].filter(Boolean).join(" · ");
}

const metricNames = (list: string) => list.split(", ").map((name) => tr(`px.mt.m.${name as MetricName}`)).join(", ");
/** The sentences of the core come in English: the known ones are said in the language of the TUI, and another one stays as it came. */
export function warningText(text: string): string {
  const [, absent] = text.match(/^Proxmox does not send (.+) here\.$/) ?? [];
  if (absent) return tr("px.mt.w.absent", { names: metricNames(absent) });
  const [, left] = text.match(/^(\d+) guests? left out: no data/) ?? [];
  if (left) return left === "1" ? tr("px.mt.w.leftOutOne") : tr("px.mt.w.leftOut", { n: left });
  const [, first, all] = text.match(/^Only the first (\d+) of (\d+) guests/) ?? [];
  if (first) return tr("px.mt.w.capped", { n: first, total: all! });
  const [, silent] = text.match(/^The guests of (.+) were not read:/) ?? [];
  if (silent) return tr("px.mt.w.silent", { names: clean(silent) });
  const [, unread] = text.match(/^Left out, because it is not active or does not tell its use: (.+)\.$/) ?? [];
  if (unread) return tr("px.mt.w.unread", { names: clean(unread) });
  const [, offline] = text.match(/^Offline, not read: (.+)\.$/) ?? [];
  if (offline) return tr("px.mt.w.offline", { names: clean(offline) });
  const [, node, why] = text.match(/^Node (\S+) did not answer, and the rest of it was left out: (.+)$/s) ?? [];
  if (node) return tr("px.mt.w.node", { name: clean(node), reason: clean(why!) });
  const [, refused, reason] = text.match(/^Not read: ((?:(?:guest|storage) [^,.]+(?:, )?)+)\. (.+)$/s) ?? [];
  if (refused) return tr("px.mt.w.refused", { names: clean(refused.replace(/guest (\d+)/g, "$1").replace(/storage (\S+) of (\S+?)(?=,|$)/g, "$1 ($2)")), reason: clean(reason!) });
  return clean(text);
}
