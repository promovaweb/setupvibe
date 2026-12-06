/**
 * `GET /api/v1/system` (spec 0031, FR-003 and NFR-002).
 *
 * Version, edition, operating system, kernel, architecture, host name,
 * uptime and variant of the machine, without a subprocess: the OS fields
 * come from `detectSystem` (os-release, interfaces) read once per minute and
 * the rest from `node:os`. `systemData` is exported for the MCP tools of
 * spec 0032.
 *
 * For the web (specs 0033 and 0034) it also carries what the TUI shows:
 * `tui.language` and `tui.theme` of settings.json and the saved default
 * edition (`default_edition`, null when none), the initial values of the
 * web; `binary` and `update`, the data of the About screen. The update
 * state never waits for the network: the route reads the cache of
 * `checkForUpdate`, and the running service refreshes it in the background
 * (`refreshUpdate`, started by `installApi` with `checkUpdates`).
 */
import os from "node:os";
import { z } from "zod";
import { edition as editionOf, withEdition, type EditionId } from "../../../core/app/edition.ts";
import { manifest } from "../../../core/app/manifest.ts";
import type { Inventory } from "../../../inventory.ts";
import { detectSystem, type DetectedSystem } from "../../../system/detect.ts";
import { aboutData } from "../../../core/cli/commands/about.ts";
import { readSettings } from "../../../core/config/settings.ts";
import { savedEdition } from "../../../commands/edition.ts";
import { checkForUpdate, type UpdateStatus } from "../../../state/update.ts";
import type { ApiRoute } from "../runtime.ts";

const DETECT_TTL_MS = 60_000;
const detected = new Map<EditionId, { at: number; value: DetectedSystem }>();

/** `detectSystem` for the edition, cached for one minute (it reads files and interfaces). */
export function detectedSystem(edition: EditionId, now = Date.now()): DetectedSystem {
  const cached = detected.get(edition);
  if (cached && now - cached.at < DETECT_TTL_MS) return cached.value;
  const value = withEdition(edition, () => detectSystem((editionOf(edition).inventory as Inventory).systems));
  detected.set(edition, { at: now, value });
  return value;
}

export const systemSchema = z.object({
  version: z.string(),
  edition: z.string(),
  os: z.string(),
  os_version: z.string(),
  kernel: z.string(),
  arch: z.string(),
  hostname: z.string(),
  uptime_sec: z.number(),
  variant: z.string(),
  tui: z.object({ language: z.enum(["pt-BR", "en"]), theme: z.enum(["night", "day", "terminal"]) }).describe("Language and theme of the TUI in settings.json: the initial values of the web."),
  default_edition: z.string().nullable().describe("Edition saved with edition set, or null."),
  binary: z.object({ executable: z.string(), runtime: z.string(), platform: z.string(), data_dir: z.string() }).describe("The binary, as the About screen shows it."),
  update: z
    .object({ current: z.string(), latest: z.string().nullable(), updateAvailable: z.boolean(), source: z.enum(["network", "cache", "offline", "unknown"]) })
    .describe("Update state of the About screen, from the cache of the update check; never waits for the network."),
});

export type SystemData = z.infer<typeof systemSchema>;

let update: UpdateStatus | undefined;

/** Reads the cached update state without the network (an expired cache counts as offline). */
async function cachedUpdate(): Promise<UpdateStatus> {
  return checkForUpdate(manifest.version, "stable", { fetcher: (() => Promise.reject(new Error("cache only"))) as unknown as typeof fetch });
}

/** Refreshes the update state through the network (2 s), as the TUI Home does; the running service calls it in the background. */
export async function refreshUpdate(): Promise<void> {
  try {
    update = await checkForUpdate(manifest.version, "stable");
  } catch {
    // The state stays as it was.
  }
}

/** Loads the cached update state once, before the first answer. */
export async function loadUpdate(): Promise<void> {
  if (update) return;
  try {
    update = await cachedUpdate();
  } catch {
    // Unknown until the next refresh.
  }
}

/** Language and theme of the TUI; the defaults when settings.json cannot be read. */
function tuiPreferences(): { language: "pt-BR" | "en"; theme: "night" | "day" | "terminal" } {
  let settings: Record<string, unknown> = {};
  try {
    settings = readSettings();
  } catch {
    settings = {};
  }
  const tui = (settings.tui ?? {}) as { language?: unknown; theme?: unknown };
  return {
    language: tui.language === "en" ? "en" : "pt-BR",
    theme: tui.theme === "day" || tui.theme === "terminal" ? tui.theme : "night",
  };
}

/** System fields of the contract. */
export function systemData(edition: EditionId): SystemData {
  const system = detectedSystem(edition);
  const about = aboutData();
  let saved: string | undefined;
  try {
    saved = savedEdition(true);
  } catch {
    saved = undefined;
  }
  return {
    version: manifest.version,
    edition,
    os: system.name,
    os_version: system.version,
    kernel: os.release(),
    arch: String(system.arch),
    hostname: os.hostname(),
    uptime_sec: Math.round(os.uptime()),
    variant: system.variant,
    tui: tuiPreferences(),
    default_edition: saved ?? null,
    binary: { executable: about.executable, runtime: about.runtime, platform: about.platform, data_dir: about.dataDir },
    update: update
      ? { current: update.current, latest: update.latest ?? null, updateAvailable: update.updateAvailable, source: update.source }
      : { current: manifest.version, latest: null, updateAvailable: false, source: "unknown" },
  };
}

export const systemRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/v1/system",
    summary: "Version, edition, operating system, kernel, architecture and uptime of the machine.",
    tag: "system",
    data: systemSchema,
    handler: async ({ runtime }) => {
      await loadUpdate();
      return systemData(runtime.edition);
    },
  },
];
