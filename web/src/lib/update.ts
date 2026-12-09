/**
 * Update banner of the web shell (spec 0038): which notice the shell shows
 * for the state of `GET /api/v1/system` and the version the page loaded
 * with, and where the dismissals live.
 *
 * The order is reload (the service already serves another version than the
 * one of this page), restart (a newer binary on disk) and then a published
 * version. A source of `offline` or `unknown` never shows a notice, and the
 * reload notice has no dismissal: the page must reload, and only the person
 * reloads it.
 */
import type { SystemInfo } from "./types.ts";
import { readStored, writeStored } from "./theme.ts";

/** Version of a published release dismissed in this browser. */
export const DISMISSED_KEY = "sv.update.dismissed";
/** Version on disk whose restart notice was dismissed in this browser. */
export const RESTART_DISMISSED_KEY = "sv.update.restartDismissed";
/** Period of the reading of `/system` that notices a probe or a restart without a reconnection. */
export const SYSTEM_REFRESH_MS = 120_000;

export type UpdateNotice =
  | { kind: "reload"; version: string }
  | { kind: "restart"; version: string; command: string; mode: "systemd" | "manual" }
  | { kind: "available"; current: string; version: string; changelog: string | null; command: string };

export interface Dismissed {
  available?: string;
  restart?: string;
}

/** The notice for the state of the service, or undefined when there is none. */
export function noticeFor(system: SystemInfo | undefined, loadedVersion: string | undefined, dismissed: Dismissed = {}): UpdateNotice | undefined {
  if (!system) return undefined;
  if (loadedVersion && system.version && system.version !== loadedVersion) return { kind: "reload", version: system.version };
  const update = system.update;
  if (!update) return undefined;
  const installed = update.installed;
  if (installed?.restartRequired && installed.version !== dismissed.restart) return { kind: "restart", version: installed.version, command: installed.restartCommand, mode: installed.restartMode };
  const fresh = update.source === "network" || update.source === "cache";
  if (fresh && update.updateAvailable && update.latest && update.latest !== dismissed.available && update.installCommand) {
    return { kind: "available", current: update.current || system.version, version: update.latest, changelog: update.changelog ?? null, command: update.installCommand };
  }
  return undefined;
}

/** Dismissals saved in this browser; empty when the storage cannot be read. */
export function readDismissed(): Dismissed {
  return { available: readStored(DISMISSED_KEY), restart: readStored(RESTART_DISMISSED_KEY) };
}

/** Saves the dismissal of a notice; without storage it lasts while the page is open. */
export function saveDismissed(notice: UpdateNotice): void {
  if (notice.kind === "available") writeStored(DISMISSED_KEY, notice.version);
  else if (notice.kind === "restart") writeStored(RESTART_DISMISSED_KEY, notice.version);
}

/** Reloads the page; replaced in tests. Called only by the Reload button. */
export const pageReload = { run: (): void => location.reload() };
