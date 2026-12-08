/**
 * Help of the keyboard shortcuts: the keys of the open module first, then
 * the keys that work on any screen, as the `?` help of the TUI. `[` and `]`
 * walk the views of the open module (spec 0046, FR-003).
 */
import type { NavItem } from "../../app/modules.ts";
import { Dialog } from "../ui/dialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";

interface ShortcutsDialogProps {
  items: readonly NavItem[];
  /** Id of the open module, to list its own keys first. */
  current?: string;
  onClose(): void;
}

function Keys({ rows }: { rows: ReadonlyArray<[string, string]> }) {
  return (
    <dl className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1.5">
      {rows.map(([key, action]) => (
        <div key={key} className="contents">
          <dt>
            <kbd className="num inline-flex h-6 min-w-6 items-center justify-center rounded-sm border border-rule bg-well px-1.5 text-xs font-medium">{key}</kbd>
          </dt>
          <dd className="text-ink-2">{action}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ShortcutsDialog({ items, current, onClose }: ShortcutsDialogProps) {
  const { t } = useI18n();
  const own: Array<[string, string]> = current === "dashboard" ? [["← →", t("keys.period")]] : [];
  const global: Array<[string, string]> = [
    ...items.filter((item) => item.key && item.key !== "Esc").map((item): [string, string] => [item.key, t("keys.openModule", { name: t(item.labelKey) })]),
    ["[", t("keys.prevView")],
    ["]", t("keys.nextView")],
    ["?", t("keys.help")],
    ["Esc", t("keys.escape")],
  ];
  return (
    <Dialog title={t("keys.title")} onClose={onClose} closeLabel={t("keys.close")}>
      <div className="flex flex-col gap-4">
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t("keys.module")}</h3>
          {own.length ? <Keys rows={own} /> : <p className="text-ink-2">{t("keys.none")}</p>}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t("keys.global")}</h3>
          <Keys rows={global} />
        </section>
      </div>
    </Dialog>
  );
}
