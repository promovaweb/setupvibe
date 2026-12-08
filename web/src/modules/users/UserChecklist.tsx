/**
 * Checklist of the working user (spec 0034, FR-003): the same entries as the
 * User screen of the TUI, in the chosen language, each with its state as
 * symbol and word. The texts come from the `checklist.*` keys generated from
 * the table of the TUI.
 */
import { Check, UserCheck } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ChecklistEntry } from "../../lib/types.ts";

export function UserChecklist({ entries, pending }: { entries: readonly ChecklistEntry[]; pending: number }) {
  const { t } = useI18n();
  const text = (value: string) => {
    const translated = t(`checklist.${value}`);
    return translated === `checklist.${value}` ? value : translated;
  };
  return (
    // As tall as the accounts beside it, up to the height of the window: beside a long list it stops there and follows the reading.
    <Panel aria-labelledby="sv-checklist" className="xl:sticky xl:top-[calc(var(--topbar)+var(--spacing-section))] xl:max-h-[calc(100dvh-var(--topbar)-var(--spacing-section)*2)] xl:overflow-y-auto">
      <PanelHeader id="sv-checklist" title={t("users.checklist")} icon={UserCheck}>
        <StatusBadge tone={pending ? "warn" : "ok"}>{pending ? t(pending === 1 ? "users.pendingOne" : "users.pendingMany", { n: pending }) : t("user.allGood")}</StatusBadge>
      </PanelHeader>
      {entries.length ? (
        <div className="px-4 pt-4">
          {/* How much of the checklist is right: a count of the lines below. */}
          <MeterRow label={t("users.progress")} value={t("users.progressOf", { n: entries.filter((entry) => entry.ok).length, m: entries.length })} percent={(entries.filter((entry) => entry.ok).length / entries.length) * 100} tone={pending ? "warn" : "ok"} />
        </div>
      ) : null}
      <ul className="grid gap-x-8 gap-y-3 p-4 sm:grid-cols-2 xl:grid-cols-1">
        {entries.map((entry) => (
          <li key={entry.label} className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center justify-between gap-3">
              <span className="min-w-0 font-medium break-words">{text(entry.label)}</span>
              {/* The header of the card says how many are pending: a line in order takes a check, and only what is pending takes the pill. */}
              {entry.ok ? (
                <span className="flex shrink-0 items-center text-ok">
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                  <span className="sr-only">{t("users.ok")}</span>
                </span>
              ) : (
                <StatusBadge tone="warn">{t("users.pending")}</StatusBadge>
              )}
            </span>
            <span className="text-sm break-words text-ink-2">{text(entry.detail)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
