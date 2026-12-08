/**
 * Frame of every signed-in screen: the top bar, the sidebar and the content.
 *
 * From 60rem up the sidebar is fixed and collapses to icons; under that it
 * opens as a panel from the Menu button and closes when an item is chosen.
 * The shell owns the keyboard shortcuts of the TUI: digits open the numbered
 * modules, `?` opens the help, `Esc` closes the open dialog or returns to the
 * dashboard. The listener is registered once and reads the modules, the
 * path and the navigation of the latest render through a ref, so a key
 * pressed the moment a screen shows acts on that screen, not on the one of
 * the render that registered the listener (spec 0043, FR-008). The content is capped and centred, so at wide screens only the
 * gutters grow. The update banner of spec 0038 sits at the top of the
 * content, inside `main`, so it never pushes the fixed sidebar.
 */
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useLocation } from "wouter";
import { itemForPath, navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { shortcutFor } from "../../lib/shortcuts.ts";
import { Button } from "../ui/button.tsx";
import { Dialog, closeTopDialog } from "../ui/dialog.tsx";
import { UpdateBanner } from "../update/UpdateBanner.tsx";
import { AppSidebar } from "./AppSidebar.tsx";
import { ShortcutsDialog } from "./ShortcutsDialog.tsx";
import { Preferences, TopBar } from "./TopBar.tsx";

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const { modules, session } = useApp();
  const [path, navigate] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const items = useMemo(() => navItems(modules, session?.dockerEnabled ?? false), [modules, session?.dockerEnabled]);
  const current = itemForPath(items, path);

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
      if (action.type === "help") {
        event.preventDefault();
        setHelp(true);
        return;
      }
      const target = items.find((item) => item.key === String(action.number));
      if (target) navigate(target.route);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="min-h-dvh">
      <a href="#sv-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-600 focus:rounded-sm focus:bg-paper focus:px-3 focus:py-2">
        {t("app.skip")}
      </a>
      <TopBar current={current ? t(current.labelKey) : ""} menuOpen={menu} onMenu={() => setMenu(true)} onShortcuts={() => setHelp(true)} onSettings={() => navigate("/settings")} />
      <div className={`grid grid-cols-1 ${collapsed ? "lg:grid-cols-[var(--sidebar-collapsed)_minmax(0,1fr)]" : "lg:grid-cols-[var(--sidebar)_minmax(0,1fr)]"}`}>
        <aside className="sticky top-(--topbar) hidden h-[calc(100dvh-var(--topbar))] flex-col justify-between overflow-y-auto border-r border-rule bg-paper-2 lg:flex">
          <AppSidebar items={items} collapsed={collapsed} />
          <div className="flex justify-end border-t border-rule p-2">
            <Button variant="ghost" size="icon" aria-label={t(collapsed ? "nav.expand" : "nav.collapse")} aria-pressed={collapsed} onClick={() => setCollapsed((value) => !value)}>
              {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
            </Button>
          </div>
        </aside>
        <main id="sv-content" tabIndex={-1} className="min-w-0 outline-none">
          <UpdateBanner />
          <div className="mx-auto flex w-full max-w-(--container) flex-col gap-6 p-4 lg:p-6">{children}</div>
        </main>
      </div>
      {menu ? (
        <Dialog variant="sheet" title={t("nav.modules")} onClose={() => setMenu(false)} closeLabel={t("nav.closeMenu")}>
          <div id="sv-menu" className="-m-4">
            <AppSidebar items={items} onNavigate={() => setMenu(false)} />
            <Preferences className="flex border-t border-rule p-4 sm:hidden" />
          </div>
        </Dialog>
      ) : null}
      {help ? <ShortcutsDialog items={items} current={current?.id} onClose={() => setHelp(false)} /> : null}
    </div>
  );
}
