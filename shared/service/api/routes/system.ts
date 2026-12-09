/**
 * `GET /api/v1/system` (spec 0031, FR-003 and NFR-002).
 *
 * Version, edition, operating system, kernel, architecture, host name,
 * uptime and variant of the machine, without a subprocess: the OS fields
 * come from `detectSystem` (os-release, interfaces) read once per minute and
 * the rest from `node:os`. `systemData` is exported for the MCP tools of
 * spec 0032.
 *
 * For the web (specs 0033, 0034 and 0055) it also carries what the TUI shows:
 * `tui.language`, `tui.theme` and `tui.palette` of settings.json and the saved default
 * edition (`default_edition`, null when none), the initial values of the
 * web; `binary` and `update`, the data of the About screen. The update
 * state never waits for the network: the route reads the cache of
 * `checkForUpdate`, and the running service refreshes it in the background
 * (`refreshUpdate`, started by `installApi` with `checkUpdates`).
 *
 * Spec 0038 adds what the update banner of the web needs: `changelog` and
 * `installCommand` (the one-line installer of the README) for a published
 * version, and `installed`, the version of the executable on disk with the
 * restart it asks for. `installed` comes from `refreshInstalled`, which
 * the running service calls once a minute; the route only reads it.
 */
import os from "node:os";
import { z } from "zod";
import { edition as editionOf, withEdition, type EditionId } from "../../../core/app/edition.ts";
import { manifest } from "../../../core/app/manifest.ts";
import type { Inventory } from "../../../inventory.ts";
import { detectSystem, type DetectedSystem } from "../../../system/detect.ts";
import { aboutData } from "../../../core/cli/commands/about.ts";
import { readSettings } from "../../../core/config/settings.ts";
import { PALETTE_IDS, resolvePaletteId, type PaletteId } from "../../../palettes.ts";
import { savedEdition } from "../../../commands/edition.ts";
import { checkForUpdate, INSTALL_COMMAND, updateChannel, type UpdateStatus } from "../../../state/update.ts";
import { defaultProbe, installedState, restartFor, runningAsRoot, unitInstalled, type InstalledState, type VersionSource } from "../../installed.ts";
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
  tui: z
    .object({
      language: z.enum(["pt-BR", "en"]),
      theme: z.enum(["night", "day", "terminal"]),
      palette: z.enum(PALETTE_IDS),
    })
    .describe("Language, brightness mode and color theme of the TUI in settings.json: the initial values of the web."),
  default_edition: z.string().nullable().describe("Edition saved with edition set, or null."),
  binary: z.object({ executable: z.string(), runtime: z.string(), platform: z.string(), data_dir: z.string() }).describe("The binary, as the About screen shows it."),
  update: z
    .object({
      current: z.string(),
      latest: z.string().nullable(),
      updateAvailable: z.boolean(),
      source: z.enum(["network", "cache", "offline", "unknown"]),
      changelog: z.string().nullable().describe("Release notes of the published version, or null."),
      installCommand: z.string().describe("One-line installer that updates the binary (spec 0038)."),
      installed: z
        .object({
          version: z.string().describe("Version of the executable on disk."),
          restartRequired: z.boolean().describe("True when the version on disk is newer than the running one."),
          restartCommand: z.string().describe("Command that restarts the service; the service never runs it."),
          restartMode: z.enum(["systemd", "manual"]).describe("systemd with the unit installed, manual for a service run started by hand."),
        })
        .nullable()
        .describe("Executable on disk, probed once a minute by the running service; null outside a compiled binary or when unknown."),
    })
    .describe("Update state of the About screen and of the update banner, from the cache of the update check; never waits for the network nor runs a process."),
});

export type SystemData = z.infer<typeof systemSchema>;

let update: UpdateStatus | undefined;
let installed: InstalledState | null = null;

/** Forgets the update and disk states (tests). */
export function resetUpdateState(): void {
  update = undefined;
  installed = null;
}

/**
 * Probes the executable on disk and keeps its state for the route. The probe
 * creates a process only when the file changed; the running service calls
 * this at start and once a minute.
 */
export async function refreshInstalled(
  edition: EditionId,
  deps: { probe?: VersionSource; unitInstalled?: boolean; root?: boolean; executable?: string } = {},
): Promise<void> {
  const executable = deps.executable ?? process.execPath;
  try {
    const onDisk = await (deps.probe ?? (probe ??= defaultProbe(executable))).read();
    installed = installedState(manifest.version, onDisk, restartFor({ unitInstalled: deps.unitInstalled ?? unitInstalled(), root: deps.root ?? runningAsRoot(), executable, edition }));
  } catch {
    installed = null;
  }
}

let probe: VersionSource | undefined;

/** Reads the cached update state without the network (an expired cache counts as offline). */
async function cachedUpdate(): Promise<UpdateStatus> {
  return checkForUpdate(manifest.version, updateChannel(manifest.version), { fetcher: (() => Promise.reject(new Error("cache only"))) as unknown as typeof fetch });
}

/** Refreshes the update state through the network, as the TUI Home does; the running service calls it in the background. */
export async function refreshUpdate(options: { force?: boolean; timeoutMs?: number } = {}): Promise<UpdateStatus | undefined> {
  try {
    const next = await checkForUpdate(manifest.version, updateChannel(manifest.version), {
      ...(options.force ? { force: true } : {}),
      timeoutMs: options.timeoutMs ?? 5000,
    });
    // Keep a previous valid state if a background refresh transiently fails.
    if (!update || update.source === "offline" || next.source !== "offline") update = next;
    return update;
  } catch {
    return update;
  }
}

/**
 * Loads the cached update state before answering `GET /api/v1/system` without
 * touching the network. Re-checks the cache file when the in-memory state is
 * still missing or `offline`, so a cache written by another process or by the
 * background refresh clears "Versão não conferida" right away (spec 0068).
 */
export async function loadUpdate(): Promise<void> {
  if (update && update.source !== "offline") return;
  try {
    const cached = await cachedUpdate();
    if (!update || cached.source !== "offline") update = cached;
  } catch {
    // Unknown until the next refresh.
  }
}

/** Language, brightness mode and color theme of the TUI; defaults when settings.json cannot be read. */
function tuiPreferences(): { language: "pt-BR" | "en"; theme: "night" | "day" | "terminal"; palette: PaletteId } {
  let settings: Record<string, unknown> = {};
  try {
    settings = readSettings();
  } catch {
    settings = {};
  }
  const tui = (settings.tui ?? {}) as { language?: unknown; theme?: unknown; palette?: unknown };
  return {
    language: tui.language === "en" ? "en" : "pt-BR",
    theme: tui.theme === "day" || tui.theme === "terminal" ? tui.theme : "night",
    palette: resolvePaletteId(tui.palette),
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
    update: {
      ...(update
        ? { current: update.current, latest: update.latest ?? null, updateAvailable: update.updateAvailable, source: update.source, changelog: update.changelog ?? null }
        : { current: manifest.version, latest: null, updateAvailable: false, source: "unknown" as const, changelog: null }),
      installCommand: INSTALL_COMMAND,
      installed,
    },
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
