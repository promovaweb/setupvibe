/**
 * Roles and collections of a project, by Ansible Galaxy (spec 0113, FR-001).
 *
 * Installing and upgrading take only what the requirements file asks, and
 * nothing here receives a name or an address to download. The plan is read
 * from the disk, without the network or any program. After a change the list
 * is read again, also when it failed, so the result says what is really there.
 *
 * Removing deletes a folder, so it is refused outside the folders of the
 * person and of the project, through a link, and for a role or a collection
 * that Galaxy did not install: that is code of the person. `ansible-galaxy
 * role delete`, which deletes from the site, is never called.
 *
 * No credential is received: Ansible reads the ones the person configured, and
 * the ones written in an address are replaced before anything leaves here.
 */
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { parse } from "yaml";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { homedir } from "../system/home.ts";
import { isInside } from "./files.ts";
import { EnvironmentFiles } from "./inventory.ts";
import { COLLECTION_NAME, configValue, hideCredentials, readEnvironments, readRequirements, requireFolder, type AnsibleEnvironment, type AnsibleProject, type Requirement, type RequirementKind, type RequirementSource, type RequirementsReading } from "./projects.ts";
import { ANSIBLE_TIMEOUT_MS, ansibleFailure, failureText, Masker, quietGitEnv, runAnsible, type AnsibleDeps, type AnsibleResult } from "./run.ts";

export type GalaxyKind = RequirementKind;

/** `own` is code that Galaxy did not install, `system` came with Ansible or with a package, and `unknown` has no record of where it came from. */
export interface GalaxyOrigin {
  kind: RequirementSource | "own" | "system" | "unknown";
  /** Address with no credential, null when there is none to show. */
  address: string | null;
}

/** Why something cannot be removed. */
export type GalaxyLock = "system" | "link" | "own-code";

export interface GalaxyItem {
  kind: GalaxyKind;
  /** Name, or the address of a collection asked only by it. */
  name: string;
  version: string | null;
  /** Folder of roles, or the `ansible_collections` that holds it. For what is missing, where it would go. */
  folder: string;
  path: string | null;
  origin: GalaxyOrigin;
  /** True when the requirements file asks for it. */
  requested: boolean;
  requestedVersion: string | null;
  /** Null when it was asked only by an address, whose name is not known before the download. */
  missing: boolean | null;
  /** The one Ansible uses, when the same name is in more than one folder. */
  used: boolean;
  locked: GalaxyLock | null;
}

export interface GalaxyList {
  project: string;
  roles: GalaxyItem[];
  collections: GalaxyItem[];
  warnings: string[];
}

/* ------------------------------------------------------------------- Mask */

/** Knows the secrets of every environment, for what is read of the whole project. */
export function projectMasker(project: AnsibleProject): Masker {
  const masker = new Masker();
  const { environments } = readEnvironments(project.path);
  for (const environment of environments.length ? environments : [{ name: "default", sources: [] }]) {
    // A broken inventory does not stop the reading, but what is encrypted is still learned.
    const attempts: AnsibleEnvironment[] = [environment, { name: environment.name, sources: [] }];
    for (const attempt of attempts) {
      try {
        masker.include(new EnvironmentFiles(project, attempt).masker);
        break;
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
      }
    }
  }
  return masker;
}

/* ---------------------------------------------------------------- Folders */

export interface GalaxyFolders {
  /** In the order Ansible searches. */
  search: string[];
  /** Where an installation goes: the first one of the configuration. */
  destination: string;
}

const realPath = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};
const isFolder = (path: string) => {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
};
const homeOf = (deps: AnsibleDeps) => (deps.env ?? process.env).HOME || homedir();

/** The configuration file Ansible would use: only the first one that exists counts, and one in a folder anybody can write is ignored. */
function configFile(project: AnsibleProject, home: string): { text: string; folder: string } | undefined {
  const open = isFolder(project.path) && (statSync(project.path).mode & 0o002) !== 0;
  for (const path of [...(open ? [] : [join(project.path, "ansible.cfg")]), join(home, ".ansible.cfg"), "/etc/ansible/ansible.cfg"]) {
    try {
      return { text: readFileSync(path, "utf8"), folder: dirname(path) };
    } catch {
      // The next one.
    }
  }
  return undefined;
}

/** The folders of roles and of collections, from the environment, the configuration or the defaults of Ansible, without running it. */
export function galaxyFolders(project: AnsibleProject, deps: AnsibleDeps = {}): { roles: GalaxyFolders; collections: GalaxyFolders; ansibleHome: string } {
  const env = deps.env ?? process.env;
  const home = homeOf(deps);
  const config = configFile(project, home);
  const expand = (raw: string, base: string) => {
    const path = raw.trim().replace(/^(["'])(.*)\1$/, "$2").replace(/^~(?=\/|$)/, home).replace(/\$(\w+)|\$\{(\w+)\}/g, (all, a?: string, b?: string) => env[(a ?? b)!] ?? all);
    return isAbsolute(path) ? resolve(path) : resolve(base, path);
  };
  const written = (option: string) => (config ? configValue(config.text, option) : undefined);
  const ansibleHome = env.ANSIBLE_HOME ? expand(env.ANSIBLE_HOME, project.path) : written("home") ? expand(written("home")!, config!.folder) : join(home, ".ansible");
  const paths = (variable: string, option: string, defaults: string[]) => {
    const [raw, base] = env[variable] ? [env[variable], project.path] : [written(option), config?.folder ?? project.path];
    const list = raw ? raw.split(":").filter((p) => p.trim()).map((p) => expand(p.replace(/\{\{\s*ANSIBLE_HOME\s*\}\}/g, ansibleHome).replace(/\{\{\s*CWD\s*\}\}/g, project.path), base)) : [];
    return [...new Set(list.length ? list : defaults)];
  };
  const roles = paths("ANSIBLE_ROLES_PATH", "roles_path", [join(ansibleHome, "roles"), "/usr/share/ansible/roles", "/etc/ansible/roles"]);
  const collections = paths("ANSIBLE_COLLECTIONS_PATH", "collections_path", [join(ansibleHome, "collections"), "/usr/share/ansible/collections"]).map((p) => (basename(p) === "ansible_collections" ? p : join(p, "ansible_collections")));
  // A playbook at the root also finds the roles beside it, whatever the configuration says.
  const beside = join(project.path, "roles");
  return {
    roles: { search: roles.includes(beside) || !isFolder(beside) ? roles : [beside, ...roles], destination: roles[0]! },
    collections: { search: collections, destination: collections[0]! },
    ansibleHome,
  };
}

/* ---------------------------------------------------------------- On disk */

const ROLE_MARK = join("meta", ".galaxy_install_info");
const relativeOf = (kind: GalaxyKind, name: string) => (kind === "role" ? name : name.replace(".", sep));
/** File that only an installation writes. */
const markOf = (kind: GalaxyKind) => (kind === "role" ? ROLE_MARK : "MANIFEST.json");

function yamlMap(path: string): Record<string, unknown> | undefined {
  try {
    const data: unknown = parse(readFileSync(path, "utf8"), { logLevel: "silent" });
    return data !== null && typeof data === "object" ? (data as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const versionText = (value: unknown) => (value === undefined || value === null || value === "" || value === "*" || value === "(unknown version)" ? null : String(value));

/** Version written by the installation, null for own code. JSON is YAML too. */
function versionOnDisk(kind: GalaxyKind, path: string): string | null {
  const data = yamlMap(join(path, markOf(kind)));
  return versionText(kind === "role" ? data?.version : (data?.collection_info as { version?: unknown } | undefined)?.version);
}

/** What is at the destination: `own` when Galaxy did not put it there. */
function atDestination(kind: GalaxyKind, name: string, folder: string): { version: string | null; own: boolean } | null {
  const path = join(folder, relativeOf(kind, name));
  try {
    const own = lstatSync(path).isSymbolicLink() || !existsSync(join(path, markOf(kind)));
    return { version: own ? null : versionOnDisk(kind, path), own };
  } catch {
    return null;
  }
}

/** Folders of a person: the only places where something may be deleted. */
function allowedRoots(project: AnsibleProject, deps: AnsibleDeps): string[] {
  return [project.path, homeOf(deps), galaxyFolders(project, deps).ansibleHome].map(realPath).filter((p): p is string => p !== undefined && p !== "/");
}

/** Why the folder of a role or of a collection may not be deleted, or null. Every part is compared by its real path. */
function lockOf(kind: GalaxyKind, name: string, folder: string, project: AnsibleProject, deps: AnsibleDeps): GalaxyLock | null {
  const folders = galaxyFolders(project, deps)[kind === "role" ? "roles" : "collections"].search;
  const roots = allowedRoots(project, deps);
  const written = resolve(folder);
  const inRoots = (path: string) => roots.some((root) => isInside(root, path));
  const base = realPath(written);
  if (base === undefined || !folders.some((f) => resolve(f) === written || realPath(f) === base)) return "system";
  if (!inRoots(base)) return [project.path, homeOf(deps)].some((root) => isInside(root, written)) ? "link" : "system";
  const inside = relativeOf(kind, name);
  const real = realPath(join(written, inside));
  // A link in any part below the folder leads somewhere else than where the path says.
  if (real !== join(base, inside)) return "link";
  if (!isFolder(real) || realPath(join(real, markOf(kind))) !== join(real, markOf(kind))) return "own-code";
  // The project itself may live inside a role.
  return isInside(real, project.path) ? "own-code" : null;
}

/* ------------------------------------------------------------------- List */

/** Listing is a reading: the log that `ansible.cfg` may send to the project is not written. */
const NOTHING_WRITTEN = { ANSIBLE_LOG_PATH: "/dev/null" };

const NO_FOLDER = /None of the provided paths were usable/;

async function readGalaxy(kind: GalaxyKind, project: AnsibleProject, masker: Masker, deps: AnsibleDeps): Promise<AnsibleResult> {
  const args = kind === "collection" ? ["list", "--format", "json"] : ["list"];
  const result = await runAnsible("ansible-galaxy", [kind, ...args], { project: project.name, path: project.path }, { masker, shape: "document", timeoutMs: 120_000 }, { ...deps, own: { ...NOTHING_WRITTEN, ...deps.own } });
  // Without any folder 2.19 ends with 5 and 2.21 with 0: both are an empty list.
  if (result.code !== 0 && !NO_FOLDER.test(result.stderr)) throw ansibleFailure(`Could not list the ${kind}s of ${project.name}`, { ...result, stderr: hideCredentials(result.stderr) });
  return result;
}

interface Found {
  name: string;
  version: string | null;
  folder: string;
}

/** What Ansible listed plus the folders of roles it leaves out, which are the ones with no `meta/main.yml`. */
function foundRoles(stdout: string, folders: string[]): Found[] {
  const found = new Map<string, Found>();
  const listed: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const folder = /^# (\/.*)$/.exec(line)?.[1];
    if (folder) listed.push(folder);
    const [, name, version] = /^- (.+), (.+)$/.exec(line) ?? [];
    if (name && listed.length) found.set(`${listed.at(-1)}\0${name}`, { name, version: versionText(version), folder: listed.at(-1)! });
  }
  for (const folder of new Set([...folders, ...listed])) {
    let names: string[] = [];
    try {
      names = readdirSync(folder).filter((n) => !n.startsWith(".") && isFolder(join(folder, n)));
    } catch {
      // It does not exist.
    }
    for (const name of names) if (!found.has(`${folder}\0${name}`)) found.set(`${folder}\0${name}`, { name, version: versionOnDisk("role", join(folder, name)), folder });
  }
  return [...found.values()];
}

function foundCollections(json: unknown): Found[] {
  const folders = Object.entries((json ?? {}) as Record<string, Record<string, { version?: unknown }>>);
  return folders.flatMap(([folder, items]) => Object.entries(items ?? {}).map(([name, c]) => ({ name, version: versionText(c?.version), folder }))).filter((c) => COLLECTION_NAME.test(c.name) && c.name !== "ansible._protomatter");
}

function originOf(kind: GalaxyKind, item: Found, locked: GalaxyLock | null, asked: Requirement | undefined): GalaxyOrigin {
  if (locked === "system") return { kind: "system", address: null };
  if (!existsSync(join(item.folder, relativeOf(kind, item.name), markOf(kind)))) return { kind: "own", address: null };
  if (kind === "collection" && item.version) {
    const server = yamlMap(join(item.folder, `${item.name}-${item.version}.info`, "GALAXY.yml"))?.server;
    if (typeof server === "string") return { kind: "galaxy", address: hideCredentials(server) };
  }
  // A role keeps only its version and date. The request is the best record of where it came from.
  if (asked) return { kind: asked.source, address: asked.address };
  return { kind: "unknown", address: null };
}

function rows(kind: GalaxyKind, found: Found[], requirements: RequirementsReading, project: AnsibleProject, deps: AnsibleDeps): GalaxyItem[] {
  const folders = galaxyFolders(project, deps)[kind === "role" ? "roles" : "collections"];
  const order = folders.search.map((f) => realPath(f) ?? f);
  const rank = (folder: string) => {
    const at = order.indexOf(realPath(folder) ?? folder);
    return at < 0 ? order.length : at;
  };
  const asked = requirements.items.filter((r) => r.kind === kind);
  const seen = new Set<string>();
  const present = found.map((item, i) => ({ item, i })).sort((a, b) => rank(a.item.folder) - rank(b.item.folder) || a.i - b.i).map(({ item }): GalaxyItem => {
    const request = asked.find((r) => r.name === item.name);
    const locked = lockOf(kind, item.name, item.folder, project, deps);
    const used = !seen.has(item.name);
    seen.add(item.name);
    return { kind, name: item.name, version: item.version, folder: item.folder, path: join(item.folder, relativeOf(kind, item.name)), origin: originOf(kind, item, locked, request), requested: request !== undefined, requestedVersion: request?.version ?? null, missing: false, used, locked };
  });
  const missing = asked.filter((r) => r.name === null || !seen.has(r.name)).map((r): GalaxyItem => ({
    kind, name: r.name ?? r.address!, version: null, folder: folders.destination, path: null, origin: { kind: r.source, address: r.address }, requested: true, requestedVersion: r.version, missing: r.name === null ? null : true, used: false, locked: null,
  }));
  // The order of the search stays among the ones with the same name.
  return [...present, ...missing].sort((a, b) => a.name.localeCompare(b.name));
}

const problemText = (p: RequirementsReading["problems"][number]) => `${p.file}: ${p.message}.`;

/** Mask of the project that also knows the credentials of the requirements. */
function galaxyMasker(project: AnsibleProject, requirements: RequirementsReading): Masker {
  const masker = projectMasker(project);
  requirements.teach(masker);
  return masker;
}

/** Every role and collection Ansible finds from the project, and what the requirements ask and is missing. Uses no network. */
export async function listGalaxy(project: AnsibleProject, deps: AnsibleDeps = {}): Promise<GalaxyList> {
  requireFolder(project);
  const requirements = readRequirements(project.path);
  const masker = galaxyMasker(project, requirements);
  const [roles, collections] = await Promise.all([readGalaxy("role", project, masker, deps), readGalaxy("collection", project, masker, deps)]);
  const warnings = requirements.problems.map(problemText);
  if (collections.json === undefined && collections.code === 0) warnings.push("Ansible did not list the installed collections.");
  return {
    project: project.name,
    roles: rows("role", foundRoles(roles.stdout, galaxyFolders(project, deps).roles.search), requirements, project, deps),
    collections: rows("collection", foundCollections(collections.json), requirements, project, deps),
    warnings,
  };
}

/* ------------------------------------------------------------------- Plan */

export type GalaxyAction = "install" | "upgrade";

/** `replace` deletes the folder of a role and downloads it again, the only way Ansible has to upgrade one. */
export type GalaxyStep = "install" | "upgrade" | "replace" | "keep";

export interface GalaxyPlanItem {
  kind: GalaxyKind;
  /** Name, or the address of a collection asked only by it. */
  name: string;
  /** Version or range asked, null for the newest one. */
  version: string | null;
  source: RequirementSource;
  /** Address with no credential, null for the server Ansible is configured with. */
  address: string | null;
  /** Folder it goes to. */
  folder: string;
  /** Requirements file that asks for it. */
  file: string;
  action: GalaxyStep;
  /** Version already at the destination. */
  installed: string | null;
  note: string | null;
}

export interface GalaxyPlan {
  project: string;
  action: GalaxyAction;
  items: GalaxyPlanItem[];
  /** True when there is nothing to download. */
  unchanged: boolean;
  /** Identifies the files the plan was made from, to refuse them if they change before the confirmation. */
  digest: string;
}

const numbers = (version: string) => {
  const [, core = "", pre] = /^v?([\d.]+)(?:-([\w.-]+))?/.exec(version) ?? [];
  return { core: core.split(".").map(Number), pre };
};
function compareVersions(a: string, b: string): number {
  const [x, y] = [numbers(a), numbers(b)];
  for (let i = 0; i < 3; i++) if ((x.core[i] ?? 0) !== (y.core[i] ?? 0)) return (x.core[i] ?? 0) - (y.core[i] ?? 0);
  return x.pre === y.pre ? 0 : x.pre === undefined ? 1 : y.pre === undefined ? -1 : x.pre.localeCompare(y.pre, "en", { numeric: true });
}
/** True when a version is in a range of Ansible, such as `>=2.0,<3`. */
function inRange(version: string, range: string | null): boolean {
  return (range ?? "*").split(",").map((r) => r.trim()).filter((r) => r && r !== "*").every((part) => {
    const [, op, wanted] = /^(==|!=|>=|<=|>|<|=)?\s*(.+)$/.exec(part)!;
    const c = compareVersions(version, wanted!);
    return op === "!=" ? c !== 0 : op === ">=" ? c >= 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : op === "<" ? c < 0 : c === 0;
  });
}

function planItem(request: Requirement, action: GalaxyAction, project: AnsibleProject, folder: string): GalaxyPlanItem {
  const { kind, name } = request;
  const present = name === null ? null : atDestination(kind, name, folder);
  const step = (what: GalaxyStep, note: string | null = null): GalaxyPlanItem => ({ kind, name: name ?? request.address!, version: request.version, source: request.source, address: request.address, folder, file: request.file, action: what, installed: present?.version ?? null, note });
  if (!present) return step("install", name === null ? "Its name is only known after the download." : null);
  if (present.own) {
    if (kind === "role") return step("keep", "It is own code, with no record of Galaxy, and is never overwritten.");
    // Ansible has no way to leave out one collection of the file, and would delete this folder.
    throw error.usage(`${name}, asked in ${request.file}, is own code in ${join(folder, relativeOf(kind, name!))}, and Ansible would overwrite it. Take it out of ${request.file} or move the folder.`, { project: project.name, reason: "own-code", collection: name });
  }
  if (action === "upgrade") return kind === "role" ? step("replace", "The folder is deleted and downloaded again: what was changed by hand in it is lost.") : step("upgrade");
  if (kind === "role") return step("keep", request.version !== null && present.version !== request.version ? `${present.version ?? "Another version"} stays: only an upgrade changes a role.` : null);
  return present.version !== null && inRange(present.version, request.version) && request.source === "galaxy" ? step("keep") : step("install");
}

/** Everything a plan needs, with the requests refused when one of them is not understood. */
function readPlan(project: AnsibleProject, action: GalaxyAction, deps: AnsibleDeps): { plan: GalaxyPlan; requirements: RequirementsReading } {
  requireFolder(project);
  const requirements = readRequirements(project.path);
  if (requirements.problems.length) throw error.config(`The requirements of ${project.name} cannot be used. ${requirements.problems.map(problemText).join(" ")}`, { project: project.name, reason: "requirements" });
  if (!requirements.items.length) throw error.notFound(`${project.name} asks for no role or collection. List them in requirements.yml, under roles: and collections:.`, { project: project.name, reason: "no-requirements" });
  const folders = galaxyFolders(project, deps);
  const items = (["role", "collection"] as const).flatMap((kind) => requirements.items.filter((r) => r.kind === kind).map((r) => planItem(r, action, project, folders[kind === "role" ? "roles" : "collections"].destination)));
  const digest = createHash("sha256").update(JSON.stringify([action, folders.roles.destination, folders.collections.destination]));
  for (const file of requirements.files) digest.update(`\0${file}\0`).update(readFileSync(join(project.path, file)));
  return { plan: { project: project.name, action, items, unchanged: items.every((i) => i.action === "keep"), digest: digest.digest("hex") }, requirements };
}

/**
 * What installing or upgrading would do, from the requirements and the disk.
 * Runs no program and uses no network, so it cannot say which version a range
 * would bring nor that a collection already came with Ansible.
 */
export function planGalaxy(project: AnsibleProject, action: GalaxyAction, deps: AnsibleDeps = {}): GalaxyPlan {
  return readPlan(project, action, deps).plan;
}

/* ---------------------------------------------------- Install and upgrade */

export type GalaxyFailureReason = "timeout" | "cancelled" | "offline" | "access" | "failed";

export interface GalaxyFailure {
  reason: GalaxyFailureReason;
  message: string;
}

export interface GalaxyOutcomeItem extends GalaxyPlanItem {
  /** `unknown` is a collection asked by address that has no name to look for, or a list that could not be read. */
  outcome: "installed" | "updated" | "unchanged" | "missing" | "unknown";
}

export interface GalaxyOutcome {
  project: string;
  action: GalaxyAction;
  ok: boolean;
  /** Each request, with `installed` as it is now. */
  items: GalaxyOutcomeItem[];
  /** Everything that entered or changed version, with the dependencies nobody asked by name. */
  added: Array<{ kind: GalaxyKind; name: string; version: string | null }>;
  /** Names of the requests that are not there. */
  missing: string[];
  failure: GalaxyFailure | null;
  /** The list read at the end, null when it could not be read. */
  list: GalaxyList | null;
}

export interface GalaxyRunOptions {
  /** `digest` of the plan the person confirmed. */
  expected?: string;
  /** Limit of each call to `ansible-galaxy`. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

type Listener = (project: AnsibleProject) => void;
const listeners = new Set<Listener>();

/** Tells when something was installed, upgraded or removed. Returns the way to stop. */
export function onGalaxyChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const changed = (project: AnsibleProject) => listeners.forEach((listen) => listen(project));

const ACCESS = /could not read (Username|Password)|terminal prompts disabled|Authentication failed|Permission denied|Host key verification failed|HTTP (Code|Error)?:? ?40[13]/i;
const OFFLINE = /Connection (refused|reset|timed out)|Could not connect|Failed to connect|Could not resolve host|Name or service not known|Temporary failure in name resolution|nodename nor servname|Network is unreachable|No route to host|timed out/i;
/** The server answered, but it is overloaded or out of service. */
const OUT_OF_SERVICE = /HTTP (?:Code|Error)?:? ?(429|5\d\d)/i;

/** The cause of a failure. For a role it is in a warning, and the error only suggests ignoring it. */
function causeOf(result: AnsibleResult, timeoutMs: number, cancelled: boolean): GalaxyFailure {
  if (cancelled || result.code === 130) return { reason: "cancelled", message: "The operation was cancelled." };
  if (result.code === 124) return { reason: "timeout", message: `The server did not finish in ${timeoutMs / 1000} s.` };
  const lines = result.stderr.split(/\r?\n/).filter((l) => !/--ignore-errors|^<<< caused by/.test(l)).map((l) => l.replace(/^\[WARNING\]: - (.*(?:NOT installed|failed))/, "[ERROR]: $1"));
  const message = hideCredentials(failureText({ ...result, stderr: lines.join("\n") }));
  const down = OUT_OF_SERVICE.exec(result.stderr)?.[1];
  if (down) return { reason: "offline", message: `The server is out of service (HTTP ${down}). Try again later. ${message}` };
  return { reason: ACCESS.test(result.stderr) ? "access" : OFFLINE.test(result.stderr) ? "offline" : "failed", message };
}

const allItems = (list: GalaxyList) => [...list.roles, ...list.collections].filter((i) => i.path !== null);
const installedKey = (i: GalaxyItem) => `${i.kind}\0${i.path}\0${i.version}`;

/**
 * Installs or upgrades what the requirements ask, and only that. A failure of
 * Ansible is part of the result, with what entered before it. It stops at the
 * first one: `--ignore-errors` would hide it.
 */
export async function applyGalaxy(project: AnsibleProject, action: GalaxyAction, options: GalaxyRunOptions = {}, deps: AnsibleDeps = {}): Promise<GalaxyOutcome> {
  const { plan, requirements } = readPlan(project, action, deps);
  if (options.expected !== undefined && options.expected !== plan.digest) throw error.usage("The requirements changed after the plan. Look at the new plan and confirm again.", { project: project.name, reason: "changed" });
  const before = await listGalaxy(project, deps);
  const masker = galaxyMasker(project, requirements);
  const timeoutMs = options.timeoutMs ?? ANSIBLE_TIMEOUT_MS;
  // Even with no one to cancel, a signal puts the program in its own group: the limit then ends the `git` it started too.
  const signal = options.signal ?? new AbortController().signal;
  let failure: GalaxyFailure | null = null;

  if (!plan.unchanged) {
    const env = await quietGitEnv(project.path, deps);
    try {
      for (const kind of ["role", "collection"] as const) {
        for (const file of requirements.files) {
          const items = plan.items.filter((i) => i.kind === kind && i.file === file);
          const wanted = items.filter((i) => i.action !== "keep");
          if (failure || !wanted.length) continue;
          const args = [kind, "install", "-r", file];
          if (kind === "collection" && action === "upgrade") args.push("--upgrade");
          if (kind === "role") {
            // `--force` deletes what it finds, a dependency included, so each role it may touch is named.
            if (action === "upgrade") args.push("--force", ...wanted.map((i) => i.name));
            else if (items.some((i) => i.note !== null)) args.push(...wanted.map((i) => i.name));
          }
          const cancelled = () => signal.aborted;
          if (cancelled()) {
            failure = { reason: "cancelled", message: "The operation was cancelled." };
            continue;
          }
          const result = await runAnsible("ansible-galaxy", args, { project: project.name, path: project.path }, { masker, env, timeoutMs, signal, shape: "document" }, deps);
          if (result.code !== 0) failure = causeOf(result, timeoutMs, cancelled());
        }
      }
    } finally {
      changed(project);
    }
  }

  let list: GalaxyList | null = null;
  try {
    list = plan.unchanged ? before : await listGalaxy(project, deps);
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    failure ??= { reason: "failed", message: e.message };
  }
  const old = new Set(allItems(before).map(installedKey));
  const now = list ? allItems(list) : [];
  const added = now.filter((i) => !old.has(installedKey(i)));
  const items = plan.items.map((item): GalaxyOutcomeItem => {
    if (list === null) return { ...item, outcome: "unknown" };
    const present = now.filter((i) => i.kind === item.kind && i.name === item.name);
    const fresh = present.find((i) => added.includes(i));
    if (fresh) return { ...item, installed: fresh.version, outcome: item.installed === null ? "installed" : "updated" };
    if (present.length) return { ...item, installed: present[0]!.version, outcome: "unchanged" };
    return { ...item, outcome: item.name === item.address ? "unknown" : "missing" };
  });
  const missing = items.filter((i) => i.outcome === "missing").map((i) => i.name);
  if (!failure && missing.length) failure = { reason: "failed", message: `Ansible ended without an error, but this is still missing: ${missing.join(", ")}.` };
  return { project: project.name, action, ok: failure === null, items, added: added.map(({ kind, name, version }) => ({ kind, name, version })), missing, failure, list };
}

/* ----------------------------------------------------------------- Remove */

export interface GalaxyRemovalRequest {
  kind: GalaxyKind;
  name: string;
  /** Folder of the list that holds it, when it is in more than one. */
  folder?: string;
}

export interface GalaxyRemovalPlan {
  project: string;
  kind: GalaxyKind;
  name: string;
  version: string | null;
  folder: string;
  /** Every folder that would be deleted. */
  paths: string[];
}

function refuse(item: Pick<GalaxyItem, "kind" | "name" | "folder">, lock: GalaxyLock, project: AnsibleProject): AppError {
  const where = `${item.name}, in ${item.folder},`;
  const why = {
    system: `${where} came with Ansible or with a package of the system. Remove it with the program that installed it.`,
    link: `${where} is reached through a link that leads to another folder. Remove the link by hand.`,
    "own-code": `${where} was not installed by Galaxy, so it may be code of yours. Delete the folder by hand if you do not need it.`,
  }[lock];
  return error.usage(why, { project: project.name, name: item.name, folder: item.folder, reason: lock });
}

/** The folders of what is asked. The name is only looked for in the list, and never becomes a path by itself. */
export async function planGalaxyRemoval(project: AnsibleProject, request: GalaxyRemovalRequest, deps: AnsibleDeps = {}): Promise<GalaxyRemovalPlan> {
  const list = await listGalaxy(project, deps);
  const { kind, name } = request;
  const folder = request.folder === undefined ? undefined : resolve(project.path, request.folder);
  const found = list[kind === "role" ? "roles" : "collections"].filter((i) => i.path !== null && i.name === name && (folder === undefined || i.folder === folder));
  if (!found.length) throw error.notFound(`No ${kind} "${name}" installed${folder === undefined ? "" : ` in ${folder}`}.`, { project: project.name, kind, name });
  const free = found.filter((i) => i.locked === null);
  if (!free.length) throw refuse(found[0]!, found[0]!.locked!, project);
  if (free.length > 1) throw error.usage(`${name} is in more than one folder. Choose one: ${free.map((i) => i.folder).join(", ")}.`, { project: project.name, name, folders: free.map((i) => i.folder), reason: "ambiguous" });
  const item = free[0]!;
  const paths = [item.path!];
  if (kind === "collection") {
    const version = versionOnDisk("collection", item.path!);
    const record = join(item.folder, `${name}-${version}.info`);
    // The version comes from a file of the collection: it must not lead anywhere else.
    if (version !== null && /^[\w.+-]+$/.test(version) && realPath(record) === join(realPath(item.folder)!, basename(record)) && isFolder(record)) paths.push(record);
  }
  return { project: project.name, kind, name, version: item.version, folder: item.folder, paths };
}

/** Deletes one role or one collection from one folder, after checking everything again. */
export async function removeGalaxy(project: AnsibleProject, request: GalaxyRemovalRequest, deps: AnsibleDeps = {}): Promise<GalaxyRemovalPlan> {
  const plan = await planGalaxyRemoval(project, request, deps);
  const lock = lockOf(plan.kind, plan.name, plan.folder, project, deps);
  if (lock) throw refuse(plan, lock, project);
  try {
    // A link inside the folder is deleted as a link: what it points to stays.
    for (const path of plan.paths) rmSync(path, { recursive: true });
  } catch (e) {
    throw classifyFsError(e, ExitCode.GENERIC_ERROR, `Could not remove all of ${plan.name}`);
  } finally {
    changed(project);
  }
  return plan;
}
