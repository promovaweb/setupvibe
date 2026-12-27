/**
 * The guests that use the most of a node in the period (spec 0107, T029): a
 * grid whose whole row opens the guest and, under 40rem, a list of cards with
 * the same link. The measure is its own choice, in the address (`metric`).
 */
import { useMemo, useState } from "react";
import { MonitorOff } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { ErrorNote, Panel, PanelHeader, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { seriesValue } from "../../components/viz/TimeSeries.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxConsolidation, ProxmoxTimeframe, ProxmoxTopConsumer, ProxmoxTopMetric } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { metricFailure, metricWarning, type ReadMetrics } from "./metrics.ts";
import { guestHref } from "./model.ts";

const METRICS = ["cpu", "memory", "network", "disk-io"] as const satisfies readonly ProxmoxTopMetric[];
const LIMIT = 8;

export function TopConsumers({ connection, node, timeframe, cf, load, className }: { connection: string; node: string; timeframe: ProxmoxTimeframe; cf: ProxmoxConsolidation; load: ReadMetrics; className?: string }) {
  const { t, language } = useI18n();
  const url = useUrlState();
  const phone = usePhone();
  const metric = METRICS.find((name) => name === url.get("metric")) ?? "cpu";
  const [failure, setFailure] = useState<unknown>();
  const resource = useResource(async () => {
    try {
      return await load(connection, "top", { node, metric, timeframe, by: cf, limit: LIMIT });
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, node, metric, timeframe, cf]);
  const top = resource.data?.top;
  const title = t("pve.mt.topOf", { name: node });

  const columns = useMemo<GridColumn<ProxmoxTopConsumer>[]>(() => {
    if (!top) return [];
    const highest = Math.max(...top.consumers.map((row) => row[top.by]), 0) || 1;
    // A share of its own size when there is one; the network and the disk compare with the first of the list.
    const part = (row: ProxmoxTopConsumer) => (top.unit === "ratio" ? row[top.by] * 100 : row.percent ? row.percent[top.by] : (row[top.by] / highest) * 100);
    const figure = (row: ProxmoxTopConsumer, by: ProxmoxConsolidation) => (
      <span className="flex flex-col items-end gap-1">
        <span className="num">{seriesValue(row[by], top.unit, language)}</span>
        {by === top.by ? (
          <span aria-hidden="true" className="h-1 w-20 overflow-hidden rounded-full bg-well">
            <span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.min(100, part(row))}%` }} />
          </span>
        ) : null}
      </span>
    );
    return [
      { id: "vmid", header: "ID", accessorKey: "vmid", cell: (cell) => <span className="num">{cell.row.original.vmid}</span> },
      { id: "name", header: t("pve.f.name"), accessorKey: "name", grow: true },
      { id: "average", header: t("pve.mt.average"), accessorKey: "average", numeric: true, cell: (cell) => figure(cell.row.original, "average") },
      { id: "max", header: t("pve.mt.max"), accessorKey: "max", numeric: true, cell: (cell) => figure(cell.row.original, "max") },
    ];
  }, [top, t, language]);

  const id = `sv-pve-top-${connection}-${node}`;
  return (
    <Panel aria-labelledby={id} className={className}>
      <PanelHeader id={id} title={t("pve.mt.top")} icon={conceptIcon("processes")}>
        <Segmented label={t("pve.mt.topMetric")} value={metric} options={METRICS.map((value) => ({ value, label: t(`pve.mt.${value}`) }))} onChange={(next) => url.set({ metric: next === "cpu" ? null : next }, { replace: true })} />
      </PanelHeader>
      {resource.failed ? (
        <ErrorNote {...metricFailure(failure, { need: "VM.Audit", path: "/vms", node }, t)} retryLabel={t("app.retry")} onRetry={resource.reload} className="p-4" />
      ) : !top ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait flex flex-col gap-3 p-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
      ) : (
        <div aria-busy={resource.loading || undefined} className={resource.loading ? "pt-3 opacity-60" : "pt-3"}>
          {!top.consumers.length ? (
            <EmptyNote framed={false} className="p-4" icon={MonitorOff} title={t("pve.mt.topEmpty")} body={t("pve.mt.topEmptyBody")} />
          ) : phone ? (
            <ul aria-label={title} className="flex flex-col border-t border-rule">
              {top.consumers.map((row) => (
                <li key={row.vmid} className="relative flex flex-col gap-1 border-b border-rule px-4 py-3 last:border-b-0">
                  <Link href={guestHref(connection, row.vmid)} className="font-medium break-words text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                    {row.name} <span className="num text-sm font-normal text-ink-2">{row.vmid}</span>
                  </Link>
                  <Meta
                    className="text-sm text-ink-2"
                    items={(["average", "max"] as const).map((by) => (
                      <>
                        {t(`pve.mt.s.${by}`)} <span className="num text-ink">{seriesValue(row[by], top.unit, language)}</span>
                      </>
                    ))}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <DataGrid flush label={title} columns={columns} rows={top.consumers} rowId={(row) => String(row.vmid)} href={(row) => guestHref(connection, row.vmid)} link="name" />
          )}
          {top.warnings.length ? (
            <div className="flex flex-col gap-1 border-t border-rule px-4 py-3 text-sm text-ink-2">
              {top.warnings.map((text) => (
                <p key={text}>{metricWarning(text, t)}</p>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </Panel>
  );
}
