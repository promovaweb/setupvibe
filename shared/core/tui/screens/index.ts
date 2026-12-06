/**
 * TUI screen registry.
 *
 * `home` is the bento grid shown at start; `screens` are the modules every
 * edition has, in the order of their number keys. `availableScreens()` adds
 * the screen of the edition: `wsl` (distributions) on Windows and WSL, `qemu`
 * (virtual machines) on Omarchy, as the eighth module. The WSL edition keeps
 * only Logs, Tailscale, Machine and About next to its WSL screen. The SetupVibe screens
 * live in shared/tui/; About comes from the core, with its title in the TUI
 * language.
 */
import { edition } from "../../app/edition.ts";
import { aboutScreen } from "./about.ts";
import { doctorScreen, inventoryScreen, logsScreen, userScreen } from "../../../tui/screens.ts";
import { tailscaleScreen } from "../../../tui/tailscale.ts";
import { machineScreen } from "../../../tui/machine.ts";
import { createHomeScreen } from "../../../tui/home.ts";
import { createVirtualScreen } from "../../../tui/virtual.ts";
import { tr } from "../../../tui/i18n.ts";
import type { Screen } from "../screen.ts";
import { WSL_HIDDEN_TABS } from "../../config/settings.ts";

/** About with its title read at mount time, in the TUI language. */
const about: Screen = Object.defineProperty({ ...aboutScreen }, "title", { get: () => tr("tab.about"), enumerable: true });

export const screens: readonly Screen[] = [inventoryScreen, userScreen, doctorScreen, logsScreen, tailscaleScreen, machineScreen, about];

const wsl = createVirtualScreen("wsl");
const qemu = createVirtualScreen("qemu");

/** Modules of the active edition. Windows and WSL manage the same distributions of the host. */
export function availableScreens(): readonly Screen[] {
  switch (edition().id) {
    case "windows":
      return [...screens, wsl];
    case "wsl":
      // Inventory, User and Doctor run Linux stack commands that the WSL host edition lacks.
      return [...screens.filter((screen) => !WSL_HIDDEN_TABS.includes(screen.id)), wsl];
    case "omarchy":
      return [...screens, qemu];
    default:
      return screens;
  }
}

export const home: Screen = createHomeScreen(availableScreens);
