/**
 * Buttons at the end of a row of the Inventory (spec 0042, FR-004 and
 * FR-006): the action the status allows (install, update or remove) and See
 * details, which opens the screen of the item (/inventory/:id). They sit outside the link of the row, so a click on them does not
 * open the detail; the rest of the row still does. Below 40rem See details
 * keeps only its icon, with the same accessible name. The button stays
 * neutral: the accent and the danger colour belong to the batch bar and to
 * the dialog, so a long list does not turn into a column of colour. The
 * action goes through the operation dialog of the page.
 */
import { PanelRight } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants, Button } from "../../components/ui/button.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem } from "../../lib/types.ts";
import { primaryAction, type Verb } from "./model.ts";

interface RowActionsProps {
  item: InventoryItem;
  onAction(verb: Verb, ids: string[]): void;
}

/** Compact height of the buttons inside a row of 40px, narrower on phones. */
const compact = "h-8 px-3 max-sm:px-2";

export function RowActions({ item, onAction }: RowActionsProps) {
  const { t } = useI18n();
  const verb = primaryAction(item);
  return (
    <div className="flex items-center justify-end gap-1.5 py-0.5 pl-1 max-sm:gap-0.5 max-sm:pl-0">
      {verb ? (
        <Button variant="outline" className={compact} aria-label={`${t(`btn.${verb}`)} ${item.name}`} onClick={() => onAction(verb, [item.id])}>
          {t(`btn.${verb}`)}
        </Button>
      ) : null}
      <Link href={`/inventory/${encodeURIComponent(item.id)}`} aria-label={`${t("btn.details")}: ${item.name}`} className={cn(buttonVariants({ variant: "ghost" }), compact, "max-sm:w-8 max-sm:px-0 no-underline")}>
        <PanelRight size={16} aria-hidden="true" className="sm:hidden" />
        <span className="max-sm:hidden">{t("btn.details")}</span>
      </Link>
    </div>
  );
}
