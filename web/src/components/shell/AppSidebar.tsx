/**
 * Sidebar of the shell (specs 0044, 0046 and 0056): a dark column of the full
 * height with the brand at the top, the modules of the edition in labelled
 * groups and, at the foot, the version and its state. The modules keep the
 * order and the keys of the TUI; a group only labels a stretch of that
 * order, and opens and closes on its own; the browser keeps the state of each
 * one, and a closed group still shows what is pending inside. Each item has an icon, a label, its key and, when its card of the
 * overview reports something pending, a counter. The active item carries
 * `aria-current="page"` (or `"true"` when its views are open). Docker stays
 * listed with the word "desabilitado" while its access is off. The same
 * component fills the fixed sidebar (from 60rem up, collapsible to icons)
 * and the menu of small screens.
 *
 * Spec 0056 (Hallmark redesign): replaces the old 2px left stripe with the
 * filled icon capsule (`icon-badge`, default), while also supporting two
 * genuinely distinct alternatives (`cutout-tab` and `typo-prompt`) for
 * side-by-side comparison. All three use only the sidebar theme tokens so
 * they adapt across all eleven palettes in dark and light modes.
 *
 * An item inside a group that folds has the same active icon capsule and the
 * same weight as Painel and Migração, without the box around it: the group
 * already draws one. Its name and its stretch of the line of the group take
 * the color of the capsule, so the current row reads at a glance.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpCircle, Check, ChevronDown, ChevronRight, CircleHelp, RotateCw, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import mark from "../../../../brand/logo/icon-dark.svg";
import { foldable, groupNav, matchesRoute, ownGroup, viewForPath, type NavGroup, type NavItem } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { readStored, writeStored } from "../../lib/theme.ts";
import type { CardState, ModuleCard } from "../../lib/types.ts";

/** The stretch of the line of the group beside the current item, over that line. */
function LineMark({ className }: { className: string }) {
  return <span data-line-mark="" aria-hidden="true" className={cn("absolute inset-y-1 border-l-2 border-side-signal", className)} />;
}

/** Active-item marker variants of the redesigned sidebar (spec 0056). */
export type SidebarMarker = "icon-badge" | "cutout-tab" | "typo-prompt";

export const SIDEBAR_MARKERS: readonly SidebarMarker[] = ["icon-badge", "cutout-tab", "typo-prompt"];

/** Resolves a marker name (e.g. from preview query string) to a valid variant, defaulting to `icon-badge`. */
export function resolveSidebarMarker(value: string | null | undefined): SidebarMarker {
  return SIDEBAR_MARKERS.includes(value as SidebarMarker) ? (value as SidebarMarker) : "icon-badge";
}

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

/** Whether each group is open, kept in this browser. A group without a choice follows `openAtFirst`. */
export const GROUPS_KEY = "sv.groups";
type OpenGroups = Partial<Record<NavGroup, boolean>>;

function readGroups(): OpenGroups {
  try {
    const saved: unknown = JSON.parse(readStored(GROUPS_KEY) ?? "null");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    return Object.fromEntries(Object.entries(saved).filter(([, open]) => typeof open === "boolean")) as OpenGroups;
  } catch {
    return {};
  }
}

/** On the first visit only the first group that folds is open. */
const openAtFirst = (group: NavGroup, items: readonly NavItem[]) => group === groupNav(items).find((entry) => foldable(entry.group))?.group;

interface AppSidebarProps {
  items: readonly NavItem[];
  counts?: Record<string, NavCount>;
  /** True shows only the icons, with the label as the accessible name. */
  collapsed?: boolean;
  /** Active-item marker style (default: "icon-badge", spec 0056). */
  marker?: SidebarMarker;
  /** Called after an item is chosen, to close the menu of small screens. */
  onNavigate?: () => void;
  /** Given in the menu of small screens: draws the button that closes it. */
  onClose?: () => void;
  closeLabel?: string;
  /** The last row of the column, such as the button that collapses it. */
  children?: ReactNode;
}

const countTones: Record<CardState, string> = { ok: "bg-side-2 text-side-ink", off: "bg-side-2 text-side-ink", warn: "bg-warn-soft text-warn", error: "bg-error-soft text-error" };

export function AppSidebar({ items, counts = {}, collapsed = false, marker = "icon-badge", onNavigate, onClose, closeLabel, children }: AppSidebarProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const [path] = useLocation();
  const [groups, setGroups] = useState<OpenGroups>(readGroups);
  const keepGroup = useCallback((group: NavGroup, open: boolean) => {
    // Read again before writing: the menu of small screens is another copy of this list.
    const next = { ...readGroups(), [group]: open };
    setGroups((current) => ({ ...current, ...next }));
    writeStored(GROUPS_KEY, JSON.stringify(next));
  }, []);
  const activeGroup = items.find((item) => matchesRoute(item.route, path))?.group;
  // Arriving at a page by its key, a link or the palette opens the group it is in, and that is kept too.
  useEffect(() => {
    if (activeGroup && foldable(activeGroup)) keepGroup(activeGroup, true);
  }, [path, activeGroup, keepGroup]);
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
    <div className="flex h-full flex-col border-r border-side-rule bg-side text-side-ink">
      <div className={cn("flex h-(--topbar) shrink-0 items-center gap-2.5 border-b border-side-rule", collapsed ? "justify-center px-2" : "px-4")}>
        <Link href="/" onClick={onNavigate} aria-label={t("app.name")} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-sm text-side-ink no-underline">
          <span data-brand-mark="" className="flex shrink-0">
            <img src={mark} alt={t("app.name")} width={28} height={28} className="size-7" />
          </span>
          <span className={cn("min-w-0", collapsed && "sr-only")}>
            <span className="block font-display text-lg leading-5 font-bold">SetupVibe</span>
          </span>
        </Link>
        {onClose ? (
          <button type="button" aria-label={closeLabel} onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-md text-side-muted transition-colors duration-(--dur-micro) hover:bg-side-2 hover:text-side-ink active:bg-side-rule">
            <X size={18} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <nav
          ref={list}
          onScroll={measure}
          aria-label={t("nav.modules")}
          data-side-list=""
          data-sidebar-marker={marker}
          data-more-above={more.above || undefined}
          data-more-below={more.below || undefined}
          className={cn("flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overscroll-contain py-3.5", collapsed ? "px-2" : "px-2.5")}
        >
          {groupNav(items).map(({ group, items: entries }) => {
            const folds = foldable(group) && !collapsed;
            const shut = folds && !(groups[group] ?? openAtFirst(group, items));
            const waiting = entries.reduce((sum, item) => sum + (counts[item.id]?.n ?? 0), 0);
            const worst: CardState = entries.some((item) => counts[item.id]?.tone === "error") ? "error" : "warn";
            const holds = group === activeGroup;
            // System, Tailscale and Docker: the head of the group is the module and its views are the items.
            const own = folds && ownGroup(group) ? entries[0] : undefined;
            const label = t(ownGroup(group) ? entries[0]!.labelKey : `nav.g.${group}`);
            const GroupIcon = own ? own.icon : conceptIcon(`group-${group}`);
            return (
            <div key={group} role="group" aria-label={label} data-side-group={group} className={cn("flex flex-col", !collapsed && "rounded-lg border p-1.5")}>
              {group === "home" || (!collapsed && !folds) ? null : collapsed ? (
                <span aria-hidden="true" className="mx-2 mb-1.5 block border-t [border-color:inherit]" />
              ) : (
                <button
                  type="button"
                  aria-expanded={!shut}
                  aria-controls={`side-${group}`}
                  data-hit
                  onClick={() => { keepGroup(group, shut); setTimeout(measure, 240); }}
                  className="group/head flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-semibold text-(--side-group) outline-offset-1 transition-colors duration-(--dur-micro) hover:bg-side-2/60 pointer-coarse:h-11"
                >
                  <span aria-hidden="true" data-active-mark={own && holds ? "" : undefined} data-marker={own && holds ? marker : undefined} className="side-group-icon flex size-7 shrink-0 items-center justify-center rounded-sm">
                    <GroupIcon size={16} />
                  </span>
                  <span data-label={own ? "" : undefined} className="min-w-0 flex-1 truncate">{label}</span>
                  {own?.disabled ? <span className="text-xs font-normal text-side-muted">{t("nav.disabled")}</span> : null}
                  {shut && holds ? <span aria-hidden="true" className="size-1.5 rotate-45 bg-side-signal" /> : null}
                  {(shut || own) && waiting ? <span data-count={waiting} className={cn("num min-w-5 rounded-sm px-1 text-center text-xs leading-5 font-semibold", countTones[worst])}><span aria-hidden="true">{waiting}</span><span className="sr-only">{t("nav.pending", { n: waiting })}</span></span> : null}
                  {own?.key ? <kbd className="num min-w-6 text-center text-xs leading-none font-normal text-side-muted">{own.key}</kbd> : null}
                  <ChevronDown size={14} aria-hidden="true" className={cn("shrink-0 transition-transform duration-(--dur-short) ease-out motion-reduce:transition-none", shut && "-rotate-90")} />
                </button>
              )}
              <div id={`side-${group}`} inert={shut} className={cn("grid transition-[grid-template-rows,opacity] duration-(--dur-short) ease-out motion-reduce:transition-none", shut ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100")}>
              <div className={cn("flex min-h-0 min-w-0 flex-col gap-1", folds && "overflow-hidden")}>
              {/* The items hang from the icon of the group by a thin line in its hue. */}
              <div className={cn("flex flex-col gap-1", folds && "side-group-items mt-1 ml-5.5 border-l pl-2")}>
              {entries.map((item) => {
                const active = matchesRoute(item.route, path);
                const Icon = item.icon;
                const count = counts[item.id];
                const open = (active || !!own) && !!item.views && !collapsed;
                const view = active && open ? viewForPath(item, path) : undefined;
                const linkClass = cn(
                  "group relative flex h-10 items-center gap-2.5 text-sm no-underline outline-offset-1 transition-colors duration-(--dur-micro) active:bg-side-rule",
                  !active && "rounded-md px-2 font-medium text-side-ink/85 hover:bg-side-2/80 hover:text-side-ink",
                  active && marker === "icon-badge" && "rounded-md px-2 font-display font-semibold",
                  active && marker === "icon-badge" && (folds ? "text-side-signal" : "bg-side-2 text-side-ink ring-1 ring-inset ring-side-rule"),
                  active && marker === "cutout-tab" && (collapsed
                    ? "-mr-2 rounded-l-md rounded-r-none border-y border-l border-side-rule bg-side-2 pr-2 font-display font-semibold text-side-ink"
                    : "-mr-2.5 rounded-l-md rounded-r-none border-y border-l border-side-rule bg-side-2 py-0 pr-4 pl-2.5 font-display font-semibold text-side-ink"),
                  active && marker === "typo-prompt" && "rounded-md px-2 font-display font-semibold text-side-ink hover:bg-side-2/50",
                  collapsed && (active && marker === "cutout-tab" ? "justify-center pl-0" : "justify-center px-0"),
                );
                return [
                  own ? null : <Link
                    key={item.id}
                    href={item.route}
                    onClick={onNavigate}
                    aria-current={active ? (item.views ? "true" : "page") : undefined}
                    aria-expanded={item.views && !collapsed ? open : undefined}
                    title={collapsed ? t(item.labelKey) : undefined}
                    data-label={t(item.labelKey)}
                    data-hit
                    className={linkClass}
                  >
                    {active && folds && marker === "icon-badge" ? <LineMark className="-left-2.25" /> : null}
                    {/* Option C (typo-prompt): terminal block cursor before the icon. */}
                    {active && marker === "typo-prompt" && !collapsed ? (
                      <span data-active-mark="" data-marker="typo-prompt" aria-hidden="true" className="vt-mark inline-block h-3.5 w-1.5 shrink-0 bg-side-signal" />
                    ) : null}

                    {/* Option A (icon-badge, default): filled high-contrast capsule around the active icon. */}
                    {marker === "icon-badge" ? (
                      <span
                        data-active-mark={active ? "" : undefined}
                        data-marker={active ? "icon-badge" : undefined}
                        aria-hidden="true"
                        className={cn(
                          "flex shrink-0 items-center justify-center rounded-sm transition-transform duration-(--dur-short) ease-out group-hover:scale-105",
                          collapsed ? "size-8" : "size-7",
                          active ? "vt-mark bg-side-signal text-side" : "text-side-muted group-hover:text-side-ink",
                        )}
                      >
                        <Icon size={collapsed ? 18 : 16} aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        data-active-mark={active && collapsed ? "" : undefined}
                        data-marker={active && collapsed ? marker : undefined}
                        aria-hidden="true"
                        className={cn(
                          "relative flex shrink-0 items-center justify-center transition-transform duration-(--dur-short) ease-out group-hover:scale-105",
                          collapsed ? "size-8" : "size-6",
                          active ? "text-side-signal" : "text-side-muted group-hover:text-side-ink",
                          active && collapsed && "vt-mark",
                        )}
                      >
                        <Icon size={18} aria-hidden="true" />
                        {active && collapsed && marker === "typo-prompt" ? (
                          <span aria-hidden="true" className="absolute -bottom-0.5 h-0.5 w-4 rounded-full bg-side-signal" />
                        ) : null}
                      </span>
                    )}

                    <span data-label className={cn("min-w-0 flex-1 truncate", collapsed && "sr-only")}>
                      {active && marker === "typo-prompt" ? (
                        <span className="inline-block border-b-2 border-side-signal pb-0.5 leading-tight">{t(item.labelKey)}</span>
                      ) : (
                        t(item.labelKey)
                      )}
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

                    {/* Option B (cutout-tab): directional chevron docked at the right edge. */}
                    {active && marker === "cutout-tab" && !collapsed ? (
                      <span data-active-mark="" data-marker="cutout-tab" aria-hidden="true" className="vt-mark flex shrink-0 items-center text-side-signal">
                        <ChevronRight size={15} aria-hidden="true" />
                      </span>
                    ) : null}

                    {/* An item without a key (API, spec 0050) keeps the column, so the labels stay aligned. */}
                    {item.key ? (
                      <kbd
                        className={cn(
                          "num flex min-w-6 items-center justify-center rounded-sm border px-1 py-0.5 text-center text-xs leading-none font-normal transition-colors duration-(--dur-micro)",
                          active && marker === "typo-prompt"
                            ? "border-side-signal bg-side-signal font-semibold text-side"
                            : active && !folds
                              ? "border-side-rule bg-side text-side-ink"
                              : "border-transparent text-side-muted group-hover:border-side-rule/70 group-hover:text-side-ink",
                          collapsed && "sr-only",
                        )}
                      >
                        {item.key}
                      </kbd>
                    ) : (
                      <span aria-hidden="true" className={cn("w-6", collapsed && "hidden")} />
                    )}
                  </Link>,
                  open ? (
                    <ul key={`${item.id}-views`} data-sub={item.id} aria-label={t(item.labelKey)} className={cn("relative flex flex-col", own ? "gap-1" : "gap-0.5", !own && "sub-in ml-5 border-l border-side-rule py-1 pl-2.5")}>
                      {item.views!.map((entry) => {
                        const current = entry.route === view?.route;
                        const ViewIcon = entry.icon;
                        return (
                          <li key={entry.id}>
                            <Link
                              href={entry.route}
                              onClick={onNavigate}
                              aria-current={current ? "page" : undefined}
                              data-hit
                              className={cn(
                                "relative flex h-9 items-center gap-2 text-sm no-underline outline-offset-1 transition-colors duration-(--dur-micro) pointer-coarse:h-11 active:bg-side-rule",
                                !current && "rounded-md px-2.5 text-side-muted hover:bg-side-2/80 hover:text-side-ink",
                                // In a group of its own a view is an item like those of the other groups.
                                own && "h-10 gap-2.5 px-2",
                                own && !current && "font-medium text-side-ink/85",
                                current && marker === "icon-badge" && "rounded-md font-display font-semibold text-side-signal",
                                current && marker === "icon-badge" && !own && "px-2.5",
                                current && marker === "cutout-tab" && "-mr-2.5 rounded-l-md rounded-r-none border-y border-l border-side-rule bg-side-2 py-0 pr-4 pl-2.5 font-display font-semibold text-side-ink",
                                current && marker === "typo-prompt" && "rounded-md px-2.5 font-display font-semibold text-side-ink hover:bg-side-2/50",
                              )}
                            >
                              {current && marker === "icon-badge" ? <LineMark className={own ? "-left-2.25" : "-left-2.75"} /> : null}
                              {current && marker === "typo-prompt" ? (
                                <span data-sub-mark="" aria-hidden="true" className="inline-block h-2.5 w-1 shrink-0 bg-side-signal" />
                              ) : null}
                              <span
                                data-sub-mark={current && marker === "icon-badge" ? "" : undefined}
                                aria-hidden="true"
                                className={cn("flex shrink-0 items-center justify-center rounded-sm", own ? "size-7" : "size-6", current ? (marker === "icon-badge" ? "bg-side-signal text-side" : "text-side-signal") : "text-side-muted")}
                              >
                                <ViewIcon size={own ? 16 : 14} aria-hidden="true" className="shrink-0" />
                              </span>
                              <span className="min-w-0 flex-1 truncate">{t(entry.labelKey)}</span>
                              {current && marker === "cutout-tab" ? (
                                <span data-sub-mark="" aria-hidden="true" className="flex shrink-0 items-center text-side-signal">
                                  <ChevronRight size={14} aria-hidden="true" />
                                </span>
                              ) : null}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null,
                ];
              })}
              </div>
              </div>
              </div>
            </div>
            );
          })}
        </nav>
        {/* The fades over the ends of the list: more modules above or below. */}
        <span aria-hidden="true" className={cn("pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-side to-transparent transition-opacity duration-(--dur-short)", more.above ? "opacity-100" : "opacity-0")} />
        <span aria-hidden="true" data-more-hint="" className={cn("pointer-events-none absolute inset-x-0 bottom-0 flex h-10 items-end justify-center bg-linear-to-t from-side to-transparent pb-1 text-side-muted transition-opacity duration-(--dur-short)", more.below ? "opacity-100" : "opacity-0")}>
          <ChevronDown size={14} />
        </span>
      </div>

      <div className={cn("flex shrink-0 items-end gap-2 border-t border-side-rule py-3", collapsed ? "justify-center px-2" : "pr-2.5 pl-4")}>
        {system && !collapsed ? (
          <div data-side-foot="" className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-side-muted">{t("side.version")}</span>
              <span className="num truncate text-sm font-medium text-side-ink">{system.version}</span>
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
