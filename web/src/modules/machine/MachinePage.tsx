/**
 * Machine of the web (spec 0034, US-006): the fixed facts of the host from
 * `GET /api/v1/machine` and the live reading of the `stats` topic, held only
 * while this screen is open: CPU, load, temperature, each core, memory,
 * swap, network, disk activity and the processes that use the most CPU.
 * A reading the host does not have (no temperature sensor) says so in its
 * own place and the rest goes on.
 */
import { useMemo } from "react";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { RegionState, Titled } from "../../components/state/RegionState.tsx";
import { Meter, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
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

function Reading({ label, figure, detail, meter }: { label: string; figure: string; detail?: string; meter?: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-4">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="num text-2xl leading-tight font-semibold">{figure}</p>
      {meter === undefined ? null : <Meter value={meter} label={label} />}
      {detail ? <p className="num text-sm text-ink-2">{detail}</p> : null}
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

  const storage = useMemo<GridColumn<Disk>[]>(
    () => [
      { id: "mount", header: t("mc.c.mount"), accessorKey: "mount", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.mount}</span> },
      { id: "size", header: t("mc.c.size"), accessorKey: "sizeKb", numeric: true, wide: true, cell: (cell) => bytes(cell.row.original.sizeKb * 1024, language) },
      { id: "free", header: t("mc.c.free"), accessorKey: "availKb", numeric: true, cell: (cell) => bytes(cell.row.original.availKb * 1024, language) },
      { id: "used", header: t("mc.c.used"), accessorKey: "percent", numeric: true, cell: (cell) => percent(cell.row.original.percent) },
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
        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Panel aria-labelledby="sv-mc-system">
            <PanelHeader id="sv-mc-system" title={t("mc.system")} />
            <div className="p-4">
              <Facts
                rows={[
                  [t("mc.host"), info?.hostname],
                  [t("mc.kernel"), info?.kernel],
                  [t("mc.c.arch"), info ? `${info.platform} · ${info.arch}` : undefined],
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
          <div className="flex min-w-0 flex-col gap-6">
            <Panel aria-labelledby="sv-mc-now">
              <PanelHeader id="sv-mc-now" title={t("mc.c.now")} />
              {live ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
                  <Reading label={t("mc.cpu")} figure={percent(live.cpu)} meter={live.cpu} />
                  <Reading label={t("mc.load")} figure={decimal(live.load[0], 2, language)} detail={t("mc.c.loadRest", { five: decimal(live.load[1], 2, language), fifteen: decimal(live.load[2], 2, language) })} />
                  <Reading label={t("mc.c.temp")} figure={temp === undefined ? "—" : `${Math.round(temp)} °C`} detail={temp === undefined ? t("mc.noTemp") : undefined} />
                  <Reading label={t("mc.memory")} figure={bytes(live.mem.used, language)} detail={t("mc.c.of", { total: bytes(live.mem.total, language) })} meter={part(live.mem.used, live.mem.total)} />
                  <Reading label={t("mc.swap")} figure={bytes(live.swap.used, language)} detail={t("mc.c.of", { total: bytes(live.swap.total, language) })} meter={part(live.swap.used, live.swap.total)} />
                </div>
              ) : (
                waiting
              )}
            </Panel>
            <Panel aria-labelledby="sv-mc-cores">
              <PanelHeader id="sv-mc-cores" title={t("mc.c.coresTitle")} />
              {live?.per_core?.length ? (
                <ul className="grid grid-cols-2 gap-x-6 gap-y-3 p-4 sm:grid-cols-4">
                  {live.per_core.map((value, index) => (
                    <li key={index} className="flex flex-col gap-1">
                      <span className="num flex justify-between text-sm">
                        <span className="text-ink-2">{index + 1}</span>
                        <span>{percent(value)}</span>
                      </span>
                      <Meter value={value} label={t("mc.c.core", { n: index + 1 })} />
                    </li>
                  ))}
                </ul>
              ) : live ? (
                <p className="p-4 text-ink-2">{t("mc.noCores")}</p>
              ) : (
                waiting
              )}
            </Panel>
          </div>
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-6">
            <Titled title={t("mc.c.storage")}>
              <DataGrid label={t("mc.c.storage")} columns={storage} rows={info?.disks ?? []} rowId={(disk) => disk.mount} />
            </Titled>
            {live?.net.length ? (
              <Titled title={t("mc.network")}>
                <DataGrid label={t("mc.network")} columns={network} rows={live.net} rowId={(entry) => entry.name} />
              </Titled>
            ) : null}
            {live?.disks.length ? (
              <Titled title={t("mc.disks")}>
                <DataGrid label={t("mc.disks")} columns={io} rows={live.disks} rowId={(entry) => entry.name} />
              </Titled>
            ) : null}
          </div>
          {live?.processes?.length ? (
            <Titled title={t("mc.processes")}>
              <DataGrid label={t("mc.processes")} columns={processes} rows={live.processes} rowId={(entry) => String(entry.pid)} />
            </Titled>
          ) : null}
        </div>
      </RegionState>
    </>
  );
}
