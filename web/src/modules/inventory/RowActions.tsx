/**
 * Buttons at the end of a row of the Inventory (spec 0042, FR-004 and
 * FR-006): the action of an installed item (update or remove) and See
 * details, which opens the drawer of the item (`?item=<id>`, spec 0052). They sit outside the link of the row, so a click on them does not
 * open the detail; the rest of the row still does. When the column of the
 * grid is under 56rem (a phone, a window of 1366px, or the side detail open) See details keeps
 * only its icon, with the same accessible name; under a coarse pointer both
 * reach 44px; from 32rem the action buttons share one width, so the column
 * keeps a straight edge (Hallmark sweep of spec 0042). The button stays
 * neutral: the accent and the danger colour belong to the batch bar and to
 * the dialog, so a long list does not turn into a column of colour. The
 * action goes through the operation dialog of the page.
 */
import { ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import { buttonVariants, Button } from "../../components/ui/button.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { primaryAction, type Verb } from "./model.ts";

interface RowActionsProps {
  item: InventoryItem;
  onAction(verb: Verb, ids: string[]): void;
  /** Address of the detail page of the item (spec 0072, spec 0111). */
  detailHref: string;
  /** Optional history state passed to the detail page (e.g. origin list). */
  detailState?: Record<string, unknown>;
}

/** Compact height of the buttons inside a row of 40px, 44px under a coarse pointer, narrower in a narrow grid. */
const ICON = { update: conceptIcon("update"), remove: conceptIcon("remove") } as const;
const compact = "h-8 px-3 pointer-coarse:h-11 @max-4xl:px-2 max-sm:px-1.5";

export function RowActions({ item, onAction, detailHref, detailState }: RowActionsProps) {
  const { t } = useI18n();
  // Installing starts at the page of the item or at the bar of the selected rows, not in each row.
  const action = primaryAction(item);
  const verb = action === "install" ? undefined : action;
  const VerbIcon = verb ? ICON[verb] : undefined;
  return (
    <div className="flex items-center justify-end gap-1.5 py-0.5 pl-1 @max-4xl:gap-0.5 @max-4xl:pl-0">
      {verb ? (
        <Button variant="outline" className={cn(compact, "max-sm:w-9 max-sm:px-0 sm:min-w-19.5 @min-2xl:min-w-27 pointer-coarse:max-sm:w-11")} aria-label={`${t(`btn.${verb}`)} ${item.name}`} onClick={() => onAction(verb, [item.id])}>
          {/* On a phone the icon alone, so the status beside it is read whole; in a narrow grid the word alone. */}
          {VerbIcon ? <VerbIcon size={14} aria-hidden="true" className="sm:@max-2xl:hidden" /> : null}
          <span className="max-sm:sr-only">{t(`btn.${verb}`)}</span>
        </Button>
      ) : null}
      {/* One worded action per row; the way to the screen of the item is an icon with its name (spec 0045, FR-006; spec 0072). On a phone the row has no room for it: the row itself opens the page. */}
      <Link href={detailHref} state={detailState} aria-label={`${t("btn.details")}: ${item.name}`} title={t("btn.details")} className={cn(buttonVariants({ variant: "ghost" }), "h-8 w-8 px-0 no-underline max-sm:hidden pointer-coarse:h-11 pointer-coarse:w-11")}>
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );
}
