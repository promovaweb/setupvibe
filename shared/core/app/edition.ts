import { AsyncLocalStorage } from "node:async_hooks";

export const EDITIONS = ["remote", "macos", "windows", "wsl", "omarchy", "linux", "server"] as const;
export type EditionId = (typeof EDITIONS)[number];

export function isEdition(value: unknown): value is EditionId {
  return EDITIONS.some((id) => id === value);
}

/** Embedded Markdown documentation of one edition (see `docs/`). */
export interface EditionDocs {
  readonly overview: string;
  readonly cli: string;
  readonly tui: string;
  readonly mcp: string;
  readonly config: string;
  readonly exitCodes: string;
  readonly troubleshooting: string;
  readonly migration: string;
}

/** Languages of the embedded documentation (spec decision: Portuguese and English). */
export type DocsLanguage = "pt-BR" | "en";

export const DOCS_LANGUAGES: readonly DocsLanguage[] = ["pt-BR", "en"];

/**
 * Language of the embedded documentation: SETUPVIBE_LANG when set, otherwise
 * Portuguese for a pt* LANG and English for anything else.
 */
export function docsLanguage(env: Record<string, string | undefined> = process.env): DocsLanguage {
  const explicit = env.SETUPVIBE_LANG;
  if (explicit === "en" || explicit === "pt-BR") return explicit;
  const lang = env.LC_ALL || env.LC_MESSAGES || env.LANG || "";
  return /^pt/i.test(lang) ? "pt-BR" : "en";
}

/** Modules an edition offers. Whether the host has the resource is checked when the module runs. */
export type Capability = "inventory" | "shell" | "user" | "migrate" | "security" | "swarm" | "wsl" | "qemu" | "proxmox" | "tailscale-serve" | "ansible";

/** Capabilities fixed by the core: an edition registration cannot widen them. */
export const EDITION_CAPABILITIES: Record<EditionId, readonly Capability[]> = {
  remote: ["inventory", "shell", "user", "migrate", "proxmox", "tailscale-serve", "ansible"],
  macos: ["inventory", "shell", "migrate", "ansible"],
  windows: ["inventory", "migrate", "wsl"],
  wsl: ["wsl", "ansible"],
  omarchy: ["inventory", "shell", "user", "qemu", "proxmox", "tailscale-serve", "ansible"],
  linux: ["inventory", "shell", "user", "migrate", "security", "proxmox", "tailscale-serve", "ansible"],
  server: ["inventory", "shell", "user", "migrate", "security", "swarm", "proxmox", "tailscale-serve", "ansible"],
};

/** Identity, modules, documentation and inventory registered for an edition. */
export interface EditionDefinition {
  readonly id: EditionId;
  /** Modules of the edition, from EDITION_CAPABILITIES. */
  readonly capabilities: readonly Capability[];
  /** Human-readable title. */
  readonly title: string;
  /** One-line description. */
  readonly description: string;
  /** Embedded documentation printed by `--skill`, per language. */
  readonly docs: Record<DocsLanguage, EditionDocs>;
  /** Inventory embedded from the edition’s inventory.json. */
  readonly inventory: unknown;
}

const definitions = new Map<EditionId, EditionDefinition>();
const requestEdition = new AsyncLocalStorage<EditionId>();
/**
 * Edition used before one is chosen: help, completion, `edition`, the MCP
 * server without an edition and the TUI edition chooser. Linux carries the
 * widest command tree (inventory, shell, user, migrate and security), so
 * these paths list every command a development machine offers. Commands that
 * act on the host never run under it without an explicit, saved or native
 * edition.
 */
export const FALLBACK_EDITION: EditionId = "linux";

let active: EditionId = FALLBACK_EDITION;

/** Registers an embedded edition without changing the active one. */
export function registerEdition(definition: Omit<EditionDefinition, "capabilities"> & { capabilities?: unknown }): void {
  const { capabilities: _ignored, ...rest } = definition;
  definitions.set(definition.id, { ...rest, capabilities: EDITION_CAPABILITIES[definition.id] });
}

export function selectEdition(id: EditionId): void {
  active = id;
}

export function withEdition<T>(id: EditionId, run: () => T): T {
  return requestEdition.run(id, run);
}

/** Edition of the current request, or the active one. */
export function currentEditionId(): EditionId {
  return requestEdition.getStore() ?? active;
}

export function edition(id = currentEditionId()): EditionDefinition {
  const definition = definitions.get(id);
  if (!definition) throw new Error(`SetupVibe edition "${id}" was not registered.`);
  return definition;
}
