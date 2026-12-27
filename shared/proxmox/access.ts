/**
 * Access control of Proxmox (spec 0101): users, groups, roles, API tokens and
 * permissions, what is in effect for someone on a path, and the creation,
 * change and removal of each one. Realms are only read.
 *
 * There are two secrets. The password of a new user goes to Proxmox in the body
 * of the request and comes out nowhere; Proxmox lets no token change one. The secret of a new token, which Proxmox
 * gives once, is only in the result of `runTokenCreate`, or goes straight to
 * the vault; no plan, message or read has either, and every text of Proxmox
 * goes through `clean`.
 *
 * SetupVibe does not take its own access away: the user and the token of the
 * connection (`origin.tokenId`) and `root@pam` are neither removed nor turned
 * off. What else may do it needs `allowSelf`: taking a permission that reaches
 * them, leaving or removing a group of the user, taking privileges from a role
 * they have and separating the ones of the token. What cannot be told, because
 * a list was cut, needs it too.
 *
 * Proxmox cuts the lists of what the token may not see without an error, so
 * they come with `complete`, and what depends on seeing everything asks for it.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection. The rules of the names, the paths and the
 * privileges come from `pve-access-control`.
 */
import { z } from "zod";
import { AppError, error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { withConnectionLock } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { addConnection, planConnection, type ProxmoxConnection, type ProxmoxDeps } from "./connections.ts";
import { flag, num, read, text } from "./resources.ts";
import { checkPassword, clean, PASSWORD_WAYS } from "./storage.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/** The administrator of Proxmox, which every server has. */
const ROOT = "root@pam";

/* ------------------------------------------------------------------ Errors */

const NEEDS = {
  users: "Sys.Audit on /access/groups",
  acl: "Sys.Audit on /access",
  userWrite: "User.Modify on /access/groups",
  groupWrite: "Group.Allocate on /access/groups",
  roleWrite: "Sys.Modify on /access",
};
const realmNeeds = (realm: string) => `Realm.AllocateUser on /access/realm/${realm}, and ${NEEDS.userWrite}`;
/** Newer versions of Proxmox refuse it to the tokens of root@pam too. */
const rootNote = (userid: string) => (userid === ROOT ? ` Proxmox may let only ${ROOT} itself change ${ROOT} and its tokens: a token of ${ROOT} does not count as it. Do it in its web interface, or through a local connection on the node.` : "");

/** Runs `work` with every message of Proxmox masked, and what is missing named when it refuses for lack of permission. */
async function guarded<T>(needs: string, work: () => Promise<T>, { secret, note = "" }: { secret?: string; note?: string } = {}): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? clean(value, secret) : value]));
    throw new ProxmoxError(e.kind, `${clean(e.message, secret)}${e.kind === "forbidden" ? ` This needs the privilege ${needs}.${note}` : ""}`, details);
  }
}

const notFound = (what: string, name: string, existing: string[], complete = true) =>
  new ProxmoxError("not-found", `No ${what} "${name}". Existing: ${existing.join(", ") || "none"}.${complete ? "" : ` This token may not see every ${what}.`}`, { [what]: name });
const exists = (name: string, argument: string, hint: string) => error.usage(`${name} already exists: ${hint}`, { argument, reason: "exists" });

/* ------------------------------------------------------------------- Types */

export interface AccessUser {
  /** `user@realm`. */
  userid: string;
  user: string;
  realm: string;
  email: string | null;
  firstname: string | null;
  lastname: string | null;
  comment: string | null;
  groups: string[];
  enabled: boolean;
  /** `YYYY-MM-DD`, in UTC; null does not expire. */
  expire: string | null;
  /** How many API tokens it has. */
  tokens: number;
  /** It is the user of the token of this connection. */
  self: boolean;
  /** Neither removed nor turned off: `root@pam` and the one of this connection. */
  protected: boolean;
}

export interface AccessToken {
  /** `user@realm!name`. */
  tokenid: string;
  userid: string;
  name: string;
  comment: string | null;
  expire: string | null;
  /** Only what is given to the token itself; without it, everything its user can do. */
  privsep: boolean;
  /** It is the token of this connection. */
  self: boolean;
}

export type AclSubjectType = "user" | "group" | "token";

export interface AclEntry {
  path: string;
  type: AclSubjectType;
  subject: string;
  roleid: string;
  propagate: boolean;
  /** It reaches the access of this connection: its token, its user or a group of its user. */
  self: boolean;
}

export interface AccessGroup {
  groupid: string;
  comment: string | null;
  users: string[];
}

export interface AccessRole {
  roleid: string;
  privs: string[];
  /** It comes with Proxmox, and is neither changed nor removed. */
  builtin: boolean;
}

export interface AccessRealm {
  realm: string;
  type: string;
  comment: string | null;
  /** Whether Proxmox keeps the password of its users; the system or a server does it for the others. */
  storesPassword: boolean;
}

export interface AccessUserDetail extends Omit<AccessUser, "tokens"> {
  tokens: AccessToken[];
  /** Given to the user and to the groups it is in. */
  permissions: AclEntry[];
  /** Whether the token of the connection sees every permission. */
  complete: boolean;
}

export interface AccessRoleDetail extends AccessRole {
  usedBy: AclEntry[];
  complete: boolean;
}

export interface EffectivePermissions {
  subject: string;
  /** Without the paths where nothing is allowed. */
  paths: Array<{ path: string; privs: string[]; notPropagated: string[] }>;
}

/* ------------------------------------------------------------------- Reads */

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const split = (value: string) => [...new Set(value.split(/[;,\s]+/).filter(Boolean))].sort(byName);
/** A list as Proxmox sends it: text with commas, or an array. */
const list = z.union([z.string(), z.array(z.string())]).nullish().transform((v) => split(Array.isArray(v) ? v.join(",") : (v ?? "")));
/** On when it is absent, which is the default of Proxmox. */
const flagOn = z.unknown().transform((v) => (v === undefined || v === null ? true : flag.parse(v)));

const usersSchema = z.array(z.object({
  userid: z.string(), enable: flagOn, expire: num, email: text, firstname: text, lastname: text, comment: text, groups: list,
  tokens: z.array(z.object({ tokenid: z.string(), comment: text, expire: num, privsep: flagOn })).nullish(),
}));
const groupsSchema = z.array(z.object({ groupid: z.string(), comment: text, users: list }));
const rolesSchema = z.array(z.object({ roleid: z.string(), privs: list, special: flag }));
const aclSchema = z.array(z.object({ path: z.string(), type: z.enum(["user", "group", "token"]), ugid: z.string(), roleid: z.string(), propagate: flagOn }));
const realmsSchema = z.array(z.object({ realm: z.string(), type: z.string(), comment: text }));
const permissionsSchema = z.record(z.string(), z.record(z.string(), z.unknown()));

const masked = (value: string | null) => (value ? clean(value) : null);
const dateOf = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString().slice(0, 10) : null);
const userOf = (tokenid: string) => tokenid.slice(0, tokenid.lastIndexOf("!"));
const realmOf = (userid: string) => userid.slice(userid.lastIndexOf("@") + 1);

/** Token of the connection and its user; both null on a local one, which is root on the node. */
function identity(transport: ProxmoxTransport): { token: string | null; user: string | null } {
  const token = transport.origin?.tokenId ?? null;
  return { token, user: token && userOf(token) };
}

type TextField = "email" | "firstname" | "lastname" | "comment";
const TEXT_FIELDS = ["email", "firstname", "lastname", "comment"] as const satisfies readonly TextField[];

/** A user with what only this module needs; `values` are as Proxmox has them, not masked. */
interface UserRow {
  user: AccessUser;
  tokens: Array<{ token: AccessToken; comment: string | null }>;
  values: Record<TextField, string | null>;
}

interface Users {
  rows: UserRow[];
  /** Every Proxmox has root@pam: without it, the list was cut. */
  complete: boolean;
}

/** Every user with groups and tokens. */
async function readUsers(transport: ProxmoxTransport): Promise<Users> {
  const self = identity(transport);
  const found = await guarded(NEEDS.users, () => read(transport, usersSchema, "/access/users", { full: "1" }));
  const rows = found.map(({ userid, enable, expire, groups, tokens, email, firstname, lastname, comment }): UserRow => {
    const mine = userid === self.user;
    return {
      values: { email: email || null, firstname: firstname || null, lastname: lastname || null, comment: comment || null },
      user: {
        userid, user: userid.slice(0, userid.lastIndexOf("@")), realm: realmOf(userid), email: masked(email), firstname: masked(firstname), lastname: masked(lastname), comment: masked(comment),
        groups, enabled: enable, expire: dateOf(expire), tokens: tokens?.length ?? 0, self: mine, protected: mine || userid === ROOT,
      },
      tokens: (tokens ?? []).map((t) => {
        const tokenid = `${userid}!${t.tokenid}`;
        return { comment: t.comment || null, token: { tokenid, userid, name: t.tokenid, comment: masked(t.comment), expire: dateOf(t.expire), privsep: t.privsep, self: tokenid === self.token } };
      }).sort((a, b) => byName(a.token.name, b.token.name)),
    };
  });
  return { rows: rows.sort((a, b) => byName(a.user.userid, b.user.userid)), complete: rows.some((r) => r.user.userid === ROOT) };
}

function requireUser({ rows, complete }: Users, userid: string): UserRow {
  const row = rows.find((r) => r.user.userid === userid);
  if (!row) throw notFound("user", userid, rows.map((r) => r.user.userid), complete);
  return row;
}

function requireToken(users: Users, tokenid: string): UserRow["tokens"][number] {
  const { tokens } = requireUser(users, userOf(tokenid));
  const found = tokens.find((t) => t.token.tokenid === tokenid);
  if (!found) throw notFound("token", tokenid, tokens.map((t) => t.token.tokenid));
  return found;
}

/** Whether the token of the connection has one of the privileges on a path. When that cannot be read, it does not. */
async function holds(transport: ProxmoxTransport, path: string, privileges: string[]): Promise<boolean> {
  try {
    const own = (await read(transport, permissionsSchema, "/access/permissions", { path }))[path] ?? {};
    return privileges.some((p) => own[p] !== undefined && own[p] !== null);
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    return false;
  }
}

async function readGroups(transport: ProxmoxTransport): Promise<Array<{ group: AccessGroup; comment: string | null }>> {
  const groups = await guarded(NEEDS.users, () => read(transport, groupsSchema, "/access/groups"));
  return groups.map(({ groupid, comment, users }) => ({ comment: comment || null, group: { groupid, comment: masked(comment), users } })).sort((a, b) => byName(a.group.groupid, b.group.groupid));
}

function requireGroup<T extends { group: AccessGroup }>(groups: T[], groupid: string): T {
  const found = groups.find((g) => g.group.groupid === groupid);
  if (!found) throw notFound("group", groupid, groups.map((g) => g.group.groupid));
  return found;
}

async function readRoles(transport: ProxmoxTransport): Promise<AccessRole[]> {
  const roles = await guarded(NEEDS.acl, () => read(transport, rolesSchema, "/access/roles"));
  return roles.map(({ roleid, privs, special }) => ({ roleid, privs, builtin: special })).sort((a, b) => byName(a.roleid, b.roleid));
}

function requireRole(roles: AccessRole[], roleid: string): AccessRole {
  const role = roles.find((r) => r.roleid === roleid);
  if (!role) throw notFound("role", roleid, roles.map((r) => r.roleid));
  return role;
}

/** Every privilege of this version of Proxmox: the ones of the roles that come with it, of which Administrator has all. */
const privilegesOf = (roles: AccessRole[]) => split(roles.filter((r) => r.builtin).flatMap((r) => r.privs).join(","));

/** Whether something given to the subject reaches this connection; null when the groups of its user cannot be told. */
function reaches(transport: ProxmoxTransport, { rows }: Users, type: AclSubjectType, subject: string): boolean | null {
  const self = identity(transport);
  if (self.token === null) return false;
  if (type !== "group") return subject === (type === "token" ? self.token : self.user);
  const own = rows.find((r) => r.user.self);
  return own ? own.user.groups.includes(subject) : null;
}

interface Acl {
  entries: AclEntry[];
  /** Without Sys.Audit on /access, Proxmox leaves out the ones the token could not change. */
  complete: boolean;
}

async function readAcl(transport: ProxmoxTransport, users: Users): Promise<Acl> {
  const [found, complete] = await Promise.all([guarded(NEEDS.acl, () => read(transport, aclSchema, "/access/acl")), holds(transport, "/access", ["Sys.Audit"])]);
  const entries = found.map(({ path, type, ugid, roleid, propagate }): AclEntry => ({ path, type, subject: ugid, roleid, propagate, self: reaches(transport, users, type, ugid) === true }));
  return { entries: entries.sort((a, b) => byName(a.path, b.path) || byName(a.type, b.type) || byName(a.subject, b.subject) || byName(a.roleid, b.roleid)), complete };
}

/** Users, groups, tokens and permissions of a name, `@` in front of a group. */
export const subjectText = ({ type, subject }: Pick<AclEntry, "type" | "subject">) => (type === "group" ? `@${subject}` : subject);

/** Whether a text has a password, or the secret of a token pasted as `id=secret`: the surfaces that store what they receive refuse it before that. */
export const carriesAccessSecret = (value: string): boolean => clean(value) !== value || /=\s*[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/i.test(value);

/** Every user; `complete` is false when Proxmox left out the ones this token may not see. */
export async function listUsers(transport: ProxmoxTransport): Promise<{ users: AccessUser[]; complete: boolean }> {
  const { rows, complete } = await readUsers(transport);
  return { users: rows.map((r) => r.user), complete };
}

/** One user with its tokens and the permissions given to it and to its groups. */
export async function getUser(transport: ProxmoxTransport, name: string): Promise<AccessUserDetail> {
  const userid = checkUserid(name, "user");
  const users = await readUsers(transport);
  const { user, tokens } = requireUser(users, userid);
  const { entries, complete } = await readAcl(transport, users);
  return { ...user, tokens: tokens.map((t) => t.token), permissions: entries.filter((a) => (a.type === "user" ? a.subject === userid : a.type === "group" && user.groups.includes(a.subject))), complete };
}

export async function listGroups(transport: ProxmoxTransport): Promise<{ groups: AccessGroup[]; complete: boolean }> {
  const [groups, complete] = await Promise.all([readGroups(transport), holds(transport, "/access/groups", ["Sys.Audit", "User.Modify", "Group.Allocate"])]);
  return { groups: groups.map((g) => g.group), complete };
}

/** Every role, and every privilege a role can have. */
export async function listRoles(transport: ProxmoxTransport): Promise<{ roles: AccessRole[]; privileges: string[] }> {
  const roles = await readRoles(transport);
  return { roles, privileges: privilegesOf(roles) };
}

/** One role with the paths and who has it there. */
export async function getRole(transport: ProxmoxTransport, roleid: string): Promise<AccessRoleDetail> {
  const role = requireRole(await readRoles(transport), roleid.trim());
  const { entries, complete } = await readAcl(transport, await readUsers(transport));
  return { ...role, usedBy: entries.filter((a) => a.roleid === role.roleid), complete };
}

/** API tokens of every user. Proxmox gives the secret of a token only when it is created. */
export async function listTokens(transport: ProxmoxTransport): Promise<{ tokens: AccessToken[]; complete: boolean }> {
  const { rows, complete } = await readUsers(transport);
  return { tokens: rows.flatMap((r) => r.tokens.map((t) => t.token)), complete };
}

/** Permissions as they were given, all of them or of one path and one subject (`user@realm`, `@group` or `user@realm!token`). */
export async function listAcl(transport: ProxmoxTransport, filter: { path?: string; subject?: string } = {}): Promise<{ acl: AclEntry[]; complete: boolean }> {
  const path = filter.path === undefined ? undefined : normalPath(filter.path);
  const subject = filter.subject === undefined ? undefined : parseSubject(filter.subject);
  const users = await readUsers(transport);
  const { entries, complete } = await readAcl(transport, users);
  const ofSubject = subject ? entries.filter((a) => a.type === subject.type && a.subject === subject.subject) : entries;
  if (subject && !ofSubject.length) await requireSubject(transport, users, subject);
  return { acl: ofSubject.filter((a) => path === undefined || a.path === path), complete };
}

/** What a user or a token can do, on one path or on every path with a permission; of this connection when no one is given. */
export async function effectivePermissions(transport: ProxmoxTransport, { subject, path }: { subject?: string; path?: string } = {}): Promise<EffectivePermissions> {
  const target = path === undefined ? undefined : normalPath(path);
  const asked = subject === undefined ? undefined : parseSubject(subject);
  if (asked?.type === "group") throw error.usage("Proxmox tells what is in effect of a user or of a token, not of a group. See what the group was given with `proxmox access acl list --subject`.", { option: "--subject" });
  if (asked) {
    const users = await readUsers(transport);
    // Proxmox answers nothing, without an error, for someone who does not exist; one it hid may exist.
    if (users.complete) await requireSubject(transport, users, asked);
  }
  const found = await guarded(NEEDS.acl, () => read(transport, permissionsSchema, "/access/permissions", { ...(asked ? { userid: asked.subject } : {}), ...(target === undefined ? {} : { path: target }) }));
  const paths = Object.entries(found).map(([at, privileges]) => {
    // Null is not allowed; 0 is allowed there and not below it.
    const held = Object.entries(privileges).filter(([, value]) => value !== null && value !== undefined);
    return { path: at, privs: held.map(([p]) => p).sort(byName), notPropagated: held.filter(([, value]) => !flag.parse(value)).map(([p]) => p).sort(byName) };
  });
  return { subject: asked?.subject ?? identity(transport).token ?? ROOT, paths: paths.filter((p) => p.privs.length).sort((a, b) => byName(a.path, b.path)) };
}

export async function listRealms(transport: ProxmoxTransport): Promise<AccessRealm[]> {
  const realms = await guarded(NEEDS.acl, () => read(transport, realmsSchema, "/access/domains"));
  return realms.map(({ realm, type, comment }) => ({ realm, type, comment: masked(comment), storesPassword: type === "pve" })).sort((a, b) => byName(a.realm, b.realm));
}

/* ------------------------------------------------------------------ Values */

const REALM = String.raw`[A-Za-z][\w.-]+`;
// Proxmox takes more, but a comma or a semicolon would split the name in its lists.
const USERID = new RegExp(String.raw`^[^\s:/,;]+@${REALM}$`);
const TOKENID = new RegExp(String.raw`^[^\s:/,;]+@${REALM}!${REALM}$`);
const TOKEN_NAME = new RegExp(`^${REALM}$`);
const NAME = /^[\w.-]+$/;
const EMAIL = /^[\w+~-]+(?:\.[\w+~-]+)*@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*$/;
const LIMITS: Record<TextField, number> = { email: 254, firstname: 1024, lastname: 1024, comment: 2048 };
const PASSWORD_LENGTH = { min: 8, max: 64 };

function checkUserid(raw: string, argument: string): string {
  const userid = raw.trim();
  if (!USERID.test(userid) || userid.length > 64) throw error.usage(`Invalid user "${userid}": give the name with its realm, as user@realm, such as ana@pve.`, { argument });
  return userid;
}

function checkTokenName(raw: string): string {
  const name = raw.trim();
  if (!TOKEN_NAME.test(name)) throw error.usage(`Invalid name of a token "${name}": it starts with a letter and has two or more letters, digits, dots, hyphens or underscores.`, { argument: "token" });
  return name;
}

function checkName(raw: string, what: "group" | "role"): string {
  const name = raw.trim();
  if (!NAME.test(name)) throw error.usage(`Invalid name of a ${what} "${name}": use letters, digits, dots, hyphens and underscores.`, { argument: what });
  return name;
}

interface Subject {
  type: AclSubjectType;
  subject: string;
}

function parseSubject(raw: string): Subject {
  const value = raw.trim();
  if (value.startsWith("@") && NAME.test(value.slice(1))) return { type: "group", subject: value.slice(1) };
  if (TOKENID.test(value)) return { type: "token", subject: value };
  if (USERID.test(value)) return { type: "user", subject: value };
  throw error.usage(`Invalid --subject "${value}". Use user@realm, @group or user@realm!token.`, { option: "--subject" });
}

async function requireSubject(transport: ProxmoxTransport, users: Users, { type, subject }: Subject): Promise<void> {
  if (type === "user") requireUser(users, subject);
  else if (type === "token") requireToken(users, subject);
  else requireGroup(await readGroups(transport), subject);
}

/** A path as Proxmox keeps it, without a slash at the end or two together. */
function normalPath(raw: string): string {
  const value = raw.trim();
  if (!value.startsWith("/")) throw error.usage(`Invalid --path "${value}": it must start with /, such as /vms/100.`, { option: "--path" });
  if (!/^[\w./-]+$/.test(value)) throw error.usage(`Invalid --path "${value}": use letters, digits and - _ . /.`, { option: "--path" });
  return value.replace(/\/+/g, "/").replace(/(.)\/$/, "$1");
}

/** The places of Proxmox a permission can be given on. What is below /sdn grows with its versions, so only the start is checked. */
const ACL_PATH = /^\/(?:access(?:\/groups(?:\/[\w.-]+)?|\/realm(?:\/[\w.-]+)?)?|nodes(?:\/[\w.-]+(?:\/certificates)?)?|pool(?:\/[\w.-]+){0,3}|sdn(?:\/[\w.-]+){0,5}|storage(?:\/[\w.-]+)?|vms(?:\/[1-9]\d{2,})?|mapping(?:\/[\w.-]+){0,2})?$/;

/** The start of a day in UTC, in seconds; null does not expire and undefined was not given. */
function parseExpire(raw: string | undefined): number | null | undefined {
  if (raw === undefined) return undefined;
  const value = raw.trim();
  if (!value || value === "never") return null;
  const time = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : Number.NaN;
  // A day that does not exist, such as February 30, becomes another one or none.
  if (!(time > 0) || dateOf(time / 1000) !== value) throw error.usage(`Invalid --expire "${value}". Use a date as YYYY-MM-DD, or never.`, { option: "--expire" });
  return time / 1000;
}

function checkText(field: TextField, raw: string | undefined, limited = true): string | undefined {
  if (raw === undefined) return undefined;
  const option = `--${field}`;
  const value = raw.trim();
  if (/[\x00-\x1f\x7f]/.test(value)) throw error.usage(`Invalid ${option}: it has a line break or a control character.`, { option });
  if (clean(value) !== value) throw error.usage(`${option} does not take a password: everyone who reads the access of Proxmox sees it.`, { option });
  if (limited && value.length > LIMITS[field]) throw error.usage(`Invalid ${option}: it has up to ${LIMITS[field]} characters.`, { option });
  if (field === "email" && value && !EMAIL.test(value)) throw error.usage(`Invalid --email "${value}". Use an address such as ana@example.com.`, { option });
  return value;
}

/** The password as it is sent, and refused where it would be exposed. */
function checkSecret(transport: ProxmoxTransport, raw: string | undefined): string | undefined {
  const password = checkPassword(raw);
  if (password === undefined) return undefined;
  if (password.length < PASSWORD_LENGTH.min || password.length > PASSWORD_LENGTH.max) throw error.usage(`The password must have ${PASSWORD_LENGTH.min} to ${PASSWORD_LENGTH.max} characters. ${PASSWORD_WAYS}`, { option: "--password-stdin" });
  if (transport.origin?.url === null) throw error.usage("This connection is local, and pvesh only takes the password as an argument, which other users of the node could read. Set it on the node with `pveum passwd`, which asks for it.", { option: "--password-stdin" });
  return password;
}

async function requireStoredPassword(transport: ProxmoxTransport, name: string, password: string | undefined): Promise<void> {
  const realms = await listRealms(transport);
  const realm = realms.find((r) => r.realm === name);
  if (!realm) throw notFound("realm", name, realms.map((r) => r.realm));
  if (password !== undefined && !realm.storesPassword) throw error.usage(`The realm ${name} does not keep the password in Proxmox: ${realm.type === "pam" ? "it is the one of the user of the system, changed on the node with `passwd`" : "it is changed where the realm keeps it"}.`, { option: "--password-stdin" });
}

const nothingGiven = (name: string, options: string) => error.usage(`Nothing to change in ${name}: give at least one option, such as ${options}.`, { argument: "name" });
const sentences = (parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;
const LOSES = "SetupVibe may lose its access to this server.";
const unknownGroups = (group: string) => `The groups of the user of this connection cannot be told, and it may be in ${group}: ${LOSES}`;
const PARTIAL_ACL = `This token does not see every permission (it has no ${NEEDS.acl}), so there may be others.`;
const passed = (expire: number | null | undefined) => typeof expire === "number" && expire * 1000 <= Date.now();

/** Refuses what would turn off or remove the user of the connection or root@pam. */
function requireNotProtected(transport: ProxmoxTransport, userid: string, what: "removed" | "turned off, nor given an expiration that already passed"): void {
  const reason = userid === identity(transport).user ? "is the user of this connection" : userid === ROOT ? "is the administrator of Proxmox" : null;
  if (reason) throw error.usage(`${userid} ${reason}: it is never ${what}.`, { argument: "user" });
}

/* ------------------------------------------------------------------- Users */

interface AccessPlan {
  connection: string;
  warning: string | null;
}

export interface UserValues {
  email?: string;
  firstname?: string;
  lastname?: string;
  comment?: string;
  /** Names separated by commas. */
  groups?: string;
  /** `YYYY-MM-DD` or `never`. */
  expire?: string;
  /** Goes to Proxmox and to nothing else. */
  password?: string;
}

interface TypedUser {
  texts: Partial<Record<TextField, string>>;
  groups?: string[];
  expire?: number | null;
  password?: string;
}

/** What was typed, checked without a request. What was not given is absent, and an empty text takes the value out. */
function typedUser(transport: ProxmoxTransport, values: UserValues): TypedUser {
  const texts: TypedUser["texts"] = {};
  for (const field of TEXT_FIELDS) {
    const value = checkText(field, values[field]);
    if (value !== undefined) texts[field] = value;
  }
  return { texts, groups: values.groups === undefined ? undefined : split(values.groups), expire: parseExpire(values.expire), password: checkSecret(transport, values.password) };
}

async function requireGroups(transport: ProxmoxTransport, names: string[] | undefined): Promise<void> {
  if (!names?.length) return;
  const groups = await readGroups(transport);
  for (const name of names) requireGroup(groups, name);
}

export interface UserCreateRequest extends UserValues {
  connection: string;
  userid: string;
  /** Create it turned off. */
  disabled?: boolean;
}

export interface UserCreatePlan extends InstantRequest, AccessPlan {
  userid: string;
  realm: string;
  email: string | null;
  firstname: string | null;
  lastname: string | null;
  comment: string | null;
  groups: string[];
  enabled: boolean;
  expire: string | null;
  /** Whether a password goes along; it is not in `params`, and its value is nowhere. */
  password: "set" | null;
  note: string | null;
}

export interface AccessResult<P> {
  plan: P;
  /** False when it already was as asked. */
  changed: boolean;
}

async function prepareUserCreate(transport: ProxmoxTransport, { connection, disabled = false }: UserCreateRequest, userid: string, { texts, groups = [], expire = null, password }: TypedUser): Promise<{ plan: UserCreatePlan; form: ProxmoxParams }> {
  const realm = realmOf(userid);
  await requireStoredPassword(transport, realm, password);
  if ((await readUsers(transport)).rows.some((r) => r.user.userid === userid)) throw exists(userid, "user", "change it with `proxmox access user set`, or use another name.");
  await requireGroups(transport, groups);
  const params: ProxmoxParams = { userid };
  for (const field of TEXT_FIELDS) if (texts[field]) params[field] = texts[field];
  if (groups.length) params.groups = groups.join(",");
  if (expire !== null) params.expire = expire;
  if (disabled) params.enable = 0;
  const { email = null, firstname = null, lastname = null, comment = null } = texts;
  return {
    plan: {
      connection, userid, realm, email: email || null, firstname: firstname || null, lastname: lastname || null, comment: comment || null, groups, enabled: !disabled, expire: dateOf(expire), password: password === undefined ? null : "set",
      note: realm === "pam" ? "It only enters with a user of the same name in the system of each node, which is not created here." : password === undefined && realm === "pve" ? "Without a password it does not enter the web interface; its API tokens work." : null,
      warning: passed(expire) ? "The expiration already passed, so it could not enter." : null, method: "POST", path: "/access/users", params,
    },
    form: { ...params, ...(password === undefined ? {} : { password }) },
  };
}

/** What the new user would be. Never writes. */
export async function planUserCreate(transport: ProxmoxTransport, request: UserCreateRequest): Promise<UserCreatePlan> {
  const userid = checkUserid(request.userid, "user");
  return (await prepareUserCreate(transport, request, userid, typedUser(transport, request))).plan;
}

export async function runUserCreate(transport: ProxmoxTransport, request: UserCreateRequest): Promise<AccessResult<UserCreatePlan>> {
  const userid = checkUserid(request.userid, "user");
  const typed = typedUser(transport, request);
  return withConnectionLock(request.connection, async () => {
    const { plan, form } = await prepareUserCreate(transport, request, userid, typed);
    await guarded(realmNeeds(plan.realm), () => sendInstant(transport, { ...plan, params: form }), { secret: typed.password });
    return { plan, changed: true };
  });
}

export interface UserSetRequest extends Omit<UserValues, "password"> {
  connection: string;
  userid: string;
  enabled?: boolean;
}

/** A change that may take the access of this connection away runs only with an explicit permission. */
interface SelfPlan extends AccessPlan {
  needsAllowSelf: boolean;
}

export interface AllowSelf {
  allowSelf?: boolean;
}

/** Refuses to run a plan that may take the access of this connection away without the explicit permission. */
export function requireAllowSelf(plan: SelfPlan, allowSelf: boolean | undefined): void {
  if (plan.needsAllowSelf && !allowSelf) throw error.usage(`${plan.warning ?? ""} To go on, pass --allow-self.`.trim(), { option: "--allow-self" });
}

export interface UserSetPlan extends InstantRequest, SelfPlan {
  userid: string;
  changes: FieldChange[];
}

/** `change_password` of Proxmox has `allowtoken => 0`, in versions 8 and 9, and pvesh would expose the password: no connection can do it. */
export function passwordChangeRefused(userid: string): AppError {
  return error.usage(`Proxmox does not take the change of a password from an API token, so --password-stdin and --password-env are only for a new user. Change it in the web interface of Proxmox, or on a node with: pveum passwd ${checkUserid(userid, "user")}`, { option: "--password-stdin" });
}

async function prepareUserSet(transport: ProxmoxTransport, request: UserSetRequest, userid: string, { texts, groups, expire }: TypedUser): Promise<UserSetPlan> {
  const { enabled } = request;
  if (enabled === false || passed(expire)) requireNotProtected(transport, userid, "turned off, nor given an expiration that already passed");
  const users = await readUsers(transport);
  const { user, values } = requireUser(users, userid);
  await requireGroups(transport, groups);

  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  for (const field of TEXT_FIELDS) {
    const next = texts[field];
    if (next === undefined || next === (values[field] ?? "")) continue;
    changes.push({ field, current: user[field], next: next || null });
    params[field] = next;
  }
  if (groups && groups.join() !== user.groups.join()) {
    changes.push({ field: "groups", current: user.groups.join(", ") || null, next: groups.join(", ") || null });
    params.groups = groups.join(",");
  }
  if (expire !== undefined && dateOf(expire) !== user.expire) {
    changes.push({ field: "expire", current: user.expire, next: dateOf(expire) });
    params.expire = expire ?? 0;
  }
  if (enabled !== undefined && enabled !== user.enabled) {
    changes.push({ field: "enabled", current: user.enabled ? "yes" : "no", next: enabled ? "yes" : "no" });
    params.enable = enabled ? 1 : 0;
  }
  const left = user.self && groups ? user.groups.filter((g) => !groups.includes(g)) : [];
  const acl = left.length ? await readAcl(transport, users) : null;
  const losing = left.filter((g) => acl?.entries.some((a) => a.type === "group" && a.subject === g));
  const unknown = acl !== null && !acl.complete;
  return {
    connection: request.connection, userid, changes, needsAllowSelf: losing.length > 0 || unknown,
    warning: sentences([
      losing.length > 0 && `This connection uses ${userid}, which would leave ${losing.join(", ")} and what is given there: ${LOSES}`,
      !losing.length && unknown && `This connection uses ${userid}, which would leave ${left.join(", ")}, and this token does not see every permission of it: ${LOSES}`,
      params.enable === 0 && user.tokens > 0 && "Its API tokens stop working too.",
      passed(expire) && "The expiration already passed, so it stops entering at once.",
    ]),
    method: "PUT", path: `/access/users/${userid}`, params,
  };
}

/** Everything a change of a user can refuse without a request. */
function checkUserSet(transport: ProxmoxTransport, request: UserSetRequest): { userid: string; typed: TypedUser } {
  const userid = checkUserid(request.userid, "user");
  const typed = typedUser(transport, request);
  if (request.enabled === undefined && !Object.keys(typed.texts).length && typed.groups === undefined && typed.expire === undefined) throw nothingGiven(userid, "--email or --groups");
  return { userid, typed };
}

/** What would change in the user. Never writes. */
export async function planUserSet(transport: ProxmoxTransport, request: UserSetRequest): Promise<UserSetPlan> {
  const { userid, typed } = checkUserSet(transport, request);
  return prepareUserSet(transport, request, userid, typed);
}

export async function runUserSet(transport: ProxmoxTransport, request: UserSetRequest & AllowSelf): Promise<AccessResult<UserSetPlan>> {
  const { userid, typed } = checkUserSet(transport, request);
  return withConnectionLock(request.connection, async () => {
    const plan = await prepareUserSet(transport, request, userid, typed);
    if (!plan.changes.length) return { plan, changed: false };
    requireAllowSelf(plan, request.allowSelf);
    await guarded(NEEDS.userWrite, () => sendInstant(transport, plan), { note: rootNote(userid) });
    return { plan, changed: true };
  });
}

export interface UserRemovalRequest {
  connection: string;
  userid: string;
}

export interface UserRemovalPlan extends InstantRequest, AccessPlan {
  userid: string;
  user: AccessUser;
  /** API tokens that go with it. */
  tokens: string[];
  /** Permissions of the user and of its tokens, which go with it. */
  permissions: AclEntry[];
}

export interface RemovalResult<P> extends AccessResult<P> {
  changed: true;
  removed: true;
}

/** What the removal would take out. Never writes. */
export async function planUserRemoval(transport: ProxmoxTransport, { connection, userid: asked }: UserRemovalRequest): Promise<UserRemovalPlan> {
  const userid = checkUserid(asked, "user");
  requireNotProtected(transport, userid, "removed");
  const users = await readUsers(transport);
  const row = requireUser(users, userid);
  const tokens = row.tokens.map((t) => t.token.tokenid);
  const { entries, complete } = await readAcl(transport, users);
  return {
    connection, userid, user: row.user, tokens, permissions: entries.filter((a) => (a.type === "user" ? a.subject === userid : a.type === "token" && tokens.includes(a.subject))),
    warning: sentences([tokens.length > 0 && `What uses its API tokens stops working: ${tokens.join(", ")}.`, !complete && PARTIAL_ACL]),
    method: "DELETE", path: `/access/users/${userid}`, params: {},
  };
}

/** Plans again and sends a removal, inside the lock of the connection. */
function remove<P extends InstantRequest>(transport: ProxmoxTransport, connection: string, prepare: () => Promise<P>, needs: string | ((plan: P) => string), note = ""): Promise<RemovalResult<P>> {
  return withConnectionLock(connection, async () => {
    const plan = await prepare();
    await guarded(typeof needs === "string" ? needs : needs(plan), () => sendInstant(transport, plan), { note });
    return { plan, changed: true, removed: true };
  });
}

export async function runUserRemoval(transport: ProxmoxTransport, request: UserRemovalRequest): Promise<RemovalResult<UserRemovalPlan>> {
  return remove(transport, request.connection, () => planUserRemoval(transport, request), (p) => realmNeeds(p.user.realm));
}

/* ------------------------------------------------------------------ Groups */

export interface GroupRequest {
  connection: string;
  groupid: string;
  comment?: string;
}

export interface GroupCreatePlan extends InstantRequest, AccessPlan {
  groupid: string;
  comment: string | null;
}

/** What the new group would be. Never writes. */
export async function planGroupCreate(transport: ProxmoxTransport, request: GroupRequest): Promise<GroupCreatePlan> {
  const groupid = checkName(request.groupid, "group");
  const comment = checkText("comment", request.comment, false) || null;
  if ((await readGroups(transport)).some((g) => g.group.groupid === groupid)) throw exists(groupid, "group", "change it with `proxmox access group set`, or use another name.");
  return { connection: request.connection, groupid, comment, warning: null, method: "POST", path: "/access/groups", params: { groupid, ...(comment ? { comment } : {}) } };
}

export async function runGroupCreate(transport: ProxmoxTransport, request: GroupRequest): Promise<AccessResult<GroupCreatePlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planGroupCreate(transport, request);
    await guarded(NEEDS.groupWrite, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface GroupSetPlan extends InstantRequest, AccessPlan {
  groupid: string;
  changes: FieldChange[];
}

/** What would change in the group: only its comment. Its members change in each user. Never writes. */
export async function planGroupSet(transport: ProxmoxTransport, request: GroupRequest): Promise<GroupSetPlan> {
  const groupid = checkName(request.groupid, "group");
  const next = checkText("comment", request.comment, false);
  if (next === undefined) throw nothingGiven(groupid, "--comment; its members change with `proxmox access user set --groups`");
  const { group, comment } = requireGroup(await readGroups(transport), groupid);
  return { connection: request.connection, groupid, changes: next === (comment ?? "") ? [] : [{ field: "comment", current: group.comment, next: next || null }], warning: null, method: "PUT", path: `/access/groups/${groupid}`, params: { comment: next } };
}

export async function runGroupSet(transport: ProxmoxTransport, request: GroupRequest): Promise<AccessResult<GroupSetPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planGroupSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false };
    await guarded(NEEDS.groupWrite, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface GroupRemovalPlan extends InstantRequest, SelfPlan {
  groupid: string;
  /** They stay, without what the group could do. */
  members: string[];
  permissions: AclEntry[];
}

/** What the removal would take out. Never writes. */
export async function planGroupRemoval(transport: ProxmoxTransport, request: Pick<GroupRequest, "connection" | "groupid">): Promise<GroupRemovalPlan> {
  const groupid = checkName(request.groupid, "group");
  const { group: { users: members } } = requireGroup(await readGroups(transport), groupid);
  const users = await readUsers(transport);
  const { entries, complete } = await readAcl(transport, users);
  const permissions = entries.filter((a) => a.type === "group" && a.subject === groupid);
  const reach = reaches(transport, users, "group", groupid);
  return {
    connection: request.connection, groupid, members, permissions, needsAllowSelf: reach !== false,
    warning: sentences([
      members.length > 0 && `${members.join(", ")} ${members.length === 1 ? "stays, and loses" : "stay, and lose"} what the group can do.`,
      reach === true && `The user of this connection is in it: ${LOSES}`,
      reach === null && unknownGroups(groupid),
      !complete && PARTIAL_ACL,
    ]),
    method: "DELETE", path: `/access/groups/${groupid}`, params: {},
  };
}

export async function runGroupRemoval(transport: ProxmoxTransport, request: Pick<GroupRequest, "connection" | "groupid"> & AllowSelf): Promise<RemovalResult<GroupRemovalPlan>> {
  return remove(transport, request.connection, async () => {
    const plan = await planGroupRemoval(transport, request);
    requireAllowSelf(plan, request.allowSelf);
    return plan;
  }, NEEDS.groupWrite);
}

/* ------------------------------------------------------------------- Roles */

function requirePrivileges(roles: AccessRole[], names: string[], option: string): void {
  const known = privilegesOf(roles);
  const unknown = names.filter((n) => !known.includes(n));
  if (unknown.length) throw error.usage(`Proxmox has no privilege ${unknown.join(", ")}. ${option} takes: ${known.join(", ")}.`, { option });
}

const NO_PRIVILEGE = "A role needs at least one privilege. To take the access of someone on a path, give the role NoAccess there.";

export interface RoleCreateRequest {
  connection: string;
  roleid: string;
  /** Names separated by commas. */
  privs?: string;
}

export interface RoleCreatePlan extends InstantRequest, AccessPlan {
  roleid: string;
  privs: string[];
}

/** What the new role would be. Never writes. */
export async function planRoleCreate(transport: ProxmoxTransport, request: RoleCreateRequest): Promise<RoleCreatePlan> {
  const roleid = checkName(request.roleid, "role");
  if (/^pve/i.test(roleid)) throw error.usage(`Invalid name of a role "${roleid}": the names that start with PVE are reserved for the roles that come with Proxmox.`, { argument: "role" });
  const privs = split(request.privs ?? "");
  if (!privs.length) throw error.usage(`${NO_PRIVILEGE} Give them with --privs, separated by commas.`, { option: "--privs" });
  const roles = await readRoles(transport);
  if (roles.some((r) => r.roleid === roleid)) throw exists(roleid, "role", "change it with `proxmox access role set`, or use another name.");
  requirePrivileges(roles, privs, "--privs");
  return { connection: request.connection, roleid, privs, warning: null, method: "POST", path: "/access/roles", params: { roleid, privs: privs.join(",") } };
}

export async function runRoleCreate(transport: ProxmoxTransport, request: RoleCreateRequest): Promise<AccessResult<RoleCreatePlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planRoleCreate(transport, request);
    await guarded(NEEDS.roleWrite, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface RoleSetRequest extends RoleCreateRequest {
  addPrivs?: string;
  removePrivs?: string;
}

export interface RoleSetPlan extends InstantRequest, SelfPlan {
  roleid: string;
  current: string[];
  next: string[];
  added: string[];
  removed: string[];
  /** Permissions that change with it. */
  usedBy: AclEntry[];
}

const placesText = (entries: AclEntry[]) => entries.map((a) => `${a.path} (${subjectText(a)})`).join(", ");

function requireOwnRole({ roleid, builtin }: AccessRole): void {
  if (builtin) throw error.usage(`${roleid} comes with Proxmox: it is neither changed nor removed. Create another one with \`proxmox access role create\`.`, { argument: "role" });
}

/** The present and the new privileges of a role. Never writes. */
export async function planRoleSet(transport: ProxmoxTransport, request: RoleSetRequest): Promise<RoleSetPlan> {
  const roleid = checkName(request.roleid, "role");
  const { privs, addPrivs, removePrivs } = request;
  if (privs === undefined && addPrivs === undefined && removePrivs === undefined) throw nothingGiven(roleid, "--add-privs or --remove-privs");
  if (privs !== undefined && (addPrivs !== undefined || removePrivs !== undefined)) throw error.usage("--privs replaces every privilege: use it alone, or use --add-privs and --remove-privs.", { option: "--privs" });
  const [all, add, take] = [split(privs ?? ""), split(addPrivs ?? ""), split(removePrivs ?? "")];
  const both = add.filter((p) => take.includes(p));
  if (both.length) throw error.usage(`${both.join(", ")} is in both --add-privs and --remove-privs.`, { option: "--add-privs" });
  const roles = await readRoles(transport);
  const role = requireRole(roles, roleid);
  requireOwnRole(role);
  requirePrivileges(roles, all, "--privs");
  requirePrivileges(roles, add, "--add-privs");
  requirePrivileges(roles, take, "--remove-privs");
  const current = role.privs;
  const next = privs === undefined ? split([...current.filter((p) => !take.includes(p)), ...add].join(",")) : all;
  if (!next.length) throw error.usage(NO_PRIVILEGE, { option: privs === undefined ? "--remove-privs" : "--privs" });
  const [added, removed] = [next.filter((p) => !current.includes(p)), current.filter((p) => !next.includes(p))];
  const users = await readUsers(transport);
  const { entries, complete } = await readAcl(transport, users);
  const usedBy = entries.filter((a) => a.roleid === roleid);
  const reach = usedBy.map((a) => reaches(transport, users, a.type, a.subject));
  // A local connection is root on the node, and no role reaches it.
  const unknown = identity(transport).token !== null && (!complete || reach.includes(null));
  const uses = reach.includes(true);
  return {
    connection: request.connection, roleid, current, next, added, removed, usedBy, needsAllowSelf: removed.length > 0 && (uses || unknown),
    warning: sentences([
      usedBy.length > 0 && `It changes at once what it allows on ${placesText(usedBy)}.`,
      removed.length > 0 && uses && `This connection has this role: ${LOSES}`,
      removed.length > 0 && !uses && unknown && `Whether this connection has this role cannot be told: ${LOSES}`,
      !complete && PARTIAL_ACL,
    ]),
    method: "PUT", path: `/access/roles/${roleid}`, params: { privs: next.join(",") },
  };
}

export async function runRoleSet(transport: ProxmoxTransport, request: RoleSetRequest & AllowSelf): Promise<AccessResult<RoleSetPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planRoleSet(transport, request);
    if (!plan.added.length && !plan.removed.length) return { plan, changed: false };
    requireAllowSelf(plan, request.allowSelf);
    await guarded(NEEDS.roleWrite, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface RoleRemovalPlan extends InstantRequest, AccessPlan {
  roleid: string;
  privs: string[];
}

/** Refused while a permission has the role: Proxmox would drop it without a word. Never writes. */
export async function planRoleRemoval(transport: ProxmoxTransport, request: Pick<RoleCreateRequest, "connection" | "roleid">): Promise<RoleRemovalPlan> {
  const roleid = checkName(request.roleid, "role");
  const role = requireRole(await readRoles(transport), roleid);
  requireOwnRole(role);
  const { entries, complete } = await readAcl(transport, await readUsers(transport));
  const usedBy = entries.filter((a) => a.roleid === roleid);
  if (usedBy.length) throw error.usage(`${roleid} is not removed: it is in use on ${placesText(usedBy)}. Take these permissions first, with \`proxmox access acl revoke\`.`, { argument: "role", usedBy: usedBy.map((a) => ({ path: a.path, subject: subjectText(a) })) });
  if (!complete) throw error.usage(`${roleid} is not removed: this token does not see every permission, and one may have it. Give the token ${NEEDS.acl}, as the role PVEAuditor does, and try again.`, { argument: "role" });
  return { connection: request.connection, roleid, privs: role.privs, warning: null, method: "DELETE", path: `/access/roles/${roleid}`, params: {} };
}

export async function runRoleRemoval(transport: ProxmoxTransport, request: Pick<RoleCreateRequest, "connection" | "roleid">): Promise<RemovalResult<RoleRemovalPlan>> {
  return remove(transport, request.connection, () => planRoleRemoval(transport, request), NEEDS.roleWrite);
}

/* ------------------------------------------------------------------ Tokens */

/** Keeps the secret of a new token as a connection of SetupVibe. */
export interface TokenSaver {
  /** Name of the new connection. */
  name: string;
  /** Refuses, before the token exists, a connection that could not be added. */
  check(tokenid: string): void;
  save(tokenid: string, secret: string): void;
}

/** Saves the token as a connection to the same server, with the same rule for its certificate. */
export function connectionSaver(from: ProxmoxConnection, name: string, deps: ProxmoxDeps = {}): TokenSaver {
  if (from.url === null) throw error.usage(`${from.name} is a local connection, without an address to repeat in a new one. Create the token without --save-connection, and add the connection with \`proxmox connection add\`.`, { option: "--save-connection" });
  const input = (tokenId: string, secret: string) => ({ name, url: from.url!, tokenId, secret, insecure: !from.tlsVerify });
  return {
    name,
    check: (tokenid) => { planConnection(input(tokenid, "not-the-secret"), deps); },
    save: (tokenid, secret) => { addConnection(input(tokenid, secret), deps); },
  };
}

export interface TokenRequest {
  connection: string;
  userid: string;
  name: string;
  comment?: string;
  /** `YYYY-MM-DD` or `never`. */
  expire?: string;
  privsep?: boolean;
}

export interface TokenCreateRequest extends TokenRequest {
  saver?: TokenSaver;
}

export interface TokenCreatePlan extends InstantRequest, AccessPlan {
  tokenid: string;
  userid: string;
  name: string;
  comment: string | null;
  expire: string | null;
  privsep: boolean;
  /** Connection its secret would be saved as. */
  saveConnection: string | null;
}

export interface TokenCreateResult extends AccessResult<TokenCreatePlan> {
  changed: true;
  tokenid: string;
  /** Shown once, and written nowhere; null when it was saved as a connection. */
  secret: string | null;
  savedConnection: string | null;
  /** What is still missing for it to be of use. */
  hint: string | null;
}

const tokenPath = (userid: string, name: string) => `/access/users/${userid}/token/${name}`;
const tokenNeeds = (userid: string, privsep: boolean) => `${NEEDS.userWrite}${privsep ? "" : `, and Realm.AllocateUser on /access/realm/${realmOf(userid)} and Permissions.Modify on /`}`;
const inherits = (userid: string) => `The token has every privilege of ${userid}, also the ones it gets later.`;

/** What the new token would be. Never writes. */
export async function planTokenCreate(transport: ProxmoxTransport, request: TokenCreateRequest): Promise<TokenCreatePlan> {
  const { connection, privsep = true, saver } = request;
  const userid = checkUserid(request.userid, "user");
  const comment = checkText("comment", request.comment, false) || null;
  const expire = parseExpire(request.expire) ?? null;
  const { tokens } = requireUser(await readUsers(transport), userid);
  // After the user: Proxmox needs two characters, and a wrong user is the more useful thing to say.
  const name = checkTokenName(request.name);
  const tokenid = `${userid}!${name}`;
  if (tokens.some((t) => t.token.name === name)) throw exists(tokenid, "token", "its secret is not shown again. Use another name, or remove it first.");
  saver?.check(tokenid);
  return {
    connection, tokenid, userid, name, comment, expire: dateOf(expire), privsep, saveConnection: saver?.name ?? null,
    warning: sentences([!privsep && inherits(userid), passed(expire) && "The expiration already passed, so it would not work."]),
    method: "POST", path: tokenPath(userid, name), params: { ...(comment ? { comment } : {}), ...(expire === null ? {} : { expire }), privsep: privsep ? 1 : 0 },
  };
}

const createdSchema = z.object({ value: z.string().min(1) });
const removeHint = (userid: string, name: string) => `\`proxmox access token remove ${userid} ${name}\``;

/** Creates the token and returns its secret, or saves it. */
export async function runTokenCreate(transport: ProxmoxTransport, request: TokenCreateRequest): Promise<TokenCreateResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planTokenCreate(transport, request);
    const { tokenid, userid, name, privsep } = plan;
    const answer = await guarded(tokenNeeds(userid, privsep), () => transport.request("POST", plan.path, plan.params), { note: rootNote(userid) }).catch((e: unknown) => {
      if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
      throw new ProxmoxError("timeout", `${e.message} The token may have been created, and its secret is lost: look for it in the list, and remove it before trying again.`, e.details);
    });
    const created = createdSchema.safeParse(answer);
    // The answer may have the secret somewhere else: it is not quoted.
    if (!created.success) throw new ProxmoxError("unexpected-response", `Proxmox created ${tokenid} without its secret in the answer, so it cannot be used. Remove it with ${removeHint(userid, name)}.`, { path: plan.path });
    const secret = created.data.value;
    try {
      request.saver?.save(tokenid, secret);
    } catch (e) {
      const removed = await transport.request("DELETE", plan.path).then(() => true, () => false);
      const reason = clean(e instanceof Error ? e.message : String(e), secret);
      const message = `The secret of ${tokenid} could not be saved: ${reason} ${removed ? "The token was removed again." : `The token stays in Proxmox and its secret is lost: remove it with ${removeHint(userid, name)}.`}`;
      throw e instanceof AppError ? new AppError(e.code, message) : error.config(message);
    }
    const grant = `${manifest.bin} ${manifest.edition} proxmox access acl grant --path / --role PVEAuditor --token '${tokenid}'${transport.origin?.only === false ? ` --connection ${plan.connection}` : ""}`;
    return {
      plan, changed: true, tokenid, secret: request.saver ? null : secret, savedConnection: request.saver?.name ?? null,
      hint: privsep ? `Its privileges are separate and it has none, so it can do nothing yet. Give it a role on a path, such as: ${grant}${userid === "root@pam" ? "" : ` A token only gets what its user ${userid} also has there, so the user needs the role too.`}` : null,
    };
  });
}

export interface TokenSetPlan extends InstantRequest, SelfPlan {
  tokenid: string;
  changes: FieldChange[];
  privsep: boolean;
}

const separation = (privsep: boolean) => (privsep ? "separate" : "the ones of the user");

/** What would change in the token. Its secret stays. Never writes. */
export async function planTokenSet(transport: ProxmoxTransport, request: TokenRequest): Promise<TokenSetPlan> {
  const userid = checkUserid(request.userid, "user");
  const tokenid = `${userid}!${checkTokenName(request.name)}`;
  const comment = checkText("comment", request.comment, false);
  const expire = parseExpire(request.expire);
  const { privsep } = request;
  if (comment === undefined && expire === undefined && privsep === undefined) throw nothingGiven(tokenid, "--comment or --expire");
  if (tokenid === identity(transport).token && passed(expire)) throw error.usage(`${tokenid} is the token of this connection: it is not given an expiration that already passed.`, { argument: "token" });
  const { token, comment: current } = requireToken(await readUsers(transport), tokenid);
  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  if (comment !== undefined && comment !== (current ?? "")) {
    changes.push({ field: "comment", current: token.comment, next: comment || null });
    params.comment = comment;
  }
  if (expire !== undefined && dateOf(expire) !== token.expire) {
    changes.push({ field: "expire", current: token.expire, next: dateOf(expire) });
    params.expire = expire ?? 0;
  }
  const separates = privsep !== undefined && privsep !== token.privsep;
  if (separates) {
    changes.push({ field: "privsep", current: separation(token.privsep), next: separation(privsep) });
    params.privsep = privsep ? 1 : 0;
  }
  const needsAllowSelf = separates && privsep && token.self;
  return {
    connection: request.connection, tokenid, changes, privsep: privsep ?? token.privsep, needsAllowSelf,
    warning: sentences([
      separates && !privsep && inherits(userid),
      separates && privsep && "From then on it can do only what is given to the token itself.",
      needsAllowSelf && `This connection uses it: ${LOSES}`,
      passed(expire) && "The expiration already passed, so it stops working at once.",
    ]),
    method: "PUT", path: tokenPath(userid, token.name), params,
  };
}

export async function runTokenSet(transport: ProxmoxTransport, request: TokenRequest & AllowSelf): Promise<AccessResult<TokenSetPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planTokenSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false };
    requireAllowSelf(plan, request.allowSelf);
    await guarded(tokenNeeds(userOf(plan.tokenid), plan.privsep), () => sendInstant(transport, plan), { note: rootNote(userOf(plan.tokenid)) });
    return { plan, changed: true };
  });
}

export interface TokenRemovalPlan extends InstantRequest, AccessPlan {
  tokenid: string;
  token: AccessToken;
  permissions: AclEntry[];
}

/** What the removal would take out. Never writes. */
export async function planTokenRemoval(transport: ProxmoxTransport, request: Pick<TokenRequest, "connection" | "userid" | "name">): Promise<TokenRemovalPlan> {
  const userid = checkUserid(request.userid, "user");
  const tokenid = `${userid}!${checkTokenName(request.name)}`;
  if (tokenid === identity(transport).token) throw error.usage(`${tokenid} is the token of this connection: it is not removed.`, { argument: "token" });
  const users = await readUsers(transport);
  const { token } = requireToken(users, tokenid);
  const { entries, complete } = await readAcl(transport, users);
  return {
    connection: request.connection, tokenid, token, permissions: entries.filter((a) => a.type === "token" && a.subject === tokenid),
    warning: sentences(["What uses it stops working at once.", !complete && PARTIAL_ACL]), method: "DELETE", path: tokenPath(userid, token.name), params: {},
  };
}

export async function runTokenRemoval(transport: ProxmoxTransport, request: Pick<TokenRequest, "connection" | "userid" | "name">): Promise<RemovalResult<TokenRemovalPlan>> {
  return remove(transport, request.connection, () => planTokenRemoval(transport, request), NEEDS.userWrite, rootNote(request.userid.trim()));
}

/* ------------------------------------------------------------- Permissions */

/** Exactly one of `user`, `group` and `token` says who. */
export interface AclRequest {
  connection: string;
  path?: string;
  role?: string;
  user?: string;
  group?: string;
  token?: string;
}

export interface AclGrantRequest extends AclRequest {
  /** Also for what is below the path; the default. */
  propagate?: boolean;
}

export interface AclPlan extends InstantRequest, AccessPlan {
  /** Path of the permission; `path` is the one of the request. */
  target: string;
  roleid: string;
  privs: string[];
  type: AclSubjectType;
  subject: string;
  /** The one that is there now; null when there is none, or it cannot be seen. */
  current: { propagate: boolean } | null;
  /** It reaches the access of this connection. */
  self: boolean;
}

export interface AclGrantPlan extends AclPlan {
  propagate: boolean;
}

export interface AclRevokePlan extends AclPlan, SelfPlan {
  /** Nothing would be sent: the permission was not given. */
  absent: boolean;
}

/** Everything a permission can refuse without a request. */
function checkAcl(request: AclRequest): { target: string; roleid: string; who: Subject } {
  const given = (["user", "group", "token"] as const).filter((type) => request[type] !== undefined);
  if (request.path === undefined) throw error.usage("Give the path of the permission with --path, such as /vms/100.", { option: "--path" });
  if (request.role === undefined) throw error.usage("Give the role with --role, one of `proxmox access role list`.", { option: "--role" });
  if (!given.length) throw error.usage("Say who it is for with --user, --group or --token.", { option: "--user" });
  if (given.length > 1) throw error.usage(`Give only one of ${given.map((t) => `--${t}`).join(" and ")}.`, { option: `--${given[1]}` });
  const target = normalPath(request.path);
  const type = given[0]!;
  const raw = request[type]!.trim();
  if (type === "token" && !TOKENID.test(raw)) throw error.usage(`Invalid --token "${raw}". Use user@realm!token, such as ana@pve!setupvibe.`, { option: "--token" });
  return { target, roleid: checkName(request.role, "role"), who: { type, subject: type === "user" ? checkUserid(raw, "--user") : type === "group" ? checkName(raw, "group") : raw } };
}

const aclParams = (target: string, roleid: string, { type, subject }: Subject): ProxmoxParams => ({ path: target, roles: roleid, [`${type}s`]: subject });

async function readForAcl(transport: ProxmoxTransport, { target, roleid, who }: ReturnType<typeof checkAcl>) {
  const role = requireRole(await readRoles(transport), roleid);
  const users = await readUsers(transport);
  await requireSubject(transport, users, who);
  const { entries, complete } = await readAcl(transport, users);
  const found = entries.find((a) => a.path === target && a.roleid === roleid && a.type === who.type && a.subject === who.subject);
  return { role, users, complete, current: found ? { propagate: found.propagate } : null, reach: reaches(transport, users, who.type, who.subject) };
}

/** What the permission would give. Never writes. */
export async function planAclGrant(transport: ProxmoxTransport, request: AclGrantRequest): Promise<AclGrantPlan> {
  const checked = checkAcl(request);
  const { target, roleid, who } = checked;
  if (!ACL_PATH.test(target)) throw error.usage(`Proxmox has no permissions on "${target}". Use /, /vms/<vmid>, /storage/<name>, /nodes/<name>, /pool/<name>, /access, /sdn or /mapping, or what is below them.`, { option: "--path" });
  const { propagate = true } = request;
  const { role, users, current, reach } = await readForAcl(transport, checked);
  const inherited = who.type === "token" && !requireToken(users, who.subject).token.privsep;
  return {
    connection: request.connection, target, roleid, privs: role.privs, ...who, propagate, current, self: reach === true,
    warning: sentences([
      inherited && `It has no effect while ${who.subject} has the privileges of its user: separate them with \`proxmox access token set --privsep\`.`,
      reach === true && !inherited && `It reaches this connection, and on this path it replaces what comes from above: ${LOSES}`,
    ]),
    method: "PUT", path: "/access/acl", params: { ...aclParams(target, roleid, who), ...(propagate ? {} : { propagate: 0 }) },
  };
}

/** Whether the grant would change nothing. */
export const alreadyGranted = (plan: AclGrantPlan): boolean => plan.current?.propagate === plan.propagate;
const aclNeeds = (plan: AclPlan) => `Permissions.Modify on ${plan.target}`;

export async function runAclGrant(transport: ProxmoxTransport, request: AclGrantRequest): Promise<AccessResult<AclGrantPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planAclGrant(transport, request);
    if (alreadyGranted(plan)) return { plan, changed: false };
    await guarded(aclNeeds(plan), () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

/** What taking the permission would do. Never writes. */
export async function planAclRevoke(transport: ProxmoxTransport, request: AclRequest): Promise<AclRevokePlan> {
  const checked = checkAcl(request);
  const { target, roleid, who } = checked;
  const { role, complete, current, reach } = await readForAcl(transport, checked);
  const absent = current === null && complete;
  const needsAllowSelf = reach !== false && !absent;
  return {
    connection: request.connection, target, roleid, privs: role.privs, ...who, current, self: reach === true, absent, needsAllowSelf,
    warning: sentences([
      needsAllowSelf && (reach ? `It is a permission of the access of this connection: ${LOSES}` : unknownGroups(who.subject)),
      current === null && !complete && "This token does not see whether the permission exists.",
    ]),
    method: "PUT", path: "/access/acl", params: { ...aclParams(target, roleid, who), delete: 1 },
  };
}

export async function runAclRevoke(transport: ProxmoxTransport, request: AclRequest & AllowSelf): Promise<AccessResult<AclRevokePlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planAclRevoke(transport, request);
    if (plan.absent) return { plan, changed: false };
    requireAllowSelf(plan, request.allowSelf);
    await guarded(aclNeeds(plan), () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}
