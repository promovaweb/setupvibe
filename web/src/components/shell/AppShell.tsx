/**
 * Frame of every signed-in screen (spec 0044, DEC-010): a dark sidebar of
 * the full height at the left and, at its right, the top bar over the
 * content.
 *
 * From 60rem up the sidebar is fixed and collapses to icons; under that it
 * opens as a panel from the Menu button and closes when an item is chosen.
 * The shell owns the keyboard shortcuts of the TUI: digits open the numbered
 * modules, `?` opens the help, `Esc` closes the open dialog or returns to the
 * dashboard; `M` opens the Migration page while it exists (spec 0048). The listener is registered once and reads the modules, the
 * path and the navigation of the latest render through a ref, so a key
 * pressed the moment a screen shows acts on that screen, not on the one of
 * the render that registered the listener (spec 0043, FR-008).
 *
 * The content is fluid (FR-001): it takes the whole width left by the
 * sidebar, with the padding of the page and no cap, so a wide screen gets
 * more columns instead of wider gutters; the reading measure lives inside
 * each card. Each module is a new element, so the entry of the page plays
 * when the module changes and not when a detail opens. The update banner of
 * spec 0038 sits at the top of the content, inside `main`, so it never
 * pushes the sidebar. The counters of the sidebar come from the overview,
 * the same summary of the module cards.
 *
 * Views (spec 0046, FR-002 and FR-003): when the sidebar does not list the
 * views of the open module (collapsed, or the menu of small screens), they
 * are tabs at the top of the page. `[` and `]` move to the previous and the
 * next view of the open module: its children, or else the tabs of the page
 * (`[data-page-tabs]`).
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useLocation } from "wouter";
import { itemForPath, navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useMigration } from "../../lib/migration.ts";
import { useTopic } from "../../lib/live.ts";
import { shortcutFor } from "../../lib/shortcuts.ts";
import type { Overview } from "../../lib/types.ts";
import { Dialog, closeTopDialog } from "../ui/dialog.tsx";
import { UpdateBanner } from "../update/UpdateBanner.tsx";
import { AppSidebar, navCounts, resolveSidebarMarker } from "./AppSidebar.tsx";
import { ShortcutsDialog } from "./ShortcutsDialog.tsx";
import { ShellViewContext } from "./ViewTabs.tsx";
import { Preferences, TopBar } from "./TopBar.tsx";

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
  const [path, navigate] = useLocation();
  const marker = resolveSidebarMarker(typeof location === "undefined" ? null : new URLSearchParams(location.search).get("marker"));
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  // Spec 0048: the Migration item exists only while the migration from SetupVibe 1 is possible.
  const migration = useMigration().data?.available ?? false;
  const items = useMemo(() => navItems(modules, session?.dockerEnabled ?? false, migration, system?.edition), [modules, session?.dockerEnabled, migration, system?.edition]);
  const current = itemForPath(items, path);
  const overview = useResource<Overview>(api.overview, []);
  const pushed = useTopic<Overview>("overview");
  const cards = (pushed?.data ?? overview.data)?.cards;
  const counts = useMemo(() => navCounts(cards), [cards]);
  // Assigned in the render, before the DOM shows it: the listener never sees an older screen.
  const latest = useRef({ items, path, navigate });
  latest.current = { items, path, navigate };
  // A layout effect: the listener exists from the commit of the first screen, before any passive effect.
  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const action = shortcutFor(event);
      if (!action) return;
      const { items, path, navigate } = latest.current;
      if (action.type === "escape") {
        if (closeTopDialog()) return;
        if (path !== "/") navigate("/");
        return;
      }
      if (action.type === "view") {
        if (document.querySelector("dialog[open]")) return;
        const current = itemForPath(items, path);
        if (current?.views && !current.disabled) {
          const at = Math.max(0, current.views.findIndex((view) => view.route === path));
          navigate(current.views[(at + action.step + current.views.length) % current.views.length]!.route);
          return;
        }
        // A screen with tabs of its own: the same keys walk them.
        const tabs = [...document.querySelectorAll<HTMLElement>("[data-page-tabs] [role=tab]")];
        const at = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
        if (tabs.length) tabs[(at + action.step + tabs.length) % tabs.length]!.click();
        return;
      }
      if (action.type === "help") {
        event.preventDefault();
        setHelp(true);
        return;
      }
      // M opens the Migration page only while its item exists (spec 0048).
      const target = action.type === "migrate" ? items.find((item) => item.id === "migrate") : items.find((item) => item.key === String(action.number));
      if (target) navigate(target.route);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // The Migration page keeps its key when its item leaves the sidebar after a run (spec 0048), so its result stays.
  const page = current?.id ?? (path === "/migrate" ? "migrate" : "missing");
  const view = useMemo(() => ({ item: current, collapsed }), [current, collapsed]);
  return (
    <div className="flex min-h-dvh">
      <a href="#sv-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-600 focus:rounded-sm focus:bg-raised focus:px-3 focus:py-2">
        {t("app.skip")}
      </a>
      {/* Fixed to the left edge: the top bar is the only sticky element of the page, and the column beside it keeps the room. */}
      {/* Named for the view transition, as the top bar is: the shell stays still while the page changes (spec 0045, FR-007). */}
      <aside className={`vt-side fixed inset-y-0 left-0 z-200 hidden bg-side lg:block ${collapsed ? "w-(--sidebar-collapsed)" : "w-(--sidebar)"}`}>
        <AppSidebar items={items} counts={counts} collapsed={collapsed} marker={marker}>
          <button
            type="button"
            aria-label={t(collapsed ? "nav.expand" : "nav.collapse")}
            aria-pressed={collapsed}
            onClick={() => setCollapsed((value) => !value)}
            className="flex size-9 shrink-0 items-center justify-center rounded-md text-side-muted transition-colors duration-(--dur-micro) hover:bg-side-2 hover:text-side-ink active:bg-side-rule"
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
          </button>
        </AppSidebar>
      </aside>
      <div className={`flex min-w-0 flex-1 flex-col ${collapsed ? "lg:pl-(--sidebar-collapsed)" : "lg:pl-(--sidebar)"}`}>
        <TopBar current={current ? t(current.labelKey) : ""} menuOpen={menu} onMenu={() => setMenu(true)} onShortcuts={() => setHelp(true)} onSettings={() => navigate("/settings")} />
        <main id="sv-content" tabIndex={-1} className="vt-page min-w-0 flex-1 outline-none">
          <UpdateBanner />
          <div key={page} data-page={page} className="page-enter flex w-full flex-col gap-section p-4 lg:p-6 2xl:px-8">
            <ShellViewContext.Provider value={view}>{children}</ShellViewContext.Provider>
          </div>
        </main>
      </div>
      {menu ? (
        <Dialog bare variant="sheet" title={t("nav.modules")} onClose={() => setMenu(false)}>
          <div id="sv-menu" className="flex h-dvh flex-col">
            <div className="min-h-0 flex-1">
              <AppSidebar items={items} counts={counts} marker={marker} onNavigate={() => setMenu(false)} onClose={() => setMenu(false)} closeLabel={t("nav.closeMenu")} />
            </div>
            <Preferences className="flex shrink-0 border-t border-rule bg-raised p-3 sm:hidden" />
          </div>
        </Dialog>
      ) : null}
      {help ? <ShortcutsDialog items={items} current={current?.id} onClose={() => setHelp(false)} /> : null}
    </div>
  );
}
