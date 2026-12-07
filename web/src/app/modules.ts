/**
 * Items of the sidebar (spec 0033, FR-005): the Dashboard, the modules of
 * the edition in the order of `GET /api/v1/modules` (the order of the TUI),
 * then Docker and Settings. The numbered items take the keys `1` to `9` and
 * `0`, as in the TUI; the Dashboard is where `Esc` returns.
 */
import { Box, Container, Cpu, Info, LayoutDashboard, MonitorCog, Network, Package, ScrollText, Settings, Stethoscope, Users, type LucideIcon } from "lucide-react";
import { keyForIndex } from "../lib/shortcuts.ts";
import type { ModuleEntry } from "../lib/types.ts";

export interface NavItem {
  id: string;
  route: string;
  /** Message key of the label. */
  labelKey: string;
  /** Message key of the one-line description, when the TUI has one. */
  subKey?: string;
  icon: LucideIcon;
  /** Key that opens the item: a digit, or `Esc` for the Dashboard. */
  key: string;
  disabled?: boolean;
}

const ICONS: Record<string, LucideIcon> = {
  inventory: Package,
  user: Users,
  doctor: Stethoscope,
  logs: ScrollText,
  tailscale: Network,
  machine: Cpu,
  about: Info,
  // A screen with a cog: virtual machines, not the box of Inventory or the container of Docker (finish review of spec 0041).
  qemu: MonitorCog,
  wsl: Box,
  docker: Container,
};

/**
 * Address of each module in the web. `GET /api/v1/modules` names the read
 * route of the API (`/api/v1/users`), which is not a page: the page of a
 * module is `/<id>`, except Users.
 */
const PAGES: Record<string, string> = { user: "/users" };

/** Page of a module id. */
export function pageOf(id: string): string {
  return PAGES[id] ?? `/${id}`;
}

/** Builds the sidebar from the modules of the edition and the Docker access. */
export function navItems(modules: readonly ModuleEntry[], dockerEnabled: boolean): NavItem[] {
  const numbered: Array<Omit<NavItem, "key">> = modules
    .filter((module) => module.id !== "docker" && module.id !== "service")
    .map((module) => ({ id: module.id, route: pageOf(module.id), labelKey: `tab.${module.id}`, subKey: `sub.${module.id}`, icon: ICONS[module.id] ?? Box }));
  numbered.push({ id: "docker", route: "/docker", labelKey: "nav.docker", subKey: "sub.docker", icon: Container, disabled: !dockerEnabled });
  numbered.push({ id: "settings", route: "/settings", labelKey: "nav.settings", subKey: "settings.sub", icon: Settings });
  return [
    { id: "dashboard", route: "/", labelKey: "nav.dashboard", subKey: "dash.sub", icon: LayoutDashboard, key: "Esc" },
    ...numbered.map((item, index) => ({ ...item, key: keyForIndex(index) ?? "" })),
  ];
}

/** True when a route matches the current path, either exactly or as a parent segment (such as `/inventory` for `/inventory/:id`). */
export function matchesRoute(route: string, path: string): boolean {
  return route === path || (route !== "/" && path.startsWith(`${route}/`));
}

/** Item of a path: the exact route, a parent module segment, or the Dashboard for `/`. */
export function itemForPath(items: readonly NavItem[], path: string): NavItem | undefined {
  return items.find((item) => matchesRoute(item.route, path));
}
