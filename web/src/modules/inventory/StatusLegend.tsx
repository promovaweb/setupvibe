/**
 * What each status of the inventory means, with the next step for the
 * person (spec 0033, PR-011; spec 0045, FR-004; moved out of the summary
 * strip into a header popover / mobile side panel in spec 0074 so opening
 * the legend never shifts the summary strip or the tabs below).
 */
import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { ActionText } from "../../components/shell/PageHeader.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { InventoryItem } from "../../lib/types.ts";
import { legendOf, toneOf } from "./model.ts";

const LegendIcon = conceptIcon("legend");

/** Discrete PageHeader action that opens the status legend as an anchored popover on desktop or a side panel on mobile. */
export function StatusLegendPopover({ items }: { items: readonly InventoryItem[] }) {
  const { t } = useI18n();
  const legendId = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const closeAndFocus = () => {
    setOpen(false);
    rootRef.current?.querySelector<HTMLButtonElement>("[data-legend-trigger]")?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeAndFocus();
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="ghost"
        data-legend-trigger=""
        aria-expanded={open}
        aria-controls={legendId}
        onClick={() => setOpen((value) => !value)}
        className="pointer-coarse:h-11"
      >
        <LegendIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />
        <ActionText>{t("guide.legend")}</ActionText>
      </Button>
      {open ? (
        <div
          data-legend-backdrop=""
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-x-0 top-(--topbar) bottom-0 z-40 bg-scrim sm:hidden"
        />
      ) : null}
      <div
        data-legend=""
        id={legendId}
        role="region"
        aria-label={t("guide.legend")}
        hidden={!open}
        className={cn(
          open ? "flex" : "hidden",
          "z-50 flex-col border border-rule bg-raised text-ink shadow-overlay",
          "max-sm:fixed max-sm:top-(--topbar) max-sm:right-0 max-sm:bottom-0 max-sm:w-[min(22rem,100vw)] max-sm:max-w-none max-sm:rounded-none max-sm:border-y-0 max-sm:border-r-0",
          "sm:absolute sm:top-full sm:right-0 sm:mt-2 sm:max-h-[min(75dvh,34rem)] sm:w-[min(42rem,calc(100vw-2rem))] sm:rounded-lg",
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <LegendIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />
            <h2 className="font-display text-base leading-6 font-bold text-ink">{t("guide.legend")}</h2>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("keys.close")}
            onClick={closeAndFocus}
            className="size-8 shrink-0 pointer-coarse:size-11"
          >
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          <p className="measure text-sm text-ink-2">{t("guide.howTo")}</p>
          <dl className="grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
            {legendOf(items).map(({ status }) => (
              <div key={status} data-status={status} className="flex min-w-0 flex-col items-start gap-1">
                <dt>
                  <StatusBadge tone={toneOf(status)}>{t(`status.${status}`)}</StatusBadge>
                </dt>
                <dd className="text-sm leading-relaxed text-ink-2">{t(`legend.${status}`)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}
