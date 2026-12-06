/**
 * Elevation of the native editions for the calls that do not come from a
 * terminal (MCP tools and TUI actions). The commands of macOS and Windows that
 * touch the system declare `--allow-elevation`; without it, the units that
 * need sudo or administrator rights stay pending with 13. A caller passes the
 * flag only after the person confirmed the plan.
 */
import { currentEditionId, type EditionId } from "../core/app/edition.ts";
import { commandAccepts } from "../core/cli/lookup.ts";

export const ELEVATION_FLAG = "--allow-elevation";

/** Shown with the plan of a command that may ask for administrator rights. */
export const ELEVATION_NOTICE =
  "Some steps may need administrator rights (UAC on Windows, sudo on macOS). Show the plan to the user and send confirm: true to run it with --allow-elevation.";

/** True when the command at `path` of the edition declares `--allow-elevation`. */
export function declaresElevation(path: readonly string[], id: EditionId = currentEditionId()): boolean {
  return commandAccepts(id, path, ELEVATION_FLAG);
}

/** `--allow-elevation` for a confirmed run of a command that declares it; nothing otherwise. */
export function elevationArgs(path: readonly string[], confirmed: boolean, id: EditionId = currentEditionId()): string[] {
  return confirmed && declaresElevation(path, id) ? [ELEVATION_FLAG] : [];
}
