/**
 * Data of the Ansible screen and of its Home card (spec 0109, FR-011).
 *
 * Reads go to `shared/ansible/`, the functions the commands use. Changes run
 * the registered `ansible` command itself, with the same plan (`--dry-run`),
 * digest, confirmation options and run log as the CLI. A value, a key or a
 * phrase goes in by what the command reads as standard input, never as an
 * argument, and is not kept here.
 *
 * `ansibleTuiDeps` replaces the database, the programs and the clock in the
 * tests. Nothing here draws.
 */
import { diagnose, type DoctorCheck } from "../ansible/connect.ts";
import { getRun, listRuns, type AnsibleRunRecord, type AnsibleRunSummary } from "../ansible/history.ts";
import { EnvironmentFiles, readInventory, type EnvironmentInventory, type InventoryHostDetail, type InventoryVariable } from "../ansible/inventory.ts";
import { listKeys, type KeyRow } from "../ansible/keys.ts";
import { ACTOR_ENV_VARIABLE, listPlaybooks, showPlaybook, type PlaybookDeps, type PlaybookDetail, type PlaybookListItem } from "../ansible/playbooks.ts";
import { listProjects, projectExists, readEnvironments, requireProject, resolveEnvironment, type AnsibleEnvironment, type AnsibleProject } from "../ansible/projects.ts";
import { MASK } from "../ansible/run.ts";
import { scanProject, type Finding } from "../ansible/scan.ts";
import { listSecrets, type SecretList } from "../ansible/secrets.ts";
import { createAnsibleCommand } from "../commands/ansible.ts";
import { AppError } from "../core/app/errors.ts";
import { exitCodeName } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Command, Options, Result } from "../core/cli/registry.ts";
import { homedir } from "../system/home.ts";
import { clean } from "./virtual-details.ts";

/** Way to the machine, replaceable in tests. */
export const ansibleTuiDeps: PlaybookDeps = {};

export interface Failure {
  /** `reason` of the refusal, or the name of the exit code (`credentials`, `usage`). */
  kind: string;
  message: string;
  /** How to install what is missing: `program`, which is Ansible or its lint. */
  install?: string;
  program?: string;
  /** Field that was refused. */
  field?: string;
  /** What an installation that failed had already brought, and what it did not. */
  added?: string[];
  missing?: string[];
}

/** A command that ended with an error and still has something to show. */
export class CommandFailure extends Error {
  constructor(readonly failure: Failure) { super(failure.message); }
}

export function failureOf(e: unknown): Failure {
  if (e instanceof CommandFailure) return { ...e.failure, message: clean(e.failure.message) };
  const message = clean(e instanceof Error ? e.message : String(e));
  if (!(e instanceof AppError)) return { kind: "other", message };
  const { reason, install, program, field } = (e.details ?? {}) as { reason?: unknown; install?: unknown; program?: unknown; field?: unknown };
  if (typeof install === "string") return { kind: "missing", message, install, ...(typeof program === "string" ? { program } : {}) };
  return { kind: typeof reason === "string" ? reason : exitCodeName(e.code).toLowerCase(), message, ...(typeof field === "string" ? { field } : {}) };
}

/** A path as a person writes it: the home folder is `~`. */
export function shortPath(path: string): string {
  const home = homedir();
  return path === home ? "~" : path.startsWith(home) && /^[\\/]/.test(path.slice(home.length)) ? `~${path.slice(home.length).replaceAll("\\", "/")}` : path;
}

/* ---------------------------------------------------------------- Projects */

export interface ProjectView {
  project: AnsibleProject;
  /** False when the folder is gone. */
  exists: boolean;
  environments: AnsibleEnvironment[];
  keys: KeyRow[];
  failure?: Failure;
}

function viewOf(project: AnsibleProject): ProjectView {
  const base = { project, exists: projectExists(project), environments: [], keys: [] };
  if (!base.exists) return base;
  try {
    return { ...base, environments: readEnvironments(project.path).environments, keys: listKeys(project) };
  } catch (e) {
    return { ...base, failure: failureOf(e) };
  }
}

/** The registered projects with their environments and keys, from the files alone: no program runs. */
export const readProjects = (): ProjectView[] => listProjects(ansibleTuiDeps).map(viewOf);

/** What an environment without a working key needs: a new one only while nothing is encrypted. */
export type KeyNeed = "none" | "new" | "missing" | "wrong" | "pending";
export function keyNeed(row: Pick<KeyRow, "state" | "stored" | "rotationPending"> | undefined): KeyNeed {
  if (!row) return "none";
  if (row.rotationPending) return "pending";
  if (row.state === "wrong" || row.state === "missing") return row.state;
  return row.stored ? "none" : "new";
}
export const keyOf = (view: ProjectView | undefined, environment: string | undefined) => view?.keys.find((row) => row.environment === environment);

/* ------------------------------------------------------------------- Parts */

export interface FlatGroup {
  name: string;
  depth: number;
  /** Machines written directly in it. */
  hosts: string[];
  /** Machines under it, those of its groups included. */
  total: number;
  variables: InventoryVariable[];
}

/** Where something can be: the groups and the machines written in the files. */
export interface Places { groups: string[]; hosts: string[] }
const placesOf = (files: EnvironmentFiles): Places => {
  const names = (kind: "group" | "host") => files.scopes().filter((one) => one.kind === kind && one.name !== "all" && one.name !== "ungrouped").map((one) => one.name);
  return { groups: names("group"), hosts: names("host") };
};

export interface MachinesRead {
  inventory: EnvironmentInventory;
  groups: FlatGroup[];
  hosts: InventoryHostDetail[];
  /** Variables that every machine has. */
  everywhere: InventoryVariable[];
  /** Groups where each machine is written, which is what an edit changes. */
  direct: Record<string, string[]>;
  /** Open variables written for each group and machine itself, which are the ones that can be taken out of it. */
  own: Record<string, InventoryVariable[]>;
  places: Places;
}

function target(project: string, environment: string) {
  const found = requireProject(project, ansibleTuiDeps);
  return { project: found, environment: resolveEnvironment(found, environment) };
}

export async function readMachines(project: string, environment: string): Promise<MachinesRead> {
  const at = target(project, environment);
  const { inventory, files, host } = await readInventory(at.project, at.environment, ansibleTuiDeps);
  /** Variables of a group or machine as its files have them, without any secret. */
  const variables = (name: string, kind: "group" | "host" = "group"): InventoryVariable[] => files.definitions(kind, name).map((v) => {
    const value = v.encrypted ? MASK : files.masker.value(v.value, v.name);
    return { name: v.name, value, secret: value === MASK, file: v.file, line: v.line };
  });
  const places = placesOf(files);
  const open = (kind: "group" | "host", name: string) => variables(name, kind).filter((one) => !one.secret);
  const flat = (groups: EnvironmentInventory["groups"], depth: number): FlatGroup[] => groups.flatMap((group) => {
    const inside = flat(group.children, depth + 1);
    const every = (one: typeof group): string[] => [...one.hosts, ...one.children.flatMap(every)];
    return [{ name: group.name, depth, hosts: group.hosts, total: new Set(every(group)).size, variables: variables(group.name) }, ...inside];
  });
  return {
    inventory,
    groups: flat(inventory.groups, 0),
    hosts: inventory.hosts.map(({ name }) => host(name)!),
    everywhere: variables("all"),
    places,
    own: Object.fromEntries([...["all", ...places.groups].map((name) => [`group:${name}`, open("group", name)]), ...places.hosts.map((name) => [`host:${name}`, open("host", name)])]),
    direct: Object.fromEntries(inventory.hosts.map(({ name }) => [name, [...files.groups].filter(([group, node]) => group !== "all" && group !== "ungrouped" && node.hosts.has(name)).map(([group]) => group)])),
  };
}

/** Groups and machines a playbook can be for. Ansible is asked only when a script or an encrypted file has them. */
export async function readPlaces(project: string, environment: string): Promise<Places> {
  const at = target(project, environment);
  const files = new EnvironmentFiles(at.project, at.environment);
  if (!files.sources.some((one) => one.format === "dynamic" || one.format === "encrypted")) return placesOf(files);
  const { inventory } = await readInventory(at.project, at.environment, ansibleTuiDeps);
  const names = (groups: EnvironmentInventory["groups"]): string[] => groups.flatMap((one) => [one.name, ...names(one.children)]);
  return { groups: [...new Set(names(inventory.groups))].filter((name) => name !== "all" && name !== "ungrouped"), hosts: inventory.hosts.map((one) => one.name) };
}

export interface SecretsRead extends SecretList {
  /** Open values of this environment and of the files every environment shares. */
  findings: Finding[];
  places: Places;
  warnings: string[];
}

export async function readSecrets(project: string, environment: string): Promise<SecretsRead> {
  const at = target(project, environment);
  const files = new EnvironmentFiles(at.project, at.environment);
  const list = listSecrets(files);
  const { findings, warnings } = await scanProject(at.project, ansibleTuiDeps);
  return { ...list, places: placesOf(files), findings: findings.filter((one) => one.environment === null || one.environment === environment), warnings };
}

/** The checks of a project, the problems first. */
export async function readChecks(project: string): Promise<DoctorCheck[]> {
  const rank = { fail: 0, warn: 1, ok: 2 };
  return (await diagnose(requireProject(project, ansibleTuiDeps), ansibleTuiDeps)).checks.sort((a, b) => rank[a.status] - rank[b.status]);
}

export interface PlaybooksRead {
  playbooks: PlaybookListItem[];
  /** Most recent run for each playbook file in this project. */
  lastRuns: Record<string, AnsibleRunSummary>;
}

/** Playbooks of a project from its YAML files plus the latest recorded run of each. */
export function readPlaybooks(project: string): PlaybooksRead {
  const found = requireProject(project, ansibleTuiDeps);
  const { playbooks } = listPlaybooks(found);
  const lastRuns: Record<string, AnsibleRunSummary> = {};
  for (const run of listRuns({ project, limit: 100 }, ansibleTuiDeps)) {
    if (run.kind !== "adhoc" && !(run.target in lastRuns)) lastRuns[run.target] = run;
  }
  return { playbooks, lastRuns };
}

/** Detail of one playbook (tasks, tags, hosts, warnings) using Ansible without connecting. */
export async function readPlaybookDetail(project: string, environment: string, file: string): Promise<PlaybookDetail> {
  const at = target(project, environment);
  return showPlaybook(at.project, at.environment, file, ansibleTuiDeps);
}

/** Recorded runs of a project, newest first. */
export function readHistory(project: string): AnsibleRunSummary[] {
  return listRuns({ project, limit: 50 }, ansibleTuiDeps);
}

/** Full detail (including masked events and diffs) of one recorded execution. */
export function readRunDetail(id: string): AnsibleRunRecord | null {
  return getRun(id, ansibleTuiDeps) ?? null;
}

/* ---------------------------------------------------------------- Commands */

export interface CommandRequest { path: string[]; args: string[]; options: Options }

export interface CommandHooks {
  onStdout?: (line: string) => void;
  /** Cancels only the execution that this command starts. */
  signal?: AbortSignal;
}

/** Runs a command of `ansible` in this process. `secret` is what it reads from the standard input. */
export async function runAnsibleCommand(request: CommandRequest, secret?: string, hooks?: CommandHooks): Promise<Result> {
  const deps: PlaybookDeps = {
    ...ansibleTuiDeps,
    ...(hooks?.signal ? { signal: hooks.signal } : {}),
    env: { ...(ansibleTuiDeps.env ?? process.env), [ACTOR_ENV_VARIABLE]: "tui" },
    readStdin: async () => secret ?? "",
  };
  let command: Command = createAnsibleCommand(deps);
  for (const name of request.path) command = command.subcommands!.find((one) => one.name === name)!;
  return command.run!({
    args: request.args,
    options: request.options,
    json: false,
    path: ["ansible", ...request.path],
    interactive: false,
    stdout: (text) => { hooks?.onStdout?.(text); },
    stderr: () => {},
  });
}

/** A value as the shell takes it. */
const quoted = (value: string) => (/^[\w@%+:,./~-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`);

/** The CLI command of a request, as the plan shows it. The digest of the plan stays out. */
export function commandText({ path, args, options }: CommandRequest): string {
  const flags = Object.entries(options).filter(([name]) => name !== "expect" && name !== "dry-run").flatMap(([name, value]) => {
    if (value === true) return [`--${name}`];
    if (typeof value !== "string") return [];
    // An option that repeats comes with one value in each line.
    return (name === "value" ? [value] : value.split("\n")).flatMap((one) => (one.startsWith("-") || one === "" ? [`--${name}=${quoted(one)}`] : [`--${name}`, quoted(one)]));
  });
  return [manifest.bin, manifest.edition, "ansible", ...path, ...args.map(quoted), ...flags].join(" ");
}
