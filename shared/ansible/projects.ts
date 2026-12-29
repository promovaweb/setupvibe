/**
 * Ansible projects (spec 0109, FR-001).
 *
 * A row of `ansible_projects` (service.db, migration 0008) is only the name
 * and the real path of a folder. What the folder holds is read from it each
 * time: environments, playbooks, roles and requested collections. Registering
 * and removing never change a file of the project; `init` creates one and
 * never overwrites. Reads do not create the database.
 */
import type { Database } from "bun:sqlite";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { parseDocument } from "yaml";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { homedir } from "../system/home.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { isInside } from "./files.ts";
import { deleteProjectRuns, listRuns } from "./history.ts";
import { environmentKey, looksSecret, MASK, type AnsibleDeps, type Masker } from "./run.ts";

export const PROJECT_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;

/** A registered folder. */
export interface AnsibleProject {
  name: string;
  /** Real path of the folder. */
  path: string;
  createdAt: string;
  readAt: string | null;
  /** Date of the last export of the key of each environment. */
  keyExports: Record<string, string>;
}

/** One inventory of a project. The sources are paths relative to the project, in the order Ansible reads them. */
export interface AnsibleEnvironment {
  name: string;
  sources: string[];
}

export interface AnsibleCollection {
  name: string;
  version: string | null;
}

/** What the folder holds. */
export interface ProjectContent {
  config: string | null;
  environments: AnsibleEnvironment[];
  playbooks: string[];
  roles: string[];
  collections: AnsibleCollection[];
  warnings: string[];
}

export type ProjectDetail = AnsibleProject & ProjectContent & { exists: boolean };

/* ------------------------------------------------------------- Repository */

interface ProjectRow {
  name: string;
  path: string;
  created_at: string;
  read_at: string | null;
  key_exports: string;
}

const fromRow = (row: ProjectRow): AnsibleProject => ({ name: row.name, path: row.path, createdAt: row.created_at, readAt: row.read_at, keyExports: JSON.parse(row.key_exports) as Record<string, string> });

const hasTable = (db: Database) => Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'ansible_projects'").get());

function reading<T>(deps: AnsibleDeps, empty: T, read: (db: Database) => T): T {
  if (deps.db) return read(deps.db);
  if (!existsSync(serviceDbPath())) return empty;
  const db = openServiceDb({ readonly: true });
  try {
    // A database from before migration 0008 has no projects yet.
    return hasTable(db) ? read(db) : empty;
  } finally {
    db.close();
  }
}

function writing<T>(deps: AnsibleDeps, write: (db: Database) => T): T {
  if (deps.db) return write(deps.db);
  const db = openServiceDb();
  try {
    return write(db);
  } finally {
    db.close();
  }
}

const nowText = (deps: AnsibleDeps) => (deps.now?.() ?? new Date()).toISOString();

/** Every project, by name. */
export function listProjects(deps: AnsibleDeps = {}): AnsibleProject[] {
  return reading(deps, [], (db) => (db.query("SELECT * FROM ansible_projects ORDER BY name").all() as ProjectRow[]).map(fromRow));
}

export function getProject(name: string, deps: AnsibleDeps = {}): AnsibleProject | undefined {
  return listProjects(deps).find((p) => p.name === name);
}

/** `<bin> <edition> ansible project add`, for the messages that point to it. */
export function addHint(): string {
  return `${manifest.bin} ${manifest.edition} ansible project add <folder>`;
}

/** The project, or NOT_FOUND with the ones that exist. */
export function requireProject(name: string, deps: AnsibleDeps = {}): AnsibleProject {
  const all = listProjects(deps);
  const project = all.find((p) => p.name === name);
  if (project) return project;
  const names = all.map((p) => p.name);
  throw error.notFound(names.length ? `No Ansible project "${name}". Registered: ${names.join(", ")}.` : `No Ansible project "${name}". Add one with: ${addHint()}`, { project: name, projects: names });
}

/** The named project, or the only one registered. */
export function resolveProject(name: string | undefined, deps: AnsibleDeps = {}): AnsibleProject {
  if (name !== undefined) return requireProject(name, deps);
  const all = listProjects(deps);
  if (!all.length) throw error.notFound(`No Ansible project yet. Add one with: ${addHint()}`);
  if (all.length > 1) throw error.usage(`Choose the project with --project <name>: ${all.map((p) => p.name).join(", ")}.`, { projects: all.map((p) => p.name) });
  return all[0]!;
}

/** The project whose folder holds `folder`, for the client of the key. */
export function projectAt(folder: string, deps: AnsibleDeps = {}): AnsibleProject | undefined {
  let real: string;
  try {
    real = realpathSync(folder);
  } catch {
    return undefined;
  }
  return listProjects(deps).filter((p) => isInside(p.path, real)).sort((a, b) => b.path.length - a.path.length)[0];
}

const isFolder = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};

/** True while the folder of the project is where it was registered. */
export function projectExists(project: AnsibleProject): boolean {
  return isFolder(project.path);
}

/** Refuses a project whose folder is gone, with the way to point it to the new place. */
export function requireFolder(project: AnsibleProject): void {
  if (!projectExists(project)) {
    throw error.notFound(`The folder of ${project.name} is gone: ${project.path}. If it moved, point to it with: ${manifest.bin} ${manifest.edition} ansible project add <folder> --name ${project.name}`, { project: project.name, path: project.path, reason: "folder-gone" });
  }
}

/** Records that the project was read. A failure to write the date never stops a read. */
export function touchProject(name: string, deps: AnsibleDeps = {}): void {
  try {
    writing(deps, (db) => db.query("UPDATE ansible_projects SET read_at = ? WHERE name = ?").run(nowText(deps), name));
  } catch {
    // The date is only information.
  }
}

/** Records the export of the key of an environment; `null` forgets it, as a new key has no copy. */
export function recordKeyExport(name: string, environment: string, at: string | null, deps: AnsibleDeps = {}): void {
  const { [environment]: _previous, ...others } = requireProject(name, deps).keyExports;
  writing(deps, (db) => db.query("UPDATE ansible_projects SET key_exports = ? WHERE name = ?").run(JSON.stringify(at === null ? others : { ...others, [environment]: at }), name));
}

/* ------------------------------------------------------------- Recognition */

/** Folders that never hold files of the project itself. */
export const SKIPPED_FOLDERS = new Set([".git", ".ansible", ".cache", ".venv", "venv", "node_modules", "__pycache__"]);

/** Files that Ansible ignores in an inventory folder. */
const IGNORED_SOURCE = /(^\.|^(group_vars|host_vars|vars_plugins)$|~$|\.(pyc|pyo|swp|bak|rpm|md|txt|rst|orig|cfg|retry)$)/;

/** Entries of an inventory folder that Ansible reads as sources, in its order. */
export function inventoryEntries(folder: string): string[] {
  return readdirSync(folder).filter((name) => !IGNORED_SOURCE.test(name)).sort();
}

/** `inventory` of the `[defaults]` of ansible.cfg, as written, one per path. */
export function configValue(text: string, option: string, section = "defaults"): string | undefined {
  let current = "";
  let found: string | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const header = /^\[([^\]]+)\]/.exec(line);
    if (header) current = header[1]!.trim();
    else if (current === section && !/^[#;]/.test(line)) {
      const entry = /^([\w-]+)\s*[=:]\s*(.*)$/.exec(line);
      if (entry?.[1] === option) found = entry[2]!.replace(/\s+;.*$/, "").trim();
    }
  }
  return found;
}

function readText(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

/** Real path of something of the project, or undefined when it does not exist or is outside of it. */
function insidePath(root: string, path: string): string | undefined {
  try {
    const real = realpathSync(path);
    return isInside(root, real) ? real : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The environments of a folder: each folder or file under `inventory/` (or
 * `inventories/`), or the `inventory` of ansible.cfg, or an inventory at the
 * root. A folder that is itself one inventory is the environment `default`.
 */
export function readEnvironments(root: string): { environments: AnsibleEnvironment[]; warnings: string[] } {
  const warnings: string[] = [];
  for (const name of ["inventory", "inventories"]) {
    const folder = insidePath(root, join(root, name));
    if (!folder || !isFolder(folder)) continue;
    const entries = inventoryEntries(folder).filter((entry) => {
      if (insidePath(root, join(folder, entry))) return true;
      warnings.push(`${name}/${entry} points outside the project and was left out.`);
      return false;
    });
    if (!entries.length) continue;
    // `inventory/hosts.yml` beside `group_vars/` is one inventory, not an environment called hosts.
    if (entries.length === 1 && /^hosts(\.\w+)?$/.test(entries[0]!) && !isFolder(join(folder, entries[0]!))) return { environments: [{ name: "default", sources: [name] }], warnings };
    const short = (entry: string) => (isFolder(join(folder, entry)) ? entry : basename(entry, extname(entry)));
    const count = (label: string) => entries.filter((e) => short(e) === label).length;
    return { environments: entries.map((entry) => ({ name: count(short(entry)) > 1 ? entry : short(entry), sources: [`${name}/${entry}`] })).sort((a, b) => a.name.localeCompare(b.name)), warnings };
  }
  const configured = configValue(readText(join(root, "ansible.cfg")) ?? "", "inventory");
  if (configured) {
    const sources: string[] = [];
    for (const raw of configured.split(",").map((s) => s.trim()).filter(Boolean)) {
      const path = raw.startsWith("~/") ? join(homedir(), raw.slice(2)) : isAbsolute(raw) ? raw : join(root, raw);
      const real = insidePath(root, path);
      if (real) sources.push(relative(root, real) || ".");
      else warnings.push(`The inventory of ansible.cfg, ${raw}, does not exist or is outside the project.`);
    }
    if (sources.length) return { environments: [{ name: "default", sources }], warnings };
  }
  for (const name of ["hosts", "hosts.yml", "hosts.yaml", "hosts.ini", "inventory", "inventory.yml", "inventory.yaml", "inventory.ini"]) {
    const real = insidePath(root, join(root, name));
    if (real && !isFolder(real)) return { environments: [{ name: "default", sources: [name] }], warnings };
  }
  return { environments: [], warnings };
}

/** The named environment, or the only one of the project. */
export function resolveEnvironment(project: AnsibleProject, name: string | undefined): AnsibleEnvironment {
  requireFolder(project);
  const { environments } = readEnvironments(project.path);
  const names = environments.map((e) => e.name);
  if (name !== undefined) {
    const found = environments.find((e) => e.name === name);
    if (!found) throw error.notFound(`No environment "${name}" in ${project.name}. ${names.length ? `It has: ${names.join(", ")}.` : "It has no inventory."}`, { environment: name, environments: names });
    return found;
  }
  if (!environments.length) throw error.notFound(`The project ${project.name} has no inventory: create inventory/<environment>/hosts.yml.`, { project: project.name });
  if (environments.length > 1) throw error.usage(`Choose the environment with --env <name>: ${names.join(", ")}.`, { project: project.name, environments: names });
  return environments[0]!;
}

const YAML_FILE = /\.ya?ml$/;

/** Data of a YAML file, or undefined when it does not parse. Tags of Ansible, such as `!vault`, stay as text. */
function yamlData(path: string): unknown {
  const text = readText(path);
  if (text === undefined) return undefined;
  const doc = parseDocument(text, { prettyErrors: false, logLevel: "silent" });
  if (doc.errors.length) return undefined;
  try {
    return doc.toJS();
  } catch {
    return undefined;
  }
}

function isPlaybook(path: string): boolean {
  const data = yamlData(path);
  return Array.isArray(data) && data.some((play) => play !== null && typeof play === "object" && ("hosts" in play || "import_playbook" in play || "ansible.builtin.import_playbook" in play));
}

function readPlaybooks(root: string): string[] {
  const found: string[] = [];
  const visit = (folder: string, depth: number) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (folder && depth > 0 && !SKIPPED_FOLDERS.has(entry.name) && !/^(group_vars|host_vars|vars|roles|tasks|templates|files)$/.test(entry.name)) visit(path, depth - 1);
      } else if (YAML_FILE.test(entry.name) && insidePath(root, join(root, path)) && isPlaybook(join(root, path))) found.push(path);
    }
  };
  visit("", 0);
  if (insidePath(root, join(root, "playbooks")) && isFolder(join(root, "playbooks"))) visit("playbooks", 3);
  return found;
}

const COLLECTION_FILES = ["requirements.yml", "requirements.yaml", "collections/requirements.yml", "collections/requirements.yaml"];
const ROLE_FILES = ["requirements.yml", "requirements.yaml", "roles/requirements.yml", "roles/requirements.yaml"];

function readCollections(root: string): AnsibleCollection[] {
  const found = new Map<string, AnsibleCollection>();
  for (const file of COLLECTION_FILES) {
    const path = insidePath(root, join(root, file));
    const data = path ? (yamlData(path) as { collections?: unknown } | undefined) : undefined;
    if (!data || !Array.isArray(data.collections)) continue;
    for (const item of data.collections as unknown[]) {
      const entry = typeof item === "string" ? { name: item } : (item as { name?: unknown; version?: unknown } | null);
      // The name may be the address of a repository, with a token in it.
      if (typeof entry?.name === "string") found.set(entry.name, { name: hideCredentials(entry.name), version: "version" in entry && entry.version !== undefined ? String(entry.version) : null });
    }
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------ Requirements */

const ADDRESS_USER = /([a-z][a-z0-9+.-]*:\/\/)([^\s/?#'"`]*)@/gi;
/** The short form of SSH, `user@server:path`. */
const SHORT_USER = /(^|[\s'"`(=,+])([\w.%+-]+)@(?=[\w.-]+:)/g;
const ADDRESS_OPTION = /([?&]([\w.-]+)=)([^&\s#'"`]+)/g;
const isSecretOption = (name: string) => looksSecret(name) || /(^|[-_])(key|sig|signature|auth|sas)$/i.test(name);

/**
 * A text with the user, the password and the token of every address replaced.
 * Only `git` alone stays over SSH: it is the user of every repository server.
 */
export function hideCredentials(text: string): string {
  return text
    .replace(ADDRESS_USER, (all, scheme: string, user: string) => (user === "git" && /ssh/i.test(scheme) ? all : `${scheme}${MASK}@`))
    .replace(SHORT_USER, (all, before: string, user: string) => (user === "git" ? all : `${before}${MASK}@`))
    .replace(ADDRESS_OPTION, (all, before: string, name: string) => (isSecretOption(name) ? before + MASK : all));
}

/** The secret parts of an address, to teach the mask. A user beside a password is no secret by itself, and could be any word of a text. */
function addressSecrets(address: string): string[] {
  const found: string[] = [];
  for (const [, , user] of address.matchAll(ADDRESS_USER)) {
    const colon = user!.indexOf(":");
    if (colon >= 0) found.push(user!.slice(colon + 1));
    // Without a password, a long user is a token, such as `https://ghp_...@github.com`; `token:x-oauth-basic` is the other way round.
    const name = colon >= 0 ? user!.slice(0, colon) : user!;
    if (name.length >= 16) found.push(name);
  }
  for (const [, , name, value] of address.matchAll(ADDRESS_OPTION)) if (isSecretOption(name!)) found.push(value!);
  return found.filter(Boolean).flatMap((part) => {
    try {
      return [part, decodeURIComponent(part)];
    } catch {
      return [part];
    }
  });
}

export type RequirementKind = "role" | "collection";
export type RequirementSource = "galaxy" | "git" | "url" | "file";

/** A role or a collection asked in a requirements file. */
export interface Requirement {
  kind: RequirementKind;
  /** Name it gets when installed, null for a collection asked only by an address. */
  name: string | null;
  version: string | null;
  source: RequirementSource;
  /** Where it comes from, with no credential. Null for the server Ansible is configured with. */
  address: string | null;
  /** The requirements file, relative to the project. */
  file: string;
}

export interface RequirementsReading {
  items: Requirement[];
  /** Every requirements file that exists, relative to the project. */
  files: string[];
  /** What could not be understood. Installing with one of these could bring something no plan shows. */
  problems: Array<{ file: string; message: string }>;
  /** Teaches a mask the credentials written in the addresses, which the reading itself never carries. */
  teach: (masker: Masker) => void;
}

const isMap = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const asText = (value: unknown) => (value === undefined || value === null || value === "" ? null : String(value));
/** Full name of a collection, such as `community.general`. */
export const COLLECTION_NAME = /^[A-Za-z_]\w*\.[A-Za-z_]\w*$/;

function sourceOf(address: string, type: string | null): RequirementSource {
  if (type === "git" || /^git[+@]|^(ssh|git):\/\/|\.git$/i.test(address)) return "git";
  if (/^https?:\/\//i.test(address)) return "url";
  return "file";
}

/** Name of a role taken from its address, as Ansible does. */
function roleNameOf(src: string): string {
  if (!src.includes("://") && !src.includes("@")) return src;
  return src.split("/").at(-1)!.replace(/\.git$/, "").replace(/\.tar\.gz$/, "").split(",")[0]!;
}

/** A role as Ansible reads it: `name`, `src,version,name` or a map. */
function roleOf(entry: unknown): { name: string; src: string; version: string | null; scm: string | null } | string {
  if (typeof entry === "string") {
    const [src = "", version, name, ...rest] = entry.trim().split(",");
    if (rest.length || !src) return "a role is not in the form name, version, new name";
    return { name: name ?? roleNameOf(src), src, version: asText(version), scm: null };
  }
  if (!isMap(entry)) return "a role is neither a name nor a map";
  const src = asText(entry.src) ?? asText(entry.role) ?? asText(entry.name);
  if (src === null) return "a role has no name and no src";
  return { name: asText(entry.name) ?? asText(entry.role) ?? roleNameOf(src), src, version: asText(entry.version), scm: asText(entry.scm) };
}

/**
 * The roles and collections asked in the requirements files. A role comes from
 * the `roles` of a file, from a file that is only a list (the old form) or
 * from another file it includes.
 */
export function readRequirements(root: string): RequirementsReading {
  const items = new Map<string, Requirement>();
  const problems: RequirementsReading["problems"] = [];
  const secrets: string[] = [];
  const files: string[] = [];
  const add = (item: Requirement) => {
    const key = `${item.kind}:${item.name ?? item.address}`;
    const first = items.get(key);
    if (!first) items.set(key, item);
    // The same request in two files is common; two different ones would overwrite each other.
    else if (first.version !== item.version || first.address !== item.address) problems.push({ file: item.file, message: `${item.name ?? item.address} is asked twice, with another version or origin in ${first.file}` });
  };
  const address = (text: string) => {
    secrets.push(...addressSecrets(text));
    return hideCredentials(text);
  };

  const readRoles = (entries: unknown[], file: string, nested: boolean) => {
    for (const entry of entries) {
      if (isMap(entry) && "include" in entry) {
        const path = insidePath(root, join(root, String(entry.include)));
        const included = path && !nested ? yamlData(path) : undefined;
        if (Array.isArray(included)) readRoles(included, file, true);
        else problems.push({ file, message: "it includes a file that is outside the project, is not a list or includes another one" });
        continue;
      }
      const role = roleOf(entry);
      if (typeof role === "string") {
        problems.push({ file, message: role });
        continue;
      }
      const plain = role.src.replace(/^(git|hg)\+/, "");
      const galaxy = role.scm === null && plain === role.src && /^[\w.-]+$/.test(role.src);
      // The name becomes a folder and an argument of Ansible.
      if (!/^\w[\w.+-]*$/.test(role.name) || role.name.includes("..")) {
        problems.push({ file, message: `the role ${address(role.src)} needs a plain name: letters, digits, dots, hyphens and underscores` });
        continue;
      }
      const shown = address(plain);
      const git = role.scm === "git" || role.src.startsWith("git+") || (/^https?:\/\/([^/]*@)?github\.com\//.test(plain) && !plain.endsWith(".tar.gz"));
      add({ kind: "role", name: role.name, version: role.version, source: galaxy ? "galaxy" : sourceOf(plain, git ? "git" : null), address: galaxy ? (role.src === role.name ? null : role.src) : shown, file });
    }
  };

  const readCollection = (entry: unknown, file: string) => {
    const map = typeof entry === "string" ? { name: entry } : entry;
    if (!isMap(map)) return void problems.push({ file, message: "a collection is neither a name nor a map" });
    const name = asText(map.name);
    const source = asText(map.source);
    const type = asText(map.type);
    if (name === null && source === null) return void problems.push({ file, message: "a collection has no name and no source" });
    const version = asText(map.version) === "*" ? null : asText(map.version);
    if (name !== null && COLLECTION_NAME.test(name)) {
      const galaxy = type === null || type === "galaxy";
      return add({ kind: "collection", name, version, source: galaxy ? "galaxy" : sourceOf(source ?? "", type), address: source === null ? null : address(source), file });
    }
    const from = source ?? name!;
    // `community.general.git` is how the repository of a collection is usually called.
    const guess = from.replace(/[#,].*$/, "").split("/").at(-1)!.replace(/\.git$/, "");
    add({ kind: "collection", name: COLLECTION_NAME.test(guess) ? guess : null, version, source: sourceOf(from, type), address: address(from), file });
  };

  for (const file of new Set([...COLLECTION_FILES, ...ROLE_FILES])) {
    if (!existsSync(join(root, file))) continue;
    files.push(file);
    const path = insidePath(root, join(root, file));
    if (!path) {
      problems.push({ file, message: "it points outside the project" });
      continue;
    }
    const data = yamlData(path);
    if (data === undefined) problems.push({ file, message: "it is not valid YAML" });
    else if (Array.isArray(data)) {
      if (ROLE_FILES.includes(file)) readRoles(data, file, false);
    } else if (isMap(data)) {
      for (const kind of ["roles", "collections"] as const) {
        const entries = data[kind] ?? [];
        if (!(kind === "roles" ? ROLE_FILES : COLLECTION_FILES).includes(file)) continue;
        if (!Array.isArray(entries)) problems.push({ file, message: `${kind} is not a list` });
        else if (kind === "roles") readRoles(entries, file, false);
        else for (const entry of entries) readCollection(entry, file);
      }
    }
  }
  return { items: [...items.values()], files, problems, teach: (masker) => masker.addValue(secrets) };
}

/** Reads what a folder holds, without changing it. */
export function readContent(root: string): ProjectContent {
  const { environments, warnings } = readEnvironments(root);
  const roles = insidePath(root, join(root, "roles"));
  return {
    config: existsSync(join(root, "ansible.cfg")) ? "ansible.cfg" : null,
    environments,
    playbooks: readPlaybooks(root),
    roles: roles && isFolder(roles) ? readdirSync(roles).filter((name) => !name.startsWith(".") && isFolder(join(roles, name))).sort() : [],
    collections: readCollections(root),
    warnings,
  };
}

const EMPTY_CONTENT: ProjectContent = { config: null, environments: [], playbooks: [], roles: [], collections: [], warnings: [] };

/** A project with what its folder holds; nothing when the folder is gone. */
export function projectDetail(project: AnsibleProject): ProjectDetail {
  const exists = projectExists(project);
  return { ...project, exists, ...(exists ? readContent(project.path) : EMPTY_CONTENT) };
}

/* ----------------------------------------------------- Register and remove */

export function validateProjectName(name: string): string {
  if (!PROJECT_NAME_PATTERN.test(name)) throw error.usage(`Invalid project name "${name}". Use up to 32 lower-case letters, digits and hyphens, starting with a letter or digit.`, { field: "name" });
  return name;
}

/** Name of a project taken from its folder. */
function nameFromFolder(path: string): string {
  const name = basename(path).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
  if (!PROJECT_NAME_PATTERN.test(name)) throw error.usage("Give the project a name with --name.", { field: "name" });
  return name;
}

/** Absolute path of a folder given by a person. */
export function folderPath(raw: string): string {
  return raw === "~" ? homedir() : raw.startsWith("~/") ? join(homedir(), raw.slice(2)) : resolve(raw);
}

export interface AddProjectInput {
  path: string;
  name?: string;
}

/** What an addition would record. `moved` is the old path of a project whose folder is gone and that now points here. */
export interface ProjectAddition {
  project: { name: string; path: string };
  moved: string | null;
}

/** Refuses a name or a folder already taken. A project whose folder is gone may take the new one. */
function checkFree(name: string, path: string, deps: AnsibleDeps): string | null {
  const all = listProjects(deps);
  const samePath = all.find((p) => p.path === path);
  if (samePath) throw error.usage(`This folder is already registered as ${samePath.name}.`, { field: "path", reason: "exists", project: samePath.name });
  const sameName = all.find((p) => p.name === name);
  if (sameName && projectExists(sameName)) throw error.usage(`The name "${name}" is already in use by ${sameName.path}. Choose another one with --name.`, { field: "name", reason: "exists" });
  return sameName?.path ?? null;
}

export function planProject(input: AddProjectInput, deps: AnsibleDeps = {}): ProjectAddition {
  if (input.name !== undefined) validateProjectName(input.name);
  const folder = folderPath(input.path);
  if (!isFolder(folder)) throw error.notFound(`The folder ${folder} does not exist.`, { field: "path", path: folder });
  const path = realpathSync(folder);
  const content = readContent(path);
  if (!content.config && !content.environments.length && !content.playbooks.length && !content.roles.length && !content.collections.length) {
    throw error.usage(`${path} does not look like an Ansible project: it has no ansible.cfg, inventory, playbook or role. Create one with: ${manifest.bin} ${manifest.edition} ansible project init <folder>`, { field: "path", path, reason: "not-a-project" });
  }
  const name = input.name ?? nameFromFolder(path);
  return { project: { name, path }, moved: checkFree(name, path, deps) };
}

function saveProject(name: string, path: string, moved: boolean, deps: AnsibleDeps): AnsibleProject {
  writing(deps, (db) => {
    if (moved) db.query("UPDATE ansible_projects SET path = ? WHERE name = ?").run(path, name);
    else db.query("INSERT INTO ansible_projects (name, path, created_at) VALUES (?, ?, ?)").run(name, path, nowText(deps));
  });
  return requireProject(name, deps);
}

/** Registers a folder. No file of it changes. */
export function addProject(input: AddProjectInput, deps: AnsibleDeps = {}): AnsibleProject {
  const { project, moved } = planProject(input, deps);
  return saveProject(project.name, project.path, moved !== null, deps);
}

/** Environments whose key stays in the vault when the project leaves the list. */
export function keptKeys(project: AnsibleProject): string[] {
  if (!projectExists(project)) return [];
  return readEnvironments(project.path).environments.map((e) => e.name).filter((name) => environmentKey(project.name, name) !== undefined);
}

/** Takes a project out of the list and deletes its run history. The folder and the keys stay. */
export function removeProject(name: string, deps: AnsibleDeps = {}): AnsibleProject {
  const project = requireProject(name, deps);
  if (listRuns({ project: name, status: "running" }, deps).length) {
    throw error.usage(`${name} has an execution in progress. Wait for it or cancel it with ansible playbook cancel first.`, { project: name, reason: "execution-running" });
  }
  deleteProjectRuns(name, deps);
  writing(deps, (db) => db.query("DELETE FROM ansible_projects WHERE name = ?").run(name));
  return project;
}

/* ------------------------------------------------------------- New project */

export interface NewFile {
  path: string;
  content: string;
}

export interface ProjectCreation {
  name: string;
  path: string;
  environments: string[];
  files: NewFile[];
}

export interface InitProjectInput {
  path: string;
  name?: string;
  environments?: string[];
}

export const DEFAULT_ENVIRONMENT = "production";

function newFiles(environments: string[]): NewFile[] {
  return [
    { path: "ansible.cfg", content: `[defaults]\n# Inventory used when no -i is given; the other environments need -i inventory/<name>.\ninventory = inventory/${environments[0]}\nroles_path = roles\nhost_key_checking = True\n` },
    { path: ".gitignore", content: "*.retry\n.ansible/\n# Keys never go to the repository.\n.vault_pass*\n*.svkey\n" },
    ...environments.flatMap((env) => [
      { path: `inventory/${env}/hosts.yml`, content: `# Machines of ${env}.\nall:\n  hosts:\n  children:\n` },
      { path: `inventory/${env}/group_vars/all/vars.yml`, content: `# Variables of every machine of ${env}. Secrets go in vault.yml, beside this file.\n` },
    ]),
    { path: "playbooks/.gitkeep", content: "" },
  ];
}

/** Checks a creation without writing: the files, in order. Refuses naming whatever already exists. */
export function planNewProject(input: InitProjectInput, deps: AnsibleDeps = {}): ProjectCreation {
  if (input.name !== undefined) validateProjectName(input.name);
  const environments = input.environments ?? [DEFAULT_ENVIRONMENT];
  for (const env of environments) {
    if (!/^[A-Za-z0-9][\w-]{0,39}$/.test(env)) throw error.usage(`Invalid environment name "${env}". Use letters, digits, hyphens and underscores, up to 40.`, { field: "env" });
  }
  if (!environments.length || new Set(environments).size !== environments.length) throw error.usage("Give each environment once with --env.", { field: "env" });
  let path = folderPath(input.path);
  if (existsSync(path)) {
    if (!isFolder(path)) throw error.usage(`${path} is a file, not a folder.`, { field: "path" });
    path = realpathSync(path);
  }
  const files = newFiles(environments);
  const present = files.filter((f) => existsSync(join(path, f.path))).map((f) => f.path);
  if (present.length) throw error.usage(`${path} already has ${present.join(", ")}, and SetupVibe does not overwrite files. Register it with ansible project add, or choose another folder.`, { field: "path", existing: present });
  for (const file of files) {
    // A link among the folders would take the new files somewhere else.
    for (let folder = dirname(join(path, file.path)); folder.length > path.length; folder = dirname(folder)) {
      if (existsSync(folder) && !isInside(path, realpathSync(folder))) throw error.usage(`${relative(path, folder)} is a link to outside the project.`, { field: "path" });
    }
  }
  const name = input.name ?? nameFromFolder(path);
  if (checkFree(name, path, deps) !== null) throw error.usage(`The name "${name}" is already in use by a project whose folder is gone. Choose another one with --name.`, { field: "name", reason: "exists" });
  return { name, path, environments, files };
}

/** Creates the files of a new project and registers it, or leaves everything as it was. */
export function createProject(input: InitProjectInput, deps: AnsibleDeps = {}): AnsibleProject {
  const plan = planNewProject(input, deps);
  const written: string[] = [];
  const folders: string[] = [];
  const makeFolder = (folder: string) => {
    if (existsSync(folder)) return;
    makeFolder(dirname(folder));
    mkdirSync(folder);
    folders.push(folder);
  };
  try {
    for (const file of plan.files) {
      const path = join(plan.path, file.path);
      makeFolder(dirname(path));
      // `wx` fails instead of overwriting a file created since the plan.
      writeFileSync(path, file.content, { flag: "wx" });
      written.push(path);
    }
    return saveProject(plan.name, realpathSync(plan.path), false, deps);
  } catch (e) {
    for (const path of written.reverse()) unlinkSync(path);
    for (const folder of folders.reverse()) {
      try {
        rmdirSync(folder);
      } catch {
        // Someone put a file there meanwhile: the folder stays.
      }
    }
    throw error.config(`Could not create the project: ${e instanceof Error ? e.message : String(e)}. Nothing was left behind.`, { path: plan.path });
  }
}
