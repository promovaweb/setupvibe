/**
 * Access of Proxmox on the page (spec 0101): the five lists and their rows,
 * the rules of the forms, the commands they send and the warnings of a plan in
 * the language of the page. The password of a new user and the secret of a
 * token are in none of these: they only exist in the dialogs that use them.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import { shortDate } from "../../lib/format.ts";
import type { Language } from "../../lib/i18n.tsx";
import type { OperationRequest, OperationView, ProxmoxAccessGroup, ProxmoxAccessReads, ProxmoxAccessRole, ProxmoxAccessToken, ProxmoxAccessUser, ProxmoxAclEntry, ProxmoxNewToken, ProxmoxNewUser, ProxmoxSubjectType } from "../../lib/types.ts";
import { accessMessages } from "./access-messages.ts";
import type { Translate } from "./network.ts";

addWebMessages(accessMessages);

/** One line of a list, with what it is. */
export type AccessItem =
  | { kind: "user"; row: ProxmoxAccessUser }
  | { kind: "group"; row: ProxmoxAccessGroup }
  | { kind: "role"; row: ProxmoxAccessRole }
  | { kind: "token"; row: ProxmoxAccessToken }
  | { kind: "permission"; row: ProxmoxAclEntry };
export type AccessKind = AccessItem["kind"];
export type AccessTab = "users" | "groups" | "roles" | "tokens" | "permissions";

export const TABS: ReadonlyArray<{ id: AccessTab; kind: AccessKind; icon: "users" | "groups" | "security" | "key" | "lock" }> = [
  { id: "users", kind: "user", icon: "users" },
  { id: "groups", kind: "group", icon: "groups" },
  { id: "roles", kind: "role", icon: "security" },
  { id: "tokens", kind: "token", icon: "key" },
  { id: "permissions", kind: "permission", icon: "lock" },
];
export const tabOf = (value: string | null) => TABS.find((tab) => tab.id === value) ?? TABS[0]!;

/** How the page reads a list; `permissions` is the `acl` of Proxmox. */
export type ReadAccess = <K extends keyof ProxmoxAccessReads>(connection: string, resource: K) => Promise<ProxmoxAccessReads[K]>;
export async function readTab(read: ReadAccess, connection: string, tab: AccessTab): Promise<{ items: AccessItem[]; complete: boolean }> {
  if (tab === "users") return read(connection, "users").then(({ users, complete }) => ({ items: users.map((row) => ({ kind: "user", row })), complete }));
  if (tab === "groups") return read(connection, "groups").then(({ groups, complete }) => ({ items: groups.map((row) => ({ kind: "group", row })), complete }));
  if (tab === "roles") return read(connection, "roles").then(({ roles }) => ({ items: roles.map((row) => ({ kind: "role", row })), complete: true }));
  if (tab === "tokens") return read(connection, "tokens").then(({ tokens, complete }) => ({ items: tokens.map((row) => ({ kind: "token", row })), complete }));
  return read(connection, "acl").then(({ acl, complete }) => ({ items: acl.map((row) => ({ kind: "permission", row })), complete }));
}

/** What tells a line from the others of its list: of a permission, the path, who and the role together. */
export function itemId(item: AccessItem): string {
  if (item.kind === "user") return item.row.userid;
  if (item.kind === "group") return item.row.groupid;
  if (item.kind === "role") return item.row.roleid;
  if (item.kind === "token") return item.row.tokenid;
  const { path, type, subject, roleid } = item.row;
  return `${path} ${type} ${subject} ${roleid}`;
}
/** Title of the detail and of the dialogs of a line. */
export const itemName = (item: AccessItem) => (item.kind === "permission" ? item.row.path : itemId(item));
export const itemKey = (connection: string, item: AccessItem) => `${connection}/${itemId(item)}`;

export const fullName = (user: Pick<ProxmoxAccessUser, "firstname" | "lastname">) => [user.firstname, user.lastname].filter(Boolean).join(" ");
/** The date is a day in UTC, so it is shown without going through the time zone of the browser. */
export const dayText = (day: string, language: Language) => shortDate(`${day}T12:00:00`, language);
export const isPast = (day: string | null) => day !== null && Date.parse(`${day}T00:00:00Z`) <= Date.now();

/** Privileges by area, which is what comes before the first dot. */
export function byArea(privileges: readonly string[]): Array<{ area: string; privileges: string[] }> {
  const areas = new Map<string, string[]>();
  for (const privilege of [...privileges].sort()) {
    const area = privilege.split(".")[0]!;
    areas.set(area, [...(areas.get(area) ?? []), privilege]);
  }
  return [...areas].map(([area, list]) => ({ area, privileges: list }));
}

/** Why a line cannot be removed; undefined when it can. */
export function removeBlock(item: AccessItem): "self.user" | "self.token" | "root" | undefined {
  if (item.kind === "user" && item.row.self) return "self.user";
  if (item.kind === "user" && item.row.protected) return "root";
  return item.kind === "token" && item.row.self ? "self.token" : undefined;
}

/* ------------------------------------------------------------------- Rules */

export type AccessErrors = Record<string, string>;

const USER = /^[^\s:/,;@]+$/;
const NAME = /^[\w.-]+$/;
const TOKEN_NAME = /^[A-Za-z][\w.-]+$/;
const CONNECTION = /^[a-z0-9][a-z0-9-]{0,31}$/;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
const ACL_PATH = /^\/(?:access(?:\/groups(?:\/[\w.-]+)?|\/realm(?:\/[\w.-]+)?)?|nodes(?:\/[\w.-]+(?:\/certificates)?)?|pool(?:\/[\w.-]+){0,3}|sdn(?:\/[\w.-]+){0,5}|storage(?:\/[\w.-]+)?|vms(?:\/[1-9]\d{2,})?|mapping(?:\/[\w.-]+){0,2})?$/;
/** A path that can be asked about, also one below which no permission is given. */
export const isPath = (path: string) => /^\/[\w./-]*$/.test(path);
const SECRET = /\bpass(?:word|wd)?\d?["']?\s*[=:]\s*\S/i;

const note = (comment: string): AccessErrors => (SECRET.test(comment) ? { comment: "pve.ac.e.secret" } : {});
/** The end of the access: `day` counts while `never` is off. */
export interface Expiry {
  never: boolean;
  day: string;
}
export const expiryOf = (expire: string | null): Expiry => ({ never: expire === null, day: expire ?? "" });
export const expireText = ({ never, day }: Expiry) => (never ? "never" : day);
const dated = (expiry: Expiry): AccessErrors => (expiry.never || /^\d{4}-\d{2}-\d{2}$/.test(expiry.day) ? {} : { expire: "pve.ac.e.date" });

export interface UserValues extends Expiry {
  user: string;
  realm: string;
  password: string;
  email: string;
  firstname: string;
  lastname: string;
  comment: string;
  groups: string[];
  enabled: boolean;
}
export const newUser = (realm: string): UserValues => ({ user: "", realm, password: "", email: "", firstname: "", lastname: "", comment: "", groups: [], enabled: true, never: true, day: "" });
export const userValues = (row: ProxmoxAccessUser): UserValues => ({ user: row.user, realm: row.realm, password: "", email: row.email ?? "", firstname: row.firstname ?? "", lastname: row.lastname ?? "", comment: row.comment ?? "", groups: row.groups, enabled: row.enabled, ...expiryOf(row.expire) });

export function validateUser(values: UserValues, takesPassword: boolean, editing: boolean): AccessErrors {
  const user = values.user.trim();
  const { password } = values;
  return {
    ...(editing || (USER.test(user) && `${user}@${values.realm}`.length <= 64) ? {} : { userid: USER.test(user) ? "pve.ac.e.long" : "pve.ac.e.userid" }),
    ...(takesPassword && password && (password.length < 8 || password.length > 64) ? { password: "pve.ac.e.password" } : {}),
    ...(values.email.trim() && !EMAIL.test(values.email.trim()) ? { email: "pve.ac.e.email" } : {}),
    ...dated(values),
    ...note(values.comment),
  };
}

export const checkGroupName = (name: string): AccessErrors => (NAME.test(name.trim()) ? {} : { name: "pve.ac.e.name" });
export const validateGroup = (name: string, comment: string, editing: boolean): AccessErrors => ({ ...(editing ? {} : checkGroupName(name)), ...note(comment) });
export function validateRole(name: string, privileges: readonly string[], editing: boolean): AccessErrors {
  const wrong = editing ? undefined : !NAME.test(name.trim()) ? "pve.ac.e.name" : /^pve/i.test(name.trim()) ? "pve.ac.e.rolePve" : undefined;
  return { ...(wrong ? { name: wrong } : {}), ...(privileges.length ? {} : { privs: "pve.ac.e.privileges" }) };
}

export interface TokenValues extends Expiry {
  userid: string;
  name: string;
  comment: string;
  privsep: boolean;
  save: boolean;
  saveName: string;
}
export const newToken = (): TokenValues => ({ userid: "", name: "", comment: "", privsep: true, save: false, saveName: "", never: true, day: "" });
export const tokenValues = (row: ProxmoxAccessToken): TokenValues => ({ userid: row.userid, name: row.name, comment: row.comment ?? "", privsep: row.privsep, save: false, saveName: "", ...expiryOf(row.expire) });
export function validateToken(values: TokenValues, editing: boolean): AccessErrors {
  return {
    ...(editing || values.userid ? {} : { userid: "pve.ac.e.choose" }),
    ...(editing || TOKEN_NAME.test(values.name.trim()) ? {} : { name: "pve.ac.e.tokenName" }),
    ...(values.save && !CONNECTION.test(values.saveName.trim()) ? { save_connection: "pve.ac.e.saveName" } : {}),
    ...dated(values),
    ...note(values.comment),
  };
}

export interface GrantValues {
  path: string;
  roleid: string;
  type: ProxmoxSubjectType;
  subject: string;
  propagate: boolean;
}
export const newGrant = (): GrantValues => ({ path: "", roleid: "", type: "user", subject: "", propagate: true });
export const validateGrant = ({ path, roleid, subject }: GrantValues): AccessErrors => ({
  ...(ACL_PATH.test(path.trim()) ? {} : { path: "pve.ac.e.path" }),
  ...(roleid ? {} : { role: "pve.ac.e.choose" }),
  ...(subject ? {} : { subject: "pve.ac.e.choose" }),
});

/** What a server has that a permission may be about. */
export interface AccessPlaces {
  nodes: ReadonlyArray<{ name: string }>;
  guests: ReadonlyArray<{ vmid: number; name: string }>;
  storage: ReadonlyArray<{ name: string }>;
}
export const pathOptions = ({ nodes, guests, storage }: AccessPlaces): Array<{ value: string; label?: string }> => [
  { value: "/" },
  { value: "/vms" },
  ...guests.map((guest) => ({ value: `/vms/${guest.vmid}`, label: guest.name })),
  ...[...new Set(storage.map((entry) => entry.name))].map((name) => ({ value: `/storage/${name}` })),
  ...nodes.map((node) => ({ value: `/nodes/${node.name}` })),
];

/* ---------------------------------------------------------------- Requests */

type Options = Record<string, string | true>;
const request = (words: string, connection: string, args: string[], options: Options = {}): OperationRequest => ({ command: ["proxmox", "access", ...words.split(" ")], args, options: { connection, ...options }, fixed: ["--yes"] });
/** The request when something changes; undefined when the form is as it opened. */
const changed = (words: string, connection: string, args: string[], options: Options) => (Object.keys(options).length ? request(words, connection, args, options) : undefined);
const sameList = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();

export function userBody(values: UserValues): ProxmoxNewUser {
  const texts = (["email", "firstname", "lastname", "comment"] as const).flatMap((field) => (values[field].trim() ? [[field, values[field].trim()]] : []));
  return { userid: `${values.user.trim()}@${values.realm}`, ...Object.fromEntries(texts), ...(values.groups.length ? { groups: [...values.groups].sort() } : {}), ...(values.never ? {} : { expire: values.day }), ...(values.enabled ? {} : { enabled: false }) };
}
/** The command that does the same as the body; the password only as `--password-stdin`. */
export function userCreateRequest(connection: string, { userid, groups, enabled = true, password: _password, dry_run: _dry, ...rest }: ProxmoxNewUser, withPassword: boolean): OperationRequest {
  const ask = request("user create", connection, [userid], { ...(rest as Options), ...(groups ? { groups: groups.join(",") } : {}), ...(enabled ? {} : { disable: true as const }) });
  return withPassword ? { ...ask, secret: () => undefined } : ask;
}
export function userSetRequest(connection: string, row: ProxmoxAccessUser, values: UserValues): OperationRequest | undefined {
  const texts = (["email", "firstname", "lastname", "comment"] as const).flatMap((field) => (values[field].trim() === (row[field] ?? "") ? [] : [[field, values[field].trim()]]));
  return changed("user set", connection, [row.userid], {
    ...Object.fromEntries(texts),
    ...(sameList(values.groups, row.groups) ? {} : { groups: [...values.groups].sort().join(",") }),
    ...(expireText(values) === (row.expire ?? "never") ? {} : { expire: expireText(values) }),
    ...(values.enabled === row.enabled ? {} : { [values.enabled ? "enable" : "disable"]: true as const }),
  });
}

export const groupCreateRequest = (connection: string, name: string, comment: string) => request("group create", connection, [name.trim()], comment.trim() ? { comment: comment.trim() } : {});
export const groupSetRequest = (connection: string, row: ProxmoxAccessGroup, comment: string) => changed("group set", connection, [row.groupid], comment.trim() === (row.comment ?? "") ? {} : { comment: comment.trim() });

export const roleCreateRequest = (connection: string, name: string, privileges: readonly string[]) => request("role create", connection, [name.trim()], { privs: [...privileges].sort().join(",") });
export function roleSetRequest(connection: string, row: ProxmoxAccessRole, privileges: readonly string[]): OperationRequest | undefined {
  const added = privileges.filter((privilege) => !row.privs.includes(privilege)).sort();
  const removed = row.privs.filter((privilege) => !privileges.includes(privilege)).sort();
  return changed("role set", connection, [row.roleid], { ...(added.length ? { "add-privs": added.join(",") } : {}), ...(removed.length ? { "remove-privs": removed.join(",") } : {}) });
}

export const tokenBody = (values: TokenValues): ProxmoxNewToken => ({
  userid: values.userid, name: values.name.trim(),
  ...(values.comment.trim() ? { comment: values.comment.trim() } : {}), ...(values.never ? {} : { expire: values.day }), ...(values.privsep ? {} : { privsep: false }), ...(values.save ? { save_connection: values.saveName.trim() } : {}),
});
export const tokenCreateRequest = (connection: string, { userid, name, privsep = true, save_connection, dry_run: _dry, ...rest }: ProxmoxNewToken) =>
  request("token create", connection, [userid, name], { ...(rest as Options), ...(privsep ? {} : { "no-privsep": true as const }), ...(save_connection ? { "save-connection": save_connection } : {}) });
export const tokenSetRequest = (connection: string, row: ProxmoxAccessToken, values: TokenValues) =>
  changed("token set", connection, [row.userid, row.name], {
    ...(values.comment.trim() === (row.comment ?? "") ? {} : { comment: values.comment.trim() }),
    ...(expireText(values) === (row.expire ?? "never") ? {} : { expire: expireText(values) }),
    ...(values.privsep === row.privsep ? {} : { [values.privsep ? "privsep" : "no-privsep"]: true as const }),
  });

export const grantRequest = (connection: string, { path, roleid, type, subject, propagate }: GrantValues) =>
  request("acl grant", connection, [], { path: path.trim(), role: roleid, [type]: subject, ...(propagate ? {} : { "no-propagate": true as const }) });

export function removeRequest(connection: string, item: AccessItem): OperationRequest {
  if (item.kind === "permission") return request("acl revoke", connection, [], { path: item.row.path, role: item.row.roleid, [item.row.type]: item.row.subject });
  return request(`${item.kind} remove`, connection, item.kind === "token" ? [item.row.userid, item.row.name] : [itemId(item)]);
}

/* ------------------------------------------------------------------- Plans */

/** What the plans of the commands bring; each one has its own part. */
export interface AccessPlan {
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  needsAllowSelf?: boolean;
  warning?: string | null;
  tokens?: string[];
  members?: string[];
  permissions?: ProxmoxAclEntry[];
  privs?: string[];
  added?: string[];
  removed?: string[];
  propagate?: boolean;
  current?: { propagate: boolean } | string[] | null;
  absent?: boolean;
}
export const accessPlan = (view: OperationView | undefined): AccessPlan | undefined => (view?.plan?.data as { plan?: AccessPlan } | null | undefined)?.plan;

/** Whether Proxmox already has what was asked. */
export function changesNothing(plan: AccessPlan | undefined): boolean {
  if (!plan) return false;
  if (plan.changes) return plan.changes.length === 0;
  if (plan.added && plan.removed) return !plan.added.length && !plan.removed.length;
  if (plan.absent) return true;
  return plan.propagate !== undefined && !Array.isArray(plan.current) && plan.current?.propagate === plan.propagate;
}

export function changeText(field: string, value: string | null, t: Translate, language: Language): string {
  if (field === "expire") return value ? dayText(value, language) : t("pve.ac.never");
  if (field === "enabled") return t(value === "yes" ? "pve.ac.on" : "pve.ac.off");
  if (field === "privsep") return t(value === "separate" ? "pve.ac.separate" : "pve.ac.inherited");
  return value || t("pve.sg.none");
}
export const changeLabel = (field: string, t: Translate) => t(field === "enabled" ? "pve.ac.state" : field === "privsep" ? "pve.ac.privileges" : `pve.ac.${field}`);

/** The sentences the service writes, in the order they are looked for; what is none of them is shown as it came. */
const SENTENCES: ReadonlyArray<[RegExp, (found: string[]) => [key: string, values?: Record<string, string>]]> = [
  [/This connection uses (\S+), which would leave (.+?)(?: and what is given there|, and this token does not see every permission of it): (?=SetupVibe)/, ([name, groups]) => ["leaves", { name: name!, groups: groups! }]],
  [/Its API tokens stop working too\./, () => ["tokensOff"]],
  [/What uses its API tokens stops working: (.+?)\.(?= |$)/, ([names]) => ["tokensStop", { names: names! }]],
  [/The expiration already passed, so it [^.]+\./, () => ["passed"]],
  [/This token does not see every permission \(.+?\), so there may be others\./, () => ["partial"]],
  [/(\S+(?:, \S+)*) stay, and lose what the group can do\./, ([names]) => ["members", { names: names! }]],
  [/(\S+) stays, and loses what the group can do\./, ([names]) => ["member", { names: names! }]],
  [/The user of this connection is in it: (?=SetupVibe)/, () => ["inGroup"]],
  [/The groups of the user of this connection cannot be told, and it may be in (\S+): (?=SetupVibe)/, ([name]) => ["unknownGroup", { name: name! }]],
  [/It changes at once what it allows on (.+?\))\./, ([places]) => ["atOnce", { places: places! }]],
  [/This connection has this role: (?=SetupVibe)/, () => ["hasRole"]],
  [/Whether this connection has this role cannot be told: (?=SetupVibe)/, () => ["unknownRole"]],
  [/The token has every privilege of (\S+), also the ones it gets later\./, ([name]) => ["inherits", { name: name! }]],
  [/From then on it can do only what is given to the token itself\./, () => ["onlyOwn"]],
  [/This connection uses it: (?=SetupVibe)/, () => ["uses"]],
  [/What uses it stops working at once\./, () => ["stops"]],
  [/It has no effect while (\S+) has the privileges of its user: separate them with `.+?`\./, ([name]) => ["noEffect", { name: name! }]],
  [/It reaches this connection, and on this path it replaces what comes from above: (?=SetupVibe)/, () => ["replaces"]],
  [/It is a permission of the access of this connection: (?=SetupVibe)/, () => ["own"]],
  [/This token does not see whether the permission exists\./, () => ["unseen"]],
  [/It only enters with a user of the same name in the system of each node, which is not created here\./, () => ["pam"]],
  [/Without a password it does not enter the web interface; its API tokens work\./, () => ["noPassword"]],
  [/SetupVibe may lose its access to this server\./, () => ["loses"]],
];
export function accessWarnings(warning: string | null | undefined, t: Translate): string[] {
  const found: string[] = [];
  let rest = warning ?? "";
  for (const [pattern, say] of SENTENCES) {
    const match = pattern.exec(rest);
    if (!match) continue;
    const [key, values] = say(match.slice(1));
    found.push(t(`pve.ac.w.${key}`, values));
    rest = rest.replace(pattern, "");
  }
  return rest.trim() ? [...found, rest.trim()] : found;
}

/** The permissions that keep a role from being removed, when they are the reason of the refusal. */
export function rolePlaces(message: string): string[] | undefined {
  const list = /it is in use on (.+\))\. Take these permissions first/.exec(message)?.[1];
  return list?.match(/\S+ \([^)]+\)/g) ?? undefined;
}
