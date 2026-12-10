/**
 * What each status of the inventory means, with the next step for the
 * person (spec 0033, PR-011; one summary in spec 0045, FR-004 and FR-006).
 *
 * The counts of each status are said once, by the distribution of the
 * summary card. The explanations live in the same card, closed until the
 * person asks for them with one click: the toggle sits in the header of the
 * card and the choice is kept in the browser. The line that says how to act
 * on the list opens with them.
 */
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { readStored, writeStored } from "../../lib/theme.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { legendOf, toneOf } from "./model.ts";

const STORE_KEY = "sv.inv.legend";
const LegendIcon = conceptIcon("legend");

/** Open or closed, as the person left it; closed until chosen. */
export function useLegend(): [open: boolean, toggle: () => void] {
  const [open, setOpen] = useState(() => readStored(STORE_KEY) === "open");
  const toggle = () => {
    writeStored(STORE_KEY, open ? "closed" : "open");
    setOpen(!open);
  };
  return [open, toggle];
}

/** The control that opens the explanations, for the header of the summary card. */
export function LegendToggle({ open, controls, onToggle }: { open: boolean; controls: string; onToggle(): void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className="inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-sm font-medium text-ink-2 outline-2 outline-offset-2 outline-transparent motion-safe:transition-colors motion-safe:duration-(--dur-micro) pointer-coarse:h-11 hover:bg-well hover:text-ink active:bg-paper-2 focus-visible:outline-focus"
    >
      <LegendIcon size={15} aria-hidden="true" className="shrink-0 text-muted" />
      {t("guide.legend")}
      <ChevronDown size={16} aria-hidden="true" className={cn("shrink-0 motion-safe:transition-transform motion-safe:duration-(--dur-short)", open && "rotate-180")} />
    </button>
  );
}

/** The explanations themselves: one entry per status present in the scope, and how to act on the list. */
export function StatusLegend({ items, id, open, className }: { items: readonly InventoryItem[]; id: string; open: boolean; className?: string }) {
  const { t } = useI18n();
  return (
    <div data-legend="" id={id} hidden={!open} className={cn("flex flex-col gap-3 px-4 pb-4", className)}>
      <p className="measure text-sm text-ink-2">{t("guide.howTo")}</p>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-4">
        {legendOf(items).map(({ status }) => (
          <div key={status} data-status={status} className="flex min-w-0 flex-col items-start gap-1">
            <dt>
              <StatusBadge tone={toneOf(status)}>{t(`status.${status}`)}</StatusBadge>
            </dt>
            <dd className="text-sm text-ink-2">{t(`legend.${status}`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
