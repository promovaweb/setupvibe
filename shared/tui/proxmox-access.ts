/**
 * Access of Proxmox in its screen (spec 0101, FR-008): the five lists and how
 * a row of each one reads, the detail, the command that each change runs, and
 * the words of its plan and of its result. The forms are in
 * `proxmox-access-forms.ts`.
 *
 * Two secrets go through here without staying: the password of a new user is
 * never part of a job, which only says that there is one, and the secret of a new
 * token is only in the answer of its command, which the screen forgets as soon
 * as the result closes. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { subjectText, type AccessGroup, type AccessRole, type AccessRoleDetail, type AccessToken, type AccessUser, type AccessUserDetail, type AclEntry, type EffectivePermissions } from "../proxmox/access.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import { clean, type Tone } from "./virtual-details.ts";

export const ACCESS_TABS = ["users", "groups", "roles", "tokens", "permissions"] as const;
export type AccessTab = (typeof ACCESS_TABS)[number];

/** One line of a list, with what it is. */
export type AccessItem =
  | { tab: "users"; entry: AccessUser }
  | { tab: "groups"; entry: AccessGroup }
  | { tab: "roles"; entry: AccessRole }
  | { tab: "tokens"; entry: AccessToken }
  | { tab: "permissions"; entry: AclEntry };

/** What a read of a list brings. `privileges` are the ones a role can have, and only come with the roles. */
export interface AccessRead { items: AccessItem[]; complete: boolean; privileges: string[] }
/** What the detail of an item needs to read apart. */
export type AccessMore = { tab: "users"; detail: AccessUserDetail } | { tab: "roles"; detail: AccessRoleDetail };

/** Keys of the panel. `panel` opens it from anywhere in the screen: no letter was left. The others act inside it, where ← and → change the list. */
export const ACCESS_KEYS = { panel: "-", create: "n", edit: "i", remove: "d", effective: "p", filter: "/" } as const;

const KINDS = {
  userCreate: ["user", "create"], userSet: ["user", "set"], userRemove: ["user", "remove"],
  groupCreate: ["group", "create"], groupSet: ["group", "set"], groupRemove: ["group", "remove"],
  roleCreate: ["role", "create"], roleSet: ["role", "set"], roleRemove: ["role", "remove"],
  tokenCreate: ["token", "create"], tokenSet: ["token", "set"], tokenRemove: ["token", "remove"],
  // Whether a permission goes to what is below its path changes by giving it again.
  aclGrant: ["acl", "grant"], aclSet: ["acl", "grant"], aclRevoke: ["acl", "revoke"],
} as const;
export type AccessJobKind = keyof typeof KINDS;

/** A change of the access. `name` is what the titles show, and `password` only says that one goes along. */
export interface AccessJob { kind: AccessJobKind; connection: string; name: string; args: string[]; options: Options; password?: boolean }

export const isAccessJob = (job: { kind: string }): job is AccessJob => job.kind in KINDS;
const removes = ({ kind }: AccessJob) => kind.endsWith("Remove") || kind === "aclRevoke";
const creates = ({ kind }: AccessJob) => kind.endsWith("Create") || kind === "aclGrant";
export const accessKeyOf = (job: AccessJob): string => (creates(job) ? ACCESS_KEYS.create : removes(job) ? ACCESS_KEYS.remove : ACCESS_KEYS.edit);
export const accessTitle = (job: AccessJob): string => tr(`px.ac.a.${job.kind}`);

/** What the screen reads of the plan of any of the changes. */
export interface AccessPlanData {
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  needsAllowSelf?: boolean;
  warning?: string | null;
  note?: string | null;
  realm?: string;
  userid?: string;
  email?: string | null;
  firstname?: string | null;
  lastname?: string | null;
  comment?: string | null;
  groups?: string[];
  enabled?: boolean;
  expire?: string | null;
  password?: "set" | null;
  tokens?: string[];
  members?: string[];
  permissions?: AclEntry[];
  usedBy?: AclEntry[];
  privs?: string[];
  added?: string[];
  removed?: string[];
  privsep?: boolean;
  saveConnection?: string | null;
  target?: string;
  roleid?: string;
  type?: AclEntry["type"];
  subject?: string;
  propagate?: boolean;
  current?: { propagate: boolean } | string[] | null;
  absent?: boolean;
}

/** Whether Proxmox already has what was asked; the changes with a list of fields say it with an empty one. */
export function accessNoop(job: { kind: string }, data: unknown): boolean {
  if (!isAccessJob(job)) return false;
  const plan = data as AccessPlanData;
  if (plan.added && plan.removed) return !plan.added.length && !plan.removed.length;
  if (job.kind === "aclRevoke") return plan.absent === true;
  return (job.kind === "aclGrant" || job.kind === "aclSet") && !Array.isArray(plan.current) && plan.current?.propagate === plan.propagate;
}

/** The name of the connection, typed before a change that may take its own access away. */
export const accessTyped = (job: AccessJob, plan: unknown): string | undefined => ((plan as AccessPlanData | undefined)?.needsAllowSelf ? job.connection : undefined);

/** The command of the change; with the plan on the screen, also the permission that the typed name gives. */
export function accessRequest(job: AccessJob, plan?: unknown): CommandRequest {
  return {
    path: ["access", ...KINDS[job.kind]], args: job.args,
    options: { connection: job.connection, ...job.options, ...(job.password ? { "password-stdin": true } : {}), ...(accessTyped(job, plan) === undefined ? {} : { "allow-self": true }), yes: true },
  };
}

/** The removal of an item, or the taking of a permission. */
export function accessRemoval(connection: string, item: AccessItem): AccessJob {
  const name = accessName(item);
  switch (item.tab) {
    case "users": return { kind: "userRemove", connection, name, args: [item.entry.userid], options: {} };
    case "groups": return { kind: "groupRemove", connection, name, args: [item.entry.groupid], options: {} };
    case "roles": return { kind: "roleRemove", connection, name, args: [item.entry.roleid], options: {} };
    case "tokens": return { kind: "tokenRemove", connection, name, args: [item.entry.userid, item.entry.name], options: {} };
    case "permissions": return { kind: "aclRevoke", connection, name, args: [], options: aclOptions(item.entry) };
  }
}
export const aclOptions = ({ path, roleid, type, subject }: Pick<AclEntry, "path" | "roleid" | "type" | "subject">): Options => ({ path, role: roleid, [type]: subject });

/* ----------------------------------------------------------------- Lists */

/** What tells a line from the others of its list: of a permission, the path, who and the role together. */
export function accessId({ tab, entry }: AccessItem): string {
  switch (tab) {
    case "users": return entry.userid;
    case "groups": return entry.groupid;
    case "roles": return entry.roleid;
    case "tokens": return entry.tokenid;
    case "permissions": return `${entry.path} ${entry.type} ${entry.subject} ${entry.roleid}`;
  }
}
/** What the row and the titles call it. */
export const accessName = (item: AccessItem): string => (item.tab === "permissions" ? item.entry.path : accessId(item));

/** The list where the new item of a change is, and its line there. */
export function accessMade({ kind, name, options }: AccessJob): { tab: AccessTab; id: string } | undefined {
  if (kind === "userCreate") return { tab: "users", id: name };
  if (kind === "groupCreate") return { tab: "groups", id: name };
  if (kind === "roleCreate") return { tab: "roles", id: name };
  if (kind === "tokenCreate") return { tab: "tokens", id: name };
  if (kind !== "aclGrant") return undefined;
  const type = (["user", "group", "token"] as const).find((t) => options[t] !== undefined)!;
  return { tab: "permissions", id: `${options.path} ${type} ${options[type]} ${options.role}` };
}

const isPast = (day: string | null) => day !== null && Date.parse(`${day}T00:00:00Z`) <= Date.now();
const dayText = (day: string | null) => day ?? tr("px.ac.never");
const separation = (privsep: boolean) => tr(privsep ? "px.ac.separate" : "px.ac.inherited");
const fullName = ({ firstname, lastname }: { firstname?: string | null; lastname?: string | null }) => clean([firstname, lastname].filter(Boolean).join(" "));
const oneLine = (text: string) => clean(text).replace(/\s+/g, " ").trim();
const joined = (names: readonly string[]) => names.map(clean).join(", ");
const subjectWord = ({ type, subject }: Pick<AclEntry, "type" | "subject">) => `${tr(`px.ac.type.${type}`)} ${clean(subject)}`;
const areaOf = (privilege: string) => privilege.split(".")[0]!;

export function accessState({ tab, entry }: AccessItem): StateLook {
  const on = (key: TextKey, values = {}): StateLook => ({ symbol: "●", word: tr(key, values), tone: "ok" });
  const off = (key: TextKey, symbol = "○"): StateLook => ({ symbol, word: tr(key), tone: "dim" });
  const expired: StateLook = { symbol: "!", word: tr("px.ac.expired"), tone: "warn" };
  switch (tab) {
    case "users": return !entry.enabled ? off("px.jb.off") : isPast(entry.expire) ? expired : on("px.jb.on");
    case "groups": return entry.users.length ? on("px.ac.nMembers", { n: entry.users.length }) : off("px.ac.noMembers");
    case "roles": return entry.builtin ? off("px.ac.builtin", "◇") : on("px.ac.own");
    case "tokens": return isPast(entry.expire) ? expired : on("px.ac.valid");
    case "permissions": return entry.propagate ? on("px.ac.goesDown") : off("px.ac.onlyPath");
  }
}

/** The second line of a row. */
export function accessParts({ tab, entry }: AccessItem): string[] {
  switch (tab) {
    case "users": return [fullName(entry), entry.groups.length ? `${tr("px.ac.groups")}: ${joined(entry.groups)}` : tr("px.ac.noGroup"), ...(entry.tokens ? [`${tr("px.ac.tab.tokens")}: ${entry.tokens}`] : [])].filter(Boolean);
    case "groups": return [entry.comment ? oneLine(entry.comment) : "", joined(entry.users)].filter(Boolean);
    case "roles": return entry.privs.length ? [tr("px.ac.nPrivileges", { n: entry.privs.length }), [...new Set(entry.privs.map(areaOf))].map(clean).join(", ")] : [tr("px.ac.noPrivileges")];
    case "tokens": return [`${tr("px.ac.privileges")}: ${separation(entry.privsep)}`, ...(entry.expire ? [`${tr("px.ac.expire")}: ${entry.expire}`] : []), ...(entry.comment ? [oneLine(entry.comment)] : [])];
    case "permissions": return [clean(entry.roleid), subjectWord(entry)];
  }
}

const belongs = ({ tab, entry }: AccessItem) => (tab === "users" || tab === "tokens" || tab === "permissions") && entry.self;
/** Marks of a row, each one with a symbol and a word. */
export const accessMarks = (item: AccessItem): Array<{ text: string; tone: Tone }> => (belongs(item) ? [{ text: tr("px.ac.this"), tone: undefined }] : []);

/** Whether the typed text is in what the row and its detail show. */
export function accessMatches(item: AccessItem, text: string): boolean {
  const { entry } = item;
  const all = [accessId(item), ...accessParts(item), accessState(item).word, ...Object.values(entry).flatMap((value) => (typeof value === "string" ? [value] : Array.isArray(value) ? value.map(String) : []))];
  return all.join("\n").toLowerCase().includes(text.trim().toLowerCase());
}

/* ---------------------------------------------------------------- Detail */

/** A label once and its values under each other. */
const listed = (label: TextKey, values: string[], none: TextKey): Line[] => (values.length ? values.map((value, i) => ({ label: i ? " " as TextKey : label, value })) : [{ label, value: tr(none), tone: "dim" }]);
/** Privileges by area, which is what comes before the first dot. */
function areaLines(privileges: readonly string[]): Line[] {
  const areas = [...new Set(privileges.map(areaOf))].sort();
  return areas.map((area) => ({ label: clean(area) as TextKey, value: joined(privileges.filter((p) => areaOf(p) === area).sort()) }));
}
const optional = (label: TextKey, value: string | null | undefined): Line[] => (value ? [{ label, value: oneLine(value) }] : []);

/** `/vms  Operador · by the group ops · only on this path`. */
const givenText = (entry: AclEntry, by = false) => [`${clean(entry.path)}  ${clean(entry.roleid)}`, ...(by && entry.type === "group" ? [tr("px.ac.byGroup", { name: clean(entry.subject) })] : []), ...(entry.propagate ? [] : [tr("px.ac.onlyPath")])].join(" · ");
const placeText = (entry: AclEntry) => [`${clean(entry.path)}  ${clean(subjectText(entry))}`, ...(entry.propagate ? [] : [tr("px.ac.onlyPath")])].join(" · ");

/** What the list already brought of an item. */
export function accessLines({ tab, entry }: AccessItem): Line[] {
  switch (tab) {
    case "users": return [
      ...optional("px.ac.name", fullName(entry)), ...optional("px.ac.email", entry.email), { label: "px.ac.realm", value: clean(entry.realm) },
      { label: "px.ac.groups", value: joined(entry.groups) || tr("px.ac.noGroup"), ...(entry.groups.length ? {} : { tone: "dim" as const }) },
      { label: "px.ac.expire", value: dayText(entry.expire), ...(isPast(entry.expire) ? { tone: "warn" as const } : {}) }, ...optional("px.ac.comment", entry.comment),
    ];
    case "groups": return [...optional("px.ac.comment", entry.comment), ...listed("px.ac.members", entry.users.map(clean), "px.ac.noMembers")];
    case "roles": return entry.privs.length ? areaLines(entry.privs) : [{ label: "px.ac.privileges", value: tr("px.ac.noPrivileges"), tone: "dim" }];
    case "tokens": return [
      { label: "px.ac.userid", value: clean(entry.userid) }, { label: "px.ac.privileges", value: separation(entry.privsep) },
      { label: "px.ac.expire", value: dayText(entry.expire), ...(isPast(entry.expire) ? { tone: "warn" as const } : {}) }, ...optional("px.ac.comment", entry.comment),
    ];
    case "permissions": return [
      { label: "px.ac.path", value: clean(entry.path) }, { label: "px.ac.role", value: clean(entry.roleid) }, { label: "px.ac.who", value: subjectWord(entry) },
      { label: "px.ac.propagates", value: tr(entry.propagate ? "px.ac.goesDownLong" : "px.ac.onlyPath") },
    ];
  }
}

/** What is read apart: the tokens and the permissions of a user, and where a role is used. */
export function accessMoreLines({ tab, detail }: AccessMore): Line[] {
  const partial: Line[] = detail.complete ? [] : [{ label: " " as TextKey, value: tr("px.ac.detailPartial"), tone: "warn" }];
  if (tab === "roles") return [...listed("px.ac.usedIn", detail.usedBy.map(placeText), "px.ac.unused"), ...partial];
  const tokens = detail.tokens.map((token) => [clean(token.tokenid), separation(token.privsep), ...(token.expire ? [token.expire] : [])].join(" · "));
  return [...listed("px.ac.tab.tokens", tokens, "px.ac.noTokens"), ...listed("px.ac.tab.permissions", detail.permissions.map((entry) => givenText(entry, true)), "px.ac.noPermissions"), ...partial];
}
export const accessHasMore = (item: AccessItem): boolean => item.tab === "users" || item.tab === "roles";

/** Whether Proxmox tells what is in effect of an item: it does not work it out for a group. */
export const accessHasEffective = (item: AccessItem | undefined): boolean => item?.tab === "users" || item?.tab === "tokens";
/** What is allowed on each path, by area; under them, what does not go to what is below the path. */
export const effectiveLines = ({ paths }: EffectivePermissions): Array<{ path: string; lines: Line[] }> => paths.map(({ path, privs, notPropagated }) => ({
  path: clean(path),
  lines: [...areaLines(privs), ...(notPropagated.length ? [{ label: "px.ac.goesDownNot" as const, value: notPropagated.length === privs.length ? tr("px.ac.onlyPath") : `${tr("px.ac.onlyPath")}: ${joined(notPropagated)}`, tone: "warn" as const }] : [])],
}));

/** Why an item is not removed from here; undefined when it is. */
export function accessRemovalRefusal({ tab, entry }: AccessItem): string | undefined {
  if (tab === "users") return entry.self ? tr("px.ac.why.selfUser") : entry.protected ? tr("px.ac.why.root") : undefined;
  if (tab === "tokens") return entry.self ? tr("px.ac.why.selfToken") : undefined;
  return tab === "roles" && entry.builtin ? tr("px.ac.why.builtin") : undefined;
}
/** Why an item is not changed from here. */
export const accessChangeRefusal = ({ tab, entry }: AccessItem): string | undefined => (tab === "roles" && entry.builtin ? tr("px.ac.why.builtin") : undefined);

/* ----------------------------------------------------------------- Plans */

/** The sentences the command writes, in the order they are looked for; what is none of them is shown as it came. */
const SENTENCES: ReadonlyArray<[RegExp, TextKey, ...string[]]> = [
  [/This connection uses (\S+), which would leave (.+?)(?: and what is given there|, and this token does not see every permission of it): (?=SetupVibe)/, "px.ac.w.leaves", "name", "groups"],
  [/Its API tokens stop working too\./, "px.ac.w.tokensOff"],
  [/What uses its API tokens stops working: (.+?)\.(?= |$)/, "px.ac.w.tokensStop", "names"],
  [/The expiration already passed, so it [^.]+\./, "px.ac.w.passed"],
  [/This token does not see every permission \(.+?\), so there may be others\./, "px.ac.w.partial"],
  [/(\S+(?:, \S+)*) stay, and lose what the group can do\./, "px.ac.w.members", "names"],
  [/(\S+) stays, and loses what the group can do\./, "px.ac.w.member", "names"],
  [/The user of this connection is in it: (?=SetupVibe)/, "px.ac.w.inGroup"],
  [/The groups of the user of this connection cannot be told, and it may be in (\S+): (?=SetupVibe)/, "px.ac.w.unknownGroup", "name"],
  [/It changes at once what it allows on (.+?\))\./, "px.ac.w.atOnce", "places"],
  [/This connection has this role: (?=SetupVibe)/, "px.ac.w.hasRole"],
  [/Whether this connection has this role cannot be told: (?=SetupVibe)/, "px.ac.w.unknownRole"],
  [/The token has every privilege of (\S+), also the ones it gets later\./, "px.ac.w.inherits", "name"],
  [/From then on it can do only what is given to the token itself\./, "px.ac.w.onlyOwn"],
  [/This connection uses it: (?=SetupVibe)/, "px.ac.w.uses"],
  [/What uses it stops working at once\./, "px.ac.w.stops"],
  [/It has no effect while (\S+) has the privileges of its user: separate them with `.+?`\./, "px.ac.w.noEffect", "name"],
  [/It reaches this connection, and on this path it replaces what comes from above: (?=SetupVibe)/, "px.ac.w.replaces"],
  [/It is a permission of the access of this connection: (?=SetupVibe)/, "px.ac.w.own"],
  [/This token does not see whether the permission exists\./, "px.ac.w.unseen"],
  [/It only enters with a user of the same name in the system of each node, which is not created here\./, "px.ac.w.pam"],
  [/Without a password it does not enter the web interface; its API tokens work\./, "px.ac.w.noPassword"],
  [/SetupVibe may lose its access to this server\./, "px.ac.w.loses"],
];

function translated(warning: string | null | undefined): string[] {
  const found: string[] = [];
  let rest = clean(warning ?? "");
  for (const [pattern, key, ...names] of SENTENCES) {
    const match = pattern.exec(rest);
    if (!match) continue;
    found.push(tr(key, Object.fromEntries(names.map((name, i) => [name, match[i + 1]!]))));
    rest = rest.replace(pattern, "");
  }
  rest = rest.replace(/\s+/g, " ").trim();
  return rest ? [...found, rest] : found;
}

/** What the change does or, after `!`, what it may cost. */
export function accessAbout(job: AccessJob, data: unknown): string {
  const plan = (data ?? {}) as AccessPlanData;
  const warnings = translated(plan.warning);
  if (plan.needsAllowSelf) return `! ${[tr("px.ac.allowWhy"), ...warnings].join(" ")}`;
  if (warnings.length) return `! ${warnings.join(" ")}`;
  const notes = translated(plan.note);
  if (notes.length) return notes.join(" ");
  return job.kind === "aclRevoke" ? tr("px.ac.about.revoke") : removes(job) ? `! ${tr("px.ac.about.remove")}` : job.kind === "aclGrant" || job.kind === "aclSet" ? tr("px.ac.about.grant") : tr(creates(job) ? "px.ac.about.create" : "px.ac.about.set");
}

const FIELD_LABELS: Record<string, TextKey> = { enabled: "px.d.state", privsep: "px.ac.privileges" };
function changeText(field: string, value: string | null): string {
  if (field === "expire") return dayText(value === "never" ? null : value);
  if (field === "enabled") return tr(value === "yes" ? "px.jb.on" : "px.jb.off");
  if (field === "privsep") return separation(value === "separate");
  if (!value) return tr("px.jb.unset");
  return field === "groups" ? joined(value.split(/,\s*/)) : oneLine(value);
}
const given = (label: TextKey, entries: AclEntry[] | undefined): Line[] => (entries?.length ? listed(label, entries.map((entry) => givenText(entry)), "px.ac.noPermissions") : []);

/** What the plan sets, changes or takes out. */
export function accessPlanLines(job: AccessJob, data: unknown): Line[] {
  const plan = data as AccessPlanData;
  if (plan.changes) return plan.changes.map(({ field, current, next }) => ({ label: FIELD_LABELS[field] ?? (`px.ac.${field}` as TextKey), value: changeText(field, next), from: changeText(field, current) }));
  switch (job.kind) {
    case "userCreate": return [
      { label: "px.ac.realm", value: clean(plan.realm ?? "") }, ...optional("px.ac.name", fullName(plan)), ...optional("px.ac.email", plan.email),
      { label: "px.ac.password", value: tr(plan.password ? "px.ac.passwordSet" : "px.ac.passwordNone") }, { label: "px.ac.groups", value: joined(plan.groups ?? []) || tr("px.ac.noGroup") },
      { label: "px.ac.expire", value: dayText(plan.expire ?? null) }, { label: "px.d.state", value: tr(plan.enabled === false ? "px.jb.off" : "px.jb.on") }, ...optional("px.ac.comment", plan.comment),
    ];
    case "userRemove": return [...(plan.tokens?.length ? [{ label: "px.ac.tab.tokens" as const, value: joined(plan.tokens) }] : []), ...given("px.ac.tab.permissions", plan.permissions)];
    case "groupCreate": return optional("px.ac.comment", plan.comment);
    case "groupRemove": return [{ label: "px.ac.members", value: joined(plan.members ?? []) || tr("px.ac.noMembers") }, ...given("px.ac.tab.permissions", plan.permissions)];
    case "roleSet": return [
      ...(plan.added?.length ? [{ label: "px.ac.added" as const, value: joined(plan.added), tone: "ok" as const }] : []), ...(plan.removed?.length ? [{ label: "px.ac.removed" as const, value: joined(plan.removed), tone: "warn" as const }] : []),
      { label: "px.ac.total", value: String((plan as { next?: string[] }).next?.length ?? 0), from: String(Array.isArray(plan.current) ? plan.current.length : 0) },
      ...listed("px.ac.usedIn", (plan.usedBy ?? []).map(placeText), "px.ac.unused"),
    ];
    case "roleCreate": case "roleRemove": return areaLines(plan.privs ?? []);
    case "tokenCreate": return [
      { label: "px.ac.userid", value: clean(plan.userid ?? "") }, { label: "px.ac.privileges", value: separation(plan.privsep !== false) }, { label: "px.ac.expire", value: dayText(plan.expire ?? null) },
      ...optional("px.ac.comment", plan.comment), ...(plan.saveConnection ? [{ label: "px.ac.savesAs" as const, value: clean(plan.saveConnection) }] : []),
    ];
    case "tokenRemove": return given("px.ac.tab.permissions", plan.permissions);
    default: return [
      { label: "px.ac.path", value: clean(plan.target ?? "") }, { label: "px.ac.role", value: clean(plan.roleid ?? "") }, { label: "px.ac.who", value: plan.type ? subjectWord({ type: plan.type, subject: plan.subject ?? "" }) : "-" },
      ...(plan.propagate === undefined ? [] : [{ label: "px.ac.propagates" as const, value: tr(plan.propagate ? "px.ac.yes" : "px.ac.no"), ...(plan.current && !Array.isArray(plan.current) ? { from: tr(plan.current.propagate ? "px.ac.yes" : "px.ac.no") } : {}) }]),
      { label: "px.ac.privileges", value: joined(plan.privs ?? []) || tr("px.ac.noPrivileges") },
    ];
  }
}

export const accessSteps = (job: AccessJob): TextKey[] => ["px.step.request", removes(job) ? "px.ac.step.gone" : "px.ac.step.saved"];

/** Answer of the command. `secret` only comes with a new token that was not saved as a connection. */
export interface AccessOutcome { changed: boolean; secret?: string | null; savedConnection?: string | null; hint?: string | null; log?: string }

/** Whether the result on the screen has the secret of a token, which goes when it closes. */
export const carriesSecret = (job: { kind: string } | undefined): boolean => job?.kind === "tokenCreate";

/** The sentences of the result, without the secret of a token. */
export function accessResult(job: AccessJob, { changed, savedConnection, hint }: AccessOutcome): string[] {
  if (!changed) return [tr("px.planNoop")];
  const { role, user, group, token } = job.options as Record<string, string | undefined>;
  const who = user ?? token ?? (group === undefined ? job.name : `@${group}`);
  return [
    tr(`px.ac.done.${job.kind}`, { name: clean(who), role: clean(role ?? ""), path: clean(job.name) }),
    ...(job.kind === "userCreate" && !job.options.groups ? [tr("px.ac.moreUser")] : []),
    ...(savedConnection ? [tr("px.ac.savedAs", { name: clean(savedConnection) })] : []), ...(hint ? [tr("px.ac.noPower")] : []),
  ];
}

/* -------------------------------------------------------------- Failures */

/** `Sys.Audit on /access`, or two of them, in the language of the screen. */
export const needText = (needs: string) => needs.replaceAll(" on ", ` ${tr("px.ac.on")} `).replaceAll(", and ", ` ${tr("px.ac.and")} `);

/** The command says these in English. What Proxmox answered stays, under the cause. */
export function accessFailure(failure: Failure, name = ""): Failure {
  const refused = (key: TextKey, values: Record<string, string> = {}): Failure => ({ kind: "access-refused", message: tr(key, { name: clean(name), ...values }) });
  const { kind, message } = failure;
  if (kind === "forbidden") {
    const needs = message.match(/This needs the privilege (.+?)\.(?= |$)/)?.[1];
    return { ...failure, kind: "forbidden-access", ...(needs ? { fix: tr(/may let only root@pam/.test(message) ? "px.ac.needsRoot" : "px.ac.needs", { needs: needText(needs) }) } : {}) };
  }
  if (kind === "exists") return refused("px.e.sgExists", { name: message.match(/"?([^\s"]+)"? already exists/)?.[1] ?? clean(name) });
  const places = message.match(/it is in use on (.+\))\. Take these permissions first/)?.[1];
  if (places) return refused("px.ac.inUse", { places });
  if (/is not removed: this token does not see every permission/.test(message)) return refused("px.ac.inUseUnread");
  return /nor given an expiration that already passed|is not given an expiration that already passed/.test(message) ? refused("px.ac.e.selfPast") : failure;
}
