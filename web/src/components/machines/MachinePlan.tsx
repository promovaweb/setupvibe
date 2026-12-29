/**
 * Per-machine plan and execution result panel (spec 0118, T059, AC-037).
 *
 * Shows each machine's planned action, system, method, sudo mode, and final
 * outcome independently so a refusal or failure on one machine never hides
 * the others. Displays a CLI command card when a machine requires terminal
 * sudo confirmation.
 */
import { ListChecks, ShieldCheck, Terminal } from "lucide-react";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { CopyCommand } from "../ui/copy.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineInstallPlanData, MachineInstallResultEntry } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface MachinePlanProps {
  plan: MachineInstallPlanData;
  results?: MachineInstallResultEntry[];
}

const ACTION_TONE = {
  install: "ok",
  enter: "ok",
  skip: "off",
  refuse: "warn",
} as const;

const RESULT_TONE = {
  connected: "ok",
  skipped: "off",
  refused: "warn",
  failed: "error",
  cancelled: "off",
} as const;

export function MachinePlan({ plan, results }: MachinePlanProps) {
  const { t } = useI18n();
  const byName = new Map((results ?? []).map((r) => [r.machine, r]));

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      <Panel aria-labelledby="sv-mach-plan-list">
        <PanelHeader id="sv-mach-plan-list" title={t("mach.ts.title")} icon={ListChecks} />
        <ul className="flex flex-col divide-y divide-rule">
          {plan.machines.map((entry) => {
            const res = byName.get(entry.machine);
            const showCli = (entry.reason === "sudo" || entry.sudo === "password" || res?.reason === "sudo") && (res?.hint || entry.hint);
            return (
              <li key={entry.machine} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-sm font-semibold text-ink">{entry.machine}</span>
                    <span className="ml-2 font-mono text-xs text-muted">{entry.address}</span>
                  </div>
                  {res ? (
                    <StatusBadge tone={RESULT_TONE[res.status]}>{t(`mach.ts.res.${res.status}`)}</StatusBadge>
                  ) : (
                    <StatusBadge tone={ACTION_TONE[entry.action]}>{t(`mach.ts.action.${entry.action}`)}</StatusBadge>
                  )}
                </div>

                <p className="text-sm text-ink-2">{res ? res.message : entry.message}</p>

                <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                  {entry.system ? (
                    <div>
                      <dt className="text-muted">{t("mach.detail.system")}</dt>
                      <dd className="font-mono text-ink">{entry.system.name || entry.system.id}</dd>
                    </div>
                  ) : null}
                  {entry.sudo ? (
                    <div>
                      <dt className="text-muted">sudo</dt>
                      <dd className="text-ink">{t(`mach.ts.sudo.${entry.sudo}`)}</dd>
                    </div>
                  ) : null}
                  {entry.method ? (
                    <div>
                      <dt className="text-muted">APT / Tailscale</dt>
                      <dd className="break-words text-ink">{entry.method}</dd>
                    </div>
                  ) : null}
                </dl>

                {showCli ? (
                  <div className="flex flex-col gap-2 rounded-md border border-rule bg-well p-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-ink">
                      <Terminal size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                      <span>{t("mach.ts.sudoTerminalTitle")}</span>
                    </div>
                    <p className="text-sm text-ink-2">{t("mach.ts.sudoTerminalDesc")}</p>
                    <CopyCommand command={(res?.hint || entry.hint)!} />
                  </div>
                ) : (res?.hint || entry.hint) ? (
                  <p className="font-mono text-xs text-ink-2">{res?.hint || entry.hint}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Panel>

      {plan.untouched.length > 0 ? (
        <Panel aria-labelledby="sv-mach-plan-untouched">
          <PanelHeader id="sv-mach-plan-untouched" title={t("mach.ts.untouched")} icon={ShieldCheck} />
          <ul className="flex flex-col gap-1.5 p-4 text-sm text-ink-2">
            {plan.untouched.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
