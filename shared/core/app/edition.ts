import { AsyncLocalStorage } from "node:async_hooks";

export const EDITIONS = ["remote", "macos", "windows", "wsl", "omarchy", "desktop", "server"] as const;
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

/** Módulos que cada edição oferece. A presença do recurso no host é verificada durante seu uso. */
type Capability = "inventory" | "shell" | "user" | "migrate" | "security" | "swarm" | "wsl" | "qemu" | "tailscale-serve";
const modules: Record<EditionId, readonly Capability[]> = {
  remote: ["inventory", "shell", "user", "migrate", "tailscale-serve"],
  macos: ["inventory", "shell", "migrate"],
  windows: ["inventory", "migrate", "wsl"],
  wsl: ["wsl"],
  omarchy: ["inventory", "shell", "user", "qemu"],
  desktop: ["inventory", "shell", "user", "migrate", "security"],
  server: ["inventory", "shell", "user", "migrate", "security", "swarm"],
};

/** Identidade, módulos, documentação e inventário registrados para a edição. */
export interface EditionDefinition {
  readonly id: EditionId;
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
let active: EditionId = "desktop";

/** Registers an embedded edition without changing the active one. */
export function registerEdition(definition: Omit<EditionDefinition, "capabilities">): void {
  definitions.set(definition.id, { ...definition, capabilities: modules[definition.id] });
}

export function selectEdition(id: EditionId): void {
  active = id;
}

export function withEdition<T>(id: EditionId, run: () => T): T {
  return requestEdition.run(id, run);
}

export function currentEditionId(): EditionId {
  return requestEdition.getStore() ?? active;
}

export function edition(id = currentEditionId()): EditionDefinition {
  const definition = definitions.get(id);
  if (!definition) throw new Error(`SetupVibe edition "${id}" was not registered.`);
  return definition;
}
