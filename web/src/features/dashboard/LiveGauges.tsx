/**
 * The strip of live indicators of the machine (spec 0033, FR-007, redrawn
 * by spec 0044): CPU with the load, memory with swap, the root disk and the
 * network. The first reading comes from `GET /stats/live`; every message of
 * the `stats` topic replaces it in place. Each indicator is a progress ring
 * with its icon, the number in tabular numerals with its label, and the
 * line of the readings this page received: it starts empty and grows one
 * point per reading, so nothing shown was invented.
 *
 * States: skeleton until the first reading, an error line with a retry when
 * the reading fails, and the time of the last reading while the connection
 * is down.
 */
import { useEffect, useRef, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { ErrorNote, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { Count } from "../../components/viz/Count.tsx";
import { Ring } from "../../components/viz/Ring.tsx";
import { Sparkline } from "../../components/viz/Sparkline.tsx";
import { lineOf, usePast } from "./usePast.ts";
import { useSeries } from "../../components/viz/useSeries.ts";
import { ApiError, api } from "../../lib/api.ts";
import { bytes, clock, percent, rate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { useConnection, useLive } from "../../lib/live.ts";
import type { DisksData, LiveStats } from "../../lib/types.ts";
import { useResource } from "./useResource.ts";

const CpuIcon = conceptIcon("cpu");
const MemoryIcon = conceptIcon("memory");
const DiskIcon = conceptIcon("disk");
const NetworkIcon = conceptIcon("network");
const WarnIcon = conceptIcon("warn");

// White space separates the four indicators: no rule between them (spec 0045, FR-005).
const cell = "flex min-w-0 flex-col justify-between gap-2 px-4 py-3 max-sm:p-3 2xl:px-6";

interface StatProps {
  name: string;
  icon: LucideIcon;
  label: string;
  figure: ReactNode;
  /** Changes when the figure does: the figure breathes once, in place. */
  reading: string;
  detail: ReactNode;
  /** 0 to 100: draws the ring. Without it the icon sits in a soft disc. */
  share?: number;
  series: readonly number[];
  /** Top of the scale of the line. */
  max?: number;
}

function Stat({ name, icon: Icon, label, figure, reading, detail, share, series, max }: StatProps) {
  // The two names of the mark restart the breath of the figure without creating the node again.
  const last = useRef(reading);
  const changed = useRef<"a" | "b" | undefined>(undefined);
  if (last.current !== reading) {
    last.current = reading;
    changed.current = changed.current === "a" ? "b" : "a";
  }
  return (
    <div data-stat={name} className={cell}>
      <div className="flex items-center gap-3 max-sm:flex-col max-sm:items-start max-sm:gap-2">
        {share === undefined ? (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-well text-ink-2">
            <Icon size={20} aria-hidden="true" />
          </span>
        ) : (
          <Ring value={share} label={label} tone={toneOf(share)}>
            <Icon size={18} aria-hidden="true" />
          </Ring>
        )}
        <div className="min-w-0">
          <p className="text-sm text-ink-2">{label}</p>
          {/* Tabular figures in a box as wide as the widest value: a new reading never moves what is beside it. */}
          <div data-figure="" data-changed={changed.current} className="num min-w-[4ch] text-2xl leading-tight font-bold max-sm:text-figure">
            {figure}
          </div>
          <p className="num text-xs text-pretty text-ink-2">{detail}</p>
        </div>
      </div>
      <Sparkline values={series} max={max} className="text-chart-1" />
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

const rootOf = (data: DisksData | undefined) => data?.disks.find((disk) => disk.mount === "/") ?? data?.disks[0];
const memoryOf = (stats: LiveStats) => (stats.mem.total ? (stats.mem.used / stats.mem.total) * 100 : 0);

export function LiveGauges({ headingId, className, style }: { headingId: string; className?: string; style?: React.CSSProperties }) {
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
  // The lines of this page: the last six hours the service kept, ending at the reading of now; without a history, one point per reading received.
  const cpuLine = lineOf(usePast("cpu"), useSeries(stats, (reading) => reading.cpu));
  const memoryLine = lineOf(usePast(stats?.mem.total ? "mem_used" : undefined, stats?.mem.total), useSeries(stats, memoryOf));
  const networkLine = useSeries(stats, (reading) => reading.net.reduce((sum, item) => sum + item.rx_per_sec + item.tx_per_sec, 0));
  // The root disk moves slowly, so its line is the last six hours the service kept, with the readings of this page after them.
  const root = rootOf(usage.data);
  const diskPast = usePast(root?.size ? `disk_used:${root.mount}` : undefined, root?.size);
  const diskNow = useSeries(usage.data, (reading) => rootOf(reading)?.percent);
  const diskLine = lineOf(diskPast, diskNow);

  const stale = connection === "reconnecting" || connection === "disconnected";
  const failed = !stats && first.failed;
  return (
    // The strip of the Overview (spec 0046, FR-005): no title of its own, the four readings are the band; a stale reading says so on top of it.
    <section data-strip="" id={headingId} aria-label={t("dash.live")} aria-busy={!stats && !failed} style={style} className={cn("relative rounded-lg border border-rule bg-raised", className)}>
      {stats && stale ? (
        <p className="flex items-center gap-1.5 px-4 pt-3 text-sm font-medium text-warn">
          <WarnIcon size={14} aria-hidden="true" />
          {t("dash.stale", { time: clock(pushed?.at ?? stats.measured_at, language) })}
        </p>
      ) : null}
      {failed ? (
        <div className="p-4">
          <ErrorNote message={t("dash.liveError")} retryLabel={t("app.retry")} onRetry={first.reload} />
        </div>
      ) : !stats ? (
        <div className="skeleton-wait grid grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} data-skeleton-cell="" className={cell}>
              <div className="flex items-center gap-3">
                <Skeleton className="size-14 rounded-full" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </div>
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
          <p className="sr-only">{t("dash.waiting")}</p>
        </div>
      ) : (
        <Stats stats={stats} usage={usage.data} usageFailed={usage.failed} lines={{ cpu: cpuLine, memory: memoryLine, disk: diskLine, network: networkLine }} />
      )}
    </section>
  );
}

function Stats({ stats, usage, usageFailed, lines }: { stats: LiveStats; usage: DisksData | undefined; usageFailed: boolean; lines: Record<"cpu" | "memory" | "disk" | "network", readonly number[]> }) {
  const { t, language } = useI18n();
  const memory = memoryOf(stats);
  const root = rootOf(usage);
  const net = stats.net.reduce((sum, item) => ({ rx: sum.rx + item.rx_per_sec, tx: sum.tx + item.tx_per_sec }), { rx: 0, tx: 0 });
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4">
      <Stat
        name="cpu"
        icon={CpuIcon}
        label={t("dash.cpu")}
        share={stats.cpu}
        figure={<Count value={stats.cpu} from={0} format={percent} />}
        reading={percent(stats.cpu)}
        detail={t("dash.load", { value: stats.load[0].toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) })}
        series={lines.cpu}
        max={100}
      />
      <Stat
        name="memory"
        icon={MemoryIcon}
        label={t("dash.memory")}
        share={memory}
        figure={<Count value={memory} from={0} format={percent} />}
        reading={percent(memory)}
        detail={`${t("dash.diskUsed", { used: bytes(stats.mem.used, language), total: bytes(stats.mem.total, language) })}, ${t("dash.swap", { value: bytes(stats.swap.used, language) })}`}
        series={lines.memory}
        max={100}
      />
      <Stat
        name="disk"
        icon={DiskIcon}
        label={t("dash.disk")}
        share={root?.percent ?? 0}
        figure={root ? <Count value={root.percent} from={0} format={percent} /> : "—"}
        reading={root ? percent(root.percent) : ""}
        detail={root ? t("dash.diskUsed", { used: bytes(root.used, language), total: bytes(root.size, language) }) : t(usageFailed ? "dash.diskError" : "dash.waiting")}
        series={lines.disk}
        max={100}
      />
      <Stat
        name="network"
        icon={NetworkIcon}
        label={t("dash.network")}
        figure={
          // The rates in the mono of the figures, the words in the text face; a narrow card puts the word under its rate (spec 0047).
          <span className="flex flex-col text-lg leading-snug font-semibold">
            <span className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="whitespace-nowrap">{rate(net.rx, language)}</span> <span className="font-body text-sm font-normal text-ink-2">{t("dash.down")}</span>
            </span>
            <span className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="whitespace-nowrap">{rate(net.tx, language)}</span> <span className="font-body text-sm font-normal text-ink-2">{t("dash.up")}</span>
            </span>
          </span>
        }
        reading={`${rate(net.rx, language)} ${rate(net.tx, language)}`}
        detail={stats.net.map((item) => item.name).join(", ")}
        series={lines.network}
      />
    </div>
  );
}

/** A figure that ticks once when its text changes. */

