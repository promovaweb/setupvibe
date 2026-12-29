/**
 * TUI screen registry.
 *
 * `home` is the bento grid shown at start; `screens` are the modules every
 * edition has, in the order of their number keys. `availableScreens()` adds
 * the screen of the edition: `wsl` (distributions) on Windows and WSL, `qemu`
 * (virtual machines) on Omarchy, as the eighth module. Remote, Server, Linux
 * and Omarchy end with `proxmox` (spec 0090), `docker` (spec 0034) and
 * `service`, after About and QEMU. Every edition but Windows has `ansible`
 * (spec 0109), after Proxmox, and the four with the service have `machines`
 * (spec 0118) after Ansible. The WSL edition keeps
 * only Logs, Tailscale, Machine and About next to its WSL screen. The SetupVibe screens
 * live in shared/tui/; About comes from the core, with its title in the TUI
 * language.
 */
import { edition } from "../../app/edition.ts";
import { aboutScreen } from "./about.ts";
import { doctorScreen, inventoryScreen, logsScreen, userScreen } from "../../../tui/screens.ts";
import { tailscaleScreen } from "../../../tui/tailscale.ts";
import { dockerScreen } from "../../../tui/docker.ts";
import { createAnsibleScreen } from "../../../tui/ansible.ts";
import { createMachinesScreen } from "../../../tui/machines.ts";
import { createProxmoxScreen } from "../../../tui/proxmox.ts";
import { serviceScreen } from "../../../tui/service.ts";
import { machineScreen } from "../../../tui/machine.ts";
import { createHomeScreen } from "../../../tui/home.ts";
import { createVirtualScreen } from "../../../tui/virtual.ts";
import { migrateScreen } from "../../../tui/migrate.ts";
import { tr } from "../../../tui/i18n.ts";
import type { Screen } from "../screen.ts";
import { BASE_SCREEN_IDS, screenIds } from "./ids.ts";

/** About with its title read at mount time, in the TUI language. */
const about: Screen = Object.defineProperty({ ...aboutScreen }, "title", { get: () => tr("tab.about"), enumerable: true });

export const screens: readonly Screen[] = [inventoryScreen, userScreen, doctorScreen, logsScreen, tailscaleScreen, machineScreen, about];

const wsl = createVirtualScreen("wsl");
const qemu = createVirtualScreen("qemu");
const proxmox = createProxmoxScreen();
const ansible = createAnsibleScreen();
const machines = createMachinesScreen();

/** Modules of the active edition. Windows and WSL manage the same distributions of the host. */
export function availableScreens(): readonly Screen[] {
  // The ids and their order come from ids.ts, which the overview reads without the TUI.
  const ids = screenIds(edition().id);
  // A screen pushed into `screens` (tests register one this way) wins over the built-in one of the same id.
  const byId = new Map<string, Screen>([wsl, qemu, proxmox, ansible, machines, dockerScreen, serviceScreen, ...screens].map((screen) => [screen.id, screen]));
  const list = ids.map((id) => byId.get(id)!);
  const extra = screens.filter((screen) => !BASE_SCREEN_IDS.includes(screen.id) && !ids.includes(screen.id));
  // Extra screens join right after the shared modules, as when `screens` was the list itself.
  const at = list.findIndex((screen) => !BASE_SCREEN_IDS.includes(screen.id));
  if (extra.length) list.splice(at < 0 ? list.length : at, 0, ...extra);
  return list;
}

export const home: Screen = createHomeScreen(availableScreens);

/**
 * Screens outside the numbered modules (spec 0048): the Migration screen
 * opens by `M` and from the Home only while the migration is possible, and
 * by id always (the setting tui.initialTab, the tests), to say there is
 * nothing to migrate.
 */
export const extraScreens: readonly Screen[] = [migrateScreen];
