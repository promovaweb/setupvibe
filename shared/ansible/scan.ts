/**
 * Search of open passwords in the files of a project (spec 0109, FR-006).
 *
 * A value is found by the name of its variable, by its format (private key,
 * known token, URL with a password) or because it is the open copy of an
 * encrypted one. The value never leaves here: a finding has only the place and
 * the reason. The history of Git is read and compared in memory, as a value in
 * the arguments of `git log -S` could be seen by any process.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { EnvironmentFiles, MAX_FILE_BYTES, ofOwn, projectFiles } from "./inventory.ts";
import { readEnvironments, requireFolder, type AnsibleProject } from "./projects.ts";
import { isVaultText, looksSecret, MASK, Masker, runGit, type AnsibleDeps } from "./run.ts";
import { yamlLeaves } from "./source-yaml.ts";

/** `name` of the variable, `copy` of an encrypted value, or the format of the value. */
export type FindingReason = "name" | "private-key" | "token" | "url" | "copy";

export interface Finding {
  file: string;
  line: number;
  /** Variable or option, null for a value with no name, such as a key file. */
  name: string | null;
  reason: FindingReason;
  /** Always the mask. */
  value: typeof MASK;
  /** Environment of the file, null when it is of the whole project. */
  environment: string | null;
  /** True when this value is in the history of Git, null without a repository. */
  inGit: boolean | null;
  /** Command that moves it to the vault, null when it has to be done by hand. */
  fix: string | null;
}

export interface ScanResult {
  project: string;
  findings: Finding[];
  /** What could not be read. */
  warnings: string[];
}

const PRIVATE_KEY = /-----BEGIN (?!ENCRYPTED )[A-Z ]*PRIVATE KEY( BLOCK)?-----/;
const TOKEN = /(?<![\w-])(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|xox[abeoprs]-[\w-]{10,}|A(KIA|SIA)[0-9A-Z]{16}|[rs]k_live_\w{16,}|sk-[\w-]{20,}|AIza[\w-]{35}|npm_[A-Za-z0-9]{36}|hf_[A-Za-z0-9]{30,}|dop_v1_[0-9a-f]{64}|tskey-[\w-]{16,}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})(?![\w-])/;
const URL_PASSWORD = /[a-z][a-z0-9+.-]*:\/\/[^\s/:@"'{}<>$]*:([^\s/@"'{}<>$]+)@/i;

/** Settings about a password whose name also has the word. */
const ABOUT = /(^|_)(update|require|required|encryption|hash|hashing|algorithm|authentication|auth_method|prompt|store|backend|manager|driver|version|count|size|state|format|scheme|prefix|suffix|header|endpoint|host|port|lock|reset|generate|mode|key_name|env)(_|$)/;
/** Words that say how a module works, and never a password. */
const WORD = /^(true|false|yes|no|on|off|none|null|present|absent|always|on_create|omit|default)$/i;

function isSecretName(name: string, path: string): boolean {
  const clean = name.replaceAll("-", "_").toLowerCase();
  // `vault_addr` is a setting of HashiCorp Vault; in vault.yml everything should be encrypted.
  const bare = /^vault\.ya?ml$/.test(basename(path)) ? name : clean.replace(/^vault_/, "");
  return looksSecret(bare) && !ABOUT.test(clean) && !/^(secrets|credentials)$/.test(clean);
}

/** True for what is no value: empty, a reference, an example to fill in, or a path. */
const isNoValue = (value: string) => !value.trim() || /\{\{|\{%/.test(value) || /^(<.*>|\[.*\]|[*!x.]+|\(secret\)|\$\{?\w+\}?|\$\(.*\))$/i.test(value.trim()) || WORD.test(value.trim()) || /^(~|\.{1,2})?\/[\w./-]+$/.test(value);

/** Reason by the format of a value. */
export function formatOf(value: string): FindingReason | undefined {
  return PRIVATE_KEY.test(value) ? "private-key" : TOKEN.test(value) ? "token" : URL_PASSWORD.test(value) ? "url" : undefined;
}

interface Hit {
  line: number;
  name: string | null;
  reason: FindingReason;
  value: string;
  keyed: boolean;
}

const YAML = /\.(ya?ml|json)$/;
const SETTINGS = /\.(ini|cfg|conf|env|properties|toml|j2)$|(^|\/)\.env[\w.]*$/;

/** Open values of one file. */
export function scanText(text: string, path: string, settings: boolean, vaulted: Masker): Hit[] {
  const hits = new Map<number, Hit>();
  const covered = new Set<number>();
  const judge = (name: string | null, value: string): FindingReason | undefined => {
    if (name !== null && isSecretName(name, path) && !isNoValue(value)) return PRIVATE_KEY.test(value) ? "private-key" : "name";
    return formatOf(value) ?? (vaulted.text(value) !== value ? "copy" : undefined);
  };
  let structured = false;
  if (YAML.test(path)) {
    try {
      for (const leaf of yamlLeaves(text, path)) {
        const reason = judge(leaf.name || null, leaf.source);
        const rows = leaf.source.split("\n").length;
        if (!reason) continue;
        for (let i = 0; i <= rows; i++) covered.add(leaf.line + (rows > 1 || i === 0 ? i : 0));
        if (!hits.has(leaf.line)) hits.set(leaf.line, { line: leaf.line, name: leaf.name || null, reason, value: leaf.source, keyed: leaf.keyed });
      }
      structured = true;
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
    }
  }
  text.split(/\r?\n/).forEach((line, i) => {
    const at = i + 1;
    if (covered.has(at) || hits.has(at)) return;
    if (!structured && settings && !/^\s*[#;]/.test(line)) {
      for (const [, name, raw] of line.matchAll(/([A-Za-z_][\w.-]*)["']?\s*[:=]\s*("[^"]*"|'[^']*'|[^\s,;]+)/g)) {
        const value = raw!.replace(/^(["'])(.*)\1$/, "$2");
        const reason = judge(name!, value);
        if (reason) return void hits.set(at, { line: at, name: name!, reason, value, keyed: true });
      }
    }
    const reason = formatOf(line);
    if (reason) hits.set(at, { line: at, name: null, reason, value: line.trim(), keyed: false });
    // The lines of a key are part of the same finding.
    if (reason === "private-key") for (let k = i + 1, rows = text.split(/\r?\n/); k < rows.length && !/-----END/.test(rows[k - 1]!); k++) covered.add(k + 1);
  });
  return [...hits.values()].sort((a, b) => a.line - b.line);
}

/* ----------------------------------------------------------------- History */

/** Every version of a file that Git has, as one text that must not be shown. Null outside a repository. */
export async function historyOf(root: string, path: string, deps: AnsibleDeps): Promise<string | null> {
  if ((await runGit(root, ["rev-parse", "--is-inside-work-tree"], deps))?.trim() !== "true") return null;
  return runGit(root, ["log", "--all", "-p", "--format=", "--no-color", "--no-ext-diff", "--no-textconv", "--", path], deps);
}

/** Whether a value of a file already went into Git. The value is compared here and goes to no program. */
export function inHistory(history: string | null, name: string | null, value: string): boolean | null {
  if (history === null) return null;
  // A text of many lines has a mark before each one: the longest line tells it apart.
  const part = value.split(/\r?\n/).sort((a, b) => b.length - a.length)[0]!;
  const forms = [part, JSON.stringify(part).slice(1, -1), part.replaceAll("'", "''")];
  const has = (text: string) => forms.some((form) => text.includes(form));
  // A short value could be part of any word: only the line of its variable counts.
  return part.length >= 6 || name === null ? has(history) : history.split("\n").some((line) => line.includes(name) && has(line));
}

/* -------------------------------------------------------------------- Scan */

/** Looks for open secrets in every file of a project. */
export async function scanProject(project: AnsibleProject, deps: AnsibleDeps = {}): Promise<ScanResult> {
  requireFolder(project);
  const environments = readEnvironments(project.path).environments;
  const warnings: string[] = [];
  let vaulted = new Masker();
  const settings = new Set<string>();
  for (const environment of environments) {
    try {
      const files = new EnvironmentFiles(project, environment);
      // Any environment learns what the keys of all of them open.
      vaulted = files.vaulted;
      for (const s of files.sources) if (s.format === "ini") settings.add(s.path);
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      warnings.push(e.message);
    }
  }
  const findings: Finding[] = [];
  for (const path of projectFiles(project.path)) {
    const real = join(project.path, path);
    let bytes: Buffer;
    try {
      if (!existsSync(real) || statSync(real).size > MAX_FILE_BYTES) continue;
      bytes = readFileSync(real);
    } catch {
      warnings.push(`${path} could not be read.`);
      continue;
    }
    if (bytes.subarray(0, 8000).includes(0)) continue;
    const text = bytes.toString("utf8");
    if (isVaultText(text)) continue;
    const own = environments.length > 1 ? environments.find((e) => ofOwn(path, e, environments)) : environments[0];
    const hits = scanText(text, path, settings.has(path) || SETTINGS.test(path), vaulted);
    const history = hits.length ? await historyOf(project.path, path, deps) : null;
    for (const hit of hits) {
      const movable = hit.keyed && hit.name !== null && environments.length > 0 && (YAML.test(path) || settings.has(path));
      const repeated = hits.filter((h) => h.name === hit.name).length > 1;
      findings.push({
        file: path, line: hit.line, name: hit.name, reason: hit.reason, value: MASK, environment: own?.name ?? null,
        inGit: inHistory(history, hit.name, hit.value),
        fix: movable ? `${manifest.bin} ${manifest.edition} ansible secret protect ${/^[\w.-]+$/.test(hit.name!) ? hit.name : JSON.stringify(hit.name)} --file ${extname(path) && !/\s/.test(path) ? path : JSON.stringify(path)}${repeated ? ` --line ${hit.line}` : ""} --project ${project.name} --env ${own?.name ?? "<environment>"}` : null,
      });
    }
  }
  return { project: project.name, findings, warnings };
}
