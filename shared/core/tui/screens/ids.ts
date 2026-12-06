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
 * Linux and Omarchy add `docker` (spec 0034) and end with `service` (spec
 * 0033), the four editions with the service. The WSL edition keeps only
 * the modules outside `WSL_HIDDEN_TABS` next to its WSL screen.
 */
import { currentEditionId, type EditionId } from "../../app/edition.ts";
import { WSL_HIDDEN_TABS } from "../../config/settings.ts";
import { hasDocker } from "../../../commands/docker.ts";
import { PARITY_EDITIONS } from "../../../parity.ts";

/** Modules every edition has, in order. */
export const BASE_SCREEN_IDS: readonly string[] = Object.freeze(["inventory", "user", "doctor", "logs", "tailscale", "machine", "about"]);

/** Module ids of an edition, in the order of the TUI. */
export function screenIds(id: EditionId = currentEditionId()): string[] {
  // parity.ts names the editions with the service without importing the service commands (no import cycle).
  const withDocker = (list: string[]) => [...list, ...(hasDocker(id) ? ["docker"] : []), ...(PARITY_EDITIONS.includes(id) ? ["service"] : [])];
  switch (id) {
    case "windows":
      return [...BASE_SCREEN_IDS, "wsl"];
    case "wsl":
      return [...BASE_SCREEN_IDS.filter((screen) => !WSL_HIDDEN_TABS.includes(screen)), "wsl"];
    case "omarchy":
      return withDocker([...BASE_SCREEN_IDS, "qemu"]);
    default:
      return withDocker([...BASE_SCREEN_IDS]);
  }
}
