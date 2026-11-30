/**
 * `tui` command: opens the terminal interface explicitly.
 * Without arguments the binary already opens the TUI; this command exists
 * for scripts and to allow `--tab` regardless of the configuration.
 */
import type { EditionId } from "../../app/edition.ts";
import { STANDARD_TABS } from "../../config/settings.ts";
import { manifest } from "../../app/manifest.ts";
import { ExitCode } from "../../app/exit-codes.ts";
import { error } from "../../app/errors.ts";
import type { Command } from "../registry.ts";

/** Materializa as abas no contexto da edição, inclusive durante a geração de completion. */
export function createTuiCommand(id: EditionId): Command {
  const virtualTabs = id === "omarchy" ? ["qemu"] : ["windows", "wsl"].includes(id) ? ["wsl"] : [];
  return {
    name: "tui",
    description: "Abra a TUI em um terminal. Windows e WSL incluem a tela de distros, e Omarchy inclui a tela QEMU.",
    options: [
      {
        name: "--tab",
        argument: { name: "tab", values: [...STANDARD_TABS, ...virtualTabs] },
        description: "Initial tab. Overrides tui.initialTab from settings.json.",
      },
    ],
    exitCodes: [ExitCode.NO_TTY],
    interactive: true,
    examples: [`${manifest.bin}`, `${manifest.bin} tui --tab about`],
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
