/**
 * Machine of the web (spec 0034, US-006; five views since spec 0046,
 * FR-007: `/machine` summary, `/machine/cpu`, `/machine/storage`,
 * `/machine/network` and `/machine/processes`, children of Machine in the
 * sidebar; each view is at most one summary strip and one content): the fixed facts of the host from
 * `GET /api/v1/machine` and the live reading of the `stats` topic, held only
 * while this screen is open: CPU, load, temperature, each core, memory,
 * swap, network, disk activity and the processes that use the most CPU.
 * A reading the host does not have (no temperature sensor) says so in its
 * own place and the rest goes on.
 */
import { useMemo } from "react";
import { ArrowDownUp, Cpu, HardDrive, ListOrdered, Network, Server } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Meter, Panel, PanelHeader, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { Bars } from "../../components/viz/Bars.tsx";
import { Sparkline } from "../../components/viz/Sparkline.tsx";
import { lineOf, usePast } from "../../features/dashboard/usePast.ts";
import { SummaryStrip, type StripFigure } from "../../components/data/SummaryStrip.tsx";
import { viewIdOf } from "../../app/modules.ts";
import { useLocation } from "wouter";
import { useSeries } from "../../components/viz/useSeries.ts";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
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

const tone = (value: number): "ok" | "warn" | "error" | undefined => (value >= 90 ? "error" : value >= 75 ? "warn" : undefined);
const decimal = (value: number, digits: number, language: Language) => value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const part = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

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
  const [path] = useLocation();
  const data = useResource(api.machine, []);
  const pushed = useLive<MachineLive>("stats");
  const connection = useConnection();
  const info = data.data?.info;
  const live = pushed?.data ?? data.data?.live ?? undefined;
  const temp = live?.temps?.length ? Math.max(...live.temps.map((entry) => entry.celsius)) : undefined;
  // The lines under the readings: the last six hours the service kept, ending at the reading of now; the load has no history and draws the readings of this page.
  const cpuLine = lineOf(usePast("cpu"), useSeries(live, (reading) => reading?.cpu));
  const memLine = lineOf(usePast(live?.mem.total ? "mem_used" : undefined, live?.mem.total), useSeries(live, (reading) => (reading ? part(reading.mem.used, reading.mem.total) : undefined)));

  const storage = useMemo<GridColumn<Disk>[]>(
    () => [
      { id: "mount", header: t("mc.c.mount"), accessorKey: "mount", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.mount}</span> },
      { id: "size", header: t("mc.c.size"), accessorKey: "sizeKb", numeric: true, cell: (cell) => bytes(cell.row.original.sizeKb * 1024, language) },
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

  // Before the first reading, the strip keeps its place and its turn in the entry, with the wait inside.
  const pending = (
    <div style={enter(1)} className="enter-rise rounded-lg border border-rule bg-raised">
      {waiting}
    </div>
  );
  const strip = (figures: StripFigure[]) => <SummaryStrip label={t("strip.label", { name: t("tab.machine") })} style={enter(1)} className="enter-rise" figures={figures} />;
  const readings: Record<string, StripFigure> | undefined = live
    ? {
        cpu: { label: t("mc.cpu"), value: percent(live.cpu), tone: tone(live.cpu) },
        load: { label: t("mc.load"), value: decimal(live.load[0], 2, language), detail: t("mc.c.loadRest", { five: decimal(live.load[1], 2, language), fifteen: decimal(live.load[2], 2, language) }) },
        memory: { label: t("mc.memory"), value: bytes(live.mem.used, language), detail: t("mc.c.of", { total: bytes(live.mem.total, language) }), tone: tone(part(live.mem.used, live.mem.total)) },
        swap: { label: t("mc.swap"), value: bytes(live.swap.used, language), detail: t("mc.c.of", { total: bytes(live.swap.total, language) }) },
        temp: { label: t("mc.c.temp"), value: temp === undefined ? "—" : `${Math.round(temp)} °C`, detail: temp === undefined ? t("mc.noTemp") : undefined },
        uptime: { label: t("mc.uptime"), value: uptime(live.uptime_sec ?? info?.uptimeSec ?? 0) },
      }
    : undefined;
  const view = viewIdOf(path, "/machine");

  return (
    <>
      <PageHeader title={t("tab.machine")} description={t("sub.machine")} />
      <RegionState loading={data.loading} failed={data.failed} ready={!!info} skeleton={<MachineSkeleton />} error={t("mc.error")} onRetry={data.reload}>
        {/* One view at a time (spec 0046, FR-007): the summary, the processor and memory, the storage, the network or the processes, each with its own address. */}
        {view === "cpu" ? (
          <>
            {/* What uses the processor and the memory is in the processes. */}
            {readings ? strip([{ ...readings.cpu!, href: "/machine/processes" }, readings.load!, { ...readings.memory!, href: "/machine/processes" }, readings.swap!]) : pending}
            <Panel aria-labelledby="sv-mc-cores" style={enter(2)} className="enter-rise h-auto">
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
              <div className="grid gap-x-8 gap-y-3 border-t border-rule p-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <p className="text-sm text-ink-2">{t("mc.cpu")}</p>
                  <Sparkline values={cpuLine} max={100} className="text-accent" />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-sm text-ink-2">{t("mc.memory")}</p>
                  <Sparkline values={memLine} max={100} className="text-accent" />
                </div>
              </div>
            </Panel>
          </>
        ) : view === "storage" ? (
          <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Panel aria-labelledby="sv-mc-storage">
              <PanelHeader id="sv-mc-storage" title={t("mc.c.storage")} icon={HardDrive} />
              <DataGrid flush label={t("mc.c.storage")} columns={storage} rows={info?.disks ?? []} rowId={(disk) => disk.mount} />
            </Panel>
            <Panel aria-labelledby="sv-mc-io">
              <PanelHeader id="sv-mc-io" title={t("mc.c.ioTitle")} icon={ArrowDownUp} />
              {live?.disks.length ? <DataGrid flush label={t("mc.disks")} columns={io} rows={live.disks} rowId={(entry) => entry.name} /> : live ? <p className="p-4 text-sm text-ink-2">{t("mc.noDisks")}</p> : waiting}
            </Panel>
          </div>
        ) : view === "network" ? (
          <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Panel aria-labelledby="sv-mc-net">
              <PanelHeader id="sv-mc-net" title={t("mc.network")} icon={Network} />
              {live?.net.length ? <DataGrid flush label={t("mc.network")} columns={network} rows={live.net} rowId={(entry) => entry.name} /> : live ? <p className="p-4 text-sm text-ink-2">{t("mc.noNet")}</p> : waiting}
            </Panel>
            <Panel aria-labelledby="sv-mc-addr">
              <PanelHeader id="sv-mc-addr" title={t("mc.c.addresses")} icon={Server} />
              <div className="p-4">
                <Facts short rows={(info?.interfaces ?? []).map((entry) => [entry.name, <span className="font-mono text-sm break-all">{entry.addresses.join(", ") || "—"}</span>] as const)} />
              </div>
            </Panel>
          </div>
        ) : view === "processes" ? (
          <Panel aria-labelledby="sv-mc-proc" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-mc-proc" title={t("mc.processes")} icon={ListOrdered} />
            {live?.processes?.length ? <DataGrid flush label={t("mc.processes")} columns={processes} rows={live.processes} rowId={(entry) => String(entry.pid)} /> : live ? <p className="p-4 text-sm text-ink-2">{t("mc.noProcesses")}</p> : waiting}
          </Panel>
        ) : (
          <>
            {/* Each reading of the moment leads to the view that details it. */}
            {readings ? strip(Object.values({ ...readings, cpu: { ...readings.cpu!, href: "/machine/cpu" }, memory: { ...readings.memory!, href: "/machine/cpu" } })) : pending}
            <Panel aria-labelledby="sv-mc-system" style={enter(2)} className="enter-rise h-auto">
              <PanelHeader id="sv-mc-system" title={t("mc.system")} icon={Server} />
              <div className="p-4">
                <Facts
                  columns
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
          </>
        )}
      </RegionState>
    </>
  );
}
