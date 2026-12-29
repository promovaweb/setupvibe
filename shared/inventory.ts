import type { EditionId } from "./core/app/edition.ts";
/**
 * SetupVibe 2 inventory model.
 *
 * Types for linux/inventory.json (the development base of platforms/base.ts), server/inventory.json and omarchy/inventory.json, plus the rules
 * that turn an item into the install entry for one system. The JSON Schema in
 * shared/inventory.schema.json describes the same shape for editors; this
 * module is what the binaries and the tests use.
 */

/** Systems a SetupVibe edition can run on. */
export type System = "ubuntu" | "debian" | "mint" | "zorin" | "arch" | "omarchy" | "bluefin" | "macos" | "windows" | "wsl";

/** Keys accepted in an item's `install` map, from specific to general. */
export type InstallKey = System | "debian-family" | "arch-family" | "linux" | "unix" | "all";

export type Flag = "gui" | "service" | "port";

export type VersionPolicy = "exact" | "series" | "minimum" | "commit" | "repository" | "distro" | "managed" | "system";

export interface Localized {
  en: string;
  "pt-BR": string;
}

export interface InstallEntry {
  method:
    | "mise" | "native" | "brew" | "winget" | "installer" | "archive" | "git"
    | "composer" | "gem" | "stack" | "config" | "preinstalled" | "unsupported";
  tool?: string;
  packages?: string[];
  optional?: string[];
  conflicts?: string[];
  /**
   * systemd units enabled with `systemctl enable --now` after a native
   * install, for systems whose packages do not start them (Arch family,
   * spec 0075).
   */
  services?: string[];
  /**
   * Native packages the item needs from the system package manager before
   * its own method runs, such as cronie for cronboard on the Arch family,
   * where cron is not installed by default (spec 0075).
   */
  systemPackages?: string[];
  repository?: string;
  formula?: string | string[];
  cask?: string;
  id?: string | string[];
  url?: string;
  args?: string[];
  checksum?: string;
  checksumAlgorithm?: "sha256" | "sha384" | "sha512";
  /** Program that runs a downloaded installer; bash when omitted. */
  interpreter?: string;
  /**
   * Environment variables for the install command of this entry, such as
   * PHP_EXTRA_CONFIGURE_OPTIONS for PHP built by mise on Linux. Read by the
   * mise method; names follow ENV_NAME.
   */
  env?: Record<string, string>;
  /**
   * Backend options passed inside `[...]` on mise tool specs, such as
   * `allow_low_downloads` and `trust_policy_excludes` for npm packages
   * installed via aube (spec 0069). String values support `{version}`.
   */
  miseOptions?: Record<string, string | boolean>;
  files?: { url: string; sha256: string }[];
  repo?: string;
  path?: string;
  package?: string;
  gem?: string;
  image?: string;
  port?: number;
  action?: string;
  skipWhen?: string;
  /** Flags that apply only to this entry, such as a GUI cask on macOS. */
  flags?: Flag[];
  reason?: string;
  note?: string;
}

export interface Item {
  id: string;
  name: string;
  category: string;
  description: Localized;
  /** Long description (spec 0052): what the tool is, what it is for and how SetupVibe uses it. */
  details: Localized;
  homepage: string;
  /** Official documentation, when it has its own address apart from `homepage` (spec 0052). */
  docs?: string;
  version: string;
  versionPolicy: VersionPolicy;
  default: boolean;
  initOnly?: boolean;
  /**
   * High-impact item installed only when named by itself (spec 0116): never in
   * a profile, a bundle, `auto`, an update of everything, the "mark all" of
   * the TUI or an exported environment.
   */
  optInOnly?: boolean;
  securityModule?: boolean;
  flags?: Flag[];
  requires?: string[];
  /** tmux plugins pinned to commits, keyed by GitHub owner/repo. */
  plugins?: Record<string, string>;
  install: Partial<Record<InstallKey, InstallEntry>>;
  verify: { command: string; expect?: string };
}

export interface Repository {
  type: "apt";
  url: string;
  suite: string;
  components: string[];
  key: string;
  fingerprints: string[];
  systems: System[];
}

export interface Profile {
  description: Localized;
  extends?: string;
  items: string[];
}

export interface Inventory {
  $schema?: string;
  schemaVersion: 1;
  edition: EditionId;
  updated: string;
  systems: System[];
  categories: { id: string; name: Localized }[];
  repositories: Record<string, Repository>;
  profiles: Record<string, Profile>;
  items: Item[];
}

export const ALL_SYSTEMS: readonly System[] = ["ubuntu", "debian", "mint", "zorin", "arch", "omarchy", "bluefin", "macos", "windows", "wsl"];

const DEBIAN_FAMILY: readonly System[] = ["ubuntu", "debian", "mint", "zorin", "wsl"];
const ARCH_FAMILY: readonly System[] = ["arch", "omarchy"];

/**
 * Install keys that apply to a system, from the most specific to the most
 * general. The first key present in an item's `install` map wins.
 *
 * Example: WSL looks at `wsl`, then `debian-family`, `linux`, `unix`, `all`.
 */
export function installKeysFor(system: System): InstallKey[] {
  const keys: InstallKey[] = [system];
  if (DEBIAN_FAMILY.includes(system)) keys.push("debian-family");
  if (ARCH_FAMILY.includes(system)) keys.push("arch-family");
  if (system !== "macos" && system !== "windows") keys.push("linux");
  if (system !== "windows") keys.push("unix");
  keys.push("all");
  return keys;
}

/** Install entry for `item` on `system`, or undefined when none matches. */
export function resolveInstall(item: Item, system: System): InstallEntry | undefined {
  for (const key of installKeysFor(system)) {
    const entry = item.install[key];
    if (entry) return entry;
  }
  return undefined;
}

/** Flags of an item on one system: the item flags plus the entry flags. */
export function flagsFor(item: Item, system: System): Flag[] {
  const entry = resolveInstall(item, system);
  return [...new Set([...(item.flags ?? []), ...(entry?.flags ?? [])])];
}

/**
 * Item ids of a profile, following `extends` chains, without opt-in items.
 *
 * @throws when the profile is missing or the chain loops.
 */
export function profileItems(inventory: Inventory, name: string, seen: string[] = []): string[] {
  const profile = inventory.profiles[name];
  if (!profile) throw new Error(`Unknown profile: ${name}`);
  if (seen.includes(name)) throw new Error(`Profile loop: ${[...seen, name].join(" -> ")}`);
  const base = profile.extends ? profileItems(inventory, profile.extends, [...seen, name]) : [];
  // An opt-in item never enters through a profile (spec 0116).
  const optIn = new Set(inventory.items.filter((i) => i.optInOnly).map((i) => i.id));
  return [...new Set([...base, ...profile.items])].filter((id) => !optIn.has(id));
}

/** Shape of a variable name accepted in an install entry's `env`, as in the JSON Schema. */
export const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;

/** Problems in an install entry's `env`: names outside ENV_NAME and values that are not strings. */
export function envProblems(entry: InstallEntry): string[] {
  const env: unknown = entry.env;
  if (env === undefined) return [];
  if (typeof env !== "object" || env === null || Array.isArray(env)) return ["env must be an object"];
  const out: string[] = [];
  for (const [name, value] of Object.entries(env)) {
    if (!ENV_NAME.test(name)) out.push(`env name ${name} does not match ${ENV_NAME.source}`);
    if (typeof value !== "string") out.push(`env ${name} must be a string`);
  }
  return out;
}

/** Shape of an option name accepted in an install entry's `miseOptions`, as in the JSON Schema. */
export const MISE_OPTION_NAME = /^[a-z][a-z0-9_]*$/;

/** Problems in an install entry's `miseOptions`: names outside MISE_OPTION_NAME and non-string/boolean values. */
export function miseOptionsProblems(entry: InstallEntry): string[] {
  const opts: unknown = entry.miseOptions;
  if (opts === undefined) return [];
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) return ["miseOptions must be an object"];
  const out: string[] = [];
  for (const [name, value] of Object.entries(opts)) {
    if (!MISE_OPTION_NAME.test(name)) out.push(`miseOptions name ${name} does not match ${MISE_OPTION_NAME.source}`);
    if (typeof value !== "string" && typeof value !== "boolean") out.push(`miseOptions ${name} must be a string or boolean`);
  }
  return out;
}

/** Replaces {version} in a string with the item version. */
export function withVersion(text: string, item: Item): string {
  return text.replaceAll("{version}", item.version.replace(/^v/, ""));
}

/**
 * The inventory as Markdown, for `docs inventory` and `--skill`: profiles,
 * then one table per category with the pinned version, the policy, the
 * install keys and the flags. Generated from the embedded file, so it never
 * drifts from what the binary installs.
 */
export function inventoryMarkdown(inventory: Inventory, language: "pt-BR" | "en"): string {
  const pt = language === "pt-BR";
  const lines: string[] = [pt ? "# Inventário" : "# Inventory", ""];
  lines.push(pt ? `Schema ${inventory.schemaVersion}. Itens: ${inventory.items.length}.` : `Inventory schema ${inventory.schemaVersion}. Items: ${inventory.items.length}.`, "");
  lines.push(pt ? "## Perfis" : "## Profiles", "");
  for (const name of Object.keys(inventory.profiles)) lines.push(`- \`${name}\`: ${profileItems(inventory, name).join(", ")}`);
  lines.push("");
  for (const category of inventory.categories) {
    const items = inventory.items.filter((i) => i.category === category.id);
    if (!items.length) continue;
    lines.push(`## ${category.name[language]}`, "");
    lines.push(pt ? "| Item | Versão | Política | Sistemas | Flags |" : "| Item | Version | Policy | Systems | Flags |", "| --- | --- | --- | --- | --- |");
    for (const i of items) {
      const keys = Object.keys(i.install).join(", ");
      lines.push(`| \`${i.id}\`${i.default ? " *" : ""} | ${i.version} | ${i.versionPolicy} | ${keys} | ${(i.flags ?? []).join(", ") || "-"} |`);
    }
    lines.push("");
  }
  lines.push(pt ? "`*` entra por padrão (perfil `essencial`)." : "`*` is selected by default (profile `essencial`).");
  return lines.join("\n");
}
