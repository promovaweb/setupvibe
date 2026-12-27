/**
 * Forms of the firewall of Proxmox (spec 0102, FR-007): the fields of a rule, a
 * group, an alias, an IP set, an entry and the options of a level, what is wrong
 * with what was typed, and the job each one becomes. A change only sends what is
 * different, and an emptied field goes as an empty value.
 *
 * The rules of the values are the ones of `proxmox/firewall.ts`, checked here
 * before any request; the command checks them again.
 */
import type { Options } from "../core/cli/registry.ts";
import { GUEST_FILTERS, RULE_ACTIONS, RULE_DIRECTIONS, RULE_LOG_LEVELS, type FirewallAlias, type FirewallRule, type FirewallScope, type FirewallSummary, type IpsetEntry, type RuleScope, type SecurityGroup } from "../proxmox/firewall.ts";
import { tr, type TextKey } from "./i18n.ts";
import { problem } from "./proxmox-create.ts";
import { ruleSetJob, scopeName, type WallJob } from "./proxmox-firewall.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

const PROTOCOLS = ["tcp", "udp", "icmp", "icmpv6", "sctp", "esp", "gre"] as const;
const PORT_PROTOCOLS = new Set(["tcp", "udp", "udplite", "dccp", "sctp", "6", "17", "33", "132", "136"]);
/** ICMP keeps its type in the destination port. */
const ICMP = new Set(["icmp", "1", "icmpv6", "ipv6-icmp", "58"]);
const NAME = /^[A-Za-z][A-Za-z0-9_-]+$/;
const REFERENCE = /^(?:\+(?:(?:dc|guest|sdn)\/)?[A-Za-z][\w.-]*|(?:(?:dc|guest)\/)?[A-Za-z][A-Za-z0-9_-]+)$/;
const COMMENT_MAX = 256;
/** Characters of the description of a macro beside its name. */
const NOTE = 24;

/** An address, a network or, with `range`, a range; the command checks what is left. */
const isNet = (value: string, range = false) => new RegExp(`^(?:\\d{1,3}(?:\\.\\d{1,3}){3}|[\\da-fA-F]*:[\\da-fA-F:.]+)(?:/\\d{1,3}${range ? "|-[\\da-fA-F:.]+" : ""})?$`).test(value);
const text = (values: FormValues, field: string) => (values[field] ?? "").trim();
const unchanged = (options: Options, field: string): FormProblem | undefined => (Object.keys(options).length ? undefined : problem(field, "px.e.unchanged"));
const comment = (row?: { comment: string | null }): FormField => ({ id: "comment", label: "px.fw.comment", maxLength: Math.max(COMMENT_MAX, row?.comment?.length ?? 0), help: () => tr("px.fw.h.comment") });
const onOff = (id: string, label: TextKey, help: TextKey): FormField => ({ id, label, options: () => yesNo().reverse(), help: () => tr(help) });

/* ----------------------------------------------------------------- Rules */

const TEXTS = ["macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment"] as const;
type Texts = Record<(typeof TEXTS)[number], string>;

/** `count` is how many rules the list has, `macros` are the ones of the server and `ends` the names a source or a destination can have. `digest` is the one of the list `row` was chosen from. */
export interface RuleForm { connection: string; scope: RuleScope; count: number; macros: ReadonlyArray<{ macro: string; description: string | null }>; groups: readonly string[]; ends: readonly string[]; digest: string | null; row?: FirewallRule }

export function ruleValues(row?: FirewallRule): FormValues {
  if (!row) return { kind: "own", by: "macro", direction: "in", action: "ACCEPT", enabled: "yes", place: "end" };
  return { ...Object.fromEntries(TEXTS.map((field) => [field, row[field] ?? ""])), kind: row.group === null ? "own" : "group", by: row.macro ? "macro" : "proto", direction: row.direction, action: row.action ?? "", group: row.group ?? "", enabled: row.enabled ? "yes" : "" };
}
/** The rule that lets in who manages the server: the web interface of Proxmox and SetupVibe use port 8006. */
export const managementValues = (): FormValues => ({ ...ruleValues(), by: "proto", proto: "tcp", dport: "8006", place: "start", comment: tr("px.fw.managementComment") });

const own = ({ kind }: FormValues) => kind !== "group";
const byMacro = (values: FormValues) => own(values) && values.by === "macro";
const byProto = (values: FormValues) => own(values) && values.by !== "macro";
const inside = ({ scope }: Pick<RuleForm, "scope">) => scope.kind === "group";

export function ruleFields(form: RuleForm): FormField[] {
  const { scope, count, macros, groups, ends, row } = form;
  const input = (id: (typeof TEXTS)[number], help: TextKey, when: (values: FormValues) => boolean, extra: Partial<FormField> = {}): FormField => ({ id, label: `px.fw.f.${id}` as TextKey, maxLength: 256, when, help: () => tr(help), ...extra });
  const groupNames = [...new Set([...groups, ...(row?.group ? [row.group] : [])])].sort();
  const macroItems = [...macros, ...(row?.macro && !macros.some((m) => m.macro === row.macro) ? [{ macro: row.macro, description: null }] : [])];
  const allows = (values: FormValues) => values.direction === "in" && values.action === "ACCEPT" && !text(values, "source");
  return [
    // A group holds only rules of its own, and a rule that exists keeps being what it is.
    ...(row || inside(form) ? [] : [{ id: "kind", label: "px.fw.f.kind", options: () => (["own", "group"] as const).map((value) => ({ value, label: tr(`px.fw.kind.${value}`) })), help: ({ kind }) => tr(`px.fw.kindHelp.${kind === "group" ? "group" : "own"}`) } satisfies FormField]),
    { id: "group", label: "px.fw.group", when: (values) => !own(values), list: () => groupNames.map((value) => ({ value, label: clean(value) })), ask: "px.ac.choose", none: "px.fw.noGroups", help: () => tr("px.fw.kindHelp.group") },
    { id: "direction", label: "px.fw.direction", when: own, options: () => RULE_DIRECTIONS.map((value) => ({ value, label: tr(`px.fw.dir.${value}`) })), help: () => tr("px.fw.h.direction") },
    { id: "action", label: "px.fw.action", when: own, options: () => RULE_ACTIONS.map((value) => ({ value, label: tr(`px.fw.act.${value}`) })), help: () => tr("px.fw.h.action") },
    { id: "by", label: "px.fw.f.by", when: own, options: () => (["macro", "proto"] as const).map((value) => ({ value, label: tr(`px.fw.by.${value}`) })), help: ({ by }) => tr(`px.fw.byHelp.${by === "macro" ? "macro" : "proto"}`) },
    { id: "macro", label: "px.fw.f.macro", when: byMacro, search: true, list: () => macroItems.map(({ macro, description }) => ({ value: macro, label: clean(macro), ...(description ? { note: clean(description).slice(0, NOTE) } : {}) })), ask: "px.ac.choose", none: "px.fw.noMacros", help: () => tr("px.fw.h.macro") },
    input("proto", "px.fw.h.proto", byProto, { examples: PROTOCOLS, maxLength: 32 }), input("dport", "px.fw.h.dport", byProto),
    input("source", "px.fw.h.source", own, { ...(ends.length ? { examples: ends } : {}), help: (values) => tr(allows(values) ? "px.fw.h.open" : "px.fw.h.source") }), input("dest", "px.fw.h.dest", own, ends.length ? { examples: ends } : {}),
    // The rules of a group take the card of whoever uses it.
    ...(inside(form) ? [] : [input("iface", scope.kind === "guest" ? "px.fw.h.ifaceGuest" : "px.fw.h.iface", () => true, { maxLength: 32 })]),
    input("sport", "px.fw.h.sport", byProto),
    { id: "log", label: "px.fw.f.log", when: own, options: () => [{ value: "", label: tr("px.fw.logNone") }, ...RULE_LOG_LEVELS.map((value) => ({ value, label: value }))], help: () => tr("px.fw.h.log") },
    comment(row),
    ...(row ? [] : [
      { id: "place", label: "px.fw.f.place", options: () => (["end", "start", "at"] as const).map((value) => ({ value, label: tr(`px.fw.place.${value}`) })), help: () => tr("px.fw.h.place") },
      { id: "pos", label: "px.fw.pos", maxLength: 5, when: ({ place }) => place === "at", help: () => tr("px.fw.e.position", { max: count }) },
    ] satisfies FormField[]),
    onOff("enabled", "px.fw.f.enabled", "px.fw.h.enabled"),
  ];
}

/** What is wrong with the ports, if anything. */
function portsProblem(field: string, value: string): FormProblem | undefined {
  if (!value) return undefined;
  const parts = value.split(",").map((part) => part.trim());
  if (parts.some((part) => /^\d+-\d+$/.test(part))) return problem(field, "px.fw.e.range");
  const wrong = parts.some((part) => {
    // A name of a service, such as `https`, or a type of ICMP.
    if (!/^\d+(:\d+)?$/.test(part)) return !/^[A-Za-z][A-Za-z0-9-]*$/.test(part);
    const [first = 0, last = first] = part.split(":").map(Number);
    return first > 65535 || last > 65535 || first > last;
  });
  return wrong ? problem(field, "px.fw.e.port") : parts.flatMap((part) => part.split(":")).length > 15 ? problem(field, "px.fw.e.ports") : undefined;
}
const addressProblem = (field: string, value: string): FormProblem | undefined => (!value || REFERENCE.test(value) || value.split(",").every((part) => isNet(part.trim(), true)) ? undefined : problem(field, "px.fw.e.address"));

/** The texts of the rule as the form leaves them: the side that is not used is empty. */
function textsOf(values: FormValues, row?: FirewallRule): Partial<Texts> {
  const { macro, proto, sport, dport, ...rest } = Object.fromEntries(TEXTS.map((field) => [field, text(values, field)])) as Texts;
  if (!own(values)) return { iface: rest.iface, comment: rest.comment };
  // A macro may come with a protocol and ports of its own, which the form does not show: they stay as they are.
  return values.by === "macro" ? { macro, ...(row?.macro ? {} : { proto: "", sport: "", dport: "" }), ...rest } : { macro: "", proto, sport, dport, ...rest };
}

function ruleChanges(row: FirewallRule, values: FormValues): Options {
  const picked = own(values) ? { direction: [values.direction, row.direction], action: [values.action, row.action] } : { "use-group": [values.group, row.group] };
  return {
    ...Object.fromEntries(Object.entries(picked).filter(([, [next, now]]) => next !== now).map(([option, [next]]) => [option, next!])),
    ...Object.fromEntries(Object.entries(textsOf(values, row)).filter(([field, value]) => value !== (row[field as keyof Texts] ?? ""))),
    ...(Boolean(values.enabled) === row.enabled ? {} : { [values.enabled ? "enable" : "disable"]: true }),
  };
}

export function checkRule({ scope, count, row }: RuleForm, values: FormValues): FormProblem | undefined {
  const [iface, proto, sport, dport, pos] = ["iface", "proto", "sport", "dport", "pos"].map((field) => text(values, field)) as [string, string, string, string, string];
  const cardProblem = !iface ? undefined : scope.kind === "guest" ? (/^net\d+$/.test(iface) ? undefined : problem("iface", "px.fw.e.card")) : /^[a-z][a-z0-9_]{1,20}([:.]\d+)?$/i.test(iface) ? undefined : problem("iface", "px.fw.e.iface");
  const placeProblem = !row && values.place === "at" && !(/^\d+$/.test(pos) && Number(pos) <= count) ? problem("pos", "px.fw.e.position", { max: count }) : undefined;
  const rest = () => cardProblem ?? placeProblem ?? (row ? unchanged(ruleChanges(row, values), own(values) ? "direction" : "group") : undefined);
  if (!own(values)) return values.group ? rest() : problem("group", "px.fw.e.group");
  const ends = () => addressProblem("source", text(values, "source")) ?? addressProblem("dest", text(values, "dest")) ?? rest();
  if (values.by === "macro") return values.macro ? ends() : problem("macro", "px.fw.e.macro");
  if (!proto && (sport || dport)) return problem("proto", "px.fw.e.proto");
  if (proto && !/^[a-z0-9][a-z0-9.+-]*$/i.test(proto)) return problem("proto", "px.fw.e.protoName");
  const [ports, icmp] = [PORT_PROTOCOLS.has(proto.toLowerCase()), ICMP.has(proto.toLowerCase())];
  if (dport && !ports && !icmp) return problem("dport", "px.fw.e.noPorts");
  if (sport && !ports) return problem("sport", "px.fw.e.noPorts");
  return portsProblem("dport", dport) ?? portsProblem("sport", sport) ?? ends();
}

/** `guest` is the name of the machine of the level, for the titles. */
export function ruleJob({ connection, scope, count, digest, row }: RuleForm, values: FormValues, guest?: string): WallJob {
  if (row) return ruleSetJob(connection, scope, row.pos, ruleChanges(row, values), digest);
  const at = values.place === "end" ? count : values.place === "at" ? Number(text(values, "pos")) : 0;
  return {
    kind: "fwRuleAdd", connection, scope, name: scopeName(scope, guest), args: [],
    options: {
      ...(own(values) ? { direction: values.direction!, action: values.action! } : { "use-group": values.group! }), ...Object.fromEntries(Object.entries(textsOf(values)).filter(([, value]) => value)),
      ...(values.enabled ? {} : { disable: true }), ...(at ? { pos: String(at) } : {}),
    },
  };
}

/* ----------------------------------------------------------------- Names */

/** A group, an alias or an IP set; only the first two change once they exist. */
export interface NameForm { connection: string; scope: FirewallScope; what: "group" | "alias" | "ipset"; taken: readonly string[]; row?: SecurityGroup | FirewallAlias }
const NAME_MAX = { group: 18, alias: 64, ipset: 64 } as const;
const nameOf = (row: SecurityGroup | FirewallAlias) => ("group" in row ? row.group : row.name);

export const nameValues = ({ row }: Pick<NameForm, "row">): FormValues => (row ? { name: nameOf(row), comment: row.comment ?? "", ...("cidr" in row ? { cidr: row.cidr } : {}) } : {});
export const nameFields = ({ what, row }: NameForm): FormField[] => [
  // Proxmox renames only a group.
  ...(row && what !== "group" ? [] : [{ id: "name", label: "px.fw.name", maxLength: NAME_MAX[what], help: () => tr("px.fw.h.name") } satisfies FormField]),
  ...(what === "alias" ? [{ id: "cidr", label: "px.fw.cidr", maxLength: 64, help: () => tr("px.fw.h.cidr") } satisfies FormField] : []),
  what === "ipset" ? { ...comment(), help: () => tr("px.fw.h.setComment") } : comment(row),
];
function nameChanges(row: SecurityGroup | FirewallAlias, values: FormValues): Options {
  return {
    ...("group" in row && text(values, "name") !== row.group ? { rename: text(values, "name") } : {}), ...("cidr" in row && text(values, "cidr") !== row.cidr ? { cidr: text(values, "cidr") } : {}),
    ...(text(values, "comment") === (row.comment ?? "") ? {} : { comment: text(values, "comment") }),
  };
}
export function checkName({ what, taken, row }: NameForm, values: FormValues): FormProblem | undefined {
  const [name, cidr] = [text(values, "name"), text(values, "cidr")];
  if (!row || what === "group") {
    if (!NAME.test(name) || name.length > NAME_MAX[what]) return problem("name", "px.fw.e.name", { max: NAME_MAX[what] });
    // Proxmox does not tell capital letters apart in these names.
    if (taken.some((other) => other.toLowerCase() === name.toLowerCase() && other !== (row && nameOf(row)))) return problem("name", "px.e.sgExists", { name });
  }
  if (what === "alias" && !isNet(cidr)) return problem("cidr", "px.fw.e.cidr");
  return row ? unchanged(nameChanges(row, values), what === "alias" ? "cidr" : "name") : undefined;
}
export function nameJob({ connection, scope, what, row }: NameForm, values: FormValues): WallJob {
  const word = ({ group: "Group", alias: "Alias", ipset: "Ipset" } as const)[what];
  const name = row ? nameOf(row) : text(values, "name");
  if (row) return { kind: what === "group" ? "fwGroupSet" : "fwAliasSet", connection, scope, name, args: [name], options: nameChanges(row, values) };
  return { kind: `fw${word}Create`, connection, scope, name, args: [name], options: { ...(what === "alias" ? { cidr: text(values, "cidr") } : {}), ...(text(values, "comment") ? { comment: text(values, "comment") } : {}) } };
}

/* --------------------------------------------------------------- Entries */

/** `aliases` are the names an entry can have in place of an address. */
export interface EntryForm { connection: string; scope: FirewallScope; set: string; entries: readonly IpsetEntry[]; aliases: readonly string[] }
export const entryFields = ({ aliases }: EntryForm): FormField[] => [
  { id: "cidr", label: "px.fw.entry", maxLength: 64, ...(aliases.length ? { examples: aliases } : {}), help: () => tr("px.fw.h.entry") }, { ...onOff("nomatch", "px.fw.f.nomatch", "px.fw.h.nomatch"), options: yesNo }, comment(),
];
export function checkEntry({ entries }: EntryForm, values: FormValues): FormProblem | undefined {
  const cidr = text(values, "cidr");
  if (/\/0$/.test(cidr)) return problem("cidr", "px.fw.e.everything");
  if (!isNet(cidr) && !(REFERENCE.test(cidr) && !cidr.startsWith("+"))) return problem("cidr", "px.fw.e.entry");
  return entries.some((entry) => entry.cidr === cidr) ? problem("cidr", "px.fw.e.entryTaken") : undefined;
}
export const entryJob = ({ connection, scope, set }: EntryForm, values: FormValues): WallJob => ({
  kind: "fwEntryAdd", connection, scope, name: set, args: [set, text(values, "cidr")], options: { ...(values.nomatch ? { nomatch: true } : {}), ...(text(values, "comment") ? { comment: text(values, "comment") } : {}) },
});
/** The entry to take out of the set. */
export const entryRemoveFields = ({ entries }: Pick<EntryForm, "entries">): FormField[] => [
  { id: "cidr", label: "px.fw.entry", list: () => entries.map(({ cidr, nomatch, comment: said }) => ({ value: cidr, label: clean(cidr), ...(nomatch || said ? { note: nomatch ? tr("px.fw.nomatch") : clean(said!).slice(0, NOTE) } : {}) })), ask: "px.ac.choose", none: "px.fw.setEmpty", help: () => tr("px.fw.h.take") },
];
export const checkEntryRemoval = (values: FormValues): FormProblem | undefined => (values.cidr ? undefined : problem("cidr", "px.ac.e.choose"));
export const entryRemoveJob = ({ connection, scope, set }: Pick<EntryForm, "connection" | "scope" | "set">, values: FormValues): WallJob => ({ kind: "fwEntryRemove", connection, scope, name: set, args: [set, values.cidr!], options: {} });

/* --------------------------------------------------------------- Options */

export interface OptionsForm { connection: string; scope: FirewallScope; name: string; summary: FirewallSummary }
export const optionValues = ({ enabled, policyIn, policyOut, filters }: FirewallSummary): FormValues => ({ enabled: enabled ? "yes" : "", policyIn: policyIn ?? "", policyOut: policyOut ?? "", ...Object.fromEntries(GUEST_FILTERS.map((filter) => [filter, filters?.[filter] ? "yes" : ""])) });
export function optionFields({ scope, summary: { policyIn, policyOut, filters } }: OptionsForm): FormField[] {
  const policy = (id: "policyIn" | "policyOut"): FormField => ({ id, label: `px.fw.f.${id}`, options: () => RULE_ACTIONS.map((value) => ({ value, label: tr(`px.fw.act.${value}`) })), help: () => tr("px.fw.policyHelp") });
  return [
    onOff("enabled", "px.fw.f.firewall", `px.fw.onHelp.${scope.kind}`), ...(policyIn === null ? [] : [policy("policyIn")]), ...(policyOut === null ? [] : [policy("policyOut")]),
    ...(filters ? GUEST_FILTERS.map((filter) => onOff(filter, `px.fw.o.${filter}`, `px.fw.oh.${filter}`)) : []),
  ];
}
function optionChanges({ enabled, policyIn, policyOut, filters }: FirewallSummary, values: FormValues): Options {
  return {
    ...(Boolean(values.enabled) === enabled ? {} : { [values.enabled ? "enable" : "disable"]: true }),
    ...(policyIn === null || values.policyIn === policyIn ? {} : { "policy-in": values.policyIn! }), ...(policyOut === null || values.policyOut === policyOut ? {} : { "policy-out": values.policyOut! }),
    ...Object.fromEntries(filters ? GUEST_FILTERS.filter((filter) => Boolean(values[filter]) !== filters[filter]).map((filter) => [values[filter] ? filter : `no-${filter}`, true]) : []),
  };
}
export const checkOptions = ({ summary }: OptionsForm, values: FormValues): FormProblem | undefined => unchanged(optionChanges(summary, values), "enabled");
export const optionsJob = ({ connection, scope, name, summary }: OptionsForm, values: FormValues): WallJob => ({ kind: "fwOptionsSet", connection, scope, name, args: [], options: optionChanges(summary, values) });
