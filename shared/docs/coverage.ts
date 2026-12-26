/**
 * Documentation coverage meter.
 *
 * Reads the same registries the binary reads (command tree, settings schema,
 * exit codes, MCP tools, resources and prompts, TUI screens and keys) and the
 * `SETUPVIBE_*` variables the code and the installers read, then checks that
 * each fact appears where `.agents/skills/setupvibe-docs/references/coverage.md`
 * says it must appear, in each edition and in each language. The result, per
 * edition and language, is the total of expected items, how many are covered
 * and the list of the missing ones with file and item.
 *
 * Coverage measures presence, not quality: a section that names an option
 * without explaining it still counts. A missing folder or file counts every
 * item it should hold as missing, so it measures 0% for that file.
 *
 * Used by `scripts/docs-coverage.ts` (`bun run docs:coverage`) and by
 * `shared/tests/docs-coverage.test.ts`.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, normalize, relative, resolve } from "node:path";
import { z } from "zod";
import { DOCS_LANGUAGES, EDITIONS, withEdition, type DocsLanguage, type EditionId } from "../core/app/edition.ts";
import { exitCodeDescriptions, exitCodeName } from "../core/app/exit-codes.ts";
import { root } from "../core/cli/commands.ts";
import { GLOBAL_OPTIONS, SKILL_TOPICS, type Command } from "../core/cli/registry.ts";
import { SETTINGS_SCHEMA } from "../core/config/settings.ts";
import { registerPrompts } from "../core/mcp/prompts.ts";
import { registerResources } from "../core/mcp/resources/base.ts";
import { registerBaseTools } from "../core/mcp/tools/base.ts";
import { registerConfigTools } from "../core/mcp/tools/config.ts";
import type { Catalog, Registrar } from "../core/mcp/server.ts";
import { availableScreens, home } from "../core/tui/screens/index.ts";
import { GLOBAL_KEY_HINTS } from "../core/tui/keys.ts";
import type { ScreenKey } from "../core/tui/screen.ts";
import { registerSetupVibeTools } from "../mcp/tools.ts";
import { hasText, tr } from "../tui/i18n.ts";
import {
  CONCEPT_PAGES,
  EDITION_DOC_FILES,
  EDITION_LETTERS,
  ITEM_SECTIONS,
  KIT_SECTIONS,
  PLACEHOLDER_COMMENT,
  collectItems,
  commandsIndexPath,
  extractCatalogBlock,
  itemPagePath,
  kitPagePath,
  loadCatalogSource,
  loadCommandIndex,
  renderCommandsIndexBlock,
  renderItemBlock,
  renderKitBlock,
  type CatalogSource,
} from "./catalog-pages.ts";
import { COMMAND_MAPS, DOC_FILES, DOC_LABELS, docFolder, editionBin } from "./folders.ts";

/** Repository root, where the code facts are read from. */
export const REPO_ROOT = join(import.meta.dir, "..", "..");

/** Families of measured items, in report order. */
export type CoverageKind =
  | "file"
  | "command"
  | "argument"
  | "option"
  | "subsections"
  | "examples"
  | "command-exit-code"
  | "map"
  | "global-option"
  | "skill-topic"
  | "setting"
  | "setting-type"
  | "setting-default"
  | "setting-value"
  | "env"
  | "exit-code"
  | "mcp-tool"
  | "mcp-field"
  | "mcp-resource"
  | "mcp-prompt"
  | "mcp-subsections"
  | "mcp-examples"
  | "tui-screen"
  | "tui-key"
  | "parity-heading"
  | "parity-example"
  | "github-item-page"
  | "github-kit-page"
  | "github-catalog-block"
  | "github-sections"
  | "github-edition-page"
  | "github-concept-page"
  | "github-commands-index"
  | "github-folder-readme"
  | "github-link"
  | "github-stale-text";

/** Scope measured by a coverage report: an edition or the GitHub docs tree. */
export type CoverageScope = EditionId | "github";

/** One expected fact that the documentation does not show. */
export interface CoverageItem {
  kind: CoverageKind;
  /** File, relative to the documentation root, where the fact must appear. */
  file: string;
  /** What is missing, e.g. `qemu vm create --cpus`. */
  item: string;
}

/** Coverage of one edition or scope in one language. */
export interface CoverageReport {
  edition: CoverageScope;
  language: DocsLanguage;
  total: number;
  covered: number;
  /** Covered share, from 0 to 100, with one decimal. */
  percent: number;
  missing: CoverageItem[];
}

export interface GithubCoverageOptions {
  /** Root the documentation folders are read from. Defaults to the repository. */
  docsRoot?: string;
  /** Catalog source to validate against. Defaults to the embedded editions and bundles. */
  source?: CatalogSource;
}

export interface CoverageOptions {
  /** Root the documentation folders and maps are read from. Defaults to the repository. */
  docsRoot?: string;
  editions?: readonly EditionId[];
  languages?: readonly DocsLanguage[];
}

// ---------------------------------------------------------------------------
// Facts read from the code
// ---------------------------------------------------------------------------

export interface CommandFact {
  path: string;
  /** Command printed in its heading and examples. */
  bin: string;
  arguments: string[];
  options: string[];
  /** Names of the exit codes the command declares. */
  exitCodes: string[];
}

export interface ToolFact {
  name: string;
  /** Input fields, nested operation fields and accepted actions. */
  fields: string[];
}

export interface ScreenFact {
  id: string;
  titles: Record<DocsLanguage, string>;
  keys: string[];
}

export interface EditionFacts {
  commands: CommandFact[];
  tools: ToolFact[];
  resources: string[];
  prompts: string[];
  screens: ScreenFact[];
  globalKeys: string[];
  env: string[];
}

/** Public command paths of the active edition; hidden commands and their subtrees are left out. */
function commandFacts(id: EditionId): CommandFact[] {
  const walk = (parent: Command, prefix: string[]): CommandFact[] =>
    (parent.subcommands ?? [])
      .filter((command) => !command.hidden)
      .flatMap((command) => {
        const path = [...prefix, command.name];
        const fact: CommandFact = {
          path: path.join(" "),
          bin: path[0] === "edition" ? "setupvibe" : editionBin(id),
          arguments: (command.arguments ?? []).map((arg) => arg.name),
          options: (command.options ?? []).filter((opt) => !opt.hidden).map((opt) => opt.name),
          exitCodes: [...new Set((command.exitCodes ?? []).map((code) => exitCodeName(code)))],
        };
        return [fact, ...walk(command, path)];
      });
  return walk(root, []);
}

/** Inner schema of optional, default and nullable wrappers. */
function unwrap(schema: z.ZodType): z.ZodType {
  let current = schema;
  for (let i = 0; i < 10; i++) {
    const def = (current as unknown as { _zod: { def: { type: string; innerType?: z.ZodType } } })._zod.def;
    if (def.innerType && ["optional", "default", "nullable", "prefault", "readonly", "nonoptional"].includes(def.type)) current = def.innerType;
    else break;
  }
  return current;
}

type Def = { type: string; shape?: Record<string, z.ZodType>; options?: z.ZodType[]; entries?: Record<string, string>; values?: unknown[] };
const defOf = (schema: z.ZodType): Def => (schema as unknown as { _zod: { def: Def } })._zod.def;

/** Accepted values of an enum or literal schema. */
function enumValues(schema: z.ZodType): string[] {
  const def = defOf(unwrap(schema));
  if (def.type === "enum" && def.entries) return Object.values(def.entries).map(String);
  if (def.type === "literal" && def.values) return def.values.map(String);
  if (def.type === "union" && def.options) return def.options.flatMap(enumValues);
  return [];
}

/**
 * Field names of a tool input: each top-level field and, for an operation
 * union, each action value and each field of its variants.
 */
function toolFields(shape: Record<string, z.ZodType> | undefined): string[] {
  const fields = new Set<string>();
  for (const [name, schema] of Object.entries(shape ?? {})) {
    fields.add(name);
    const def = defOf(unwrap(schema));
    const variants = def.type === "union" ? (def.options ?? []) : def.type === "object" ? [unwrap(schema)] : [];
    for (const variant of variants) {
      const variantDef = defOf(unwrap(variant));
      if (variantDef.type !== "object" || !variantDef.shape) continue;
      for (const [field, fieldSchema] of Object.entries(variantDef.shape)) {
        if (field === "action") for (const value of enumValues(fieldSchema)) fields.add(value);
        else fields.add(field);
      }
    }
  }
  return [...fields];
}

/** MCP catalog of the edition, registered on a recording server without opening a transport. */
function mcpFacts(id: EditionId): Pick<EditionFacts, "tools" | "resources" | "prompts"> {
  const inputs = new Map<string, Record<string, z.ZodType> | undefined>();
  const server = {
    // A tool may give a strict object in place of the plain record of fields.
    registerTool: (name: string, config: { inputSchema?: Record<string, z.ZodType> | z.ZodObject }) => {
      const schema = config.inputSchema as { _zod?: { def?: { shape?: Record<string, z.ZodType> } } } | undefined;
      inputs.set(name, schema?._zod?.def?.shape ?? (config.inputSchema as Record<string, z.ZodType> | undefined));
    },
    registerResource: () => undefined,
    registerPrompt: () => undefined,
  };
  const catalog: Catalog = { name: "", version: "", tools: [], resources: [], prompts: [] };
  const registrar = { server, catalog, defaultEdition: id } as unknown as Registrar;
  registerBaseTools(registrar);
  registerConfigTools(registrar);
  registerSetupVibeTools(registrar);
  registerResources(registrar);
  registerPrompts(registrar);
  return {
    tools: catalog.tools.map((tool) => ({ name: tool.name, fields: toolFields(inputs.get(tool.name)) })),
    resources: catalog.resources.map((resource) => resource.uri),
    prompts: catalog.prompts.map((prompt) => prompt.name),
  };
}

/**
 * Splits a key hint of the status bar into the keys a manual names one by
 * one: `j/k` into `j` and `k`, `←↑↓→` into four arrows, `PgUp/Dn` into
 * `PgUp` and `PgDn`, `1-8` into `1` and `8`.
 */
export function keyAtoms(hint: string): string[] {
  if (/^\d+-\d+$/.test(hint)) return hint.split("-");
  if (/^[←↑↓→]+$/.test(hint)) return [...hint];
  const parts = hint.split("/").filter(Boolean);
  return parts.map((part, i) => (part === "Dn" && parts[i - 1]?.startsWith("Pg") ? "PgDn" : part));
}

/** Global keys of the status bar, read from the TUI (`GLOBAL_KEY_HINTS`), with `esc`, which shows off the Home. */
function globalKeyHints(modules: number): string[] {
  return GLOBAL_KEY_HINTS(modules, false).map((hint) => hint.key);
}

/** Screens of the edition with their titles in both languages and their initial key hints. */
function tuiFacts(): Pick<EditionFacts, "screens" | "globalKeys"> {
  const modules = availableScreens();
  const screens = [home, ...modules].map((screen) => {
    const key = `tab.${screen.id}`;
    return {
      id: screen.id,
      titles: hasText(key) ? { "pt-BR": tr(key, {}, "pt-BR"), en: tr(key, {}, "en") } : { "pt-BR": screen.title, en: screen.title },
      keys: [...new Set(((screen.keys ?? []) as readonly ScreenKey[]).flatMap((hint) => keyAtoms(hint.key)))],
    };
  });
  // A key the status bar already shows on every screen counts once, as a global key, not again in a screen.
  const globalKeys = [...new Set(globalKeyHints(modules.length).flatMap(keyAtoms))];
  return { screens: screens.map((screen) => ({ ...screen, keys: screen.keys.filter((key) => !globalKeys.includes(key)) })), globalKeys };
}

/**
 * Variables the binary sets only to hand a path to a PowerShell script it
 * generates and runs itself. Nobody sets them by hand, so they stay out of
 * the count.
 */
export const INTERNAL_ENV: readonly string[] = ["SETUPVIBE_ACL_PATH", "SETUPVIBE_TOOL", "SETUPVIBE_TSC"];

/** Code and installer files scanned for `SETUPVIBE_*` variables. */
function codeFiles(): string[] {
  const files = ["main.ts", "install.sh", "install.ps1", "install-server.sh"].filter((file) => existsSync(join(REPO_ROOT, file)));
  const skip = /(^|\/)(tests?|docs|node_modules|template)(\/|$)|\.test\.ts$/;
  const walk = (dir: string): string[] => {
    const absolute = join(REPO_ROOT, dir);
    if (!existsSync(absolute)) return [];
    return readdirSync(absolute).flatMap((name) => {
      const path = `${dir}/${name}`;
      if (skip.test(path)) return [];
      if (statSync(join(REPO_ROOT, path)).isDirectory()) return walk(path);
      return /\.(ts|sh|ps1)$/.test(name) ? [path] : [];
    });
  };
  return [...files, ...["shared", "linux", "server", "omarchy", "remote", "platforms"].flatMap(walk)];
}

/**
 * Editions a file's variables belong to. Edition folders and platform files
 * count for their editions, the `auto` answers for editions with `auto`, the
 * PowerShell installer for Windows and the shell installers for the others.
 * Everything else in `shared/` counts for every edition.
 */
function envScope(file: string, withAuto: readonly EditionId[]): readonly EditionId[] {
  const own = EDITIONS.find((id) => file.startsWith(`${id}/`));
  if (own) return [own];
  if (file.startsWith("platforms/native/windows")) return ["windows"];
  if (file.startsWith("platforms/native/macos")) return ["macos"];
  if (file.startsWith("platforms/native/")) return ["macos", "windows"];
  if (file.startsWith("platforms/wsl")) return ["wsl"];
  if (file.startsWith("shared/auto/") || file === "shared/commands/auto.ts") return withAuto;
  if (file.endsWith(".ps1")) return ["windows"];
  if (file.endsWith(".sh")) return EDITIONS.filter((id) => id !== "windows");
  return EDITIONS;
}

let envCache: Map<EditionId, string[]> | undefined;

/** `SETUPVIBE_*` variables read by the code and the installers, per edition. */
function envFacts(withAuto: readonly EditionId[]): Map<EditionId, string[]> {
  if (envCache) return envCache;
  const map = new Map<EditionId, Set<string>>(EDITIONS.map((id) => [id, new Set<string>()]));
  for (const file of codeFiles()) {
    const text = readFileSync(join(REPO_ROOT, file), "utf8");
    const names = [
      ...[...text.matchAll(/SETUPVIBE_[A-Z][A-Z0-9_]*[A-Z0-9]/g)].map((match) => match[0]),
      ...[...text.matchAll(/envPrefix\}_([A-Z][A-Z0-9_]*[A-Z0-9])/g)].map((match) => `SETUPVIBE_${match[1]}`),
    ].filter((name) => !INTERNAL_ENV.includes(name));
    for (const id of envScope(file, withAuto)) for (const name of names) map.get(id)!.add(name);
  }
  envCache = new Map([...map].map(([id, names]) => [id, [...names].sort()]));
  return envCache;
}

const factCache = new Map<EditionId, EditionFacts>();

/** Everything the documentation of one edition must cover, read from the code. */
export function editionFacts(id: EditionId): EditionFacts {
  const cached = factCache.get(id);
  if (cached) return cached;
  const withAuto = EDITIONS.filter((edition) => withEdition(edition, () => (root.subcommands ?? []).some((command) => command.name === "auto" && !command.hidden)));
  const facts = withEdition(id, () => ({
    commands: commandFacts(id),
    ...mcpFacts(id),
    ...tuiFacts(),
    env: envFacts(withAuto).get(id) ?? [],
  }));
  factCache.set(id, facts);
  return facts;
}

// ---------------------------------------------------------------------------
// Markdown helpers
// ---------------------------------------------------------------------------

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, (char) => "\\" + char);

/** Body of a `###` command section, found by its full heading or by the bare path. */
export function commandSection(markdown: string, bin: string, path: string): string | undefined {
  const lines = markdown.split("\n");
  const heading = `### \`${bin} ${path}\``;
  const shortHeading = "### `" + path + "`";
  const start = lines.findIndex((line) => {
    const trimmed = line.trimEnd();
    return trimmed === shortHeading || trimmed.replaceAll("{{bin}}", bin) === heading;
  });
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,3} /.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").replaceAll("{{bin}}", bin);
}

/** Text of a `####` subsection, up to the next `####` or higher heading. */
function subsection(body: string, label: string): string | undefined {
  const lines = body.split("\n");
  const start = lines.findIndex((line) => line.trim() === `#### ${label}`);
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#{1,4} /.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n");
}

/** Contents of the fenced code blocks of a text. */
export function codeBlocks(text: string): { lang: string; body: string }[] {
  const blocks: { lang: string; body: string }[] = [];
  let buffer: string[] | undefined;
  let lang = "";
  for (const line of text.split("\n")) {
    const fence = /^\s*(```+|~~~+)\s*([\w-]*)/.exec(line);
    if (fence) {
      if (buffer) {
        blocks.push({ lang, body: buffer.join("\n").trim() });
        buffer = undefined;
      } else {
        buffer = [];
        lang = fence[2] ?? "";
      }
      continue;
    }
    buffer?.push(line);
  }
  return blocks;
}

/** `###` sections of `mcp.md`, keyed by heading. */
function h3Sections(markdown: string): Map<string, string> {
  const out = new Map<string, string>();
  let heading: string | undefined;
  let body: string[] = [];
  for (const line of markdown.split("\n")) {
    if (/^#{1,3} /.test(line)) {
      if (heading) out.set(heading, body.join("\n"));
      heading = line.startsWith("### ") ? line.slice(4).trim() : undefined;
      body = [];
      continue;
    }
    if (heading) body.push(line);
  }
  if (heading) out.set(heading, body.join("\n"));
  return out;
}

/** Bullets after the `**Examples.**` label of an MCP section. */
function mcpExamples(body: string, label: string): string[] {
  const lines = body.split("\n");
  const start = lines.findIndex((line) => line.trim().startsWith(`**${label}.**`));
  if (start < 0) return [];
  const found: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("**") || /^#{1,3} /.test(line)) break;
    if (line.startsWith("- ")) found.push(line.trim());
  }
  return found;
}

/** Whether `atom` appears in `line` as a token: in backticks or bounded by spaces, commas, pipes or slashes. */
function hasToken(line: string, atom: string): boolean {
  return new RegExp(`(^|[\\s,|/\`(])${escape(atom)}($|[\\s,|/\`)])`).test(line);
}

/** Spellings a manual uses for a named key. */
const KEY_SPELLINGS: Record<string, string[]> = {
  space: ["space", "Space", "espaço", "Espaço"],
  enter: ["enter", "Enter", "Return"],
  Enter: ["Enter", "enter", "Return"],
  esc: ["esc", "Esc", "Escape"],
  Tab: ["Tab", "tab"],
};

/** Headings of a file with their level and the code spans they carry. */
function headings(markdown: string): { level: number; text: string; code: string }[] {
  const out: { level: number; text: string; code: string }[] = [];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const match = /^(#{1,6}) (.+)$/.exec(line);
    if (match) out.push({ level: match[1]!.length, text: match[2]!.trim(), code: [...match[2]!.matchAll(/`[^`]+`/g)].map((m) => m[0]).join(" ") });
  }
  return out;
}

/** Example blocks of a file, without trailing comments, which are translated. */
function exampleSet(markdown: string): string[] {
  return codeBlocks(markdown)
    .filter((block) => ["bash", "sh", "shell", "console", "powershell", "pwsh", "json", "jsonc", "toml"].includes(block.lang))
    .map((block) =>
      block.body
        .split("\n")
        .map((line) => (["json", "jsonc", "toml"].includes(block.lang) ? line : line.replace(/(^|\s)#(?!!).*$/, "")).trimEnd())
        .filter((line) => line.trim())
        .join("\n"),
    )
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// Measurement
// ---------------------------------------------------------------------------

/** Accumulates expected items and the missing ones. */
class Tally {
  total = 0;
  missing: CoverageItem[] = [];
  /** With `absent`, the edition folder does not exist and every item counts as missing, map rows included. */
  constructor(private readonly absent = false) {}
  check(ok: boolean, kind: CoverageKind, file: string, item: string): boolean {
    this.total++;
    if (!ok || this.absent) this.missing.push({ kind, file, item });
    return ok && !this.absent;
  }
}

function readDoc(docsRoot: string, file: string): string | undefined {
  const path = join(docsRoot, file);
  return existsSync(path) && statSync(path).isFile() ? readFileSync(path, "utf8") : undefined;
}

/** Measures one edition in one language. */
export function measureEdition(id: EditionId, language: DocsLanguage, options: CoverageOptions = {}): CoverageReport {
  const docsRoot = options.docsRoot ?? REPO_ROOT;
  const facts = editionFacts(id);
  const folder = docFolder(id, language);
  const labels = DOC_LABELS[language];
  const tally = new Tally(!existsSync(join(docsRoot, folder)));
  const file = (name: string) => `${folder}/${name}`;
  const docs = new Map<string, string>();
  for (const name of DOC_FILES) {
    const text = readDoc(docsRoot, file(name));
    if (tally.check(text !== undefined, "file", file(name), name) && text !== undefined) docs.set(name, text);
  }
  const doc = (name: string) => docs.get(name) ?? "";

  // cli.md: one section per command, its parameters, exit codes, subsections and examples.
  const cli = doc("cli.md");
  const cliFile = file("cli.md");
  const mapFile = COMMAND_MAPS[language];
  const map = readDoc(docsRoot, mapFile) ?? "";
  const mapLines = map.split("\n");
  const [, paramsLabel, , , , refusalsLabel, , examplesLabel] = labels.command;
  for (const command of facts.commands) {
    const pathRe = new RegExp("^(### |\\|\\s*\\[?)`(" + escape(command.bin) + " )?" + escape(command.path) + "`");
    tally.check(mapLines.some((line) => pathRe.test(line)), "map", mapFile, command.path);
    const body = commandSection(cli, command.bin, command.path);
    tally.check(body !== undefined, "command", cliFile, command.path);
    const params = body === undefined ? undefined : subsection(body, paramsLabel!);
    for (const arg of command.arguments) {
      tally.check(params !== undefined && new RegExp("[`<\\[]" + escape(arg) + "[`>\\].]").test(params), "argument", cliFile, `${command.path} <${arg}>`);
    }
    for (const opt of command.options) {
      tally.check(params !== undefined && new RegExp(escape(opt) + "(?![a-zA-Z0-9-])").test(params), "option", cliFile, `${command.path} ${opt}`);
    }
    const refusals = body === undefined ? undefined : subsection(body, refusalsLabel!);
    for (const code of command.exitCodes) {
      const number = exitCodeDescriptions.find((entry) => entry.name === code)?.code;
      tally.check(refusals !== undefined && (new RegExp(`\\b${code}\\b`).test(refusals) || new RegExp(`(^|[^0-9])${number}([^0-9]|$)`).test(refusals)), "command-exit-code", cliFile, `${command.path} ${code}`);
    }
    const absent = body === undefined ? labels.command : labels.command.filter((label) => subsection(body, label) === undefined);
    tally.check(absent.length === 0, "subsections", cliFile, `${command.path} (${absent.join(", ") || "ok"})`);
    const exampleText = body === undefined ? undefined : subsection(body, examplesLabel!);
    const blocks = exampleText === undefined ? [] : codeBlocks(exampleText).map((block) => block.body).filter((block) => block.includes(command.bin));
    const distinct = new Set(blocks).size;
    tally.check(distinct >= 5, "examples", cliFile, `${command.path} (${distinct} distinct of 5)`);
  }

  // cli.md preamble: global options and --skill topics.
  const preamble = cli.split(/^### /m)[0] ?? "";
  for (const opt of GLOBAL_OPTIONS.filter((option) => !option.hidden)) {
    tally.check(new RegExp(escape(opt.name) + "(?![a-zA-Z0-9-])").test(preamble), "global-option", cliFile, opt.name);
  }
  for (const topic of SKILL_TOPICS) tally.check(preamble.includes(`\`${topic}\``), "skill-topic", cliFile, topic);

  // configuration.md: each key with type, default and values on its row, and each variable.
  const configFile = file("configuration.md");
  const configLines = doc("configuration.md").split("\n");
  for (const def of SETTINGS_SCHEMA) {
    const rows = configLines.filter((line) => line.includes(`\`${def.key}\``));
    tally.check(rows.length > 0, "setting", configFile, def.key);
    const tableRows = rows.filter((line) => line.trim().startsWith("|"));
    tally.check(tableRows.some((line) => hasToken(line, def.type)), "setting-type", configFile, `${def.key}: ${def.type}`);
    const fallback = String(def.default);
    tally.check(tableRows.some((line) => line.includes(`\`${fallback}\``) || hasToken(line, fallback)), "setting-default", configFile, `${def.key}: ${fallback}`);
    for (const value of def.values ?? []) {
      tally.check(tableRows.some((line) => line.includes(`\`${value}\``)), "setting-value", configFile, `${def.key}: ${value}`);
    }
  }
  const config = doc("configuration.md");
  for (const name of facts.env) tally.check(config.includes(`\`${name}\``), "env", configFile, name);

  // exit-codes.md: the whole table of the core.
  const exitFile = file("exit-codes.md");
  const exit = doc("exit-codes.md");
  for (const entry of exitCodeDescriptions) {
    tally.check(new RegExp(`^\\|\\s*${entry.code}\\s*\\|\\s*\`${entry.name}\`\\s*\\|`, "m").test(exit), "exit-code", exitFile, `${entry.code} ${entry.name}`);
  }

  // mcp.md: one section per tool, resource and prompt, the tool fields, labels and five examples.
  const mcpFile = file("mcp.md");
  const sections = h3Sections(doc("mcp.md").replaceAll("{{bin}}", "setupvibe"));
  const mcpSection = (kind: "mcp-tool" | "mcp-resource" | "mcp-prompt", heading: string, name: string) => {
    const body = sections.get(heading);
    tally.check(body !== undefined, kind, mcpFile, name);
    const absent = body === undefined ? labels.mcp : labels.mcp.filter((label) => !body.split("\n").some((line) => line.trim().startsWith(`**${label}.**`)));
    tally.check(absent.length === 0, "mcp-subsections", mcpFile, `${name} (${absent.join(", ") || "ok"})`);
    const bullets = body === undefined ? [] : mcpExamples(body, labels.mcp[labels.mcp.length - 1]!);
    const distinct = new Set(bullets).size;
    tally.check(distinct >= 5, "mcp-examples", mcpFile, `${name} (${distinct} distinct of 5)`);
    return body;
  };
  for (const tool of facts.tools) {
    const body = mcpSection("mcp-tool", `Tool \`${tool.name}\``, tool.name);
    for (const field of tool.fields) tally.check(body !== undefined && new RegExp("`" + escape(field) + "[`.]").test(body), "mcp-field", mcpFile, `${tool.name}.${field}`);
  }
  for (const uri of facts.resources) mcpSection("mcp-resource", `Resource \`${uri}\``, uri);
  for (const name of facts.prompts) mcpSection("mcp-prompt", `Prompt \`${name}\``, name);

  // tui.md: each screen by id and title, each key on a line that names the screen, each global key.
  const tuiFile = file("tui.md");
  const tui = doc("tui.md");
  const tuiLines = tui.split("\n");
  for (const screen of facts.screens) {
    const title = screen.titles[language];
    tally.check(tui.includes(`\`${screen.id}\``) && tui.includes(title), "tui-screen", tuiFile, `${screen.id} (${title})`);
    for (const key of screen.keys) {
      const spellings = KEY_SPELLINGS[key] ?? [key];
      // The Home keys are the start-screen keys; manuals list them with the global ones.
      const ok = screen.id === "overview"
        ? spellings.some((spelling) => tui.includes(`\`${spelling}\``))
        : tuiLines.some((line) => hasToken(line, title) && spellings.some((spelling) => hasToken(line, spelling)));
      tally.check(ok, "tui-key", tuiFile, `${screen.id} ${key}`);
    }
  }
  for (const key of facts.globalKeys) {
    const spellings = KEY_SPELLINGS[key] ?? [key];
    tally.check(spellings.some((spelling) => tui.includes(`\`${spelling}\``)), "tui-key", tuiFile, `global ${key}`);
  }

  // Parity: the English files mirror the Portuguese headings and examples.
  if (language === "en") {
    for (const name of DOC_FILES) {
      const pt = readDoc(docsRoot, `${docFolder(id, "pt-BR")}/${name}`) ?? "";
      const en = docs.get(name) ?? "";
      const ptHeadings = headings(pt);
      const enHeadings = headings(en);
      for (let i = 0; i < Math.max(ptHeadings.length, enHeadings.length); i++) {
        const a = ptHeadings[i];
        const b = enHeadings[i];
        const ok = a !== undefined && b !== undefined && a.level === b.level && a.code === b.code;
        const label = a ? `${"#".repeat(a.level)} ${a.text}` : `${"#".repeat(b!.level)} ${b!.text} (only in en)`;
        tally.check(ok, "parity-heading", file(name), `#${i + 1} ${label}`);
      }
      const ptExamples = new Set(exampleSet(pt));
      const enExamples = new Set(exampleSet(en));
      for (const example of new Set([...ptExamples, ...enExamples])) {
        const where = !ptExamples.has(example) ? " (only in en)" : !enExamples.has(example) ? " (only in pt-BR)" : "";
        tally.check(where === "", "parity-example", file(name), `${example.split("\n")[0]}${where}`);
      }
    }
  }

  const covered = tally.total - tally.missing.length;
  return {
    edition: id,
    language,
    total: tally.total,
    covered,
    percent: tally.total === 0 ? 0 : Math.floor((covered / tally.total) * 1000) / 10,
    missing: tally.missing,
  };
}

/** Measures every requested edition in every requested language, in `EDITIONS` order. */
export function measureCoverage(options: CoverageOptions = {}): CoverageReport[] {
  const editions = options.editions ?? EDITIONS;
  const languages = options.languages ?? DOCS_LANGUAGES;
  return editions.flatMap((id) => languages.map((language) => measureEdition(id, language, options)));
}

/** Whether every report is complete. */
export function isComplete(reports: readonly CoverageReport[]): boolean {
  return reports.every((report) => report.missing.length === 0 && report.total > 0);
}

// ---------------------------------------------------------------------------
// GitHub documentation coverage (SPEC-0083)
// ---------------------------------------------------------------------------

const MIGRATION_HINT =
  /\b(migra[cç][aã]o|migration|migrat(?:e|ed|ing)|antig[oa]|legacy|remov(?:e|ed|er|ido|ida|endo)|limpa|clean(?:s|ed)?|trocad[oa]|substitu[ií]d[oa]|replaced|formerly|previously|deixou de|composer global remove)\b/i;

const LEGACY_LARAVEL_PATTERNS: readonly { label: string; regex: RegExp }[] = [
  {
    label: "composer global require laravel/installer",
    regex: /composer\s+global\s+require\b[^\n]*laravel\/installer/i,
  },
  {
    label: "laravel-installer described as global Composer package",
    regex: /laravel[-/]installer[^.!?\n]*?(?:pacote global do composer|composer global|global composer package)/i,
  },
  {
    label: "laravel-installer described as global Composer package",
    regex: /(?:pacote global do composer|global composer package)[^.!?\n]*?laravel[-/]installer/i,
  },
];

/**
 * Finds paragraphs describing `laravel-installer` as a global Composer package
 * or `composer global require laravel/installer`, except migration notes and
 * changelogs (SPEC-0083 T013).
 */
export function findLegacyLaravelInstaller(markdown: string, file: string): string[] {
  if (/(^|\/)changelog\.md$/i.test(file)) return [];
  const findings: string[] = [];
  const blocks = markdown.split(/\r?\n\s*\r?\n/);
  for (const raw of blocks) {
    const collapsed = raw.replace(/\s+/g, " ").trim();
    if (!collapsed || MIGRATION_HINT.test(collapsed)) continue;
    for (const { label, regex } of LEGACY_LARAVEL_PATTERNS) {
      if (regex.test(collapsed)) {
        findings.push(label);
        break;
      }
    }
  }
  return findings;
}

/** Computes GitHub-style heading anchors for a Markdown document. */
function markdownAnchors(markdown: string): Set<string> {
  const anchors = new Set<string>();
  const counts = new Map<string, number>();
  for (const h of headings(markdown)) {
    const plain = h.text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[`*_~]/g, "")
      .trim()
      .toLowerCase();
    const base = plain
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .replace(/\s/g, "-");
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    anchors.add(seen === 0 ? base : `${base}-${seen}`);
  }
  return anchors;
}

/** Extracts relative Markdown link targets, ignoring fenced code blocks, inline code and external URLs. */
function extractRelativeLinks(markdown: string): string[] {
  const targets: string[] = [];
  let fenced = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const withoutCode = line.replace(/`[^`]*`/g, "");
    const re = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = re.exec(withoutCode)) !== null) {
      let raw = match[1]!.trim();
      if (raw.startsWith("<") && raw.endsWith(">")) raw = raw.slice(1, -1).trim();
      else raw = raw.replace(/\s+["'][^"']*["']\s*$/, "").trim();
      if (!raw || /^(?:https?:|mailto:|tel:|data:)/i.test(raw)) continue;
      targets.push(raw);
    }
  }
  return targets;
}

/** Walks a docs subtree, returning folders and `.md` files relative to `docsRoot`. */
function walkDocsTree(docsRoot: string, startRel: string, skipRel: readonly string[]): { dirs: string[]; files: string[] } {
  const dirs: string[] = [];
  const files: string[] = [];
  const startAbs = join(docsRoot, startRel);
  if (!existsSync(startAbs) || !statSync(startAbs).isDirectory()) return { dirs, files };

  const visit = (rel: string) => {
    const normalized = rel.replaceAll("\\", "/");
    if (skipRel.includes(normalized)) return;
    dirs.push(normalized);
    const abs = join(docsRoot, normalized);
    for (const entry of readdirSync(abs).sort()) {
      const childRel = `${normalized}/${entry}`;
      const childAbs = join(docsRoot, childRel);
      const st = statSync(childAbs);
      if (st.isDirectory()) visit(childRel);
      else if (st.isFile() && entry.endsWith(".md")) files.push(childRel);
    }
  };
  visit(startRel);
  return { dirs, files };
}

/** Measures GitHub documentation coverage for one language (SPEC-0083). */
export function measureGithubDocs(language: DocsLanguage, options: GithubCoverageOptions = {}): CoverageReport {
  const docsRoot = options.docsRoot ?? REPO_ROOT;
  const source = options.source ?? loadCatalogSource();
  const tally = new Tally(false);

  // 1. Item pages: file exists, catalog block up to date, required sections without placeholders.
  for (const item of collectItems(source).values()) {
    const file = itemPagePath(item.category, item.id, language);
    const text = readDoc(docsRoot, file);
    tally.check(text !== undefined, "github-item-page", file, item.id);
    const expectedBlock = renderItemBlock(source, item.id, language);
    const actualBlock = text !== undefined ? extractCatalogBlock(text) : undefined;
    tally.check(actualBlock === expectedBlock, "github-catalog-block", file, item.id);
    const missingSections =
      text === undefined
        ? [...ITEM_SECTIONS[language]]
        : ITEM_SECTIONS[language].filter((sec) => !new RegExp(`^## ${escape(sec)}\\s*$`, "m").test(text));
    const hasPlaceholder = text !== undefined && text.includes(PLACEHOLDER_COMMENT);
    const problems = [...missingSections, ...(hasPlaceholder ? [PLACEHOLDER_COMMENT] : [])];
    tally.check(problems.length === 0, "github-sections", file, problems.length ? `${item.id} (${problems.join(", ")})` : item.id);
  }

  // 2. Kit pages: file exists, catalog block up to date, required sections without placeholders.
  for (const bundle of source.bundles.bundles) {
    const file = kitPagePath(bundle.id, language);
    const text = readDoc(docsRoot, file);
    tally.check(text !== undefined, "github-kit-page", file, bundle.id);
    const expectedBlock = renderKitBlock(source, bundle.id, language);
    const actualBlock = text !== undefined ? extractCatalogBlock(text) : undefined;
    tally.check(actualBlock === expectedBlock, "github-catalog-block", file, bundle.id);
    const missingSections =
      text === undefined
        ? [...KIT_SECTIONS[language]]
        : KIT_SECTIONS[language].filter((sec) => !new RegExp(`^## ${escape(sec)}\\s*$`, "m").test(text));
    const hasPlaceholder = text !== undefined && text.includes(PLACEHOLDER_COMMENT);
    const problems = [...missingSections, ...(hasPlaceholder ? [PLACEHOLDER_COMMENT] : [])];
    tally.check(problems.length === 0, "github-sections", file, problems.length ? `${bundle.id} (${problems.join(", ")})` : bundle.id);
  }

  // 3. Edition folders: README.md, instalacao.md/installation.md, configuracao.md/configuration.md.
  const editionsBase = language === "pt-BR" ? "docs/edicoes" : "docs/en/editions";
  for (const ed of EDITIONS) {
    for (const name of EDITION_DOC_FILES[language]) {
      const file = `${editionsBase}/${ed}/${name}`;
      const text = readDoc(docsRoot, file);
      tally.check(text !== undefined && !text.includes(PLACEHOLDER_COMMENT), "github-edition-page", file, `${ed}/${name}`);
    }
  }

  // 4. Concept pages.
  const conceptsBase = language === "pt-BR" ? "docs/conceitos" : "docs/en/concepts";
  for (const name of CONCEPT_PAGES[language]) {
    const file = `${conceptsBase}/${name}`;
    const text = readDoc(docsRoot, file);
    tally.check(text !== undefined && !text.includes(PLACEHOLDER_COMMENT), "github-concept-page", file, name);
  }

  // 4b. Commands index: file exists, generated block up to date, every command of every edition present.
  const commandsFile = commandsIndexPath(language);
  const commandsText = readDoc(docsRoot, commandsFile);
  const commands = source.commands ?? loadCommandIndex();
  tally.check(commandsText !== undefined, "github-commands-index", commandsFile, "README.md");
  const expectedCommandsBlock = renderCommandsIndexBlock(docsRoot, commands, language);
  const actualCommandsBlock = commandsText !== undefined ? extractCatalogBlock(commandsText) : undefined;
  tally.check(actualCommandsBlock === expectedCommandsBlock, "github-catalog-block", commandsFile, "commands-index");
  const commandsLines = (commandsText ?? "").split("\n");
  for (const entry of commands) {
    const row = commandsLines.find((line) => line.startsWith(`| \`${entry.path}\` |`));
    for (const id of entry.editions) {
      const hasEditionLink = Boolean(row && row.includes(`[${EDITION_LETTERS[id]}](`));
      tally.check(hasEditionLink, "github-commands-index", commandsFile, `${id}: ${entry.path}`);
    }
  }

  // 5. Folder READMEs, relative links (including anchors) and stale laravel-installer text.
  const startRel = language === "pt-BR" ? "docs" : "docs/en";
  const skipRel = language === "pt-BR" ? ["docs/en", "docs/images"] : ["docs/en/images"];
  const tree = walkDocsTree(docsRoot, startRel, skipRel);

  for (const dir of tree.dirs) {
    const readme = `${dir}/README.md`;
    tally.check(existsSync(join(docsRoot, readme)), "github-folder-readme", readme, dir);
  }

  const anchorCache = new Map<string, Set<string>>();
  const anchorsFor = (absPath: string): Set<string> => {
    const cached = anchorCache.get(absPath);
    if (cached) return cached;
    const set = markdownAnchors(readFileSync(absPath, "utf8"));
    anchorCache.set(absPath, set);
    return set;
  };

  for (const relFile of tree.files) {
    const absFile = join(docsRoot, relFile);
    const text = readFileSync(absFile, "utf8");

    for (const target of extractRelativeLinks(text)) {
      const hashIdx = target.indexOf("#");
      const rawPath = hashIdx >= 0 ? target.slice(0, hashIdx) : target;
      const rawAnchor = hashIdx >= 0 ? target.slice(hashIdx + 1) : undefined;
      const decodedPath = rawPath ? decodeURIComponent(rawPath) : "";
      let resolvedAbs = decodedPath ? resolve(dirname(absFile), decodedPath) : absFile;

      let ok = existsSync(resolvedAbs);
      if (ok && statSync(resolvedAbs).isDirectory()) {
        const dirReadme = join(resolvedAbs, "README.md");
        if (existsSync(dirReadme)) resolvedAbs = dirReadme;
        else if (rawAnchor) ok = false;
      }
      if (ok && rawAnchor) {
        const decodedAnchor = decodeURIComponent(rawAnchor).toLowerCase();
        if (statSync(resolvedAbs).isFile() && resolvedAbs.endsWith(".md")) {
          ok = anchorsFor(resolvedAbs).has(decodedAnchor);
        } else {
          ok = false;
        }
      }
      const norm = normalize(relative(docsRoot, absFile)).replaceAll("\\", "/");
      tally.check(ok, "github-link", norm, target);
    }

    const stale = findLegacyLaravelInstaller(text, relFile);
    tally.check(stale.length === 0, "github-stale-text", relFile, stale[0] ?? "laravel-installer");
  }

  const covered = tally.total - tally.missing.length;
  return {
    edition: "github",
    language,
    total: tally.total,
    covered,
    percent: tally.total === 0 ? 0 : Math.floor((covered / tally.total) * 1000) / 10,
    missing: tally.missing,
  };
}
