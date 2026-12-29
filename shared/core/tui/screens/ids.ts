/**
 * Ids of the TUI modules of each edition, in the order of their number keys,
 * without importing a screen.
 *
 * `availableScreens()` (screens/index.ts) maps these ids to the screens, and
 * `shared/overview.ts` (the TUI Home and `GET /api/v1/overview`) reads them
 * directly: the overview must not import the TUI, because the Home screen
 * imports the overview (an import cycle left `screens` uninitialized when a
 * test loaded the overview first).
 *
 * Every edition has Inventory, User, Doctor, Logs, Tailscale, Machine and
 * About; Windows and WSL add `wsl`, Omarchy adds `qemu`; Remote, Server,
 * Linux and Omarchy add `proxmox` (spec 0090) and `docker` (spec 0034) and
 * end with `service` (spec 0033), the four editions with the service. Every
 * edition but Windows adds `ansible` (spec 0109), after Proxmox. The WSL
 * edition keeps only the modules outside `WSL_HIDDEN_TABS` next to its WSL screen.
 * The four editions with the service add `machines` (spec 0118), after Ansible.
 */
import { currentEditionId, EDITION_CAPABILITIES, type EditionId } from "../../app/edition.ts";
import { WSL_HIDDEN_TABS } from "../../config/settings.ts";
import { hasDocker } from "../../../commands/docker.ts";
import { PARITY_EDITIONS } from "../../../parity.ts";

/** Modules every edition has, in order. */
export const BASE_SCREEN_IDS: readonly string[] = Object.freeze(["inventory", "user", "doctor", "logs", "tailscale", "machine", "about"]);

/** Module ids of an edition, in the order of the TUI. */
export function screenIds(id: EditionId = currentEditionId()): string[] {
  // parity.ts names the editions with the service without importing the service commands (no import cycle).
  const withDocker = (list: string[]) => [...list, ...(EDITION_CAPABILITIES[id].includes("proxmox") ? ["proxmox"] : []), ...(EDITION_CAPABILITIES[id].includes("ansible") ? ["ansible"] : []), ...(PARITY_EDITIONS.includes(id) ? ["machines"] : []), ...(hasDocker(id) ? ["docker"] : []), ...(PARITY_EDITIONS.includes(id) ? ["service"] : [])];
  switch (id) {
    case "windows":
      return [...BASE_SCREEN_IDS, "wsl"];
    case "wsl":
      return [...BASE_SCREEN_IDS.filter((screen) => !WSL_HIDDEN_TABS.includes(screen)), "wsl", "ansible"];
    case "omarchy":
      return withDocker([...BASE_SCREEN_IDS, "qemu"]);
    default:
      return withDocker([...BASE_SCREEN_IDS]);
  }
}

/**
 * Modules that take a digit key, in order: 1 to 9 and 0 for the tenth. Past
 * ten the newest ones stay without a digit, first Machines (spec 0118), then Ansible (spec 0109) and then
 * Proxmox (spec 0090), so every other module keeps the key it had; the web
 * sidebar follows the same rule (web/src/app/modules.ts).
 */
export function keyedModules<T extends { id: string }>(modules: readonly T[]): T[] {
  return ["machines", "ansible", "proxmox"].reduce((left, id) => (left.length > 10 ? left.filter((module) => module.id !== id) : left), [...modules]);
}
