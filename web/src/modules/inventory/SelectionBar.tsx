/**
 * Batch bar of the Inventory (spec 0042, FR-004): how many items are marked,
 * one button per action with how many of the marked items it reaches, the
 * reason of a button that reaches none, and Clear selection. Each action
 * runs only over the marked items its status allows, through the operation
 * dialog of the page.
 */
import { useId } from "react";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { allows, VERBS, type Verb } from "./model.ts";

interface SelectionBarProps {
  /** Every item of the inventory that is marked. */
  marked: readonly InventoryItem[];
  onAction(verb: Verb, ids: string[]): void;
  onClear(): void;
}

const VARIANT = { install: "primary", update: "outline", remove: "danger" } as const;
const ICON = { install: conceptIcon("install"), update: conceptIcon("update"), remove: conceptIcon("remove") } as const;
const ClearIcon = conceptIcon("clear");
const ChecklistIcon = conceptIcon("checklist");

export function SelectionBar({ marked, onAction, onClear }: SelectionBarProps) {
  const { t } = useI18n();
  const id = useId();
  const reach = VERBS.map((verb) => ({ verb, ids: marked.filter((item) => allows(verb, item)).map((item) => item.id) }));
  const off = reach.filter((entry) => !entry.ids.length);
  return (
    <div role="region" aria-label={t("inv.selection")} className="row-in sticky top-[calc(var(--topbar)+0.5rem)] z-200 flex flex-col gap-2 rounded-lg border border-accent bg-raised px-3 py-2 shadow-overlay">
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto flex items-center gap-1.5 text-sm font-medium">
          <ChecklistIcon size={15} aria-hidden="true" className="shrink-0 text-accent" />
          {t(marked.length === 1 ? "batch.markedOne" : "batch.markedMany", { n: marked.length })}
        </p>
        {reach.map(({ verb, ids }) => {
          const Icon = ICON[verb];
          return (
          <Button
            key={verb}
            variant={VARIANT[verb]}
            disabled={!ids.length}
            aria-describedby={ids.length ? undefined : `${id}-${verb}`}
            className="disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => onAction(verb, ids)}
          >
            <Icon size={16} aria-hidden="true" />
            {ids.length ? `${t(`btn.${verb}`)} (${ids.length})` : t(`btn.${verb}`)}
          </Button>
          );
        })}
        <Button variant="ghost" onClick={onClear}>
          <ClearIcon size={16} aria-hidden="true" />
          {t("batch.clear")}
        </Button>
      </div>
      {off.length ? (
        <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ink-2">
          {off.map(({ verb }) => (
            <span key={verb} id={`${id}-${verb}`}>
              {t(`batch.none.${verb}`)}
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
