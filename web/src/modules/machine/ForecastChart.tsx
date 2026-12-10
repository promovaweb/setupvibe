/**
 * Machine history and 48-hour forecast chart (spec 0059, Hallmark data-viz).
 *
 * Inline SVG written directly for the data:
 * - Historical series from `GET /api/v1/stats/history?metric=...&period=...`
 *   with live tail updated from the WebSocket `stats` topic without reloading.
 * - Vertical "Now" divider separating the past from the next 48 hours.
 * - 48h forecast from `GET /api/v1/stats/forecast?metric=...&horizon=48`,
 *   drawn as a dashed stroke over an uncertainty band (`[low, high]`).
 * - When history is below 6 hours (`status === "insufficient_data"`), no
 *   projection is invented and an honest notice is shown instead.
 * - For disks, displays the estimated date when the volume fills if a
 *   positive trend is present.
 */
import { useEffect, useId, useMemo, type CSSProperties, type ReactNode } from "react";
import { AlertTriangle, ChartLine, Hourglass } from "lucide-react";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { ErrorNote, Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { SeriesPoints, type ChartDataPoint } from "../../components/viz/SeriesPoints.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes, clock, dayMonth, percent, rate } from "../../lib/format.ts";
import { useI18n, type Language } from "../../lib/i18n.tsx";
import type { ForecastPoint, ForecastSeries, HistoryPoint, MachinePeriod } from "../../lib/types.ts";

export const MACHINE_PERIODS: readonly MachinePeriod[] = ["24h", "48h", "72h", "7d"];

export type ValueFormat = "percent" | "load" | "rate" | "bytes";

export interface ForecastChartProps {
  headingId: string;
  title: string;
  /** Human-readable label of the plotted item/series shown in tooltips (e.g. "CPU %", "/ (Disco)", "eth0 · RX"). */
  seriesLabel?: string;
  /** Metric name accepted by `/api/v1/stats/history` and `/api/v1/stats/forecast`. */
  metric: string | undefined;
  period: MachinePeriod;
  onPeriodChange: (period: MachinePeriod) => void;
  format: ValueFormat;
  /** When set, divides raw byte values by `scaleTotal` to plot 0–100 %. */
  scaleTotal?: number;
  /** Live value from WebSocket `stats` (already in the plotted unit). */
  liveValue?: number;
  /** Show disk full ETA banner when `forecast.full_at` is present. */
  showDiskEta?: boolean;
  /** Optional extra controls rendered beside the period selector (e.g. metric/item picker). */
  controls?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

const BOX_W = 100;
const BOX_H = 100;
const REFRESH_MS = 60_000;

function formatValue(value: number, kind: ValueFormat, language: Language): string {
  if (!Number.isFinite(value)) return "—";
  switch (kind) {
    case "percent":
      return percent(value);
    case "load":
      return value.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case "rate":
      return rate(value, language);
    case "bytes":
      return bytes(value, language);
  }
}

function scale(value: number, total?: number): number {
  if (!total || total <= 0) return value;
  return (value / total) * 100;
}

interface ChartGeometry {
  historyPath: string;
  historyArea: string;
  forecastPath?: string;
  forecastBand?: string;
  nowX?: number;
  liveX: number;
  liveY: number;
  ticksY: string[];
  ticksX: string[];
  minText: string;
  maxText: string;
  nowText: string;
  projectedText?: string;
  dataPoints: ChartDataPoint[];
}

function formatTooltipTime(ms: number, period: MachinePeriod, language: Language): string {
  const date = new Date(ms);
  if (period === "24h") {
    return date.toLocaleString(language, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleString(language, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function buildForecastGeometry(
  history: readonly HistoryPoint[],
  forecast: readonly ForecastPoint[],
  period: MachinePeriod,
  format: ValueFormat,
  language: Language,
  scaleTotal?: number,
  liveValue?: number,
  seriesLabel = "",
): ChartGeometry | undefined {
  const histPts = history
    .map((p) => ({
      t: Date.parse(p.at),
      v: scale(p.avg, scaleTotal),
      min: p.min !== undefined ? scale(p.min, scaleTotal) : undefined,
      max: p.max !== undefined ? scale(p.max, scaleTotal) : undefined,
    }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));
  if (liveValue !== undefined && Number.isFinite(liveValue)) {
    const nowTs = Date.now();
    const lastTs = histPts.at(-1)?.t ?? 0;
    if (histPts.length && nowTs - lastTs < 90_000) {
      const prev = histPts[histPts.length - 1]!;
      histPts[histPts.length - 1] = { t: Math.max(lastTs, nowTs), v: liveValue, min: prev.min, max: prev.max };
    } else if (histPts.length) {
      histPts.push({ t: Math.max(lastTs + 60_000, nowTs), v: liveValue, min: undefined, max: undefined });
    }
  }
  if (histPts.length < 2) return undefined;

  const fcPts = forecast
    .map((p) => ({
      t: Date.parse(p.at),
      v: scale(p.value, scaleTotal),
      low: scale(p.low, scaleTotal),
      high: scale(p.high, scaleTotal),
    }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v));

  const allValues = [
    ...histPts.map((p) => p.v),
    ...fcPts.flatMap((p) => [p.v, p.low, p.high]),
  ];
  const rawMax = Math.max(...allValues, 0);
  const top =
    format === "percent"
      ? 100
      : format === "load"
        ? Math.max(1, Math.ceil(rawMax * 1.15 * 4) / 4)
        : Math.max(1024, rawMax * 1.15);

  const startT = histPts[0]!.t;
  const nowT = histPts[histPts.length - 1]!.t;
  const endT = fcPts.length ? Math.max(nowT, fcPts[fcPts.length - 1]!.t) : nowT;
  const spanT = Math.max(1, endT - startT);

  const x = (t: number) => ((t - startT) / spanT) * BOX_W;
  const y = (v: number) => (1 - Math.max(0, Math.min(v, top)) / top) * BOX_H;

  const historyPath = histPts.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`).join(" ");
  const firstX = x(histPts[0]!.t).toFixed(2);
  const lastX = x(nowT).toFixed(2);
  const historyArea = `${historyPath} L${lastX} ${BOX_H} L${firstX} ${BOX_H} Z`;

  let forecastPath: string | undefined;
  let forecastBand: string | undefined;
  let nowX: number | undefined;
  if (fcPts.length) {
    nowX = x(nowT);
    const anchor = histPts[histPts.length - 1]!;
    const joined = [{ t: anchor.t, v: anchor.v, low: anchor.v, high: anchor.v }, ...fcPts];
    forecastPath = joined.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(2)} ${y(p.v).toFixed(2)}`).join(" ");
    const upper = joined.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(2)} ${y(p.high).toFixed(2)}`).join(" ");
    const lower = [...joined]
      .reverse()
      .map((p) => `L${x(p.t).toFixed(2)} ${y(p.low).toFixed(2)}`)
      .join(" ");
    forecastBand = `${upper} ${lower} Z`;
  }

  const labelTime = (t: number) => (period === "24h" ? clock(t, language) : dayMonth(t, language));
  const ticksY = [1, 0.75, 0.5, 0.25, 0].map((part) => formatValue(top * part, format, language));
  const ticksX = fcPts.length
    ? [labelTime(startT), labelTime(nowT), "+48 h"]
    : [0, 0.5, 1].map((part) => labelTime(startT + (nowT - startT) * part)).map((text, idx, arr) => (idx && arr[idx - 1] === text ? "" : text));

  const histValues = histPts.map((p) => p.v);
  const dataPoints: ChartDataPoint[] = [
    ...histPts.map((p) => {
      const rangeText =
        p.min !== undefined && p.max !== undefined && Math.abs(p.max - p.min) > 0.01
          ? `${formatValue(p.min, format, language)} – ${formatValue(p.max, format, language)}`
          : undefined;
      return {
        x: x(p.t),
        y: y(p.v),
        valueText: formatValue(p.v, format, language),
        rangeText,
        timeText: formatTooltipTime(p.t, period, language),
        seriesLabel,
        kind: "history" as const,
      };
    }),
    ...fcPts.map((p) => ({
      x: x(p.t),
      y: y(p.v),
      valueText: formatValue(p.v, format, language),
      rangeText: `${formatValue(p.low, format, language)} – ${formatValue(p.high, format, language)}`,
      timeText: formatTooltipTime(p.t, period, language),
      seriesLabel,
      kind: "forecast" as const,
    })),
  ];

  return {
    historyPath,
    historyArea,
    forecastPath,
    forecastBand,
    nowX,
    liveX: x(nowT),
    liveY: y(histPts[histPts.length - 1]!.v),
    ticksY,
    ticksX,
    minText: formatValue(Math.min(...histValues), format, language),
    maxText: formatValue(Math.max(...histValues), format, language),
    nowText: formatValue(histPts[histPts.length - 1]!.v, format, language),
    projectedText: fcPts.length ? formatValue(fcPts[fcPts.length - 1]!.v, format, language) : undefined,
    dataPoints,
  };
}

export function ForecastChart({
  headingId,
  title,
  seriesLabel,
  metric,
  period,
  onPeriodChange,
  format,
  scaleTotal,
  liveValue,
  showDiskEta,
  controls,
  style,
  className,
}: ForecastChartProps) {
  const { t, language } = useI18n();
  const clipId = `sv-fc-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const resource = useResource<{ history: HistoryPoint[]; forecast?: ForecastSeries } | undefined>(async () => {
    if (!metric) return undefined;
    const [hist, fc] = await Promise.all([
      api.historyPeriod(metric, period),
      api.forecast(metric, 48).catch(() => undefined),
    ]);
    return { history: hist.points, forecast: fc };
  }, [metric, period]);

  const { reload } = resource;
  useEffect(() => {
    if (!metric) return;
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [metric, reload]);

  const history = resource.data?.history ?? [];
  const forecast = resource.data?.forecast;
  const forecastPoints = forecast?.status === "ok" ? forecast.points : [];

  const itemLabel = seriesLabel ?? title;
  const geometry = useMemo(
    () => buildForecastGeometry(history, forecastPoints, period, format, language, scaleTotal, liveValue, itemLabel),
    [history, forecastPoints, period, format, language, scaleTotal, liveValue, itemLabel],
  );

  const loading = resource.loading && !resource.data;
  const fullDate =
    showDiskEta && forecast?.status === "ok" && forecast.full_at
      ? new Date(forecast.full_at).toLocaleDateString(language, { day: "2-digit", month: "short", year: "numeric" })
      : undefined;

  return (
    <Panel aria-labelledby={headingId} aria-busy={loading} style={style} className={className}>
      <PanelHeader id={headingId} title={title} icon={ChartLine}>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          <Segmented
            label={t("mc.period.label")}
            value={period}
            onChange={(value) => onPeriodChange(value as MachinePeriod)}
            options={MACHINE_PERIODS.map((p) => ({ value: p, label: t(`mc.period.${p}`) }))}
          />
        </div>
      </PanelHeader>
      <div className="p-4">
        {loading ? (
          <Skeleton className="h-64 w-full lg:h-72" />
        ) : resource.failed ? (
          <ErrorNote message={t("mc.chart.error")} retryLabel={t("app.retry")} onRetry={reload} className="py-6" />
        ) : !geometry ? (
          <EmptyState framed={false} icon={Hourglass} title={t("mc.chart.emptyTitle")} reason={t("mc.chart.empty")} className="py-8" />
        ) : (
          <>
            <dl className="num mb-4 flex flex-wrap gap-x-8 gap-y-2">
              <div className="flex flex-col">
                <dt className="text-xs text-ink-2">{liveValue !== undefined ? t("mc.chart.live") : t("mc.chart.now")}</dt>
                <dd className="font-display text-xl leading-tight font-bold">{geometry.nowText}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-ink-2">{t("mc.chart.min")}</dt>
                <dd className="font-display text-xl leading-tight font-bold">{geometry.minText}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-xs text-ink-2">{t("mc.chart.max")}</dt>
                <dd className="font-display text-xl leading-tight font-bold">{geometry.maxText}</dd>
              </div>
              {geometry.projectedText ? (
                <div className="flex flex-col">
                  <dt className="text-xs text-ink-2">{t("mc.chart.projected")}</dt>
                  <dd className="font-display text-xl leading-tight font-bold">{geometry.projectedText}</dd>
                </div>
              ) : null}
            </dl>

            <div
              role="img"
              aria-label={t("mc.chart.aria", {
                title,
                period: t(`mc.period.${period}`),
                now: geometry.nowText,
                min: geometry.minText,
                max: geometry.maxText,
                forecast: geometry.projectedText ? t("mc.chart.ariaForecast", { value: geometry.projectedText }) : "",
              })}
              data-chart-forecast=""
              className="num grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-3 pt-2 text-xs text-ink-2"
            >
              <div className="flex h-48 flex-col justify-between lg:h-60">
                {geometry.ticksY.map((label, idx) => (
                  <span key={idx} data-axis-value="" className="flex h-0 items-center justify-end leading-none">
                    {label}
                  </span>
                ))}
              </div>
              <SeriesPoints
                points={geometry.dataPoints}
                ariaLabel={t("mc.chart.pointsAria", { title: itemLabel })}
                historyLabel={t("mc.chart.history")}
                forecastLabel={t("mc.chart.forecast")}
                className="h-48 w-full lg:h-60"
              >
                <svg key={`${metric}-${period}`} viewBox={`0 0 ${BOX_W} ${BOX_H}`} preserveAspectRatio="none" aria-hidden="true" className="spark-in h-full w-full overflow-visible">
                  {[0, 25, 50, 75, 100].map((line) => (
                    <line key={line} data-grid-line="" x1="0" x2={BOX_W} y1={line} y2={line} className="stroke-chart-grid" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  ))}
                  <clipPath id={clipId}>
                    <rect data-draw="" x="-2" y="-6" width={BOX_W + 4} height={BOX_H + 12} className="draw-in" />
                  </clipPath>
                  <g clipPath={`url(#${clipId})`}>
                    <path data-area={metric} d={geometry.historyArea} className="fill-chart-1" opacity="0.1" />
                    <path data-series={metric} d={geometry.historyPath} fill="none" className="stroke-chart-1" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    {geometry.forecastBand ? <path data-forecast-band={metric} d={geometry.forecastBand} className="fill-chart-2 mc-forecast-band" /> : null}
                    {geometry.forecastPath ? (
                      <path data-forecast-series={metric} d={geometry.forecastPath} fill="none" className="stroke-chart-2 mc-forecast-line" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    ) : null}
                  </g>
                  {geometry.nowX !== undefined ? (
                    <line data-now-divider="" x1={geometry.nowX} x2={geometry.nowX} y1="0" y2={BOX_H} className="stroke-rule-strong mc-now-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  ) : null}
                </svg>
              </SeriesPoints>
              <div className="col-start-2 flex justify-between leading-none">
                {geometry.ticksX.map((label, idx) => (
                  <span key={idx}>{label}</span>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-rule pt-3 text-xs text-ink-2">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-flex items-center">
                    <span className="inline-block h-0.5 w-3 rounded-full bg-chart-1" />
                    <span className="-ml-1 inline-block size-2 rounded-full border border-raised bg-chart-1" />
                  </span>
                  {t("mc.chart.history")}
                </span>
                {forecast?.status === "ok" ? (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="inline-flex items-center">
                        <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-chart-2" />
                        <span className="-ml-1 inline-block size-2 rounded-full border-[1.5px] border-chart-2 bg-raised" />
                      </span>
                      {t("mc.chart.forecast")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span aria-hidden="true" className="inline-block h-2.5 w-4 rounded-sm bg-chart-2 opacity-25" />
                      {t("mc.chart.band")}
                    </span>
                  </>
                ) : null}
              </div>
              {forecast?.status === "insufficient_data" ? (
                <p data-forecast-notice="" className="text-xs text-ink-2">
                  {t("mc.chart.insufficient", { min: forecast.min_hours, have: forecast.available_hours })}
                </p>
              ) : null}
            </div>

            {showDiskEta && forecast?.status === "ok" ? (
              fullDate && forecast.days_to_full && forecast.growth_per_day ? (
                <div data-disk-eta="" className="mt-3 flex items-center gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-ink">
                  <AlertTriangle aria-hidden="true" className="size-4 shrink-0 text-warn" />
                  <span className="num">
                    {t("mc.disk.fullAt", {
                      date: fullDate,
                      days: forecast.days_to_full.toLocaleString(language, { maximumFractionDigits: 1 }),
                      rate: bytes(forecast.growth_per_day, language),
                    })}
                  </span>
                </div>
              ) : (
                <p data-disk-stable="" className="mt-2 text-xs text-ink-2">
                  {t("mc.disk.stable")}
                </p>
              )
            ) : null}
          </>
        )}
      </div>
    </Panel>
  );
}
