/**
 * `ansible galaxy`, `module`, `lint` and `template`, of every edition but
 * Windows (spec 0113). They follow the rules of `ansible.ts`: the difference
 * or the plan with `--dry-run`, the confirmation, and `--expect <digest>`.
 *
 * `galaxy install` and `upgrade` take no name nor address: they bring only
 * what the requirements file of the project asks. When Ansible fails, the
 * command fails too, and its data tells what entered before that.
 *
 * What `lint run` finds is a result, so it ends with 0 and `ok: false`; with
 * `--strict` it ends with 1. `lint fix` works in a copy of the project and
 * writes only the difference that was confirmed.
 *
 * Exit codes: 1 Ansible failed, 2 invalid input or missing confirmation, 3 the
 * files changed since the plan or the settings of the project are broken, 4
 * the server refused the credentials, 5 network or time limit, 6 not found, 7
 * no permission on a file, 130 cancelled.
 */
import { createHash } from "node:crypto";
import { applyGalaxy, listGalaxy, planGalaxy, planGalaxyRemoval, removeGalaxy, type GalaxyAction, type GalaxyFailureReason, type GalaxyItem, type GalaxyKind, type GalaxyPlan } from "../ansible/galaxy.ts";
import { applyLintFix, FIXABLE_RULES, lintProject, planLintFix, type LintFixPlan, type LintReport } from "../ansible/lint.ts";
import { docText, MAX_MODULES_PER_PAGE, MODULES_PER_PAGE, searchModules, showModule, type ModuleOption } from "../ansible/modules.ts";
import { resolveProject, touchProject, type AnsibleProject } from "../ansible/projects.ts";
import type { PlaybookDeps } from "../ansible/playbooks.ts";
import { applyTemplate, listTemplates, planTemplate, showTemplate, type TemplatePlan } from "../ansible/templates.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { color } from "../core/cli/format.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { CANCELLED, confirmed, CONNECT_CODES, EDIT_CODES, EXPECT_OPTION, listOption, logged, many, PROJECT_OPTION, READ_CODES, table, TARGET_OPTIONS, textOption, YES_OPTION } from "./ansible.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

/** A reading leaves nothing in the project, not even the log that `ansible.cfg` may ask for. */
const quiet = (deps: PlaybookDeps): PlaybookDeps => ({ ...deps, own: { ANSIBLE_LOG_PATH: "/dev/null", ...deps.own } });

const projectOf = (ctx: Context, deps: PlaybookDeps, argument?: string) => resolveProject(argument ?? textOption(ctx, "project"), deps);

/** Refuses a run whose plan is not the one that was read. */
function requireExpected(ctx: Context, digest: string): void {
  const expected = textOption(ctx, "expect");
  if (expected !== undefined && expected !== digest) throw error.config("The plan changed since it was read. Nothing was done: read the plan again and confirm it.", { reason: "changed", digest });
}

/**
 * Gives `work` a signal that Ctrl+C and the cancellation of the service abort,
 * so a program stops and temporary folders are deleted before the end.
 */
async function cancellable<T>(deps: PlaybookDeps, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  if (deps.signal) return work(deps.signal);
  const controller = new AbortController();
  const abort = () => controller.abort();
  const others = process.listeners("SIGINT") as NodeJS.SignalsListener[];
  for (const listener of others) process.removeListener("SIGINT", listener);
  for (const name of ["SIGINT", "SIGTERM"] as const) process.on(name, abort);
  try {
    return await work(controller.signal);
  } finally {
    for (const name of ["SIGINT", "SIGTERM"] as const) process.removeListener(name, abort);
    for (const listener of others) process.on("SIGINT", listener);
  }
}

/* ------------------------------------------------------------------ Galaxy */

async function runGalaxyList(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = projectOf(ctx, deps, ctx.args[0]);
  const list = await listGalaxy(project, deps);
  touchProject(project.name, deps);
  const note = (i: GalaxyItem) => (i.missing ? "asked and missing" : [i.requested ? "asked" : "", i.used ? "" : "not in use", i.locked ? "not removable" : ""].filter(Boolean).join(", "));
  const rows = [...list.roles, ...list.collections].map((i) => [i.kind, i.name, i.version ?? "-", i.origin.kind, i.path ?? i.folder, note(i)]);
  return { data: list, text: [rows.length ? table(["KIND", "NAME", "VERSION", "FROM", "FOLDER", "NOTE"], rows) : `${project.name} has no role or collection.`, ...list.warnings.map((w) => `! ${w}`)].join("\n") };
}

const STEP_MARKS = { install: "+", upgrade: "↑", replace: "~", keep: "=" } as const;
const planLines = (plan: GalaxyPlan) => plan.items.map((i) => `  ${STEP_MARKS[i.action]} ${i.action} ${i.kind} ${i.name}${i.version ? ` ${i.version}` : ""}${i.installed ? ` (has ${i.installed})` : ""} in ${i.folder}${i.note ? `. ${i.note}` : ""}`);

const FAILURE_CODES: Record<GalaxyFailureReason, ExitCode> = {
  timeout: ExitCode.NETWORK_OR_API, offline: ExitCode.NETWORK_OR_API, access: ExitCode.CREDENTIALS, cancelled: ExitCode.INTERRUPTED, failed: ExitCode.GENERIC_ERROR,
};

async function runGalaxyChange(ctx: Context, deps: PlaybookDeps, action: GalaxyAction): Promise<Result> {
  const project = projectOf(ctx, deps);
  const plan = planGalaxy(project, action, deps);
  const files = [...new Set(plan.items.map((i) => i.file))].join(", ");
  const nothing = `• ${project.name} already has everything that ${files} asks.`;
  const text = [`${action === "install" ? "Install" : "Upgrade"} what ${files} of ${project.name} asks, from the network`, ...planLines(plan)].join("\n");
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...plan }, text: plan.unchanged ? nothing : `${text}\nDigest ${plan.digest}` };
  requireExpected(ctx, plan.digest);
  if (plan.unchanged) return { data: { ...plan, ok: true, changed: false }, text: nothing };
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `${action === "install" ? "Install" : "Upgrade"} what ${files} asks?`))) return CANCELLED;
  const { value: outcome, log } = await logged(ctx, `galaxy ${action}`, project.name, () => cancellable(deps, (signal) => applyGalaxy(project, action, { expected: plan.digest, signal }, deps)), (o) => o.failure?.message);
  const added = outcome.added.map((a) => `${a.name}${a.version ? ` ${a.version}` : ""}`).join(", ");
  const data = { ...outcome, changed: outcome.added.length > 0, digest: plan.digest, log };
  if (outcome.failure) return { code: FAILURE_CODES[outcome.failure.reason], data, text: `${outcome.failure.message}${added ? ` Before that, these entered: ${added}.` : ""}` };
  return { data, text: `${color.ok("✓")} ${added ? `${project.name} now has ${added}.` : `Nothing new for ${project.name}: what it has is already the version it asks for.`}` };
}

async function runGalaxyRemove(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = projectOf(ctx, deps);
  const kind = textOption(ctx, "kind");
  if (kind !== "role" && kind !== "collection") throw error.usage("Say what to remove with --kind role or --kind collection.", { option: "--kind", field: "kind" });
  const plan = await planGalaxyRemoval(project, { kind: kind as GalaxyKind, name: ctx.args[0]!, folder: textOption(ctx, "folder") }, deps);
  const digest = createHash("sha256").update(JSON.stringify(plan)).digest("hex");
  const what = `${plan.kind} ${plan.name}${plan.version ? ` ${plan.version}` : ""}`;
  const text = [`Remove the ${what}`, ...plan.paths.map((p) => `  - ${p}`)].join("\n");
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...plan, digest }, text: `${text}\nDigest ${digest}` };
  requireExpected(ctx, digest);
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `Remove the ${what} from ${plan.folder}?`))) return CANCELLED;
  const { value, log } = await logged(ctx, "galaxy remove", `${project.name}/${plan.name}`, () => removeGalaxy(project, { kind: plan.kind, name: plan.name, folder: plan.folder }, deps));
  return { data: { ...value, digest, removed: true, log }, text: `${color.ok("✓")} Removed the ${what} from ${value.folder}.` };
}

/* ----------------------------------------------------------------- Modules */

function wholeOption(ctx: Context, name: string, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const raw = textOption(ctx, name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < 1 || value > max) throw error.usage(`--${name} takes a whole number from 1${max === Number.MAX_SAFE_INTEGER ? "" : ` to ${max}`}.`, { option: `--${name}`, field: name });
  return value;
}

async function runModuleList(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const page = wholeOption(ctx, "page", 1);
  const perPage = wholeOption(ctx, "limit", MODULES_PER_PAGE, MAX_MODULES_PER_PAGE);
  const project = projectOf(ctx, deps, ctx.args[0]);
  const found = await searchModules(project, { search: textOption(ctx, "search"), page, perPage, complete: ctx.options.partial !== true }, quiet(deps));
  touchProject(project.name, deps);
  const pages = Math.max(1, Math.ceil(found.total / perPage));
  return {
    data: found,
    text: [
      found.items.length ? table(["MODULE", "WHAT IT DOES"], found.items.map((m) => [m.name, m.summary])) : found.total ? `There is no page ${page}: the last one is ${pages}.` : "No module found.",
      ...(found.items.length ? ["", `${many(found.total, "module")}, page ${page} of ${pages}${page < pages ? `. Next: --page ${page + 1}` : ""}`] : []),
      ...found.warnings.map((w) => `! ${w.message}`),
    ].join("\n"),
  };
}

function optionLines(options: ModuleOption[], indent = "  "): string[] {
  return options.flatMap((o) => [
    `${indent}${o.name}  ${o.type}${o.elements ? ` of ${o.elements}` : ""}${o.required ? ", required" : ""}${o.default === null ? "" : `, default ${o.default}`}`,
    ...o.description.map((p) => `${indent}    ${docText(p)}`),
    ...(o.choices.length ? [`${indent}    Values: ${o.choices.map((c) => c.value).join(", ")}`] : []),
    ...optionLines(o.suboptions, `${indent}    `),
  ]);
}

async function runModuleShow(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = projectOf(ctx, deps);
  const m = await showModule(project, ctx.args[0]!, quiet(deps));
  touchProject(project.name, deps);
  return {
    data: m,
    text: [
      `${m.name}${m.deprecated ? "  (deprecated)" : ""}`, m.summary,
      ...(m.options.length ? ["", "Options", ...optionLines(m.options)] : []),
      ...(m.examples ? ["", "Examples", m.examples.trimEnd()] : []),
    ].join("\n"),
  };
}

/* ------------------------------------------------------------------- Check */

const findingLines = (report: LintReport) => report.files.flatMap(({ file, findings }) => [file, ...findings.map((f) => `  ${f.line}${f.column ? `:${f.column}` : ""}  ${f.severity}  ${f.rule}  ${f.text}`)]);
const totalText = ({ totals: t }: LintReport) => `${many(t.error, "error")}, ${many(t.warning, "warning")} and ${many(t.note, "note")}; ${t.fixable} can be corrected automatically`;

async function runLintRun(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = projectOf(ctx, deps);
  const result = await cancellable(deps, (signal) => lintProject(project, { signal }, deps));
  touchProject(project.name, deps);
  const profile = result.profile.name ? `, profile ${result.profile.name}` : "";
  return {
    ...(ctx.options.strict === true && !result.ok ? { code: ExitCode.GENERIC_ERROR } : {}),
    data: result,
    text: [
      result.ok && !result.totals.total ? `${color.ok("✓")} Nothing to correct in ${project.name}${profile}.` : `${project.name}${profile}: ${totalText(result)}.`,
      ...findingLines(result),
      ...result.missingCollections.map((c) => `! The collection ${c} is not installed, and its modules show up as unknown.`),
      ...result.warnings.map((w) => `! ${w}`),
    ].join("\n"),
  };
}

function fixText(plan: LintFixPlan): string {
  return [
    ...plan.changes.flatMap((c) => [`${c.action} ${c.path}`, c.diff.trimEnd()]),
    ...plan.leftOut.map((f) => `! ${f.file} is never corrected (${f.reason}).`),
    `After the correction: ${totalText(plan.remaining)}.`,
    ...plan.warnings.map((w) => `! ${w}`),
  ].join("\n");
}

async function runLintFix(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project = projectOf(ctx, deps);
  const rules = listOption(ctx, "rule")?.flatMap((r) => r.split(","));
  const nothing = `• Nothing to correct automatically in ${project.name}.`;
  const yes = ctx.options.yes === true;
  let expected = textOption(ctx, "expect");
  // The check takes long, so a run that is already confirmed makes the plan only once, inside applyLintFix.
  if (ctx.options["dry-run"] || !yes) {
    const plan = await cancellable(deps, (signal) => planLintFix(project, { rules, signal }, deps));
    if (ctx.options["dry-run"]) return { data: { dryRun: true, ...plan }, text: plan.unchanged ? nothing : `${fixText(plan)}\nDigest ${plan.digest}` };
    requireExpected(ctx, plan.digest);
    if (plan.unchanged) return { data: { ...plan, written: [], changed: false }, text: nothing };
    if (ctx.interactive) ctx.stderr(fixText(plan));
    if (!(await confirmed(ctx, `Correct ${many(plan.changes.length, "file")} of ${project.name}?`))) return CANCELLED;
    expected = plan.digest;
  }
  const { value, log } = await logged(ctx, "lint fix", project.name, () => cancellable(deps, (signal) => applyLintFix(project, { rules, signal, expected }, deps)));
  return { data: { ...value, changed: !value.unchanged, log }, text: value.unchanged ? nothing : `${color.ok("✓")} Corrected ${value.written.join(", ")}. What is left: ${totalText(value.remaining)}.` };
}

/* --------------------------------------------------------------- Templates */

function runTemplateList(): Result {
  const templates = listTemplates();
  return { data: { templates }, text: table(["TEMPLATE", "NOTE", "WHAT IT DOES"], templates.map((t) => [t.id, t.changesAccess ? "changes who can enter" : "-", t.summary.en])) };
}

function runTemplateShow(ctx: Context): Result {
  const t = showTemplate(ctx.args[0]!);
  return {
    data: { template: t },
    text: [
      `${t.id}  ${t.title.en}`, t.summary.en,
      ...(t.variables.length ? ["", "Variables", ...t.variables.flatMap((v) => [`  ${v.name}  ${v.type}${v.required ? ", required" : `, default ${JSON.stringify(v.default)}`}`, `      ${v.description.en}${v.rule ? ` ${v.rule.en}` : ""}`])] : []),
      ...(t.secrets.length ? ["", "Secrets", ...t.secrets.flatMap((s) => [`  ${s.name}${s.optional ? "  optional" : ""}`, `      ${s.description.en}`])] : []),
      "", "Tasks", ...t.tasks.map((task) => `  ${task.name}${task.when === "always" ? "" : ` (${task.when})`}`),
      ...(t.warnings.length ? ["", ...t.warnings.map((w) => `! ${w.en}`)] : []),
    ].join("\n"),
  };
}

/** `--var name=value` of a template. The value may be JSON, for a list; its rules are checked by the template. */
function templateVariables(ctx: Context): Record<string, unknown> {
  const variables: Record<string, unknown> = {};
  for (const entry of listOption(ctx, "var") ?? []) {
    const eq = entry.indexOf("=");
    const name = entry.slice(0, eq);
    if (eq <= 0 || !/^[A-Za-z_]\w*$/.test(name)) throw error.usage("Use --var name=value, with a name of letters, digits and underscores.", { option: "--var", field: "var" });
    variables[name] = entry.slice(eq + 1);
  }
  return variables;
}

function templateText(plan: TemplatePlan): string {
  const { name, kind, hosts } = plan.target;
  return [
    `Playbook ${plan.file} for the ${kind} ${name} of ${plan.project} / ${plan.environment} (${many(hosts.length, "machine")})`,
    ...plan.files.flatMap((f) => [`${f.action} ${f.path}`, f.diff.trimEnd()]),
    ...(plan.install ? [`! Install the collections before running it: ${plan.install}`] : []),
    ...plan.secrets.filter((s) => s.command !== null).map((s) => `! ${s.optional ? "Optional secret" : "Secret needed"}: ${s.name}. Create it with: ${s.command}`),
    ...plan.warnings.map((w) => `! ${w.en}`),
  ].join("\n");
}

async function runTemplateApply(ctx: Context, deps: PlaybookDeps): Promise<Result> {
  const project: AnsibleProject = projectOf(ctx, deps);
  const request = { template: ctx.args[0]!, environment: textOption(ctx, "env"), hosts: textOption(ctx, "hosts"), variables: templateVariables(ctx), file: textOption(ctx, "file") };
  const plan = await planTemplate(project, request, quiet(deps));
  const text = templateText(plan);
  if (ctx.options["dry-run"]) return { data: { dryRun: true, ...plan }, text: `${text}\nDigest ${plan.digest}` };
  requireExpected(ctx, plan.digest);
  if (ctx.interactive && ctx.options.yes !== true) ctx.stderr(text);
  if (!(await confirmed(ctx, `Write ${plan.files.map((f) => f.path).join(", ")} in ${project.name}?`))) return CANCELLED;
  const { value, log } = await logged(ctx, "template apply", `${project.name}/${plan.file}`, () => applyTemplate(project, request, { expected: plan.digest }, quiet(deps)));
  const next = `${manifest.bin} ${manifest.edition} ansible playbook simulate ${value.file} --project ${value.project} --env ${value.environment}`;
  return {
    data: { ...value, changed: true, log },
    text: [
      `${color.ok("✓")} Wrote ${value.files.map((f) => f.path).join(", ")}. Nothing was run on the machines.`,
      ...(value.install ? [`! Install the collections: ${value.install}`] : []),
      ...value.secrets.filter((s) => s.command !== null).map((s) => `! ${s.optional ? "Optional secret" : "Secret needed"}: ${s.name}. Create it with: ${s.command}`),
      `Simulate it with: ${next}`,
    ].join("\n"),
  };
}

/* ---------------------------------------------------------------- Commands */

/** The four commands. The options come from `ansible.ts`, which loads this file, so they are only read here inside. */
export function ansibleToolCommands(deps: PlaybookDeps): Command[] {
  const bin = `${manifest.bin} ansible`;
  const PROJECT_ARGUMENT = { name: "project", description: "Project name; optional when there is only one." };
  const TEMPLATE_ARGUMENT = { name: "template", description: "Template, as listed by template list.", required: true } as const;
  const CHANGE = [EXPECT_OPTION, DRY_RUN_OPTION, YES_OPTION];
  const GALAXY_CODES = [...CONNECT_CODES, ExitCode.GENERIC_ERROR, ExitCode.INTERRUPTED];
  const LIMIT: OptionDefinition = { name: "--limit", description: `Modules in a page, up to ${MAX_MODULES_PER_PAGE} (default ${MODULES_PER_PAGE}).`, argument: { name: "number" } };
  return [
    {
      name: "galaxy",
      description: "Roles and collections of a project, by Ansible Galaxy.",
      subcommands: [
        {
          name: "list",
          description: "Installed roles and collections, with version, folder and origin, and what is asked and missing.",
          arguments: [PROJECT_ARGUMENT],
          options: [PROJECT_OPTION],
          exitCodes: CONNECT_CODES,
          examples: [`${bin} galaxy list infra`, `${bin} galaxy list --json`],
          run: (ctx) => runGalaxyList(ctx, deps),
        },
        {
          name: "install",
          description: "Install the roles and collections that the requirements file asks and are missing. Uses the network.",
          longDescription: "It takes no name nor address: to have one more, add it to requirements.yml. Collections go to the folder that Ansible uses, by default the one of the user.",
          options: [PROJECT_OPTION, ...CHANGE],
          exitCodes: GALAXY_CODES,
          examples: [`${bin} galaxy install --project infra --dry-run`, `${bin} galaxy install --project infra --yes`],
          run: (ctx) => runGalaxyChange(ctx, deps, "install"),
        },
        {
          name: "upgrade",
          description: "Bring what the requirements file asks to the newest version it allows. Uses the network.",
          longDescription: "A role is deleted and downloaded again, so what was changed by hand in its folder is lost. Own code is never touched.",
          options: [PROJECT_OPTION, ...CHANGE],
          exitCodes: GALAXY_CODES,
          examples: [`${bin} galaxy upgrade --project infra --dry-run`, `${bin} galaxy upgrade --project infra --yes`],
          run: (ctx) => runGalaxyChange(ctx, deps, "upgrade"),
        },
        {
          name: "remove",
          description: "Delete the folder of an installed role or collection; requirements.yml stays as it is.",
          longDescription: "What came with Ansible, what is reached through a link and own code are refused.",
          arguments: [{ name: "name", description: "Name, as listed by galaxy list.", required: true }],
          options: [{ name: "--kind", description: "What it is.", argument: { name: "kind", values: ["role", "collection"] }, required: true }, { name: "--folder", description: "Folder that holds it, when it is in more than one.", argument: { name: "folder" } }, PROJECT_OPTION, ...CHANGE],
          exitCodes: EDIT_CODES,
          examples: [`${bin} galaxy remove community.docker --kind collection --dry-run`, `${bin} galaxy remove geerlingguy.nginx --kind role --yes`],
          run: (ctx) => runGalaxyRemove(ctx, deps),
        },
      ],
    },
    {
      name: "module",
      description: "Find the modules that a project can use and read their options.",
      subcommands: [
        {
          name: "list",
          description: "Modules of Ansible and of the installed collections, by name and summary, in pages.",
          longDescription: "The first reading may take some seconds, as each collection is read.",
          arguments: [PROJECT_ARGUMENT],
          options: [{ name: "--search", description: "Words of the name or of the summary.", argument: { name: "text" } }, { name: "--page", description: "Page, from 1.", argument: { name: "number" } }, LIMIT, { name: "--partial", description: "Answer with what was already read, for a screen that searches again.", hidden: true }, PROJECT_OPTION],
          exitCodes: CONNECT_CODES,
          examples: [`${bin} module list --search firewall`, `${bin} module list infra --page 2 --limit 100 --json`],
          run: (ctx) => runModuleList(ctx, deps),
        },
        {
          name: "show",
          description: "Options, defaults, accepted values and examples of a module.",
          arguments: [{ name: "module", description: "Full name, such as community.general.ufw.", required: true }],
          options: [PROJECT_OPTION],
          exitCodes: CONNECT_CODES,
          examples: [`${bin} module show ansible.builtin.user`, `${bin} module show community.general.ufw --project infra --json`],
          run: (ctx) => runModuleShow(ctx, deps),
        },
      ],
    },
    {
      name: "lint",
      description: "Check a project with ansible-lint and correct what has an automatic correction.",
      subcommands: [
        {
          name: "run",
          description: "Check the files of a project, without the network and without writing in it.",
          longDescription: "What it finds is a result, not an error of the command: it ends with 0, and --json has ok false. With --strict it ends with 1.",
          options: [{ name: "--strict", description: "End with 1 when the project does not pass." }, PROJECT_OPTION],
          exitCodes: [...CONNECT_CODES, ExitCode.GENERIC_ERROR, ExitCode.INTERRUPTED],
          examples: [`${bin} lint run --project infra`, `${bin} lint run --project infra --strict`],
          run: (ctx) => runLintRun(ctx, deps),
        },
        {
          name: "fix",
          description: "Correct the files of a project, after showing the difference of each one.",
          longDescription: `The correction runs in a copy, and only the confirmed difference goes to the project. The YAML is always reformatted. Rules: ${FIXABLE_RULES.join(", ")}.`,
          options: [{ name: "--rule", description: "Rule to correct; repeat for more than one. All of them by default.", argument: { name: "rule" }, repeatable: true }, PROJECT_OPTION, ...CHANGE],
          exitCodes: [...EDIT_CODES, ExitCode.NETWORK_OR_API],
          examples: [`${bin} lint fix --project infra --dry-run`, `${bin} lint fix --project infra --rule fqcn --yes`],
          run: (ctx) => runLintFix(ctx, deps),
        },
      ],
    },
    {
      name: "template",
      description: "Ready playbooks for common tasks of a server.",
      subcommands: [
        {
          name: "list",
          description: "Templates, with what each one does.",
          exitCodes: [ExitCode.CONFIG],
          examples: [`${bin} template list`, `${bin} template list --json`],
          run: () => runTemplateList(),
        },
        {
          name: "show",
          description: "Variables, secrets, tasks and warnings of a template.",
          arguments: [TEMPLATE_ARGUMENT],
          exitCodes: [ExitCode.NOT_FOUND],
          examples: [`${bin} template show vps-setup`, `${bin} template show vps-setup --json`],
          run: (ctx) => runTemplateShow(ctx),
        },
        {
          name: "apply",
          description: "Write the playbook of a template in the project; nothing runs on the machines.",
          longDescription: "It never overwrites a file. The collections it needs are added to requirements.yml, and the secrets are only named, with the command that creates each one.",
          arguments: [TEMPLATE_ARGUMENT],
          options: [
            { name: "--hosts", description: "Group or machine it is for; optional when the environment has only one group.", argument: { name: "name" } },
            { name: "--var", description: "Variable as name=value, with JSON for a list; repeat for more than one. Secrets are refused.", argument: { name: "name=value" }, repeatable: true },
            { name: "--file", description: "Name of the playbook inside playbooks/; the name of the template by default.", argument: { name: "file" } },
            ...TARGET_OPTIONS, ...CHANGE,
          ],
          exitCodes: [...READ_CODES, ExitCode.INTERRUPTED],
          examples: [`${bin} template apply server-check --hosts web --dry-run`, `${bin} template apply server-check --hosts web --var disk_warn_percent=70 --yes`],
          run: (ctx) => runTemplateApply(ctx, deps),
        },
      ],
    },
  ];
}
