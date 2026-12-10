/**
 * The views of the open module as tabs under the page header (spec 0046,
 * FR-002), for when the sidebar does not list them: collapsed to icons, or
 * under 60rem, where the sidebar is the menu of small screens. With the
 * sidebar expanded from 60rem up the children are in the sidebar and this
 * strip hides by class (`lg:hidden`), so the page has one way to each view.
 *
 * The shell says which module is open and whether the sidebar is collapsed
 * through `ShellViewContext`; PageHeader draws the strip right under the
 * title, so every module page gets it without a line of its own.
 */
import { createContext, useContext } from "react";
import { useLocation } from "wouter";
import type { NavItem } from "../../app/modules.ts";
import { viewForPath } from "../../app/modules.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { cn } from "../../lib/cn.ts";
import { Tabs, useTabsId } from "../ui/tabs.tsx";

export const ShellViewContext = createContext<{ item?: NavItem; collapsed: boolean }>({ collapsed: false });

export function ViewTabs() {
  const { t } = useI18n();
  const base = useTabsId();
  const [path] = useLocation();
  const { item, collapsed } = useContext(ShellViewContext);
  if (!item?.views || item.disabled) return null;
  const view = viewForPath(item, path);
  return (
    <Tabs
      base={base}
      marker="data-view-tabs"
      controls="sv-content"
      label={t(item.labelKey)}
      value={view?.id ?? item.views[0]!.id}
      items={item.views.map((entry) => ({ id: entry.id, label: t(entry.labelKey), href: entry.route, icon: entry.icon }))}
      className={cn("-mt-2", !collapsed && "lg:hidden")}
    />
  );
}
