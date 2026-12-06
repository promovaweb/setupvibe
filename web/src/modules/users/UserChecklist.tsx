/**
 * Checklist of the working user (spec 0034, FR-003): the same entries as the
 * User screen of the TUI, in the chosen language, each with its state as
 * symbol and word. The texts come from the `checklist.*` keys generated from
 * the table of the TUI.
 */
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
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
    <Panel aria-labelledby="sv-checklist">
      <PanelHeader id="sv-checklist" title={t("users.checklist")}>
        <StatusBadge tone={pending ? "warn" : "ok"}>{pending ? t(pending === 1 ? "users.pendingOne" : "users.pendingMany", { n: pending }) : t("user.allGood")}</StatusBadge>
      </PanelHeader>
      <ul className="grid gap-x-8 gap-y-2 p-4 sm:grid-cols-2 xl:grid-cols-3">
        {entries.map((entry) => (
          <li key={entry.label} className="flex min-w-0 flex-col">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-words">{text(entry.label)}</span>
              <StatusBadge tone={entry.ok ? "ok" : "warn"}>{t(entry.ok ? "users.ok" : "users.pending")}</StatusBadge>
            </span>
            <span className="text-sm break-words text-ink-2">{text(entry.detail)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
