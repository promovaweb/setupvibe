/**
 * Version choice of each language installed by mise (spec 0077).
 *
 * Every item of the `languages` category whose install entry on this system
 * is `mise` accepts four choices, kept per edition in settings.json under the
 * free key `languages.<edition>.<item>`:
 *
 * | Choice | Stored as | Version installed |
 * | --- | --- | --- |
 * | recommended (default) | `recommended` or nothing | the version pinned and tested in the inventory |
 * | latest | `latest` | the newest stable version mise knows at install or update time (`lts` for Node.js) |
 * | line | `line:<line>` | the newest stable patch of one major or major.minor line, such as `line:22` or `line:3.12` |
 * | exact | `exact:<version>` | one version typed by the person, checked against `mise ls-remote` |
 *
 * Only the recommended choice keeps the version SetupVibe tested and pinned;
 * the other three install a version without a pinned hash in the inventory,
 * and the plan and the screens say so.
 *
 * Two readings exist. `effectiveInventory` needs no network: it uses the
 * exact version, or the version recorded in selection.json when it still
 * matches the choice, so `list`, `check`, `doctor` and the screens show and
 * verify the version that is really installed. `resolveInventory` asks mise
 * (`mise ls-remote`, `mise latest node@lts`) and is used by `install`,
 * `update` and `languages set`.
 */
import type { Inventory, Item, System } from "./inventory.ts";
import { resolveInstall } from "./inventory.ts";
import type { EditionId } from "./core/app/edition.ts";
import { getPath, readSettings, removePath, setPath, writeSettings, type Settings } from "./core/config/settings.ts";
import type { Runner } from "./exec/runner.ts";

/** The four choices of spec 0077. */
export const LANGUAGE_POLICIES = ["recommended", "latest", "line", "exact"] as const;
export type LanguagePolicy = (typeof LANGUAGE_POLICIES)[number];

/** A choice: the policy and, for `line` and `exact`, its value. */
export interface LanguageChoice {
  policy: LanguagePolicy;
  value?: string;
}

/** The choice when nothing is stored. */
export const RECOMMENDED: LanguageChoice = Object.freeze({ policy: "recommended" });

/** Reads a stored choice; anything unknown counts as recommended. */
export function parseChoice(text: unknown): LanguageChoice {
  if (typeof text !== "string") return RECOMMENDED;
  const raw = text.trim();
  if (raw === "latest") return { policy: "latest" };
  const match = /^(line|exact):(.+)$/.exec(raw);
  if (match && match[2]!.trim()) return { policy: match[1] as "line" | "exact", value: match[2]!.trim().replace(/^v/, "") };
  return RECOMMENDED;
}

/** The text stored in settings.json for a choice. */
export function formatChoice(choice: LanguageChoice): string {
  return choice.policy === "line" || choice.policy === "exact" ? `${choice.policy}:${choice.value ?? ""}` : choice.policy;
}

/** settings.json key of the choice of one item in one edition. */
export function settingKey(edition: EditionId | string, id: string): string {
  return `languages.${edition}.${id}`;
}

/** mise tool name of an item, without backend options or an embedded version (`node`, `dotnet`). */
export function miseTool(item: Item, system: System): string | undefined {
  const entry = resolveInstall(item, system);
  if (!entry || entry.method !== "mise") return undefined;
  const raw = (entry.tool ?? item.id).replace(/\[.*\]/, "");
  const at = raw.lastIndexOf("@");
  return at > 0 && !raw.slice(at).includes("/") ? raw.slice(0, at) : raw;
}

/** Items whose version the person can choose: category `languages`, installed by mise on this system. */
export function languageItems(inventory: Inventory, system: System): Item[] {
  return inventory.items.filter((item) => item.category === "languages" && miseTool(item, system) !== undefined);
}

/** The stored choice of one item. */
export function readChoice(edition: EditionId | string, id: string, settings: Settings = readSettings()): LanguageChoice {
  return parseChoice(getPath(settings, settingKey(edition, id)));
}

/** Stores the choice of one item; the recommended choice removes the key. Returns the settings path. */
export function writeChoice(edition: EditionId | string, id: string, choice: LanguageChoice): string {
  const settings = readSettings();
  if (choice.policy === "recommended") removePath(settings, settingKey(edition, id));
  else setPath(settings, settingKey(edition, id), formatChoice(choice));
  return writeSettings(settings);
}

/** A version with letters after the numbers (rc, beta, alpha, preview, dev) or a dash is a pre-release. */
export function isPrerelease(version: string): boolean {
  const v = version.trim().replace(/^v/, "");
  return !/^\d+(\.\d+)*$/.test(v);
}

/** Numeric comparison of dotted versions. */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Stable versions of a `mise ls-remote` output, without duplicates, oldest first. */
export function stableVersions(versions: readonly string[]): string[] {
  const clean = versions.map((v) => v.trim().replace(/^v/, "")).filter((v) => v && !isPrerelease(v));
  return [...new Set(clean)].sort(compareVersions);
}

/**
 * Parts that make a line: Node.js and .NET move by major version (22, 10);
 * the other languages by major.minor (3.12, 8.4, 1.23).
 */
export function lineDepth(id: string): number {
  return id === "node" || id === "dotnet" ? 1 : 2;
}

/** The line of a version: `22.11.0` → `22`, `3.12.7` → `3.12`. */
export function lineOf(version: string, depth: number): string {
  return version.replace(/^v/, "").split(".").slice(0, depth).join(".");
}

/** True when a version belongs to a line (`22.1.0` to `22`, never `221.0`). */
export function inLine(version: string, line: string): boolean {
  const v = version.replace(/^v/, "");
  return v === line || v.startsWith(`${line}.`);
}

/** One line offered in the selector: its id and the newest stable patch. */
export interface VersionLine {
  line: string;
  latest: string;
}

/** Stable lines, newest first, each with its newest patch. */
export function versionLines(versions: readonly string[], depth: number): VersionLine[] {
  const lines = new Map<string, string>();
  for (const v of stableVersions(versions)) lines.set(lineOf(v, depth), v);
  return [...lines.entries()].map(([line, latest]) => ({ line, latest })).sort((a, b) => compareVersions(b.latest, a.latest));
}

/** What SetupVibe asks mise; tests replace it. */
export interface MiseQuery {
  /** Every version of a tool (`mise ls-remote <tool>`). */
  lsRemote(tool: string): Promise<string[]>;
  /** Newest LTS of Node.js (`mise latest node@lts`); undefined when mise refuses. */
  latestLts(tool: string): Promise<string | undefined>;
}

/** The real query, through the mise binary SetupVibe installed. */
export function miseQuery(runner: Runner, mise: string): MiseQuery {
  return {
    async lsRemote(tool) {
      const r = await runner.exec({ argv: [mise, "ls-remote", tool], timeoutMs: 60000 });
      if (r.code !== 0) throw new Error(`mise ls-remote ${tool} failed: ${(r.stderr || r.stdout).trim().split("\n").pop() ?? `exit ${r.code}`}`);
      return r.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    },
    async latestLts(tool) {
      const r = await runner.exec({ argv: [mise, "latest", `${tool}@lts`], timeoutMs: 60000 });
      const v = r.stdout.trim().replace(/^v/, "");
      return r.code === 0 && v && !isPrerelease(v) ? v : undefined;
    },
  };
}

/** A choice resolved to one version. `pinned` is true only for the recommended choice. */
export interface ResolvedVersion {
  id: string;
  choice: LanguageChoice;
  version: string;
  recommended: string;
  pinned: boolean;
}

/** Error of a choice mise cannot satisfy: no stable version in the line, or an unknown exact version. */
export class ChoiceError extends Error {}

/**
 * Resolves a choice to one version. The recommended choice never asks mise.
 *
 * @throws ChoiceError when the line has no stable version or the exact
 *   version is not in `mise ls-remote`.
 */
export async function resolveChoice(item: Item, tool: string, choice: LanguageChoice, query: MiseQuery): Promise<ResolvedVersion> {
  const base = { id: item.id, choice, recommended: item.version };
  if (choice.policy === "recommended") return { ...base, version: item.version, pinned: true };
  const stable = stableVersions(await query.lsRemote(tool));
  if (choice.policy === "latest") {
    const lts = item.id === "node" ? await query.latestLts(tool) : undefined;
    const version = lts ?? stable.at(-1);
    if (!version) throw new ChoiceError(`mise lists no stable version of ${tool}.`);
    return { ...base, version, pinned: false };
  }
  const value = (choice.value ?? "").replace(/^v/, "");
  if (choice.policy === "line") {
    const version = stable.filter((v) => inLine(v, value)).at(-1);
    if (!version) throw new ChoiceError(`mise lists no stable ${tool} version in the ${value} line.`);
    return { ...base, version, pinned: false };
  }
  if (!stable.includes(value)) throw new ChoiceError(`mise does not list ${tool} ${value} as a stable version. See: mise ls-remote ${tool}`);
  return { ...base, version: value, pinned: false };
}

/**
 * The item at another version: `version` and the `verify.expect` that held
 * the pinned version change together (`v24.22.3` → `v22.11.0`, `go1.27.4` →
 * `go1.23.5`). An expect without the pinned version stays as it is.
 */
export function itemAtVersion(item: Item, version: string): Item {
  if (version === item.version) return item;
  const expect = item.verify.expect;
  const nextExpect = expect && expect.includes(item.version) ? expect.replaceAll(item.version, version) : expect;
  return { ...item, version, verify: { ...item.verify, ...(nextExpect !== undefined ? { expect: nextExpect } : {}) } };
}

/**
 * The item as this machine should have it, without asking mise: the exact
 * version, or the version recorded at install time when it still matches the
 * choice. A line not yet installed expects any version of the line; latest
 * not yet installed expects only that the command answers.
 */
export function effectiveItem(item: Item, choice: LanguageChoice, installed?: string): Item {
  switch (choice.policy) {
    case "recommended":
      return item;
    case "exact":
      return itemAtVersion(item, choice.value ?? item.version);
    case "line": {
      const line = choice.value ?? "";
      if (installed && inLine(installed, line)) return itemAtVersion(item, installed);
      const expect = item.verify.expect;
      return { ...item, version: line, verify: { ...item.verify, ...(expect !== undefined ? { expect: expect.includes(item.version) ? expect.replaceAll(item.version, `${line}.`) : expect } : {}) } };
    }
    case "latest": {
      if (installed) return itemAtVersion(item, installed);
      const { expect: _expect, ...verify } = item.verify;
      return { ...item, version: "latest", verify };
    }
  }
}

/** Installed versions by item id, as recorded in selection.json. */
type Installed = ReadonlyArray<{ id: string; version: string }>;

/** The inventory with the stored choices applied, without network (see `effectiveItem`). */
export function effectiveInventory(inventory: Inventory, edition: EditionId | string, system: System, selection: Installed = [], settings?: Settings): Inventory {
  const ids = new Set(languageItems(inventory, system).map((i) => i.id));
  if (!ids.size) return inventory;
  let current: Settings;
  try {
    current = settings ?? readSettings();
  } catch {
    return inventory;
  }
  let changed = false;
  const items = inventory.items.map((item) => {
    if (!ids.has(item.id)) return item;
    const choice = readChoice(edition, item.id, current);
    if (choice.policy === "recommended") return item;
    changed = true;
    return effectiveItem(item, choice, selection.find((s) => s.id === item.id)?.version);
  });
  return changed ? { ...inventory, items } : inventory;
}

/**
 * Resolves the choices of the given language items with mise and returns the
 * inventory at those versions, plus one entry per item that left the
 * recommended version. `base` is the inventory as shipped: the recommended
 * version and its expect come from there.
 */
export async function resolveInventory(
  base: Inventory,
  edition: EditionId | string,
  system: System,
  ids: readonly string[],
  query: MiseQuery,
  settings?: Settings,
): Promise<{ inventory: Inventory; chosen: ResolvedVersion[] }> {
  const current = settings ?? readSettings();
  const wanted = languageItems(base, system).filter((i) => ids.includes(i.id));
  const resolved = new Map<string, ResolvedVersion>();
  for (const item of wanted) {
    const choice = readChoice(edition, item.id, current);
    if (choice.policy === "recommended") continue;
    resolved.set(item.id, await resolveChoice(item, miseTool(item, system)!, choice, query));
  }
  if (!resolved.size) return { inventory: base, chosen: [] };
  const items = base.items.map((item) => {
    const r = resolved.get(item.id);
    return r ? itemAtVersion(item, r.version) : item;
  });
  return { inventory: { ...base, items }, chosen: [...resolved.values()] };
}

/** One row of `languages list`, the Settings section and the item page. */
export interface LanguageRow {
  id: string;
  name: string;
  tool: string;
  choice: string;
  policy: LanguagePolicy;
  value?: string;
  recommended: string;
  /** Version this machine has or will get: the installed one, the exact one, or the line/`latest` before an install. */
  effective: string;
  installed?: string;
  /** True only for the recommended choice: the inventory pins and tests this version. */
  pinned: boolean;
}

/** Rows of every language item of an inventory, without network. */
export function languageRows(inventory: Inventory, edition: EditionId | string, system: System, selection: Installed = [], settings?: Settings): LanguageRow[] {
  let current: Settings;
  try {
    current = settings ?? readSettings();
  } catch {
    current = {} as Settings;
  }
  return languageItems(inventory, system).map((item) => {
    const choice = readChoice(edition, item.id, current);
    const installed = selection.find((s) => s.id === item.id)?.version;
    return {
      id: item.id,
      name: item.name,
      tool: miseTool(item, system)!,
      choice: formatChoice(choice),
      policy: choice.policy,
      ...(choice.value ? { value: choice.value } : {}),
      recommended: item.version,
      effective: effectiveItem(item, choice, installed).version,
      ...(installed ? { installed } : {}),
      pinned: choice.policy === "recommended",
    };
  });
}

/** Note added to a plan step that installs a version without a pinned hash. */
export const UNPINNED_NOTE = "version chosen in the language settings; the inventory has no pinned hash for it";
