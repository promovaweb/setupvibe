/**
 * Forms of the access of Proxmox (spec 0101, FR-008): the fields of a user, a
 * group, a role, a token and a permission, what is wrong with what was typed,
 * and the job each one becomes. A change only sends what is different.
 *
 * The rules of the names are the ones of `proxmox/access.ts`, checked here
 * before any request; the command checks them again. A user that exists has no
 * password field: it is changed on the node, with `pveum passwd` (DEC-008).
 */
import type { Options } from "../core/cli/registry.ts";
import { carriesAccessSecret, type AccessGroup, type AccessRealm, type AccessRole, type AccessToken, type AccessUser, type AclEntry } from "../proxmox/access.ts";
import { tr, type TextKey } from "./i18n.ts";
import { aclOptions, type AccessJob } from "./proxmox-access.ts";
import { problem } from "./proxmox-create.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

const USER = /^[^\s:/,;@]+$/;
const TOKEN = /^[A-Za-z][\w.-]+$/;
const NAME = /^[\w.-]+$/;
const EMAIL = /^[\w+~-]+(?:\.[\w+~-]+)*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*$/;
const CONNECTION = /^[a-z0-9][a-z0-9-]{0,31}$/;
const PATH = /^\/(?:access(?:\/groups(?:\/[\w.-]+)?|\/realm(?:\/[\w.-]+)?)?|nodes(?:\/[\w.-]+(?:\/certificates)?)?|pool(?:\/[\w.-]+){0,3}|sdn(?:\/[\w.-]+){0,5}|storage(?:\/[\w.-]+)?|vms(?:\/[1-9]\d{2,})?|mapping(?:\/[\w.-]+){0,2})?$/;
const LENGTHS = { email: 254, firstname: 1024, lastname: 1024, comment: 2048 } as const;
const DAY_MS = 86_400_000;

type TextName = keyof typeof LENGTHS;
type Texts = Partial<Record<TextName, string | null>>;

const items = (names: readonly string[]) => names.map((value) => ({ value, label: clean(value) }));
const names = (list: string | undefined) => (list ?? "").split(",").filter(Boolean).sort();
const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();
const input = (id: TextName, row: Texts | undefined, help: TextKey): FormField => ({ id, label: `px.ac.${id}` as TextKey, maxLength: Math.max(LENGTHS[id], row?.[id]?.length ?? 0), help: () => tr(help) });

/** A date, or none. The ready ones are a month, three months and a year from now. */
const expireFields = (row?: { expire: string | null }): FormField[] => [
  { id: "expires", label: "px.ac.expire", help: () => tr("px.ac.h.expires"), options: () => [{ value: "", label: tr("px.ac.never") }, { value: "yes", label: tr("px.ac.withDate") }] },
  { id: "day", label: "px.ac.expireDay", maxLength: 10, when: ({ expires }) => expires === "yes", help: () => tr("px.ac.h.day"), examples: [...new Set([30, 90, 365].map((days) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10)).concat(row?.expire ?? []))] },
];
const expireOf = ({ expires, day }: FormValues) => (expires ? day ?? "" : "never");
const expireValues = (expire: string | null): FormValues => ({ expires: expire ? "yes" : "", day: expire ?? "" });
const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`);
/** `protectedOne` is a user or a token that an expired date would turn off, and it may not be. */
function checkExpire(values: FormValues, before: string | null | undefined, protectedOne: boolean): FormProblem | undefined {
  const day = expireOf(values);
  if (day === "never" || day === before) return undefined;
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? midnight(day) : Number.NaN;
  // A day that does not exist, such as February 30, becomes another one or none.
  if (!(time > 0) || new Date(time).toISOString().slice(0, 10) !== day) return problem("day", "px.ac.e.date");
  return protectedOne && time <= Date.now() ? problem("day", "px.ac.e.selfPast") : undefined;
}

/** Refuses a secret in a text everyone who sees the access reads. */
function checkTexts(fields: readonly TextName[], values: FormValues, row: Texts = {}): FormProblem | undefined {
  for (const field of fields) {
    const value = values[field] ?? "";
    if (value === (row[field] ?? "")) continue;
    if (carriesAccessSecret(value)) return problem(field, "px.ac.e.secret");
    if (field === "email" && value && !EMAIL.test(value)) return problem(field, "px.ac.e.email");
  }
  return undefined;
}
/** The texts that were filled in or, with `row`, the ones that are different; an empty one takes the value out. */
const textOptions = (fields: readonly TextName[], values: FormValues, row?: Texts): Options =>
  Object.fromEntries(fields.flatMap((field) => ((values[field] ?? "") === (row?.[field] ?? "") ? [] : [[field, values[field] ?? ""]])));
const expireOption = (values: FormValues, row?: { expire: string | null }): Options => (expireOf(values) === (row?.expire ?? "never") ? {} : { expire: expireOf(values) });
/** Nothing to send: the form says so on its first field. */
const unchanged = (options: Options, field: string): FormProblem | undefined => (Object.keys(options).length ? undefined : problem(field, "px.e.unchanged"));

/* ----------------------------------------------------------------- Users */

const USER_TEXTS = ["email", "firstname", "lastname", "comment"] as const;
export interface UserForm { connection: string; local: boolean; realms: readonly AccessRealm[]; groups: readonly string[]; taken: readonly string[]; row?: AccessUser; again?: boolean }

/** Whether the realm keeps the password in Proxmox and this connection can send it. */
export const takesUserPassword = ({ local, realms, row }: Pick<UserForm, "local" | "realms" | "row">, realm: string | undefined): boolean => !row && !local && realms.some((r) => r.realm === realm && r.storesPassword);

export function userValues({ realms, row }: Pick<UserForm, "realms" | "row">): FormValues {
  if (!row) return { realm: (realms.find((r) => r.storesPassword) ?? realms[0])?.realm ?? "", groups: "", enabled: "yes", ...expireValues(null) };
  return { ...Object.fromEntries(USER_TEXTS.map((field) => [field, row[field] ?? ""])), groups: row.groups.join(","), enabled: row.enabled ? "yes" : "", ...expireValues(row.expire) };
}

export function userFields(form: UserForm): FormField[] {
  const { local, realms, groups, row, again } = form;
  const elsewhere = row && !["pve", "pam"].includes(row.realm);
  const passwordNote = row && (elsewhere ? tr("px.ac.h.passwordSystem") : tr("px.ac.h.passwordNode", { name: clean(row.userid) }));
  const email = input("email", row, "px.ac.h.email");
  return [
    ...(row ? [] : [
      { id: "user", label: "px.ac.userid", maxLength: 64, help: () => tr("px.ac.h.userid") },
      { id: "realm", label: "px.ac.realm", list: () => realms.map((r) => ({ value: r.realm, label: clean(r.realm), ...(r.comment ? { note: clean(r.comment).slice(0, 24) } : {}) })), help: ({ realm }) => tr(local && realms.some((r) => r.realm === realm && r.storesPassword) ? "px.ac.h.realmLocal" : "px.ac.h.realm") },
      { id: "password", label: "px.ac.password", secret: true, when: ({ realm }) => takesUserPassword(form, realm), help: () => tr(again ? "px.ac.h.again" : "px.ac.h.password") },
    ] satisfies FormField[]),
    passwordNote ? { ...email, help: () => passwordNote } : email, input("firstname", row, "px.ac.h.firstname"), input("lastname", row, "px.ac.h.lastname"),
    { id: "groups", label: "px.ac.groups", multi: () => items([...new Set([...groups, ...(row?.groups ?? [])])].sort()), none: "px.ac.h.noGroups", help: () => tr("px.ac.h.groups") },
    ...expireFields(row),
    ...(row?.protected ? [] : [{ id: "enabled", label: "px.jb.enabled", options: () => yesNo().reverse(), help: () => tr("px.ac.h.enabled") } satisfies FormField]),
    input("comment", row, "px.ac.h.comment"),
  ];
}

/** Options of a user that exists, with only what changed. */
function userChanges(row: AccessUser, values: FormValues): Options {
  return {
    ...textOptions(USER_TEXTS, values, row), ...(same(names(values.groups), row.groups) ? {} : { groups: names(values.groups).join(",") }), ...expireOption(values, row),
    ...(row.protected || Boolean(values.enabled) === row.enabled ? {} : { [values.enabled ? "enable" : "disable"]: true }),
  };
}

export function checkUser({ taken, row }: UserForm, values: FormValues, password: string): FormProblem | undefined {
  if (!row) {
    const { user = "", realm = "" } = values;
    if (!USER.test(user)) return problem("user", "px.ac.e.userid");
    if (`${user}@${realm}`.length > 64) return problem("user", "px.ac.e.long");
    if (taken.includes(`${user}@${realm}`)) return problem("user", "px.e.sgExists", { name: `${user}@${realm}` });
    if (password && (password.length < 8 || password.length > 64 || /[\x00-\x1f\x7f]/.test(password))) return problem("password", "px.ac.e.password");
  }
  return checkTexts(USER_TEXTS, values, row) ?? checkExpire(values, row?.expire, row?.protected === true) ?? (row ? unchanged(userChanges(row, values), "email") : undefined);
}

/** `password` only says that one goes along: its value goes to the command by itself. */
export function userJob({ connection, row }: UserForm, values: FormValues, password: boolean): AccessJob {
  if (row) return { kind: "userSet", connection, name: row.userid, args: [row.userid], options: userChanges(row, values) };
  const name = `${values.user}@${values.realm}`;
  const groups = names(values.groups).join(",");
  return { kind: "userCreate", connection, name, args: [name], options: { ...textOptions(USER_TEXTS, values), ...(groups ? { groups } : {}), ...expireOption(values), ...(values.enabled ? {} : { disable: true }) }, ...(password ? { password } : {}) };
}

/* ------------------------------------------------------ Groups and roles */

export interface GroupForm { connection: string; taken: readonly string[]; row?: AccessGroup }
export const groupValues = (row?: AccessGroup): FormValues => ({ comment: row?.comment ?? "" });
export const groupFields = ({ row }: GroupForm): FormField[] => [
  ...(row ? [] : [{ id: "name", label: "px.ac.name", maxLength: 64, help: () => tr("px.ac.h.groupName") } satisfies FormField]), input("comment", row, "px.ac.h.comment"),
];
export function checkGroup({ taken, row }: GroupForm, values: FormValues): FormProblem | undefined {
  const { name = "" } = values;
  if (!row && !NAME.test(name)) return problem("name", "px.ac.e.name");
  if (!row && taken.includes(name)) return problem("name", "px.e.sgExists", { name });
  return checkTexts(["comment"], values, row) ?? (row ? unchanged(textOptions(["comment"], values, row), "comment") : undefined);
}
export function groupJob({ connection, row }: GroupForm, values: FormValues): AccessJob {
  const name = row?.groupid ?? values.name!;
  return { kind: row ? "groupSet" : "groupCreate", connection, name, args: [name], options: textOptions(["comment"], values, row) };
}

export interface RoleForm { connection: string; privileges: readonly string[]; taken: readonly string[]; row?: AccessRole }
export const roleValues = (row?: AccessRole): FormValues => ({ privs: [...(row?.privs ?? [])].sort().join(",") });
export function roleFields({ privileges, row }: RoleForm): FormField[] {
  const all = [...new Set([...privileges, ...(row?.privs ?? [])])].sort();
  return [
    ...(row ? [] : [{ id: "name", label: "px.ac.name", maxLength: 64, help: () => tr("px.ac.h.roleName") } satisfies FormField]),
    { id: "privs", label: "px.ac.privileges", multi: () => all.map((value) => ({ value, label: clean(value), group: clean(value.split(".")[0]!) })), help: () => tr("px.ac.h.privileges") },
  ];
}
function roleChanges(row: AccessRole, values: FormValues): Options {
  const now = names(values.privs);
  const added = now.filter((p) => !row.privs.includes(p));
  const removed = row.privs.filter((p) => !now.includes(p)).sort();
  return { ...(added.length ? { "add-privs": added.join(",") } : {}), ...(removed.length ? { "remove-privs": removed.join(",") } : {}) };
}
export function checkRole({ taken, row }: RoleForm, values: FormValues): FormProblem | undefined {
  const { name = "" } = values;
  if (!row && !NAME.test(name)) return problem("name", "px.ac.e.name");
  if (!row && /^pve/i.test(name)) return problem("name", "px.ac.e.rolePve");
  if (!row && taken.includes(name)) return problem("name", "px.e.sgExists", { name });
  if (!names(values.privs).length) return problem("privs", "px.ac.e.privileges");
  return row ? unchanged(roleChanges(row, values), "privs") : undefined;
}
export function roleJob({ connection, row }: RoleForm, values: FormValues): AccessJob {
  if (row) return { kind: "roleSet", connection, name: row.roleid, args: [row.roleid], options: roleChanges(row, values) };
  return { kind: "roleCreate", connection, name: values.name!, args: [values.name!], options: { privs: names(values.privs).join(",") } };
}

/* ---------------------------------------------------------------- Tokens */

export interface TokenForm { connection: string; local: boolean; users: readonly string[]; taken: readonly string[]; connectionTaken: (name: string) => boolean; row?: AccessToken }
export const tokenValues = (row?: AccessToken): FormValues => ({ userid: "", comment: row?.comment ?? "", privsep: row?.privsep === false ? "" : "yes", save: "", ...expireValues(row?.expire ?? null) });
export function tokenFields({ local, users, row }: TokenForm): FormField[] {
  return [
    ...(row ? [] : [
      { id: "userid", label: "px.ac.userid", list: () => items(users), ask: "px.ac.choose", none: "px.ac.none.user", help: () => tr("px.ac.h.tokenUser") },
      { id: "name", label: "px.ac.name", maxLength: 64, help: () => tr("px.ac.h.tokenName") },
    ] satisfies FormField[]),
    { id: "privsep", label: "px.ac.privileges", options: () => [{ value: "yes", label: tr("px.ac.separate") }, { value: "", label: tr("px.ac.inherited") }], help: ({ privsep }) => tr(privsep ? "px.ac.h.separate" : "px.ac.h.inherited") },
    ...expireFields(row), input("comment", row, "px.ac.h.comment"),
    // A local connection has no address to repeat in another one.
    ...(row || local ? [] : [
      { id: "save", label: "px.ac.save", options: yesNo, help: () => tr("px.ac.h.save") },
      { id: "saveName", label: "px.ac.saveName", maxLength: 32, when: ({ save }) => save === "yes", help: () => tr("px.ac.e.saveName") },
    ] satisfies FormField[]),
  ];
}
const tokenChanges = (row: AccessToken, values: FormValues): Options => ({
  ...textOptions(["comment"], values, row), ...expireOption(values, row), ...(Boolean(values.privsep) === row.privsep ? {} : { [values.privsep ? "privsep" : "no-privsep"]: true }),
});
export function checkToken({ taken, connectionTaken, row }: TokenForm, values: FormValues): FormProblem | undefined {
  const { userid = "", name = "", saveName = "" } = values;
  if (!row) {
    if (!userid) return problem("userid", "px.ac.e.choose");
    if (!TOKEN.test(name)) return problem("name", "px.ac.e.tokenName");
    if (taken.includes(`${userid}!${name}`)) return problem("name", "px.e.sgExists", { name: `${userid}!${name}` });
  }
  const wrong = checkExpire(values, row?.expire, row?.self === true) ?? checkTexts(["comment"], values, row);
  if (wrong) return wrong;
  if (row) return unchanged(tokenChanges(row, values), "privsep");
  if (values.save && !CONNECTION.test(saveName)) return problem("saveName", "px.ac.e.saveName");
  return values.save && connectionTaken(saveName) ? problem("saveName", "px.ac.e.saveTaken", { name: saveName }) : undefined;
}
export function tokenJob({ connection, row }: TokenForm, values: FormValues): AccessJob {
  if (row) return { kind: "tokenSet", connection, name: row.tokenid, args: [row.userid, row.name], options: tokenChanges(row, values) };
  return {
    kind: "tokenCreate", connection, name: `${values.userid}!${values.name}`, args: [values.userid!, values.name!],
    options: { ...textOptions(["comment"], values), ...expireOption(values), ...(values.privsep ? {} : { "no-privsep": true }), ...(values.save ? { "save-connection": values.saveName! } : {}) },
  };
}

/* ----------------------------------------------------------- Permissions */

export interface GrantForm { connection: string; paths: readonly string[]; roles: readonly string[]; users: readonly string[]; groups: readonly string[]; tokens: readonly string[] }
export const GRANT_VALUES: FormValues = { path: "", role: "", type: "user", user: "", group: "", token: "", propagate: "yes" };
const propagateField: FormField = { id: "propagate", label: "px.ac.propagate", options: () => yesNo().reverse(), help: () => tr("px.ac.h.propagate") };

/** Ready paths: the whole server, and each machine, storage and node that the screen already shows. */
export const accessPaths = (guests: readonly number[], storages: readonly string[], nodes: readonly string[]): string[] => [
  "/", "/vms", ...[...new Set(guests)].sort((a, b) => a - b).map((id) => `/vms/${id}`), "/storage", ...[...new Set(storages)].sort().map((name) => `/storage/${name}`), "/nodes", ...[...new Set(nodes)].sort().map((name) => `/nodes/${name}`),
];

export function grantFields({ paths, roles, users, groups, tokens }: GrantForm): FormField[] {
  const who = (type: AclEntry["type"], list: readonly string[]): FormField => ({
    id: type, label: `px.ac.type.${type}`, list: () => items(list), ask: "px.ac.choose", none: `px.ac.none.${type}`, when: (values) => values.type === type, help: () => tr(`px.ac.h.type.${type}`),
  });
  return [
    { id: "path", label: "px.ac.path", maxLength: 256, examples: paths, help: () => tr("px.ac.h.path") },
    { id: "role", label: "px.ac.role", list: () => items(roles), ask: "px.ac.choose", none: "px.ac.none.role", help: () => tr("px.ac.h.role") },
    { id: "type", label: "px.ac.who", options: () => (["user", "group", "token"] as const).map((value) => ({ value, label: tr(`px.ac.type.${value}`) })), help: ({ type }) => tr(`px.ac.h.type.${type as AclEntry["type"]}`) },
    who("user", users), who("group", groups), who("token", tokens), propagateField,
  ];
}
export function checkGrant(values: FormValues): FormProblem | undefined {
  const { path = "", type = "user" } = values;
  if (!PATH.test(path)) return problem("path", "px.ac.e.path");
  if (!values.role) return problem("role", "px.ac.e.choose");
  return values[type] ? undefined : problem(type, "px.ac.e.choose");
}
export function grantJob(connection: string, values: FormValues): AccessJob {
  const type = values.type as AclEntry["type"];
  return { kind: "aclGrant", connection, name: values.path!, args: [], options: { ...aclOptions({ path: values.path!, roleid: values.role!, type, subject: values[type]! }), ...(values.propagate ? {} : { "no-propagate": true }) } };
}

/** The path to ask what is in effect on; empty asks for all of them. */
export const effectiveFields = (paths: readonly string[]): FormField[] => [{ id: "path", label: "px.ac.path", maxLength: 256, examples: paths, help: () => tr("px.ac.h.effectivePath") }];
export const checkEffective = ({ path = "" }: FormValues): FormProblem | undefined => (!path.trim() || /^\/[\w./-]*$/.test(path.trim()) ? undefined : problem("path", "px.ac.e.effectivePath"));

/** Of a permission that exists only this changes: the path, the role and who has it are what it is. */
export const propagateFields: FormField[] = [propagateField];
export const checkPropagate = (row: AclEntry, values: FormValues): FormProblem | undefined => (Boolean(values.propagate) === row.propagate ? problem("propagate", "px.e.unchanged") : undefined);
export const propagateJob = (connection: string, row: AclEntry, values: FormValues): AccessJob => ({ kind: "aclSet", connection, name: row.path, args: [], options: { ...aclOptions(row), ...(values.propagate ? {} : { "no-propagate": true }) } });
