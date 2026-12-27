/**
 * The use of one node over time (spec 0107, T029): processor, memory, network,
 * load and system disk, each one its own read, and the guests that used the
 * most. The period and the kind of value go in the address and lead them all.
 */
import { enter } from "../../components/shell/PageHeader.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxMetricName } from "../../lib/types.ts";
import { HistoryControls, MetricCard } from "./MetricChart.tsx";
import { useHistoryChoice, type ReadMetrics } from "./metrics.ts";
import { TopConsumers } from "./TopConsumers.tsx";

const CHARTS: ReadonlyArray<{ id: string; icon: string; lines: ReadonlyArray<readonly [ProxmoxMetricName, string]> }> = [
  { id: "cpu", icon: "cpu", lines: [["cpu", "use"], ["iowait", "iowait"]] },
  { id: "memory", icon: "memory", lines: [["memory", "use"]] },
  { id: "network", icon: "network", lines: [["net-in", "in"], ["net-out", "out"]] },
  { id: "load", icon: "load", lines: [["load", "load"]] },
  { id: "rootfs", icon: "disk", lines: [["rootfs", "use"]] },
];

export function NodeHistory({ connection, node, load = api.proxmoxMetrics }: { connection: string; node: string; load?: ReadMetrics }) {
  const { t } = useI18n();
  const choice = useHistoryChoice();
  const need = { need: "Sys.Audit", path: `/nodes/${node}`, node };
  return (
    <div className="flex min-w-0 flex-col gap-gutter">
      <HistoryControls {...choice} />
      <div style={enter(2)} className="enter-rise grid min-w-0 gap-gutter xl:grid-cols-2">
        {CHARTS.map(({ id, icon, lines }) => (
          <MetricCard key={id} name={t(`pve.mt.${id}`)} icon={conceptIcon(icon)} lines={lines.map(([metric, label]) => ({ metric, label: t(`pve.mt.l.${label}`) }))} timeframe={choice.timeframe} cf={choice.cf} turn={`${connection}/${node}`} need={need} read={(params) => load(connection, "node", { node, ...params })} className="min-w-0" />
        ))}
        <TopConsumers connection={connection} node={node} timeframe={choice.timeframe} cf={choice.cf} load={load} className="min-w-0" />
      </div>
    </div>
  );
}
