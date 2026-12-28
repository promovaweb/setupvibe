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
 * No output has the value of a secret: whatever Ansible answers goes through
 * the mask of `shared/ansible/run.ts`. `key client` is not for people: Ansible
 * calls it to receive the key of an environment, and it refuses a terminal.
 *
 * Exit codes: 2 invalid input or missing confirmation, 3 the files changed, or
 * Ansible refused the inventory or the result, 4 the vault does not open, 5 a
 * machine did not answer, 6 Ansible, project, environment, machine, group or
 * variable not found, 7 no permission on a file, 130 confirmation declined.
 */
import { diagnose, pingHosts, readFacts, reasonHint, type HostCheck, type HostFacts } from "../ansible/connect.ts";
import { requireExpectedPlan } from "../ansible/files.ts";
import { addGroup, addHost, applyEdit, planEdit, removeGroup, removeHost, removeVariable, setHost, setVariable, type InventoryEdit, type VariableScope } from "../ansible/inventory-edit.ts";
import { EnvironmentFiles, readInventory, type EnvironmentInventory, type InventoryGroup, type InventoryHostDetail } from "../ansible/inventory.ts";
import { addHint, addProject, createProject, DEFAULT_ENVIRONMENT, keptKeys, listProjects, planNewProject, planProject, projectAt, projectDetail, projectExists, readEnvironments, removeProject, requireFolder, requireProject, resolveEnvironment, resolveProject, touchProject, type AnsibleEnvironment, type AnsibleProject } from "../ansible/projects.ts";
import { emitKeyAndExit, environmentKey, vaultLabel, type AnsibleDeps } from "../ansible/run.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { color } from "../core/cli/format.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { openRunLog } from "../state/log.ts";
import { formatBytes } from "../tailscale/status.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

const PROJECT_CODES = [ExitCode.CONFIG, ExitCode.NOT_FOUND];
const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const CONNECT_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const EDIT_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

const PROJECT_OPTION: OptionDefinition = { name: "--project", aliases: ["-p"], description: "Project to use; optional when there is only one.", argument: { name: "name" } };
const ENV_OPTION: OptionDefinition = { name: "--env", aliases: ["-e"], description: "Environment to use; optional when the project has only one.", argument: { name: "name" } };
const TARGET_OPTIONS = [PROJECT_OPTION, ENV_OPTION];
const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
const EXPECT_OPTION: OptionDefinition = { name: "--expect", description: "Digest of the plan that was read; refuses to write when the files changed since.", argument: { name: "digest" } };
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

const textOption = (ctx: Context, name: string) => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};
/** Values of an option given more than once. */
const listOption = (ctx: Context, name: string) => textOption(ctx, name)?.split("\n");

/** Plain table: one header and one line per row, columns padded to the widest value. */
function table(header: string[], rows: string[][]): string {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

/** Text of a value, with `-` for an absent one. */
const shown = (value: unknown) => (value === null || value === undefined || value === "" ? "-" : typeof value === "string" ? value : JSON.stringify(value));
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** Writes the start and the end of a change to the run log; `--json` also prints them on stdout. */
async function logged<T>(ctx: Context, action: string, item: string, work: () => Promise<T> | T): Promise<{ value: T; log: string }> {
  const log = openRunLog(`ansible-${action.replaceAll(" ", "-")}`, { json: ctx.json });
  const started = Date.now();
  log.event({ item, action, status: "start" });
  try {
    const value = await work();
    log.event({ item, action, status: "ok", durationMs: Date.now() - started });
    return { value, log: log.path };
  } catch (e) {
    log.event({ item, action, status: "fail", durationMs: Date.now() - started, message: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

const CANCELLED: Result = { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };

/** Confirmation of a change: `--yes`, or an answer in a terminal. */
async function confirmed(ctx: Context, question: string): Promise<boolean> {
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

async function runProjectRemove(ctx: Context, deps: AnsibleDeps): Promise<Result> {
  const project = requireProject(ctx.args[0]!, deps);
  const keysKept = keptKeys(project);
  const keys = keysKept.length ? ` The ${keysKept.length === 1 ? "key" : "keys"} of ${keysKept.join(", ")} ${keysKept.length === 1 ? "stays" : "stay"} in the vault.` : "";
  const description = `Take ${project.name} out of the list; the folder ${project.path} stays.${keys}`;
  if (ctx.options["dry-run"]) return { data: { dryRun: true, name: project.name, keysKept, steps: [{ id: "ansible-project-remove", description }] }, text: `• ${description}` };
  if (!(await confirmed(ctx, `Take ${project.name} out of the list?`))) return CANCELLED;
  const { log } = await logged(ctx, "project remove", project.name, () => removeProject(project.name, deps));
  return { data: { name: project.name, removed: true, keysKept, log }, text: `${color.ok("✓")} Removed ${project.name} from the list. The folder was not changed.${keys}` };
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
        longDescription: "Numbers and booleans are written as such, and anything else as text. A name that looks like a secret is refused: use ansible secret set, which encrypts the value.",
        arguments: [VARIABLE_ARGUMENT, { name: "value", description: "Value of the variable.", required: true }],
        options: [...SCOPE_OPTIONS, ...EDIT_OPTIONS],
        exitCodes: EDIT_CODES,
        examples: [`${bin} set http_port 8080 --group web --dry-run`, `${bin} set http_port 8080 --group web --yes`],
        run: (ctx) => runEdit(ctx, deps, "var set", ctx.args[0]!, setVariable(ctx.args[0]!, ctx.args[1]!, scopeOf(ctx))),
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
    ...(h.reason ? [`    ${reasonHint(h.reason, h.host)}`] : []),
    ...(h.message ? [`    ${color.dim(h.message)}`] : []),
  ]);
  const text = [...lines, `${result.reached} of ${many(result.hosts.length, "machine")} reached.`].join("\n");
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
  const facts = await readFacts(project, environment, ctx.args[0]!, deps);
  touchProject(project.name, deps);
  return { data: { project: project.name, environment: environment.name, facts }, text: factsText(facts) };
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

/* --------------------------------------------------------------------- Key */

/** Gives Ansible the key of an environment of the project it runs in. */
function runKeyClient(ctx: Context, deps: AnsibleDeps): Result {
  if ((deps.stdoutIsTty ?? (() => Boolean(process.stdout.isTTY)))()) throw error.usage("This command gives a key to Ansible, never to a terminal.");
  const label = textOption(ctx, "vault-id") ?? "";
  const project = projectAt((deps.cwd ?? (() => process.cwd()))(), deps);
  if (!project) throw error.notFound("This folder is not part of a registered Ansible project.");
  requireFolder(project);
  const environment = readEnvironments(project.path).environments.find((e) => vaultLabel(e.name) === label);
  if (!environment) throw error.notFound(`The project ${project.name} has no environment "${label}".`, { environment: label });
  const key = environmentKey(project.name, environment.name);
  if (key === undefined) throw error.credentials(`The key of ${environment.name} is not in the vault.`, { environment: environment.name });
  (deps.emitKey ?? emitKeyAndExit)(key);
  return { data: {}, text: "" };
}

/** The `ansible` command; the tests pass a fake executor and terminal in `deps`. */
export function createAnsibleCommand(deps: AnsibleDeps = {}): Command {
  const bin = `${manifest.bin} ansible`;
  return {
    name: "ansible",
    description: "Ansible projects: machines, variables, connection test and diagnosis.",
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
        description: "Keys of the environments.",
        hidden: true,
        subcommands: [
          {
            name: "client",
            description: "Called by Ansible to receive the key of an environment.",
            hidden: true,
            options: [{ name: "--vault-id", description: "Environment asked for by Ansible.", argument: { name: "environment" }, required: true }],
            exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND],
            run: (ctx) => runKeyClient(ctx, deps),
          },
        ],
      },
    ],
  };
}

export const ansibleCommand = createAnsibleCommand();
