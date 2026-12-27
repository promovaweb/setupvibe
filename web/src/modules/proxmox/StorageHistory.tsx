/**
 * The use of each storage in the last month and when it fills (spec 0107,
 * T031). The forecast is a straight line and says that it is an estimate; one
 * that does not grow, or has little history, has its state and no number. The
 * forecast is one read and each chart is another, which fails alone.
 */
import { useState } from "react";
import { CalendarClock, CircleHelp, CircleX, Minus, TrendingDown, TriangleAlert } from "lucide-react";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes, percent } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxStorageForecast } from "../../lib/types.ts";
import { Meta } from "./Meta.tsx";
import { MetricPlot } from "./MetricChart.tsx";
import { forecastText, metricFailure, metricWarning, type ForecastTone, type ReadMetrics } from "./metrics.ts";

/** The history the forecast is made from, so the chart shows what it saw. */
const TIMEFRAME = "month";
const TONES: Record<ForecastTone, string> = { calm: "text-ink", warn: "text-warn", error: "text-error", off: "text-ink-2" };

function Forecast({ row }: { row: ProxmoxStorageForecast }) {
  const { t } = useI18n();
  const { tone, text, estimate } = forecastText(row, t);
  const Icon = tone === "error" ? CircleX : tone === "warn" ? TriangleAlert : tone === "calm" ? CalendarClock : row.state === "shrinking" ? TrendingDown : row.state === "stable" ? Minus : CircleHelp;
  return (
    <div data-forecast={row.state} className="flex flex-col gap-0.5 text-sm">
      <p data-tone={tone} className={cn("flex items-center gap-1.5 font-medium", TONES[tone])}>
        <Icon size={16} aria-hidden="true" className="shrink-0" />
        <span>{text}</span>
      </p>
      {estimate ? <p className="text-ink-2">{t("pve.mt.fc.estimate")}</p> : null}
    </div>
  );
}

export function StorageHistory({ connection, turn = 0, load = api.proxmoxMetrics }: { connection: string; turn?: number; load?: ReadMetrics }) {
  const { t, language } = useI18n();
  const [failure, setFailure] = useState<unknown>();
  const resource = useResource(async () => {
    try {
      return await load(connection, "forecast", { timeframe: TIMEFRAME });
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);
  const forecast = resource.data?.forecast;
  if (forecast && !forecast.storages.length && !forecast.warnings.length) return null;
  const id = `sv-pve-storage-history-${connection}`;
  return (
    <div className="flex flex-col gap-4 border-t border-rule p-4">
      <div className="flex flex-col gap-1">
        <h3 id={id} className="text-sm font-medium">
          {t("pve.mt.title")}
        </h3>
        {forecast?.storages.length ? <p className="measure text-sm text-ink-2">{t("pve.mt.fc.note")}</p> : null}
      </div>
      {resource.failed ? (
        <ErrorNote {...metricFailure(failure, { need: "Datastore.Audit", path: "/storage" }, t)} retryLabel={t("app.retry")} onRetry={resource.reload} />
      ) : !forecast ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-8">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      ) : forecast.storages.length ? (
        <ul aria-labelledby={id} className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-x-10 gap-y-8">
          {forecast.storages.map((row) => (
            <li key={`${row.node}/${row.storage}`} data-storage-history={row.storage} className="flex min-w-0 flex-col gap-4 border-t border-rule pt-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0">
                  <h4 className="font-medium break-words">{row.storage}</h4>
                  <Meta className="text-sm text-ink-2" items={[row.shared ? t("pve.s.shared") : row.node, <span key="part" className="num">{percent(row.usedPercent)}</span>, <span key="size" className="num">{t("pve.of", { used: bytes(row.usedBytes, language), total: bytes(row.totalBytes, language) })}</span>]} />
                </div>
                <Forecast row={row} />
              </div>
              <MetricPlot compact name={row.storage} lines={[{ metric: "usage", label: t("pve.mt.l.use") }]} timeframe={TIMEFRAME} turn={turn} need={{ need: "Datastore.Audit", path: `/storage/${row.storage}`, node: row.node }} read={(params) => load(connection, "storage", { storage: row.storage, node: row.node, ...params })} />
            </li>
          ))}
        </ul>
      ) : null}
      {forecast?.warnings.length ? (
        <div className="flex flex-col gap-1 text-sm text-ink-2">
          {forecast.warnings.map((text) => (
            <p key={text}>{metricWarning(text, t)}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
