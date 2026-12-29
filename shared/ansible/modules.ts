/**
 * Documentation of the Ansible modules a project can use (spec 0113, FR-002).
 *
 * The list is read collection by collection and kept in memory by project:
 * one damaged collection makes `ansible-doc --list` of everything fail, as
 * `google.cloud` does in 2.21.7. `ansible.builtin` is read first, so a search
 * answers while the others load. The list is dropped when Galaxy changes
 * something here, and also when the folders of collections or the program
 * change on the disk, as an operation may run in another process.
 *
 * The documentation is masked only by the known values: by name, the option
 * `password` of a module would lose its text. Its marks become typed parts,
 * never HTML, and only `http` and `https` addresses become links.
 */
import { readdirSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { galaxyFolders, listGalaxy, onGalaxyChange, projectMasker, type GalaxyList } from "./galaxy.ts";
import { requireFolder, type AnsibleProject } from "./projects.ts";
import { ansibleFailure, failureText, requireProgram, runAnsible, type AnsibleDeps, type AnsibleResult } from "./run.ts";

/* ------------------------------------------------------------------- Text */

/** One piece of a text of the documentation. `rule` is a line that divides, with no text. */
export type DocPart =
  | { type: "text" | "code" | "bold" | "italic" | "option" | "value" | "env" | "return" | "module" | "plugin" | "rule"; text: string }
  | { type: "link"; text: string; url: string };

const SEMANTIC = { O: "option", V: "value", E: "env", RV: "return" } as const;
const PLAIN = { C: "code", B: "bold", I: "italic", M: "module" } as const;
const MARKS = /\b(?:(RV|O|V|E)\(((?:[^\\)]|\\.)+)\)|([CBIM])\(([^)]+)\)|U\(([^)]+)\)|P\(([^#)]+)#[a-z]+\)|([LR])\(([^)]+), *([^)]+)\)|HORIZONTALLINE\b)/g;

/** The address when it may become a link. One with a user could pass for another site. */
function safeUrl(raw: string): string | null {
  const url = raw.trim();
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const parsed = new URL(url);
    return parsed.username || parsed.password ? null : url;
  } catch {
    return null;
  }
}

/** `O(community.general.ufw#module:rule=allow)` cites the option of another plugin, and `ignore:` only tells a checker to skip it. */
function semanticText(raw: string): string {
  const text = raw.replace(/\\(.)/g, "$1");
  const other = /^([^#:=\s]+)#[a-z]+:(.*)$/s.exec(text);
  return other ? `${other[2]} (of ${other[1]})` : text.replace(/^ignore:/, "");
}

/** Reads the marks of Ansible in a text, as `ansible-doc` does. What is no mark stays as it is. */
export function docParts(text: string): DocPart[] {
  const parts: DocPart[] = [];
  const plain = (piece: string) => {
    const last = parts.at(-1);
    if (last?.type === "text") last.text += piece;
    else if (piece) parts.push({ type: "text", text: piece });
  };
  const link = (label: string, address: string) => {
    const url = safeUrl(address);
    if (url) parts.push({ type: "link", text: label, url });
    else plain(label);
  };
  let at = 0;
  for (const m of text.matchAll(MARKS)) {
    plain(text.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[1]) parts.push({ type: SEMANTIC[m[1] as keyof typeof SEMANTIC], text: m[1] === "O" || m[1] === "RV" ? semanticText(m[2]!) : m[2]!.replace(/\\(.)/g, "$1") });
    else if (m[3]) parts.push({ type: PLAIN[m[3] as keyof typeof PLAIN], text: m[4]! });
    else if (m[5]) link(m[5], m[5]);
    else if (m[6]) parts.push({ type: "plugin", text: m[6] });
    else if (m[7] === "L") link(m[8]!, m[9]!);
    // A reference to a page of the manual has no address of its own.
    else if (m[7]) plain(m[8]!);
    else parts.push({ type: "rule", text: "" });
  }
  plain(text.slice(at));
  return parts;
}

/** The same as plain text, for a list, a terminal or an agent. */
export function docText(parts: DocPart[]): string {
  return parts.map((p) => (p.type === "rule" ? "\n" : p.text)).join("");
}

/* ------------------------------------------------------------------- List */

export interface ModuleSummary {
  name: string;
  collection: string;
  summary: string;
}

export interface ModuleWarning {
  /** Collection left out, or null when the list of collections itself failed. */
  collection: string | null;
  message: string;
}

export interface ModulePage {
  project: string;
  items: ModuleSummary[];
  /** How many were found in all pages, among the ones already read. */
  total: number;
  page: number;
  perPage: number;
  /** True while other collections are still being read: search again to see them. */
  loading: boolean;
  /** Collections already read, and how many there are; null while that is not known. */
  collections: { read: number; total: number | null };
  warnings: ModuleWarning[];
}

export interface ModuleSearch {
  search?: string;
  /** From 1. */
  page?: number;
  perPage?: number;
  /** Waits for every collection instead of answering with the ones already read. */
  complete?: boolean;
}

export const MODULES_PER_PAGE = 50;
export const MAX_MODULES_PER_PAGE = 200;
const BUILTIN = "ansible.builtin";
/** Calls to `ansible-doc` at the same time. */
const AT_ONCE = 4;
const READ_TIMEOUT_MS = 60_000;

interface Entry {
  stamp: string;
  /** Folders of collections, known after the first list. */
  folders: string[];
  modules: ModuleSummary[];
  warnings: ModuleWarning[];
  read: number;
  total: number | null;
  loading: boolean;
  dropped: boolean;
  builtin: Promise<void>;
  all: Promise<void>;
}

const memory = new Map<string, Entry>();
const keyOf = (project: AnsibleProject) => `${project.name}\0${project.path}`;

/** Drops the list of a project, or of all of them. */
export function forgetModules(project?: AnsibleProject): void {
  for (const [key, entry] of memory) {
    if (project && key !== keyOf(project)) continue;
    entry.dropped = true;
    memory.delete(key);
  }
}
onGalaxyChange(forgetModules);

/** State of the program and of the folders of collections. An upgrade of either changes it, whoever made it. */
function stampOf(project: AnsibleProject, folders: string[], deps: AnsibleDeps): string {
  const state = (path: string) => {
    try {
      const s = statSync(path);
      return `${path}:${s.ino}:${s.size}:${s.mtimeMs}:${s.ctimeMs}`;
    } catch {
      return path;
    }
  };
  const program = requireProgram("ansible-doc", deps);
  let real = program;
  try {
    real = realpathSync(program);
  } catch {
    // Only the path counts then.
  }
  const names = (folder: string) => {
    try {
      return readdirSync(folder, { withFileTypes: true }).filter((e) => !e.isFile()).map((e) => join(folder, e.name)).sort();
    } catch {
      return [];
    }
  };
  // Installing changes the folder of the namespace, which is one below `ansible_collections`.
  const all = [...new Set([...galaxyFolders(project, deps).collections.search, ...folders])];
  return [state(real), ...all.flatMap((folder) => [state(folder), ...names(folder).map(state)])].join("\n");
}

type Reader = (args: string[]) => Promise<AnsibleResult>;

/** Reads documentation from the folder of the project, which is how Ansible finds its collections. */
function reader(project: AnsibleProject, deps: AnsibleDeps): Reader {
  const masker = projectMasker(project);
  return (args) => runAnsible("ansible-doc", args, { project: project.name, path: project.path }, { masker, shape: "document", timeoutMs: READ_TIMEOUT_MS }, deps);
}

function summaries(collection: string, json: unknown): ModuleSummary[] {
  return Object.entries(json as Record<string, unknown>).filter(([name]) => name.startsWith(`${collection}.`))
    .map(([name, summary]) => ({ name, collection, summary: typeof summary === "string" ? docText(docParts(summary)) : "" }));
}

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);

function startReading(project: AnsibleProject, deps: AnsibleDeps): Entry {
  const read = reader(project, deps);
  const entry: Entry = { stamp: stampOf(project, [], deps), folders: [], modules: [], warnings: [], read: 0, total: null, loading: true, dropped: false, builtin: Promise.resolve(), all: Promise.resolve() };
  const list = async (collection: string): Promise<AnsibleResult> => {
    const result = await read(["--list", "--json", collection]);
    if (result.code === 0 && isObject(result.json)) entry.modules.push(...summaries(collection, result.json));
    return result;
  };
  entry.builtin = (async () => {
    const result = await list(BUILTIN);
    // Without the modules that come with Ansible, the problem is not of one collection.
    if (result.code !== 0 || !isObject(result.json)) throw ansibleFailure("Could not read the modules of Ansible", result);
    entry.read = 1;
  })();
  entry.all = (async () => {
    await entry.builtin;
    let found: GalaxyList;
    try {
      found = await listGalaxy(project, deps);
    } catch (e) {
      entry.warnings.push({ collection: null, message: `Only ${BUILTIN} was read. ${e instanceof Error ? e.message : String(e)}` });
      // The next search tries again.
      entry.stamp = "";
      return;
    }
    const installed = found.collections.filter((c) => c.path !== null);
    entry.folders = [...new Set(installed.map((c) => c.folder))];
    entry.stamp = stampOf(project, entry.folders, deps);
    const names = [...new Set(installed.map((c) => c.name))].filter((n) => n !== BUILTIN);
    entry.total = names.length + 1;
    const next = names.values();
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (const name of next) {
        if (entry.dropped) return;
        const result = await list(name);
        entry.read++;
        if (result.code !== 0 || !isObject(result.json)) entry.warnings.push({ collection: name, message: `The documentation of ${name} could not be read, and its modules are not in the list: ${failureText(result)}` });
      }
    }));
  })().finally(() => {
    entry.loading = false;
    entry.modules.sort((a, b) => Number(b.collection === BUILTIN) - Number(a.collection === BUILTIN) || a.name.localeCompare(b.name));
    entry.warnings.sort((a, b) => (a.collection ?? "").localeCompare(b.collection ?? ""));
  });
  // Whoever searches gets the error of `builtin`; a failure is never kept.
  entry.all.catch(() => { if (memory.get(keyOf(project)) === entry) memory.delete(keyOf(project)); });
  return entry;
}

/** The list in memory, or a new reading. There is no wait between looking and storing, so two searches share one. */
function entryOf(project: AnsibleProject, deps: AnsibleDeps): Entry {
  const key = keyOf(project);
  const known = memory.get(key);
  if (known && (known.loading || known.stamp === stampOf(project, known.folders, deps))) return known;
  if (known) known.dropped = true;
  const entry = startReading(project, deps);
  memory.set(key, entry);
  return entry;
}

const plainText = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Lower comes first; null is not found. */
function rankOf(module: ModuleSummary, query: string, words: string[]): number | null {
  const name = plainText(module.name);
  const short = name.slice(module.collection.length + 1);
  if (name === query || short === query) return 0;
  if (short.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  const all = `${name} ${plainText(module.summary)}`;
  return words.every((word) => all.includes(word)) ? 3 : null;
}

const wholeBetween = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

/** Finds modules by name and summary, in pages. Answers as soon as `ansible.builtin` is read, unless `complete`. */
export async function searchModules(project: AnsibleProject, options: ModuleSearch = {}, deps: AnsibleDeps = {}): Promise<ModulePage> {
  const page = options.page ?? 1;
  const perPage = options.perPage ?? MODULES_PER_PAGE;
  if (!wholeBetween(page, 1, Number.MAX_SAFE_INTEGER)) throw error.usage("The page is a whole number from 1.", { field: "page" });
  if (!wholeBetween(perPage, 1, MAX_MODULES_PER_PAGE)) throw error.usage(`A page has from 1 to ${MAX_MODULES_PER_PAGE} modules.`, { field: "perPage", max: MAX_MODULES_PER_PAGE });
  requireFolder(project);
  let entry: Entry;
  do {
    entry = entryOf(project, deps);
    await (options.complete ? entry.all : entry.builtin);
    // Dropped while it was being read: it may be missing what was just installed.
  } while (entry.dropped);
  const query = plainText(options.search ?? "").trim();
  const words = query.split(/\s+/);
  const found = query
    ? entry.modules.map((module) => ({ module, rank: rankOf(module, query, words) })).filter((f): f is { module: ModuleSummary; rank: number } => f.rank !== null).sort((a, b) => a.rank - b.rank).map((f) => f.module)
    : entry.modules;
  return {
    project: project.name, items: found.slice((page - 1) * perPage, page * perPage), total: found.length, page, perPage,
    loading: entry.loading, collections: { read: entry.read, total: entry.total }, warnings: [...entry.warnings],
  };
}

/* ----------------------------------------------------------------- Detail */

export interface ModuleChoice {
  value: string;
  description: DocPart[];
}

export interface ModuleOption {
  name: string;
  /** One entry by paragraph. */
  description: DocPart[][];
  type: string;
  /** Type of each item of a list. */
  elements: string | null;
  required: boolean;
  /** As text: JSON when it is not a text already. Null when there is none. */
  default: string | null;
  choices: ModuleChoice[];
  aliases: string[];
  suboptions: ModuleOption[];
}

export interface ModuleReturn {
  name: string;
  description: DocPart[][];
  type: string | null;
  elements: string | null;
  /** When it is returned. */
  returned: DocPart[];
  sample: string | null;
  contains: ModuleReturn[];
}

export interface ModuleDetail {
  project: string;
  name: string;
  collection: string;
  summary: string;
  description: DocPart[][];
  notes: DocPart[][];
  requirements: DocPart[][];
  /** Why it should not be used any more and what to use, null when it is current. */
  deprecated: DocPart[][] | null;
  options: ModuleOption[];
  returns: ModuleReturn[];
  /** YAML, ready to copy. */
  examples: string;
}

const list = (value: unknown): unknown[] => (value === undefined || value === null ? [] : Array.isArray(value) ? value : [value]);
const paragraphs = (value: unknown): DocPart[][] => list(value).map((v) => docParts(asText(v)));
const oneLine = (value: unknown): DocPart[] => docParts(list(value).map(asText).join(" "));
const asText = (value: unknown): string => (typeof value === "string" ? value : JSON.stringify(value));
const textOrNull = (value: unknown) => (value === undefined || value === null ? null : asText(value));
const entries = (value: unknown) => Object.entries(isObject(value) ? value : {}).map(([name, v]) => [name, isObject(v) ? v : {}] as const);

function readOptions(options: unknown): ModuleOption[] {
  return entries(options).map(([name, o]) => ({
    name,
    description: paragraphs(o.description),
    type: textOrNull(o.type) ?? "str",
    elements: textOrNull(o.elements),
    required: o.required === true,
    default: textOrNull(o.default),
    choices: isObject(o.choices) ? Object.entries(o.choices).map(([value, text]) => ({ value, description: oneLine(text) })) : list(o.choices).map((value) => ({ value: asText(value), description: [] })),
    aliases: list(o.aliases).map(asText),
    suboptions: readOptions(o.suboptions),
  }));
}

function readReturns(returns: unknown, hide: (text: string) => string): ModuleReturn[] {
  return entries(returns).map(([name, r]) => ({
    name,
    description: paragraphs(r.description),
    type: textOrNull(r.type),
    elements: textOrNull(r.elements),
    returned: oneLine(r.returned),
    // The keys of an example are not masked by the reading, and here they become text.
    sample: r.sample === undefined || r.sample === null ? null : hide(asText(r.sample)),
    contains: readReturns(r.contains, hide),
  }));
}

/** Full name of a module, which becomes an argument of `ansible-doc`. */
const MODULE_NAME = /^[A-Za-z_]\w*\.[A-Za-z_]\w*(\.\w+)+$/;

/** NOT_FOUND with what to do: install the collection, ask for it or look for another name. */
async function notFound(project: AnsibleProject, name: string, collection: string, said: string, deps: AnsibleDeps) {
  const command = `${manifest.bin} ${manifest.edition} ansible`;
  const plain = error.notFound(`${collection} has no module "${name.slice(collection.length + 1)}".${said} Look for it with: ${command} module list --search <text> --project ${project.name}`, { project: project.name, module: name, collection, reason: "module" });
  if (collection === BUILTIN) return plain;
  let found: GalaxyList;
  try {
    found = await listGalaxy(project, deps);
  } catch {
    // The suggestion is a help: without the list, the answer is still that it does not exist.
    return plain;
  }
  const rows = found.collections.filter((c) => c.name === collection);
  if (rows.some((c) => c.path !== null)) return plain;
  const requested = rows.length > 0;
  const install = `${command} galaxy install --project ${project.name}`;
  return error.notFound(`The collection ${collection}, of the module ${name}, is not installed. ${requested ? `Install it with: ${install}` : `Add it to requirements.yml, under collections:, and run: ${install}`}`, { project: project.name, module: name, collection, requested, reason: "collection" });
}

/** The whole documentation of one module. */
export async function showModule(project: AnsibleProject, name: string, deps: AnsibleDeps = {}): Promise<ModuleDetail> {
  if (!MODULE_NAME.test(name)) throw error.usage(`Use the full name of the module, such as ${BUILTIN}.copy or community.general.ufw.`, { field: "module" });
  requireFolder(project);
  const collection = name.split(".").slice(0, 2).join(".");
  const masker = projectMasker(project);
  const result = await runAnsible("ansible-doc", ["--json", name], { project: project.name, path: project.path }, { masker, shape: "document", timeoutMs: READ_TIMEOUT_MS }, deps);
  if (result.code !== 0 || !isObject(result.json)) throw ansibleFailure(`Could not read the documentation of ${name}`, result);
  // A module that does not exist is code 0 with an empty object. A short name could also answer under another key.
  const found = result.json[name] ?? Object.values(result.json)[0];
  if (!isObject(found)) {
    const said = result.stderr.trim() && !/was not found/.test(result.stderr) ? ` Ansible said: ${failureText(result)}` : "";
    throw await notFound(project, name, collection, said, deps);
  }
  const doc = isObject(found.doc) ? found.doc : {};
  const old = isObject(doc.deprecated) ? doc.deprecated : null;
  return {
    project: project.name, name, collection,
    summary: docText(oneLine(doc.short_description)),
    description: paragraphs(doc.description),
    notes: paragraphs(doc.notes),
    requirements: paragraphs(doc.requirements),
    deprecated: old ? [old.why, old.alternative ?? old.alternatives].flatMap(paragraphs) : null,
    options: readOptions(doc.options),
    returns: readReturns(found.return, (text) => masker.text(text)),
    examples: typeof found.examples === "string" ? found.examples.replace(/^\s*\n/, "").trimEnd() + (found.examples.trim() ? "\n" : "") : "",
  };
}
