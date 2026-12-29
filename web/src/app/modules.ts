/**
 * Items of the sidebar (spec 0033, FR-005): the Dashboard, the modules of
 * the edition in the order of `GET /api/v1/modules` (the order of the TUI),
 * then Docker and Settings. The numbered items take the keys `1` to `9` and
 * `0`, as in the TUI; the Dashboard is where `Esc` returns.
 *
 * Migration (spec 0048, DEC-001): while the migration from SetupVibe 1 is
 * possible, its item sits right after the Dashboard, in the same group,
 * with the pending mark and the key `M`, outside the numbering, so the keys
 * 1 to 9 and 0 never move.
 */
import type { LucideIcon } from "lucide-react";
import { addWebMessages } from "../i18n/web-messages.ts";
import { conceptIcon } from "../lib/icons.ts";
import { keyForIndex } from "../lib/shortcuts.ts";
import type { ModuleEntry } from "../lib/types.ts";

// Labels of the Docker views added by specs 0114 and 0115 and Tailscale views added by spec 0117, next to the views, so every screen that draws the sidebar (the app and the mockup) has them.
addWebMessages({
  "pt-BR": {
    "dk.nodes": "Nós",
    "dk.secrets": "Segredos",
    "dk.configs": "Configs",
    "dk.logHistory": "Histórico de logs",
    "view.tailscale.credential": "Credencial",
    "view.tailscale.network": "Rede",
    "tab.machines": "Máquinas",
    "sub.machines": "Outras máquinas que você gerencia por SSH",
    "view.machines.list": "Lista",
    "view.machines.keys": "Chaves",
    "view.machines.runs": "Histórico",
  },
  en: {
    "dk.nodes": "Nodes",
    "dk.secrets": "Secrets",
    "dk.configs": "Configs",
    "dk.logHistory": "Log history",
    "view.tailscale.credential": "Credential",
    "view.tailscale.network": "Network",
    "tab.machines": "Machines",
    "sub.machines": "Other machines you manage over SSH",
    "view.machines.list": "List",
    "view.machines.keys": "Keys",
    "view.machines.runs": "History",
  },
});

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
  /** Labelled stretch of the sidebar the item sits in (spec 0044, DEC-013). */
  group: NavGroup;
  /**
   * Views of a module whose screens hold different content (spec 0046,
   * FR-001): each is a child of the item in the sidebar, with its own
   * address. The first view is the route of the item itself.
   */
  views?: NavView[];
  /** Something waits here: the mark of the Migration item (spec 0048). */
  pending?: boolean;
}

/** A view of a module: a child of its item in the sidebar, or a tab of the page when the sidebar is collapsed. */
export interface NavView {
  id: string;
  route: string;
  labelKey: string;
  icon: LucideIcon;
}

/**
 * Only the modules whose views answer different tasks get children
 * (spec 0046, DEC-001): Tailscale, Machine, Docker and Settings. Sibling
 * views that are short stay as tabs inside the page.
 */
const VIEWS: Record<string, ReadonlyArray<readonly [id: string, labelKey: string, concept: string]>> = {
  tailscale: [
    ["", "view.tailscale.self", "self"],
    ["peers", "view.tailscale.peers", "peers"],
    ["check", "view.tailscale.check", "health"],
  ],
  // Spec 0049: the editions that manage Tailscale add Services, Funnel and Settings, in the order of the TUI; spec 0117 adds Credential and Network after Settings.
  "tailscale-manager": [
    ["", "view.tailscale.self", "self"],
    ["services", "view.tailscale.services", "services"],
    ["funnel", "view.tailscale.funnel", "funnel"],
    ["panel", "view.tailscale.panel", "panel"],
    ["settings", "view.tailscale.settings", "settings"],
    ["credential", "view.tailscale.credential", "key"],
    ["network", "view.tailscale.network", "network"],
    ["peers", "view.tailscale.peers", "peers"],
    ["check", "view.tailscale.check", "health"],
  ],
  machine: [
    ["", "view.machine.summary", "host"],
    ["cpu", "view.machine.cpu", "cpu"],
    ["memory", "view.machine.memory", "memory"],
    ["storage", "view.machine.storage", "storage"],
    ["network", "view.machine.network", "network"],
    ["containers", "view.machine.containers", "containers"],
    ["processes", "view.machine.processes", "processes"],
  ],
  machines: [
    ["", "view.machines.list", "machines"],
    ["keys", "view.machines.keys", "key"],
    ["runs", "view.machines.runs", "history"],
  ],
  docker: [
    ["", "dk.containers", "containers"],
    ["services", "dk.services", "services"],
    ["stacks", "dk.stacks", "stacks"],
    ["networks", "dk.networks", "networks"],
    ["volumes", "dk.volumes", "volumes"],
    ["images", "dk.images", "images"],
    ["nodes", "dk.nodes", "host"],
    ["secrets", "dk.secrets", "secrets"],
    ["configs", "dk.configs", "files"],
    ["logs/history", "dk.logHistory", "runs"],
  ],
  settings: [
    ["", "view.settings.access", "security"],
    ["secrets", "view.settings.secrets", "secrets"],
    ["edition", "view.settings.edition", "edition"],
    ["appearance", "view.settings.appearance", "appearance"],
  ],
};

/** Editions that manage Tailscale (capability `tailscale-serve`, spec 0049): Remote, Server, Linux and Omarchy. */
export const TAILSCALE_MANAGERS: ReadonlySet<string> = new Set(["remote", "server", "linux", "omarchy"]);

/** Editions that manage Proxmox (capability `proxmox`, spec 0090): Remote, Omarchy, Linux and Server. */
export const PROXMOX_EDITIONS: ReadonlySet<string> = new Set(["remote", "omarchy", "linux", "server"]);

/** Editions that manage Ansible projects (capability `ansible`, spec 0109): every one but Windows, where Ansible does not run. */
export const ANSIBLE_EDITIONS: ReadonlySet<string> = new Set(["remote", "macos", "wsl", "omarchy", "linux", "server"]);

/** Editions that manage SSH machines (spec 0118, DEC-002): Remote, Server, Linux and Omarchy. */
export const MACHINES_EDITIONS: ReadonlySet<string> = new Set(["remote", "server", "linux", "omarchy"]);

/** The views of a module at its route, or none; `edition` picks the Tailscale views of a manager edition. */
export function viewsOf(id: string, route: string, edition?: string): NavView[] | undefined {
  const key = id === "tailscale" && edition && TAILSCALE_MANAGERS.has(edition) ? "tailscale-manager" : id;
  return VIEWS[key]?.map(([view, labelKey, concept]) => ({ id: view || "main", route: view ? `${route}/${view}` : route, labelKey, icon: conceptIcon(concept) }));
}

/** The view of a path inside an item: the exact route of a child, a subpage under it, or the first view. */
export function viewForPath(item: NavItem | undefined, path: string): NavView | undefined {
  if (!item?.views) return undefined;
  if (item.id === "docker" && path.startsWith("/docker/logs/history")) {
    return item.views.find((view) => view.id === "logs/history") ?? item.views[0];
  }
  if (item.id === "docker" && path.startsWith("/docker/logs/service/")) {
    return item.views.find((view) => view.id === "services") ?? item.views[0];
  }
  if (item.id === "docker" && path.startsWith("/docker/swarm/")) {
    return item.views.find((view) => view.id === "nodes") ?? item.views[0];
  }
  return item.views.find((view) => view.route === path || (view.id !== "main" && path.startsWith(`${view.route}/`))) ?? item.views[0];
}

/** The id of the open view of a module page ("main" for the first one), from the path. */
export function viewIdOf(path: string, route: string): string {
  return path.startsWith(`${route}/`) ? path.slice(route.length + 1).split("/")[0]! : "main";
}

/**
 * Groups of the sidebar. The list keeps the TUI order and its keys; only the
 * drawing gathers the items, with the shortcuts at the top, About alone at the
 * end, and System, Tailscale and Docker as groups of their own whose items are
 * their views. A module the map does not know
 * stays in the group of the item before it.
 */
export type NavGroup = "home" | "machine" | "docker" | "tailscale" | "env" | "health" | "virtual" | "service" | "end";

/** Shortcuts at the two ends of the sidebar: they are always in reach. */
export const foldable = (group: NavGroup) => group !== "home" && group !== "end";

const GROUPS: Record<string, NavGroup> = {
  dashboard: "home",
  inventory: "env",
  user: "env",
  doctor: "health",
  logs: "health",
  tailscale: "tailscale",
  machine: "machine",
  about: "end",
  qemu: "virtual",
  proxmox: "virtual",
  ansible: "virtual",
  machines: "virtual",
  wsl: "virtual",
  docker: "docker",
  settings: "service",
};

/** The groups that are one module: the name of the group is the module and the items are its views. */
export const ownGroup = (group: NavGroup) => group === "machine" || group === "docker" || group === "tailscale";

/** Order of the groups in the sidebar. */
const ORDER: readonly NavGroup[] = ["home", "machine", "env", "tailscale", "docker", "health", "virtual", "service", "end"];

/** The items gathered by group, in the order of the sidebar. */
export function groupNav(items: readonly NavItem[]): Array<{ group: NavGroup; items: NavItem[] }> {
  const groups: Array<{ group: NavGroup; items: NavItem[] }> = [];
  for (const item of items) {
    const known = groups.find(({ group }) => group === item.group);
    if (known) known.items.push(item);
    else groups.push({ group: item.group, items: [item] });
  }
  return groups.sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group));
}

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
export function navItems(modules: readonly ModuleEntry[], dockerEnabled: boolean, migration = false, edition?: string): NavItem[] {
  const numbered: Array<Omit<NavItem, "key" | "group">> = modules
    .filter((module) => module.id !== "docker" && module.id !== "service")
    .map((module) => ({ id: module.id, route: pageOf(module.id), labelKey: `tab.${module.id}`, subKey: `sub.${module.id}`, icon: conceptIcon(module.id) }));
  // Spec 0090: the list of modules comes from the screens of the TUI; until it brings Proxmox, the edition does.
  if (edition && PROXMOX_EDITIONS.has(edition) && !numbered.some((item) => item.id === "proxmox")) {
    numbered.push({ id: "proxmox", route: "/proxmox", labelKey: "tab.proxmox", subKey: "sub.proxmox", icon: conceptIcon("proxmox") });
  }
  // Spec 0109: the same for Ansible.
  if (edition && ANSIBLE_EDITIONS.has(edition) && !numbered.some((item) => item.id === "ansible")) {
    numbered.push({ id: "ansible", route: "/ansible", labelKey: "tab.ansible", subKey: "sub.ansible", icon: conceptIcon("ansible") });
  }
  // Spec 0118: managed SSH machines, without a digit key so existing shortcuts stay unchanged.
  if (edition && MACHINES_EDITIONS.has(edition) && !numbered.some((item) => item.id === "machines")) {
    numbered.push({ id: "machines", route: "/machines", labelKey: "tab.machines", subKey: "sub.machines", icon: conceptIcon("machines") });
  }
  numbered.push({ id: "docker", route: "/docker", labelKey: "nav.docker", subKey: "sub.docker", icon: conceptIcon("docker"), disabled: !dockerEnabled });
  numbered.push({ id: "settings", route: "/settings", labelKey: "nav.settings", subKey: "settings.sub", icon: conceptIcon("settings") });
  // Ten digits for the keys, and none moves when a module arrives: Ansible (spec 0109) takes one only after all the others, and with more than ten of them (Omarchy, spec 0090) Proxmox stays without; Machines (spec 0118) stays without a digit.
  const older = numbered.filter((item) => item.id !== "ansible" && item.id !== "machines");
  const keyed = older.length > 10 ? older.filter((item) => item.id !== "proxmox") : [...older, ...numbered.filter((item) => item.id === "ansible")].slice(0, 10);
  let group: NavGroup = "env";
  return [
    { id: "dashboard", route: "/", labelKey: "nav.dashboard", subKey: "dash.sub", icon: conceptIcon("dashboard"), key: "Esc", group: "home" },
    ...(migration ? [{ id: "migrate", route: "/migrate", labelKey: "mig.title", subKey: "migp.sub", icon: conceptIcon("migrate"), key: "M", group: "home" as const, pending: true }] : []),
    ...numbered.map((item) => {
      group = GROUPS[item.id] ?? group;
      const index = keyed.indexOf(item);
      return { ...item, key: index < 0 ? "" : keyForIndex(index) ?? "", group, views: viewsOf(item.id, item.route, edition) };
    }),
    // The API explorer (spec 0050, DEC-001): last of the Service group, without a number key, so the keys 1-9 of the modules stay as they were.
    { id: "api", route: "/api-docs", labelKey: "nav.api", subKey: "api.sub", icon: conceptIcon("api"), key: "", group: "service" },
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
