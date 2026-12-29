/**
 * Ansible playbooks: discovery, inspection, syntax check, planning, simulation,
 * execution, retry and cancellation (spec 0110, FR-001 to FR-004).
 *
 * Listing reads only YAML files without calling Ansible. Show, syntax and plan
 * invoke `ansible-playbook` with `--list-tasks`, `--list-tags`, `--list-hosts`
 * or `--syntax-check`, which never connect to managed machines. Execution and
 * simulation stream masked callback events through `streamAnsible`, persist
 * runs to `ansible_runs` in batches (at most every 2 seconds), and always close
 * the history row on exit.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parseDocument } from "yaml";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { AnsibleEvent, AnsibleHostStatus } from "./callback.ts";
import { identityWarnings, validateLimit } from "./connect.ts";
import { isInside, projectPath, readProjectFile } from "./files.ts";
import { holdsSecret } from "./guard.ts";
import {
  createRun,
  finishRun,
  getRun,
  isRunProcessAlive,
  processStartStamp,
  updateRun,
  type AnsibleHostSummary,
  type AnsibleRunRecord,
  type AnsibleRunStatus,
  type AnsibleTerminalStatus,
  type CreateRunInput,
  type HistoryDeps,
} from "./history.ts";
import { EnvironmentFiles, sourceArgs } from "./inventory.ts";
import {
  requireFolder,
  requireProject,
  resolveEnvironment,
  SKIPPED_FOLDERS,
  type AnsibleEnvironment,
  type AnsibleProject,
} from "./projects.ts";
import {
  ansibleFailure,
  failureText,
  looksSecret,
  Masker,
  runAnsible,
  streamAnsible,
  type AnsibleDeps,
  type StreamOutcome,
} from "./run.ts";

/** Default execution timeout: 60 minutes (spec 0110, DEC-006). */
export const DEFAULT_TIMEOUT_SECONDS = 3600;
/** Maximum execution timeout: 24 hours (spec 0110, DEC-006). */
export const MAX_TIMEOUT_SECONDS = 86_400;
/** Minimum interval between batched event writes to SQLite. */
export const HISTORY_FLUSH_INTERVAL_MS = 2000;
/** Internal environment variable used by the service to pass the actor. */
export const ACTOR_ENV_VARIABLE = "SETUPVIBE_OPERATION_ACTOR";

export type PlaybookDeps = AnsibleDeps & HistoryDeps & {
  /** Cancels the execution that the command starts, and no other one. */
  signal?: AbortSignal;
};

export interface PlaySummary {
  name: string | null;
  hosts: string | null;
  importPlaybook?: string;
}

export interface PlaybookListItem {
  file: string;
  plays: PlaySummary[];
  error: string | null;
}

export interface PlaybookTask {
  play: string;
  name: string;
  tags: string[];
}

export interface PlaybookDetail {
  project: string;
  environment: string;
  file: string;
  hosts: string[];
  tasks: PlaybookTask[];
  tags: string[];
  warnings: string[];
}

export interface SyntaxResult {
  project: string;
  file: string;
  valid: boolean;
  line: number | null;
  column: number | null;
  cause: string | null;
}

export interface PlaybookRunOptions {
  limit?: string;
  tags?: string[];
  skipTags?: string[];
  rawVars?: string[];
  vars?: Record<string, string>;
  startAt?: string;
  timeoutSeconds?: number;
  diff?: boolean;
  actor?: string;
}

export interface PlaybookPlan {
  project: string;
  environment: string;
  kind: "run" | "simulate";
  file: string;
  playbookHash: string;
  hosts: string[];
  hostCount: number;
  tasks: PlaybookTask[];
  tags: string[];
  selectedTags: string[];
  skipTags: string[];
  vars: Record<string, string>;
  limit: string | null;
  startAt: string | null;
  timeoutSeconds: number;
  diff: boolean;
  checkModeDisabled: string[];
  warnings: string[];
  parentRunId: string | null;
  playbookChanged: boolean;
  droppedHosts: string[];
  actor: string;
}

export interface ExecutionCallbacks {
  onEvent?: (event: AnsibleEvent) => void;
  signal?: AbortSignal;
  cancelGraceMs?: number;
}

export interface ExecutionResult {
  run: AnsibleRunRecord;
  outcome: StreamOutcome;
  exitCode: ExitCode;
  hosts: Record<string, AnsibleHostSummary>;
  failedHosts: string[];
  stderr: string;
}

export interface CancelResult {
  id: string;
  status: AnsibleRunStatus;
  alreadyFinished: boolean;
  signaled: boolean;
}

/* --------------------------------------------------------------- Validation */

/** Resolves and validates a playbook path inside the real folder of the project. */
export function resolvePlaybookFile(project: AnsibleProject, rawFile: string): { real: string; relative: string } {
  requireFolder(project);
  if (!rawFile || !rawFile.trim()) {
    throw error.usage("Give the playbook file path inside the project.", { field: "file" });
  }
  if (rawFile.startsWith("-")) {
    throw error.usage(`Invalid playbook path "${rawFile}": a file path cannot start with a hyphen.`, { field: "file" });
  }
  const real = projectPath(project.path, rawFile);
  if (!existsSync(real)) {
    throw error.notFound(`Playbook "${rawFile}" was not found in ${project.name}.`, { file: rawFile, project: project.name });
  }
  if (!statSync(real).isFile()) {
    throw error.usage(`"${rawFile}" is not a file.`, { field: "file" });
  }
  const rel = relative(realpathSync(project.path), real).replaceAll("\\", "/");
  return { real, relative: rel };
}

/** Validates one `--tag` or `--skip-tag` value. */
export function validateTag(tag: string, option = "--tag"): string {
  if (!tag || tag.startsWith("-") || !/^[A-Za-z0-9_.:-]+$/.test(tag)) {
    throw error.usage(`Invalid ${option} "${tag}". Use letters, digits, dots, colons, underscores or hyphens, not starting with a hyphen.`, { option });
  }
  return tag;
}

/** Validates `--start-at` task name. */
export function validateStartAt(taskName: string): string {
  if (!taskName.trim() || taskName.startsWith("-") || /[\r\n]/.test(taskName)) {
    throw error.usage(`Invalid --start-at "${taskName}". Give a single-line task name that does not start with a hyphen.`, { option: "--start-at" });
  }
  return taskName;
}

/** Validates `--timeout` in seconds (1..86400). */
export function validateTimeoutSeconds(raw: string | number | undefined): number {
  if (raw === undefined) return DEFAULT_TIMEOUT_SECONDS;
  const text = String(raw).trim();
  if (!/^[1-9]\d*$/.test(text)) {
    throw error.usage(`Invalid --timeout "${raw}". Use a whole number of seconds between 1 and ${MAX_TIMEOUT_SECONDS}.`, { option: "--timeout" });
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < 1 || value > MAX_TIMEOUT_SECONDS) {
    throw error.usage(`Invalid --timeout "${raw}". Use between 1 and ${MAX_TIMEOUT_SECONDS} seconds (24 hours).`, { option: "--timeout" });
  }
  return value;
}

/** Parses repeatable `--var name=value` entries and refuses any secret name or value without repeating it. */
export function parseExtraVars(
  rawVars: readonly string[] | undefined,
  where: { project: string; environment: string },
  deps: AnsibleDeps = {},
): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const entry of rawVars ?? []) {
    const eq = entry.indexOf("=");
    if (eq <= 0) {
      throw error.usage("Invalid --var format. Use --var name=value.", { option: "--var" });
    }
    const name = entry.slice(0, eq);
    const value = entry.slice(eq + 1);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      throw error.usage(`Invalid variable name "${name}" in --var. Use letters, digits and underscores, starting with a letter or underscore.`, { option: "--var" });
    }
    if (looksSecret(name)) {
      throw error.usage(`Variable "${name}" looks like a secret and cannot be passed with --var. Store it encrypted with ansible secret set instead.`, { option: "--var", name });
    }
    if (holdsSecret(value, where, deps)) {
      throw error.usage(`The value of "${name}" looks like or contains a secret and cannot be passed with --var. Store it encrypted with ansible secret set instead.`, { option: "--var", name });
    }
    vars[name] = value;
  }
  return vars;
}

/** Validates an already-parsed map of extra variables (for example from a saved retry run). */
export function validateExtraVarsRecord(
  vars: Record<string, string>,
  where: { project: string; environment: string },
  deps: AnsibleDeps = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(vars)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      throw error.usage(`Invalid variable name "${name}".`, { option: "--var" });
    }
    if (looksSecret(name) || holdsSecret(String(value), where, deps)) {
      throw error.usage(`Variable "${name}" looks like or contains a secret. Store it encrypted with ansible secret set instead.`, { option: "--var", name });
    }
    out[name] = String(value);
  }
  return out;
}

/** Resolves the actor for history rows without exposing a public CLI flag. */
export function resolveActor(explicit: string | undefined, deps: AnsibleDeps = {}): string {
  const fromEnv = (deps.env ?? process.env)[ACTOR_ENV_VARIABLE]?.trim();
  return explicit?.trim() || fromEnv || "cli";
}

/* ---------------------------------------------------------- YAML inspection */

const isPlayObject = (item: unknown): item is Record<string, unknown> =>
  item !== null && typeof item === "object" && !Array.isArray(item) &&
  ("hosts" in item || "import_playbook" in item || "ansible.builtin.import_playbook" in item);

const isCheckModeOff = (value: unknown): boolean =>
  value === false || value === 0 || (typeof value === "string" && /^(false|no|off|0)$/i.test(value.trim()));

function formatHostsField(raw: unknown): string | null {
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw.map(String).join(", ");
  return null;
}

function summarizePlay(play: Record<string, unknown>): PlaySummary {
  const imported = play.import_playbook ?? play["ansible.builtin.import_playbook"];
  if (typeof imported === "string") {
    return { name: typeof play.name === "string" ? play.name : null, hosts: null, importPlaybook: imported };
  }
  return {
    name: typeof play.name === "string" ? play.name : null,
    hosts: formatHostsField(play.hosts),
  };
}

interface StaticInspection {
  plays: PlaySummary[];
  interactiveReason: string | null;
  checkModeDisabled: string[];
}

/** A `pause` with a duration goes on by itself; without one it waits for the keyboard. */
function waitsForKeyboard(task: Record<string, unknown>): boolean {
  if (!("pause" in task) && !("ansible.builtin.pause" in task)) return false;
  const timed = (value: unknown): boolean =>
    typeof value === "string" ? /(?:^|\s)(?:seconds|minutes)=/.test(value)
      : value !== null && typeof value === "object" && ("seconds" in value || "minutes" in value);
  return !timed(task.pause) && !timed(task["ansible.builtin.pause"]) && !timed(task.args);
}

function inspectTaskList(
  tasks: unknown,
  inheritedCheckOff: boolean,
  state: { interactiveReason: string | null; checkModeDisabled: string[] },
): void {
  if (!Array.isArray(tasks)) return;
  for (const raw of tasks) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const task = raw as Record<string, unknown>;
    const label = typeof task.name === "string" && task.name.trim() ? task.name.trim() : "unnamed task";
    if (waitsForKeyboard(task)) {
      state.interactiveReason ??= `Task "${label}" uses pause without a duration, which waits for interactive input. Interactive playbooks are not supported here; pass values with --var or ansible secret.`;
    }
    const taskCheckOff = isCheckModeOff(task.check_mode) || inheritedCheckOff;
    if ("block" in task || "rescue" in task || "always" in task) {
      inspectTaskList(task.block, taskCheckOff, state);
      inspectTaskList(task.rescue, taskCheckOff, state);
      inspectTaskList(task.always, taskCheckOff, state);
    } else if (taskCheckOff) {
      state.checkModeDisabled.push(label);
    }
  }
}

/** Inspects a playbook YAML statically for plays, interactive prompts and check_mode: false tasks. */
export function inspectPlaybookYaml(text: string): StaticInspection {
  const doc = parseDocument(text, { prettyErrors: false, logLevel: "silent" });
  if (doc.errors.length) {
    return { plays: [], interactiveReason: null, checkModeDisabled: [] };
  }
  let data: unknown;
  try {
    data = doc.toJS();
  } catch {
    return { plays: [], interactiveReason: null, checkModeDisabled: [] };
  }
  if (!Array.isArray(data)) {
    return { plays: [], interactiveReason: null, checkModeDisabled: [] };
  }
  const plays: PlaySummary[] = [];
  const state: { interactiveReason: string | null; checkModeDisabled: string[] } = {
    interactiveReason: null,
    checkModeDisabled: [],
  };
  for (const item of data) {
    if (!isPlayObject(item)) continue;
    plays.push(summarizePlay(item));
    if (Array.isArray(item.vars_prompt) && item.vars_prompt.length > 0) {
      state.interactiveReason ??= "This playbook uses vars_prompt, which waits for interactive input. Interactive playbooks are not supported here; pass values with --var or ansible secret.";
    }
    const playCheckOff = isCheckModeOff(item.check_mode);
    for (const key of ["pre_tasks", "tasks", "post_tasks", "handlers"] as const) {
      inspectTaskList(item[key], playCheckOff, state);
    }
  }
  return { plays, interactiveReason: state.interactiveReason, checkModeDisabled: state.checkModeDisabled };
}

/* ----------------------------------------------------- Ansible output parse */

/** Parses `ansible-playbook --list-tasks` output. */
export function parseListTasks(stdout: string): PlaybookTask[] {
  const tasks: PlaybookTask[] = [];
  let currentPlay = "";
  let inTasks = false;
  for (const raw of stdout.split(/\r?\n/)) {
    const playMatch = /^\s*play #\d+\s+\([^)]*\):\s*(.+?)(?:\tTAGS:.*)?$/.exec(raw);
    if (playMatch) {
      currentPlay = playMatch[1]!.trim();
      inTasks = false;
      continue;
    }
    if (/^\s*tasks:\s*$/.test(raw)) {
      inTasks = true;
      continue;
    }
    if (!inTasks) continue;
    const taskMatch = /^\s{4,}(.+?)\tTAGS:\s*\[([^\]]*)\]\s*$/.exec(raw);
    if (taskMatch) {
      const name = taskMatch[1]!.trim();
      const tags = taskMatch[2]!.split(",").map((t) => t.trim()).filter(Boolean);
      tasks.push({ play: currentPlay, name, tags });
    }
  }
  return tasks;
}

/** Parses `ansible-playbook --list-tags` output. */
export function parseListTags(stdout: string): string[] {
  const found = new Set<string>();
  for (const raw of stdout.split(/\r?\n/)) {
    const match = /TASK TAGS:\s*\[([^\]]*)\]/.exec(raw);
    if (!match) continue;
    for (const tag of match[1]!.split(",").map((t) => t.trim()).filter(Boolean)) found.add(tag);
  }
  return [...found].sort();
}

/** Parses `ansible-playbook --list-hosts` and `ansible --list-hosts` output. */
export function parseListHosts(stdout: string): string[] {
  const hosts: string[] = [];
  const seen = new Set<string>();
  let reading = false;
  let hostsIndent = 0;
  for (const raw of stdout.split(/\r?\n/)) {
    const header = /^(\s*)hosts\s*\((\d+)\):\s*$/.exec(raw);
    if (header) {
      reading = Number(header[2]) > 0;
      hostsIndent = header[1]!.length;
      continue;
    }
    if (!reading) continue;
    if (!raw.trim()) {
      reading = false;
      continue;
    }
    const indent = raw.length - raw.trimStart().length;
    if (indent <= hostsIndent) {
      reading = false;
      continue;
    }
    const host = raw.trim();
    if (host && !seen.has(host)) {
      seen.add(host);
      hosts.push(host);
    }
  }
  return hosts;
}

/** Parses file, line, column and cause from `ansible-playbook --syntax-check` failure output. */
export function parseSyntaxError(
  stderr: string,
  stdout: string,
  fallbackFile: string,
  projectRoot: string,
): { file: string; line: number | null; column: number | null; cause: string } {
  const combined = `${stderr}\n${stdout}`;
  let file = fallbackFile;
  let line: number | null = null;
  let column: number | null = null;

  // Ansible 2.19+: `Origin: /path/to/file.yml:7:1`
  const originMatch = /Origin:\s*(.+?):(\d+)(?::(\d+))?\s*$/m.exec(combined);
  // Classic ansible-core: `in "/path/to/file.yml", line 7, column 1`
  const classicMatch = /in\s+["']([^"']+)["'],\s*line\s+(\d+)(?:,\s*column\s+(\d+))?/i.exec(combined);
  const lineOnlyMatch = /\bline\s+(\d+)(?:,\s*column\s+(\d+))?/i.exec(combined);

  const normalizeFile = (rawPath: string): string => {
    const trimmed = rawPath.trim();
    try {
      const rootReal = realpathSync(projectRoot);
      if (isInside(rootReal, trimmed)) return relative(rootReal, trimmed).replaceAll("\\", "/");
    } catch {
      // Ignore if path does not resolve locally.
    }
    const marker = `/${fallbackFile}`;
    if (trimmed.endsWith(marker)) return fallbackFile;
    return trimmed;
  };

  if (originMatch) {
    file = normalizeFile(originMatch[1]!);
    line = Number(originMatch[2]);
    column = originMatch[3] ? Number(originMatch[3]) : null;
  } else if (classicMatch) {
    file = normalizeFile(classicMatch[1]!);
    line = Number(classicMatch[2]);
    column = classicMatch[3] ? Number(classicMatch[3]) : null;
  } else if (lineOnlyMatch) {
    line = Number(lineOnlyMatch[1]);
    column = lineOnlyMatch[2] ? Number(lineOnlyMatch[2]) : null;
  }

  const lines = combined.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const errorLine = lines.find((l) => /^(\[ERROR\]|ERROR!)/i.test(l));
  const cause = (errorLine ?? lines[0] ?? "Syntax check failed.")
    .replace(/^\[ERROR\]:\s*/i, "")
    .replace(/^ERROR!\s*/i, "")
    .trim();

  return { file, line, column, cause };
}

/* ----------------------------------------------------- Host summary builder */

/** Builds per-host summaries from masked callback events, preserving failed task and message. */
export function summarizeHosts(events: readonly AnsibleEvent[]): Record<string, AnsibleHostSummary> {
  const hosts: Record<string, AnsibleHostSummary> = {};
  const ensure = (host: string): AnsibleHostSummary => {
    hosts[host] ??= { ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok", failedTask: null, message: null };
    return hosts[host]!;
  };

  for (const event of events) {
    if (event.type === "host_result") {
      const h = ensure(event.host);
      if (event.status === "ok") h.ok += 1;
      else if (event.status === "changed") {
        h.ok += 1;
        h.changed += 1;
        if (h.status === "ok" || h.status === "skipped") h.status = "changed";
      } else if (event.status === "skipped") {
        h.skipped += 1;
      } else if (event.status === "failed" && !event.ignored) {
        h.failed += 1;
        h.status = "failed";
        h.failedTask = event.task;
        h.message = event.message ?? event.stderr ?? event.stdout ?? "Task failed.";
      } else if (event.status === "unreachable") {
        h.unreachable += 1;
        h.status = "unreachable";
        h.failedTask = event.task;
        h.message = event.message ?? event.stderr ?? "Host unreachable.";
      }
    } else if (event.type === "recap") {
      for (const [host, stats] of Object.entries(event.hosts)) {
        const h = ensure(host);
        h.ok = stats.ok;
        h.changed = stats.changed;
        h.failed = stats.failed;
        h.unreachable = stats.unreachable;
        h.skipped = stats.skipped;
        h.rescued = stats.rescued;
        h.ignored = stats.ignored;
        if (stats.unreachable > 0) h.status = "unreachable";
        else if (stats.failed > 0) h.status = "failed";
        else if (stats.changed > 0) h.status = "changed";
        else if (stats.ok > 0) h.status = "ok";
        else h.status = "skipped";
        // A block with rescue recovered the machine: the failure is not its result.
        if (h.status !== "failed" && h.status !== "unreachable") {
          h.failedTask = null;
          h.message = null;
        }
      }
    }
  }
  return hosts;
}

/** Returns hosts that failed or were unreachable in a summary map. */
export function failedHostsOf(hosts: Record<string, AnsibleHostSummary>): string[] {
  return Object.entries(hosts)
    .filter(([, h]) => h.status === "failed" || h.status === "unreachable" || h.failed > 0 || h.unreachable > 0)
    .map(([name]) => name);
}

/* -------------------------------------------------------- List, Show, Syntax */

const YAML_FILE = /\.ya?ml$/;
const ROOT_NON_PLAYBOOK = /^(hosts|inventory|requirements)\.ya?ml$/;

function insideReal(root: string, path: string): string | undefined {
  try {
    const real = realpathSync(path);
    return isInside(root, real) ? real : undefined;
  } catch {
    return undefined;
  }
}

/** Lists playbooks of a project by reading only its YAML files (never calls Ansible). */
export function listPlaybooks(project: AnsibleProject): { project: string; playbooks: PlaybookListItem[] } {
  requireFolder(project);
  const root = realpathSync(project.path);
  const items: PlaybookListItem[] = [];

  const inspectFile = (relPath: string, inPlaybooksDir: boolean) => {
    const full = join(root, relPath);
    if (!insideReal(root, full)) return;
    let text: string;
    try {
      text = readFileSync(full, "utf8");
    } catch {
      return;
    }
    const doc = parseDocument(text, { prettyErrors: false, logLevel: "silent" });
    if (doc.errors.length > 0) {
      if (inPlaybooksDir || !ROOT_NON_PLAYBOOK.test(relPath)) {
        items.push({ file: relPath, plays: [], error: doc.errors[0]!.message });
      }
      return;
    }
    let data: unknown;
    try {
      data = doc.toJS();
    } catch (e) {
      if (inPlaybooksDir || !ROOT_NON_PLAYBOOK.test(relPath)) {
        items.push({ file: relPath, plays: [], error: e instanceof Error ? e.message : String(e) });
      }
      return;
    }
    if (!Array.isArray(data) || !data.some(isPlayObject)) return;
    const plays = data.filter(isPlayObject).map(summarizePlay);
    items.push({ file: relPath, plays, error: null });
  };

  const visit = (folder: string, depth: number, inPlaybooksDir: boolean) => {
    for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const rel = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (folder && depth > 0 && !SKIPPED_FOLDERS.has(entry.name) && !/^(group_vars|host_vars|vars|roles|tasks|templates|files)$/.test(entry.name)) {
          visit(rel, depth - 1, inPlaybooksDir);
        }
      } else if (YAML_FILE.test(entry.name)) {
        inspectFile(rel, inPlaybooksDir);
      }
    }
  };

  visit("", 0, false);
  const playbooksDir = insideReal(root, join(root, "playbooks"));
  if (playbooksDir && statSync(playbooksDir).isDirectory()) {
    visit("playbooks", 3, true);
  }
  return { project: project.name, playbooks: items };
}

function commonPlaybookArgs(
  environment: AnsibleEnvironment,
  options: { limit?: string; tags?: string[]; skipTags?: string[]; vars?: Record<string, string> },
): string[] {
  const args = [...sourceArgs(environment)];
  if (options.limit) args.push(`--limit=${options.limit}`);
  if (options.tags?.length) args.push("--tags", options.tags.join(","));
  if (options.skipTags?.length) args.push("--skip-tags", options.skipTags.join(","));
  if (options.vars && Object.keys(options.vars).length > 0) args.push("--extra-vars", JSON.stringify(options.vars));
  return args;
}

/** Shows tasks in order, tags and reached hosts using `--list-tasks`, `--list-tags` and `--list-hosts`. */
export async function showPlaybook(
  project: AnsibleProject,
  environment: AnsibleEnvironment,
  rawFile: string,
  deps: PlaybookDeps = {},
): Promise<PlaybookDetail> {
  const { relative: file } = resolvePlaybookFile(project, rawFile);
  const files = new EnvironmentFiles(project, environment);
  const target = { project: project.name, path: project.path, environment: environment.name };
  const base = sourceArgs(environment);

  const [hostsRes, tasksRes, tagsRes] = await Promise.all([
    runAnsible("ansible-playbook", [...base, "--list-hosts", file], target, { masker: files.masker }, deps),
    runAnsible("ansible-playbook", [...base, "--list-tasks", file], target, { masker: files.masker }, deps),
    runAnsible("ansible-playbook", [...base, "--list-tags", file], target, { masker: files.masker }, deps),
  ]);

  if (hostsRes.code !== 0) throw ansibleFailure(`Could not list hosts for ${file}`, hostsRes);
  if (tasksRes.code !== 0) throw ansibleFailure(`Could not list tasks for ${file}`, tasksRes);
  if (tagsRes.code !== 0) throw ansibleFailure(`Could not list tags for ${file}`, tagsRes);

  return {
    project: project.name,
    environment: environment.name,
    file,
    hosts: parseListHosts(hostsRes.stdout),
    tasks: parseListTasks(tasksRes.stdout),
    tags: parseListTags(tagsRes.stdout),
    warnings: identityWarnings(project, [files]).map((w) => w.message),
  };
}

/** Checks playbook syntax via `ansible-playbook --syntax-check`, never connecting to managed hosts. */
export async function checkPlaybookSyntax(
  project: AnsibleProject,
  environment: AnsibleEnvironment | undefined,
  rawFile: string,
  deps: PlaybookDeps = {},
): Promise<SyntaxResult> {
  const { relative: file } = resolvePlaybookFile(project, rawFile);
  const masker = environment ? new EnvironmentFiles(project, environment).masker : new Masker();
  const invArgs = environment ? sourceArgs(environment) : [];
  const res = await runAnsible(
    "ansible-playbook",
    [...invArgs, "--syntax-check", file],
    { project: project.name, path: project.path, ...(environment ? { environment: environment.name } : {}) },
    { masker },
    deps,
  );
  if (res.code === 0) {
    return { project: project.name, file, valid: true, line: null, column: null, cause: null };
  }
  const parsed = parseSyntaxError(res.stderr, res.stdout, file, project.path);
  return { project: project.name, file: parsed.file, valid: false, line: parsed.line, column: parsed.column, cause: parsed.cause };
}

/* ---------------------------------------------------------- Plan & Execute */

const hashOf = (text: string): string => createHash("sha256").update(text).digest("hex");

/** Builds the execution or simulation plan without connecting to any host. */
export async function planPlaybook(
  project: AnsibleProject,
  environment: AnsibleEnvironment,
  rawFile: string,
  kind: "run" | "simulate",
  options: PlaybookRunOptions = {},
  deps: PlaybookDeps = {},
): Promise<PlaybookPlan> {
  const { relative: file } = resolvePlaybookFile(project, rawFile);
  const limit = options.limit !== undefined ? validateLimit(options.limit) : undefined;
  const selectedTags = (options.tags ?? []).map((t) => validateTag(t, "--tag"));
  const skipTags = (options.skipTags ?? []).map((t) => validateTag(t, "--skip-tag"));
  const startAt = options.startAt !== undefined ? validateStartAt(options.startAt) : undefined;
  const timeoutSeconds = validateTimeoutSeconds(options.timeoutSeconds);
  const where = { project: project.name, environment: environment.name };
  const vars = options.vars
    ? validateExtraVarsRecord(options.vars, where, deps)
    : parseExtraVars(options.rawVars, where, deps);

  const text = readProjectFile(project.path, file) ?? "";
  const playbookHash = hashOf(text);
  const inspection = inspectPlaybookYaml(text);
  if (inspection.interactiveReason) {
    throw error.usage(inspection.interactiveReason, { file, reason: "interactive-playbook" });
  }

  const files = new EnvironmentFiles(project, environment);
  const target = { project: project.name, path: project.path, environment: environment.name };
  const common = commonPlaybookArgs(environment, { limit, tags: selectedTags, skipTags, vars });

  const [hostsRes, tasksRes, tagsRes] = await Promise.all([
    runAnsible("ansible-playbook", [...common, "--list-hosts", file], target, { masker: files.masker }, deps),
    runAnsible("ansible-playbook", [...common, "--list-tasks", file], target, { masker: files.masker }, deps),
    runAnsible("ansible-playbook", [...common, "--list-tags", file], target, { masker: files.masker }, deps),
  ]);

  if (hostsRes.code !== 0) {
    if (/no hosts matched|could not match supplied host pattern/i.test(`${hostsRes.stderr}\n${hostsRes.stdout}`)) {
      throw error.notFound(limit ? `No machine of ${environment.name} matches "${limit}".` : `No machine of ${environment.name} is targeted by ${file}.`, { reason: "no-hosts", limit: limit ?? null });
    }
    throw ansibleFailure(`Could not plan ${file}`, hostsRes);
  }
  const hosts = parseListHosts(hostsRes.stdout);
  if (!hosts.length) {
    throw error.notFound(limit ? `No machine of ${environment.name} matches "${limit}".` : `No machine of ${environment.name} is targeted by ${file}.`, { reason: "no-hosts", limit: limit ?? null });
  }
  if (tasksRes.code !== 0) throw ansibleFailure(`Could not list tasks for ${file}`, tasksRes);
  if (tagsRes.code !== 0) throw ansibleFailure(`Could not list tags for ${file}`, tagsRes);

  const warnings: string[] = [];
  if (inspection.checkModeDisabled.length > 0) {
    warnings.push(`Tasks with check_mode disabled (${inspection.checkModeDisabled.join(", ")}): simulation will still execute them.`);
  }
  for (const w of identityWarnings(project, [files])) warnings.push(w.message);

  return {
    project: project.name,
    environment: environment.name,
    kind,
    file,
    playbookHash,
    hosts,
    hostCount: hosts.length,
    tasks: parseListTasks(tasksRes.stdout),
    tags: parseListTags(tagsRes.stdout),
    selectedTags,
    skipTags,
    vars,
    limit: limit ?? null,
    startAt: startAt ?? null,
    timeoutSeconds,
    diff: kind === "simulate" ? true : Boolean(options.diff),
    checkModeDisabled: inspection.checkModeDisabled,
    warnings,
    parentRunId: null,
    playbookChanged: false,
    droppedHosts: [],
    actor: resolveActor(options.actor, deps),
  };
}

/** Plans a retry of a previous playbook run, targeting only its failed or unreachable hosts. */
export async function planRetry(
  runId: string,
  options: { timeoutSeconds?: number; actor?: string } = {},
  deps: PlaybookDeps = {},
): Promise<PlaybookPlan> {
  const source = getRun(runId, deps);
  if (!source) {
    throw error.notFound(`No Ansible execution "${runId}" found in history.`, { id: runId });
  }
  if (source.kind === "adhoc") {
    throw error.usage("Retry is only available for playbook runs and simulations, not ad-hoc commands.", { id: runId });
  }

  const failed = failedHostsOf(source.hosts);
  if (failed.length === 0 && source.status !== "interrupted") {
    throw error.usage(`Execution ${source.id} has no failed or unreachable machines to retry.`, { id: source.id, reason: "no-failures" });
  }

  const project = requireProject(source.project, deps);
  const environment = resolveEnvironment(project, source.environment);
  const saved = source.options as {
    limit?: string | null;
    tags?: string[];
    skipTags?: string[];
    vars?: Record<string, string>;
    startAt?: string | null;
    diff?: boolean;
    timeoutSeconds?: number;
  };

  // Discover which hosts currently exist in the playbook/inventory before narrowing to failed hosts.
  const files = new EnvironmentFiles(project, environment);
  const { relative: file } = resolvePlaybookFile(project, source.target);
  const fullHostsRes = await runAnsible(
    "ansible-playbook",
    [...sourceArgs(environment), "--list-hosts", file],
    { project: project.name, path: project.path, environment: environment.name },
    { masker: files.masker },
    deps,
  );
  const availableHosts = new Set(fullHostsRes.code === 0 ? parseListHosts(fullHostsRes.stdout) : [...files.hosts]);

  let limit: string | undefined;
  const droppedHosts: string[] = [];
  if (failed.length > 0) {
    const remaining: string[] = [];
    for (const host of failed) {
      if (availableHosts.has(host)) remaining.push(host);
      else droppedHosts.push(host);
    }
    if (remaining.length === 0) {
      throw error.notFound(`None of the failed machines (${droppedHosts.join(", ")}) exist in ${environment.name} anymore.`, { id: source.id, droppedHosts });
    }
    limit = remaining.join(",");
  } else {
    limit = saved.limit ?? undefined;
  }

  const plan = await planPlaybook(
    project,
    environment,
    source.target,
    source.kind,
    {
      limit,
      tags: saved.tags,
      skipTags: saved.skipTags,
      vars: saved.vars,
      startAt: saved.startAt ?? undefined,
      diff: saved.diff,
      timeoutSeconds: options.timeoutSeconds ?? saved.timeoutSeconds,
      actor: options.actor,
    },
    deps,
  );

  const extraWarnings: string[] = [];
  const playbookChanged = source.playbookHash !== null && source.playbookHash !== plan.playbookHash;
  if (playbookChanged) {
    extraWarnings.push(`The playbook ${plan.file} changed since execution ${source.id}.`);
  }
  if (droppedHosts.length > 0) {
    extraWarnings.push(`Left out because no longer in the inventory: ${droppedHosts.join(", ")}.`);
  }

  return {
    ...plan,
    parentRunId: source.id,
    playbookChanged,
    droppedHosts,
    warnings: [...extraWarnings, ...plan.warnings],
  };
}

export interface RecordedCall {
  program: "ansible" | "ansible-playbook";
  args: string[];
  project: AnsibleProject;
  environment: AnsibleEnvironment;
  masker: Masker;
  timeoutSeconds: number;
  /** What the history row says about this execution. */
  row: Pick<CreateRunInput, "kind" | "target" | "playbookHash" | "options" | "actor" | "parentRunId">;
}

/**
 * Runs one Ansible program and records it in `ansible_runs`: events go in
 * batches, at most every 2 seconds, and the row is always closed.
 */
export async function executeRecorded(call: RecordedCall, callbacks: ExecutionCallbacks, deps: PlaybookDeps): Promise<ExecutionResult> {
  const run = createRun(
    { ...call.row, project: call.project.name, environment: call.environment.name, pid: process.pid, processStartedAt: processStartStamp(process.pid) },
    deps,
  );
  let pending: AnsibleEvent[] = [];
  const allEvents: AnsibleEvent[] = [];
  let lastFlushAt = Date.now();
  let finished = false;

  const flushPending = () => {
    if (!pending.length) return;
    const batch = pending;
    pending = [];
    lastFlushAt = Date.now();
    updateRun(run.id, { appendEvents: batch, hosts: summarizeHosts(allEvents) }, deps);
  };

  try {
    const stream = await streamAnsible(
      call.program,
      call.args,
      { project: call.project.name, path: call.project.path, environment: call.environment.name },
      {
        masker: call.masker,
        timeoutMs: call.timeoutSeconds * 1000,
        signal: callbacks.signal,
        cancelGraceMs: callbacks.cancelGraceMs,
        onEvent: (event) => {
          allEvents.push(event);
          pending.push(event);
          callbacks.onEvent?.(event);
          if (Date.now() - lastFlushAt >= HISTORY_FLUSH_INTERVAL_MS) {
            flushPending();
          }
        },
      },
      deps,
    );

    const hosts = summarizeHosts(stream.events);
    const failedHosts = failedHostsOf(hosts);
    let status: AnsibleTerminalStatus;
    let exitCode: ExitCode;
    if (stream.outcome === "cancelled") {
      status = "cancelled";
      exitCode = ExitCode.INTERRUPTED;
    } else if (stream.outcome === "timed_out") {
      status = "timed_out";
      exitCode = ExitCode.NETWORK_OR_API;
    } else if (stream.code !== 0 || failedHosts.length > 0) {
      status = "failed";
      exitCode = ExitCode.NETWORK_OR_API;
    } else {
      status = "succeeded";
      exitCode = ExitCode.SUCCESS;
    }

    const remaining = pending;
    pending = [];
    const closed = finishRun(run.id, { status, exitCode, hosts, appendEvents: remaining }, deps)!;
    finished = true;
    return { run: closed, outcome: stream.outcome, exitCode, hosts, failedHosts, stderr: stream.stderr };
  } catch (err) {
    if (!finished) {
      const remaining = pending;
      pending = [];
      finishRun(
        run.id,
        { status: "failed", exitCode: ExitCode.GENERIC_ERROR, hosts: summarizeHosts(allEvents), appendEvents: remaining },
        deps,
      );
      finished = true;
    }
    throw err;
  }
}

/** Runs a planned playbook or simulation, refusing a file that changed after the plan was read. */
export async function executePlaybook(
  plan: PlaybookPlan,
  callbacks: ExecutionCallbacks = {},
  deps: PlaybookDeps = {},
): Promise<ExecutionResult> {
  const project = requireProject(plan.project, deps);
  const environment = resolveEnvironment(project, plan.environment);
  const files = new EnvironmentFiles(project, environment);

  if (hashOf(readProjectFile(project.path, plan.file) ?? "") !== plan.playbookHash) {
    throw error.usage(`${plan.file} changed after the plan was read. Read the plan again and confirm it.`, { file: plan.file, reason: "playbook-changed" });
  }

  const args: string[] = [...sourceArgs(environment)];
  if (plan.kind === "simulate") args.push("--check", "--diff");
  else if (plan.diff) args.push("--diff");
  if (plan.limit) args.push(`--limit=${plan.limit}`);
  if (plan.selectedTags.length) args.push("--tags", plan.selectedTags.join(","));
  if (plan.skipTags.length) args.push("--skip-tags", plan.skipTags.join(","));
  if (plan.startAt) args.push("--start-at-task", plan.startAt);
  if (Object.keys(plan.vars).length > 0) args.push("--extra-vars", JSON.stringify(plan.vars));
  args.push(plan.file);

  return executeRecorded(
    {
      program: "ansible-playbook",
      args,
      project,
      environment,
      masker: files.masker,
      timeoutSeconds: plan.timeoutSeconds,
      row: {
        kind: plan.kind,
        target: plan.file,
        playbookHash: plan.playbookHash,
        options: {
          limit: plan.limit,
          tags: plan.selectedTags,
          skipTags: plan.skipTags,
          vars: plan.vars,
          startAt: plan.startAt,
          timeoutSeconds: plan.timeoutSeconds,
          diff: plan.diff,
        },
        actor: plan.actor,
        parentRunId: plan.parentRunId,
      },
    },
    callbacks,
    deps,
  );
}

/* ------------------------------------------------------------------- Cancel */

/**
 * Cancels an active execution on this machine after verifying both its PID and
 * process start stamp. Never signals an unrelated or already-finished process.
 */
export async function cancelPlaybookRun(runId: string, deps: PlaybookDeps = {}): Promise<CancelResult> {
  const run = getRun(runId, deps);
  if (!run) {
    throw error.notFound(`No Ansible execution "${runId}" found in history.`, { id: runId });
  }
  if (run.status !== "running") {
    return { id: run.id, status: run.status, alreadyFinished: true, signaled: false };
  }
  const aliveCheck = deps.processAlive ?? isRunProcessAlive;
  if (run.pid === null || !aliveCheck(run.pid, run.processStartedAt)) {
    const refreshed = getRun(run.id, deps) ?? run;
    return { id: run.id, status: refreshed.status, alreadyFinished: true, signaled: false };
  }

  const sendSignal = deps.signalProcess ?? ((pid: number, sig: NodeJS.Signals) => { process.kill(pid, sig); });
  try {
    sendSignal(run.pid, "SIGINT");
  } catch (err: unknown) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "ESRCH") {
      const refreshed = getRun(run.id, deps) ?? run;
      return { id: run.id, status: refreshed.status, alreadyFinished: true, signaled: false };
    }
    throw err;
  }

  const deadline = Date.now() + (deps.cancelWaitMs ?? 5000);
  let latest = getRun(run.id, deps) ?? run;
  while (latest.status === "running" && Date.now() < deadline) {
    await Bun.sleep(100);
    latest = getRun(run.id, deps) ?? latest;
  }

  return { id: run.id, status: latest.status, alreadyFinished: false, signaled: true };
}
