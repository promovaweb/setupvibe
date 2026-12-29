/**
 * `tui` command: opens the terminal interface explicitly.
 * Without arguments the binary already opens the TUI; this command exists
 * for scripts and to allow `--tab` regardless of the configuration.
 *
 * The accepted tabs depend on the edition: Windows and WSL add `wsl` (the
 * distributions screen) and Omarchy adds `qemu` (the virtual machines
 * screen). `createTuiCommand(id)` builds the command for one edition, so the
 * help, the completion and the OpenCLI document list only the tabs that exist.
 */
import { EDITION_CAPABILITIES, type EditionId } from "../../app/edition.ts";
import { STANDARD_TABS, wslTabs } from "../../config/settings.ts";
import { hasDocker } from "../../../commands/docker.ts";
import { PARITY_EDITIONS } from "../../../parity.ts";
import { manifest } from "../../app/manifest.ts";
import { ExitCode } from "../../app/exit-codes.ts";
import { error } from "../../app/errors.ts";
import type { Command } from "../registry.ts";

/** Extra tab of an edition: `wsl` on Windows and WSL, `qemu` on Omarchy. */
export function virtualTabs(id: EditionId): string[] {
  if (id === "omarchy") return ["qemu"];
  if (id === "windows" || id === "wsl") return ["wsl"];
  return [];
}

/** Builds the `tui` command with the tabs of the edition `id`. */
export function createTuiCommand(id: EditionId): Command {
  // The Docker module (spec 0034) and the Service module (spec 0033) close the list on the editions with the service.
  const extra = [...virtualTabs(id), ...(EDITION_CAPABILITIES[id].includes("proxmox") ? ["proxmox"] : []), ...(EDITION_CAPABILITIES[id].includes("ansible") ? ["ansible"] : []), ...(PARITY_EDITIONS.includes(id) ? ["machines"] : []), ...(hasDocker(id) ? ["docker"] : []), ...(PARITY_EDITIONS.includes(id) ? ["service"] : [])];
  const tabs = id === "wsl" ? wslTabs() : [...STANDARD_TABS, ...extra];
  const modules = id === "wsl"
    ? ["Logs", "Tailscale", "Machine", "About", "WSL", "Ansible"]
    : ["Inventory", "User", "Doctor", "Logs", "Tailscale", "Machine", "About", ...(extra.includes("wsl") ? ["WSL"] : extra.includes("qemu") ? ["QEMU"] : []), ...(extra.includes("proxmox") ? ["Proxmox"] : []), ...(extra.includes("ansible") ? ["Ansible"] : []), ...(extra.includes("machines") ? ["Machines"] : []), ...(extra.includes("service") ? ["Docker", "Service"] : extra.includes("docker") ? ["Docker"] : [])];
  return {
    name: "tui",
    description: `Open the terminal interface: the Home with one card per module (${modules.join(", ")}). Requires a TTY.`,
    options: [
      {
        name: "--tab",
        argument: { name: "tab", values: tabs },
        description: "Initial tab. Overrides tui.initialTab from settings.json.",
      },
    ],
    exitCodes: [ExitCode.NO_TTY],
    interactive: true,
    examples: [`${manifest.bin}`, `${manifest.bin} tui --tab about`, ...extra.map((tab) => `${manifest.bin} tui --tab ${tab}`)],
    run: async (ctx) => {
      if (!process.stdin.isTTY || !process.stdout.isTTY) {
        throw error.noTty(`The TUI needs an interactive terminal. Use "${manifest.bin} --help" for the commands.`);
      }
      const { startTui } = await import("../../tui/index.ts");
      const tab = typeof ctx.options.tab === "string" ? ctx.options.tab : undefined;
      await startTui({ initialTab: tab, chooseEdition: ctx.chooseEdition });
      return { data: { closed: true }, text: "" };
    },
  };
}

/**
 * Command of the editions without an extra tab. The registry in
 * `shared/core/cli/commands.ts` should call `createTuiCommand(id)` instead.
 */
export const tuiCommand: Command = createTuiCommand("linux");
