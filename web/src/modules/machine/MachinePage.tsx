/**
 * Machine of the web (spec 0034, US-006): the fixed facts of the host from
 * `GET /api/v1/machine` and the live reading of the `stats` topic, held only
 * while this screen is open: CPU, load, temperature, each core, memory,
 * swap, network, disk activity and the processes that use the most CPU.
 * A reading the host does not have (no temperature sensor) says so in its
 * own place and the rest goes on.
 */
import { useMemo, type ReactNode } from "react";
import { Activity, ArrowDownUp, Cpu, Gauge, HardDrive, ListOrdered, MemoryStick, Network, Server, Thermometer, type LucideIcon } from "lucide-react";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState, Titled } from "../../components/state/RegionState.tsx";
import { Meter, Panel, PanelHeader, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { Bars } from "../../components/viz/Bars.tsx";
import { Ring } from "../../components/viz/Ring.tsx";
import { Sparkline } from "../../components/viz/Sparkline.tsx";
import { lineOf, usePast } from "../../features/dashboard/usePast.ts";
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

const decimal = (value: number, digits: number, language: Language) => value.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const part = (used: number, total: number) => (total > 0 ? (used / total) * 100 : 0);

/** One reading of the moment: a ring when it is a share, a soft disc with the icon when it is an amount. */
function Reading({ label, figure, detail, meter, icon: Icon, children }: { label: string; figure: string; detail?: string; meter?: number; icon: LucideIcon; children?: ReactNode }) {
  return (
    <div data-reading="" className="flex min-w-0 flex-col justify-between gap-3 border-rule p-4 not-first:border-l max-xl:nth-[2n+1]:border-l-0 max-xl:nth-[n+3]:border-t max-xl:last:col-span-2 max-sm:p-3">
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
      { id: "mount", header: t("mc.c.mount"), accessorKey: "mount", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.mount}</span> },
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
      { id: "name", header: t("mc.c.iface"), accessorKey: "name", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "rx", header: t("mc.c.rx"), accessorKey: "rx_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.rx_per_sec, language) },
      { id: "tx", header: t("mc.c.tx"), accessorKey: "tx_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.tx_per_sec, language) },
    ],
    [t, language],
  );
  const io = useMemo<GridColumn<DiskIo>[]>(
    () => [
      { id: "name", header: t("mc.c.device"), accessorKey: "name", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "read", header: t("mc.c.read"), accessorKey: "read_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.read_per_sec, language) },
      { id: "write", header: t("mc.c.write"), accessorKey: "write_per_sec", numeric: true, cell: (cell) => rate(cell.row.original.write_per_sec, language) },
    ],
    [t, language],
  );
  const processes = useMemo<GridColumn<Process>[]>(
    () => [
      { id: "pid", header: "PID", accessorKey: "pid", numeric: true },
      { id: "name", header: t("mc.c.process"), accessorKey: "name", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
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
      <RegionState loading={data.loading} failed={data.failed} ready={!!info} skeleton={<GridSkeleton columns={4} />} error={t("mc.error")} onRetry={data.reload}>
        <div data-layout="fluid" className="grid gap-5 xl:grid-cols-12 xl:items-start">
          <Panel aria-labelledby="sv-mc-now" style={enter(1)} className="enter-rise xl:col-span-12">
            <PanelHeader id="sv-mc-now" title={t("mc.c.now")} icon={Activity} />
            {live ? (
              <div className="grid grid-cols-2 xl:grid-cols-5">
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
                  [t("mc.uptime"), uptime(live?.uptime_sec ?? info?.uptimeSec ?? 0)],
                  [t("mc.timezone"), info?.timezone],
                  [t("mc.locale"), info?.locale],
                  [t("mc.c.addresses"), info?.interfaces.flatMap((entry) => entry.addresses).join(", ") || undefined],
                ]}
              />
            </div>
          </Panel>
          <div className="flex min-w-0 flex-col gap-5 xl:col-span-7 3xl:col-span-8">
            <Panel aria-labelledby="sv-mc-cores" style={enter(3)} className="enter-rise">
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
            <Titled title={t("mc.c.storage")} icon={HardDrive}>
              <DataGrid label={t("mc.c.storage")} columns={storage} rows={info?.disks ?? []} rowId={(disk) => disk.mount} />
            </Titled>
          </div>
        </div>
        <div style={enter(4)} className="enter-rise grid items-start gap-5 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-5">
            {live?.net.length ? (
              <Titled title={t("mc.network")} icon={Network}>
                <DataGrid label={t("mc.network")} columns={network} rows={live.net} rowId={(entry) => entry.name} />
              </Titled>
            ) : null}
            {live?.disks.length ? (
              <Titled title={t("mc.disks")} icon={ArrowDownUp}>
                <DataGrid label={t("mc.disks")} columns={io} rows={live.disks} rowId={(entry) => entry.name} />
              </Titled>
            ) : null}
          </div>
          {live?.processes?.length ? (
            <Titled title={t("mc.processes")} icon={ListOrdered}>
              <DataGrid label={t("mc.processes")} columns={processes} rows={live.processes} rowId={(entry) => String(entry.pid)} />
            </Titled>
          ) : null}
        </div>
      </RegionState>
    </>
  );
}
