/**
 * The four live figures of the machine (spec 0033, FR-007): CPU with the
 * load, memory with swap, the root disk and the network. The first reading
 * comes from `GET /stats/live`; every message of the `stats` topic replaces
 * it in place. Each figure is a number in tabular numerals with its label
 * and a thin meter: no icon tile, no trend nobody measured.
 *
 * States: skeleton until the first reading, an error line with a retry when
 * the reading fails, and the time of the last reading while the connection
 * is down.
 */
import { useEffect, type ReactNode } from "react";
import { ErrorNote, Meter, Skeleton } from "../../components/ui/misc.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { bytes, clock, percent, rate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useConnection, useLive } from "../../lib/live.ts";
import type { LiveStats } from "../../lib/types.ts";
import { useResource } from "./useResource.ts";

function Gauge({ label, figure, detail, meter }: { label: string; figure: ReactNode; detail: ReactNode; meter?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 border-rule p-4 not-first:border-l max-lg:nth-[2n+1]:border-l-0 max-lg:nth-[n+3]:border-t">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="num text-3xl leading-tight font-semibold">{figure}</p>
      {meter === undefined ? null : <Meter value={meter} label={label} />}
      <p className="num text-sm text-ink-2">{detail}</p>
    </div>
  );
}

const DISKS_MS = 60_000;

/** A 503 `no_reading` means the collector has not finished its first cycle: keep waiting. */
const loadStats = () =>
  api.liveStats().catch((error: unknown) => {
    if (error instanceof ApiError && error.code === "no_reading") return undefined;
    throw error;
  });

export function LiveGauges({ headingId }: { headingId: string }) {
  const { t, language } = useI18n();
  const first = useResource<LiveStats | undefined>(loadStats, []);
  const pushed = useLive<LiveStats>("stats");
  const connection = useConnection();
  const stats = pushed?.data ?? first.data;
  // The use of the root mount point changes slowly: one reading a minute.
  const usage = useResource(api.disks, []);
  const { reload: reloadUsage } = usage;
  useEffect(() => {
    const timer = setInterval(reloadUsage, DISKS_MS);
    return () => clearInterval(timer);
  }, [reloadUsage]);

  // Until the topic speaks, ask again every two seconds while no reading exists.
  useEffect(() => {
    if (stats || first.loading || first.failed) return;
    const timer = setTimeout(first.reload, 2000);
    return () => clearTimeout(timer);
  }, [stats, first.loading, first.failed, first.reload]);

  if (!stats && first.failed) {
    return (
      <div role="region" aria-labelledby={headingId} aria-busy="false" className="p-4">
        <ErrorNote message={t("dash.liveError")} retryLabel={t("app.retry")} onRetry={first.reload} />
      </div>
    );
  }
  if (!stats) {
    return (
      <div role="region" aria-labelledby={headingId} aria-busy="true" className="grid grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 border-rule p-4 not-first:border-l max-lg:nth-[2n+1]:border-l-0 max-lg:nth-[n+3]:border-t">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
        <p className="sr-only">{t("dash.waiting")}</p>
      </div>
    );
  }

  const memory = stats.mem.total ? (stats.mem.used / stats.mem.total) * 100 : 0;
  const root = usage.data?.disks.find((disk) => disk.mount === "/") ?? usage.data?.disks[0];
  const net = stats.net.reduce((sum, item) => ({ rx: sum.rx + item.rx_per_sec, tx: sum.tx + item.tx_per_sec }), { rx: 0, tx: 0 });
  const stale = connection === "reconnecting" || connection === "disconnected";
  return (
    <div role="region" aria-labelledby={headingId} aria-busy="false">
      <div className="grid grid-cols-2 lg:grid-cols-4">
        <Gauge label={t("dash.cpu")} figure={percent(stats.cpu)} meter={stats.cpu} detail={t("dash.load", { value: stats.load[0].toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) })} />
        <Gauge
          label={t("dash.memory")}
          figure={percent(memory)}
          meter={memory}
          detail={`${t("dash.diskUsed", { used: bytes(stats.mem.used, language), total: bytes(stats.mem.total, language) })}, ${t("dash.swap", { value: bytes(stats.swap.used, language) })}`}
        />
        <Gauge label={t("dash.disk")} figure={root ? percent(root.percent) : "—"} meter={root?.percent} detail={root ? t("dash.diskUsed", { used: bytes(root.used, language), total: bytes(root.size, language) }) : t(usage.failed ? "dash.diskError" : "dash.waiting")} />
        <Gauge
          label={t("dash.network")}
          figure={
            <span className="flex flex-col text-lg leading-snug sm:text-xl">
              <span className="whitespace-nowrap">
                <span>{rate(net.rx, language)}</span> <span className="text-sm font-normal text-ink-2">{t("dash.down")}</span>
              </span>
              <span className="whitespace-nowrap">
                <span>{rate(net.tx, language)}</span> <span className="text-sm font-normal text-ink-2">{t("dash.up")}</span>
              </span>
            </span>
          }
          detail={stats.net.map((item) => item.name).join(", ")}
        />
      </div>
      {stale ? <p className="border-t border-rule px-4 py-2 text-sm text-warn">{t("dash.stale", { time: clock(pushed?.at ?? stats.measured_at, language) })}</p> : null}
    </div>
  );
}
