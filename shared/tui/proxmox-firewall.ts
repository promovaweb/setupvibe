/**
 * Firewall of Proxmox in its screen (spec 0102, FR-007): the level on the
 * screen, its lists and how a row of each one reads, the detail, the command
 * that each change runs, and the words of its plan and of its result. The forms
 * are in `proxmox-firewall-forms.ts`.
 *
 * Two protections go through here. A rule is only a position, so every change of
 * one carries the digest of the list it was chosen from, and a plan made over
 * another list is refused. And a change that may close port 8006 only runs with
 * the name of the connection, which the person types. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { GUEST_FILTERS, type FirewallAlias, type FirewallIpset, type FirewallRule, type FirewallScope, type FirewallSummary, type FirewallUse, type GuestFilterName, type IpsetEntry, type PlannedRule, type PortExposure, type RuleScope, type SecurityGroup } from "../proxmox/firewall.ts";
import { tr, type TextKey } from "./i18n.ts";
import { needText } from "./proxmox-access.ts";
import type { Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import { clean, type Tone } from "./virtual-details.ts";

/* ---------------------------------------------------------------- Levels */

export type WallTab = "rules" | "groups" | "aliases" | "ipsets" | "options";
export const CLUSTER: FirewallScope = { kind: "cluster" };
/** The lists a level has: only the datacenter keeps groups, and a node keeps no names. */
export const wallTabs = ({ kind }: FirewallScope): readonly WallTab[] => (kind === "cluster" ? ["rules", "groups", "aliases", "ipsets", "options"] : kind === "node" ? ["rules", "options"] : ["rules", "aliases", "ipsets", "options"]);
export const scopeId = (scope: RuleScope): string => (scope.kind === "node" ? `node/${scope.node}` : scope.kind === "guest" ? `guest/${scope.vmid}` : scope.kind === "group" ? `group/${scope.group}` : scope.kind);
/** `guest` is the name of the machine, which its scope does not have. */
export const scopeName = (scope: RuleScope, guest = ""): string => (scope.kind === "cluster" ? tr("px.fw.level.cluster") : scope.kind === "node" ? tr("px.fw.level.node", { name: clean(scope.node) }) : scope.kind === "group" ? tr("px.fw.level.group", { name: clean(scope.group) }) : guest ? `${clean(guest)} (${scope.vmid})` : tr("px.fw.level.guest", { name: scope.vmid }));

/** Keys of the panel. `panel` opens it from anywhere in the screen; the others act inside it, where ← and → change the list. */
export const WALL_KEYS = { panel: "v", create: "n", edit: "i", remove: "d", up: "<", down: ">", toggle: "w", level: "l", node: "o", log: "r", entryAdd: "e", entryRemove: "x", filter: "/" } as const;

/** An option of a level, as a line of its list. */
export interface WallOption { field: "enabled" | "policyIn" | "policyOut" | GuestFilterName | "builtin"; value: string; entries?: IpsetEntry[] }
/** One line of a list, with what it is. */
export type WallItem = { tab: "rules"; entry: FirewallRule } | { tab: "groups"; entry: SecurityGroup } | { tab: "aliases"; entry: FirewallAlias } | { tab: "ipsets"; entry: FirewallIpset } | { tab: "options"; entry: WallOption };
/** What a read of a list brings: the digest is the one of the rules, and `notRead` the places that may also use a group. */
export interface WallRead { items: WallItem[]; digest: string | null; notRead: string[] }
/** What the detail of an item needs to read apart. */
export type WallMore = { tab: "groups"; rules: FirewallRule[] } | { tab: "ipsets"; entries: IpsetEntry[] };
/** The state of a level, and whether the firewall of the datacenter is on; null when that is not known. */
export interface WallState { summary: FirewallSummary; cluster: boolean | null }

export function wallOptions({ enabled, policyIn, policyOut, filters, builtin, level }: FirewallSummary): WallItem[] {
  const onOff = (on: boolean) => (on ? "on" : "off");
  const rows: WallOption[] = [
    { field: "enabled", value: onOff(enabled) }, ...(policyIn === null ? [] : [{ field: "policyIn" as const, value: policyIn }]), ...(policyOut === null ? [] : [{ field: "policyOut" as const, value: policyOut }]),
    ...(filters ? GUEST_FILTERS.map((field) => ({ field, value: onOff(filters[field]) })) : []),
    // The set that Proxmox accepts by itself has no part in a machine.
    ...(level.kind === "guest" ? [] : [{ field: "builtin" as const, value: builtin === null ? "unread" : builtin.exists ? "exists" : "none", entries: builtin?.entries ?? [] }]),
  ];
  return rows.map((entry) => ({ tab: "options", entry }));
}

/* ------------------------------------------------------------------ Jobs */

const KINDS = {
  fwRuleAdd: ["rule", "add"], fwRuleSet: ["rule", "set"], fwRuleOn: ["rule", "set"], fwRuleOff: ["rule", "set"], fwRuleUp: ["rule", "move"], fwRuleDown: ["rule", "move"], fwRuleRemove: ["rule", "remove"],
  fwGroupCreate: ["group", "create"], fwGroupSet: ["group", "set"], fwGroupRemove: ["group", "remove"],
  fwAliasCreate: ["alias", "create"], fwAliasSet: ["alias", "set"], fwAliasRemove: ["alias", "remove"],
  fwIpsetCreate: ["ipset", "create"], fwIpsetRemove: ["ipset", "remove"], fwEntryAdd: ["ipset", "add"], fwEntryRemove: ["ipset", "delete"],
  fwOptionsSet: ["options", "set"], fwSwitch: ["options", "set"],
} as const;
export type WallJobKind = keyof typeof KINDS;
/** A change of the firewall. `name` is what the titles show. */
export interface WallJob { kind: WallJobKind; connection: string; scope: RuleScope; name: string; args: string[]; options: Options }

export const isWallJob = (job: { kind: string }): job is WallJob => job.kind in KINDS;
const removes = ({ kind }: WallJob) => kind.endsWith("Remove");
const creates = ({ kind }: WallJob) => kind.endsWith("Create") || kind === "fwRuleAdd" || kind === "fwEntryAdd";
export function wallKeyOf(job: WallJob): string {
  switch (job.kind) {
    case "fwEntryAdd": return WALL_KEYS.entryAdd;
    case "fwEntryRemove": return WALL_KEYS.entryRemove;
    case "fwRuleUp": return WALL_KEYS.up;
    case "fwRuleDown": return WALL_KEYS.down;
    case "fwRuleOn": case "fwRuleOff": case "fwSwitch": return WALL_KEYS.toggle;
    default: return creates(job) ? WALL_KEYS.create : removes(job) ? WALL_KEYS.remove : WALL_KEYS.edit;
  }
}
export const wallTitle = (job: WallJob): string => tr(`px.fw.a.${job.kind}`);

/** What the screen reads of the plan of any of the changes. */
export interface WallPlanData {
  digest?: string | null;
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  management?: PortExposure | null;
  needsAllowLockout?: boolean;
  managementCommand?: string | null;
  warning?: string | null;
  pos?: number;
  to?: number;
  rule?: PlannedRule;
  /** Every rule of the list on a move, and the ones that go on the removal of a group. */
  rules?: PlannedRule[];
  order?: { current: number[]; next: number[] };
  name?: string;
  cidr?: string;
  comment?: string | null;
  entry?: IpsetEntry;
  entries?: IpsetEntry[];
  needsForce?: boolean;
  usedBy?: FirewallUse[];
  notRead?: string[];
  method?: string;
  path?: string;
  /** The removal of a group takes each rule out first. */
  runs?: Array<{ method: string; path: string }>;
}
const planOf = (data: unknown) => (data ?? {}) as WallPlanData;

/** What is typed before a change that may close port 8006, or that takes the entries of a set along. */
export function wallTyped(job: WallJob, data: unknown): string | undefined {
  const plan = planOf(data);
  return plan.needsAllowLockout ? job.connection : plan.needsForce ? job.name : undefined;
}
/** Which of the two names is asked for. */
export const wallTypedText = (data: unknown): TextKey => (planOf(data).needsAllowLockout ? "px.ac.typeConnection" : "px.typeName");

const levelOptions = (scope: RuleScope): Options => (scope.kind === "node" ? { node: scope.node } : scope.kind === "guest" ? { guest: String(scope.vmid) } : scope.kind === "group" ? { group: scope.group } : {});
/** The command of the change; with the plan on the screen, also what the typed name allows. */
export function wallRequest(job: WallJob, data?: unknown): CommandRequest {
  const plan = planOf(data);
  // A group belongs to the datacenter, and its commands take no level.
  const level = job.kind.startsWith("fwGroup") ? {} : levelOptions(job.scope);
  return { path: ["firewall", ...KINDS[job.kind]], args: job.args, options: { connection: job.connection, ...level, ...job.options, ...(plan.needsAllowLockout ? { "allow-lockout": true } : {}), ...(plan.needsForce ? { force: true } : {}), yes: true } };
}

/** Requests of the plan, one to a line. */
export const wallRequests = (data: unknown): string => { const { method, path, runs } = planOf(data); return runs ? runs.map((run) => `${run.method} ${run.path}`).join("\n") : `${method} ${path}`; };

/** `rule 3 of the datacenter`, in the language of the screen. */
export const ruleName = (scope: RuleScope, pos: number): string => tr(`px.fw.p.rule.${scope.kind}`, { pos, name: scope.kind === "node" ? clean(scope.node) : scope.kind === "guest" ? scope.vmid : scope.kind === "group" ? clean(scope.group) : "" });
const ruleJob = (kind: WallJobKind, connection: string, scope: RuleScope, pos: number, options: Options, digest: string | null): WallJob => ({ kind, connection, scope, name: ruleName(scope, pos), args: [String(pos)], options: { ...options, ...(digest ? { expect: digest } : {}) } });
export const ruleSetJob = (connection: string, scope: RuleScope, pos: number, options: Options, digest: string | null): WallJob => ruleJob("fwRuleSet", connection, scope, pos, options, digest);
export const ruleSwitch = (connection: string, scope: RuleScope, rule: FirewallRule, digest: string | null): WallJob => ruleJob(rule.enabled ? "fwRuleOff" : "fwRuleOn", connection, scope, rule.pos, rule.enabled ? { disable: true } : { enable: true }, digest);
export const ruleMove = (connection: string, scope: RuleScope, pos: number, step: 1 | -1, digest: string | null): WallJob => ruleJob(step < 0 ? "fwRuleUp" : "fwRuleDown", connection, scope, pos, { to: String(pos + step) }, digest);
export const wallSwitch = (connection: string, scope: FirewallScope, name: string, on: boolean): WallJob => ({ kind: "fwSwitch", connection, scope, name, args: [], options: on ? { enable: true } : { disable: true } });
export function wallRemoval(connection: string, scope: RuleScope, item: Exclude<WallItem, { tab: "options" }>, digest: string | null): WallJob {
  if (item.tab === "rules") return ruleJob("fwRuleRemove", connection, scope, item.entry.pos, {}, digest);
  const name = wallId(item);
  return { kind: item.tab === "groups" ? "fwGroupRemove" : item.tab === "aliases" ? "fwAliasRemove" : "fwIpsetRemove", connection, scope, name, args: [name], options: {} };
}

/** The list where the item of a change is once it ran, and its line there. */
export function wallMade({ kind, name, args, options }: WallJob, data: unknown): { tab: WallTab; id: string } | undefined {
  const { pos = 0, to } = planOf(data);
  if (kind.startsWith("fwRule")) return { tab: "rules", id: String(to ?? pos) };
  if (kind === "fwGroupCreate" || kind === "fwGroupSet") return { tab: "groups", id: typeof options.rename === "string" ? options.rename : name };
  if (kind === "fwAliasCreate") return { tab: "aliases", id: name };
  return kind === "fwIpsetCreate" || kind === "fwEntryAdd" ? { tab: "ipsets", id: args[0]! } : undefined;
}
/** Level of the rule that is missing: the one of the node when it is a node that drops the port. */
export function managementScope(data: unknown): FirewallScope {
  const node = /--node[ =](\S+)/.exec(planOf(data).managementCommand ?? "")?.[1];
  return node ? { kind: "node", node } : CLUSTER;
}
export const offersManagement = (data: unknown): boolean => Boolean(planOf(data).needsAllowLockout && planOf(data).managementCommand);

/** Whether the plan was made over another list than the one the rule was chosen from. The plan itself does not refuse it. */
export const wallStale = (job: WallJob, data: unknown): boolean => typeof job.options.expect === "string" && planOf(data).digest !== job.options.expect;
/** Why a plan that Proxmox let through does not run: what goes is in use, or may be. */
export function wallRefusal(job: WallJob, data: unknown): Failure | undefined {
  if (wallStale(job, data)) return { kind: "firewall-stale", message: tr("px.fw.stale") };
  const { usedBy = [], notRead = [] } = planOf(data);
  if (usedBy.length) return refused("px.fw.inUse", { name: clean(job.name), places: usedBy.map(({ place }) => placeText(place)).join(", ") });
  return notRead.length ? refused("px.fw.maybeUsed", { name: clean(job.name), places: notRead.map(placeText).join(", ") }) : undefined;
}

/* ----------------------------------------------------------------- Words */

const actionText = (action: string | null): string => (action === "ACCEPT" || action === "DROP" || action === "REJECT" ? tr(`px.fw.act.${action}`) : clean(action ?? "—"));
const actionTone = (action: string | null): Tone => (action === "ACCEPT" ? "ok" : action === "DROP" ? "error" : action === "REJECT" ? "warn" : "dim");
const directionText = (direction: string): string => (direction === "in" || direction === "out" || direction === "group" || direction === "forward" ? tr(`px.fw.dir.${direction}`) : clean(direction));
/** What a rule matches, in one line: its group, its macro or its protocol and ports. */
export function matchText({ group, macro, proto, sport, dport }: PlannedRule): string {
  if (group !== null) return clean(group);
  const port = dport && (proto && !macro ? tr("px.fw.port", { proto: clean(proto), port: clean(dport) }) : tr("px.fw.onlyPort", { port: clean(dport) }));
  return [macro && clean(macro), port || (proto && clean(proto)), sport && tr("px.fw.fromPort", { port: clean(sport) })].filter(Boolean).join(" ") || tr("px.fw.anything");
}
const onOffRule = (on: boolean) => tr(on ? "px.fw.onRule" : "px.fw.offRule");
/** `1 in accept tcp port 80`, for the lists inside a detail or a plan. */
const ruleLine = (rule: PlannedRule, pos = rule.pos): string => [pos, directionText(rule.direction), ...(rule.group === null ? [actionText(rule.action)] : []), matchText(rule), ...(rule.enabled ? [] : [`(${onOffRule(false)})`])].join(" ");
const entryLine = ({ cidr, nomatch, comment }: IpsetEntry): string => [clean(cidr), ...(nomatch ? [tr("px.fw.nomatch")] : []), ...(comment ? [oneLine(comment)] : [])].join(" · ");
const oneLine = (text: string) => clean(text).replace(/\s+/g, " ").trim();
const entriesText = (n: number) => (n === 1 ? tr("px.fw.oneEntry") : tr("px.fw.nEntries", { n }));
const rulesText = (n: number) => (n === 1 ? tr("px.fw.oneRule") : tr("px.fw.nRules", { n }));

/** A place the command names, such as `datacenter rule 3` or `guest 100 IP set office`, in the language of the screen; what is none of them is shown as it came. */
export function placeText(place: string): string {
  const inside = /^(.+), (group \S+ rule \d+)$/.exec(place);
  if (inside) return `${placeText(inside[1]!)}, ${placeText(inside[2]!)}`;
  const rule = /^(?:(datacenter)|(node|guest|group) (\S+)) rule (\d+)$/.exec(place);
  if (rule) return tr(`px.fw.p.rule.${rule[1] ? "cluster" : (rule[2] as "node" | "guest" | "group")}`, { pos: rule[4]!, name: clean(rule[3] ?? "") });
  const set = /^(?:guest (\d+) )?IP set (\S+)$/.exec(place);
  if (set) return set[1] ? tr("px.fw.p.setGuest", { name: clean(set[2]!), vmid: set[1] }) : tr("px.fw.p.set", { name: clean(set[2]!) });
  if (place === "datacenter") return tr("px.fw.level.cluster");
  const level = /^(node|guest) (\S+)$/.exec(place);
  return level ? tr(`px.fw.level.${level[1] as "node" | "guest"}`, { name: clean(level[2]!) }) : clean(place);
}

/** Sentences of the reason why the management is not covered; what is none of them is shown as it came. */
const REASONS: ReadonlyArray<[RegExp, (found: string[]) => string]> = [
  [/the rules(?: of the datacenter)? could not be read: (.+?)(?= Proxmox itself accepts|$)/, ([why]) => `${tr("px.fw.r.unread")}: ${clean(why!).replace(/\.$/, "")}`],
  [/no rule of the datacenter or of the node accepts port \d+ from SetupVibe/, () => tr("px.fw.r.none")],
  [/([^;]+?) drops port \d+ before any rule that accepts it/, ([place]) => tr("px.fw.r.drops", { place: placeText(place!) })],
  [/([^;]+?) accepts it only on (\S+), which may not be the interface SetupVibe comes in by/, ([place, value]) => tr("px.fw.r.iface", { place: placeText(place!), value: clean(value!) })],
  [/([^;]+?) accepts it only from port (\S+), and whether SetupVibe is in it is not known/, ([place, value]) => tr("px.fw.r.sport", { place: placeText(place!), value: clean(value!) })],
  [/([^;]+?) accepts it only from (\S+), and the address SetupVibe connects from is not known/, ([place, value]) => tr("px.fw.r.source", { place: placeText(place!), value: clean(value!) })],
  [/([^;]+?) accepts it only to (\S+), and whether SetupVibe is in it is not known/, ([place, value]) => tr("px.fw.r.dest", { place: placeText(place!), value: clean(value!) })],
  [/([^;]+?) is also before what Proxmox itself accepts from the IP set management and from the local network of the node/, ([place]) => tr("px.fw.r.beforeBuiltin", { place: placeText(place!.trim()) })],
  [/Proxmox itself accepts ports .+? needs a rule/, () => tr("px.fw.r.builtin")],
];
function reasonText(reason: string): string {
  const found: string[] = [];
  let rest = reason;
  for (const [pattern, say] of REASONS) {
    const match = pattern.exec(rest);
    if (!match) continue;
    found.push(say(match.slice(1)));
    rest = rest.replace(pattern, "");
  }
  const left = clean(rest).replace(/^[;.\s]+|[;.\s]+$/g, "");
  return [...found, ...(left ? [left] : [])].join("; ");
}

/** The state of the level in one line: whether it is on, and its policies. */
export function wallStateParts({ enabled, policyIn, policyOut }: FirewallSummary): Array<{ text: string; tone: Tone }> {
  return [
    { text: `${enabled ? "●" : "○"} ${tr(enabled ? "px.fw.isOn" : "px.fw.isOff")}`, tone: enabled ? "ok" : "warn" },
    ...(policyIn === null ? [] : [{ text: tr("px.fw.in", { policy: actionText(policyIn) }), tone: undefined }]), ...(policyOut === null ? [] : [{ text: tr("px.fw.out", { policy: actionText(policyOut) }), tone: undefined }]),
  ];
}
/** Whether the management is covered and by what, and why the rules on the screen may not be in effect. */
export function wallNotices({ summary, cluster }: WallState): Array<{ text: string; tone: Tone }> {
  const { management: { covered, by, reason }, level, enabled, cardsWithout } = summary;
  const from = by?.source ? tr("px.fw.coveredFrom", { source: clean(by.source) }) : "";
  return [
    covered ? { text: `◆ ${tr("px.fw.covered", { place: by ? placeText(by.place) : "Proxmox" })}${from}`, tone: "ok" } : { text: `! ${tr("px.fw.uncovered", { reason: reasonText(reason ?? "") })}`, tone: "warn" },
    ...(cluster === false ? [{ text: `! ${tr("px.fw.clusterOff")}`, tone: "warn" as const }] : cluster === null ? [{ text: `! ${tr("px.fw.effectUnknown")}`, tone: "warn" as const }] : []),
    ...(level.kind !== "cluster" && level.kind !== "group" && !enabled ? [{ text: `! ${tr(`px.fw.off.${level.kind}`)}`, tone: "warn" as const }] : []),
    ...(cardsWithout.length ? [{ text: `! ${tr("px.fw.cardsWithout", { names: cardsWithout.map(clean).join(", ") })}`, tone: "warn" as const }] : []),
  ];
}

/* ----------------------------------------------------------------- Lists */

export function wallId({ tab, entry }: WallItem): string {
  return tab === "rules" ? String(entry.pos) : tab === "groups" ? entry.group : tab === "options" ? entry.field : entry.name;
}
const OPTION_LABELS: Record<WallOption["field"], TextKey> = { enabled: "px.fw.title", policyIn: "px.fw.policyIn", policyOut: "px.fw.policyOut", dhcp: "px.fw.o.dhcp", ipfilter: "px.fw.o.ipfilter", macfilter: "px.fw.o.macfilter", ndp: "px.fw.o.ndp", radv: "px.fw.o.radv", builtin: "px.fw.o.builtin" };
/** What the row and the titles call it. */
export const wallName = (item: WallItem): string => (item.tab === "rules" ? tr("px.fw.rule", { pos: item.entry.pos }) : item.tab === "options" ? tr(OPTION_LABELS[item.entry.field]) : wallId(item));

export function wallItemState({ tab, entry }: WallItem): StateLook {
  const on = (word: string): StateLook => ({ symbol: "●", word, tone: "ok" });
  const off = (word: string): StateLook => ({ symbol: "○", word, tone: "dim" });
  switch (tab) {
    case "rules": return entry.enabled ? on(onOffRule(true)) : off(onOffRule(false));
    case "groups": return entry.usedBy.length ? on(tr("px.fw.nUses", { n: entry.usedBy.length })) : off(tr("px.fw.unused"));
    case "aliases": return { symbol: "◇", word: tr(/\/(?!32$|128$)\d+$/.test(entry.cidr) ? "px.fw.network" : "px.fw.address"), tone: undefined };
    case "ipsets": return entry.entries ? on(entriesText(entry.entries)) : off(tr("px.fw.empty"));
    case "options": {
      if (entry.field === "builtin") return entry.value === "exists" ? on(entriesText(entry.entries?.length ?? 0)) : off(tr(entry.value === "none" ? "px.fw.builtinNone" : "px.fw.builtinUnread"));
      if (entry.field === "policyIn" || entry.field === "policyOut") return { symbol: "●", word: actionText(entry.value), tone: actionTone(entry.value) };
      return entry.value === "on" ? on(tr("px.fw.on")) : off(tr("px.fw.off"));
    }
  }
}

/** The direction, the action with its color and what a rule matches: the columns of its row. */
export const ruleColumns = (rule: FirewallRule): { direction: string; action: string; tone: Tone; match: string } => ({ direction: directionText(rule.direction), action: actionText(rule.action), tone: rule.enabled ? actionTone(rule.action) : "dim", match: matchText(rule) });

/** What is under the first line of a row. */
export function wallParts({ tab, entry }: WallItem): string[] {
  const comment = "comment" in entry && entry.comment ? [oneLine(entry.comment)] : [];
  switch (tab) {
    case "rules": {
      const any = tr("px.fw.any");
      return [...(entry.group === null ? [`${tr("px.fw.from", { value: clean(entry.source ?? any) })} · ${tr("px.fw.to", { value: clean(entry.dest ?? any) })}`] : []), ...(entry.iface ? [clean(entry.iface)] : []), ...comment];
    }
    case "groups": return [rulesText(entry.rules), ...comment];
    case "aliases": return [clean(entry.cidr), ...comment];
    case "ipsets": return comment;
    case "options": return [];
  }
}
/** Marks of a row, each one with a symbol and a word. */
export const wallMarks = ({ tab, entry }: WallItem): Array<{ text: string; tone: Tone }> => (tab === "rules" && entry.coversManagement ? [{ text: tr("px.fw.covers"), tone: undefined }] : []);

/** Whether the typed text is in what the row and its detail show. */
export function wallMatches(item: WallItem, text: string): boolean {
  const rule = item.tab === "rules" ? Object.values(ruleColumns(item.entry)).map(String) : [];
  const all = [wallId(item), wallName(item), wallItemState(item).word, ...rule, ...wallParts(item), ...wallMarks(item).map((mark) => mark.text), ...Object.values(item.entry).filter((value): value is string => typeof value === "string")];
  return all.join("\n").toLowerCase().includes(text.trim().toLowerCase());
}
/** Whether two lines are the same rule in another position, after somebody else changed the list. */
export function sameRule(a: FirewallRule, b: FirewallRule): boolean {
  const said = ({ pos: _, coversManagement: __, ...rule }: FirewallRule) => JSON.stringify(rule);
  return said(a) === said(b);
}

/* ---------------------------------------------------------------- Detail */

/** A label once and its values under each other. */
const listed = (label: TextKey, values: string[], none: TextKey): Line[] => (values.length ? values.map((value, i) => ({ label: i ? " " as TextKey : label, value })) : [{ label, value: tr(none), tone: "dim" }]);
const optional = (label: TextKey, value: string | null | undefined): Line[] => (value ? [{ label, value: oneLine(value) }] : []);

function ruleLines(rule: PlannedRule): Line[] {
  const own = rule.group === null;
  const any = (value: string | null): Pick<Line, "value" | "tone"> => (value ? { value: clean(value) } : { value: tr("px.fw.any"), tone: "dim" });
  return [
    { label: "px.fw.pos", value: String(rule.pos) }, { label: "px.fw.direction", value: directionText(rule.direction) },
    ...(own ? [{ label: "px.fw.action" as const, value: actionText(rule.action), tone: actionTone(rule.action) }] : optional("px.fw.group", rule.group)),
    ...optional("px.fw.macro", rule.macro), ...optional("px.fw.proto", rule.proto), ...optional("px.fw.dport", rule.dport), ...optional("px.fw.sport", rule.sport),
    ...(own && !rule.macro && !rule.proto ? [{ label: "px.fw.match" as const, value: tr("px.fw.anything") }] : []),
    ...(own ? [{ label: "px.fw.source" as const, ...any(rule.source) }, { label: "px.fw.dest" as const, ...any(rule.dest) }] : []),
    ...optional("px.fw.iface", rule.iface), ...optional("px.fw.log", rule.log), ...optional("px.fw.comment", rule.comment),
  ];
}

/** What the list already brought of an item. `kind` is the one of the level, which changes what its firewall is for. */
export function wallLines({ tab, entry }: WallItem, kind: RuleScope["kind"], notRead: readonly string[] = []): Line[] {
  switch (tab) {
    case "rules": return [...ruleLines(entry), ...(entry.coversManagement ? [{ label: "px.fw.management" as const, value: tr("px.fw.coversLong"), tone: "ok" as const }] : []), ...(entry.direction === "forward" ? [{ label: " " as TextKey, value: tr("px.fw.forwardOnly"), tone: "dim" as const }] : [])];
    case "groups": return [...optional("px.fw.comment", entry.comment), ...listed("px.fw.usedIn", entry.usedBy.map(({ place }) => placeText(place)), "px.fw.unusedLong"), ...(notRead.length ? [{ label: " " as TextKey, value: tr("px.fw.notRead", { names: notRead.map(placeText).join(", ") }), tone: "warn" as const }] : [])];
    case "aliases": return [{ label: "px.fw.cidr", value: clean(entry.cidr) }, ...optional("px.fw.comment", entry.comment)];
    case "ipsets": return optional("px.fw.comment", entry.comment);
    case "options": {
      if (entry.field === "builtin") return [{ label: "px.fw.meaning", value: tr("px.fw.oh.builtin") }, ...(entry.value === "exists" ? listed("px.fw.entries", (entry.entries ?? []).map(entryLine), "px.fw.setEmpty") : [])];
      if (entry.field === "enabled") return [{ label: "px.fw.meaning", value: tr(`px.fw.onHelp.${kind === "node" || kind === "guest" ? kind : "cluster"}`) }, ...(kind === "node" ? [{ label: " " as TextKey, value: tr("px.fw.nodePolicy"), tone: "dim" as const }] : [])];
      return [{ label: "px.fw.meaning", value: tr(entry.field === "policyIn" || entry.field === "policyOut" ? "px.fw.policyHelp" : `px.fw.oh.${entry.field}`) }];
    }
  }
}
/** What is read apart: the rules of a group and the entries of a set. */
export const wallMoreLines = (more: WallMore): Line[] => (more.tab === "groups" ? listed("px.fw.tab.rules", more.rules.map((rule) => ruleLine(rule)), "px.fw.groupEmpty") : listed("px.fw.entries", more.entries.map(entryLine), "px.fw.setEmpty"));
export const wallHasMore = (item: WallItem | undefined): item is Extract<WallItem, { tab: "groups" | "ipsets" }> => item?.tab === "groups" || item?.tab === "ipsets";

/** Why an item is not changed from here; undefined when it is. */
export const wallChangeRefusal = ({ tab, entry }: WallItem): string | undefined => (tab === "rules" && entry.direction !== "in" && entry.direction !== "out" && entry.group === null ? tr("px.fw.forwardOnly") : tab === "ipsets" ? tr("px.fw.setFixed") : undefined);

/* ----------------------------------------------------------------- Plans */

/** The notes of a plan, without the one about the management, which has its own words. */
function planNotes({ warning, management }: WallPlanData): string[] {
  const lockout = `SetupVibe and the web interface of Proxmox may become unreachable: ${management?.reason}.`;
  let rest = clean(warning ?? "").replace(clean(lockout), "").replace("This local connection does not use that port.", "");
  const notes: string[] = [];
  if (rest.includes("It accepts from anywhere:")) {
    notes.push(tr("px.fw.w.open"));
    rest = rest.replace(/It accepts from anywhere: [^.]+\./, "");
  }
  const policy = /The input policy is (\w+): only what a rule accepts comes in\./.exec(rest);
  if (policy) {
    notes.push(tr("px.fw.w.policy", { policy: actionText(policy[1]!) }));
    rest = rest.replace(policy[0], "");
  }
  rest = rest.replace(/\s+/g, " ").trim();
  return rest ? [...notes, rest] : notes;
}

/** What the change does or, after `!`, what it may cost. */
export function wallAbout(job: WallJob, data: unknown): string {
  const plan = planOf(data);
  const notes = planNotes(plan);
  const why = plan.management?.reason ? tr("px.fw.lockoutWhy", { reason: reasonText(plan.management.reason) }) : "";
  if (plan.needsAllowLockout) return `! ${[tr("px.fw.refused"), tr("px.fw.lockout"), why, ...notes].filter(Boolean).join(" ")}`;
  // A local connection does not come in by the port, but whoever uses the web interface does.
  if (plan.warning?.includes("may become unreachable")) notes.unshift(...[tr("px.fw.lockoutLocal"), why].filter(Boolean));
  if (plan.changes?.some(({ field, next }) => field === "enabled" && next === "off") && (job.kind === "fwSwitch" || job.kind === "fwOptionsSet")) notes.push(tr("px.fw.w.off"));
  if (plan.needsForce) notes.unshift(tr("px.fw.w.force", { n: entriesText(plan.entries?.length ?? 0) }));
  if (notes.length) return `! ${notes.join(" ")}`;
  return removes(job) ? `! ${tr("px.ac.about.remove")}` : tr(creates(job) ? "px.ac.about.create" : "px.ac.about.set");
}

const isFilter = (field: string): field is GuestFilterName => (GUEST_FILTERS as readonly string[]).includes(field);
const changeLabel = (field: string, rule: boolean): TextKey => (field === "enabled" ? (rule ? "px.d.state" : "px.fw.title") : isFilter(field) ? `px.fw.o.${field}` : (`px.fw.${field}` as TextKey));
function changeText(field: string, value: string | null, rule: boolean): string {
  if (field === "enabled" || isFilter(field)) return rule ? onOffRule(value === "on") : tr(value === "on" ? "px.fw.on" : "px.fw.off");
  if (field === "action" || field === "policyIn" || field === "policyOut") return actionText(value);
  if (field === "direction") return directionText(value ?? "");
  return value ? oneLine(value) : tr("px.jb.unset");
}

/** Rules on each side of the ones that change place, on the plan of a move. */
const AROUND = 1;
/** What the plan sets, changes or takes out. */
export function wallPlanLines(job: WallJob, data: unknown): Line[] {
  const plan = planOf(data);
  const rule = job.kind.startsWith("fwRule");
  if (plan.changes) return plan.changes.map(({ field, current, next }) => ({ label: changeLabel(field, rule), value: changeText(field, next, rule), from: changeText(field, current, rule) }));
  if (plan.order && plan.rules && plan.to !== undefined && plan.pos !== undefined) {
    const { order: { next }, rules, pos, to } = plan;
    const [from, until] = [Math.max(0, Math.min(pos, to) - AROUND), Math.min(next.length, Math.max(pos, to) + AROUND + 1)];
    const lines = next.slice(from, until).map((was, i) => `${ruleLine(rules[was]!, from + i)}${was === from + i ? "" : ` · ${tr("px.fw.was", { pos: was })}`}`);
    return [{ label: "px.fw.pos", value: String(to), from: String(pos) }, ...listed("px.fw.newOrder", [...(from ? ["…"] : []), ...lines, ...(until < next.length ? ["…"] : [])], "px.fw.any")];
  }
  if (plan.rule) return [...ruleLines(plan.rule), { label: "px.d.state", value: onOffRule(plan.rule.enabled) }];
  switch (job.kind) {
    case "fwGroupRemove": return listed("px.fw.goes", (plan.rules ?? []).map((entry) => ruleLine(entry)), "px.fw.groupEmpty");
    case "fwIpsetRemove": return listed("px.fw.goes", (plan.entries ?? []).map(entryLine), "px.fw.setEmpty");
    case "fwEntryAdd": case "fwEntryRemove": return plan.entry ? [{ label: "px.fw.entry", value: clean(plan.entry.cidr) }, ...(plan.entry.nomatch ? [{ label: " " as TextKey, value: tr("px.fw.nomatch") }] : []), ...optional("px.fw.comment", plan.entry.comment)] : [];
    default: return [...optional("px.fw.cidr", plan.cidr), ...optional("px.fw.comment", plan.comment)];
  }
}

export const wallSteps = (job: WallJob): TextKey[] => ["px.step.request", removes(job) ? "px.fw.step.gone" : "px.fw.step.saved"];

/** The sentence of the result. */
export const wallResult = (job: WallJob, changed: boolean): string => (changed ? tr(`px.fw.done.${job.kind}`, { name: clean(job.name), cidr: clean(job.args[1] ?? "") }) : tr("px.planNoop"));

/* -------------------------------------------------------------- Failures */

const refused = (key: TextKey, values: Record<string, string> = {}): Failure => ({ kind: "firewall-refused", message: tr(key, values) });
/** What was read is not what Proxmox has any more. */
export const isStaleFailure = ({ kind }: Failure): boolean => kind === "firewall-stale";

/** The command says these in English. What Proxmox answered stays, under the cause. */
export function wallFailure(failure: Failure, name = ""): Failure {
  const { kind, message } = failure;
  if (kind === "forbidden") {
    const needs = message.match(/This needs the privilege (.+?)\.(?= |$)/)?.[1];
    return { ...failure, kind: "forbidden-access", fix: needs ? tr("px.ac.needs", { needs: needText(needs) }) : tr("px.fw.needs") };
  }
  // A position that is gone also means that the list is another one.
  if (/changed since they were read|detected modified configuration|^No rule \d+(?: in |: )/i.test(message)) return { kind: "firewall-stale", message: tr("px.fw.stale") };
  if (/no longer the ones shown|changed in the middle/i.test(message)) return { kind: "firewall-stale", message: tr("px.fw.staleItem") };
  if (kind === "exists") return refused("px.e.sgExists", { name: message.match(/^The (?:\S+ )+?(\S+) already exists|^(\S+) is already/)?.slice(1).find(Boolean) ?? clean(name) });
  const used = message.match(/ is in use: (.+)\. Take it out of there first/)?.[1];
  // A comma also separates a place from the rule of the group in it.
  if (used) return refused("px.fw.inUse", { name: clean(name), places: used.split(/, (?!group \S+ rule)/).map(placeText).join(", ") });
  const unread = message.match(/ is not removed: (.+) could not be read, and may use it/)?.[1];
  if (unread) return refused("px.fw.maybeUsed", { name: clean(name), places: unread.split(", ").map(placeText).join(", ") });
  // Why it stopped comes first in the message, and stays after what is left.
  const stays = message.match(/^(.*) The group \S+ stays, without (\d+) of its (\d+) rules/s);
  return stays ? { ...failure, kind: "firewall-refused", message: `${tr("px.fw.partial", { name: clean(name), n: stays[2]!, m: stays[3]! })} ${stays[1]}` } : failure;
}
