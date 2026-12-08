/**
 * Buttons at the end of a row of the Inventory (spec 0042, FR-004 and
 * FR-006): the action the status allows (install, update or remove) and See
 * details, which opens the screen of the item (/inventory/:id). They sit outside the link of the row, so a click on them does not
 * open the detail; the rest of the row still does. When the column of the
 * grid is under 56rem (a phone, a window of 1366px, or the side detail open) See details keeps
 * only its icon, with the same accessible name; under a coarse pointer both
 * reach 44px; from 32rem the action buttons share one width, so the column
 * keeps a straight edge (Hallmark sweep of spec 0042). The button stays
 * neutral: the accent and the danger colour belong to the batch bar and to
 * the dialog, so a long list does not turn into a column of colour. The
 * action goes through the operation dialog of the page.
 */
import { Download, PanelRight, RefreshCw, Trash2 } from "lucide-react";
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

/** Compact height of the buttons inside a row of 40px, 44px under a coarse pointer, narrower in a narrow grid. */
const ICON = { install: Download, update: RefreshCw, remove: Trash2 } as const;
const compact = "h-8 px-3 pointer-coarse:h-11 @max-4xl:px-2 max-sm:px-1.5";

export function RowActions({ item, onAction }: RowActionsProps) {
  const { t } = useI18n();
  const verb = primaryAction(item);
  const VerbIcon = verb ? ICON[verb] : undefined;
  return (
    <div className="flex items-center justify-end gap-1.5 py-0.5 pl-1 @max-4xl:gap-0.5 @max-4xl:pl-0">
      {verb ? (
        <Button variant="outline" className={cn(compact, "min-w-19.5 @min-lg:min-w-23")} aria-label={`${t(`btn.${verb}`)} ${item.name}`} onClick={() => onAction(verb, [item.id])}>
          {VerbIcon ? <VerbIcon size={14} aria-hidden="true" className="@max-lg:hidden" /> : null}
          {t(`btn.${verb}`)}
        </Button>
      ) : null}
      <Link href={`/inventory/${encodeURIComponent(item.id)}`} aria-label={`${t("btn.details")}: ${item.name}`} className={cn(buttonVariants({ variant: "ghost" }), compact, "@max-4xl:w-8 @max-4xl:px-0 max-sm:px-0 pointer-coarse:@max-4xl:w-11 no-underline")}>
        <PanelRight size={16} aria-hidden="true" className="@4xl:hidden" />
        <span className="@max-4xl:hidden">{t("btn.details")}</span>
      </Link>
    </div>
  );
}
