/**
 * Tabs of a page (spec 0046, FR-004): sibling views of one screen, short
 * enough to stay inside it. Each tab is a link to its own path (spec 0111), so
 * reload, back and a shared link restore it, and Ctrl, Cmd or the middle
 * button open it in another tab of the browser. The keyboard is the one of a
 * WAI-ARIA tablist with automatic activation: the arrows move to the next or
 * previous tab and open it, `Home` and `End` go to the ends, the space bar
 * opens the tab in focus as Enter does, and only the open tab is in the tab
 * order.
 *
 * One ink marks the open tab. It is a single element that moves by
 * `transform` under the tabs (`.tab-ink`, duration from a `--dur-*` token),
 * measured after the layout, so the content never jumps; under reduced
 * motion it simply sits in place. When the tabs do not fit in one line they
 * wrap and stay centred, each with the width of its content, instead of
 * hiding behind a sideways scroll. A count beside a label (`data-tab-count`)
 * says how many rows the tab holds. On a coarse pointer each tab is 44 px.
 */
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "../../lib/cn.ts";

export interface TabItem {
  id: string;
  label: string;
  /** Address of the tab; choosing it goes there. */
  href: string;
  icon?: LucideIcon;
  /** Rows the tab holds, shown after the label; with 0 the tab is not drawn unless it is open. */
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

export function Tabs({ label, items: all, value, className, marker, replace, controls, base }: TabsProps & { base: string }) {
  // A tab that holds nothing is not drawn, except the open one, so an address never loses its tab.
  const items = all.filter((item) => item.id === value || String(item.count) !== "0");
  const [, navigate] = useLocation();
  const list = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState<{ x: number; y: number; w: number; h: number }>();
  const [wrapped, setWrapped] = useState(false);
  const index = Math.max(0, items.findIndex((item) => item.id === value));

  const measure = () => {
    const tab = list.current?.querySelector<HTMLElement>(`[role=tab][aria-selected=true]`);
    if (!tab) return;
    const next = { x: tab.offsetLeft, y: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight };
    setInk((current) => (current && current.x === next.x && current.y === next.y && current.w === next.w && current.h === next.h ? current : next));
    // Growing to fill the line never changes where it breaks, so this settles in one pass.
    const tabs = list.current!.querySelectorAll<HTMLElement>("[role=tab]");
    setWrapped(tabs[tabs.length - 1]!.offsetTop > tabs[0]!.offsetTop);
  };

  // The ink follows the open tab: measured after the layout and before the paint, and on container resize.
  useLayoutEffect(() => {
    measure();
    const el = list.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  });

  const go = (at: number) => {
    const target = items[(at + items.length) % items.length];
    if (!target) return;
    navigate(target.href, { replace });
    requestAnimationFrame(() => document.getElementById(tabId(base, target.id))?.focus());
  };
  const onKey = (event: KeyboardEvent<HTMLAnchorElement>, at: number) => {
    // Alt and an arrow belong to the history of the browser.
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowRight") go(index + 1);
    else if (event.key === "ArrowLeft") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else if (event.key === " ") go(at);
    else return;
    event.preventDefault();
  };

  return (
    <div className={cn("relative w-full max-w-full pb-0.5", className)} {...(marker ? { [marker]: "" } : {})}>
      <div ref={list} role="tablist" aria-label={label} className={cn("relative flex w-full flex-wrap items-center justify-center gap-2 border border-rule p-2", wrapped ? "rounded-track" : "rounded-full")}>
        {/* The one pill indicator of the set: accent-filled, sliding from old tab to new tab by transform only (spec 0071). */}
        <span
          data-tab-ink=""
          data-tab-pill=""
          aria-hidden="true"
          className="tab-ink pointer-events-none absolute top-0 left-0 rounded-full bg-accent-fill"
          style={{ width: ink?.w ?? 0, height: ink?.h ?? 0, transform: `translate(${ink?.x ?? 0}px, ${ink?.y ?? 0}px)`, opacity: ink ? 1 : 0 }}
        />
        {items.map((item, at) => {
          const selected = item.id === items[index]?.id;
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              replace={replace}
              id={tabId(base, item.id)}
              role="tab"
              aria-selected={selected}
              aria-controls={controls ?? panelId(base)}
              tabIndex={selected ? 0 : -1}
              onKeyDown={(event: KeyboardEvent<HTMLAnchorElement>) => onKey(event, at)}
              className={cn(
                "relative z-10 flex h-10 items-center justify-center gap-2 rounded-full border border-rule-soft px-4 text-sm font-medium whitespace-nowrap text-ink-2 no-underline outline-2 -outline-offset-2 outline-transparent transition-colors duration-(--dur-micro) pointer-coarse:min-h-11 hover:border-rule hover:text-ink focus-visible:outline-focus",
                wrapped ? "flex-none" : "flex-1",
                selected && "border-accent-fill font-semibold text-accent-ink hover:border-accent-fill hover:text-accent-ink",
              )}
            >
              {Icon ? <Icon size={16} aria-hidden="true" className={selected ? "text-accent-ink" : "text-muted"} /> : null}
              {item.label}
              {item.count !== undefined ? (
                <span data-tab-count="" className={cn("num rounded-full px-2 text-xs leading-5 font-semibold", selected ? "bg-secondary text-secondary-ink" : "text-muted")}>
                  {item.count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/** The content of the open tab, named by it. */
export function TabPanel({ base, value, children, className }: { base: string; value: string; children: ReactNode; className?: string }) {
  return (
    <div key={value} role="tabpanel" id={panelId(base)} aria-labelledby={tabId(base, value)} className={cn("tab-panel-in flex min-w-0 flex-col gap-gutter outline-none", className)}>
      {children}
    </div>
  );
}
