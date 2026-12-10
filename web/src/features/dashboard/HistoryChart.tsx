/**
 * History of one metric over 6 hours (one point a minute) or 7 days (one
 * point an hour), from `GET /stats/history` (spec 0033, FR-008). The period
 * and the metric live in the URL (`?period=7d&metric=mem`).
 *
 * The service keeps memory and disk in bytes and the network per interface
 * (`mem_used`, `disk_used:<mount>`, `net_rx:<interface>`). The chart asks
 * for the root mount point and the busiest interface, and turns memory and
 * disk into a share of their totals, read once from the live reading and
 * from `GET /api/v1/disks`.
 *
 * The chart is drawn for the data: one series in the accent colour over
 * five hairlines, in an SVG stretched to the width, with the scale on the
 * left and the time of each tick, in the time zone of the browser, as text. Percent metrics run
 * from 0 to 100; the network scales to its largest reading. A text summary
 * carries the same reading to a screen reader.
 *
 * Spec 0044 redraws it: the line sits over a soft area of the same colour,
 * four hairlines mark the scale and the last, lowest and highest readings
 * stand as figures over the chart.
 *
 * States: skeleton while loading, an empty state that says when the first
 * reading arrives, an error with a retry, and the chart.
 */
import { useEffect, useId, useMemo, useRef } from "react";
import { useLocation, useSearch } from "wouter";
import type { CSSProperties } from "react";
import { ChartLine, Hourglass } from "lucide-react";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { ErrorNote, Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { SeriesPoints, type ChartDataPoint } from "../../components/viz/SeriesPoints.tsx";
import { api } from "../../lib/api.ts";
import { clock, dayMonth, percent, rate } from "../../lib/format.ts";
import { useI18n, type Language } from "../../lib/i18n.tsx";
import { useLive } from "../../lib/live.ts";
import type { DisksData, HistoryMetric, HistoryPeriod, HistoryPoint, HistorySeries, LiveStats } from "../../lib/types.ts";
import { useResource } from "./useResource.ts";

export const PERIODS: Record<HistoryPeriod, { spanMs: number; stepSeconds: number }> = {
  "6h": { spanMs: 6 * 3600_000, stepSeconds: 60 },
  "7d": { spanMs: 7 * 86_400_000, stepSeconds: 3600 },
};
const METRICS: readonly HistoryMetric[] = ["cpu", "mem", "disk", "net"];
const REFRESH_MS = 60_000;

const isPeriod = (value: string | null): value is HistoryPeriod => value === "6h" || value === "7d";
const isMetric = (value: string | null): value is HistoryMetric => METRICS.includes(value as HistoryMetric);

/** Name of the metric in the service and the total that turns its bytes into a share. */
export function historySource(metric: HistoryMetric, live: LiveStats | undefined, disks: DisksData | undefined): { name: string; total?: number } | undefined {
  if (metric === "cpu") return { name: "cpu" };
  if (metric === "mem") return live?.mem.total ? { name: "mem_used", total: live.mem.total } : undefined;
  if (metric === "disk") {
    const root = disks?.disks.find((disk) => disk.mount === "/") ?? disks?.disks[0];
    return root?.size ? { name: `disk_used:${root.mount}`, total: root.size } : undefined;
  }
  const busiest = [...(live?.net ?? [])].filter((item) => item.name !== "lo").sort((a, b) => (b.rx_total ?? b.rx_per_sec) - (a.rx_total ?? a.rx_per_sec))[0];
  return busiest ? { name: `net_rx:${busiest.name}` } : undefined;
}

const share = (point: HistoryPoint, total: number): HistoryPoint => ({ ...point, avg: (point.avg / total) * 100, ...(point.min === undefined ? {} : { min: (point.min / total) * 100 }), ...(point.max === undefined ? {} : { max: (point.max / total) * 100 }) });

/** The plot is a 100 by 100 box stretched to the element; strokes keep their width. */
const BOX = 100;

interface Drawn {
  path: string;
  /** The same line closed down to the base, for the fill under it. */
  area: string;
  /** Scale labels, top to bottom. */
  ticksY: string[];
  /** Time labels, left to right. */
  ticksX: string[];
  min: string;
  max: string;
  last: string;
  /** When the last point is from, in the words of the axis. */
  lastAt: string;
  /** Interactive data points for markers and tooltips (spec 0059). */
  dataPoints: ChartDataPoint[];
}

/** Geometry and labels of the chart for a series. */
export function drawSeries(points: readonly HistoryPoint[], metric: HistoryMetric, period: HistoryPeriod, language: Language, seriesLabel = ""): Drawn {
  const values = points.map((point) => point.avg);
  const format = (value: number) => (metric === "net" ? rate(value, language) : percent(value));
  const top = metric === "net" ? Math.max(1024, ...values) : 100;
  const times = points.map((point) => Date.parse(point.at));
  const start = times[0] ?? 0;
  const span = Math.max(1, (times.at(-1) ?? 0) - start);
  const x = (time: number) => ((time - start) / span) * BOX;
  const y = (value: number) => (1 - Math.min(value, top) / top) * BOX;
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(times[index]!).toFixed(2)} ${y(point.avg).toFixed(2)}`).join(" ");
  const label = (time: number) => (period === "7d" ? dayMonth(time, language) : clock(time, language));
  const tipTime = (time: number) =>
    new Date(time).toLocaleString(language, period === "7d" ? { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" } : { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const firstX = x(times[0] ?? 0).toFixed(2);
  const lastX = x(times.at(-1) ?? 0).toFixed(2);
  const dataPoints: ChartDataPoint[] = points.map((point, index) => {
    const time = times[index]!;
    const rangeText =
      point.min !== undefined && point.max !== undefined && Math.abs(point.max - point.min) > 0.01
        ? `${format(point.min)} – ${format(point.max)}`
        : undefined;
    return {
      x: x(time),
      y: y(point.avg),
      valueText: format(point.avg),
      rangeText,
      timeText: tipTime(time),
      seriesLabel,
      kind: "history" as const,
    };
  });
  return {
    path,
    area: `${path} L${lastX} ${BOX} L${firstX} ${BOX} Z`,
    ticksY: [1, 0.75, 0.5, 0.25, 0].map((part) => format(top * part)),
    // A short series spans less than the step of the labels: a label is said once, not three times.
    ticksX: [0, 0.5, 1].map((part) => label(start + span * part)).map((text, index, all) => (index && all[index - 1] === text ? "" : text)),
    min: format(Math.min(...values)),
    max: format(Math.max(...values)),
    last: format(values.at(-1) ?? 0),
    lastAt: label(times.at(-1) ?? 0),
    dataPoints,
  };
}

export function HistoryChart({ headingId, className, style }: { headingId: string; className?: string; style?: CSSProperties }) {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const params = new URLSearchParams(useSearch());
  const period: HistoryPeriod = isPeriod(params.get("period")) ? (params.get("period") as HistoryPeriod) : "6h";
  const metric: HistoryMetric = isMetric(params.get("metric")) ? (params.get("metric") as HistoryMetric) : "cpu";
  const choose = (key: "period" | "metric", value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    navigate(`/?${next.toString()}`, { replace: true });
  };

  // Totals and names the metrics other than the CPU need; a failure here leaves those metrics empty.
  const context = useResource(async () => {
    const [live, disks] = await Promise.all([api.liveStats().catch(() => undefined), api.disks().catch(() => undefined)]);
    return { live, disks };
  }, []);
  // A service that just started has no reading to answer with (503): the first one pushed by the live topic fills the gap.
  const pushed = useLive<LiveStats>("stats");
  const firstLive = useRef<LiveStats | undefined>(undefined);
  firstLive.current ??= context.data?.live ?? pushed?.data;
  const source = metric === "cpu" || context.data ? historySource(metric, firstLive.current, context.data?.disks) : undefined;
  const pending = metric !== "cpu" && context.loading && !context.data;
  const series = useResource<HistorySeries | undefined>(async () => {
    if (!source) return undefined;
    const to = new Date();
    const answer = await api.history(source.name, new Date(to.getTime() - PERIODS[period].spanMs), to, PERIODS[period].stepSeconds);
    return source.total ? { ...answer, points: answer.points.map((point) => share(point, source.total!)) } : answer;
  }, [source?.name, source?.total, period]);
  const { reload } = series;
  useEffect(() => {
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const points = series.data?.points ?? [];
  const metricLabel = t(`dash.metric.${metric}`);
  const drawn = useMemo(() => (points.length > 1 ? drawSeries(points, metric, period, language, metricLabel) : undefined), [points, metric, period, language, metricLabel]);
  const first = pending || (series.loading && !series.data);
  const clipId = `sv-draw-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <Panel aria-labelledby={headingId} aria-busy={first} style={style} className={className}>
      <PanelHeader id={headingId} title={t("dash.history")} icon={ChartLine}>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label={t("dash.metric")} value={metric} onChange={(value) => choose("metric", value)} options={METRICS.map((value) => ({ value, label: t(`dash.metric.${value}`) }))} />
          <Segmented label={t("dash.period")} value={period} onChange={(value) => choose("period", value)} options={(["6h", "7d"] as const).map((value) => ({ value, label: t(`dash.period.${value}`) }))} />
        </div>
      </PanelHeader>
      <div className="p-4">
        {first ? (
          <Skeleton className="h-64 w-full lg:h-80" />
        ) : series.failed ? (
          <ErrorNote message={t("dash.historyError")} retryLabel={t("app.retry")} onRetry={reload} className="py-6" />
        ) : !drawn ? (
          <EmptyState framed={false} icon={Hourglass} title={t("dash.historyEmptyTitle")} reason={t("dash.historyEmpty")} className="py-8" />
        ) : (
          <>
          <dl className="num mb-4 flex flex-wrap gap-x-8 gap-y-2">
            {([["dash.last", drawn.last], ["dash.min", drawn.min], ["dash.max", drawn.max]] as const).map(([key, value]) => (
              <div key={key} className="flex flex-col">
                <dt className="text-xs text-ink-2">{key === "dash.last" ? t("dash.lastAt", { time: drawn.lastAt }) : t(key)}</dt>
                <dd className="font-display text-xl leading-tight font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <div
            role="img"
            aria-label={t("dash.chartLabel", { metric: t(`dash.metric.${metric}`), period: t(`dash.period.${period}`), min: drawn.min, max: drawn.max, last: drawn.last })}
            data-chart-history=""
            className="num grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-3 pt-2 text-xs text-ink-2"
          >
            {/* Zero-height rows spread over the chart height put each label on its hairline. */}
            <div className="flex h-48 flex-col justify-between lg:h-64">
              {drawn.ticksY.map((label, index) => (
                <span key={index} data-axis-value="" className="flex h-0 items-center justify-end leading-none">
                  {label}
                </span>
              ))}
            </div>
            <SeriesPoints
              points={drawn.dataPoints}
              ariaLabel={t("mc.chart.pointsAria", { title: metricLabel })}
              historyLabel={t("mc.chart.history")}
              forecastLabel={t("mc.chart.forecast")}
              className="h-48 w-full lg:h-64"
            >
              <svg key={`${metric}-${period}`} viewBox={`0 0 ${BOX} ${BOX}`} preserveAspectRatio="none" aria-hidden="true" className="spark-in h-full w-full overflow-visible">
                {[0, 25, 50, 75, 100].map((line) => (
                  <line key={line} data-grid-line="" x1="0" x2={BOX} y1={line} y2={line} className="stroke-chart-grid" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                ))}
                {/* The line draws from the left once: the clip that reveals it scales, the line itself is whole from the start (spec 0045, FR-008). */}
                <clipPath id={clipId}>
                  <rect data-draw="" x="-2" y="-6" width={BOX + 4} height={BOX + 12} className="draw-in" />
                </clipPath>
                <g clipPath={`url(#${clipId})`}>
                  <path data-area={metric} d={drawn.area} className="fill-chart-1" opacity="0.1" />
                  <path data-series={metric} d={drawn.path} fill="none" className="stroke-chart-1" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </g>
              </svg>
            </SeriesPoints>
            <div className="col-start-2 flex justify-between leading-none">
              {drawn.ticksX.map((label, index) => (
                <span key={index}>{label}</span>
              ))}
            </div>
          </div>
          </>
        )}
      </div>
    </Panel>
  );
}
