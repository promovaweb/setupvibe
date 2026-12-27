/**
 * The use of one VM or container over time (spec 0107, T030): processor,
 * memory, network and disk. A guest that is off has no history of that time:
 * the section says so once, in the place of four empty charts.
 */
import { useState } from "react";
import { PowerOff, WifiOff } from "lucide-react";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { HeaderIcon, PANEL_TITLE } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxGuest, ProxmoxMetricName } from "../../lib/types.ts";
import { HistoryControls, MetricCard } from "./MetricChart.tsx";
import { useHistoryChoice, type ReadMetrics } from "./metrics.ts";

const CHARTS: ReadonlyArray<{ id: string; icon: string; lines: ReadonlyArray<readonly [ProxmoxMetricName, string]> }> = [
  { id: "cpu", icon: "cpu", lines: [["cpu", "use"]] },
  { id: "memory", icon: "memory", lines: [["memory", "use"]] },
  { id: "network", icon: "network", lines: [["net-in", "in"], ["net-out", "out"]] },
  { id: "disk", icon: "disk", lines: [["disk-read", "read"], ["disk-write", "write"]] },
];

interface GuestHistoryProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "node" | "status" | "template">;
  /** Changes each time the page is read again. */
  turn?: number;
  load?: ReadMetrics;
}

export function GuestHistory({ connection, guest, turn = 0, load = api.proxmoxMetrics }: GuestHistoryProps) {
  const { t } = useI18n();
  const choice = useHistoryChoice();
  const [empty, setEmpty] = useState<Record<string, boolean | undefined>>({});
  // A template never ran.
  if (guest.template) return null;
  const off = guest.status === "stopped";
  const nothing = off && CHARTS.every(({ id }) => empty[id]);
  const unknown = guest.status === "unknown";
  return (
    <section aria-labelledby="sv-pve-history" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex min-w-0 items-center gap-2">
          <HeaderIcon icon={conceptIcon("history")} />
          <h2 id="sv-pve-history" className={PANEL_TITLE}>
            {t("pve.mt.title")}
          </h2>
        </div>
        {unknown ? null : <HistoryControls {...choice} />}
      </div>
      {unknown ? (
        <EmptyNote icon={WifiOff} title={t("pve.mt.noAnswer", { name: guest.node })} body={t("pve.mt.unknownBody")} className="max-w-none" />
      ) : (
        <>
          {nothing ? <EmptyNote icon={PowerOff} title={t("pve.mt.offAll")} body={t("pve.mt.offAllBody")} className="max-w-none" /> : off ? <p className="text-sm text-ink-2">{t("pve.mt.isOff")}</p> : null}
          {/* The charts stay on the page, hidden: another period may have data. */}
          <div hidden={nothing} className="grid min-w-0 gap-gutter lg:grid-cols-2">
            {CHARTS.map(({ id, icon, lines }) => (
              <MetricCard
                key={id}
                name={t(`pve.mt.${id}`)}
                icon={conceptIcon(icon)}
                lines={lines.map(([metric, label]) => ({ metric, label: t(`pve.mt.l.${label}`) }))}
                timeframe={choice.timeframe}
                cf={choice.cf}
                turn={`${connection}/${guest.vmid}/${turn}`}
                need={{ need: "VM.Audit", path: `/vms/${guest.vmid}`, node: guest.node }}
                read={(params) => load(connection, "guest", { vmid: guest.vmid, ...params })}
                onEmpty={(next) => next !== undefined && setEmpty((current) => (current[id] === next ? current : { ...current, [id]: next }))}
                className="min-w-0"
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
