/**
 * Machine of the web (spec 0034, US-006): the fixed facts of the host from
 * `GET /api/v1/machine` and the live reading of the `stats` topic, held only
 * while this screen is open: CPU, load, temperature, each core, memory,
 * swap, network, disk activity and the processes that use the most CPU.
 * A reading the host does not have (no temperature sensor) says so in its
 * own place and the rest goes on.
 */
import { useMemo, type ReactNode } from "react";
import { Activity, ArrowDownUp, Clock, Cpu, Gauge, HardDrive, ListOrdered, MemoryStick, Network, Server, Thermometer, type LucideIcon } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Meter, Panel, PanelHeader, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { Bars } from "../../components/viz/Bars.tsx";
import { Ring } from "../../components/viz/Ring.tsx";
import { Sparkline } from "../../components/viz/Sparkline.tsx";
import { lineOf, usePast } from "../../features/dashboard/usePast.ts";
import { useSeries } from "../../components/viz/useSeries.ts";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes, percent, rate } from "../../lib/format.ts";
import { useI18n, type Language } from "../../lib/i18n.tsx";
import { useConnection, useLive } from "../../lib/live.ts";
import type { MachineInfo, MachineLive } from "../../lib/types.ts";

/** Seconds as days and hours, or hours and minutes. */
export function uptime(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days} d ${hours} h` : `${hours} h ${minutes} min`;
}

const decimal = (value: number, digits: number, language: Language) => value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const part = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

/** One reading of the moment: a ring when it is a share, a soft disc with the icon when it is an amount. */
function Reading({ label, figure, detail, meter, icon: Icon, children }: { label: string; figure: string; detail?: string; meter?: number; icon: LucideIcon; children?: ReactNode }) {
  return (
    <div data-reading="" className="flex min-w-0 flex-col justify-between gap-3 p-4 max-sm:p-3">
      <div className="flex min-w-0 items-start gap-3 max-sm:flex-col max-sm:gap-2">
        {meter === undefined ? (
          <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-well text-ink-2">
            <Icon size={18} />
          </span>
        ) : (
          <Ring value={meter} label={label} tone={toneOf(meter)}>
            <Icon size={18} aria-hidden="true" />
          </Ring>
        )}
        <div className="flex min-w-0 flex-col">
          <p className="text-sm text-ink-2">{label}</p>
          <p className="num font-display text-2xl leading-tight font-bold">{figure}</p>
          {detail ? <p className="num text-sm text-ink-2">{detail}</p> : null}
        </div>
      </div>
      {children}
    </div>
  );
}

/** The screen while the machine is read: the line of readings, then the facts beside the cores and the storage. */
function MachineSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div className="grid grid-cols-2 gap-4 rounded-lg border border-rule bg-raised p-4 lg:grid-cols-3 xl:col-span-12 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} data-skeleton-cell="" className="flex items-center gap-3">
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-20" />
            </div>
          </div>
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-5 3xl:col-span-4">
        <Skeleton className="h-5 w-28" />
        {Array.from({ length: 7 }, (_, index) => (
          <Skeleton key={index} className="h-4 w-full" />
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-7 3xl:col-span-8">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    </div>
  );
}

type Disk = MachineInfo["disks"][number];
type Net = MachineLive["net"][number];
type DiskIo = MachineLive["disks"][number];
type Process = NonNullable<MachineLive["processes"]>[number];

export function MachinePage() {
  const { t, language } = useI18n();
  const data = useResource(api.machine, []);
  const pushed = useLive<MachineLive>("stats");
  const connection = useConnection();
  const info = data.data?.info;
  const live = pushed?.data ?? data.data?.live ?? undefined;
  const temp = live?.temps?.length ? Math.max(...live.temps.map((entry) => entry.celsius)) : undefined;
  // The lines under the readings: the last six hours the service kept, ending at the reading of now; the load has no history and draws the readings of this page.
  const cpuLine = lineOf(usePast("cpu"), useSeries(live, (reading) => reading?.cpu));
  const memLine = lineOf(usePast(live?.mem.total ? "mem_used" : undefined, live?.mem.total), useSeries(live, (reading) => (reading ? part(reading.mem.used, reading.mem.total) : undefined)));
  const loadLine = useSeries(live, (reading) => reading?.load[0]);

  const storage = useMemo<GridColumn<Disk>[]>(
    () => [
      { id: "mount", header: t("mc.c.mount"), accessorKey: "mount", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.mount}</span> },
      { id: "size", header: t("mc.c.size"), accessorKey: "sizeKb", numeric: true, wide: true, cell: (cell) => bytes(cell.row.original.sizeKb * 1024, language) },
      { id: "free", header: t("mc.c.free"), accessorKey: "availKb", numeric: true, cell: (cell) => bytes(cell.row.original.availKb * 1024, language) },
      {
        id: "used",
        header: t("mc.c.used"),
        accessorKey: "percent",
        numeric: true,
        cell: (cell) => (
          <span className="flex items-center justify-end gap-3">
            <Meter value={cell.row.original.percent} label={t("mc.c.usedOf", { mount: cell.row.original.mount })} tone={toneOf(cell.row.original.percent)} className="hidden w-24 sm:block 2xl:w-40" />
            <span className="w-10 text-right">{percent(cell.row.original.percent)}</span>
          </span>
        ),
      },
    ],
    [t, language],
  );
  const network = useMemo<GridColumn<Net>[]>(
    () => [
      { id: "name", header: t("mc.c.iface"), accessorKey: "name", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "rx", header: t("mc.c.rx"), accessorKey: "rx_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.rx_per_sec, language) },
      { id: "tx", header: t("mc.c.tx"), accessorKey: "tx_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.tx_per_sec, language) },
    ],
    [t, language],
  );
  const io = useMemo<GridColumn<DiskIo>[]>(
    () => [
      { id: "name", header: t("mc.c.device"), accessorKey: "name", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "read", header: t("mc.c.read"), accessorKey: "read_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.read_per_sec, language) },
      { id: "write", header: t("mc.c.write"), accessorKey: "write_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.write_per_sec, language) },
    ],
    [t, language],
  );
  const processes = useMemo<GridColumn<Process>[]>(
    () => [
      { id: "pid", header: "PID", accessorKey: "pid", numeric: true },
      { id: "name", header: t("mc.c.process"), accessorKey: "name", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "cpu", header: "CPU", accessorKey: "cpu", numeric: true, cell: (cell) => `${decimal(cell.row.original.cpu, 1, language)}%` },
      { id: "mem", header: "RAM", accessorKey: "rssKb", numeric: true, cell: (cell) => bytes(cell.row.original.rssKb * 1024, language) },
    ],
    [t, language],
  );

  const waiting = (
    <div aria-busy="true" className="flex flex-col gap-2 p-4">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <p className="text-sm text-ink-2">{t(connection === "disconnected" || connection === "reconnecting" ? "mc.offline" : "mc.waiting")}</p>
    </div>
  );

  return (
    <>
      <PageHeader title={t("tab.machine")} description={t("sub.machine")} />
      <RegionState loading={data.loading} failed={data.failed} ready={!!info} skeleton={<MachineSkeleton />} error={t("mc.error")} onRetry={data.reload}>
        {/* Twelve columns, every table inside a card and the cards of a row with one height (spec 0045, FR-001 to FR-003). */}
        <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
          <Panel aria-labelledby="sv-mc-now" style={enter(1)} className="enter-rise xl:col-span-12">
            <PanelHeader id="sv-mc-now" title={t("mc.c.now")} icon={Activity} />
            {live ? (
              // Six readings: two, three or six per line, never one left alone on the last line.
              <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
                <Reading icon={Cpu} label={t("mc.cpu")} figure={percent(live.cpu)} meter={live.cpu}>
                  <Sparkline values={cpuLine} max={100} className="text-accent" />
                </Reading>
                <Reading icon={Gauge} label={t("mc.load")} figure={decimal(live.load[0], 2, language)} detail={t("mc.c.loadRest", { five: decimal(live.load[1], 2, language), fifteen: decimal(live.load[2], 2, language) })}>
                  <Sparkline values={loadLine} className="text-accent" />
                </Reading>
                <Reading icon={MemoryStick} label={t("mc.memory")} figure={bytes(live.mem.used, language)} detail={t("mc.c.of", { total: bytes(live.mem.total, language) })} meter={part(live.mem.used, live.mem.total)}>
                  <Sparkline values={memLine} max={100} className="text-accent" />
                </Reading>
                <Reading icon={ArrowDownUp} label={t("mc.swap")} figure={bytes(live.swap.used, language)} detail={t("mc.c.of", { total: bytes(live.swap.total, language) })} meter={part(live.swap.used, live.swap.total)} />
                <Reading icon={Thermometer} label={t("mc.c.temp")} figure={temp === undefined ? "—" : `${Math.round(temp)} °C`} detail={temp === undefined ? t("mc.noTemp") : undefined} />
                {/* The time the machine is on is a reading of now: it left the facts of the system for this line. */}
                <Reading icon={Clock} label={t("mc.uptime")} figure={uptime(live.uptime_sec ?? info?.uptimeSec ?? 0)} />
              </div>
            ) : (
              waiting
            )}
          </Panel>
          <Panel aria-labelledby="sv-mc-system" style={enter(2)} className="enter-rise xl:col-span-5 3xl:col-span-4">
            <PanelHeader id="sv-mc-system" title={t("mc.system")} icon={Server} />
            <div className="p-4">
              <Facts
                rows={[
                  [t("mc.host"), info?.hostname],
                  [t("mc.kernel"), info?.kernel],
                  [t("mc.c.arch"), info ? `${info.platform} ${info.arch}` : undefined],
                  [t("mc.cpu"), info?.cpuModel],
                  [t("mc.c.cores"), info?.cores],
                  [t("mc.memory"), info ? bytes(info.memTotal, language) : undefined],
                  [t("mc.virt"), info?.virtualization],
                  ...(live ? [] : ([[t("mc.uptime"), uptime(info?.uptimeSec ?? 0)]] as const)),
                  [t("mc.timezone"), info?.timezone],
                  [t("mc.locale"), info?.locale],
                  [t("mc.c.addresses"), info?.interfaces.flatMap((entry) => entry.addresses).join(", ") || undefined],
                ]}
              />
            </div>
          </Panel>
          <div style={enter(3)} className="enter-rise grid min-w-0 gap-gutter xl:col-span-7 3xl:col-span-8">
            <Panel aria-labelledby="sv-mc-cores">
              <PanelHeader id="sv-mc-cores" title={t("mc.c.coresTitle")} icon={Cpu} />
              {live?.per_core?.length ? (
                <div className="overflow-x-auto p-4">
                  {/* The use of each core, side by side: the number over the bar is the percent, the one under it is the core. */}
                  <Bars chart="cores" className="min-w-max sm:min-w-0" items={live.per_core.map((value, index) => ({ label: t("mc.c.core", { n: index + 1 }), tick: String(index + 1), value }))} />
                </div>
              ) : live ? (
                <p className="p-4 text-sm text-ink-2">{t("mc.noCores")}</p>
              ) : (
                waiting
              )}
            </Panel>
            <Panel aria-labelledby="sv-mc-storage">
              <PanelHeader id="sv-mc-storage" title={t("mc.c.storage")} icon={HardDrive} />
              <DataGrid flush label={t("mc.c.storage")} columns={storage} rows={info?.disks ?? []} rowId={(disk) => disk.mount} />
            </Panel>
          </div>
          {live?.net.length || live?.disks.length ? (
            <div style={enter(4)} className={cn("enter-rise grid min-w-0 gap-gutter", live?.processes?.length ? "xl:col-span-6" : "xl:col-span-12 lg:grid-cols-2")}>
              {live?.net.length ? (
                <Panel aria-labelledby="sv-mc-net">
                  <PanelHeader id="sv-mc-net" title={t("mc.network")} icon={Network} />
                  <DataGrid flush label={t("mc.network")} columns={network} rows={live.net} rowId={(entry) => entry.name} />
                </Panel>
              ) : null}
              {live?.disks.length ? (
                <Panel aria-labelledby="sv-mc-io">
                  <PanelHeader id="sv-mc-io" title={t("mc.disks")} icon={ArrowDownUp} />
                  <DataGrid flush label={t("mc.disks")} columns={io} rows={live.disks} rowId={(entry) => entry.name} />
                </Panel>
              ) : null}
            </div>
          ) : null}
          {live?.processes?.length ? (
            <Panel aria-labelledby="sv-mc-proc" style={enter(5)} className={cn("enter-rise", live.net.length || live.disks.length ? "xl:col-span-6" : "xl:col-span-12")}>
              <PanelHeader id="sv-mc-proc" title={t("mc.processes")} icon={ListOrdered} />
              <DataGrid flush label={t("mc.processes")} columns={processes} rows={live.processes} rowId={(entry) => String(entry.pid)} />
            </Panel>
          ) : null}
        </div>
      </RegionState>
    </>
  );
}
