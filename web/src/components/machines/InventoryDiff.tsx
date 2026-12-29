/**
 * Ansible inventory export diff preview (spec 0119, T045, AC-027).
 *
 * Displays per-machine inventory status (add, update, unchanged, conflict,
 * existing-address), warnings, and the unified file diff with Copy before
 * the operator confirms writing.
 */
import { useEffect, useState } from "react";
import { Check, Copy, FileDiff, ListChecks, TriangleAlert } from "lucide-react";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../ui/alert.tsx";
import { Button } from "../ui/button.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineInventoryPlanData } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface InventoryDiffProps {
  plan: MachineInventoryPlanData;
}

const ENTRY_TONE = {
  add: "ok",
  update: "ok",
  unchanged: "off",
  conflict: "warn",
  "existing-address": "warn",
} as const;

export function InventoryDiff({ plan }: InventoryDiffProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copyDiff = async () => {
    if (!plan.diff) return;
    try {
      await navigator.clipboard.writeText(plan.diff);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      {plan.warnings.length > 0 ? (
        <Alert variant="warning" role="alert">
          <AlertDescription className="flex items-start gap-2">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
            <ul className="flex flex-col gap-1">
              {plan.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      <Panel aria-labelledby="sv-mach-inv-entries">
        <PanelHeader id="sv-mach-inv-entries" title={t("mach.inv.entriesTitle")} icon={ListChecks} />
        <ul className="flex flex-col divide-y divide-rule">
          {plan.entries.map((entry) => (
            <li key={entry.machine} className="flex flex-col gap-1.5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-sm font-semibold text-ink">{entry.machine}</span>
                  <span className="ml-2 font-mono text-xs text-muted">
                    {entry.user}@{entry.address}:{entry.port}
                  </span>
                </div>
                <StatusBadge tone={ENTRY_TONE[entry.status]}>
                  {t(`mach.inv.status.${entry.status}`)}
                </StatusBadge>
              </div>
              <p className="text-sm text-ink-2">{entry.message}</p>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel aria-labelledby="sv-mach-inv-diff">
        <PanelHeader
          id="sv-mach-inv-diff"
          title={`${t("mach.inv.diffTitle")} (${plan.project} / ${plan.environment} / ${plan.group})`}
          icon={FileDiff}
        >
          {plan.diff ? (
            <Button type="button" variant="outline" onClick={() => void copyDiff()}>
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {t(copied ? "op.copiedShort" : "op.copy")}
            </Button>
          ) : null}
        </PanelHeader>
        <div className="p-4">
          {plan.diff ? (
            <pre className="overflow-x-auto rounded-md border border-rule bg-well p-3 font-mono text-xs leading-relaxed text-ink">
              {plan.diff}
            </pre>
          ) : (
            <p className="text-sm text-ink-2">{t("mach.inv.noChanges")}</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
