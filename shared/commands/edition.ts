import { EDITIONS, edition, isEdition, type EditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command } from "../core/cli/registry.ts";
import { backupFile, readState, statePath, writeState } from "../state/store.ts";
import { ALL_SYSTEMS, type Inventory } from "../inventory.ts";
import { detectSystem, hasGraphicalSession, unsupportedReason, type DetectedSystem } from "../system/detect.ts";
import { isRoot } from "../exec/runner.ts";

export const EDITION_REQUIRED = `Choose an edition: setupvibe <${EDITIONS.join("|")}> <command>, or run setupvibe edition set <edition>.`;

/**
 * Native edition of the host when no edition is saved: Windows runs the
 * Windows edition and macOS the macOS edition, so a command without an
 * edition, such as the `auto` forwarded by install.ps1, does not stop with
 * code 15. Applies to the CLI and the MCP server.
 */
export function platformEdition(platform: NodeJS.Platform = process.platform): EditionId | undefined {
  if (platform === "win32") return "windows";
  if (platform === "darwin") return "macos";
  return undefined;
}

/**
 * Edition suggested to a user who saved Desktop. Only a suggestion: nothing
 * migrates and Desktop keeps working.
 */
export function desktopSuccessor(system: DetectedSystem, platform = process.platform): EditionId | undefined {
  if (system.unsupportedReason) return undefined;
  if (platform === "win32" && system.windowsProduct !== "WinNT") return undefined;
  if (platform !== "linux") return platformEdition(platform);
  if (system.system === "omarchy") return "omarchy";
  if (["debian", "ubuntu"].includes(system.id)) return "remote";
  return undefined;
}

export function savedEdition(readOnly = false): EditionId | undefined {
  const { edition } = readState<Record<string, unknown>>("edition.json", {}, { readOnly });
  return isEdition(edition) ? edition : undefined;
}

export function suggestedEdition(system?: DetectedSystem, platform = process.platform): EditionId {
  const detected = system ?? detectSystem(ALL_SYSTEMS);
  const native = platformEdition(platform);
  if (native) return editionRefusal(native, detected, platform) ? "desktop" : native;
  if (detected.system === "omarchy") return "omarchy";
  const graphical = !detected.headless || (!system && platform === "linux" && hasGraphicalSession());
  if (platform !== "linux" || graphical) return "desktop";
  return editionRefusal("remote", detected, platform) ? "server" : "remote";
}

/** Why the edition cannot run on this system (exit code 11), or undefined. */
export function editionRefusal(id: EditionId, system: DetectedSystem, platform = process.platform): string | undefined {
  const host = `${system.name} (${system.arch})`;
  if (id === "macos" && platform !== "darwin") return `The macOS edition requires a Mac running macOS. Found: ${host}.`;
  if (id === "windows" || id === "wsl") {
    if (platform !== "win32") return `The ${id} edition requires a Windows x64 host. Found: ${host}.`;
    if (system.windowsProduct !== "WinNT") return `The ${id} edition requires a Windows client, not Windows Server. Found: ${host} (${system.windowsProduct ?? "unknown product type"}).`;
  }
  if (id === "macos" || id === "windows" || id === "wsl") {
    return system.unsupportedReason ?? unsupportedReason(system.system, system.version, system.arch, [id === "macos" ? "macos" : "windows"]);
  }
  if (id === "remote" && (platform !== "linux" || !["debian", "ubuntu"].includes(system.id))) return `The Remote edition requires Debian or Ubuntu. Found: ${host}.`;
  if (id === "omarchy" && system.system !== "omarchy") return "The Omarchy edition requires Omarchy (/usr/share/omarchy).";
  if (id === "server" && platform !== "linux") return "The Server edition runs on Linux only.";
  return system.unsupportedReason;
}

export function editionChange(before: EditionId | undefined, after: EditionId): string {
  return `Default edition: ${before ?? "none"} → ${after}. The TUI and commands without an edition will use the ${after} inventory. Installed items and system settings stay as they are.`;
}

/**
 * Saves the default edition. Leaving Desktop keeps a copy of the previous
 * choice in backups/edition.desktop.*; the root refusal does not apply on
 * Windows, where an elevated shell is not root.
 */
export function saveEdition(id: EditionId): void {
  if (isRoot() && id !== "server" && process.platform !== "win32") throw new AppError(ExitCode.ROOT, `The ${id} edition does not run as root.`);
  const refusal = editionRefusal(id, detectSystem((edition(id).inventory as Inventory).systems));
  if (refusal) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, refusal);
  const previous = readState<Record<string, unknown>>("edition.json", {});
  if (previous.edition === "desktop" && id !== "desktop") backupFile(statePath("edition.json"), "edition.desktop.json");
  writeState("edition.json", { ...previous, edition: id });
}

export const editionCommand: Command = {
  name: "edition",
  description: "Show the edition saved for this user.",
  examples: ["setupvibe edition", "setupvibe edition --json", "setupvibe edition set remote", "setupvibe edition set macos", "setupvibe edition set windows", "setupvibe edition set omarchy"],
  exitCodes: [ExitCode.CONFIG],
  run: () => {
    const current = savedEdition();
    if (current === "desktop") {
      const successor = desktopSuccessor(detectSystem(ALL_SYSTEMS));
      const hint = successor ? `To use ${successor}, run setupvibe edition set ${successor}.` : "Keep the Desktop compatibility edition on this system.";
      return { data: { edition: current, successor: successor ?? null }, text: `Saved edition: desktop. ${hint}` };
    }
    return { data: { edition: current ?? null }, text: current ? `Saved edition: ${current}` : `No edition saved. ${EDITION_REQUIRED}` };
  },
  subcommands: [{
    name: "set",
    description: "Show what changes and save the default edition for this user.",
    arguments: [{ name: "edition", required: true, values: EDITIONS, description: "Edition used by the TUI and by commands that omit the edition." }],
    exitCodes: [ExitCode.ROOT, ExitCode.UNSUPPORTED_SYSTEM],
    examples: ["setupvibe edition set remote", "setupvibe edition set macos", "setupvibe edition set windows", "setupvibe edition set omarchy", "setupvibe edition set remote --json"],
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
