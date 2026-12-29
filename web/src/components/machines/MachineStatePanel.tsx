/**
 * Last saved status panel for one managed SSH machine (spec 0118, T058, AC-036).
 *
 * Displays system info, uptime, CPU/memory/disk meters, pending updates,
 * Docker/Swarm and Tailscale state using `Facts` and `MeterRow`.
 */
import { Activity, TriangleAlert } from "lucide-react";
import { Facts } from "../data/DetailPanel.tsx";
import { EmptyNote } from "../state/RegionState.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Panel, PanelHeader, toneOf } from "../ui/misc.tsx";
import { MeterRow } from "../viz/MeterRow.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedMachine } from "../../lib/types.ts";
import { formatGbFromKb, formatUptime, machineStateBadge, percentUsed } from "../../modules/machines/model.ts";
import "../../modules/machines/messages.ts";

export interface MachineStatePanelProps {
  machine: ManagedMachine;
}

export function MachineStatePanel({ machine }: MachineStatePanelProps) {
  const { t, language } = useI18n();
  const state = machine.lastState;
  const badge = machineStateBadge(machine);

  if (!state) {
    return (
      <Panel aria-labelledby="sv-mach-state-panel">
        <PanelHeader id="sv-mach-state-panel" title={t("mach.detail.stateTitle")} icon={Activity} />
        <div className="p-4">
          <EmptyNote
            framed={false}
            icon={Activity}
            title={t("mach.detail.noStateTitle")}
            body={t("mach.detail.noStateBody")}
          />
        </div>
      </Panel>
    );
  }

  const memUsedKb = state.memory ? Math.max(0, state.memory.totalKb - state.memory.availableKb) : null;
  const memPct = state.memory && memUsedKb !== null ? percentUsed(memUsedKb, state.memory.totalKb) : null;
  const diskPct = state.disk ? percentUsed(state.disk.usedKb, state.disk.totalKb) : null;
  const cpuLoadPct =
    state.cpu?.cores && state.cpu.load?.[0] !== undefined
      ? Math.max(0, Math.min(100, Math.round((state.cpu.load[0] / state.cpu.cores) * 100)))
      : null;

  const rows: Array<readonly [string, React.ReactNode]> = [
    [
      t("mach.detail.lastCheck"),
      machine.lastCheckedAt ? dateTime(machine.lastCheckedAt, language) : t("mach.state.never"),
    ],
  ];
  if (state.system?.name || state.system?.id) {
    rows.push([
      t("mach.detail.system"),
      state.system.name ?? [state.system.id, state.system.version].filter(Boolean).join(" "),
    ]);
  }
  if (state.kernel) rows.push([t("mach.detail.kernel"), <span className="font-mono">{state.kernel}</span>]);
  if (state.uptimeSeconds !== null && state.uptimeSeconds !== undefined) {
    rows.push([t("mach.detail.uptime"), <span className="font-mono">{formatUptime(state.uptimeSeconds)}</span>]);
  }
  if (state.updates !== null && state.updates !== undefined) {
    rows.push([t("mach.detail.updates"), <span className="font-mono">{String(state.updates)}</span>]);
  }
  if (state.docker) {
    rows.push([
      t("mach.detail.docker"),
      state.docker.installed ? state.docker.version || "Docker" : "—",
    ]);
  }
  if (state.swarm && state.swarm !== "inactive") {
    rows.push([t("mach.detail.swarm"), <span className="font-mono">{state.swarm}</span>]);
  }
  if (state.tailscale) {
    rows.push([
      t("mach.detail.tailscale"),
      <span className="font-mono">
        {state.tailscale.installed
          ? [state.tailscale.state, state.tailscale.ips[0]].filter(Boolean).join(" · ")
          : "—"}
      </span>,
    ]);
  }

  return (
    <Panel aria-labelledby="sv-mach-state-panel">
      <PanelHeader id="sv-mach-state-panel" title={t("mach.detail.stateTitle")} icon={Activity} />
      <div className="flex flex-col gap-4 p-4">
        <div>
          <StatusBadge tone={badge.tone}>{t(badge.key)}</StatusBadge>
        </div>
        {state.status !== "up" && (state.message || state.hint) ? (
          <Alert variant="warning" role="alert">
            <AlertDescription className="flex items-start gap-2">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <div className="flex min-w-0 flex-col gap-1">
                {state.message ? <span className="font-medium text-ink">{state.message}</span> : null}
                {state.hint ? <span className="text-sm text-ink-2">{state.hint}</span> : null}
              </div>
            </AlertDescription>
          </Alert>
        ) : null}

        <Facts columns rows={rows} />

        {cpuLoadPct !== null || memPct !== null || diskPct !== null ? (
          <div className="flex flex-col gap-3 border-t border-rule pt-4">
            {cpuLoadPct !== null && state.cpu ? (
              <MeterRow
                label={t("mach.detail.cpu")}
                meterLabel={t("mach.detail.cpu")}
                value={`${state.cpu.cores} vCPU · ${state.cpu.load?.join(" ")}`}
                percent={cpuLoadPct}
                tone={toneOf(cpuLoadPct)}
              />
            ) : null}
            {memPct !== null && state.memory && memUsedKb !== null ? (
              <MeterRow
                label={t("mach.detail.memory")}
                meterLabel={t("mach.detail.memory")}
                value={`${formatGbFromKb(memUsedKb)} / ${formatGbFromKb(state.memory.totalKb)}`}
                percent={memPct}
                tone={toneOf(memPct)}
              />
            ) : null}
            {diskPct !== null && state.disk ? (
              <MeterRow
                label={t("mach.detail.disk")}
                meterLabel={t("mach.detail.disk")}
                value={`${formatGbFromKb(state.disk.usedKb)} / ${formatGbFromKb(state.disk.totalKb)}`}
                percent={diskPct}
                tone={toneOf(diskPct)}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}
