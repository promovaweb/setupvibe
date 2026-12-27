/**
 * One chart of the history of use (spec 0107, T029 to T031): it measures its
 * own width, asks only for the points that fit and keeps its loading, its
 * empty state and its error to itself, so the others of the page go on. The
 * card gives it a title; inside a list it goes alone.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { Panel, PanelHeader, Segmented } from "../../components/ui/misc.tsx";
import { TimeSeries, type SeriesTexts } from "../../components/viz/TimeSeries.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxConsolidation, ProxmoxMetricHistory, ProxmoxMetricName, ProxmoxMetricSeries, ProxmoxTimeframe } from "../../lib/types.ts";
import { metricFailure, pointsFor, TIMEFRAMES, type MetricNeed } from "./metrics.ts";

/** The period and, for the charts, whether each point is the average or the highest value of its stretch. */
export function HistoryControls({ timeframe, cf, setTimeframe, setCf }: { timeframe: ProxmoxTimeframe; cf: ProxmoxConsolidation; setTimeframe(next: ProxmoxTimeframe): void; setCf(next: ProxmoxConsolidation): void }) {
  const { t } = useI18n();
  return (
    <div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
      <Segmented label={t("pve.mt.period")} value={timeframe} options={TIMEFRAMES.map((value) => ({ value, label: t(`pve.mt.${value}`) }))} onChange={setTimeframe} />
      <Segmented label={t("pve.mt.value")} value={cf} options={(["average", "max"] as const).map((value) => ({ value, label: t(`pve.mt.${value}`) }))} onChange={setCf} />
    </div>
  );
}

const TRENDS = { rising: TrendingUp, falling: TrendingDown, stable: Minus } as const;
function Trend({ direction }: Pick<ProxmoxMetricSeries["trend"], "direction">) {
  const { t } = useI18n();
  if (direction === "unknown") return null;
  const Icon = TRENDS[direction];
  return (
    <span data-trend={direction} className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-2">
      <Icon size={16} aria-hidden="true" className={direction === "stable" ? "text-muted" : "text-chart-1"} />
      <span>{t(`pve.mt.t.${direction}`)}</span>
    </span>
  );
}

/** How many points fit the element; unknown until it is on the page. */
function usePoints() {
  const ref = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<number>();
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    setPoints(pointsFor(element.clientWidth));
    if (typeof ResizeObserver !== "function") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      // Hidden, it has no width: what it showed is still right.
      timer = setTimeout(() => element.clientWidth && setPoints(pointsFor(element.clientWidth)), 300);
    });
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
  return { ref, points };
}

export interface MetricLine {
  metric: ProxmoxMetricName;
  label: string;
}
export interface MetricPlotProps {
  /** Name of the chart. */
  name: string;
  /** One line or two of the same unit. */
  lines: readonly MetricLine[];
  timeframe: ProxmoxTimeframe;
  cf?: ProxmoxConsolidation;
  /** Asks for the metrics of the lines, with this many points. */
  read(params: Record<string, string | number>): Promise<{ metrics: ProxmoxMetricHistory }>;
  need: MetricNeed;
  /** Changes when what it reads is another thing, or has to be read again. */
  turn?: string | number;
  /** Inside a list, lower and without the trend, which the forecast beside it already tells. */
  compact?: boolean;
  /** Tells whether the period has no data at all; undefined while it is not known. */
  onEmpty?(empty: boolean | undefined): void;
}

export function MetricPlot({ name, lines, timeframe, cf = "average", read, need, turn, compact, onEmpty }: MetricPlotProps) {
  const { t } = useI18n();
  const { ref, points } = usePoints();
  return (
    <div ref={ref} className="min-w-0">
      {points === undefined ? <TimeSeries name={name} texts={seriesTexts(t, cf)} compact={compact} loading /> : <Reading name={name} lines={lines} timeframe={timeframe} cf={cf} read={read} need={need} turn={turn} compact={compact} onEmpty={onEmpty} points={points} />}
    </div>
  );
}

const seriesTexts = (t: ReturnType<typeof useI18n>["t"], cf: ProxmoxConsolidation): SeriesTexts => ({
  last: t("pve.mt.s.last"),
  min: t("pve.mt.s.min"),
  average: t(cf === "max" ? "pve.mt.s.averageOfPeaks" : "pve.mt.s.average"),
  max: t("pve.mt.s.max"),
  noData: t("pve.mt.s.noData"),
  time: t("pve.mt.s.time"),
  total: (value) => t("pve.mt.s.total", { value }),
  gaps: (n) => (n === 1 ? t("pve.mt.s.gap") : t("pve.mt.s.gaps", { n })),
  points: (name) => t("pve.mt.s.points", { name }),
  values: (name) => t("pve.mt.s.values", { name }),
  table: t("pve.mt.s.table"),
  tableOf: (name) => t("pve.mt.s.tableOf", { name }),
});

function Reading({ name, lines, timeframe, cf = "average", read, need, turn, compact, onEmpty, points }: MetricPlotProps & { points: number }) {
  const { t } = useI18n();
  const [failure, setFailure] = useState<unknown>();
  const resource = useResource(async () => {
    try {
      return await read({ metric: lines.map(({ metric }) => metric).join(","), timeframe, cf, points });
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [timeframe, cf, points, turn]);
  const metrics = resource.data?.metrics;
  const found = metrics ? lines.flatMap(({ metric, label }) => metrics.series.filter((series) => series.metric === metric).map((series) => ({ ...series, label }))) : [];
  const empty = metrics ? !found.some((series) => series.summary) : undefined;
  const settled = resource.failed ? false : resource.loading ? undefined : empty;
  const tell = useRef(onEmpty);
  tell.current = onEmpty;
  useEffect(() => {
    tell.current?.(settled);
  }, [settled]);

  return (
    <TimeSeries
      name={name}
      texts={seriesTexts(t, metrics?.cf ?? cf)}
      range={metrics?.timeframe ?? timeframe}
      unit={found[0]?.unit}
      epochs={metrics?.epochs}
      total={found[0]?.total}
      totals={found[0]?.totals}
      lines={found.map((series) => ({ id: series.metric, label: series.label, values: series.values, summary: series.summary, aside: compact ? undefined : <Trend direction={series.trend.direction} /> }))}
      compact={compact}
      loading={!metrics && !resource.failed}
      busy={resource.loading}
      empty={empty ? { title: t("pve.mt.empty"), reason: t(found.length ? "pve.mt.emptyBody" : "pve.mt.absent") } : undefined}
      error={resource.failed ? { ...metricFailure(failure, need, t), onRetry: resource.reload } : undefined}
    />
  );
}

/** A chart with its title, in a card of the page. */
export function MetricCard({ icon, className, children, ...plot }: MetricPlotProps & { icon: LucideIcon; className?: string; children?: ReactNode }) {
  const id = useId();
  return (
    <Panel aria-labelledby={id} className={className}>
      <PanelHeader id={id} title={plot.name} icon={icon} />
      <div className="p-4">
        <MetricPlot {...plot} />
      </div>
    </Panel>
  );
}
