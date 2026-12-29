/**
 * Forms of the Ansible screen (spec 0109, FR-011) and the changes they ask
 * for. Each form checks what can be checked here, says what each field is for
 * and ends in a `Job`: the command to run, with the words of the plan and of
 * the result. The value of a secret, a key and a phrase only go through the
 * hidden field of the dialog and through `Job.secret`, which the screen wipes
 * as soon as the command takes it, the plan is left or something fails.
 */
import type { Finding } from "../ansible/scan.ts";
import { holdsSecretInArgs, holdsSecretInVar } from "../ansible/guard.ts";
import type { AnsibleRunSummary } from "../ansible/history.ts";
import { DEFAULT_ADHOC_MODULE } from "../ansible/adhoc.ts";
import { MAX_TIMEOUT_SECONDS } from "../ansible/playbooks.ts";
import { looksSecret } from "../ansible/run.ts";
import { DEFAULT_LENGTH, type SecretRow } from "../ansible/secrets.ts";
import { MIN_PHRASE, type KeyRow } from "../ansible/keys.ts";
import type { InventoryHostDetail, InventoryVariable } from "../ansible/inventory.ts";
import { ansibleTuiDeps, type CommandRequest, type Failure, type MachinesRead, type Places } from "./ansible-data.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { FormField, FormItem, FormLook, FormProblem, FormValues } from "./proxmox-form.ts";

/** Environment that a change is about. */
export interface At { project: string; environment: string }
export type Scope = { kind: "group" | "host"; name: string };

export interface Job {
  title: string;
  /** Key that opened it, and that confirms the plan. */
  key: string;
  /** Command without the options of the plan and of the confirmation. */
  request: CommandRequest;
  /** What will happen, in the language of the screen. */
  body: string[];
  warnings?: string[];
  done: string;
  /** What the command reads as standard input. Never drawn. */
  secret?: string;
  /** Starts over from the form. A secret has to be typed again. */
  again?: () => void;
  /** Environment whose new key should be copied to a safe place. */
  copyOf?: string;
  /** Item to choose after it. */
  choose?: string;
  /** True when the command has no `--dry-run` flag and the plan is shown locally before running. */
  localPlan?: boolean;
  /** True when the command streams live execution events and supports cancellation. */
  streaming?: boolean;
  /** True when it only reads: it runs at once, without a plan. */
  direct?: boolean;
  /** What the screen says while the plan is made and while it runs, when the usual words do not fit. */
  planning?: string;
  working?: string;
  /** What is asked before cancelling it, or said after cancelling one that only reads. Only a job with it can be cancelled. */
  cancel?: string;
  /** A refusal of the command in the language of the screen. */
  explain?: (failure: Failure) => string | undefined;
}

/** A form ready to open: what it shows, and what it does with the answer. */
export interface Form { look: FormLook; submit: (values: FormValues, secret: string) => FormProblem | Job | (() => void) }

const problem = (field: string, key: TextKey, values?: Record<string, string | number>): FormProblem => ({ field, message: tr(key, values) });
const help = (key: TextKey, values?: Record<string, string | number>) => () => tr(key, values);
const targetOf = ({ project, environment }: At) => ({ project, env: environment });
/** The option of a scope; the whole environment is the default of the commands and needs none. */
const scopeOption = ({ kind, name }: Scope): Record<string, string> => (kind === "group" && name === "all" ? {} : { [kind]: name });
export const scopeText = (scope: Scope | null): string => (!scope ? tr("ans.t.scope.outside") : scope.name === "all" ? tr("ans.t.scope.all") : tr(`ans.t.scope.${scope.kind}`, { name: scope.name }));
const scopeOf = (value: string): Scope => ({ kind: value.startsWith("host:") ? "host" : "group", name: value.slice(value.indexOf(":") + 1) });
const checked = (value: string, pattern: RegExp) => value === "" || pattern.test(value);

const HOST = /^[A-Za-z0-9_][\w.-]{0,252}$/;
const NAME = /^[A-Za-z_]\w*$/;
const ADDRESS = /^[A-Za-z0-9_][\w.:%-]*$|^::[\w.:%-]*$/;
const USER = /^[A-Za-z0-9_][\w.@\\-]*\$?$/;
const PATH = /^(\/|~\/|[A-Za-z]:[\\/]).+$/;
const PROJECT = /^[a-z0-9][a-z0-9-]{0,31}$/;
const ENVIRONMENT = /^[\w-]{1,40}$/;

/** Where something can be: the whole environment, its groups and its machines. */
function scopes({ groups, hosts }: Places): FormItem[] {
  return [{ value: "group:all", label: tr("ans.t.scope.all") }, ...groups.map((name) => ({ value: `group:${name}`, label: tr("ans.t.scope.group", { name }) })), ...hosts.map((name) => ({ value: `host:${name}`, label: tr("ans.t.scope.host", { name }) }))];
}
const scopeField = (places: Places): FormField => ({ id: "scope", label: "ans.t.f.scope", help: help("ans.t.f.scopeHelp"), list: () => scopes(places) });

/* ---------------------------------------------------------------- Projects */

/** Registers a folder. With `moved`, points a project whose folder is gone to the new place. */
export function projectAddForm(moved?: { name: string; path: string }): Form {
  return {
    look: {
      title: moved ? tr("ans.t.a.point", { name: moved.name }) : tr("ans.t.a.add"),
      fields: [
        { id: "folder", label: "ans.t.f.folder", help: help("ans.t.f.folderHelp"), maxLength: 512 },
        ...(moved ? [] : [{ id: "name", label: "ans.t.f.name", help: help("ans.t.f.projectHelp"), maxLength: 32 } as FormField]),
      ],
    },
    submit: ({ folder, name = moved?.name ?? "" }) => {
      if (!folder) return problem("folder", "ans.t.v.required");
      if (!PATH.test(folder)) return problem("folder", "ans.t.v.path");
      if (!checked(name, PROJECT)) return problem("name", "ans.t.v.project");
      return {
        title: moved ? tr("ans.t.a.point", { name: moved.name }) : tr("ans.t.a.add"), key: moved ? "e" : "n",
        request: { path: ["project", "add"], args: [folder], options: name ? { name } : {} },
        body: [moved ? tr("ans.t.d.point", { name: moved.name, from: moved.path }) : tr("ans.t.d.add")],
        done: tr("ans.t.r.add"),
      };
    },
  };
}

export function projectInitForm(): Form {
  return {
    look: {
      title: tr("ans.t.a.init"),
      fields: [
        { id: "folder", label: "ans.t.f.folder", help: help("ans.t.f.newFolderHelp"), maxLength: 512 },
        { id: "name", label: "ans.t.f.name", help: help("ans.t.f.projectHelp"), maxLength: 32 },
        { id: "environments", label: "ans.t.f.environments", help: help("ans.t.f.environmentsHelp"), maxLength: 200 },
      ],
      initial: { environments: "producao" },
    },
    submit: ({ folder, name, environments }) => {
      const list = [...new Set(environments!.split(/[\s,]+/).filter(Boolean))];
      if (!folder) return problem("folder", "ans.t.v.required");
      if (!PATH.test(folder)) return problem("folder", "ans.t.v.path");
      if (!checked(name!, PROJECT)) return problem("name", "ans.t.v.project");
      if (!list.length) return problem("environments", "ans.t.v.required");
      if (!list.every((one) => ENVIRONMENT.test(one))) return problem("environments", "ans.t.v.environments");
      return {
        title: tr("ans.t.a.init"), key: "i",
        request: { path: ["project", "init"], args: [folder], options: { ...(name ? { name } : {}), env: list.join("\n") } },
        body: [tr("ans.t.d.init")], done: tr("ans.t.r.init"),
      };
    },
  };
}

export const projectRemoveJob = (name: string): Job => ({
  title: tr("ans.t.a.takeOut", { name }), key: "d", request: { path: ["project", "remove"], args: [name], options: {} },
  body: [tr("ans.t.d.takeOut", { name })], done: tr("ans.t.r.takeOut", { name }),
});

/* ---------------------------------------------------------------- Machines */

const visible = (value: unknown) => (value === null || value === undefined || value === "(secret)" ? "" : String(value));

export function hostForm(at: At, read: MachinesRead, host?: InventoryHostDetail, group?: string): Form {
  const { groups } = read.places;
  const now = host ? (read.direct[host.name] ?? []) : [];
  const initial: FormValues = host
    ? { address: host.address === host.name ? "" : visible(host.address), user: visible(host.user), port: visible(host.port), groups: now.join(",") }
    : { groups: group && groups.includes(group) ? group : "" };
  const title = host ? tr("ans.t.a.hostSet", { name: host.name }) : tr("ans.t.a.hostAdd");
  return {
    look: {
      title, initial,
      fields: [
        ...(host ? [] : [{ id: "name", label: "ans.t.f.name", help: help("ans.t.f.hostHelp"), maxLength: 253 } as FormField]),
        { id: "address", label: "ans.t.f.address", help: help("ans.t.f.addressHelp"), maxLength: 253 },
        { id: "user", label: "ans.t.f.user", help: help("ans.t.f.userHelp") },
        { id: "port", label: "ans.t.f.port", help: help("ans.t.f.portHelp"), maxLength: 5 },
        ...(groups.length ? [{ id: "groups", label: "ans.t.f.groups", help: help("ans.t.f.groupsHelp"), multi: () => groups.map((name) => ({ value: name, label: name })) } as FormField] : []),
      ],
    },
    submit: (values) => {
      const { name = host?.name ?? "", address = "", user = "", port = "" } = values;
      const chosen = (values.groups ?? "").split(",").filter(Boolean);
      if (!name) return problem("name", "ans.t.v.required");
      if (!HOST.test(name)) return problem("name", "ans.t.v.host");
      if (!host && read.hosts.some((one) => one.name === name)) return problem("name", "ans.t.v.hostExists", { name });
      if (!checked(address, ADDRESS)) return problem("address", "ans.t.v.address");
      if (!checked(user, USER)) return problem("user", "ans.t.v.user");
      if (!checked(port, /^[1-9]\d{0,4}$/) || Number(port) > 65535) return problem("port", "ans.t.v.port");
      const fields = { address, user, port };
      if (!host) {
        return {
          title: `${title} ${name}`, key: "n",
          request: { path: ["host", "add"], args: [name], options: { ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)), ...(chosen.length ? { group: chosen.join("\n") } : {}), ...targetOf(at) } },
          body: [], done: tr("ans.t.r.host", { name }), choose: `host:${chosen[0] ?? "ungrouped"}/${name}`,
        };
      }
      const changed = Object.entries(fields).filter(([field, value]) => value !== initial[field]);
      const emptied = changed.find(([, value]) => !value);
      if (emptied) return problem(emptied[0], "ans.t.v.emptied");
      if (groups.length && now.length && !chosen.length) return problem("groups", "ans.t.v.oneGroup");
      const add = chosen.filter((one) => !now.includes(one));
      const remove = now.filter((one) => !chosen.includes(one));
      if (!changed.length && !add.length && !remove.length) return problem("address", "ans.t.v.nothing");
      return {
        title, key: "e",
        request: { path: ["host", "set"], args: [name], options: { ...Object.fromEntries(changed), ...(add.length ? { group: add.join("\n") } : {}), ...(remove.length ? { "remove-group": remove.join("\n") } : {}), ...targetOf(at) } },
        body: [], done: tr("ans.t.r.host", { name }), choose: `host:${chosen[0] ?? "ungrouped"}/${name}`,
      };
    },
  };
}

export const hostRemoveJob = (at: At, name: string): Job => ({
  title: tr("ans.t.a.hostRemove", { name }), key: "d", request: { path: ["host", "remove"], args: [name], options: targetOf(at) },
  body: [tr("ans.t.d.hostRemove", { env: at.environment })], done: tr("ans.t.r.hostRemove", { name }), choose: "group:all",
});

export function groupForm(at: At, read: MachinesRead): Form {
  const { groups } = read.places;
  return {
    look: {
      title: tr("ans.t.a.groupAdd"),
      fields: [
        { id: "name", label: "ans.t.f.name", help: help("ans.t.f.groupHelp"), maxLength: 100 },
        { id: "parent", label: "ans.t.f.parent", help: help("ans.t.f.parentHelp"), list: () => [{ value: "", label: tr("ans.t.f.noParent") }, ...groups.map((name) => ({ value: name, label: name }))] },
      ],
    },
    submit: ({ name, parent }) => {
      if (!name) return problem("name", "ans.t.v.required");
      if (!NAME.test(name)) return problem("name", "ans.t.v.identifier");
      if (groups.includes(name) || name === "all" || name === "ungrouped") return problem("name", "ans.t.v.groupExists", { name });
      return {
        title: `${tr("ans.t.a.groupAdd")} ${name}`, key: "g",
        request: { path: ["group", "add"], args: [name], options: { ...(parent ? { parent } : {}), ...targetOf(at) } },
        body: [], done: tr("ans.t.r.group", { name }), choose: `group:${name}`,
      };
    },
  };
}

export const groupRemoveJob = (at: At, name: string): Job => ({
  title: tr("ans.t.a.groupRemove", { name }), key: "d", request: { path: ["group", "remove"], args: [name], options: targetOf(at) },
  body: [tr("ans.t.d.groupRemove", { env: at.environment })], done: tr("ans.t.r.groupRemove", { name }), choose: "group:all",
});

export function variableForm(at: At, places: Places, scope: Scope): Form {
  return {
    look: {
      title: tr("ans.t.a.varSet"), initial: { scope: `${scope.kind}:${scope.name}` },
      fields: [
        { id: "name", label: "ans.t.f.name", help: ({ name }) => (name && looksSecret(name) ? tr("ans.t.v.secretName") : tr("ans.t.f.varHelp")), maxLength: 100 },
        { id: "value", label: "ans.t.f.value", help: help("ans.t.f.valueOpen"), maxLength: 4096 },
        scopeField(places),
      ],
    },
    submit: ({ name, value, scope: chosen }) => {
      if (!name) return problem("name", "ans.t.v.required");
      if (!NAME.test(name)) return problem("name", "ans.t.v.identifier");
      if (looksSecret(name)) return problem("name", "ans.t.v.secretName");
      if (!value) return problem("value", "ans.t.v.required");
      const to = scopeOf(chosen!);
      return {
        title: tr("ans.t.a.varSetOf", { name }), key: "v",
        request: { path: ["var", "set"], args: [name], options: { value, ...scopeOption(to), ...targetOf(at) } },
        body: [tr("ans.t.d.scope", { scope: scopeText(to) })], done: tr("ans.t.r.var", { name }),
      };
    },
  };
}

/** `variables` are the open ones written for this scope itself. */
export function variableRemoveForm(at: At, scope: Scope, variables: InventoryVariable[]): Form {
  return {
    look: {
      title: tr("ans.t.a.varRemove"),
      fields: [{ id: "name", label: "ans.t.f.variable", help: () => tr("ans.t.d.scope", { scope: scopeText(scope) }), list: () => variables.map((v) => ({ value: v.name, label: v.name })) }],
    },
    submit: ({ name }) => ({
      title: tr("ans.t.a.varRemoveOf", { name: name! }), key: "x",
      request: { path: ["var", "remove"], args: [name!], options: { ...scopeOption(scope), ...targetOf(at) } },
      body: [tr("ans.t.d.varRemove")], done: tr("ans.t.r.varRemove", { name: name! }),
    }),
  };
}

/* ----------------------------------------------------------------- Secrets */

const PURPOSES = ["general", "become", "ssh"] as const;
/** Variable that Ansible reads for each use that has a fixed name. */
const FIXED: Record<string, string> = { become: "ansible_become_password", ssh: "ansible_password" };
const purposeField = (): FormField => ({ id: "purpose", label: "ans.t.f.purpose", help: ({ purpose }) => tr(`ans.t.f.${(purpose || "general") as (typeof PURPOSES)[number]}Help`), options: () => PURPOSES.map((value) => ({ value, label: tr(`ans.t.f.${value}`) })) });
const nameField = (): FormField => ({ id: "name", label: "ans.t.f.name", help: help("ans.t.f.secretHelp"), maxLength: 100, when: ({ purpose }) => (purpose || "general") === "general" });

/** Creates a secret, typed or generated, or changes the value of `row`. */
export function secretForm(at: At, places: Places, secrets: SecretRow[], way: "type" | "generate", row?: SecretRow): Form {
  const key = way === "generate" ? "g" : row ? "e" : "n";
  const title = row ? tr("ans.t.a.secretChange", { name: row.name }) : tr(way === "generate" ? "ans.t.a.secretGenerate" : "ans.t.a.secretSet");
  /** The secret that the answer would change, when there is one. */
  const existing = ({ purpose = "general", name = "", scope = "group:all" }: FormValues) => {
    const [to, wanted] = [scopeOf(scope), purpose === "general" ? name : FIXED[purpose]];
    return secrets.find((one) => (one.name === wanted || one.variable === wanted) && one.scope?.kind === to.kind && one.scope.name === to.name);
  };
  return {
    look: {
      title, initial: { purpose: "general", scope: "group:all", length: String(DEFAULT_LENGTH) },
      fields: [
        ...(row ? [] : [purposeField(), nameField(), { ...scopeField(places), help: (values: FormValues) => tr(existing(values) ? "ans.t.f.exists" : "ans.t.f.scopeHelp") }]),
        way === "type" ? { id: "value", label: "ans.t.f.secretValue", help: help("ans.t.f.hiddenHelp"), secret: true } : { id: "length", label: "ans.t.f.length", help: help("ans.t.f.lengthHelp"), maxLength: 3 },
      ],
    },
    submit: (values, secret) => {
      const { purpose = "general", name = "", length = "" } = values;
      if (!row && purpose === "general") {
        if (!name) return problem("name", "ans.t.v.required");
        if (!NAME.test(name)) return problem("name", "ans.t.v.identifier");
      }
      if (way === "type" && !secret) return problem("value", "ans.t.v.required");
      if (way === "generate" && !(/^\d+$/.test(length) && Number(length) >= 12 && Number(length) <= 512)) return problem("length", "ans.t.v.length");
      const to = row ? row.scope! : scopeOf(values.scope!);
      const shown = row?.name ?? (purpose === "general" ? name : FIXED[purpose]!);
      const old = row ?? existing(values);
      return {
        title: old ? tr("ans.t.a.secretChange", { name: shown }) : `${title}: ${shown}`, key,
        request: {
          path: ["secret", way === "type" ? "set" : "generate"], args: !row && purpose !== "general" ? [] : [shown],
          options: { ...(!row && purpose !== "general" ? { as: purpose } : {}), ...(way === "type" ? { "value-stdin": true } : { length, ...(old ? { replace: true } : {}) }), ...scopeOption(to), ...targetOf(at) },
        },
        body: [tr("ans.t.d.scope", { scope: scopeText(to) }), tr(way === "type" ? "ans.t.d.secretSet" : "ans.t.d.secretGenerate")],
        ...(old ? { warnings: [tr("ans.t.d.secretReplace")] } : {}),
        done: tr("ans.t.r.secret", { name: shown }), choose: `secret:${to.kind}:${to.name}/${shown}`,
        ...(way === "type" ? { secret } : {}),
      };
    },
  };
}

const removeSecretJob = (at: At, row: SecretRow, allow: boolean): Job => ({
  title: tr("ans.t.a.secretRemove", { name: row.name }), key: "d",
  request: { path: ["secret", "remove"], args: [row.name], options: { ...(allow ? { "allow-in-use": true } : {}), ...(row.scope ? scopeOption(row.scope) : {}), ...targetOf(at) } },
  body: [tr("ans.t.d.secretRemove", { env: at.environment })], done: tr("ans.t.r.secretRemove", { name: row.name }),
});

/** A secret in use only goes away after one more choice. */
export function secretRemoval(at: At, row: SecretRow): Form | Job {
  if (!row.usedIn.length) return removeSecretJob(at, row, false);
  const uses = row.usedIn.slice(0, 3).map((use) => `${use.file}:${use.line}`).join(", ") + (row.usedIn.length > 3 ? ` +${row.usedIn.length - 3}` : "");
  return {
    look: {
      title: tr("ans.t.a.secretRemove", { name: row.name }), initial: { allow: "no" },
      fields: [{ id: "allow", label: "ans.t.f.allowUse", help: help("ans.t.f.inUse", { uses }), options: () => [{ value: "no", label: tr("ans.t.no") }, { value: "yes", label: tr("ans.t.yes") }] }],
    },
    submit: ({ allow }) => (allow === "yes" ? removeSecretJob(at, row, true) : problem("allow", "ans.t.v.inUse")),
  };
}

/** Moves an open value to the vault. Null for one that only a person can move. */
export function protectJob(at: At, finding: Finding): Job | null {
  if (finding.name === null || finding.fix === null) return null;
  const { name } = finding;
  return {
    title: tr("ans.t.a.protect", { name }), key: "p",
    request: { path: ["secret", "protect"], args: [name], options: { file: finding.file, line: String(finding.line), ...targetOf(at) } },
    body: [tr("ans.t.d.protect")], ...(finding.inGit ? { warnings: [tr("ans.t.d.inGit")] } : {}), done: tr("ans.t.r.protect", { name }),
  };
}

/* -------------------------------------------------------------------- Keys */

const keyJob = (at: At, name: string, key: string, options: Record<string, string | boolean>, rest: Pick<Job, "body" | "warnings" | "done" | "secret" | "copyOf"> & { args?: string[] }): Job => {
  const { args = [], ...words } = rest;
  return { title: tr(`ans.t.a.key.${name}` as TextKey, { env: at.environment }), key, request: { path: ["key", name], args, options: { ...options, ...targetOf(at) } }, choose: `env:${at.environment}`, ...words };
};

export const keyGenerateJob = (at: At): Job => keyJob(at, "generate", "g", {}, { body: [tr("ans.t.d.keyGenerate")], done: tr("ans.t.r.keyGenerate", { env: at.environment }), copyOf: at.environment });

export const keySetForm = (at: At): Form => ({
  look: { title: tr("ans.t.a.key.set", { env: at.environment }), fields: [{ id: "key", label: "ans.t.f.key", help: help("ans.t.f.keyHelp"), secret: true }] },
  submit: (_values, secret) => (secret ? keyJob(at, "set", "r", { "key-stdin": true }, { body: [tr("ans.t.d.keySet")], done: tr("ans.t.r.keySet", { env: at.environment }), secret, copyOf: at.environment }) : problem("key", "ans.t.v.required")),
});

export const keyImportForm = (at: At): Form => ({
  look: {
    title: tr("ans.t.a.key.import", { env: at.environment }),
    fields: [{ id: "file", label: "ans.t.f.copyFile", help: help("ans.t.f.copyFileHelp"), maxLength: 512 }, { id: "phrase", label: "ans.t.f.phrase", help: help("ans.t.f.importPhraseHelp"), secret: true }],
  },
  submit: ({ file }, secret) => {
    if (!file) return problem("file", "ans.t.v.required");
    if (!PATH.test(file)) return problem("file", "ans.t.v.path");
    if (!secret) return problem("phrase", "ans.t.v.required");
    return keyJob(at, "import", "i", { "passphrase-stdin": true }, { args: [file], body: [tr("ans.t.d.keyImport")], done: tr("ans.t.r.keySet", { env: at.environment }), secret });
  },
});

/** The phrase is asked twice, one form after the other: the dialog hides one field at a time. */
export function keyExportForm(at: At, next: (form: Form) => void): Form {
  return {
    look: {
      title: tr("ans.t.a.key.export", { env: at.environment }), initial: { repo: "no" },
      action: () => ({ label: tr("ans.t.f.next"), keys: tr("px.f.keysNextTab") }),
      fields: [
        { id: "out", label: "ans.t.f.out", help: help("ans.t.f.outHelp"), maxLength: 512 },
        { id: "repo", label: "ans.t.f.repo", help: help("ans.t.f.repoHelp"), options: () => [{ value: "no", label: tr("ans.t.no") }, { value: "yes", label: tr("ans.t.yes") }] },
        { id: "phrase", label: "ans.t.f.phrase", help: help("ans.t.f.phraseHelp", { n: MIN_PHRASE }), secret: true },
      ],
    },
    submit: ({ out, repo }, phrase) => {
      if (!out) return problem("out", "ans.t.v.required");
      if (!PATH.test(out)) return problem("out", "ans.t.v.path");
      if (phrase.length < MIN_PHRASE) return problem("phrase", "ans.t.v.phrase", { n: MIN_PHRASE });
      return () => next({
        look: { title: tr("ans.t.a.key.export", { env: at.environment }), fields: [{ id: "phrase", label: "ans.t.f.repeat", help: help("ans.t.f.repeatHelp"), secret: true }] },
        submit: (_values, again) => (again === phrase
          ? keyJob(at, "export", "s", { out, "passphrase-stdin": true, ...(repo === "yes" ? { "allow-in-repo": true } : {}) }, { body: [tr("ans.t.d.keyExport")], done: tr("ans.t.r.keyExport"), secret: phrase })
          : problem("phrase", "ans.t.v.different")),
      });
    },
  };
}

/** Changing and removing a key ask for the name of the environment, and say so when there was never a copy. */
export function keyConfirmForm(at: At, what: "rotate" | "remove", row: KeyRow): Form {
  const { environment } = at;
  const never = row.encryptedFiles > 0 && !row.exportedAt;
  const key = what === "rotate" ? "t" : "d";
  return {
    look: {
      title: tr(`ans.t.a.key.${what}`, { env: environment }),
      fields: [{ id: "name", label: "ans.t.f.typeName", help: () => (never ? `! ${tr("ans.t.d.neverCopied")} ` : "") + tr("ans.t.f.typeNameHelp", { name: environment }), maxLength: 100 }],
    },
    submit: ({ name }) => (name === environment
      ? keyJob(at, what, key, { "confirm-name": name }, {
        body: [what === "rotate" ? tr("ans.t.d.keyRotate") : tr("ans.t.d.keyRemove", { n: row.encryptedFiles })],
        ...(never ? { warnings: [tr("ans.t.d.neverCopied")] } : {}),
        done: tr(what === "rotate" ? "ans.t.r.keyRotate" : "ans.t.r.keyRemove", { env: environment }),
        ...(what === "rotate" ? { copyOf: environment } : {}),
      })
      : problem("name", "ans.t.v.typeName", { name: environment })),
  };
}

/* ----------------------------------------------------- Playbooks & Ad-hoc */

const TARGET_PATTERN = /^[\w.*:,!&~[\]-]+$/;
const MODULE_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]*$/;
const MORE_OPTIONS = () => [{ value: "no", label: tr("ans.t.no") }, { value: "yes", label: tr("ans.t.yes") }];
const splitCsv = (value: string | undefined) => (value ?? "").split(",").map((one) => one.trim()).filter(Boolean);
const validTimeout = (value: string | undefined) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_TIMEOUT_SECONDS);
const envField = (environments: readonly string[]): FormField => ({
  id: "env",
  label: "ans.t.f.env",
  help: help("ans.t.f.envHelp"),
  options: () => environments.map((name) => ({ value: name, label: name })),
});

export function playbookSyntaxForm(project: string, environments: readonly string[], currentEnv: string, file: string): Form {
  return {
    look: {
      title: tr("ans.t.a.syntax", { file }),
      initial: { env: currentEnv },
      fields: [envField(environments)],
    },
    submit: ({ env = currentEnv }) => ({
      title: tr("ans.t.a.syntax", { file }),
      key: "v",
      localPlan: true,
      request: { path: ["playbook", "syntax"], args: [file], options: { project, env } },
      body: [tr("ans.t.d.syntax")],
      done: tr("ans.t.pb.syntaxOk", { file }),
    }),
  };
}

export function playbookRunForm(
  project: string,
  environments: readonly string[],
  currentEnv: string,
  file: string,
  kind: "simulate" | "run",
): Form {
  const key = kind === "simulate" ? "s" : "r";
  const title = tr(kind === "simulate" ? "ans.t.a.simulate" : "ans.t.a.run", { file });
  const isMore = (values: FormValues) => values.more === "yes";
  return {
    look: {
      title,
      initial: { env: currentEnv, more: "no", diff: "no" },
      fields: [
        envField(environments),
        { id: "more", label: "ans.t.f.more", help: help("ans.t.f.moreHelp"), options: MORE_OPTIONS },
        { id: "limit", label: "ans.t.f.limit", help: help("ans.t.f.limitHelp"), maxLength: 200, when: isMore },
        { id: "tags", label: "ans.t.f.tags", help: help("ans.t.f.tagsHelp"), maxLength: 200, when: isMore },
        { id: "skipTags", label: "ans.t.f.skipTags", help: help("ans.t.f.skipTagsHelp"), maxLength: 200, when: isMore },
        { id: "vars", label: "ans.t.f.vars", help: help("ans.t.f.varsHelp"), maxLength: 512, when: isMore },
        { id: "startAt", label: "ans.t.f.startAt", help: help("ans.t.f.startAtHelp"), maxLength: 200, when: isMore },
        { id: "timeout", label: "ans.t.f.timeout", help: help("ans.t.f.timeoutHelp"), maxLength: 6, when: isMore },
        ...(kind === "run" ? [{ id: "diff", label: "ans.t.f.diff", help: help("ans.t.f.diffHelp"), options: MORE_OPTIONS, when: isMore } as FormField] : []),
      ],
    },
    submit: (values) => {
      const env = values.env || currentEnv;
      const { limit = "", tags = "", skipTags = "", vars = "", startAt = "", timeout = "", diff = "no" } = values;
      if (limit.startsWith("-")) return problem("limit", "ans.t.v.noDash");
      if (startAt.startsWith("-")) return problem("startAt", "ans.t.v.noDash");
      if (!validTimeout(timeout)) return problem("timeout", "ans.t.v.timeout");
      const tagList = splitCsv(tags);
      if (tagList.some((one) => one.startsWith("-"))) return problem("tags", "ans.t.v.noDash");
      const skipList = splitCsv(skipTags);
      if (skipList.some((one) => one.startsWith("-"))) return problem("skipTags", "ans.t.v.noDash");
      const varList = splitCsv(vars);
      for (const entry of varList) {
        const eq = entry.indexOf("=");
        if (eq <= 0 || !NAME.test(entry.slice(0, eq))) return problem("vars", "ans.t.v.vars");
        if (holdsSecretInVar(entry, { project, environment: env }, ansibleTuiDeps)) return problem("vars", "ans.t.v.runSecret");
      }
      return {
        title,
        key,
        streaming: true,
        request: {
          path: ["playbook", kind],
          args: [file],
          options: {
            project,
            env,
            ...(limit ? { limit } : {}),
            ...(tagList.length ? { tag: tagList.join("\n") } : {}),
            ...(skipList.length ? { "skip-tag": skipList.join("\n") } : {}),
            ...(varList.length ? { var: varList.join("\n") } : {}),
            ...(startAt ? { "start-at": startAt } : {}),
            ...(timeout ? { timeout } : {}),
            ...(kind === "run" && diff === "yes" ? { diff: true } : {}),
          },
        },
        body: [tr(kind === "simulate" ? "ans.t.d.simulate" : "ans.t.d.run")],
        done: tr("ans.t.run.s.succeeded"),
      };
    },
  };
}

export function playbookRetryForm(run: AnsibleRunSummary): Form {
  const title = tr("ans.t.a.retry", { id: run.id });
  const isMore = (values: FormValues) => values.more === "yes";
  return {
    look: {
      title,
      initial: { env: run.environment, more: "no" },
      fields: [
        envField([run.environment]),
        { id: "more", label: "ans.t.f.more", help: help("ans.t.f.moreAdhocHelp"), options: MORE_OPTIONS },
        { id: "timeout", label: "ans.t.f.timeout", help: help("ans.t.f.timeoutHelp"), maxLength: 6, when: isMore },
      ],
    },
    submit: ({ timeout = "" }) => {
      if (!validTimeout(timeout)) return problem("timeout", "ans.t.v.timeout");
      return {
        title,
        key: "r",
        streaming: true,
        request: { path: ["playbook", "retry"], args: [run.id], options: { ...(timeout ? { timeout } : {}) } },
        body: [tr("ans.t.d.retry")],
        done: tr("ans.t.run.s.succeeded"),
      };
    },
  };
}

export function adhocForm(project: string, environments: readonly string[], currentEnv: string, defaultTarget = "all"): Form {
  const title = tr("ans.t.a.adhoc");
  const isMore = (values: FormValues) => values.more === "yes";
  return {
    look: {
      title,
      initial: { env: currentEnv, target: defaultTarget, module: DEFAULT_ADHOC_MODULE, more: "no" },
      fields: [
        envField(environments),
        { id: "target", label: "ans.t.f.target", help: help("ans.t.f.targetHelp"), maxLength: 200 },
        { id: "module", label: "ans.t.f.module", help: help("ans.t.f.moduleHelp"), maxLength: 100 },
        { id: "args", label: "ans.t.f.args", help: help("ans.t.f.argsHelp"), maxLength: 512 },
        { id: "more", label: "ans.t.f.more", help: help("ans.t.f.moreAdhocHelp"), options: MORE_OPTIONS },
        { id: "timeout", label: "ans.t.f.timeout", help: help("ans.t.f.timeoutHelp"), maxLength: 6, when: isMore },
      ],
    },
    submit: (values) => {
      const env = values.env || currentEnv;
      const { target = "", module = DEFAULT_ADHOC_MODULE, args = "", timeout = "" } = values;
      if (!target) return problem("target", "ans.t.v.required");
      if (target.startsWith("-") || !TARGET_PATTERN.test(target)) return problem("target", "ans.t.v.target");
      if (!module || module.startsWith("-") || !MODULE_PATTERN.test(module)) return problem("module", "ans.t.v.module");
      if (args && holdsSecretInArgs(args, { project, environment: env }, ansibleTuiDeps)) return problem("args", "ans.t.v.runSecret");
      if (!validTimeout(timeout)) return problem("timeout", "ans.t.v.timeout");
      return {
        title: `${title} (${module})`,
        key: "a",
        streaming: true,
        request: {
          path: ["adhoc"],
          args: [target],
          options: {
            project,
            env,
            module,
            ...(args ? { args } : {}),
            ...(timeout ? { timeout } : {}),
          },
        },
        body: [tr("ans.t.d.adhoc")],
        done: tr("ans.t.run.s.succeeded"),
      };
    },
  };
}

