/**
 * Tabs of a page (spec 0046, FR-004): sibling views of one screen, short
 * enough to stay inside it. Each tab is an address (a query parameter or a
 * route), so reload, back and a shared link restore it. The keyboard is the
 * one of a WAI-ARIA tablist with automatic activation: the arrows move to the
 * next or previous tab and open it, `Home` and `End` go to the ends, and only
 * the open tab is in the tab order.
 *
 * One ink marks the open tab. It is a single element that moves by
 * `transform` under the tabs (`.tab-ink`, duration from a `--dur-*` token),
 * measured after the layout, so the content never jumps; under reduced
 * motion it simply sits in place. A count beside a label (`data-tab-count`)
 * says how many rows the tab holds. On a coarse pointer each tab is 44 px.
 */
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "../../lib/cn.ts";

export interface TabItem {
  id: string;
  label: string;
  /** Address of the tab; choosing it goes there. */
  href: string;
  icon?: LucideIcon;
  /** Rows the tab holds, shown after the label. */
  count?: number | string;
}

interface TabsProps {
  /** Accessible name of the tablist. */
  label: string;
  items: readonly TabItem[];
  value: string;
  className?: string;
  /** Data attribute that marks a special tablist, such as the views of the sidebar. */
  marker?: string;
  /** Replaces the history entry instead of adding one (a filter of the same list). */
  replace?: boolean;
  /** Id of the region the tabs change, when it is not their own TabPanel (the views of a module change the whole page). */
  controls?: string;
}

/** Id of the tab and of its panel, shared by `Tabs` and `TabPanel` through the base id. */
export const tabId = (base: string, id: string) => `${base}-tab-${id}`;
export const panelId = (base: string) => `${base}-panel`;

/** A stable base id for one set of tabs and its panel. */
export function useTabsId(): string {
  return `sv${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

export function Tabs({ label, items, value, className, marker, replace, controls, base }: TabsProps & { base: string }) {
  const [, navigate] = useLocation();
  const list = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState<{ x: number; w: number }>();
  const index = Math.max(0, items.findIndex((item) => item.id === value));

  // The ink follows the open tab: measured after the layout and before the paint, so it never shows in the wrong place.
  useLayoutEffect(() => {
    const tab = list.current?.querySelector<HTMLElement>(`[role=tab][aria-selected=true]`);
    if (!tab) return;
    const next = { x: tab.offsetLeft, w: tab.offsetWidth };
    setInk((current) => (current && current.x === next.x && current.w === next.w ? current : next));
  });

  const go = (at: number) => {
    const target = items[(at + items.length) % items.length];
    if (!target) return;
    navigate(target.href, { replace });
    requestAnimationFrame(() => document.getElementById(tabId(base, target.id))?.focus());
  };
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowRight") go(index + 1);
    else if (event.key === "ArrowLeft") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div className={cn("relative max-w-full overflow-x-auto border-b border-rule", className)} {...(marker ? { [marker]: "" } : {})}>
      <div ref={list} role="tablist" aria-label={label} className="relative flex min-w-max gap-1">
        {items.map((item) => {
          const selected = item.id === items[index]?.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              id={tabId(base, item.id)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={controls ?? panelId(base)}
              tabIndex={selected ? 0 : -1}
              onClick={() => navigate(item.href, { replace })}
              onKeyDown={onKey}
              className={cn(
                "relative flex h-10 items-center gap-2 rounded-t-sm px-3 text-sm font-medium whitespace-nowrap text-ink-2 outline-2 -outline-offset-2 outline-transparent transition-colors duration-(--dur-micro) pointer-coarse:min-h-11 hover:text-ink focus-visible:outline-focus",
                selected && "text-ink",
              )}
            >
              {Icon ? <Icon size={15} aria-hidden="true" className={selected ? "text-accent" : undefined} /> : null}
              {item.label}
              {item.count !== undefined ? (
                <span data-tab-count="" className={cn("num rounded-sm px-1.5 text-xs leading-5", selected ? "bg-accent-soft text-ink" : "bg-well text-ink-2")}>
                  {item.count}
                </span>
              ) : null}
            </button>
          );
        })}
        {/* The one ink of the set: it slides from the old tab to the new one. */}
        <span data-tab-ink="" aria-hidden="true" className="tab-ink absolute bottom-0 left-0 h-0.5 rounded-full bg-accent" style={{ width: ink?.w ?? 0, transform: `translateX(${ink?.x ?? 0}px)`, opacity: ink ? 1 : 0 }} />
      </div>
    </div>
  );
}

/** The content of the open tab, named by it. */
export function TabPanel({ base, value, children, className }: { base: string; value: string; children: ReactNode; className?: string }) {
  return (
    <div role="tabpanel" id={panelId(base)} aria-labelledby={tabId(base, value)} className={cn("flex min-w-0 flex-col gap-gutter outline-none", className)}>
      {children}
    </div>
  );
}
