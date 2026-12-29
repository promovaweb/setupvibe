/**
 * Check of a project with ansible-lint, and its automatic correction (spec
 * 0113, FR-003 and FR-004).
 *
 * The lint lives in an environment of its own, beside Ansible (DEC-003). Only
 * in its process, the programs of that environment come first and the
 * collections of the installed Ansible are in sight. It always runs offline,
 * and what could make it write in the project goes elsewhere: its folder of
 * work, the log and the facts of `ansible.cfg`, and the `write_list` of the
 * configuration, which would correct files even without `--fix`.
 *
 * The lint has no simulation of a correction, so it corrects a copy (DEC-005).
 * The copy is only for the owner, has no key and nothing encrypted, and is
 * deleted at the end, whatever happens. What goes to the project is the
 * difference that was confirmed, by `applyFileChanges`.
 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { parseDocument } from "yaml";
import { AppError, error } from "../core/app/errors.ts";
import { homedir } from "../system/home.ts";
import { applyFileChanges, isInside, planFileChanges, requireExpectedPlan, type FileChange, type FilePlan } from "./files.ts";
import { galaxyFolders, listGalaxy, projectMasker } from "./galaxy.ts";
import { MAX_FILE_BYTES, projectFiles } from "./inventory.ts";
import { readEnvironments, requireFolder, SKIPPED_FOLDERS, type AnsibleProject } from "./projects.ts";
import { ANSIBLE_TIMEOUT_MS, ansibleFailure, ensureKeyClient, environmentKey, isVaultText, Masker, requireProgram, runAnsible, vaultLabel, type AnsibleDeps, type AnsibleResult } from "./run.ts";
import { formatOf, scanText } from "./scan.ts";

const PROGRAM = "ansible-lint";
/** Profile of a project with no configuration of the lint (DEC-004). */
export const DEFAULT_LINT_PROFILE = "basic";

export type LintSeverity = "error" | "warning" | "note";

export interface LintFinding {
  /** Null in the rare case of a number that is also a secret of the project. */
  line: number | null;
  column: number | null;
  /** Rule with its variant, such as `name[missing]`. */
  rule: string;
  severity: LintSeverity;
  text: string;
  /** Page of the rule. */
  url: string | null;
  /** True when the automatic correction knows this rule. */
  fixable: boolean;
  /** Collection of an unknown module, when it is not installed: Galaxy brings it. */
  missingCollection: string | null;
}

export interface LintFile {
  /** Path relative to the project. */
  file: string;
  findings: LintFinding[];
}

export type LintTotals = Record<LintSeverity | "total" | "fixable", number>;

export interface LintProfile {
  /** Null when the configuration asks for none, and every rule is in effect. */
  name: string | null;
  /** `repository` is a configuration above the project, in the same Git repository. */
  source: "default" | "project" | "repository";
  /** Configuration file, relative to the project. */
  file: string | null;
}

export interface LintReport {
  files: LintFile[];
  totals: LintTotals;
  /** Collections the findings need, to install by Galaxy. */
  missingCollections: string[];
}

export interface LintResult extends LintReport {
  project: string;
  profile: LintProfile;
  /** False when the lint found something to correct. Rules the project only warns about do not count. */
  ok: boolean;
  warnings: string[];
}

export interface LintOptions {
  timeoutMs?: number;
  signal?: AbortSignal;
}

/* ----------------------------------------------------------------- Program */

const realPath = (path: string): string | undefined => {
  try {
    return realpathSync(path);
  } catch {
    return undefined;
  }
};

/** The lint among the tools of mise, newest first. A shim leads to mise itself, and a service may have no shims in its `PATH`. */
function miseLint(env: Record<string, string | undefined>): string | undefined {
  const home = env.HOME || homedir();
  for (const data of [env.MISE_DATA_DIR, join(home, ".local", "share", "mise"), join(home, ".setupvibe", "omarchy", "mise")]) {
    if (!data) continue;
    const installs = join(data, "installs", "pipx-ansible-lint");
    const versions = existsSync(installs) ? readdirSync(installs).filter((v) => /^\d/.test(v)).sort((a, b) => b.localeCompare(a, "en", { numeric: true })) : [];
    for (const version of versions) {
      const real = realPath(join(installs, version, "bin", PROGRAM));
      if (real) return real;
    }
  }
  return undefined;
}

/** The program and the folder of its environment, where its own Ansible is. */
function lintProgram(deps: AnsibleDeps): { program: string; bin: string } {
  const env = deps.env ?? process.env;
  let found: string;
  try {
    found = requireProgram(PROGRAM, deps);
  } catch (e) {
    const installed = deps.which ? undefined : miseLint(env);
    if (!installed) throw e;
    found = installed;
  }
  const real = realPath(found) ?? found;
  const program = basename(real) === PROGRAM ? real : (miseLint(env) ?? found);
  return { program, bin: dirname(program) };
}

/* ----------------------------------------------------------- Configuration */

const CONFIG_FILES = [".ansible-lint", ".ansible-lint.yml", ".ansible-lint.yaml", ".config/ansible-lint.yml", ".config/ansible-lint.yaml"];

interface LintConfig {
  /** Real path, null when there is none. */
  path: string | null;
  data: Record<string, unknown>;
  profile: LintProfile;
}

/** The file the lint would use: the one of the project or, inside a Git repository, the nearest above it. */
function findConfig(root: string): string | null {
  const inside = (folder: string) => CONFIG_FILES.map((name) => join(folder, name)).find((path) => existsSync(path));
  const own = inside(root);
  if (own) return own;
  let nearest: string | undefined;
  for (let folder = root; ; folder = dirname(folder)) {
    nearest ??= inside(folder);
    if (existsSync(join(folder, ".git"))) return nearest ?? null;
    // Outside a repository, a configuration above belongs to something else.
    if (dirname(folder) === folder) return null;
  }
}

function readConfig(root: string, masker: Masker): LintConfig {
  const path = findConfig(root);
  if (path === null) return { path, data: {}, profile: { name: DEFAULT_LINT_PROFILE, source: "default", file: null } };
  const file = relative(root, path);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    throw error.config(`The configuration of the lint, ${file}, could not be read.`, { file, reason: "config" });
  }
  // Ansible reads YAML 1.1, where `yes` is true.
  const document = parseDocument(text, { version: "1.1", logLevel: "silent" });
  const problem = document.errors[0];
  // The lint itself would end with a trace of its code. The other lines of the message have pieces of the file.
  if (problem) throw error.config(`The configuration of the lint, ${file}, is not valid YAML: ${masker.text(problem.message.split("\n")[0]!.replace(/:$/, ""))}.`, { file, reason: "config" });
  const value: unknown = document.toJS();
  const data = value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  return { path, data, profile: { name: typeof data.profile === "string" ? data.profile : null, source: isInside(root, path) ? "project" : "repository", file } };
}

/**
 * The configuration to give to the lint. It is the file of the person, unless
 * it has something that would write in the project or that points at it from
 * the copy: then it is the same content without that, in the folder of work.
 */
function configPath(config: LintConfig, from: string, to: string, work: string): string {
  if (config.path === null) return "/dev/null";
  const { write_list: writes, ...rest } = config.data;
  const excluded = Array.isArray(rest.exclude_paths) ? rest.exclude_paths : [];
  const moved = from === to ? excluded : excluded.map((p) => (typeof p === "string" && isInside(from, p) ? join(to, relative(from, p)) : p));
  if (writes === undefined && moved.every((p, i) => p === excluded[i])) return config.path;
  const base = dirname(realPath(config.path) ?? config.path);
  const rules = Array.isArray(rest.rulesdir) ? { rulesdir: rest.rulesdir.map((p) => (typeof p === "string" && !/^[~$]/.test(p) ? resolve(base, p) : p)) } : {};
  const path = join(work, "ansible-lint.yml");
  // JSON is YAML too.
  writeFileSync(path, JSON.stringify({ ...rest, ...(excluded.length ? { exclude_paths: moved } : {}), ...rules }), { mode: 0o600 });
  return path;
}

/* ----------------------------------------------------------------- Process */

/** The log and the facts that `ansible.cfg` may send to the project. Listing the collections writes the log too. */
const NOTHING_WRITTEN = { ANSIBLE_LOG_PATH: "/dev/null", ANSIBLE_CACHE_PLUGIN: "memory", PYTHONDONTWRITEBYTECODE: "1" };

interface Session {
  project: AnsibleProject;
  /** Real path of the project. */
  root: string;
  /** Private folder, deleted at the end. */
  work: string;
  program: string;
  bin: string;
  config: LintConfig;
  masker: Masker;
  /** Folders of collections, in the order of the search. */
  collections: string[];
  installed: Set<string>;
  warnings: string[];
  options: LintOptions;
  deps: AnsibleDeps;
}

const unique = <T>(list: T[]) => [...new Set(list)];

/** The mask of the project, which also learns the open values that look like a secret: a message or a difference may show their lines. */
function lintMasker(project: AnsibleProject, root: string): Masker {
  const masker = projectMasker(project);
  const known = new Masker();
  known.include(masker);
  for (const path of projectFiles(root)) {
    const text = readText(join(root, path));
    if (typeof text !== "string" || isVaultText(text)) continue;
    // A short value could be any word, and the mask of its own line is enough.
    for (const hit of scanText(text, path, /\.(ini|cfg|conf|env)$/.test(path), known)) if (hit.value.length >= 6) masker.addValue(hit.value);
  }
  return masker;
}

/** Text of a file, or why it is not one. */
function readText(path: string): string | { reason: "size" | "encoding" } | undefined {
  try {
    if (statSync(path).size > MAX_FILE_BYTES) return { reason: "size" };
    const bytes = readFileSync(path);
    const text = bytes.toString("utf8");
    return bytes.includes(0) || !Buffer.from(text).equals(bytes) ? { reason: "encoding" } : text;
  } catch {
    return undefined;
  }
}

/** Runs `work` with everything the lint needs, and deletes its folder at the end, also after a failure or a cancellation. */
async function withSession<T>(project: AnsibleProject, options: LintOptions, deps: AnsibleDeps, work: (session: Session) => Promise<T>): Promise<T> {
  requireFolder(project);
  const { program, bin } = lintProgram(deps);
  const root = realpathSync(project.path);
  const masker = lintMasker(project, root);
  const config = readConfig(root, masker);
  const warnings: string[] = [];
  const installed = new Set<string>();
  const folders = galaxyFolders(project, deps).collections.search.filter((f) => existsSync(f));
  try {
    for (const item of (await listGalaxy(project, { ...deps, own: NOTHING_WRITTEN })).collections) {
      if (item.path === null) continue;
      installed.add(item.name);
      folders.push(item.folder);
    }
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    // The lint brings an Ansible of its own, so the check is still worth it.
    warnings.push(`The installed collections could not be listed, so a module of one of them may show up as unknown. ${e.message}`);
  }
  stopIfCancelled(options.signal);
  // Real path, as the lint compares its files with this folder by the start of the path.
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "setupvibe-lint-")));
  try {
    chmodSync(folder, 0o700);
    mkdirSync(join(folder, "home"));
    return await work({ project, root, work: folder, program, bin, config, masker, collections: unique(folders).map((f) => dirname(f)), installed, warnings, options, deps });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function stopIfCancelled(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw error.interrupted("The operation was cancelled. Nothing was changed.");
}

/** Gives the lint the keys of the environments, by the same client as Ansible: without them, a playbook that cites an encrypted file would be a problem. */
function vaultIdentities(session: Session): string | undefined {
  const { project, deps } = session;
  const names = readEnvironments(project.path).environments.map((e) => e.name).filter((name) => environmentKey(project.name, name) !== undefined);
  if (!names.length) return undefined;
  const client = ensureKeyClient(deps);
  return names.map((name) => `${vaultLabel(name)}@${client}`).join(",");
}

/** Runs the lint in the project or in its copy. */
async function runLint(session: Session, folder: string, args: string[] = []): Promise<AnsibleResult> {
  const { project, root, work, program, bin, config, masker, options, deps } = session;
  const copy = folder !== root;
  const base = deps.env ?? process.env;
  const inCopy = (path: string) => (copy && isInside(root, path) ? [join(folder, relative(root, path)), path] : [path]);
  const timeoutMs = options.timeoutMs ?? ANSIBLE_TIMEOUT_MS;
  stopIfCancelled(options.signal);
  const result = await runAnsible(PROGRAM, [
    "--offline", "--nocolor", "-f", "sarif",
    // Without it the root of the Git repository would be the project, and `--fix` would reach files outside of the copy.
    "--project-dir", folder,
    "-c", configPath(config, root, folder, work),
    ...(config.path === null ? ["--profile", DEFAULT_LINT_PROFILE] : []),
    ...args,
  ], { project: project.name, path: folder }, {
    masker, shape: "document", timeoutMs,
    // Even with no one to cancel, a signal puts the program in its own group: the limit then ends what it started too.
    signal: options.signal ?? new AbortController().signal,
    env: {
      PATH: [bin, base.PATH].filter(Boolean).join(delimiter),
      ...(session.collections.length ? { ANSIBLE_COLLECTIONS_PATH: session.collections.join(delimiter) } : {}),
      ANSIBLE_ROLES_PATH: unique(galaxyFolders(project, deps).roles.search.flatMap(inCopy)).join(delimiter),
      ...(copy ? {} : { ANSIBLE_VAULT_IDENTITY_LIST: vaultIdentities(session) }),
      // Everything the lint and its Ansible would leave in the project.
      ANSIBLE_HOME: join(work, "home"),
      ANSIBLE_LOCAL_TEMP: join(work, "home", "tmp"),
      ...NOTHING_WRITTEN,
      VIRTUAL_ENV: undefined,
    },
  }, { ...deps, which: (name) => (name === PROGRAM ? program : null) });
  if (options.signal?.aborted || result.code === 130) throw error.interrupted("The operation was cancelled. Nothing was changed.");
  if (result.code === 124) throw error.network(`ansible-lint did not finish in ${timeoutMs / 1000} s.`, { project: project.name, reason: "timeout" });
  if ([0, 2, 8].includes(result.code) && sarifRun(result.json)) return result;
  throw lintFailure(session, folder, result);
}

/* ----------------------------------------------------------------- Failure */

const NOISE = /^\s|^\[(DEPRECATION )?WARNING\]|DeprecationWarning|^Origin: |^(oneline|tree|<unknown>)$|^Traceback |^(WARNING|INFO) /;

/** Takes out the folder of the project or of its copy, and gives the name of the configuration back. */
function localText(session: Session, folder: string, text: string): string {
  const { config, work, root } = session;
  return [folder, root].reduce((all, path) => all.replaceAll(`${path}/`, ""), text.replaceAll(join(work, "ansible-lint.yml"), config.profile.file ?? "")).replaceAll(`${work}/`, "");
}

/** What the lint says when it does not check: no file, a configuration it refuses, or a failure of its own. */
function lintFailure(session: Session, folder: string, result: AnsibleResult): AppError {
  const { project, config } = session;
  if (result.code === 5) return error.notFound(`ansible-lint found no file to check in ${project.name}. It reads playbooks, roles and variables in YAML.`, { project: project.name, reason: "no-files" });
  const lines = localText(session, folder, result.stderr.replace(/\x1b\[[\d;]*m/g, "")).split(/\r?\n/).filter((l) => l.trim() && !NOISE.test(l)).map((l) => l.replace(/^(ERROR|CRITICAL)\s+/, ""));
  const cause = lines.slice(-3).join(" ").slice(0, 800);
  const refused = /Found invalid value\(s\) \(([^)]*)\) for --fix/.exec(cause)?.[1];
  if (refused) return error.usage(`${config.profile.name === null ? "The configuration" : `The profile ${config.profile.name}`} does not check ${refused}, so it cannot be corrected. Choose another rule, or a wider profile in .ansible-lint.`, { project: project.name, rules: refused.split(", "), reason: "rule" });
  const file = /yamllint/i.test(cause) ? ".yamllint" : config.profile.file;
  // A rule that cannot be skipped ends with 1, and also comes from the configuration.
  if (result.code === 3 || (result.code === 1 && file !== null && /unskippable|Schema failed|cannot pass other values/.test(cause))) {
    return error.config(`The configuration of the lint${file ? `, ${file},` : ""} is not valid: ${cause.replace(/^Invalid configuration file \S+\s/, "").replace(/^\$\.?\s?/, "")}`, { project: project.name, file, reason: "config" });
  }
  return ansibleFailure(`ansible-lint could not check ${project.name}`, { ...result, stdout: "", stderr: cause });
}

/* ------------------------------------------------------------------ Report */

interface SarifResult {
  ruleId?: unknown;
  level?: unknown;
  message?: { text?: unknown };
  locations?: Array<{ physicalLocation?: { artifactLocation?: { uri?: unknown }; region?: { startLine?: unknown; startColumn?: unknown } } }>;
}
interface SarifRun {
  tool?: { driver?: { rules?: Array<{ id?: unknown; helpUri?: unknown }> } };
  results: SarifResult[];
}

function sarifRun(json: unknown): SarifRun | undefined {
  const run = (json as { runs?: SarifRun[] } | undefined)?.runs?.[0];
  return Array.isArray(run?.results) ? run : undefined;
}

/** Rules with an automatic correction, and which variants of each it changes. */
const FIXES: Record<string, RegExp> = {
  "command-instead-of-shell": /./,
  "deprecated-local-action": /./,
  fqcn: /./,
  jinja: /^jinja\[spacing\]$/,
  "key-order": /./,
  name: /^name\[casing\]$/,
  "no-free-form": /./,
  "no-jinja-when": /./,
  "no-log-password": /./,
  "partial-become": /./,
  yaml: /^yaml(?!\[(key-duplicates|octal-values|anchors|line-length)\])/,
};
/** Rules that `planLintFix` takes. */
export const FIXABLE_RULES: readonly string[] = Object.keys(FIXES);

const ruleName = (rule: string) => rule.replace(/\[.*$/, "");
const numberOrNull = (value: unknown) => (typeof value === "number" ? value : null);

/** The syntax check answers with its whole output: only the error matters. */
function findingText(text: string): string {
  const at = text.indexOf("[ERROR]: ");
  return (at < 0 ? text : text.slice(at + 9).split(/\n\s*\n|<<< caused by/)[0]!).trim();
}

function missingCollection(rule: string, text: string, installed: Set<string>): string | null {
  if (!rule.startsWith("syntax-check")) return null;
  const name = /couldn't resolve module\/action ["']?(\w+\.\w+)\.\w[\w.]*/.exec(text)?.[1];
  // With the collection there, it is the name of the module that is wrong.
  return name && !installed.has(name) && !/^ansible\.(builtin|legacy)$/.test(name) ? name : null;
}

/** Groups the findings by file. `keep` leaves out files that are not of the person, such as what took the place of an encrypted one. */
function report(session: Session, folder: string, result: AnsibleResult, keep: (file: string) => boolean = () => true): LintReport {
  const { driver } = sarifRun(result.json)!.tool ?? {};
  const pages = new Map((driver?.rules ?? []).map((r) => [r.id, r.helpUri]));
  // A file whose name has a secret comes masked, but its name is no secret here.
  const names = new Map(projectFiles(session.root).map((path) => [session.masker.text(path), path]));
  const files = new Map<string, LintFinding[]>();
  for (const item of sarifRun(result.json)!.results) {
    const place = item.locations?.[0]?.physicalLocation;
    const uri = localText(session, folder, String(place?.artifactLocation?.uri ?? ""));
    const file = names.get(uri) ?? uri;
    if (!keep(file)) continue;
    const rule = String(item.ruleId ?? "");
    const text = localText(session, folder, findingText(String(item.message?.text ?? "")));
    const page = pages.get(item.ruleId);
    const finding: LintFinding = {
      line: numberOrNull(place?.region?.startLine),
      column: numberOrNull(place?.region?.startColumn),
      rule,
      severity: item.level === "error" || item.level === "warning" ? item.level : "note",
      text,
      url: typeof page === "string" && /^https:\/\//.test(page) ? page : null,
      fixable: FIXES[ruleName(rule)]?.test(rule) ?? false,
      missingCollection: missingCollection(rule, text, session.installed),
    };
    files.set(file, [...(files.get(file) ?? []), finding]);
  }
  const all = [...files.values()].flat();
  const count = (severity: LintSeverity) => all.filter((f) => f.severity === severity).length;
  return {
    files: [...files].map(([file, findings]) => ({ file, findings: findings.sort((a, b) => (a.line ?? 0) - (b.line ?? 0) || (a.column ?? 0) - (b.column ?? 0)) })).sort((a, b) => a.file.localeCompare(b.file)),
    totals: { error: count("error"), warning: count("warning"), note: count("note"), total: all.length, fixable: all.filter((f) => f.fixable).length },
    missingCollections: unique(all.map((f) => f.missingCollection).filter((c): c is string => c !== null)).sort(),
  };
}

/** Checks the whole project, offline and with nothing written in it. Findings are a result, never an error. */
export async function lintProject(project: AnsibleProject, options: LintOptions = {}, deps: AnsibleDeps = {}): Promise<LintResult> {
  return withSession(project, options, deps, async (session) => {
    const result = await runLint(session, session.root);
    return { project: project.name, profile: session.config.profile, ok: result.code === 0, ...report(session, session.root, result), warnings: session.warnings };
  });
}

/* -------------------------------------------------------------------- Copy */

/** Why a YAML file is never corrected. */
export interface LintLeftOut {
  file: string;
  reason: "encrypted" | "private-key" | "size" | "encoding";
}

interface Copy {
  folder: string;
  /** Content of each file when it was copied. */
  texts: Map<string, string>;
  leftOut: LintLeftOut[];
}

const YAML_FILE = /\.ya?ml$/;
/** What the lint checks, and what Ansible needs to understand it: nothing of `files/`, of the inventory of keys or of the settings of other tools. */
const COPIED = /\.(ya?ml|j2|jinja2?|py|ps1)$|(^|\/)(library|plugins|module_utils|\w+_plugins|group_vars|host_vars|vars|defaults|tasks|handlers|meta)\/|^ansible\.cfg$|(^|\/)\.gitignore$|^\.yamllint(\.ya?ml)?$|^\.ansible-lint-ignore$|^\.config\/ansible-lint-ignore\.txt$/;
const KEY_FILE = /\.(pem|key|p12|pfx|ppk|jks|kdbx|crt|cer|gpg|asc)$|(^|\/)(id_(rsa|dsa|ecdsa|ed25519)\w*|\.env[\w.]*|\.?vault[_-]?pass\w*(\.\w+)?)$/i;

/** ansible.cfg without where the keys are, which the copy does not have, and without the credentials of Galaxy. */
function safeSettings(text: string): string {
  let section = "";
  return text.split(/\r?\n/).filter((line) => {
    section = /^\s*\[([^\]]+)\]/.exec(line)?.[1]?.trim() ?? section;
    return !section.startsWith("galaxy_server") && !/^\s*(vault_\w+|ask_vault_pass|private_key_file|\w*(pass(word)?|token|secret)\w*)\s*[=:]/i.test(line);
  }).join("\n");
}

/** Links of the project that lead to something of the project itself. */
function innerLinks(root: string): Array<{ path: string; target: string }> {
  const links: Array<{ path: string; target: string }> = [];
  const visit = (folder: string) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory() && !SKIPPED_FOLDERS.has(entry.name)) visit(path);
      const real = entry.isSymbolicLink() ? realPath(join(root, path)) : undefined;
      if (real !== undefined && real !== root && isInside(root, real)) links.push({ path, target: relative(root, real) });
    }
  };
  visit("");
  return links;
}

function copyProject(session: Session): Copy {
  const { root } = session;
  const folder = join(session.work, "project");
  mkdirSync(folder, { mode: 0o700 });
  const texts = new Map<string, string>();
  const leftOut: LintLeftOut[] = [];
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(folder, path)), { recursive: true, mode: 0o700 });
    writeFileSync(join(folder, path), text, { mode: 0o600 });
  };
  for (const path of projectFiles(root, Number.POSITIVE_INFINITY)) {
    if (!COPIED.test(path) || KEY_FILE.test(path)) continue;
    const text = readText(join(root, path));
    if (text === undefined) continue;
    const reason: LintLeftOut["reason"] | undefined = typeof text !== "string" ? text.reason : /\$ANSIBLE_VAULT;|!vault\b/.test(text) ? "encrypted" : formatOf(text) === "private-key" ? "private-key" : undefined;
    if (reason === undefined) {
      const content = text as string;
      if (path === "ansible.cfg") put(path, safeSettings(content));
      else {
        put(path, content);
        texts.set(path, content);
      }
    } else if (YAML_FILE.test(path) || extname(path) === "") {
      leftOut.push({ file: path, reason });
      // An empty file takes its place, so a playbook that cites it is still understood.
      put(path, typeof text === "string" && /^- /m.test(text) && !isVaultText(text) ? "[]\n" : "{}\n");
    }
  }
  for (const { path, target } of innerLinks(root)) {
    if (!existsSync(join(folder, target)) || existsSync(join(folder, path))) continue;
    mkdirSync(dirname(join(folder, path)), { recursive: true, mode: 0o700 });
    symlinkSync(relative(dirname(join(folder, path)), join(folder, target)), join(folder, path));
  }
  return { folder, texts, leftOut };
}

/* -------------------------------------------------------------- Correction */

export interface LintFixRequest extends LintOptions {
  /** Rules to correct, all of them when omitted. The YAML is always reformatted. */
  rules?: string[];
}

export interface LintFixPlan {
  project: string;
  profile: LintProfile;
  /** Rules asked, null for all. */
  rules: string[] | null;
  /** Difference of each file, with the secrets masked. */
  changes: FileChange[];
  /** True when there is nothing to correct. */
  unchanged: boolean;
  /** Ties a run to this plan. */
  digest: string;
  /** YAML files that are never corrected, and why. */
  leftOut: LintLeftOut[];
  /** What is still there after the correction, with the lines of the corrected files. Files left out are not in it. */
  remaining: LintReport;
  warnings: string[];
}

export interface LintFixOutcome extends LintFixPlan {
  /** Files that were written. */
  written: string[];
}

function fixRules(rules: string[] | undefined): string[] | null {
  if (rules === undefined) return null;
  const names = unique(rules.map((r) => ruleName(r.trim())).filter(Boolean));
  const unknown = names.filter((r) => !FIXABLE_RULES.includes(r));
  if (unknown.length || !names.length) throw error.usage(`${unknown.length ? `There is no automatic correction for ${unknown.join(", ")}.` : "No rule was given."} Choose among: ${FIXABLE_RULES.join(", ")}.`, { rules: unknown, reason: "rule" });
  return names.sort();
}

async function makePlan(project: AnsibleProject, request: LintFixRequest, deps: AnsibleDeps): Promise<{ plan: LintFixPlan; files: FilePlan }> {
  const rules = fixRules(request.rules);
  return withSession(project, request, deps, async (session) => {
    const { root, masker } = session;
    const copy = copyProject(session);
    let result = await runLint(session, copy.folder, [`--fix=${rules?.join(",") ?? "all"}`]);
    const wanted = [...copy.texts].flatMap(([path, before]) => {
      const after = readText(join(copy.folder, path));
      return typeof after === "string" && after !== before ? [{ path, after }] : [];
    });
    // The first answer has the lines from before the correction.
    if (wanted.length) result = await runLint(session, copy.folder);
    const files = planFileChanges(root, wanted, (line) => masker.line(line));
    // The difference is against the disk, which may have changed while the lint worked on the copy.
    const changed = files.files.find((f) => f.before !== copy.texts.get(f.path));
    if (changed) throw error.config(`${changed.path} changed during the check. Nothing was written: repeat it.`, { reason: "changed", path: changed.path });
    const plan: LintFixPlan = {
      project: project.name, profile: session.config.profile, rules, changes: files.changes, unchanged: files.changes.length === 0, digest: files.digest,
      leftOut: copy.leftOut, remaining: report(session, copy.folder, result, (file) => isAbsolute(file) || copy.texts.has(file) || !copy.leftOut.some((l) => l.file === file)), warnings: session.warnings,
    };
    return { plan, files };
  });
}

/** What the automatic correction would change, worked out in a copy. The project is not touched. */
export async function planLintFix(project: AnsibleProject, request: LintFixRequest = {}, deps: AnsibleDeps = {}): Promise<LintFixPlan> {
  return (await makePlan(project, request, deps)).plan;
}

/** Corrects the project. With `expected`, the digest of the plan that was read, anything different is refused. All the files are written, or none. */
export async function applyLintFix(project: AnsibleProject, request: LintFixRequest & { expected?: string } = {}, deps: AnsibleDeps = {}): Promise<LintFixOutcome> {
  const { plan, files } = await makePlan(project, request, deps);
  requireExpectedPlan(files, request.expected);
  stopIfCancelled(request.signal);
  await applyFileChanges(files);
  return { ...plan, written: plan.changes.map((c) => c.path) };
}
