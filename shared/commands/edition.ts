import { EDITIONS, edition, isEdition, type EditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command } from "../core/cli/registry.ts";
import { readState, writeState } from "../state/store.ts";
import { ALL_SYSTEMS, type Inventory } from "../inventory.ts";
import { ARCH_ONLY_LINUX, BLUEFIN_ONLY_LINUX, detectSystem, hasGraphicalSession, unsupportedReason, type DetectedSystem } from "../system/detect.ts";
import { isRoot } from "../exec/runner.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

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
 * Edition saved in edition.json. A value that is not one of `EDITIONS`, such
 * as the `desktop` of an early SetupVibe 2 build, counts as no saved edition.
 */
export function savedEdition(readOnly = false): EditionId | undefined {
  const { edition } = readState<Record<string, unknown>>("edition.json", {}, { readOnly });
  return isEdition(edition) ? edition : undefined;
}

/**
 * Edition offered on the first run: macOS on a Mac, Windows on Windows,
 * Omarchy on Omarchy, Linux on the Arch family (graphical or not, spec 0075)
 * and on a Linux machine with a graphical session,
 * Remote on headless Debian or Ubuntu and Server on any other headless Linux.
 * A suggestion the host refuses (Windows Server, an unsupported distribution)
 * still names the closest edition, whose refusal then explains the limit.
 */
export function suggestedEdition(system?: DetectedSystem, platform = process.platform): EditionId {
  const native = platformEdition(platform);
  if (native) return native;
  const detected = system ?? detectSystem(ALL_SYSTEMS);
  if (detected.system === "omarchy") return "omarchy";
  if (detected.system === "arch" || detected.system === "bluefin") return "linux";
  const graphical = !detected.headless || (!system && platform === "linux" && hasGraphicalSession());
  if (platform !== "linux" || graphical) return "linux";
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
  if (id === "linux") {
    if (platform === "darwin") return `The Linux edition runs on Linux with a graphical session. On a Mac, use setupvibe macos. Found: ${host}.`;
    if (platform === "win32") return `The Linux edition runs on Linux with a graphical session. On Windows, use setupvibe windows. Found: ${host}.`;
    if (platform !== "linux") return `The Linux edition requires Debian, Ubuntu, Linux Mint, Zorin or the Arch family. Found: ${host}.`;
    if (system.system === "omarchy") return "Omarchy detected. The Linux edition does not run on Omarchy: use setupvibe omarchy or setupvibe edition set omarchy.";
    if (system.system === "wsl") return "The Linux edition does not run inside WSL. Use setupvibe remote inside the distribution.";
  }
  if (system.system === "arch" && (id === "remote" || id === "server")) return ARCH_ONLY_LINUX;
  if (system.system === "bluefin" && (id === "remote" || id === "server" || id === "omarchy")) return BLUEFIN_ONLY_LINUX;
  if (id === "remote" && (platform !== "linux" || !["debian", "ubuntu"].includes(system.id))) return `The Remote edition requires Debian or Ubuntu. Found: ${host}.`;
  if (id === "omarchy" && system.system === "arch") return "The Omarchy edition requires Omarchy (/usr/share/omarchy). On Arch Linux and its derivatives, use setupvibe linux.";
  if (id === "omarchy" && system.system !== "omarchy") return "The Omarchy edition requires Omarchy (/usr/share/omarchy).";
  if (id === "server" && platform !== "linux") return "The Server edition runs on Linux only.";
  return system.unsupportedReason;
}

export function editionChange(before: EditionId | undefined, after: EditionId): string {
  return `Default edition: ${before ?? "none"} → ${after}. The TUI and commands without an edition will use the ${after} inventory. Installed items and system settings stay as they are.`;
}

/** Refuses an edition this user or this host cannot run; `edition set --dry-run` stops at this check. */
export function assertEdition(id: EditionId): void {
  if (isRoot() && id !== "server" && process.platform !== "win32") throw new AppError(ExitCode.ROOT, `The ${id} edition does not run as root.`);
  const refusal = editionRefusal(id, detectSystem((edition(id).inventory as Inventory).systems));
  if (refusal) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, refusal);
}

/**
 * Saves the default edition. The root refusal does not apply on Windows,
 * where an elevated shell is not root.
 */
export function saveEdition(id: EditionId): void {
  assertEdition(id);
  const previous = readState<Record<string, unknown>>("edition.json", {});
  writeState("edition.json", { ...previous, edition: id });
}

export const editionCommand: Command = {
  name: "edition",
  description: "Show the edition saved for this user.",
  examples: ["setupvibe edition", "setupvibe edition --json", "setupvibe edition set remote", "setupvibe edition set macos", "setupvibe edition set windows", "setupvibe edition set omarchy", "setupvibe edition set linux"],
  exitCodes: [ExitCode.CONFIG],
  run: () => {
    const current = savedEdition();
    return { data: { edition: current ?? null }, text: current ? `Saved edition: ${current}` : `No edition saved. ${EDITION_REQUIRED}` };
  },
  subcommands: [{
    name: "set",
    description: "Show what changes and save the default edition for this user.",
    arguments: [{ name: "edition", required: true, values: EDITIONS, description: "Edition used by the TUI and by commands that omit the edition." }],
    options: [DRY_RUN_OPTION],
    exitCodes: [ExitCode.ROOT, ExitCode.UNSUPPORTED_SYSTEM],
    examples: ["setupvibe edition set remote", "setupvibe edition set macos", "setupvibe edition set windows", "setupvibe edition set omarchy", "setupvibe edition set linux", "setupvibe edition set remote --json"],
    run: (ctx) => {
      const id = ctx.args[0];
      if (!isEdition(id)) throw new AppError(ExitCode.USAGE, EDITION_REQUIRED);
      const previous = savedEdition();
      if (ctx.options["dry-run"]) {
        // Same refusals as the real run, nothing written: the web plans the change from this answer.
        assertEdition(id);
        return { data: { dryRun: true, previous: previous ?? null, edition: id }, text: `Would save the default edition: ${previous ?? "none"} → ${id}.` };
      }
      ctx.stderr(editionChange(previous, id));
      saveEdition(id);
      return { data: { previous: previous ?? null, edition: id }, text: `Saved edition: ${id}` };
    },
  }],
};
