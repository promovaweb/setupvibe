/**
 * Machine of the web (specs 0034, 0046 and 0059):
 *
 * Seven child views in the sidebar:
 * - `/machine` (Overview): live summary strip and host system facts.
 * - `/machine/cpu` (CPU and load): live CPU/load strip, history + 48h forecast
 *   chart for CPU and load (1/5/15) and per-core bars.
 * - `/machine/memory` (Memory): live RAM/swap strip and history + 48h forecast
 *   chart for RAM and swap.
 * - `/machine/storage` (Disk): mount selector, history + 48h forecast chart
 *   with estimated disk-full date, mount usage grid and live disk I/O grid.
 * - `/machine/network` (Network): interface selector, RX/TX history + 48h
 *   forecast chart, live network grid and interface addresses.
 * - `/machine/containers` (Containers): Docker container selector by name,
 *   CPU/memory history + 48h forecast chart and tracked containers grid
 *   (or EmptyState when Docker access is off).
 * - `/machine/processes` (Processes): live top processes grid.
 *
 * Live readings arrive over the shared WebSocket `stats` topic without
 * reloading, updating both the summary figures and the live tip of the chart.
 */
import { useMemo, useState } from "react";
import { ArrowDownUp, Container, Cpu, HardDrive, ListOrdered, Network, Server } from "lucide-react";
import { useLocation, useSearch } from "wouter";
import { viewIdOf } from "../../app/modules.ts";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { SummaryStrip, type StripFigure } from "../../components/data/SummaryStrip.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Meter, Panel, PanelHeader, Segmented, Skeleton, toneOf } from "../../components/ui/misc.tsx";
import { Bars } from "../../components/viz/Bars.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { api } from "../../lib/api.ts";
import { bytes, percent, rate } from "../../lib/format.ts";
import { useI18n, type Language } from "../../lib/i18n.tsx";
import { useConnection, useLive } from "../../lib/live.ts";
import type { MachineInfo, MachineLive, MachinePeriod, StatsContainerItem } from "../../lib/types.ts";
import { ForecastChart, MACHINE_PERIODS } from "./ForecastChart.tsx";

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
const isPeriod = (value: string | null): value is MachinePeriod => MACHINE_PERIODS.includes(value as MachinePeriod);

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
type CpuMetric = "cpu" | "load1" | "load5" | "load15";
type MemMetric = "mem_used" | "swap_used";
type NetMetric = "net_rx" | "net_tx";
type ContainerMetric = "container_cpu" | "container_mem";

export function MachinePage() {
  const { t, language } = useI18n();
  const [path, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const period: MachinePeriod = isPeriod(params.get("period")) ? (params.get("period") as MachinePeriod) : "24h";
  const setPeriod = (next: MachinePeriod) => {
    const updated = new URLSearchParams(search);
    updated.set("period", next);
    navigate(`${path}?${updated.toString()}`, { replace: true });
  };

  const [cpuMetric, setCpuMetric] = useState<CpuMetric>("cpu");
  const [memMetric, setMemMetric] = useState<MemMetric>("mem_used");
  const [selectedMount, setSelectedMount] = useState<string | undefined>(undefined);
  const [selectedIface, setSelectedIface] = useState<string | undefined>(undefined);
  const [netMetric, setNetMetric] = useState<NetMetric>("net_rx");
  const [selectedContainer, setSelectedContainer] = useState<string | undefined>(undefined);
  const [containerMetric, setContainerMetric] = useState<ContainerMetric>("container_cpu");

  const data = useResource(api.machine, []);
  const items = useResource(() => api.statsItems().catch(() => undefined), []);
  const pushed = useLive<MachineLive>("stats");
  const connection = useConnection();
  const info = data.data?.info;
  const live = pushed?.data ?? data.data?.live ?? undefined;
  const temp = live?.temps?.length ? Math.max(...live.temps.map((entry) => entry.celsius)) : undefined;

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
  const containerColumns = useMemo<GridColumn<StatsContainerItem>[]>(
    () => [
      { id: "name", header: t("mc.ct.col.name"), accessorKey: "name", grow: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.name}</span> },
      { id: "image", header: t("mc.ct.col.image"), accessorKey: "image", cell: (cell) => <span className="font-mono text-xs text-ink-2">{cell.row.original.image}</span> },
      { id: "state", header: t("mc.ct.col.state"), accessorKey: "state" },
      { id: "cpu", header: t("mc.ct.col.cpu"), accessorKey: "cpu_pct", numeric: true, cell: (cell) => `${decimal(cell.row.original.cpu_pct, 1, language)}%` },
      { id: "mem", header: t("mc.ct.col.mem"), accessorKey: "mem_used", numeric: true, cell: (cell) => bytes(cell.row.original.mem_used, language) },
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

  const pending = (
    <div style={enter(1)} className="enter-rise rounded-lg border border-rule bg-raised">
      {waiting}
    </div>
  );
  const strip = (figures: StripFigure[]) => <SummaryStrip label={t("strip.label", { name: t("tab.machine") })} style={enter(1)} className="enter-rise" figures={figures} />;
  const readings: Record<string, StripFigure> | undefined = live
    ? {
        cpu: { label: t("mc.cpu"), icon: conceptIcon("cpu"), value: percent(live.cpu), tone: tone(live.cpu) },
        load: { label: t("mc.load"), icon: conceptIcon("load"), value: decimal(live.load[0], 2, language), detail: t("mc.c.loadRest", { five: decimal(live.load[1], 2, language), fifteen: decimal(live.load[2], 2, language) }) },
        memory: { label: t("mc.memory"), icon: conceptIcon("memory"), value: bytes(live.mem.used, language), detail: t("mc.c.of", { total: bytes(live.mem.total, language) }), tone: tone(part(live.mem.used, live.mem.total)) },
        swap: { label: t("mc.swap"), icon: conceptIcon("swap"), value: bytes(live.swap.used, language), detail: t("mc.c.of", { total: bytes(live.swap.total, language) }) },
        temp: { label: t("mc.c.temp"), icon: conceptIcon("temp"), value: temp === undefined ? "—" : `${Math.round(temp)} °C`, detail: temp === undefined ? t("mc.noTemp") : undefined },
        uptime: { label: t("mc.uptime"), icon: conceptIcon("uptime"), value: uptime(live.uptime_sec ?? info?.uptimeSec ?? 0) },
      }
    : undefined;

  const view = viewIdOf(path, "/machine");

  // Active disk mount for /machine/storage
  const mounts = useMemo(() => {
    if (items.data?.mounts.length) return items.data.mounts;
    return (info?.disks ?? []).map((d) => ({ mount: d.mount, size: d.sizeKb * 1024, percent: d.percent }));
  }, [items.data?.mounts, info?.disks]);
  const activeMount = mounts.find((m) => m.mount === selectedMount) ?? mounts.find((m) => m.mount === "/") ?? mounts[0];

  // Active network interface for /machine/network
  const ifaces = useMemo(() => {
    const fromItems = items.data?.interfaces.map((i) => i.iface) ?? [];
    const fromLive = (live?.net ?? []).map((n) => n.name);
    const list = [...new Set([...fromItems, ...fromLive])].filter((name) => name !== "lo");
    return list.length ? list : [...new Set([...fromItems, ...fromLive])];
  }, [items.data?.interfaces, live?.net]);
  const activeIface = ifaces.includes(selectedIface ?? "") ? selectedIface! : ifaces[0];
  const liveIface = (live?.net ?? []).find((n) => n.name === activeIface);

  // Active Docker container for /machine/containers
  const containers = items.data?.containers ?? [];
  const activeContainer = containers.find((c) => c.name === selectedContainer) ?? containers[0];

  const liveCpuValue =
    cpuMetric === "cpu"
      ? live?.cpu
      : cpuMetric === "load1"
        ? live?.load[0]
        : cpuMetric === "load5"
          ? live?.load[1]
          : live?.load[2];

  const memTotal = memMetric === "mem_used" ? live?.mem.total : live?.swap.total;
  const liveMemValue =
    memMetric === "mem_used"
      ? live?.mem.total
        ? part(live.mem.used, live.mem.total)
        : undefined
      : live?.swap.total
        ? part(live.swap.used, live.swap.total)
        : undefined;

  return (
    <>
      <PageHeader title={t("tab.machine")} description={t("sub.machine")} />
      <RegionState loading={data.loading} failed={data.failed} ready={!!info} skeleton={<MachineSkeleton />} error={t("mc.error")} onRetry={data.reload}>
        {view === "cpu" ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            {readings ? strip([{ ...readings.cpu!, href: "/machine/processes" }, readings.load!, readings.temp!, readings.uptime!]) : pending}
            <ForecastChart
              headingId="sv-mc-cpu-history"
              title={t("mc.cpu.historyTitle")}
              seriesLabel={t(`mc.cpu.metric.${cpuMetric}`)}
              metric={cpuMetric}
              period={period}
              onPeriodChange={setPeriod}
              format={cpuMetric === "cpu" ? "percent" : "load"}
              liveValue={liveCpuValue}
              style={enter(2)}
              className="enter-rise"
              controls={
                <Segmented
                  label={t("mc.cpu.historyTitle")}
                  value={cpuMetric}
                  onChange={(value) => setCpuMetric(value as CpuMetric)}
                  options={[
                    { value: "cpu", label: t("mc.cpu.metric.cpu"), icon: conceptIcon("cpu") },
                    { value: "load1", label: t("mc.cpu.metric.load1"), icon: conceptIcon("load") },
                    { value: "load5", label: t("mc.cpu.metric.load5") },
                    { value: "load15", label: t("mc.cpu.metric.load15") },
                  ]}
                />
              }
            />
            <Panel aria-labelledby="sv-mc-cores" style={enter(3)} className="enter-rise h-auto">
              <PanelHeader id="sv-mc-cores" title={t("mc.c.coresTitle")} icon={Cpu} />
              {live?.per_core?.length ? (
                <div className="overflow-x-auto p-4">
                  <Bars chart="cores" className="min-w-max sm:min-w-0" items={live.per_core.map((value, index) => ({ label: t("mc.c.core", { n: index + 1 }), tick: String(index + 1), value }))} />
                </div>
              ) : live ? (
                <p className="p-4 text-sm text-ink-2">{t("mc.noCores")}</p>
              ) : (
                waiting
              )}
            </Panel>
          </div>
        ) : view === "memory" ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            {readings ? strip([{ ...readings.memory!, href: "/machine/processes" }, readings.swap!]) : pending}
            <ForecastChart
              headingId="sv-mc-mem-history"
              title={t("mc.mem.historyTitle")}
              seriesLabel={memMetric === "mem_used" ? t("mc.mem.metric.ram") : t("mc.mem.metric.swap")}
              metric={memMetric}
              period={period}
              onPeriodChange={setPeriod}
              format={memTotal ? "percent" : "bytes"}
              scaleTotal={memTotal}
              liveValue={liveMemValue}
              style={enter(2)}
              className="enter-rise"
              controls={
                <Segmented
                  label={t("mc.mem.historyTitle")}
                  value={memMetric}
                  onChange={(value) => setMemMetric(value as MemMetric)}
                  options={[
                    { value: "mem_used", label: t("mc.mem.metric.ram"), icon: conceptIcon("memory") },
                    { value: "swap_used", label: t("mc.mem.metric.swap"), icon: conceptIcon("swap") },
                  ]}
                />
              }
            />
          </div>
        ) : view === "storage" || view === "disk" ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            <ForecastChart
              headingId="sv-mc-disk-history"
              title={t("mc.disk.historyTitle")}
              seriesLabel={activeMount ? `${t("view.machine.storage")} ${activeMount.mount}` : t("view.machine.storage")}
              metric={activeMount ? `disk_used:${activeMount.mount}` : undefined}
              period={period}
              onPeriodChange={setPeriod}
              format={activeMount?.size ? "percent" : "bytes"}
              scaleTotal={activeMount?.size}
              liveValue={activeMount?.percent}
              showDiskEta
              style={enter(1)}
              className="enter-rise"
              controls={
                mounts.length > 1 ? (
                  <Segmented
                    label={t("mc.disk.mountLabel")}
                    value={activeMount?.mount ?? ""}
                    onChange={(value) => setSelectedMount(value)}
                    options={mounts.slice(0, 6).map((m) => ({ value: m.mount, label: m.mount }))}
                  />
                ) : undefined
              }
            />
            <div style={enter(2)} className="enter-rise grid gap-gutter 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <Panel aria-labelledby="sv-mc-storage">
                <PanelHeader id="sv-mc-storage" title={t("mc.c.storage")} icon={HardDrive} />
                <DataGrid flush label={t("mc.c.storage")} columns={storage} rows={info?.disks ?? []} rowId={(disk) => disk.mount} />
              </Panel>
              <Panel aria-labelledby="sv-mc-io">
                <PanelHeader id="sv-mc-io" title={t("mc.c.ioTitle")} icon={ArrowDownUp} />
                {live?.disks.length ? <DataGrid flush label={t("mc.disks")} columns={io} rows={live.disks} rowId={(entry) => entry.name} /> : live ? <p className="p-4 text-sm text-ink-2">{t("mc.noDisks")}</p> : waiting}
              </Panel>
            </div>
          </div>
        ) : view === "network" ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            <ForecastChart
              headingId="sv-mc-net-history"
              title={t("mc.net.historyTitle")}
              seriesLabel={activeIface ? `${activeIface} · ${netMetric === "net_rx" ? t("mc.net.metric.rx") : t("mc.net.metric.tx")}` : t("mc.network")}
              metric={activeIface ? `${netMetric}:${activeIface}` : undefined}
              period={period}
              onPeriodChange={setPeriod}
              format="rate"
              liveValue={liveIface ? (netMetric === "net_rx" ? liveIface.rx_per_sec : liveIface.tx_per_sec) : undefined}
              style={enter(1)}
              className="enter-rise"
              controls={
                <div className="flex flex-wrap items-center gap-2">
                  {ifaces.length > 1 ? (
                    <Segmented
                      label={t("mc.net.ifaceLabel")}
                      value={activeIface ?? ""}
                      onChange={(value) => setSelectedIface(value)}
                      options={ifaces.slice(0, 5).map((name) => ({ value: name, label: name }))}
                    />
                  ) : null}
                  <Segmented
                    label={t("mc.net.historyTitle")}
                    value={netMetric}
                    onChange={(value) => setNetMetric(value as NetMetric)}
                    options={[
                      { value: "net_rx", label: t("mc.net.metric.rx") },
                      { value: "net_tx", label: t("mc.net.metric.tx") },
                    ]}
                  />
                </div>
              }
            />
            <div style={enter(2)} className="enter-rise grid gap-gutter 2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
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
          </div>
        ) : view === "containers" ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            {items.data && !items.data.docker_enabled ? (
              <Panel aria-labelledby="sv-mc-ct-off" style={enter(1)} className="enter-rise">
                <PanelHeader id="sv-mc-ct-off" title={t("mc.ct.historyTitle")} icon={Container} />
                <div className="p-6">
                  <EmptyState
                    framed={false}
                    icon={Container}
                    title={t("mc.ct.disabledTitle")}
                    reason={t("mc.ct.disabledReason")}
                    action={
                      <button
                        type="button"
                        onClick={() => navigate("/settings")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent-fill px-3.5 text-sm font-semibold text-accent-ink"
                      >
                        {(() => {
                          const SettingsIcon = conceptIcon("settings");
                          return <SettingsIcon size={15} aria-hidden="true" />;
                        })()}
                        {t("mc.ct.openSettings")}
                      </button>
                    }
                  />
                </div>
              </Panel>
            ) : containers.length === 0 ? (
              <Panel aria-labelledby="sv-mc-ct-empty" style={enter(1)} className="enter-rise">
                <PanelHeader id="sv-mc-ct-empty" title={t("mc.ct.historyTitle")} icon={Container} />
                <div className="p-6">
                  <EmptyState framed={false} icon={Container} title={t("mc.ct.emptyTitle")} reason={t("mc.ct.emptyReason")} />
                </div>
              </Panel>
            ) : (
              <>
                <ForecastChart
                  headingId="sv-mc-ct-history"
                  title={t("mc.ct.historyTitle")}
                  seriesLabel={activeContainer ? `${activeContainer.name} · ${containerMetric === "container_cpu" ? t("mc.ct.metric.cpu") : t("mc.ct.metric.mem")}` : t("view.machine.containers")}
                  metric={activeContainer ? `${containerMetric}:${activeContainer.name}` : undefined}
                  period={period}
                  onPeriodChange={setPeriod}
                  format={containerMetric === "container_cpu" ? "percent" : "bytes"}
                  liveValue={activeContainer ? (containerMetric === "container_cpu" ? activeContainer.cpu_pct : activeContainer.mem_used) : undefined}
                  style={enter(1)}
                  className="enter-rise"
                  controls={
                    <div className="flex flex-wrap items-center gap-2">
                      {containers.length > 1 ? (
                        <Segmented
                          label={t("mc.ct.selectLabel")}
                          value={activeContainer?.name ?? ""}
                          onChange={(value) => setSelectedContainer(value)}
                          options={containers.slice(0, 5).map((c) => ({ value: c.name, label: c.name }))}
                        />
                      ) : null}
                      <Segmented
                        label={t("mc.ct.historyTitle")}
                        value={containerMetric}
                        onChange={(value) => setContainerMetric(value as ContainerMetric)}
                        options={[
                          { value: "container_cpu", label: t("mc.ct.metric.cpu") },
                          { value: "container_mem", label: t("mc.ct.metric.mem") },
                        ]}
                      />
                    </div>
                  }
                />
                <Panel aria-labelledby="sv-mc-ct-list" style={enter(2)} className="enter-rise h-auto">
                  <PanelHeader id="sv-mc-ct-list" title={t("mc.ct.listTitle")} icon={Container} />
                  <DataGrid flush label={t("mc.ct.listTitle")} columns={containerColumns} rows={containers} rowId={(c) => c.name} />
                </Panel>
              </>
            )}
          </div>
        ) : view === "processes" ? (
          <Panel aria-labelledby="sv-mc-proc" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-mc-proc" title={t("mc.processes")} icon={ListOrdered} />
            {live?.processes?.length ? <DataGrid flush label={t("mc.processes")} columns={processes} rows={live.processes} rowId={(entry) => String(entry.pid)} /> : live ? <p className="p-4 text-sm text-ink-2">{t("mc.noProcesses")}</p> : waiting}
          </Panel>
        ) : (
          <>
            {readings
              ? strip(
                  Object.values({
                    ...readings,
                    cpu: { ...readings.cpu!, href: "/machine/cpu" },
                    load: { ...readings.load!, href: "/machine/cpu" },
                    memory: { ...readings.memory!, href: "/machine/memory" },
                    swap: { ...readings.swap!, href: "/machine/memory" },
                  }),
                )
              : pending}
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
