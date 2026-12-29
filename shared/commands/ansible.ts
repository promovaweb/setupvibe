/**
 * `ansible` commands of every edition but Windows (spec 0109).
 *
 * `project add|init|list|show|remove` keep the registered folders; adding and
 * removing never change a file of them. `inventory show` and `host show` read
 * an environment, `host add|set|remove`, `group add|remove` and `var
 * set|remove` edit its files, and `ping`, `facts` and `doctor` run Ansible.
 *
 * Every edit shows its difference with `--dry-run` and asks for confirmation
 * (`--yes` in non-interactive runs). `--expect <digest>` ties a run to the
 * plan that was read, and refuses when a file changed since. `--project` and
 * `--env` may be left out when there is only one.
 *
 * `secret list|scan` read the secrets without a value, `secret
 * set|generate|remove|protect` write them encrypted, and `key` keeps the key
 * of each environment in the vault of SetupVibe. A value, a key or a phrase
 * comes from the standard input or from a hidden field, never from an argument.
 * `galaxy`, `module`, `lint` and `template` are in `ansible-tools.ts`.
 * The API runs these same commands for its reads and for the routes that take
 * one of them (`shared/service/api/routes/ansible.ts`).
 *
 * Only `secret show --reveal`, in a terminal, gives a value. Everything else
 * goes without one, and whatever Ansible answers goes through the mask of
 * `shared/ansible/run.ts`. `key client` is not for people: Ansible calls it to
 * receive the key of an environment, and it refuses a terminal.
 *
 * Exit codes: 2 invalid input or missing confirmation, 3 the files changed, or
 * Ansible refused the inventory or the result, 4 the vault does not open, or
 * the key or the phrase is missing or wrong, 5 a machine did not answer, 6
 * Ansible, project, environment, machine, group, variable, secret or key not
 * found, 7 no permission on a file, 130 confirmation declined.
 */
import { DEFAULT_ADHOC_MODULE, executeAdhoc, planAdhoc, type AdhocPlan } from "../ansible/adhoc.ts";
import type { AnsibleEvent } from "../ansible/callback.ts";
import { diagnose, pingHosts, readFacts, type HostCheck, type HostFacts } from "../ansible/connect.ts";
import { requireExpectedPlan } from "../ansible/files.ts";
import { countProjectRuns, getRun, listRuns, type AnsibleHostSummary, type AnsibleRunStatus } from "../ansible/history.ts";
import { addGroup, addHost, applyEdit, planEdit, removeGroup, removeHost, removeVariable, setHost, setVariable, type InventoryEdit, type VariableScope } from "../ansible/inventory-edit.ts";
import { EnvironmentFiles, readInventory, type EnvironmentInventory, type InventoryGroup, type InventoryHostDetail } from "../ansible/inventory.ts";
import { checkGenerate, exportFirst, exportKey, generateKey, importKey, listKeys, MIN_PHRASE, openKeyFile, planExport, planKey, planRemoveKey, planRotation, readKeyFile, removeKey, rotateKey, saveKey } from "../ansible/keys.ts";
import { cancelPlaybookRun, checkPlaybookSyntax, DEFAULT_TIMEOUT_SECONDS, executePlaybook, listPlaybooks, MAX_TIMEOUT_SECONDS, planPlaybook, planRetry, showPlaybook, type ExecutionResult, type PlaybookDeps, type PlaybookPlan } from "../ansible/playbooks.ts";
import { addHint, addProject, createProject, DEFAULT_ENVIRONMENT, keptKeys, listProjects, planNewProject, planProject, projectAt, projectDetail, projectExists, readEnvironments, removeProject, requireFolder, requireProject, resolveEnvironment, resolveProject, touchProject, type AnsibleEnvironment, type AnsibleProject } from "../ansible/projects.ts";
import { emitKeyAndExit, environmentKey, nextKey, requireProgram, vaultLabel, type AnsibleDeps } from "../ansible/run.ts";
import { scanProject, type FindingReason } from "../ansible/scan.ts";
import { applySecret, DEFAULT_LENGTH, listSecrets, planProtect, planRemoveSecret, planSetSecret, randomSecret, readValue, revealSecret, type SecretPlan, type SecretRow } from "../ansible/secrets.ts";
import { keyCommand } from "../ansible/vault-files.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { color } from "../core/cli/format.ts";
import { confirm, readSecret, readStdin } from "../core/cli/input.ts";
import { output } from "../core/cli/output.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { openRunLog } from "../state/log.ts";
import { formatBytes } from "../tailscale/status.ts";
import { ansibleToolCommands } from "./ansible-tools.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

export const PROJECT_CODES = [ExitCode.CONFIG, ExitCode.NOT_FOUND];
export const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
export const CONNECT_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
export const EDIT_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

export const PROJECT_OPTION: OptionDefinition = { name: "--project", aliases: ["-p"], description: "Project to use; optional when there is only one.", argument: { name: "name" } };
const ENV_OPTION: OptionDefinition = { name: "--env", aliases: ["-e", "--environment"], description: "Environment to use; optional when the project has only one.", argument: { name: "name" } };
export const TARGET_OPTIONS = [PROJECT_OPTION, ENV_OPTION];
export const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
export const EXPECT_OPTION: OptionDefinition = { name: "--expect", description: "Digest of the plan that was read; refuses to write when the files changed since.", argument: { name: "digest" } };
const EDIT_OPTIONS = [...TARGET_OPTIONS, EXPECT_OPTION, DRY_RUN_OPTION, YES_OPTION];
const NAME_OPTION: OptionDefinition = { name: "--name", description: "Name of the project: lower-case letters, digits and hyphens, up to 32; the name of the folder by default.", argument: { name: "name" } };
const FIELD_OPTIONS: OptionDefinition[] = [
  { name: "--address", description: "IP address or host name of the machine.", argument: { name: "address" } },
  { name: "--user", description: "User of the SSH connection.", argument: { name: "user" } },
  { name: "--port", description: "Port of the SSH connection.", argument: { name: "port" } },
];
const SCOPE_OPTIONS: OptionDefinition[] = [
  { name: "--group", description: "Group the variable belongs to; every machine of the environment by default.", argument: { name: "group" } },
  { name: "--host", description: "Machine the variable belongs to.", argument: { name: "machine" } },
];

export const textOption = (ctx: Context, name: string) => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};
/** Values of an option given more than once. */
export const listOption = (ctx: Context, name: string) => textOption(ctx, name)?.split("\n");

/** Plain table: one header and one line per row, columns padded to the widest value. */
export function table(header: string[], rows: string[][]): string {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

/** Text of a value, with `-` for an absent one. */
const shown = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : typeof value === "string" ? value : JSON.stringify(value));
export const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** Writes the start and the end of a change to the run log; `--json` also prints them on stdout. `failureOf` tells when a result is a failure that did not throw. */
export async function logged<T>(ctx: Context, action: string, item: string, work: () => Promise<T> | T, failureOf?: (value: T) => string | undefined): Promise<{ value: T; log: string }> {
  const log = openRunLog(`ansible-${action.replaceAll(" ", "-")}`, { json: ctx.json });
  const started = Date.now();
  log.event({ item, action, status: "start" });
  try {
    const value = await work();
    const failure = failureOf?.(value);
    log.event({ item, action, status: failure === undefined ? "ok" : "fail", durationMs: Date.now() - started, ...(failure === undefined ? {} : { message: failure }) });
    return { value, log: log.path };
  } catch (e) {
    log.event({ item, action, status: "fail", durationMs: Date.now() - started, message: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

export const CANCELLED: Result = { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };

/** Confirmation of a change: `--yes`, or an answer in a terminal. */
export async function confirmed(ctx: Context, question: string): Promise<boolean> {
  if (ctx.options.yes === true) return true;
  if (!ctx.interactive) throw error.usage(`${question} It needs confirmation: pass --yes in non-interactive runs, or --dry-run to see the plan.`, { option: "--yes" });
  return confirm(question);
}

/** The project and the environment of the options. */
function targetOf(ctx: Context, deps: AnsibleDeps, project = textOption(ctx, "project")): { project: AnsibleProject; environment: AnsibleEnvironment } {
  const found = resolveProject(project, deps);
  return { project: found, environment: resolveEnvironment(found, textOption(ctx, "env")) };
}

/* ---------------------------------------------------------------- Projects */

function runProjectAdd(ctx: Context, deps: AnsibleDeps): Promise<Result> | Result {
  const input = { path: ctx.args[0]!, name: textOption(ctx, "name") };
  const { project, moved } = planProject(input, deps);
  const step = moved === null ? `Register ${project.path} as ${project.name}; no file of it changes` : `Point ${project.name} from ${moved}, which is gone, to ${project.path}`;
  if (ctx.options["dry-run"]) return { data: { dryRun: true, project, moved, steps: [{ id: "ansible-project-add", description: step }] }, text: `• ${step}` };
  return logged(ctx, "project add", project.name, () => addProject(input, deps)).then(({ value, log }) => ({
    data: { project: projectDetail(value), log },
    text: `${color.ok("✓")} ${moved === null ? "Registered" : "Moved"} ${value.name}: ${value.path}.\nCheck it with: ${manifest.bin} ${manifest.edition} ansible doctor ${value.name}`,
  }));
}

async function runProjectInit(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const input = { path: ctx.args[0]!, name: textOption(ctx, "name"), environments: listOption(ctx, "env") };
  const plan = planNewProject(input, deps);
  const files = plan.files.map((f) => ({ path: f.path, action: "create", content: f.content }));
  const text = [`New project ${plan.name} in ${plan.path}`, ...plan.files.map((f) => `  + ${f.path}`)].join("\n");
  if (ctx.options["dry-run"]) return { data: { dryRun: true, name: plan.name, path: plan.path, environments: plan.environments, files }, text };
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `Create the project ${plan.name} in ${plan.path}?`))) return CANCELLED;
  const { value, log } = await logged(ctx, "project init", plan.name, () => createProject(input, deps));
  return { data: { project: projectDetail(value), created: plan.files.map((f) => f.path), log }, text: `${color.ok("✓")} Created and registered ${value.name}: ${value.path}, with ${plan.environments.join(", ")}.` };
}

function runProjectList(deps: AnsibleDeps): Result {
  const projects = listProjects(deps).map((p) => {
    const exists = projectExists(p);
    return { ...p, exists, environments: exists ? readEnvironments(p.path).environments.map((e) => e.name) : [] };
  });
  return {
    data: { projects },
    text: projects.length
      ? table(["NAME", "ENVIRONMENTS", "FOLDER", "NOTE"], projects.map((p) => [p.name, p.environments.join(", ") || "-", p.path, p.exists ? "" : "the folder is gone"]))
      : `No Ansible project yet. Add one with: ${addHint()}`,
  };
}

function runProjectShow(ctx: Context, deps: AnsibleDeps): Result {
  const name = requireProject(ctx.args[0]!, deps).name;
  touchProject(name, deps);
  const p = projectDetail(requireProject(name, deps));
  const list = (items: string[]) => items.join(", ") || "-";
  return {
    data: { project: p },
    text: [
      `${p.name}  ${p.path}${p.exists ? "" : "  (the folder is gone)"}`,
      `Configuration  ${p.config ?? "-"}`,
      `Environments   ${list(p.environments.map((e) => `${e.name} (${e.sources.join(", ")})`))}`,
      `Playbooks      ${list(p.playbooks)}`,
      `Roles          ${list(p.roles)}`,
      `Collections    ${list(p.collections.map((c) => (c.version ? `${c.name} ${c.version}` : c.name)))}`,
      ...p.warnings.map((w) => `! ${w}`),
    ].join("\n"),
  };
}

async function runProjectRemove(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = requireProject(ctx.args[0]!, deps);
  const keysKept = keptKeys(project);
  const runsToRemove = countProjectRuns(project.name, deps);
  const keys = keysKept.length ? ` The ${keysKept.length === 1 ? "key" : "keys"} of ${keysKept.join(", ")} ${keysKept.length === 1 ? "stays" : "stay"} in the vault.` : "";
  const runsNote = runsToRemove > 0 ? ` ${many(runsToRemove, "stored execution")} will also be removed.` : "";
  const description = `Take ${project.name} out of the list; the folder ${project.path} stays.${keys}${runsNote}`;
  if (ctx.options["dry-run"]) return { data: { dryRun: true, name: project.name, keysKept, runsToRemove, steps: [{ id: "ansible-project-remove", description }] }, text: `• ${description}` };
  if (!(await confirmed(ctx, `Take ${project.name} out of the list?`))) return CANCELLED;
  const { log } = await logged(ctx, "project remove", project.name, () => removeProject(project.name, deps));
  return { data: { name: project.name, removed: true, keysKept, runsRemoved: runsToRemove, log }, text: `${color.ok("✓")} Removed ${project.name} from the list. The folder was not changed.${keys}${runsToRemove > 0 ? ` Removed ${many(runsToRemove, "execution")} from history.` : ""}` };
}

function projectCommand(deps: AnsibleDeps): Command {
  const bin = `${manifest.bin} ansible project`;
  const NAME_ARGUMENT = { name: "name", description: "Project name.", required: true } as const;
  return {
    name: "project",
    description: "Register, create, list, show or remove Ansible projects.",
    subcommands: [
      {
        name: "add",
        description: "Register an existing folder; no file of it changes.",
        longDescription: "The folder must look like an Ansible project: an ansible.cfg, an inventory, a playbook or a role. With the name of a project whose folder is gone, it points that project to the new place.",
        arguments: [{ name: "folder", description: "Folder of the project.", required: true }],
        options: [NAME_OPTION, DRY_RUN_OPTION, YES_OPTION],
        exitCodes: PROJECT_CODES,
        examples: [`${bin} add ~/infra --name infra`, `${bin} add ~/infra --dry-run`],
        run: (ctx) => runProjectAdd(ctx, deps),
      },
      {
        name: "init",
        description: "Create a new project with one inventory per environment and register it.",
        longDescription: "Creates ansible.cfg, .gitignore, the playbooks folder and, for each environment, hosts.yml and group_vars/all/vars.yml. It never overwrites a file.",
        arguments: [{ name: "folder", description: "Folder to create, or an existing one without these files.", required: true }],
        options: [{ name: "--env", aliases: ["-e"], description: `Environment to create; repeat for more than one (default ${DEFAULT_ENVIRONMENT}). The first is the inventory of ansible.cfg.`, argument: { name: "name" }, repeatable: true }, NAME_OPTION, DRY_RUN_OPTION, YES_OPTION],
        exitCodes: [...PROJECT_CODES, ExitCode.INTERRUPTED],
        examples: [`${bin} init ~/infra --env production --env staging --dry-run`, `${bin} init ~/infra --env production --yes`],
        run: (ctx) => runProjectInit(ctx, deps),
      },
      {
        name: "list",
        description: "Registered projects with the folder and the environments.",
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} list`, `${bin} list --json`],
        run: () => runProjectList(deps),
      },
      {
        name: "show",
        description: "What a project has: ansible.cfg, environments, playbooks, roles and requested collections.",
        arguments: [NAME_ARGUMENT],
        exitCodes: PROJECT_CODES,
        examples: [`${bin} show infra`, `${bin} show infra --json`],
        run: (ctx) => runProjectShow(ctx, deps),
      },
      {
        name: "remove",
        description: "Take a project out of the list; the folder and the keys stay.",
        arguments: [NAME_ARGUMENT],
        options: [DRY_RUN_OPTION, YES_OPTION],
        exitCodes: [...PROJECT_CODES, ExitCode.CREDENTIALS, ExitCode.INTERRUPTED],
        examples: [`${bin} remove infra --dry-run`, `${bin} remove infra --yes`],
        run: (ctx) => runProjectRemove(ctx, deps),
      },
    ],
  };
}

/* ----------------------------------------------------------------- Reading */

function keyNote(inventory: EnvironmentInventory): string[] {
  const env = inventory.environment;
  const set = `${manifest.bin} ${manifest.edition} ansible key set --project ${inventory.project} --env ${env} --key-stdin`;
  if (inventory.key === "missing") return [`! The key of ${env} is missing: only what the files say in open text is shown. Save it with: ${set}`];
  if (inventory.key === "wrong") return [`! The key of ${env} does not open its files: only what they say in open text is shown. Save the right one with: ${set}`];
  return [];
}

function groupLines(groups: InventoryGroup[], indent = ""): string[] {
  return groups.flatMap((g) => [`${indent}${g.name}${g.hosts.length ? `: ${g.hosts.join(", ")}` : ""}`, ...groupLines(g.children, `${indent}  `)]);
}

async function runInventoryShow(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps, ctx.args[0] ?? textOption(ctx, "project"));
  const { inventory } = await readInventory(project, environment, deps);
  touchProject(project.name, deps);
  const text = [
    `${inventory.project} / ${inventory.environment}: ${many(inventory.hosts.length, "machine")}, ${many(inventory.secrets.length, "secret")}`,
    ...keyNote(inventory),
    ...inventory.warnings.map((w) => `! ${w}`),
    ...(inventory.hosts.length ? ["", table(["MACHINE", "ADDRESS", "USER", "PORT", "GROUPS", "NOTE"], inventory.hosts.map((h) => [h.name, shown(h.address), shown(h.user), shown(h.port), h.groups.join(", ") || "-", h.readOnly ? "read only" : ""]))] : []),
    ...(inventory.groups.length ? ["", "Groups", ...groupLines(inventory.groups, "  ")] : []),
    ...(inventory.secrets.length ? ["", "Secrets", ...inventory.secrets.map((s) => `  ${s.name}${s.file ? `  ${s.file}` : ""}`)] : []),
  ].join("\n");
  return { data: inventory, text };
}

function hostText(host: InventoryHostDetail): string {
  return [
    `${host.name}${host.readOnly ? " (read only)" : ""}`,
    `Address  ${shown(host.address)}`,
    `User     ${shown(host.user)}`,
    `Port     ${shown(host.port)}`,
    `Groups   ${host.groups.join(", ") || "-"}`,
    ...(host.variables.length ? ["", table(["VARIABLE", "VALUE", "FROM"], host.variables.map((v) => [v.name, shown(v.value), v.file ? `${v.file}${v.line === null ? "" : `:${v.line}`}` : "-"]))] : []),
  ].join("\n");
}

async function runHostShow(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const { inventory, host } = await readInventory(project, environment, deps);
  const found = host(ctx.args[0]!);
  if (!found) throw error.notFound(`No machine "${ctx.args[0]}" in ${environment.name}.`, { host: ctx.args[0] });
  touchProject(project.name, deps);
  return { data: { project: project.name, environment: environment.name, key: inventory.key, host: found }, text: [...keyNote(inventory), hostText(found)].join("\n") };
}

/* ----------------------------------------------------------------- Editing */

/** Plan, confirmation, write and result of every edit of the inventory. */
async function runEdit(ctx: Context, deps: AnsibleDeps, action: string, item: string, edit: InventoryEdit): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const files = new EnvironmentFiles(project, environment);
  const plan = planEdit(files, edit);
  const where = `${project.name} / ${environment.name}`;
  const base = { project: project.name, environment: environment.name, description: plan.description, digest: plan.digest, files: plan.changes, notes: plan.notes };
  const text = [`${plan.description} in ${where}`, ...plan.changes.flatMap((c) => [`${c.action} ${c.path}`, c.diff.trimEnd()]), ...plan.notes.map((n) => `! ${n}`)].join("\n");
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base }, text: plan.changes.length ? `${text}\nDigest ${plan.digest}` : `• Nothing to change in ${where}.` };
  requireExpectedPlan(plan, textOption(ctx, "expect"));
  if (!plan.changes.length) return { data: { ...base, changed: false }, text: `• Nothing to change in ${where}.` };
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `${plan.description} in ${where}?`))) return CANCELLED;
  const { value: warning, log } = await logged(ctx, action, `${project.name}/${environment.name}/${item}`, () => applyEdit(files, plan, deps));
  return {
    data: { ...base, changed: true, warning, log },
    text: [`${color.ok("✓")} ${plan.description} in ${where}: ${plan.changes.map((c) => c.path).join(", ")}.`, ...(warning ? [`! ${warning}`] : []), ...plan.notes.map((n) => `! ${n}`)].join("\n"),
  };
}

const fieldsOf = (ctx: Context) => ({ address: textOption(ctx, "address"), user: textOption(ctx, "user"), port: textOption(ctx, "port") });

function scopeOf(ctx: Context): VariableScope {
  const group = textOption(ctx, "group");
  const host = textOption(ctx, "host");
  if (group !== undefined && host !== undefined) throw error.usage("Use --group or --host, not both.", { option: "--group" });
  return host !== undefined ? { kind: "host", name: host } : { kind: "group", name: group ?? "all" };
}

function hostCommand(deps: AnsibleDeps): Command {
  const bin = `${manifest.bin} ansible host`;
  const HOST_ARGUMENT = { name: "machine", description: "Name of the machine in the inventory.", required: true } as const;
  return {
    name: "host",
    description: "Show, add, change or remove a machine of an environment.",
    subcommands: [
      {
        name: "show",
        description: "Address, groups and variables in effect of a machine, each with the file it comes from.",
        longDescription: "A secret shows its name and the word (secret), never the value.",
        arguments: [HOST_ARGUMENT],
        options: TARGET_OPTIONS,
        exitCodes: READ_CODES,
        examples: [`${bin} show web-01 --project infra --env production`, `${bin} show web-01 --json`],
        run: (ctx) => runHostShow(ctx, deps),
      },
      {
        name: "add",
        description: "Add a machine to the inventory file, keeping its comments and order.",
        arguments: [HOST_ARGUMENT],
        options: [...FIELD_OPTIONS, { name: "--group", description: "Existing group to put the machine in; repeat for more than one.", argument: { name: "group" }, repeatable: true }, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} add web-02 --address 192.0.2.12 --group web --dry-run`, `${bin} add web-02 --address 192.0.2.12 --group web --project infra --env production --yes`],
        run: (ctx) => runEdit(ctx, deps, "host add", ctx.args[0]!, addHost(ctx.args[0]!, fieldsOf(ctx), listOption(ctx, "group") ?? [])),
      },
      {
        name: "set",
        description: "Change the address, the user, the port or the groups of a machine.",
        arguments: [HOST_ARGUMENT],
        options: [...FIELD_OPTIONS, { name: "--group", description: "Existing group to put the machine in too; repeat for more than one.", argument: { name: "group" }, repeatable: true }, { name: "--remove-group", description: "Group to take the machine out of; repeat for more than one.", argument: { name: "group" }, repeatable: true }, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} set web-02 --address 192.0.2.13 --dry-run`, `${bin} set web-02 --port 2222 --yes`],
        run: (ctx) => runEdit(ctx, deps, "host set", ctx.args[0]!, setHost(ctx.args[0]!, { ...fieldsOf(ctx), addGroups: listOption(ctx, "group"), removeGroups: listOption(ctx, "remove-group") })),
      },
      {
        name: "remove",
        description: "Take a machine out of every group of the inventory; its files in host_vars stay.",
        arguments: [HOST_ARGUMENT],
        options: EDIT_OPTIONS,
        exitCodes: EDIT_CODES,
        examples: [`${bin} remove web-02 --dry-run`, `${bin} remove web-02 --yes`],
        run: (ctx) => runEdit(ctx, deps, "host remove", ctx.args[0]!, removeHost(ctx.args[0]!)),
      },
    ],
  };
}

function groupCommand(deps: AnsibleDeps): Command {
  const bin = `${manifest.bin} ansible group`;
  const GROUP_ARGUMENT = { name: "group", description: "Name of the group: letters, digits and underscores.", required: true } as const;
  return {
    name: "group",
    description: "Add or remove a group of an environment.",
    subcommands: [
      {
        name: "add",
        description: "Add an empty group to the inventory file.",
        arguments: [GROUP_ARGUMENT],
        options: [{ name: "--parent", description: "Existing group to put it under.", argument: { name: "group" } }, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} add web --dry-run`, `${bin} add web --parent production --yes`],
        run: (ctx) => runEdit(ctx, deps, "group add", ctx.args[0]!, addGroup(ctx.args[0]!, textOption(ctx, "parent"))),
      },
      {
        name: "remove",
        description: "Remove a group that has no machine and no other group; its files in group_vars stay.",
        arguments: [GROUP_ARGUMENT],
        options: EDIT_OPTIONS,
        exitCodes: EDIT_CODES,
        examples: [`${bin} remove web --dry-run`, `${bin} remove web --yes`],
        run: (ctx) => runEdit(ctx, deps, "group remove", ctx.args[0]!, removeGroup(ctx.args[0]!)),
      },
    ],
  };
}

/** The value of `var set`, from one place only. A refusal never repeats it. */
async function variableValue(ctx: Context, deps: AnsibleDeps): Promise<string> {
  const given = [ctx.args[1], textOption(ctx, "value")].filter((v) => v !== undefined);
  const piped = ctx.options["value-stdin"] === true;
  if (given.length + Number(piped) !== 1) throw error.usage("Give the value once: after the name, with --value=<value> or by the standard input with --value-stdin. One that starts with a hyphen goes after --, as the last argument.", { field: "value" });
  if (!piped) return given[0]!;
  const text = await (deps.readStdin ?? readStdin)();
  const value = /^[^\n]*\r?\n$/.test(text) ? text.replace(/\r?\n$/, "") : text;
  if (!value) throw error.usage("Nothing was received by the standard input.", { option: "--value-stdin" });
  return value;
}

function varCommand(deps: AnsibleDeps): Command {
  const bin = `${manifest.bin} ansible var`;
  const VARIABLE_ARGUMENT = { name: "name", description: "Name of the variable.", required: true } as const;
  return {
    name: "var",
    description: "Set or remove an open variable of an environment, a group or a machine.",
    subcommands: [
      {
        name: "set",
        description: "Write an open variable where it already is, or in group_vars or host_vars.",
        longDescription: "Numbers and booleans are written as such, and anything else as text. A name that looks like a secret is refused: use ansible secret set, which encrypts the value. A value that starts with a hyphen, as the arguments of ssh do, goes after --, with the options before it, or by --value= or --value-stdin.",
        arguments: [VARIABLE_ARGUMENT, { name: "value", description: "Value of the variable; after -- when it starts with a hyphen." }],
        options: [{ name: "--value", description: "The value, in the place of the argument; written as --value=<value> when it starts with a hyphen.", argument: { name: "value" } }, { name: "--value-stdin", description: "Read the value from the standard input. One line loses its line break." }, ...SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} set http_port 8080 --group web --dry-run`, `${bin} set http_port 8080 --group web --yes`, `${bin} set --group web --yes ansible_ssh_common_args -- "-o ProxyJump=jump.example.com"`, `${bin} set motd --value-stdin --yes < motd.txt`],
        run: async (ctx) => runEdit(ctx, deps, "var set", ctx.args[0]!, setVariable(ctx.args[0]!, await variableValue(ctx, deps), scopeOf(ctx))),
      },
      {
        name: "remove",
        description: "Remove an open variable from an environment, a group or a machine.",
        arguments: [VARIABLE_ARGUMENT],
        options: [...SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} remove http_port --group web --dry-run`, `${bin} remove http_port --group web --yes`],
        run: (ctx) => runEdit(ctx, deps, "var remove", ctx.args[0]!, removeVariable(ctx.args[0]!, scopeOf(ctx))),
      },
    ],
  };
}

/* -------------------------------------------------------------- Connection */

const seconds = (ms: number | null) => (ms === null ? "-" : `${(ms / 1000).toFixed(1)} s`);
const stateMark: Record<HostCheck["status"], () => string> = { reached: () => color.ok("✓"), refused: () => color.error("✗"), down: () => color.error("✗"), failed: () => color.error("✗") };

async function runPing(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const result = await pingHosts(project, environment, textOption(ctx, "limit"), deps);
  touchProject(project.name, deps);
  const width = Math.max(...result.hosts.map((h) => h.host.length));
  const lines = result.hosts.flatMap((h) => [
    `${stateMark[h.status]()} ${h.host.padEnd(width)}  ${h.status.padEnd(7)}  ${seconds(h.durationMs)}`,
    ...(h.solution ? [`    ${h.solution}`] : []),
    ...(h.message ? [`    ${color.dim(h.message)}`] : []),
  ]);
  const text = [...lines, ...result.warnings.map((w) => `! ${w.message}`), `${result.reached} of ${many(result.hosts.length, "machine")} reached.`].join("\n");
  return { ...(result.failed ? { code: ExitCode.NETWORK_OR_API } : {}), data: result, text };
}

function factsText(f: HostFacts): string {
  return [
    f.host,
    `System     ${[f.system, f.version].filter(Boolean).join(" ") || "-"}`,
    `Kernel     ${shown(f.kernel)} ${f.architecture ?? ""}`.trimEnd(),
    `Processor  ${shown(f.processor)}${f.cores === null ? "" : `, ${many(f.cores, "core")}`}`,
    `Memory     ${f.memoryBytes === null ? "-" : `${formatBytes(f.memoryBytes)}${f.memoryFreeBytes === null ? "" : `, ${formatBytes(f.memoryFreeBytes)} free`}`}`,
    `Addresses  ${f.addresses.join(", ") || "-"}`,
    `Python     ${shown(f.python)}`,
    ...(f.disks.length ? ["", table(["MOUNT", "DEVICE", "TYPE", "SIZE", "FREE"], f.disks.map((d) => [d.mount, d.device, d.type, formatBytes(d.sizeBytes), formatBytes(d.freeBytes)]))] : []),
  ].join("\n");
}

async function runFacts(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const { facts, warnings } = await readFacts(project, environment, ctx.args[0]!, deps);
  touchProject(project.name, deps);
  return { data: { project: project.name, environment: environment.name, facts, warnings }, text: [factsText(facts), ...warnings.map((w) => `! ${w.message}`)].join("\n") };
}

async function runDoctor(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const project = resolveProject(ctx.args[0] ?? textOption(ctx, "project"), deps);
  const result = await diagnose(project, deps);
  const mark = { ok: () => color.ok("✓"), warn: () => "!", fail: () => color.error("✗") };
  const failed = result.checks.filter((c) => c.status === "fail").length;
  return {
    ...(failed ? { code: ExitCode.CONFIG } : {}),
    data: result,
    text: [...result.checks.flatMap((c) => [`${mark[c.status]()} ${c.message}`, ...(c.solution ? [`    ${c.solution}`] : [])]), failed ? `${many(failed, "problem")} found.` : "No problem found."].join("\n"),
  };
}

/* ----------------------------------------------------------------- Secrets */

const SECRET_ARGUMENT = { name: "name", description: "Name of the secret, such as db_password.", required: true } as const;
const SECRET_SCOPE_OPTIONS: OptionDefinition[] = [
  { name: "--group", description: "Group the secret belongs to; every machine of the environment by default.", argument: { name: "group" } },
  { name: "--host", description: "Machine the secret belongs to.", argument: { name: "machine" } },
];
const ACCESS = {
  become: { names: ["ansible_become_password", "ansible_become_pass"], what: "sudo" },
  ssh: { names: ["ansible_password", "ansible_ssh_pass", "ansible_ssh_password"], what: "SSH" },
} as const;
const AS_OPTION: OptionDefinition = { name: "--as", description: "In the place of the name: become for the sudo password of the scope, ssh for the one of the login.", argument: { name: "use", values: Object.keys(ACCESS) } };

/** A value, a key or a phrase, from the standard input or from a hidden field; the value is never in a message. */
async function hiddenInput(ctx: Context, deps: AnsibleDeps, option: string, label: string, twice: boolean, other = ""): Promise<string> {
  if (ctx.options[`${option}-stdin`] === true) return (deps.readStdin ?? readStdin)();
  if (!ctx.interactive) throw error.usage(`Nothing was received. Send the ${label.toLowerCase()} by the standard input with --${option}-stdin, or run this in a terminal to type it in a hidden field${other}.`, { option: `--${option}-stdin` });
  const read = deps.readHidden ?? readSecret;
  const value = await read(label);
  if (twice && (await read(`${label}, again`)) !== value) throw error.usage("The two values are different. Nothing was changed.", { reason: "mismatch" });
  return value;
}

/** Name of the secret: the argument, or the variable Ansible expects with `--as`. */
function secretName(ctx: Context, files: EnvironmentFiles, scope: VariableScope): string {
  const as = textOption(ctx, "as") as keyof typeof ACCESS | undefined;
  if (as === undefined) {
    if (ctx.args[0] === undefined) throw error.usage("Give the name of the secret, or --as become or --as ssh.", { field: "name" });
    return ctx.args[0];
  }
  if (ctx.args[0] !== undefined) throw error.usage("Use a name or --as, not both.", { option: "--as" });
  // The scope may already use another name that Ansible also accepts.
  const written = new Set(files.definitions(scope.kind, scope.name).map((v) => v.name));
  return ACCESS[as].names.find((name) => written.has(name)) ?? ACCESS[as].names[0];
}

/** Plan, confirmation, write and result of every change of a secret. `value` is only asked for when it will be written. */
async function runSecretEdit(ctx: Context, deps: AnsibleDeps, files: EnvironmentFiles, action: string, name: string, plan: SecretPlan, value: () => Promise<string | undefined>, extra: { data?: object; notes?: string[] } = {}): Promise<Result> {
  const { project, environment } = files;
  const where = `${project.name} / ${environment.name}`;
  const notes = [...plan.notes, ...(extra.notes ?? [])];
  const base = { project: project.name, environment: environment.name, name, description: plan.description, digest: plan.digest, files: plan.changes, notes, ...extra.data };
  const text = [`${plan.description} in ${where}`, ...plan.changes.flatMap((c) => [`${c.action} ${c.path}${c.encrypted ? " (encrypted)" : ""}`, c.diff.trimEnd()]), ...notes.map((n) => `! ${n}`)].join("\n");
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base }, text: `${text}\nDigest ${plan.digest}` };
  const expected = textOption(ctx, "expect");
  if (expected !== undefined && expected !== plan.digest) throw error.config("The files changed since the plan. Nothing was written: read the plan again and confirm it.", { reason: "changed", digest: plan.digest });
  requireProgram("ansible-vault", deps);
  const secret = await value();
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `${plan.description} in ${where}?`))) return CANCELLED;
  const { value: warning, log } = await logged(ctx, action, `${project.name}/${environment.name}/${name}`, () => applySecret(files, plan, secret, deps));
  return {
    data: { ...base, changed: true, warning, log },
    text: [`${color.ok("✓")} ${plan.description} in ${where}: ${plan.changes.map((c) => c.path).join(", ")}.`, ...(warning ? [`! ${warning}`] : []), ...notes.map((n) => `! ${n}`)].join("\n"),
  };
}

function secretFiles(ctx: Context, deps: AnsibleDeps): EnvironmentFiles {
  const { project, environment } = targetOf(ctx, deps);
  return new EnvironmentFiles(project, environment);
}

const scopeShown = (row: SecretRow) => (row.scope === null ? "-" : row.scope.name === "all" ? "all" : `${row.scope.kind} ${row.scope.name}`);

function runSecretList(ctx: Context, deps: AnsibleDeps): Result {
  const files = secretFiles(ctx, deps);
  const scoped = textOption(ctx, "group") !== undefined || textOption(ctx, "host") !== undefined;
  const list = listSecrets(files, scoped ? scopeOf(ctx) : undefined);
  touchProject(files.project.name, deps);
  const rows = list.secrets.map((s) => [s.name, scopeShown(s), s.file ?? "-", s.usedIn.length ? many(s.usedIn.length, "place") : "-", [...s.missingIn, ...s.unknownIn.map((e) => `${e} (not known)`)].join(", ") || "-"]);
  return {
    data: list,
    text: [
      `${list.project} / ${list.environment}: ${many(list.secrets.length, "secret")}`,
      ...(list.key === "missing" ? [`! The key of ${list.environment} is missing, so only the names in open text are here. Save it with: ${keyCommand("set", files.project, files.environment)} --key-stdin`] : []),
      ...(list.key === "wrong" ? [`! The key of ${list.environment} does not open every file. Save the right one with: ${keyCommand("set", files.project, files.environment)} --key-stdin`] : []),
      ...(rows.length ? ["", table(["SECRET", "SCOPE", "FILE", "USED IN", "MISSING IN"], rows)] : []),
    ].join("\n"),
  };
}

function runSecretShow(ctx: Context, deps: AnsibleDeps): Result {
  if (ctx.options.reveal !== true) throw error.usage("This shows the open value. If that is what you want, pass --reveal; to see the names, use ansible secret list.", { option: "--reveal" });
  if (ctx.json || !(deps.stdoutIsTty ?? (() => Boolean(process.stdout.isTTY)))()) throw error.usage("A value is only shown in a terminal: not with --json, and not to a file or another program.", { reason: "not-a-terminal" });
  const files = secretFiles(ctx, deps);
  const scope = scopeOf(ctx);
  const name = secretName(ctx, files, scope);
  (deps.emitSecret ?? ((value) => output.stdout(`${value}\n`)))(revealSecret(files, scope, name));
  return { data: {}, text: "" };
}

async function runSecretSet(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  if (ctx.args.length > 1) throw error.usage("A value is not accepted as an argument, where other programs could see it. Use --value-stdin, type it in a terminal, or create one with ansible secret generate.", { option: "--value-stdin" });
  const files = secretFiles(ctx, deps);
  const scope = scopeOf(ctx);
  const name = secretName(ctx, files, scope);
  return runSecretEdit(ctx, deps, files, "secret set", name, planSetSecret(files, scope, name), async () => readValue(await hiddenInput(ctx, deps, "value", "Value", true, ", or create a random one with ansible secret generate")));
}

async function runSecretGenerate(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const length = textOption(ctx, "length");
  const value = randomSecret(length === undefined ? DEFAULT_LENGTH : Number(length));
  const files = secretFiles(ctx, deps);
  const scope = scopeOf(ctx);
  const name = secretName(ctx, files, scope);
  const plan = planSetSecret(files, scope, name, { onlyNew: ctx.options.replace !== true });
  return runSecretEdit(ctx, deps, files, "secret generate", name, plan, async () => value, { data: { length: value.length }, notes: [`A random value of ${value.length} characters, saved without being shown.`] });
}

async function runSecretRemove(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const files = secretFiles(ctx, deps);
  const scope = scopeOf(ctx);
  const name = secretName(ctx, files, scope);
  const plan = planRemoveSecret(files, scope, name, ctx.options["allow-in-use"] === true);
  return runSecretEdit(ctx, deps, files, "secret remove", name, plan, async () => undefined, { data: { usedIn: plan.usedIn } });
}

const REASONS: Record<FindingReason, string> = { name: "the name says it is a secret", "private-key": "private key", token: "known format of a token", url: "URL with a password", copy: "open copy of an encrypted value" };

async function runSecretScan(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const project = resolveProject(ctx.args[0] ?? textOption(ctx, "project"), deps);
  const result = await scanProject(project, deps);
  touchProject(project.name, deps);
  const inGit = result.findings.some((f) => f.inGit);
  return {
    data: result,
    text: [
      ...(result.findings.length ? [table(["PLACE", "NAME", "REASON", "IN GIT"], result.findings.map((f) => [`${f.file}:${f.line}`, f.name ?? "-", REASONS[f.reason], f.inGit === null ? "-" : f.inGit ? "yes" : "no"])), ""] : []),
      ...result.warnings.map((w) => `! ${w}`),
      result.findings.length ? `${many(result.findings.length, "open value")} found. Move each one with ansible secret protect <name> --file <file>.` : "No open secret found.",
      ...(inGit ? ["! What is in the history of Git stays there after it is protected: change those passwords."] : []),
    ].join("\n"),
  };
}

async function runSecretProtect(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const files = secretFiles(ctx, deps);
  const line = textOption(ctx, "line");
  if (line !== undefined && !/^[1-9]\d{0,6}$/.test(line)) throw error.usage("Invalid --line. Use the number of the line.", { option: "--line" });
  const scoped = textOption(ctx, "group") !== undefined || textOption(ctx, "host") !== undefined;
  const name = ctx.args[0]!;
  const found = await planProtect(files, name, { file: textOption(ctx, "file")!, line: line === undefined ? undefined : Number(line), to: textOption(ctx, "to"), scope: scoped ? scopeOf(ctx) : undefined }, deps);
  const notes = found.inGit ? ["This value is already in the history of Git, and stays there: change the password, and then save the new one with ansible secret set."] : [];
  return runSecretEdit(ctx, deps, files, "secret protect", name, found.plan, async () => found.value, { data: { file: found.file, line: found.line, inGit: found.inGit }, notes });
}

function secretCommand(deps: AnsibleDeps): Command {
  const bin = `${manifest.bin} ansible secret`;
  const NAME_OR_AS = { name: "name", description: "Name of the secret, such as db_password; optional with --as." } as const;
  return {
    name: "secret",
    description: "Create, change, list, remove, find and encrypt the secrets of an environment.",
    subcommands: [
      {
        name: "list",
        description: "Secrets of an environment, with the file, the places that use each one and the environments that do not have it.",
        longDescription: "No value is shown. Without the key of the environment, it brings the names that the open files cite.",
        options: [...SECRET_SCOPE_OPTIONS, ...TARGET_OPTIONS],
        exitCodes: READ_CODES,
        examples: [`${bin} list --project infra --env production`, `${bin} list --group web --json`],
        run: (ctx) => runSecretList(ctx, deps),
      },
      {
        name: "show",
        description: "Show the open value of a secret, only in a terminal and with --reveal.",
        longDescription: "It refuses --json and an output that goes to a file or to another program. The value goes to no log.",
        arguments: [NAME_OR_AS],
        options: [{ name: "--reveal", description: "Confirm that the open value may be shown." }, AS_OPTION, ...SECRET_SCOPE_OPTIONS, ...TARGET_OPTIONS],
        exitCodes: READ_CODES,
        examples: [`${bin} show db_password --reveal`, `${bin} show db_password --project infra --env production --reveal`],
        run: (ctx) => runSecretShow(ctx, deps),
      },
      {
        name: "set",
        description: "Create a secret or change its value, encrypted with the key of the environment.",
        longDescription: "The value comes from the standard input or from a hidden field, never from an argument. It goes to vault.yml of the scope as vault_<name>, and vars.yml cites it; a project organized in another way keeps its own. The other secrets keep their values.",
        arguments: [NAME_OR_AS, { name: "value", description: "Always refused, so a password typed here by mistake gets an explanation. Use --value-stdin." }],
        options: [{ name: "--value-stdin", description: "Read the value from the standard input. One line loses its line break, and a text of several keeps it." }, AS_OPTION, ...SECRET_SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} set db_password --project infra --env production`, `${bin} set tls_key --group web --value-stdin --yes < key.pem`, `${bin} set --as become --host web-01`],
        run: (ctx) => runSecretSet(ctx, deps),
      },
      {
        name: "generate",
        description: "Create a secret with a random value, which is saved without being shown.",
        arguments: [NAME_OR_AS],
        options: [{ name: "--length", description: `Number of letters and digits, from 12 to 512 (default ${DEFAULT_LENGTH}).`, argument: { name: "number" } }, { name: "--replace", description: "Change the value of a secret that already exists." }, AS_OPTION, ...SECRET_SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} generate db_password --length 40 --dry-run`, `${bin} generate db_password --replace --yes`],
        run: (ctx) => runSecretGenerate(ctx, deps),
      },
      {
        name: "remove",
        description: "Remove a secret and its reference; one that is in use is refused.",
        arguments: [NAME_OR_AS],
        options: [{ name: "--allow-in-use", description: "Remove it even with places that still use it." }, AS_OPTION, ...SECRET_SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} remove db_password --dry-run`, `${bin} remove db_password --group web --yes`],
        run: (ctx) => runSecretRemove(ctx, deps),
      },
      {
        name: "scan",
        description: "Look for open passwords, tokens and private keys in the files of a project.",
        longDescription: "Each finding has the file, the line, the name and the reason, and tells whether the value is already in the history of Git. The value is not shown.",
        arguments: [{ name: "project", description: "Project name; optional when there is only one." }],
        options: [PROJECT_OPTION],
        exitCodes: READ_CODES,
        examples: [`${bin} scan infra`, `${bin} scan infra --json`],
        run: (ctx) => runSecretScan(ctx, deps),
      },
      {
        name: "protect",
        description: "Move an open value to the vault of the environment, leaving the reference in its place.",
        arguments: [{ ...SECRET_ARGUMENT, description: "Name of the variable in the file." }],
        options: [
          { name: "--file", description: "File with the open value, from the project or from the folder of the environment.", argument: { name: "path" }, required: true },
          { name: "--line", description: "Line of the name, when the file has it more than once.", argument: { name: "number" } },
          { name: "--to", description: "Name for the secret; the one of the variable by default.", argument: { name: "name" } },
          { name: "--group", description: "Group for a value whose file has no scope, such as the defaults of a role; every machine by default.", argument: { name: "group" } },
          { name: "--host", description: "Machine for a value whose file has no scope.", argument: { name: "machine" } },
          ...EDIT_OPTIONS,
        ],
        exitCodes: EDIT_CODES,
        examples: [`${bin} protect db_password --file group_vars/all/vars.yml --env production --dry-run`, `${bin} protect password --file roles/mail/defaults/main.yml --line 4 --to smtp_password --yes`],
        run: (ctx) => runSecretProtect(ctx, deps),
      },
    ],
  };
}

/* --------------------------------------------------------------------- Key */

const CONFIRM_NAME_OPTION: OptionDefinition = { name: "--confirm-name", description: "Name of the environment, typed to confirm; --yes does not replace it.", argument: { name: "environment" } };
const PHRASE_OPTION: OptionDefinition = { name: "--passphrase-stdin", description: "Read the phrase from the standard input." };

const keyBase = (project: AnsibleProject, environment: AnsibleEnvironment) => ({ project: project.name, environment: environment.name });
const keyItem = (project: AnsibleProject, environment: AnsibleEnvironment) => `${project.name}/${environment.name}`;
const copyNote = (project: AnsibleProject, environment: AnsibleEnvironment) => `Make a copy now: without this key the secrets do not open. ${keyCommand("export", project, environment)} --out <file>`;

function runKeyList(ctx: Context, deps: AnsibleDeps): Result {
  const project = resolveProject(ctx.args[0] ?? textOption(ctx, "project"), deps);
  const keys = listKeys(project);
  touchProject(project.name, deps);
  const states = { ok: "opens the files", wrong: "does not open the files", missing: "missing", "not-needed": "" };
  return {
    data: { project: project.name, keys },
    text: keys.length
      ? [table(["ENVIRONMENT", "KEY", "ENCRYPTED FILES", "COPY"], keys.map((k) => [k.environment, states[k.state] || (k.stored ? "saved, nothing encrypted yet" : "-"), String(k.encryptedFiles), k.exportedAt?.slice(0, 10) ?? (k.stored ? "never exported" : "-")])),
        ...keys.filter((k) => k.locked.length).map((k) => `! ${k.environment} does not open: ${k.locked.join(", ")}`),
        ...keys.filter((k) => k.rotationPending).map((k) => `! A rotation of ${k.environment} did not end: run ansible key rotate --env ${k.environment} --confirm-name ${k.environment}`)].join("\n")
      : `${project.name} has no environment yet.`,
  };
}

async function runKeySet(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  const key = await hiddenInput(ctx, deps, "key", "Key", false);
  const plan = planKey(project, environment, key);
  const opens = plan.encryptedFiles ? `it opens ${many(plan.encryptedFiles, "encrypted file")}` : "there is nothing encrypted yet to try it on";
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base, ...plan }, text: `• Save the key of ${environment.name}: ${opens}` };
  if (!plan.changed) return { data: { ...base, ...plan }, text: `• The vault already has this key of ${environment.name}.` };
  if (!(await confirmed(ctx, `Save this key of ${environment.name} (${opens})?`))) return CANCELLED;
  const { log } = await logged(ctx, "key set", keyItem(project, environment), () => saveKey(project, environment, key, deps));
  return { data: { ...base, ...plan, log }, text: `${color.ok("✓")} Saved the key of ${environment.name}: ${opens}.\n! ${copyNote(project, environment)}` };
}

async function runKeyGenerate(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  checkGenerate(project, environment);
  const step = `Create a random key for ${environment.name} and save it in the vault of SetupVibe`;
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base, steps: [{ id: "ansible-key-generate", description: step }] }, text: `• ${step}` };
  if (!(await confirmed(ctx, `${step}?`))) return CANCELLED;
  const { log } = await logged(ctx, "key generate", keyItem(project, environment), () => generateKey(project, environment, deps));
  return { data: { ...base, generated: true, log }, text: `${color.ok("✓")} Created the key of ${environment.name}.\n! ${copyNote(project, environment)}` };
}

async function runKeyRotate(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  const plan = planRotation(project, environment);
  const notes = exportFirst(project, environment, "rotate", plan.files.length);
  const skipped = plan.skipped.length ? [`! Not of this key, and not changed: ${plan.skipped.join(", ")}`] : [];
  if (ctx.options["dry-run"]) {
    return { data: { dryRun: true, ...base, ...plan, notes }, text: [`${plan.resumes ? "Finish the rotation of" : "Change"} the key of ${environment.name} and encrypt again ${many(plan.files.length, "file")}`, ...plan.files.map((f) => `  ~ ${f}`), ...skipped, ...notes.map((n) => `! ${n}`)].join("\n") };
  }
  const { value, log } = await logged(ctx, "key rotate", keyItem(project, environment), () => rotateKey(project, environment, textOption(ctx, "confirm-name"), deps));
  return {
    data: { ...base, rotated: true, ...value, log },
    text: [
      `${color.ok("✓")} ${environment.name} has a new key, and ${many(value.files.length, "file")} ${value.files.length === 1 ? "was" : "were"} encrypted again.`,
      ...(value.warning ? [`! ${value.warning}`] : []),
      ...(value.backup ? [`The files as they were are in ${value.backup}. Only the old key opens them, and it is not in the vault anymore.`] : []),
      ...skipped,
      `! ${copyNote(project, environment)}`,
      "! The old key still opens the versions in the history of Git: if it leaked, change the secrets too.",
    ].join("\n"),
  };
}

async function runKeyExport(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  const allow = ctx.options["allow-in-repo"] === true;
  const out = textOption(ctx, "out")!;
  const path = planExport(project, environment, out, allow);
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base, path }, text: `• Write the key of ${environment.name}, encrypted by a phrase, to ${path}` };
  const phrase = await hiddenInput(ctx, deps, "passphrase", "Phrase", true);
  const { value, log } = await logged(ctx, "key export", keyItem(project, environment), () => exportKey(project, environment, out, phrase, allow, deps));
  return { data: { ...base, ...value, log }, text: `${color.ok("✓")} Wrote the key of ${environment.name} to ${value.path}, readable only by you. Keep the phrase in another place: the file does not open without it.` };
}

async function runKeyImport(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  const file = readKeyFile(ctx.args[0]!);
  const opened = openKeyFile(file, await hiddenInput(ctx, deps, "passphrase", "Phrase", false));
  const plan = planKey(project, environment, opened.key);
  const from = { project: String(opened.project), environment: String(opened.environment) };
  const other = from.environment === environment.name ? [] : [`This key was exported from ${from.project} / ${from.environment}.`];
  const opens = plan.encryptedFiles ? `it opens ${many(plan.encryptedFiles, "encrypted file")}` : "there is nothing encrypted yet to try it on";
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base, from, ...plan, notes: other }, text: [`• Save the key of ${environment.name}: ${opens}`, ...other.map((n) => `! ${n}`)].join("\n") };
  for (const note of other) if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(`! ${note}`);
  if (!(await confirmed(ctx, `Save the key of ${environment.name} (${opens})?`))) return CANCELLED;
  const { log } = await logged(ctx, "key import", keyItem(project, environment), () => importKey(project, environment, opened, deps));
  return { data: { ...base, from, ...plan, notes: other, log }, text: [`${color.ok("✓")} Saved the key of ${environment.name}: ${opens}.`, ...other.map((n) => `! ${n}`)].join("\n") };
}

async function runKeyRemove(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const base = keyBase(project, environment);
  const plan = planRemoveKey(project, environment);
  const effect = `${many(plan.encryptedFiles, "encrypted file")} ${plan.encryptedFiles === 1 ? "stays" : "stay"} without a key here${plan.exportedAt ? `; there is a copy from ${plan.exportedAt.slice(0, 10)}` : "; there is no copy of it"}`;
  const notes = exportFirst(project, environment, "remove", plan.encryptedFiles);
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...base, ...plan, notes }, text: [`• Take the key of ${environment.name} out of the vault: ${effect}`, ...notes.map((n) => `! ${n}`)].join("\n") };
  const { log } = await logged(ctx, "key remove", keyItem(project, environment), () => removeKey(project, environment, textOption(ctx, "confirm-name"), deps));
  return { data: { ...base, removed: true, ...plan, log }, text: `${color.ok("✓")} Removed the key of ${environment.name} from the vault: ${effect}.` };
}

/** Gives Ansible the key of an environment of the project it runs in. */
function runKeyClient(ctx: Context, deps: AnsibleDeps): Result {
  if ((deps.stdoutIsTty ?? (() => Boolean(process.stdout.isTTY)))()) throw error.usage("This command gives a key to Ansible, never to a terminal.");
  const label = textOption(ctx, "vault-id") ?? "";
  const project = projectAt((deps.cwd ?? (() => process.cwd()))(), deps);
  if (!project) throw error.notFound("This folder is not part of a registered Ansible project.");
  requireFolder(project);
  const environment = readEnvironments(project.path).environments.find((e) => vaultLabel(e.name) === label);
  if (!environment) throw error.notFound(`The project ${project.name} has no environment "${label}".`, { environment: label });
  const key = (ctx.options.next === true ? nextKey : environmentKey)(project.name, environment.name);
  if (key === undefined) throw error.credentials(`The key of ${environment.name} is not in the vault.`, { environment: environment.name });
  (deps.emitKey ?? emitKeyAndExit)(key);
  return { data: {}, text: "" };
}

/* --------------------------------------------------------------- Playbooks */

const RUN_STATUSES: readonly AnsibleRunStatus[] = ["running", "succeeded", "failed", "cancelled", "timed_out", "interrupted"];
const PLAYBOOK_CODES = [...CONNECT_CODES, ExitCode.INTERRUPTED];

const PLAYBOOK_RUN_OPTIONS: OptionDefinition[] = [
  ...TARGET_OPTIONS,
  { name: "--limit", aliases: ["-l"], description: "Only these machines or groups, such as web or web:!web-02.", argument: { name: "pattern" } },
  { name: "--tag", aliases: ["-t"], description: "Run only tasks with this tag; repeat for more than one.", argument: { name: "tag" }, repeatable: true },
  { name: "--skip-tag", description: "Skip tasks with this tag; repeat for more than one.", argument: { name: "tag" }, repeatable: true },
  { name: "--var", description: "Extra variable as name=value; repeat for more than one. Secrets are refused.", argument: { name: "name=value" }, repeatable: true },
  { name: "--start-at", description: "Start the playbook at the task with this exact name.", argument: { name: "task" } },
  { name: "--timeout", description: `Timeout in seconds (default ${DEFAULT_TIMEOUT_SECONDS}, max ${MAX_TIMEOUT_SECONDS}).`, argument: { name: "seconds" } },
  DRY_RUN_OPTION,
  YES_OPTION,
];

function formatPlaybookPlan(plan: PlaybookPlan): string {
  const vars = Object.entries(plan.vars).map(([k, v]) => `${k}=${v}`);
  return [
    `${plan.kind === "simulate" ? "Simulate" : "Run"} ${plan.file} in ${plan.project} / ${plan.environment}`,
    `Machines (${plan.hostCount}): ${plan.hosts.join(", ")}`,
    `Tasks (${plan.tasks.length}): ${plan.tasks.map((t) => t.name).join(", ") || "-"}`,
    `Tags: ${plan.tags.join(", ") || "-"}`,
    ...(plan.selectedTags.length ? [`Selected tags: ${plan.selectedTags.join(", ")}`] : []),
    ...(plan.skipTags.length ? [`Skipped tags: ${plan.skipTags.join(", ")}`] : []),
    ...(plan.limit ? [`Limit: ${plan.limit}`] : []),
    ...(plan.startAt ? [`Start at: ${plan.startAt}`] : []),
    ...(vars.length ? [`Variables: ${vars.join(", ")}`] : []),
    ...(plan.parentRunId ? [`Retry of: ${plan.parentRunId}`] : []),
    ...plan.warnings.map((w) => `! ${w}`),
  ].join("\n");
}

function formatAdhocPlan(plan: AdhocPlan): string {
  return [
    `Ad-hoc ${plan.module} on ${plan.target} in ${plan.project} / ${plan.environment}`,
    `Machines (${plan.hostCount}): ${plan.hosts.join(", ")}`,
    `Module: ${plan.module}`,
    ...(plan.args ? [`Args: ${plan.args}`] : []),
    ...plan.warnings.map((w) => `! ${w}`),
  ].join("\n");
}

function formatHostMark(status: AnsibleHostSummary["status"]): string {
  if (status === "ok" || status === "changed") return color.ok("✓");
  if (status === "skipped") return color.dim("-");
  return color.error("✗");
}

function formatExecutionSummary(res: ExecutionResult): string {
  const entries = Object.entries(res.hosts);
  const failed = entries.filter(([, h]) => h.status === "failed" || h.status === "unreachable");
  const others = entries.filter(([, h]) => h.status !== "failed" && h.status !== "unreachable");
  const ordered = [...failed, ...others];
  const width = ordered.length ? Math.max(...ordered.map(([name]) => name.length)) : 0;
  const lines = ordered.flatMap(([host, h]) => [
    `${formatHostMark(h.status)} ${host.padEnd(width)}  ${h.status.padEnd(11)}  ok=${h.ok} changed=${h.changed} skipped=${h.skipped} failed=${h.failed} unreachable=${h.unreachable}`,
    ...(h.failedTask ? [`    task: ${h.failedTask}`] : []),
    ...(h.message ? [`    ${color.dim(h.message)}`] : []),
  ]);
  return [
    ...lines,
    ...(res.run.eventsTruncated ? ["! Output was truncated in history due to size limits."] : []),
    `Run ${res.run.id}  ${res.run.status}`,
  ].join("\n");
}

function attachEventStream(ctx: Context, action: string) {
  const log = openRunLog(`ansible-${action.replaceAll(" ", "-")}`, { json: ctx.json });
  const onEvent = (event: AnsibleEvent) => {
    if (event.type === "play_start") {
      log.event({ action, status: "info", item: event.play, play: event.play, message: `Play: ${event.play}` });
      if (!ctx.json) ctx.stdout(`Play: ${event.play}`);
    } else if (event.type === "task_start") {
      log.event({ action, status: "start", item: event.task, task: event.task, message: event.task });
      if (!ctx.json) ctx.stdout(`Task: ${event.task}`);
    } else if (event.type === "host_result") {
      const logStatus = event.status === "failed" || event.status === "unreachable" ? "fail" : event.status === "skipped" ? "skip" : "ok";
      log.event({
        action,
        status: logStatus,
        item: event.host,
        host: event.host,
        task: event.task,
        hostStatus: event.status,
        changed: event.changed,
        ...(event.durationMs !== null ? { durationMs: event.durationMs } : {}),
        ...(event.message ? { message: event.message } : {}),
        ...(event.diff ? { diff: event.diff } : {}),
      });
      if (!ctx.json) {
        const mark = formatHostMark(event.status);
        const detail = event.message ?? event.stdout?.split(/\r?\n/)[0] ?? "";
        ctx.stdout(`  ${mark} ${event.host}  ${event.status}${detail ? `  ${detail}` : ""}`);
      }
    } else if (event.type === "recap") {
      log.event({ action, status: "info", item: "recap", message: "Recap" });
    }
  };
  return { log, onEvent };
}

function runPlaybookList(ctx: Context, deps: PlaybookDeps): Result {
  const project = resolveProject(ctx.args[0] ?? textOption(ctx, "project"), deps);
  const res = listPlaybooks(project);
  touchProject(project.name, deps);
  return {
    data: res,
    text: res.playbooks.length
      ? table(
        ["FILE", "PLAYS", "TARGET", "ERROR"],
        res.playbooks.map((p) => [
          p.file,
          p.error ? "-" : String(p.plays.length),
          p.error ? "-" : p.plays.map((pl) => pl.hosts ?? pl.importPlaybook ?? "-").join(", ") || "-",
          p.error ?? "",
        ]),
      )
      : `No playbook found in ${project.name}.`,
  };
}

async function runPlaybookShow(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const detail = await showPlaybook(project, environment, ctx.args[0]!, deps);
  touchProject(project.name, deps);
  return {
    data: detail,
    text: [
      `${detail.file} in ${detail.project} / ${detail.environment}`,
      `Machines (${detail.hosts.length}): ${detail.hosts.join(", ") || "-"}`,
      `Tags: ${detail.tags.join(", ") || "-"}`,
      ...(detail.tasks.length ? ["", table(["PLAY", "TASK", "TAGS"], detail.tasks.map((t) => [t.play, t.name, t.tags.join(", ") || "-"]))] : []),
      ...detail.warnings.map((w) => `! ${w}`),
    ].join("\n"),
  };
}

async function runPlaybookSyntax(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = resolveProject(textOption(ctx, "project"), deps);
  const envName = textOption(ctx, "env");
  const { environments } = readEnvironments(project.path);
  const environment = envName !== undefined || environments.length === 1
    ? resolveEnvironment(project, envName)
    : environments.length > 1
      ? resolveEnvironment(project, undefined)
      : undefined;
  const res = await checkPlaybookSyntax(project, environment, ctx.args[0]!, deps);
  if (res.valid) {
    return { data: res, text: `${color.ok("✓")} ${res.file}: syntax is valid.` };
  }
  const where = res.line !== null ? `${res.file}:${res.line}${res.column !== null ? `:${res.column}` : ""}` : res.file;
  return { code: ExitCode.CONFIG, data: res, text: `${color.error("✗")} ${where}: ${res.cause}` };
}

function playbookOptionsFromCtx(ctx: Context) {
  const rawTimeout = textOption(ctx, "timeout");
  return {
    limit: textOption(ctx, "limit"),
    tags: listOption(ctx, "tag"),
    skipTags: listOption(ctx, "skip-tag"),
    rawVars: listOption(ctx, "var"),
    startAt: textOption(ctx, "start-at"),
    timeoutSeconds: rawTimeout === undefined ? undefined : Number(rawTimeout),
    diff: ctx.options.diff === true,
  };
}

async function confirmPlanOrRefuse(ctx: Context, plan: PlaybookPlan | AdhocPlan, planText: string, question: string): Promise<Result | null> {
  if (ctx.options.yes === true) return null;
  if (!ctx.interactive) {
    return {
      code: ExitCode.USAGE,
      data: { dryRun: true, confirmed: false, plan },
      text: `${planText}\n\n${question} Confirmation required: pass --yes in non-interactive runs, or --dry-run to only view the plan.`,
    };
  }
  ctx.stderr(planText);
  return (await confirm(question)) ? null : CANCELLED;
}

async function runPlaybookExecution(ctx: Context, deps: PlaybookDeps, kind: "run" | "simulate"): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const plan = await planPlaybook(project, environment, ctx.args[0]!, kind, playbookOptionsFromCtx(ctx), deps);
  const planText = formatPlaybookPlan(plan);
  if (ctx.options["dry-run"]) {
    return { data: { dryRun: true, plan }, text: planText };
  }
  const needsConfirm = kind === "run" || plan.checkModeDisabled.length > 0;
  if (needsConfirm) {
    const question = kind === "simulate"
      ? `Simulate ${plan.file} on ${many(plan.hostCount, "machine")} (tasks with check_mode disabled will still run)?`
      : `Run ${plan.file} on ${many(plan.hostCount, "machine")} in ${environment.name}?`;
    const refused = await confirmPlanOrRefuse(ctx, plan, planText, question);
    if (refused) return refused;
  }
  const { log, onEvent } = attachEventStream(ctx, `playbook ${kind}`);
  const exec = await executePlaybook(plan, { onEvent, signal: deps.signal }, deps);
  touchProject(project.name, deps);
  return {
    ...(exec.exitCode ? { code: exec.exitCode } : {}),
    data: { id: exec.run.id, kind: exec.run.kind, status: exec.run.status, project: exec.run.project, environment: exec.run.environment, target: exec.run.target, parentRunId: exec.run.parentRunId, hosts: exec.hosts, failedHosts: exec.failedHosts, events: exec.run.events, eventsTruncated: exec.run.eventsTruncated, log: log.path },
    text: formatExecutionSummary(exec),
  };
}

async function runPlaybookRetry(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const rawTimeout = textOption(ctx, "timeout");
  const plan = await planRetry(ctx.args[0]!, { timeoutSeconds: rawTimeout === undefined ? undefined : Number(rawTimeout) }, deps);
  const planText = formatPlaybookPlan(plan);
  if (ctx.options["dry-run"]) {
    return { data: { dryRun: true, plan }, text: planText };
  }
  const refused = await confirmPlanOrRefuse(ctx, plan, planText, `Retry ${plan.file} on ${many(plan.hostCount, "machine")} in ${plan.environment}?`);
  if (refused) return refused;
  const { log, onEvent } = attachEventStream(ctx, "playbook retry");
  const exec = await executePlaybook(plan, { onEvent, signal: deps.signal }, deps);
  return {
    ...(exec.exitCode ? { code: exec.exitCode } : {}),
    data: { id: exec.run.id, kind: exec.run.kind, status: exec.run.status, project: exec.run.project, environment: exec.run.environment, target: exec.run.target, parentRunId: exec.run.parentRunId, hosts: exec.hosts, failedHosts: exec.failedHosts, events: exec.run.events, eventsTruncated: exec.run.eventsTruncated, log: log.path },
    text: formatExecutionSummary(exec),
  };
}

async function runPlaybookCancel(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const res = await cancelPlaybookRun(ctx.args[0]!, deps);
  const text = res.alreadyFinished
    ? `Execution ${res.id} has already finished (${res.status}).`
    : res.status === "cancelled"
      ? `${color.ok("✓")} Cancelled execution ${res.id}.`
      : `Sent cancel signal to execution ${res.id} (current status: ${res.status}).`;
  return { data: res, text };
}

async function runAdhocCommand(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const { project, environment } = targetOf(ctx, deps);
  const rawTimeout = textOption(ctx, "timeout");
  const plan = await planAdhoc(project, environment, ctx.args[0]!, {
    module: textOption(ctx, "module") ?? DEFAULT_ADHOC_MODULE,
    args: textOption(ctx, "args"),
    timeoutSeconds: rawTimeout === undefined ? undefined : Number(rawTimeout),
  }, deps);
  const planText = formatAdhocPlan(plan);
  if (ctx.options["dry-run"]) {
    return { data: { dryRun: true, plan }, text: planText };
  }
  const refused = await confirmPlanOrRefuse(ctx, plan, planText, `Run ${plan.module} on ${many(plan.hostCount, "machine")} in ${environment.name}?`);
  if (refused) return refused;
  const { log, onEvent } = attachEventStream(ctx, "adhoc");
  const exec = await executeAdhoc(plan, { onEvent, signal: deps.signal }, deps);
  touchProject(project.name, deps);
  return {
    ...(exec.exitCode ? { code: exec.exitCode } : {}),
    data: { id: exec.run.id, kind: exec.run.kind, status: exec.run.status, project: exec.run.project, environment: exec.run.environment, target: exec.run.target, hosts: exec.hosts, failedHosts: exec.failedHosts, events: exec.run.events, eventsTruncated: exec.run.eventsTruncated, log: log.path },
    text: formatExecutionSummary(exec),
  };
}

function runHistoryList(ctx: Context, deps: PlaybookDeps): Result {
  const project = textOption(ctx, "project");
  const status = textOption(ctx, "status") as AnsibleRunStatus | undefined;
  const rawLimit = textOption(ctx, "limit");
  const limit = rawLimit === undefined ? undefined : Number(rawLimit);
  if (rawLimit !== undefined && (!Number.isInteger(limit) || limit! < 1)) {
    throw error.usage(`Invalid --limit "${rawLimit}". Use a positive integer.`, { option: "--limit" });
  }
  const runs = listRuns({ project, status, limit }, deps);
  return {
    data: { runs },
    text: runs.length
      ? table(
        ["ID", "PROJECT", "ENV", "KIND", "TARGET", "STATUS", "ACTOR", "STARTED"],
        runs.map((r) => [r.id, r.project, r.environment, r.kind, r.target, r.status, r.actor, r.startedAt.slice(0, 19).replace("T", " ")]),
      )
      : "No Ansible execution recorded yet.",
  };
}

function runHistoryShow(ctx: Context, deps: PlaybookDeps): Result {
  const run = getRun(ctx.args[0]!, deps);
  if (!run) throw error.notFound(`No Ansible execution "${ctx.args[0]}" found in history.`, { id: ctx.args[0] });
  const hostEntries = Object.entries(run.hosts);
  const lines = [
    `${run.id}  ${run.status}  (${run.kind})`,
    `Project  ${run.project} / ${run.environment}`,
    `Target   ${run.target}`,
    `Actor    ${run.actor}`,
    `Started  ${run.startedAt}${run.finishedAt ? `  Finished  ${run.finishedAt}` : ""}`,
    ...(run.parentRunId ? [`Retry of ${run.parentRunId}`] : []),
    ...(hostEntries.length ? ["", table(["MACHINE", "STATUS", "OK", "CHANGED", "FAILED", "UNREACHABLE", "SKIPPED"], hostEntries.map(([name, h]) => [name, h.status, String(h.ok), String(h.changed), String(h.failed), String(h.unreachable), String(h.skipped)]))] : []),
    ...(run.eventsTruncated ? ["! Events were truncated due to size limits."] : []),
  ];
  return { data: { run }, text: lines.join("\n") };
}

function playbookCommand(deps: PlaybookDeps): Command {
  const bin = `${manifest.bin} ansible playbook`;
  const FILE_ARG = { name: "file", description: "Playbook file path inside the project.", required: true } as const;
  const RUN_ARG = { name: "execution", description: "Execution identifier from ansible history list.", required: true } as const;
  return {
    name: "playbook",
    description: "List, inspect, check syntax, simulate, run, retry or cancel Ansible playbooks.",
    subcommands: [
      {
        name: "list",
        description: "List playbooks in the project with their plays and targets, reading only the files.",
        arguments: [{ name: "project", description: "Project name; optional when there is only one." }],
        options: [PROJECT_OPTION],
        exitCodes: PROJECT_CODES,
        examples: [`${bin} list --project infra`, `${bin} list --json`],
        run: (ctx) => runPlaybookList(ctx, deps),
      },
      {
        name: "show",
        description: "Show tasks in order, tags and reached machines using --list-tasks, --list-tags and --list-hosts.",
        arguments: [FILE_ARG],
        options: TARGET_OPTIONS,
        exitCodes: READ_CODES,
        examples: [`${bin} show playbooks/site.yml --project infra --environment production`],
        run: (ctx) => runPlaybookShow(ctx, deps),
      },
      {
        name: "syntax",
        description: "Check playbook syntax without connecting to any machine.",
        arguments: [FILE_ARG],
        options: TARGET_OPTIONS,
        exitCodes: READ_CODES,
        examples: [`${bin} syntax playbooks/site.yml --project infra`],
        run: (ctx) => runPlaybookSyntax(ctx, deps),
      },
      {
        name: "simulate",
        description: "Run a playbook in check mode with diffs (--check --diff) without applying changes.",
        arguments: [FILE_ARG],
        options: PLAYBOOK_RUN_OPTIONS,
        exitCodes: PLAYBOOK_CODES,
        examples: [`${bin} simulate playbooks/site.yml --project infra`, `${bin} simulate playbooks/site.yml --dry-run`],
        run: (ctx) => runPlaybookExecution(ctx, deps, "simulate"),
      },
      {
        name: "run",
        description: "Run a playbook with live per-machine progress and history.",
        arguments: [FILE_ARG],
        options: [{ name: "--diff", description: "Show file differences during execution." }, ...PLAYBOOK_RUN_OPTIONS],
        exitCodes: PLAYBOOK_CODES,
        examples: [`${bin} run playbooks/site.yml --dry-run`, `${bin} run playbooks/site.yml --project infra --yes`],
        run: (ctx) => runPlaybookExecution(ctx, deps, "run"),
      },
      {
        name: "retry",
        description: "Re-run a previous playbook execution only on the machines that failed or were unreachable.",
        arguments: [RUN_ARG],
        options: [{ name: "--timeout", description: `Timeout in seconds (default ${DEFAULT_TIMEOUT_SECONDS}, max ${MAX_TIMEOUT_SECONDS}).`, argument: { name: "seconds" } }, DRY_RUN_OPTION, YES_OPTION],
        exitCodes: PLAYBOOK_CODES,
        examples: [`${bin} retry <id> --dry-run`, `${bin} retry <id> --yes`],
        run: (ctx) => runPlaybookRetry(ctx, deps),
      },
      {
        name: "cancel",
        description: "Cancel a running Ansible execution on this machine.",
        arguments: [RUN_ARG],
        exitCodes: [ExitCode.NOT_FOUND, ExitCode.CONFIG],
        examples: [`${bin} cancel <id>`],
        run: (ctx) => runPlaybookCancel(ctx, deps),
      },
    ],
  };
}

function historyCommand(deps: PlaybookDeps): Command {
  const bin = `${manifest.bin} ansible history`;
  return {
    name: "history",
    description: "List and inspect stored Ansible executions.",
    subcommands: [
      {
        name: "list",
        description: "List recorded executions newest first, filtered by project or status.",
        options: [
          PROJECT_OPTION,
          { name: "--status", description: "Filter by execution status.", argument: { name: "status", values: [...RUN_STATUSES] } },
          { name: "--limit", description: "Maximum number of executions to show.", argument: { name: "number" } },
        ],
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} list`, `${bin} list --project infra --status failed`],
        run: (ctx) => runHistoryList(ctx, deps),
      },
      {
        name: "show",
        description: "Show one execution with per-machine totals and masked events.",
        arguments: [{ name: "execution", description: "Execution identifier.", required: true }],
        exitCodes: [ExitCode.NOT_FOUND, ExitCode.CONFIG],
        examples: [`${bin} show <id>`, `${bin} show <id> --json`],
        run: (ctx) => runHistoryShow(ctx, deps),
      },
    ],
  };
}

/** The `ansible` command; the tests pass a fake executor and terminal in `deps`. */
export function createAnsibleCommand(deps: PlaybookDeps = {}): Command {
  const bin = `${manifest.bin} ansible`;
  return {
    name: "ansible",
    description: "Ansible projects: machines, variables, secrets, keys, playbooks, Galaxy, modules, check, templates and diagnosis.",
    subcommands: [
      projectCommand(deps),
      {
        name: "inventory",
        description: "Read the inventory of an environment.",
        subcommands: [
          {
            name: "show",
            description: "Groups as a tree, machines with the address, the user and the port, and the names of the secrets.",
            longDescription: "Without the key of the environment, it shows what the files say in open text and tells that the key is missing. No value of a secret is shown.",
            arguments: [{ name: "project", description: "Project name; optional when there is only one." }],
            options: TARGET_OPTIONS,
            exitCodes: READ_CODES,
            examples: [`${bin} inventory show infra --env production`, `${bin} inventory show --json`],
            run: (ctx) => runInventoryShow(ctx, deps),
          },
        ],
      },
      hostCommand(deps),
      groupCommand(deps),
      varCommand(deps),
      secretCommand(deps),
      playbookCommand(deps),
      {
        name: "adhoc",
        description: "Run an Ansible module on a host pattern with plan, confirmation and history.",
        arguments: [{ name: "target", description: "Machine or group pattern, such as all, web or web-01.", required: true }],
        options: [
          { name: "--module", aliases: ["-m"], description: `Ansible module to run (default ${DEFAULT_ADHOC_MODULE}).`, argument: { name: "module" } },
          { name: "--args", aliases: ["-a"], description: "Arguments passed to the module. Secrets are refused.", argument: { name: "args" } },
          ...TARGET_OPTIONS,
          { name: "--timeout", description: `Timeout in seconds (default ${DEFAULT_TIMEOUT_SECONDS}, max ${MAX_TIMEOUT_SECONDS}).`, argument: { name: "seconds" } },
          DRY_RUN_OPTION,
          YES_OPTION,
        ],
        exitCodes: PLAYBOOK_CODES,
        examples: [`${bin} adhoc web --args uptime --dry-run`, `${bin} adhoc web --args uptime --yes`, `${bin} adhoc web --module service --args "name=nginx state=restarted" --yes`],
        run: (ctx) => runAdhocCommand(ctx, deps),
      },
      historyCommand(deps),
      ...ansibleToolCommands(deps),
      {
        name: "ping",
        description: "Test the connection with the machines, each with its state and reason.",
        longDescription: "Ends with an error when a machine is not reached, with the result of all of them. The SSH identity check is always on.",
        options: [{ name: "--limit", aliases: ["-l"], description: "Only these machines or groups, such as web or web:!web-02.", argument: { name: "pattern" } }, ...TARGET_OPTIONS],
        exitCodes: CONNECT_CODES,
        examples: [`${bin} ping --project infra --env production`, `${bin} ping --limit web --json`],
        run: (ctx) => runPing(ctx, deps),
      },
      {
        name: "facts",
        description: "System, processor, memory, disks, addresses and Python of a machine.",
        arguments: [{ name: "machine", description: "Name of the machine in the inventory.", required: true }],
        options: TARGET_OPTIONS,
        exitCodes: CONNECT_CODES,
        examples: [`${bin} facts web-01 --project infra --env production`, `${bin} facts web-01 --json`],
        run: (ctx) => runFacts(ctx, deps),
      },
      {
        name: "doctor",
        description: "Check the version of Ansible, ansible.cfg, the environments, the keys and the collections, each with its solution.",
        arguments: [{ name: "project", description: "Project name; optional when there is only one." }],
        options: [PROJECT_OPTION],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND],
        examples: [`${bin} doctor infra`, `${bin} doctor --json`],
        run: (ctx) => runDoctor(ctx, deps),
      },
      {
        name: "key",
        description: "Keep the key that opens the secrets of each environment.",
        subcommands: [
          {
            name: "list",
            description: "State of the key of each environment: if it is saved, if it opens the files and when it was exported.",
            arguments: [{ name: "project", description: "Project name; optional when there is only one." }],
            options: [PROJECT_OPTION],
            exitCodes: READ_CODES,
            examples: [`${bin} key list infra`, `${bin} key list --json`],
            run: (ctx) => runKeyList(ctx, deps),
          },
          {
            name: "set",
            description: "Save the key that an environment already uses; it has to open the encrypted files.",
            longDescription: "The key comes from the standard input or from a hidden field, never from an argument.",
            options: [{ name: "--key-stdin", description: "Read the key from the standard input." }, ...TARGET_OPTIONS, DRY_RUN_OPTION, YES_OPTION],
            exitCodes: EDIT_CODES,
            examples: [`${bin} key set --project infra --env production`, `${bin} key set --env production --key-stdin --yes < ~/.vault_pass`],
            run: (ctx) => runKeySet(ctx, deps),
          },
          {
            name: "generate",
            description: "Create a random key for an environment that has no key and nothing encrypted.",
            options: [...TARGET_OPTIONS, DRY_RUN_OPTION, YES_OPTION],
            exitCodes: EDIT_CODES,
            examples: [`${bin} key generate --project infra --env production --dry-run`, `${bin} key generate --env production --yes`],
            run: (ctx) => runKeyGenerate(ctx, deps),
          },
          {
            name: "rotate",
            description: "Change the key of an environment and encrypt all its files again, or leave everything as it was.",
            longDescription: "It copies the encrypted files first, includes the values with !vault and tells where the copy is. The old key only leaves the vault after the new one opened everything. A rotation that was cut in the middle is finished by the next one.",
            options: [CONFIRM_NAME_OPTION, ...TARGET_OPTIONS, DRY_RUN_OPTION],
            exitCodes: READ_CODES,
            examples: [`${bin} key rotate --env production --dry-run`, `${bin} key rotate --project infra --env production --confirm-name production`],
            run: (ctx) => runKeyRotate(ctx, deps),
          },
          {
            name: "export",
            description: "Write a copy of the key in a file encrypted by a phrase.",
            longDescription: `The phrase needs at least ${MIN_PHRASE} characters. The file is readable only by its owner, and an existing one is never overwritten.`,
            options: [{ name: "--out", description: "File to create.", argument: { name: "file" }, required: true }, PHRASE_OPTION, { name: "--allow-in-repo", description: "Accept a place inside a Git repository." }, ...TARGET_OPTIONS, DRY_RUN_OPTION],
            exitCodes: EDIT_CODES,
            examples: [`${bin} key export --env production --out ~/production.svkey`, `${bin} key export --env production --out ~/production.svkey --passphrase-stdin < phrase.txt`],
            run: (ctx) => runKeyExport(ctx, deps),
          },
          {
            name: "import",
            description: "Save a key from an exported file; it has to open the encrypted files.",
            arguments: [{ name: "file", description: "File written by key export.", required: true }],
            options: [PHRASE_OPTION, ...TARGET_OPTIONS, DRY_RUN_OPTION, YES_OPTION],
            exitCodes: EDIT_CODES,
            examples: [`${bin} key import ~/production.svkey --env production`, `${bin} key import ~/production.svkey --env production --passphrase-stdin --yes < phrase.txt`],
            run: (ctx) => runKeyImport(ctx, deps),
          },
          {
            name: "remove",
            description: "Take the key of an environment out of the vault; the files stay encrypted.",
            options: [CONFIRM_NAME_OPTION, ...TARGET_OPTIONS, DRY_RUN_OPTION],
            exitCodes: READ_CODES,
            examples: [`${bin} key remove --env production --dry-run`, `${bin} key remove --env production --confirm-name production`],
            run: (ctx) => runKeyRemove(ctx, deps),
          },
          {
            name: "client",
            description: "Called by Ansible to receive the key of an environment.",
            hidden: true,
            options: [{ name: "--vault-id", description: "Environment asked for by Ansible.", argument: { name: "environment" }, required: true }, { name: "--next", description: "Give the new key of a rotation.", hidden: true }],
            exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND],
            run: (ctx) => runKeyClient(ctx, deps),
          },
        ],
      },
    ],
  };
}

export const ansibleCommand = createAnsibleCommand();
