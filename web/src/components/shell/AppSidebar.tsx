/**
 * Sidebar of the shell (spec 0044, DEC-010): a dark column of the full
 * height with the brand at the top, the modules of the edition in labelled
 * groups and, at the foot, the version and its state. The modules keep the
 * order and the keys of the TUI; a group only labels a stretch of that
 * order. Each item has an icon, a label, its key and, when its card of the
 * overview reports something pending, a counter. The active item carries
 * `aria-current="page"`. Docker stays listed with the word "desabilitado"
 * while its access is off. The same component fills the fixed sidebar (from
 * 60rem up, collapsible to icons) and the menu of small screens.
 *
 * Spec 0046 (FR-001): a module with views of different content (Tailscale,
 * Machine, Docker, Settings) lists them under its item while it is open,
 * one link per view with its own address; the group closes on the other
 * modules. The parent keeps its counter and its key, says
 * `aria-expanded`, and the open child carries `aria-current="page"`.
 * Collapsed to icons, the children leave the column and the page shows them
 * as tabs (ViewTabs). They enter by opacity and transform (`.sub-in`),
 * never by height.
 *
 * The list of modules scrolls inside the column, between the brand and the
 * version: on a short window (1366 × 768 with a group open) the active item,
 * or the open view, is brought into sight on every change of route, and a
 * fade at the top or at the foot says there is more that way.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpCircle, Check, ChevronDown, CircleHelp, RotateCw, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import mark from "../../../../brand/logo/icon-dark.svg";
import { groupNav, matchesRoute, viewForPath, type NavItem } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { CardState, ModuleCard } from "../../lib/types.ts";

/** What a module has pending, from the facts of its card that carry a warning or an error. */
export interface NavCount {
  n: number;
  tone: CardState;
}

/** Counters of the sidebar: the sum of the numeric facts each card marks as a warning or an error. */
export function navCounts(cards: readonly ModuleCard[] | undefined): Record<string, NavCount> {
  const counts: Record<string, NavCount> = {};
  for (const card of cards ?? []) {
    const n = card.summary.reduce((sum, fact) => (fact.tone === "warn" || fact.tone === "error") && /^\d+$/.test(fact.value) ? sum + Number(fact.value) : sum, 0);
    if (n > 0) counts[card.module] = { n, tone: card.state };
  }
  return counts;
}

interface AppSidebarProps {
  items: readonly NavItem[];
  counts?: Record<string, NavCount>;
  /** True shows only the icons, with the label as the accessible name. */
  collapsed?: boolean;
  /** Called after an item is chosen, to close the menu of small screens. */
  onNavigate?: () => void;
  /** Given in the menu of small screens: draws the button that closes it. */
  onClose?: () => void;
  closeLabel?: string;
  /** The last row of the column, such as the button that collapses it. */
  children?: ReactNode;
}

const countTones: Record<CardState, string> = { ok: "bg-side-2 text-side-ink", off: "bg-side-2 text-side-ink", warn: "bg-warn-soft text-warn", error: "bg-error-soft text-error" };

export function AppSidebar({ items, counts = {}, collapsed = false, onNavigate, onClose, closeLabel, children }: AppSidebarProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const [path] = useLocation();
  const update = system?.update;
  const fresh = update?.source === "network" || update?.source === "cache";
  const state = update?.installed?.restartRequired
    ? { icon: RotateCw, text: t("side.restart"), tone: "text-side-signal" }
    : fresh && update?.updateAvailable && update.latest
      ? { icon: ArrowUpCircle, text: t("side.update", { version: update.latest }), tone: "text-side-signal" }
      : fresh
        ? { icon: Check, text: t("side.current"), tone: "text-side-muted" }
        : { icon: CircleHelp, text: t("side.unchecked"), tone: "text-side-muted" };
  const StateIcon = state.icon;
  const list = useRef<HTMLElement>(null);
  const [more, setMore] = useState({ above: false, below: false });
  const measure = useCallback(() => {
    const node = list.current;
    if (!node) return;
    const next = { above: node.scrollTop > 1, below: node.scrollTop + node.clientHeight < node.scrollHeight - 1 };
    setMore((current) => (current.above === next.above && current.below === next.below ? current : next));
  }, []);
  useEffect(() => {
    const node = list.current;
    // The open view, or the active module, comes into sight on each change of route.
    const active = node?.querySelector<HTMLElement>("[data-sub] [aria-current=page]") ?? node?.querySelector<HTMLElement>("[aria-current]");
    active?.scrollIntoView?.({ block: "nearest" });
    measure();
    // The group opens with a short motion: look again once it has its height, so the open view is never left under the footer (spec 0047, finish review).
    const again = setTimeout(() => {
      (node?.querySelector<HTMLElement>("[data-sub] [aria-current=page]") ?? active)?.scrollIntoView?.({ block: "center" });
      measure();
    }, 260);
    return () => clearTimeout(again);
  }, [path, collapsed, measure]);
  useEffect(() => {
    const node = list.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [measure]);
  return (
    <div className="flex h-full flex-col bg-side text-side-ink">
      <div className={cn("flex h-(--topbar) shrink-0 items-center gap-2.5 border-b border-side-rule", collapsed ? "justify-center px-2" : "px-4")}>
        <Link href="/" onClick={onNavigate} aria-label={t("app.name")} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm text-side-ink no-underline">
          <span data-brand-mark="" className="flex shrink-0">
            <img src={mark} alt={t("app.name")} width={28} height={28} className="size-7" />
          </span>
          <span className={cn("min-w-0", collapsed && "sr-only")}>
            <span className="block font-display text-base leading-5 font-bold">SetupVibe</span>
            {system ? <span className="block truncate text-xs leading-4 text-side-muted">{system.edition}</span> : null}
          </span>
        </Link>
        {onClose ? (
          <button type="button" aria-label={closeLabel} onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-md text-side-muted transition-colors duration-(--dur-micro) hover:bg-side-2 hover:text-side-ink">
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <nav ref={list} onScroll={measure} aria-label={t("nav.modules")} data-side-list="" data-more-above={more.above || undefined} data-more-below={more.below || undefined} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2 py-3">
          {groupNav(items).map(({ group, items: entries }) => (
            <div key={group} role="group" aria-label={t(`nav.g.${group}`)} className="flex flex-col gap-0.5">
              {group === "home" ? null : collapsed ? (
                <span aria-hidden="true" className="mx-2 mb-1.5 block border-t border-side-rule" />
              ) : (
                <p aria-hidden="true" className="px-2 pb-1 text-xs font-medium text-side-muted">
                  {t(`nav.g.${group}`)}
                </p>
              )}
              {entries.map((item) => {
                const active = matchesRoute(item.route, path);
                const Icon = item.icon;
                const count = counts[item.id];
                const open = active && !!item.views && !collapsed;
                const view = open ? viewForPath(item, path) : undefined;
                return [
                  <Link
                    key={item.id}
                    href={item.route}
                    onClick={onNavigate}
                    aria-current={active ? (item.views ? "true" : "page") : undefined}
                    aria-expanded={item.views && !collapsed ? open : undefined}
                    title={collapsed ? t(item.labelKey) : undefined}
                    data-label={t(item.labelKey)}
                    data-hit
                    className={cn(
                      "group relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-side-ink no-underline outline-offset-1 transition-colors duration-(--dur-micro) hover:bg-side-2 active:bg-side-rule",
                      active && "bg-side-2",
                      collapsed && "justify-center px-0",
                    )}
                  >
                    {/* One mark for the whole menu, named for the view transition: it slides from the old item to the new one. */}
                    {active ? <span data-active-mark="" aria-hidden="true" className="vt-mark row-in absolute inset-y-2 left-0 w-0.5 rounded-full bg-side-signal" /> : null}
                    <Icon size={17} aria-hidden="true" className={cn("shrink-0 transition-transform duration-(--dur-short) ease-out group-hover:scale-110", active ? "text-side-signal" : "text-side-muted")} />
                    <span data-label className={cn("min-w-0 flex-1 truncate", collapsed && "sr-only")}>
                      {t(item.labelKey)}
                    </span>
                    {/* Spec 0048: the mark of what waits, a dot with the word for screen readers. */}
                    {item.pending ? (
                      <span data-pending="" className={cn("flex items-center", collapsed && "absolute top-1.5 right-1.5")}>
                        <span aria-hidden="true" className="pending-dot size-2 rounded-full bg-side-signal" />
                        <span className="sr-only">{t("migp.pending")}</span>
                      </span>
                    ) : null}
                    {item.disabled ? <span className={cn("text-xs font-normal text-side-muted", collapsed && "sr-only")}>{t("nav.disabled")}</span> : null}
                    {count ? (
                      <span data-count={count.n} className={cn("num min-w-5 rounded-sm px-1 text-center text-xs leading-5 font-semibold", countTones[count.tone], collapsed && "absolute top-0.5 right-0.5 min-w-4 px-0.5 leading-4")}>
                        <span aria-hidden="true">{count.n}</span>
                        <span className="sr-only">{t("nav.pending", { n: count.n })}</span>
                      </span>
                    ) : null}
                    {/* An item without a key (API, spec 0050) keeps the column, so the labels stay aligned. */}
                    {item.key ? <kbd className={cn("num w-6 text-right text-xs font-normal text-side-muted", collapsed && "sr-only")}>{item.key}</kbd> : <span aria-hidden="true" className={cn("w-6", collapsed && "hidden")} />}
                  </Link>,
                  open ? (
                    <ul key={`${item.id}-views`} data-sub={item.id} aria-label={t(item.labelKey)} className="sub-in relative ml-[1.15rem] flex flex-col gap-0.5 border-l border-side-rule py-0.5 pl-2">
                      {item.views!.map((entry) => {
                        const current = entry.route === view?.route;
                        return (
                          <li key={entry.id}>
                            <Link
                              href={entry.route}
                              onClick={onNavigate}
                              aria-current={current ? "page" : undefined}
                              data-hit
                              className={cn(
                                "relative flex h-8 items-center rounded-md px-2.5 text-sm text-side-muted no-underline outline-offset-1 transition-colors duration-(--dur-micro) pointer-coarse:h-11 hover:bg-side-2 hover:text-side-ink active:bg-side-rule",
                                current && "bg-side-2 font-medium text-side-ink",
                              )}
                            >
                              {current ? <span aria-hidden="true" className="absolute inset-y-1.5 -left-[calc(0.5rem+1px)] w-0.5 rounded-full bg-side-signal" /> : null}
                              <span className="min-w-0 truncate">{t(entry.labelKey)}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null,
                ];
              })}
            </div>
          ))}
        </nav>
        {/* The fades over the ends of the list: more modules above or below. */}
        <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-side to-transparent transition-opacity duration-(--dur-short)", more.above ? "opacity-100" : "opacity-0")} />
        <span aria-hidden="true" data-more-hint="" className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center bg-linear-to-t from-side to-transparent pb-1 text-side-muted transition-opacity duration-(--dur-short)", more.below ? "opacity-100" : "opacity-0")}>
          <ChevronDown size={14} />
        </span>
      </div>

      <div className={cn("flex shrink-0 items-end gap-2 border-t border-side-rule py-3", collapsed ? "justify-center px-2" : "pr-2 pl-4")}>
        {system && !collapsed ? (
          <div data-side-foot="" className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-side-muted">{t("side.version")}</span>
              <span className="num truncate text-sm font-medium">{system.version}</span>
            </p>
            <p className={cn("flex items-center gap-1.5 text-xs", state.tone)}>
              <StateIcon size={13} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{state.text}</span>
            </p>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
