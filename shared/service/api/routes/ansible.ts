/**
 * Ansible routes of the API (spec 0109, FR-009), only in the editions with the
 * `ansible` capability.
 *
 * Each route runs the `ansible` command it stands for, in this process, and
 * answers its data. The reads are `project list`, `project show`, `inventory
 * show`, `host show`, `secret list`, `secret scan`, `key list`, `galaxy list`,
 * `module list` and `show`, `template list` and `show`, and `doctor`, whose
 * problems are an answer and not an error. No answer has a value of a
 * secret or a key.
 *
 * A value, a key or a phrase comes in the body of a route of its own, only from
 * a signed-in session, because the operations are stored: `PUT
 * .../secrets/:name`, `PUT .../keys/:environment` and `POST
 * .../keys/:environment/export` and `import`. It reaches the command as its
 * standard input, with the same run log, and no answer, message or log has it.
 * The exported file stays in this machine: the routes take and answer its path.
 * Everything else that changes goes through `POST /api/v1/operations`.
 */
import { z } from "zod";
import { requireProject } from "../../../ansible/projects.ts";
import type { PlaybookDeps } from "../../../ansible/playbooks.ts";
import { createAnsibleCommand } from "../../../commands/ansible.ts";
import { EDITION_CAPABILITIES, withEdition, type EditionId } from "../../../core/app/edition.ts";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode } from "../../../core/app/exit-codes.ts";
import type { Command, Options } from "../../../core/cli/registry.ts";
import { readJson } from "../../router.ts";
import { ApiError, apiError } from "../errors.ts";
import { Answer, type ApiInput, type ApiRoute } from "../runtime.ts";

/** What the commands need from the machine, replaceable in tests; the database is the one of the service. */
export const ansibleDeps: PlaybookDeps = {};

/** Largest body: a secret may be a private key or a certificate. */
const BODY_LIMIT = 64 * 1024;

/** Field of the body behind each option and reason of the commands. */
const FIELDS: Record<string, string> = {
  "--value-stdin": "value", "--key-stdin": "key", "--passphrase-stdin": "passphrase", "--out": "path", "--group": "group", "--host": "host", "--env": "env",
  "short-phrase": "passphrase", "in-repo": "path", exists: "path", format: "path",
};

const invalid = (field: string, message: string, details: Record<string, unknown> = {}) => apiError("invalid_argument", message, { ...details, field });

/** The refusals of the commands: 400 for the request, 409 for a key, a phrase or files that do not match, and 503 without Ansible. */
function commandError(e: unknown, stdinField?: string): unknown {
  if (!(e instanceof AppError)) return e;
  const details = { ...e.details, exit_code: e.code };
  if (e.code === ExitCode.NOT_FOUND && e.details?.install !== undefined) return new ApiError("ansible_missing", e.message, details, {}, 503);
  if (e.code === ExitCode.USAGE) {
    const field = e.details?.field ?? FIELDS[String(e.details?.option)] ?? (e.details?.reason === "empty" ? stdinField : FIELDS[String(e.details?.reason)]);
    return apiError("invalid_argument", e.message.replace("pass --allow-in-repo", "send allow_in_repo"), { ...details, ...(field === undefined ? {} : { field }) });
  }
  if (e.code === ExitCode.CREDENTIALS) return new ApiError("credentials", e.message, details, {}, 409);
  if (e.code === ExitCode.CONFIG) return new ApiError("config", e.message, details, {}, 409);
  return e;
}

/** Runs one command and returns its data. `stdin` is the value, the key or the phrase, with the field it came in. */
async function runCommand({ ctx, runtime }: ApiInput, path: string[], args: string[], options: Options, stdin?: { field: string; text: string }): Promise<unknown> {
  // Ansible may take longer than the idle limit of the HTTP server.
  ctx.server?.timeout(ctx.request, 0);
  const deps: PlaybookDeps = { db: runtime.db(), ...ansibleDeps, ...(stdin === undefined ? {} : { readStdin: async () => stdin.text }) };
  try {
    return await withEdition(runtime.edition, async () => {
      const command = path.reduce<Command>((parent, name) => parent.subcommands!.find((c) => c.name === name)!, createAnsibleCommand(deps));
      return (await command.run!({ args, options, json: false, path: ["ansible", ...path], stdout: () => {}, stderr: () => {}, interactive: false })).data;
    });
  } catch (e) {
    throw commandError(e, stdin?.field);
  }
}

/** Reads a body that has a secret, only from a session. A refusal names a known field and never repeats what came. */
async function secretBody<T extends z.ZodType>(schema: T, { ctx }: ApiInput): Promise<z.output<T>> {
  if ((ctx.principal as { kind?: string } | undefined)?.kind !== "session") throw apiError("session_required", "A value, a key or a phrase is accepted only from a signed-in session, not with the API key.");
  const parsed = schema.safeParse(await readJson(ctx.request, BODY_LIMIT));
  if (parsed.success) return parsed.data;
  const field = String(parsed.error.issues[0]?.path[0] ?? "body");
  throw invalid(field, field === "body" ? "The body is an object with only the fields of this route." : `Invalid or missing field: ${field}.`);
}

/** A path of this machine. The folder of the service means nothing to who sends it. */
function machinePath(path: string): string {
  if (!/^(\/|~\/)/.test(path)) throw invalid("path", "Send the whole path in the machine of the service, starting with / or ~/.");
  return path;
}

const wanted = (field: string, value: string | undefined): string => {
  if (value === undefined) throw invalid(field, `Invalid or missing field: ${field}.`);
  return value;
};

/* ------------------------------------------------------------------ Bodies */

const line = z.string().regex(/^[^\r\n\0]{1,1024}$/);
const dryRun = z.boolean().optional().describe("Answer the plan without changing anything.");
const secretValue = (description: string) => z.string().min(1).meta({ writeOnly: true, description });

const valueBody = z.strictObject({
  value: secretValue("Value of the secret, needed unless dry_run is true. It goes only to the encrypted file and is never stored or answered.").optional(),
  env: line.optional().describe("Environment; optional when the project has only one."),
  group: line.optional().describe("Group the secret belongs to; every machine of the environment by default."),
  host: line.optional().describe("Machine the secret belongs to, in the place of group."),
  expect: line.optional().describe("Digest of the plan that was read: refuses to write when the files changed since."),
  dry_run: dryRun,
});
const keyBody = z.strictObject({ key: secretValue("Key that the encrypted files of the environment already use. It goes only to the vault of SetupVibe and is never answered."), dry_run: dryRun });
const exportBody = z.strictObject({
  path: line.describe("File to create in the machine of the service, from / or ~/. An existing one is refused."),
  passphrase: secretValue("Phrase that encrypts the file, with 12 characters or more, needed unless dry_run is true. It is never stored or answered.").optional(),
  allow_in_repo: z.boolean().optional().describe("Accept a place inside a Git repository."),
  dry_run: dryRun,
});
const importBody = z.strictObject({
  path: line.describe("Exported file in the machine of the service, from / or ~/."),
  passphrase: secretValue("Phrase of the file, needed in the plan too. It is never stored or answered."),
  dry_run: dryRun,
});

const target = ({ params }: ApiInput) => ({ project: params.project, env: params.environment });

async function setSecret(input: ApiInput): Promise<unknown> {
  const { value, dry_run = false, ...options } = await secretBody(valueBody, input);
  return runCommand(input, ["secret", "set"], [input.params.name!], { project: input.params.project, ...options, "value-stdin": true, yes: true, "dry-run": dry_run }, { field: "value", text: dry_run ? "" : wanted("value", value) });
}

async function setKey(input: ApiInput): Promise<unknown> {
  const { key, dry_run = false } = await secretBody(keyBody, input);
  return runCommand(input, ["key", "set"], [], { ...target(input), "key-stdin": true, yes: true, "dry-run": dry_run }, { field: "key", text: key });
}

async function exportKeyFile(input: ApiInput): Promise<Answer> {
  const { path, passphrase, allow_in_repo = false, dry_run = false } = await secretBody(exportBody, input);
  const options = { ...target(input), out: machinePath(path), "allow-in-repo": allow_in_repo, "passphrase-stdin": true, "dry-run": dry_run };
  return new Answer(dry_run ? 200 : 201, await runCommand(input, ["key", "export"], [], options, { field: "passphrase", text: dry_run ? "" : wanted("passphrase", passphrase) }));
}

async function importKeyFile(input: ApiInput): Promise<unknown> {
  const { path, passphrase, dry_run = false } = await secretBody(importBody, input);
  return runCommand(input, ["key", "import"], [machinePath(path)], { ...target(input), "passphrase-stdin": true, yes: true, "dry-run": dry_run }, { field: "passphrase", text: passphrase });
}

/* ----------------------------------------------------------------- Answers */

const text = z.string();
const nullable = z.string().nullable();
const keyState = z.enum(["ok", "missing", "wrong", "not-needed", "external"]).describe("Whether the key in the vault opens the encrypted files of the environment.");
const rows = (description: string) => z.array(z.record(z.string(), z.unknown())).describe(description);
const projectFields = { name: text, path: text, exists: z.boolean(), createdAt: text, readAt: nullable, keyExports: z.record(z.string(), z.string()).describe("Date of the last export of the key of each environment.") };
const changeFields = {
  dryRun: z.boolean().optional(), project: text, environment: text, name: text, description: text, digest: text.describe("Send it in expect to tie the change to this plan."),
  files: z.array(z.object({ path: text, action: text, diff: text, encrypted: z.boolean().optional() })).describe("Difference of each file, with the secrets masked."),
  notes: z.array(text), changed: z.boolean().optional(), warning: nullable.optional(), log: text.optional(),
};
const keyFields = { dryRun: z.boolean().optional(), project: text, environment: text, changed: z.boolean(), encryptedFiles: z.number().describe("Encrypted files that the key opens."), log: text.optional() };

/* ------------------------------------------------------------------ Routes */

const available = (edition: EditionId) => EDITION_CAPABILITIES[edition].includes("ansible");
const BASE = "/api/v1/ansible/projects";
const PROJECT = `${BASE}/:project`;
const env = z.string().optional().describe("Environment; optional when the project has only one.");
const option = (query: Record<string, unknown>, name: string) => query[name] as string | undefined;
const wholeNumber = z.string().regex(/^\d{1,9}$/).optional();
const localized = z.object({ en: text, "pt-BR": text });
const galaxyItem = z.object({
  kind: z.enum(["role", "collection"]), name: text, version: nullable, folder: text, path: nullable,
  origin: z.object({ kind: text.describe("Where it came from: galaxy, git, url and the like; own is code that Galaxy did not install, and system came with Ansible or a package."), address: nullable.describe("Without any credential.") }),
  requested: z.boolean().describe("The requirements file asks for it."), requestedVersion: nullable, missing: z.boolean().nullable(), used: z.boolean().describe("The one Ansible uses, when the name is in more than one folder."),
  locked: z.enum(["system", "link", "own-code"]).nullable().describe("Why it cannot be removed; null when it can."),
});
const templateFields = { id: text, title: localized, summary: localized, collections: z.array(z.object({ name: text, version: text })), changesAccess: z.boolean().describe("True when it changes who can enter the server."), systems: z.array(text), warnings: z.array(localized) };

/** Answers 404 for a project that does not exist, before a command that does not look at it. */
function knownProject(input: ApiInput): void {
  try {
    requireProject(input.params.project!, { db: input.runtime.db(), ...ansibleDeps });
  } catch (e) {
    throw commandError(e);
  }
}

export const ansibleRoutes: ApiRoute[] = ([
  {
    method: "GET", path: BASE, summary: "Registered Ansible projects, with the environments and what each folder has.",
    data: z.object({ projects: z.array(z.looseObject(projectFields)) }), errors: [409],
    handler: (input) => runCommand(input, ["project", "list"], [], {}),
  },
  {
    method: "GET", path: PROJECT, summary: "One Ansible project: environments, playbooks, roles and collections.",
    data: z.object({ project: z.looseObject(projectFields) }), errors: [404, 409],
    handler: (input) => runCommand(input, ["project", "show"], [input.params.project!], {}),
  },
  {
    method: "GET", path: `${PROJECT}/inventory`, summary: "Groups, machines and names of the secrets of an environment.",
    query: z.object({ env }), errors: [400, 404, 409, 503],
    data: z.object({ project: text, environment: text, key: keyState, complete: z.boolean().describe("False when Ansible could not give the whole inventory."), groups: rows("Groups, with their machines and groups."), hosts: rows("Machines, with the address, the user, the port and the groups."), secrets: rows("Names of the secrets, never a value."), sources: rows("Inventory files."), warnings: z.array(z.unknown()) }),
    handler: (input) => runCommand(input, ["inventory", "show"], [input.params.project!], { env: option(input.query, "env") }),
  },
  {
    method: "GET", path: `${PROJECT}/host`, summary: "One machine: address, groups and the variables in effect, each with the file it comes from.",
    query: z.object({ host: z.string().min(1).describe("Name of the machine in the inventory."), env }), errors: [400, 404, 409, 503],
    data: z.object({ project: text, environment: text, key: keyState, host: z.record(z.string(), z.unknown()).describe("A secret variable has (secret) in the place of the value.") }),
    handler: (input) => runCommand(input, ["host", "show"], [option(input.query, "host")!], { project: input.params.project, env: option(input.query, "env") }),
  },
  {
    method: "GET", path: `${PROJECT}/secrets`, summary: "Secrets of an environment without the values: the file, the places that use each one and the environments that do not have it.",
    query: z.object({ env, group: z.string().optional().describe("Only the secrets of this group."), host: z.string().optional().describe("Only the secrets of this machine.") }), errors: [400, 404, 409],
    data: z.object({ project: text, environment: text, key: keyState, secrets: rows("Secrets, with name, variable, scope, file, usedIn, missingIn and unknownIn.") }),
    handler: (input) => runCommand(input, ["secret", "list"], [], { project: input.params.project, env: option(input.query, "env"), group: option(input.query, "group"), host: option(input.query, "host") }),
  },
  {
    method: "GET", path: `${PROJECT}/secrets/scan`, summary: "Open passwords, tokens and private keys in the files of a project, without the values.",
    data: z.object({ project: text, findings: z.array(z.object({ file: text, line: z.number(), name: nullable, reason: z.enum(["name", "private-key", "token", "url", "copy"]), value: text.describe("Always (secret)."), environment: nullable, inGit: z.boolean().nullable(), fix: nullable })), warnings: z.array(text) }), errors: [404, 409],
    handler: (input) => runCommand(input, ["secret", "scan"], [input.params.project!], {}),
  },
  {
    method: "PUT", path: `${PROJECT}/secrets/:name`, summary: "Create a secret or change its value, encrypted with the key of the environment.",
    body: valueBody, maxBody: BODY_LIMIT, data: z.object(changeFields), errors: [400, 404, 409, 413, 503],
    handler: setSecret,
  },
  {
    method: "GET", path: `${PROJECT}/keys`, summary: "State of the key of each environment, never the key.",
    data: z.object({ project: text, keys: z.array(z.object({ environment: text, state: keyState, stored: z.boolean(), encryptedFiles: z.number(), locked: z.array(text), exportedAt: nullable, rotationPending: z.boolean() })) }), errors: [404, 409],
    handler: (input) => runCommand(input, ["key", "list"], [input.params.project!], {}),
  },
  {
    method: "PUT", path: `${PROJECT}/keys/:environment`, summary: "Save the key that an environment already uses; it has to open the encrypted files.",
    body: keyBody, maxBody: BODY_LIMIT, data: z.object(keyFields), errors: [400, 404, 409, 413],
    handler: setKey,
  },
  {
    method: "POST", path: `${PROJECT}/keys/:environment/export`, summary: "Write a copy of the key in a file of the machine of the service, encrypted by a phrase.",
    body: exportBody, maxBody: BODY_LIMIT, success: 201, data: z.object({ dryRun: z.boolean().optional(), project: text, environment: text, path: text, exportedAt: text.optional(), log: text.optional() }), errors: [400, 404, 409, 413],
    handler: exportKeyFile,
  },
  {
    method: "POST", path: `${PROJECT}/keys/:environment/import`, summary: "Save the key of an exported file; it has to open the encrypted files.",
    body: importBody, maxBody: BODY_LIMIT, data: z.object({ ...keyFields, from: z.object({ project: text, environment: text }), notes: z.array(text) }), errors: [400, 404, 409, 413],
    handler: importKeyFile,
  },
  {
    method: "GET", path: `${PROJECT}/doctor`, summary: "Check the version of Ansible, ansible.cfg, the environments, the keys and the collections.",
    data: z.object({ project: text, checks: z.array(z.object({ id: text, status: z.enum(["ok", "warn", "fail"]), message: text, solution: nullable })) }), errors: [404, 409],
    handler: (input) => runCommand(input, ["doctor"], [input.params.project!], {}),
  },
  {
    method: "GET", path: `${PROJECT}/playbooks`, summary: "Playbooks of an Ansible project, with their plays and targets, reading only the files.",
    data: z.object({ project: text, playbooks: z.array(z.object({ file: text, plays: z.array(z.object({ name: nullable, hosts: nullable, importPlaybook: text.optional() })), error: nullable })) }), errors: [404, 409],
    handler: (input) => runCommand(input, ["playbook", "list"], [input.params.project!], {}),
  },
  {
    method: "GET", path: `${PROJECT}/playbook`, summary: "One playbook: reached machines, tasks in order and tags, without connecting.",
    query: z.object({ file: z.string().min(1).describe("Playbook file path inside the project."), env }), errors: [400, 404, 409, 503],
    data: z.object({ project: text, environment: text, file: text, hosts: z.array(text), tasks: z.array(z.object({ play: text, name: text, tags: z.array(text) })), tags: z.array(text), warnings: z.array(text) }),
    handler: (input) => runCommand(input, ["playbook", "show"], [option(input.query, "file")!], { project: input.params.project, env: option(input.query, "env") }),
  },
  {
    method: "GET", path: `${PROJECT}/runs`, summary: "Execution history of an Ansible project, newest first, without secrets.",
    query: z.object({ status: z.enum(["running", "succeeded", "failed", "cancelled", "timed_out", "interrupted"]).optional().describe("Filter by execution status."), limit: z.string().regex(/^[1-9]\d*$/).optional().describe("Maximum number of executions to return.") }), errors: [400, 404, 409],
    data: z.object({ runs: rows("Recorded executions newest first, with per-machine totals and never a secret.") }),
    handler: (input) => {
      knownProject(input);
      return runCommand(input, ["history", "list"], [], { project: input.params.project, status: option(input.query, "status"), limit: option(input.query, "limit") });
    },
  },
  {
    method: "GET", path: "/api/v1/ansible/runs/:id", summary: "One Ansible execution with per-machine totals and masked events.",
    data: z.object({ run: z.record(z.string(), z.unknown()).describe("Execution record with per-machine summary and masked callback events.") }), errors: [404, 409],
    handler: (input) => runCommand(input, ["history", "show"], [input.params.id!], {}),
  },
  {
    method: "GET", path: `${PROJECT}/galaxy`, summary: "Roles and collections of a project, with version, folder and origin, and what is asked and missing.",
    data: z.object({ project: text, roles: z.array(galaxyItem), collections: z.array(galaxyItem), warnings: z.array(text) }), errors: [404, 409, 503],
    handler: (input) => runCommand(input, ["galaxy", "list"], [input.params.project!], {}),
  },
  {
    method: "GET", path: `${PROJECT}/modules`, summary: "Modules that a project can use, searched by name and summary, in pages.",
    query: z.object({
      search: z.string().max(200).optional().describe("Words of the name or of the summary."), page: wholeNumber.describe("Page, from 1."), limit: wholeNumber.describe("Modules in a page, from 1 to 200 (default 50)."),
      complete: z.enum(["true", "false"]).optional().describe("With true, waits for every collection. Without it, the first answer has only ansible.builtin, with loading true: search again to see the rest."),
    }), errors: [400, 404, 409, 503],
    data: z.object({
      project: text, items: z.array(z.object({ name: text, collection: text, summary: text })), total: z.number(), page: z.number(), perPage: z.number(), loading: z.boolean().describe("Other collections are still being read."),
      collections: z.object({ read: z.number(), total: z.number().nullable() }), warnings: z.array(z.object({ collection: nullable, message: text })).describe("Collections left out, with the reason."),
    }),
    handler: (input) => runCommand(input, ["module", "list"], [input.params.project!], { search: option(input.query, "search"), page: option(input.query, "page"), limit: option(input.query, "limit"), partial: option(input.query, "complete") !== "true" }),
  },
  {
    method: "GET", path: `${PROJECT}/module`, summary: "One module: options, defaults, accepted values, returns and examples.",
    query: z.object({ module: z.string().min(1).max(200).describe("Full name, such as ansible.builtin.user.") }), errors: [400, 404, 409, 503],
    data: z.looseObject({ project: text, name: text, collection: text, summary: text, options: rows("Options, each with name, description, type, required, default, choices, aliases and suboptions."), returns: rows("What it returns."), examples: nullable }),
    handler: (input) => runCommand(input, ["module", "show"], [option(input.query, "module")!], { project: input.params.project }),
  },
  {
    method: "GET", path: `${PROJECT}/templates`, summary: "Ready playbooks to apply to a project.",
    data: z.object({ templates: z.array(z.object(templateFields)) }), errors: [404, 409],
    handler: (input) => {
      knownProject(input);
      return runCommand(input, ["template", "list"], [], {});
    },
  },
  {
    method: "GET", path: `${PROJECT}/template`, summary: "One template: variables, names of the secrets, tasks and warnings.",
    query: z.object({ template: z.string().min(1).max(100).describe("Id of the template, such as server-check.") }), errors: [400, 404, 409],
    data: z.object({ template: z.looseObject({ ...templateFields, variables: rows("Variables, with type, default, required, description and rule."), secrets: rows("Secrets by name, never a value."), tasks: rows("Tasks, with play, name and when.") }) }),
    handler: (input) => {
      knownProject(input);
      return runCommand(input, ["template", "show"], [option(input.query, "template")!], {});
    },
  },
] satisfies Array<Omit<ApiRoute, "tag" | "available">>).map((route) => ({ ...route, tag: "ansible", available }));
