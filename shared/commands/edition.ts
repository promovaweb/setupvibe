import { EDITIONS, edition, isEdition, type EditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command } from "../core/cli/registry.ts";
import { backupFile, readState, statePath, writeState, type StateReadOptions } from "../state/store.ts";
import { ALL_SYSTEMS, type Inventory } from "../inventory.ts";
import { detectSystem, hasGraphicalSession, unsupportedReason, type DetectedSystem } from "../system/detect.ts";
import { isRoot } from "../exec/runner.ts";

export const EDITION_REQUIRED = `Escolha com setupvibe <${EDITIONS.join("|")}> <comando> ou setupvibe edition set <edição>.`;

/** Edição nativa para automação quando não há preferência salva. */
export function platformEdition(platform: NodeJS.Platform = process.platform): EditionId | undefined {
  if (platform === "win32") return "windows";
  if (platform === "darwin") return "macos";
  return undefined;
}

/** Indica o sucessor do Desktop antes de a pessoa confirmar a troca. */
export function desktopSuccessor(system: DetectedSystem, platform = process.platform): EditionId | undefined {
  if (system.unsupportedReason) return undefined;
  if (platform === "win32" && system.windowsProduct !== "WinNT") return undefined;
  if (platform !== "linux") return platformEdition(platform);
  if (system.system === "omarchy") return "omarchy";
  if (["debian", "ubuntu"].includes(system.id)) return "remote";
  return undefined;
}

export function savedEdition(options?: StateReadOptions): EditionId | undefined {
  const { edition } = readState<Record<string, unknown>>("edition.json", {}, options);
  return isEdition(edition) ? edition : undefined;
}

export function suggestedEdition(system?: DetectedSystem, platform = process.platform): EditionId {
  const detected = system ?? detectSystem(ALL_SYSTEMS);
  const native = platformEdition(platform);
  if (native) return editionRefusal(native, detected, platform) ? "desktop" : native;
  if (detected.system === "omarchy") return "omarchy";
  const graphical = !detected.headless || (!system && platform === "linux" && hasGraphicalSession());
  if (platform !== "linux" || graphical) return "desktop";
  return desktopSuccessor(detected, platform) ?? "desktop";
}

export function editionRefusal(id: EditionId, system: DetectedSystem, platform = process.platform): string | undefined {
  const host = `${system.name} (${system.arch})`;
  if (id === "macos" && platform !== "darwin") return `macOS requer um host Apple com macOS. Sistema encontrado: ${host}.`;
  if (id === "windows" || id === "wsl") {
    if (platform !== "win32") return `A edição ${id} requer o host Windows x64. Sistema encontrado: ${host}.`;
    if (system.windowsProduct !== "WinNT") return `A edição ${id} requer Windows cliente. Sistema encontrado: ${host} (${system.windowsProduct ?? "tipo desconhecido"}).`;
  }
  if (id === "macos" || id === "windows" || id === "wsl") {
    const expected = id === "macos" ? "macos" : "windows";
    return system.unsupportedReason ?? unsupportedReason(system.system, system.version, system.arch, [expected]);
  }
  if (id === "remote" && (platform !== "linux" || !["debian", "ubuntu"].includes(system.id))) return `A edição Remote requer Debian ou Ubuntu. Sistema encontrado: ${host}.`;
  if (id === "omarchy" && system.system !== "omarchy") return "The Omarchy edition requires Omarchy (/usr/share/omarchy).";
  if (id === "server" && platform !== "linux") return "The Server edition runs on Linux only.";
  return system.unsupportedReason;
}

export function editionChange(before: EditionId | undefined, after: EditionId): string {
  return `Default edition: ${before ?? "none"} → ${after}. The TUI and commands without an edition will use the ${after} inventory. Installed items and system settings stay as they are.`;
}

export function saveEdition(id: EditionId): void {
  const refusal = editionRefusal(id, detectSystem((edition(id).inventory as Inventory).systems));
  if (refusal) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, refusal);
  if (isRoot() && id !== "server" && process.platform !== "win32") throw new AppError(ExitCode.ROOT, `The ${id} edition does not run as root.`);
  const previous = readState<Record<string, unknown>>("edition.json", {});
  if (previous.edition === "desktop" && id !== "desktop") backupFile(statePath("edition.json"), "edition.desktop.json");
  writeState("edition.json", { ...previous, edition: id });
}

export const editionCommand: Command = {
  name: "edition",
  description: "Show the edition saved for this user.",
  examples: ["setupvibe edition", "setupvibe edition --json", "setupvibe edition set desktop", "setupvibe edition set server", "setupvibe edition set omarchy"],
  run: () => {
    const current = savedEdition();
    if (current === "desktop") {
      const successor = desktopSuccessor(detectSystem(ALL_SYSTEMS));
      const preview = successor ? `Para usar ${successor}, execute setupvibe edition set ${successor}.` : "Conserve a edição Desktop de compatibilidade neste sistema.";
      return { data: { edition: current, successor: successor ?? null }, text: `Desktop. ${preview}` };
    }
    return { data: { edition: current ?? null }, text: current ? `Saved edition: ${current}` : `No edition saved. ${EDITION_REQUIRED}` };
  },
  subcommands: [{
    name: "set",
    description: "Show what changes and save the default edition for this user.",
    arguments: [{ name: "edition", required: true, values: EDITIONS, description: "Edition used by the TUI and by commands that omit the edition." }],
    exitCodes: [ExitCode.ROOT, ExitCode.UNSUPPORTED_SYSTEM],
    examples: ["setupvibe edition set desktop", "setupvibe edition set server", "setupvibe edition set omarchy", "setupvibe edition set desktop --json", "setupvibe edition set server --json"],
    run: (ctx) => {
      const id = ctx.args[0];
      if (!isEdition(id)) throw new AppError(ExitCode.USAGE, EDITION_REQUIRED);
      const previous = savedEdition();
      ctx.stderr(editionChange(previous, id));
      saveEdition(id);
      return { data: { previous: previous ?? null, edition: id }, text: `Saved edition: ${id}` };
    },
  }],
};
