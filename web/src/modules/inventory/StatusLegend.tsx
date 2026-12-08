/**
 * Legend of the statuses of the Inventory (spec 0042, FR-002): each status
 * with the same badge as the table (symbol, colour and word), what it means
 * and what to do, and how many of the items shown have it. The five statuses a person
 * meets most are always there; graphical, system, init and unavailable only
 * when an item has them. It opens and closes by its button, and the choice
 * stays in this browser (`sv.inv.legend`). With no choice yet it starts open
 * from 40rem and closed on a phone, where it would push the table below the
 * first screen; each row already carries the same badge (Hallmark sweep of
 * spec 0042).
 */
import { BookOpen, ChevronDown } from "lucide-react";
import { HeaderIcon } from "../../components/ui/misc.tsx";
import { useId, useState } from "react";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { readStored, writeStored } from "../../lib/theme.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { legendOf, toneOf } from "./model.ts";

const STORE_KEY = "sv.inv.legend";
export function StatusLegend({ items }: { items: readonly InventoryItem[] }) {
  const { t } = useI18n();
  const id = useId();
  const [open, setOpen] = useState(() => {
    const stored = readStored(STORE_KEY);
    if (stored === "open" || stored === "closed") return stored === "open";
    return !(typeof window !== "undefined" && window.matchMedia?.("(max-width: 39.99rem)").matches);
  });
  const toggle = () => {
    writeStored(STORE_KEY, open ? "closed" : "open");
    setOpen(!open);
  };
  return (
    <section aria-label={t("guide.legend")} className="rounded-lg border border-rule bg-raised">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className="flex min-h-12 w-full items-center gap-2 rounded-lg px-4 py-2 text-left font-display text-base font-bold outline-2 -outline-offset-2 outline-transparent motion-safe:transition-colors motion-safe:duration-(--dur-micro) hover:bg-well active:bg-paper-2 focus-visible:outline-focus"
      >
        <HeaderIcon icon={BookOpen} />
        <span className="flex-1">{t("guide.legend")}</span>
        <ChevronDown size={16} aria-hidden="true" className={cn("shrink-0 text-ink-2 motion-safe:transition-transform motion-safe:duration-(--dur-short)", open && "rotate-180")} />
      </button>
      <dl id={id} hidden={!open} className="grid gap-x-8 gap-y-3 border-t border-rule px-4 py-3 sm:grid-cols-2 xl:grid-cols-3">
        {legendOf(items).map(({ status, count }) => (
          <div key={status} data-status={status} className="flex min-w-0 flex-col gap-0.5">
            <dt className="flex items-baseline gap-2 text-sm font-medium">
              <StatusBadge tone={toneOf(status)}>{t(`status.${status}`)}</StatusBadge>
              <span className="num ml-auto text-ink-2">{count}</span>
            </dt>
            <dd className="text-sm text-ink-2">{t(`legend.${status}`)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
