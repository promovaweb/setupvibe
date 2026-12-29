/**
 * What the pages of Ansible share (spec 0109, T039 to T041): the calls, the
 * scope of a variable, what a failure means and the checks of the
 * forms. The texts of the module come with it, so they stay out of the first
 * load.
 */
import { ApiError } from "../../lib/api.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { Translate } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { AnsibleFileChange, AnsibleGroup, AnsibleKey, AnsibleKeyState, AnsibleScope, AnsibleSecret, OperationRequest, OperationView } from "../../lib/types.ts";
import { ansibleMessages } from "./messages.ts";
import { ansibleRunMessages } from "./run-messages.ts";
import { ansibleSecretMessages } from "./secret-messages.ts";
import { ansibleToolMessages } from "./tool-messages.ts";

addWebMessages(ansibleMessages);
addWebMessages(ansibleSecretMessages);
addWebMessages(ansibleRunMessages);
addWebMessages(ansibleToolMessages);

export { CALLS, type AnsibleCalls } from "./calls.ts";

/** Project and environment an action is about. */
export interface Target {
  project: string;
  environment: string;
}
/** Options every command about an environment takes. */
export const targetOptions = ({ project, environment }: Target) => ({ project, env: environment });

/* ------------------------------------------------------------------ Scopes */

export const EVERY_MACHINE: AnsibleScope = { kind: "group", name: "all" };
export const scopeValue = (scope: AnsibleScope) => `${scope.kind}:${scope.name}`;
export function scopeOf(value: string): AnsibleScope {
  const cut = value.indexOf(":");
  return { kind: value.slice(0, cut) === "host" ? "host" : "group", name: value.slice(cut + 1) };
}
/** The option of a scope; the whole environment is the default of the commands and needs none. */
export const scopeOptions = (scope: AnsibleScope | null): { group?: string; host?: string } => (!scope || scopeValue(scope) === "group:all" ? {} : scope.kind === "host" ? { host: scope.name } : { group: scope.name });
export const scopeText = (scope: AnsibleScope | null, t: Translate) => (!scope ? t("ans.scope.outside") : scopeValue(scope) === "group:all" ? t("ans.scope.all") : t(`ans.scope.${scope.kind}`, { name: scope.name }));
/** The scope a file of variables belongs to, from its path; undefined for the inventory itself. */
export function scopeOfFile(file: string | null): AnsibleScope | undefined {
  const match = /(?:^|\/)(group|host)_vars\/([^/]+?)(?:\.ya?ml|\.json)?(?:\/|$)/.exec(file ?? "");
  return match ? { kind: match[1] as AnsibleScope["kind"], name: match[2]! } : undefined;
}

/** What a scope can be in an environment: its groups and its machines. */
export interface Places {
  groups: string[];
  hosts: string[];
}
export const NO_PLACES: Places = { groups: [], hosts: [] };

export interface FlatGroup {
  name: string;
  depth: number;
  /** Every machine under it, those of its groups included. */
  hosts: string[];
}
/** The tree in the order it is read, each group with the machines under it. */
export function flatGroups(groups: readonly AnsibleGroup[], depth = 0): FlatGroup[] {
  return groups.flatMap((group) => {
    if (group.name === "all") return flatGroups(group.children, depth);
    const inside = flatGroups(group.children, depth + 1);
    return [{ name: group.name, depth, hosts: [...new Set([...group.hosts, ...inside.flatMap((entry) => entry.hosts)])] }, ...inside];
  });
}
export const groupNames = (groups: readonly AnsibleGroup[]) => [...new Set(flatGroups(groups).map((group) => group.name))];

/** A value of the inventory as text; an empty one shows a dash. */
export const shown = (value: unknown): string => (value === null || value === undefined || value === "" ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value));

/* ----------------------------------------------------------------- Secrets */

const SECRET_NAME = /(^|_)(pass|passwd|password|passphrase|pwd|secret|secrets|token|credential|credentials|api_?key|private_key|access_key|secret_key|auth_?key|encryption_key|signing_key)(_|$)/;
const ABOUT_SECRET = /_(file|path|dir|length|len|ttl|expiry|expires|expiration|name|id|user|username|url|enabled|policy|min|max|age|type|method|rotation)$/;
/** True when a variable with this name should hold a secret: the rule of the service (`shared/ansible/run.ts`). */
export function looksSecret(name: string): boolean {
  const clean = name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replaceAll("-", "_").toLowerCase();
  return clean.startsWith("vault_") || (SECRET_NAME.test(clean) && !ABOUT_SECRET.test(clean));
}

export type Purpose = "general" | "become" | "ssh";
/** The variable Ansible reads for each use that is not general. */
export const PURPOSE_NAMES: Record<Exclude<Purpose, "general">, string> = { become: "ansible_become_password", ssh: "ansible_password" };
export const secretId = (secret: Pick<AnsibleSecret, "name" | "scope">) => `${secret.scope ? `${secret.scope.kind === "host" ? "host:" : ""}${secret.scope.name}` : "-"}/${secret.name}`;
/** The command that shows a value, which only a terminal does. */
export const showCommand = (edition: string, target: Target, name: string, scope: AnsibleScope | null) => commandLine(edition, { command: ["ansible", "secret", "show"], args: [name], options: { ...targetOptions(target), ...scopeOptions(scope), reveal: true } });

/** What an environment without a working key can do: a new one only while nothing is encrypted. */
export type KeyNeed = "none" | "new" | "missing" | "wrong";
export function keyNeed(state: AnsibleKeyState | undefined, key: Pick<AnsibleKey, "stored" | "encryptedFiles"> | undefined): KeyNeed {
  if (state === "wrong") return "wrong";
  if (state === "missing") return key && key.encryptedFiles === 0 ? "new" : "missing";
  return state === "not-needed" && key && !key.stored ? "new" : "none";
}

/* -------------------------------------------------------------- Operations */

/** Data of the plan or of the result of an Ansible command. */
export interface AnsibleData {
  digest?: string;
  files?: AnsibleFileChange[];
  notes?: string[];
  warning?: string | null;
  changed?: boolean;
  [key: string]: unknown;
}
export const planData = (view: OperationView | undefined) => (view?.plan?.data ?? undefined) as AnsibleData | undefined;
export const resultData = (view: OperationView | undefined) => (view?.result?.data ?? undefined) as AnsibleData | undefined;

/** The command as a terminal takes it: a list becomes one option for each item, and the digest of the plan stays out. */
export function shownCommand(edition: string, { options = {}, fixed = [], ...ask }: OperationRequest): string {
  const lists = Object.entries(options).filter(([, value]) => typeof value === "string" && value.includes("\n"));
  const single = Object.fromEntries(Object.entries(options).filter(([name, value]) => name !== "expect" && !(typeof value === "string" && value.includes("\n"))));
  return commandLine(edition, { ...ask, options: single, fixed: [...lists.flatMap(([name, value]) => String(value).split("\n").flatMap((item) => [`--${name}`, item])), ...fixed] });
}

/* ---------------------------------------------------------------- Failures */

export interface Refusal {
  code?: string | number;
  message?: string;
  details?: Record<string, unknown>;
}
/** The refusal of a call that failed, or of the envelope a command printed. */
export function refusalOf(cause: unknown): Refusal {
  if (cause instanceof ApiError) return { code: cause.code, message: cause.message, details: cause.details };
  return cause && typeof cause === "object" ? (cause as Refusal) : {};
}
const REASONS = new Set(["changed", "wrong-key", "missing-key", "wrong-phrase", "short-phrase", "in-repo", "encrypted-files", "rotation-pending", "folder-gone", "shared", "format", "invalid-result", "no-hosts", "playbook-changed", "no-failures", "interactive-playbook"]);
/** Why something was refused: in the language of the page when the reason is known, with the words of the service beside it. */
export function refusalText(refusal: Refusal, t: Translate): { title: string; detail?: string } {
  const reason = String(refusal.details?.reason ?? "");
  if (refusal.code === "session_required") return { title: t("ans.e.session") };
  if (refusal.details?.install !== undefined) return { title: t("ans.missing") };
  if (REASONS.has(reason)) return { title: t(`ans.e.${reason}`), detail: ["changed", "wrong-key", "folder-gone", "wrong-phrase", "short-phrase", "playbook-changed", "no-failures"].includes(reason) ? undefined : refusal.message };
  return { title: refusal.message || t("op.error") };
}
export const hasChanged = (refusal: Refusal | undefined) => refusal?.details?.reason === "changed" || refusal?.details?.reason === "playbook-changed";
/** The service refused what was typed because it is or has a secret (spec 0110): the option it was in. */
export const secretOption = (refusal: Refusal | undefined): "var" | "args" | undefined => (refusal?.code !== "invalid_argument" ? undefined : refusal.details?.option === "--var" ? "var" : refusal.details?.option === "--args" ? "args" : undefined);
/** The way to install Ansible, when that is what is missing. */
export const installOf = (refusal: Refusal | undefined) => (typeof refusal?.details?.install === "string" ? refusal.details.install : undefined);
/** The command inside a sentence of the service, such as `Install it with: …`. */
export const commandIn = (text: string | null | undefined): string | undefined => /(?:^|: )((?:setupvibe|sudo|ansible-galaxy|ssh-keygen) .+)$/.exec(text ?? "")?.[1];

/* ------------------------------------------------------------------- Forms */

/** Key of the message of what is wrong with each field; no key, nothing wrong. */
export type FieldErrors = Record<string, string | undefined>;
const rule = (value: string, pattern: RegExp, key: string, optional = false) => (value === "" ? (optional ? undefined : "ans.v.required") : pattern.test(value) ? undefined : key);
export const checkPath = (path: string) => rule(path, /^(\/|~\/)[^\r\n]*$/, "ans.v.path");
export const checkProjectName = (name: string) => rule(name, /^[a-z0-9][a-z0-9-]{0,31}$/, "ans.v.project", true);
export const checkHost = (name: string) => rule(name, /^[A-Za-z0-9_][\w.-]*$/, "ans.v.host");
export const checkIdentifier = (name: string) => rule(name, /^[A-Za-z_]\w*$/, "ans.v.identifier");
export const checkAddress = (address: string, optional = true) => rule(address, /^[A-Za-z0-9][\w.:-]*$/, "ans.v.address", optional);
export const checkUser = (user: string, optional = true) => rule(user, /^[A-Za-z_][\w.@$-]*$/, "ans.v.user", optional);
export const checkPort = (port: string, optional = true) => rule(port, /^([1-9]\d{0,3}|[1-5]\d{4}|6[0-4]\d{3}|65[0-4]\d\d|655[0-2]\d|6553[0-5])$/, "ans.v.port", optional);
export const checkLength = (length: string) => rule(length, /^(1[2-9]|[2-9]\d|[1-4]\d\d|50\d|51[0-2])$/, "ans.v.length");
export const checkModule = (name: string) => rule(name, /^[A-Za-z_][\w.]*$/, "ans.v.module");
export const checkTimeout = (seconds: string) => rule(seconds, /^([1-9]\d{0,3}|[1-7]\d{4}|8[0-5]\d{3}|86[0-3]\d\d|86400)$/, "ans.v.timeout", true);
/** The lines of a field that takes one item in each. */
export const lineList = (text: string) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
export const checkVariables = (text: string) => (lineList(text).every((line) => /^[A-Za-z_]\w*=/.test(line)) ? undefined : "ans.v.vars");
/** The environments of a new project, typed with commas or spaces. */
export const environmentList = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))];
export const checkEnvironments = (text: string) => (environmentList(text).length === 0 ? "ans.v.required" : environmentList(text).every((name) => /^[\w-]{1,40}$/.test(name)) ? undefined : "ans.v.environments");
