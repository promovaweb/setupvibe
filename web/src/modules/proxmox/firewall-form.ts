/** Values and rules of the forms of the firewall of Proxmox (spec 0102, T030), and the command each one sends: a change takes only what is different, and an emptied field goes as an empty value. */
import type { OperationRequest, ProxmoxFirewallAlias, ProxmoxFirewallFilter, ProxmoxFirewallGroup, ProxmoxFirewallRule, ProxmoxFirewallSummary } from "../../lib/types.ts";
import { FILTERS, request, ruleSetRequest, type FirewallScope, type Options, type RuleScope } from "./firewall.ts";

export type FormErrors = Record<string, string>;
export const LOG_LEVELS = ["emerg", "alert", "crit", "err", "warning", "notice", "info", "debug", "nolog"] as const;
export const PROTOCOLS = ["tcp", "udp", "icmp", "icmpv6", "sctp", "esp", "gre"] as const;
const TEXTS = ["macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment"] as const;

export interface RuleValues {
  kind: "own" | "group";
  by: "macro" | "proto";
  direction: string;
  action: string;
  group: string;
  macro: string;
  proto: string;
  source: string;
  dest: string;
  sport: string;
  dport: string;
  iface: string;
  log: string;
  comment: string;
  enabled: boolean;
  place: "end" | "start" | "at";
  pos: string;
}
export const newRule = (): RuleValues => ({ kind: "own", by: "macro", direction: "in", action: "ACCEPT", group: "", macro: "", proto: "", source: "", dest: "", sport: "", dport: "", iface: "", log: "", comment: "", enabled: true, place: "end", pos: "0" });
export function ruleValues(rule: ProxmoxFirewallRule): RuleValues {
  const texts = Object.fromEntries(TEXTS.map((key) => [key, rule[key] ?? ""])) as Record<(typeof TEXTS)[number], string>;
  return { ...newRule(), ...texts, kind: rule.group === null ? "own" : "group", by: rule.macro ? "macro" : "proto", direction: rule.direction, action: rule.action ?? "", group: rule.group ?? "", enabled: rule.enabled };
}
/** The rule that lets in who manages the server: the web interface of Proxmox and SetupVibe use port 8006. */
export const managementRule = (comment: string): Partial<RuleValues> => ({ by: "proto", direction: "in", action: "ACCEPT", proto: "tcp", dport: "8006", place: "start", comment });

const PORT_PROTOCOLS = new Set(["tcp", "udp", "udplite", "dccp", "sctp", "6", "17", "33", "132", "136"]);
/** ICMP keeps its type in the destination port. */
const ICMP = new Set(["icmp", "1", "icmpv6", "ipv6-icmp", "58"]);
const NAME = /^[A-Za-z][A-Za-z0-9_-]+$/;
const REFERENCE = /^(?:\+(?:(?:dc|guest|sdn)\/)?[A-Za-z][\w.-]*|(?:(?:dc|guest)\/)?[A-Za-z][A-Za-z0-9_-]+)$/;
/** An address, a network or a range; the service checks what is left. */
const isNet = (value: string, range = false) => new RegExp(`^(?:\\d{1,3}(?:\\.\\d{1,3}){3}|[\\da-fA-F]*:[\\da-fA-F:.]+)(?:/\\d{1,3}${range ? "|-[\\da-fA-F:.]+" : ""})?$`).test(value);

function portsError(value: string): string | undefined {
  if (!value) return undefined;
  const parts = value.split(",").map((part) => part.trim());
  if (parts.some((part) => /^\d+-\d+$/.test(part))) return "pve.fw.e.range";
  const numbers = parts.flatMap((part) => part.split(":"));
  const wrong = parts.some((part) => {
    if (!/^\d+(:\d+)?$/.test(part)) return !/^[A-Za-z][A-Za-z0-9-]*$/.test(part);
    const [first = 0, last = first] = part.split(":").map(Number);
    return first > 65535 || last > 65535 || first > last;
  });
  return wrong ? "pve.fw.e.port" : numbers.length > 15 ? "pve.fw.e.ports" : undefined;
}
const addressError = (value: string) => (!value || REFERENCE.test(value) || value.split(",").every((part) => isNet(part.trim(), true)) ? undefined : "pve.fw.e.address");
const only = (errors: Record<string, string | undefined>): FormErrors => Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => entry[1] !== undefined));

/** `macros` are the ones of the server, when they could be read; `max` is the last position. */
export function validateRule(raw: RuleValues, scope: RuleScope, { macros, max }: { macros?: readonly string[]; max?: number }, creating: boolean): FormErrors {
  const values = trimmed(raw);
  const { iface, macro, proto, sport, dport } = values;
  const wrongIface = !iface ? undefined : scope.kind === "guest" ? (/^net\d+$/.test(iface) ? undefined : "pve.fw.e.card") : /^[a-z][a-z0-9_]{1,20}([:.]\d+)?$/i.test(iface) ? undefined : "pve.fw.e.iface";
  const pos = creating && values.place === "at" && !(/^\d+$/.test(values.pos) && (max === undefined || Number(values.pos) <= max)) ? "pve.fw.e.position" : undefined;
  if (values.kind === "group") return only({ group: values.group ? undefined : "pve.fw.e.group", iface: wrongIface, pos });
  const byMacro = values.by === "macro";
  const ports = (value: string, icmp: boolean) => (!value || byMacro ? undefined : proto && !PORT_PROTOCOLS.has(proto.toLowerCase()) && !(icmp && ICMP.has(proto.toLowerCase())) ? "pve.fw.e.noPorts" : portsError(value));
  return only({
    macro: !byMacro ? undefined : !macro ? "pve.fw.e.required" : macros && !macros.some((name) => name.toLowerCase() === macro.toLowerCase()) ? "pve.fw.e.macro" : undefined,
    proto: byMacro ? undefined : !proto ? (sport || dport ? "pve.fw.e.proto" : undefined) : /^[a-z0-9][a-z0-9.+-]*$/i.test(proto) ? undefined : "pve.fw.e.protoName",
    sport: ports(sport, false), dport: ports(dport, true), source: addressError(values.source), dest: addressError(values.dest), iface: wrongIface, pos,
  });
}
const trimmed = (values: RuleValues): RuleValues => ({ ...values, ...Object.fromEntries(TEXTS.map((key) => [key, values[key].trim()])), pos: values.pos.trim() });

/** The texts of the rule as the form leaves them: the side that is not used is empty. */
function textsOf(values: RuleValues, row?: ProxmoxFirewallRule): Partial<Record<(typeof TEXTS)[number], string>> {
  const { macro, proto, sport, dport, ...rest } = Object.fromEntries(TEXTS.map((key) => [key, trimmed(values)[key]])) as Record<(typeof TEXTS)[number], string>;
  if (values.kind === "group") return { iface: rest.iface, comment: rest.comment };
  // A macro may come with a protocol and ports of its own, which the form does not show: they stay as they are.
  return values.by === "macro" ? { macro, ...(row?.macro ? {} : { proto: "", sport: "", dport: "" }), ...rest } : { macro: "", proto, sport, dport, ...rest };
}

/** `count` is how many rules the list has, to put the new one at the end. */
export function ruleAddRequest(connection: string, scope: RuleScope, values: RuleValues, count: number | undefined): OperationRequest {
  const { kind, direction, action, group, place, pos, enabled } = values;
  const texts = Object.fromEntries(Object.entries(textsOf(values)).filter(([, value]) => value));
  const at = place === "end" ? count : place === "at" ? Number(pos) : 0;
  return request("rule add", connection, scope, [], { ...(kind === "group" ? { "use-group": group } : { direction, action }), ...texts, ...(enabled ? {} : { disable: true as const }), ...(at ? { pos: String(at) } : {}) });
}
/** Undefined when nothing is different. */
export function ruleEditRequest(connection: string, scope: RuleScope, row: ProxmoxFirewallRule, values: RuleValues, digest: string | null): OperationRequest | undefined {
  const options: Options = {};
  if (values.kind === "group") {
    if (values.group !== row.group) options["use-group"] = values.group;
  } else {
    if (values.direction !== row.direction) options.direction = values.direction;
    if (values.action !== row.action) options.action = values.action;
  }
  for (const [key, value] of Object.entries(textsOf(values, row))) if (value !== (row[key as (typeof TEXTS)[number]] ?? "")) options[key] = value;
  if (values.enabled !== row.enabled) options[values.enabled ? "enable" : "disable"] = true;
  return Object.keys(options).length ? ruleSetRequest(connection, scope, row.pos, options, digest) : undefined;
}

/* ----------------------------------------------------------------- Objects */

export interface ObjectValues {
  name: string;
  cidr: string;
  comment: string;
  nomatch: boolean;
}
export type ObjectKind = "group" | "alias" | "ipset" | "entry";
export const NAME_MAX = { group: 18, alias: 64, ipset: 64, entry: 64 } as const;

export function validateObject(kind: ObjectKind, values: ObjectValues): FormErrors {
  const name = values.name.trim();
  const cidr = values.cidr.trim();
  const named = kind === "entry" || (NAME.test(name) && name.length <= NAME_MAX[kind]) ? undefined : "pve.fw.e.name";
  const net = !cidr ? "pve.fw.e.required" : isNet(cidr) ? undefined : "pve.fw.e.cidr";
  const entry = /\/0$/.test(cidr) ? "pve.fw.e.everything" : net === "pve.fw.e.cidr" ? (REFERENCE.test(cidr) && !cidr.startsWith("+") ? undefined : "pve.fw.e.entry") : net;
  return only({ name: named, cidr: kind === "alias" ? net : kind === "entry" ? entry : undefined });
}

/** `set` is the IP set that gets an entry. */
export function objectCreateRequest(connection: string, scope: FirewallScope, kind: ObjectKind, values: ObjectValues, set = ""): OperationRequest {
  const comment = values.comment.trim();
  const said: Options = comment ? { comment } : {};
  if (kind === "entry") return request("ipset add", connection, scope, [set, values.cidr.trim()], { ...(values.nomatch ? { nomatch: true as const } : {}), ...said });
  return request(`${kind} create`, connection, scope, [values.name.trim()], { ...(kind === "alias" ? { cidr: values.cidr.trim() } : {}), ...said });
}
/** Undefined when nothing is different. Proxmox renames only a group, and changes nothing of an IP set. */
export function objectEditRequest(connection: string, scope: FirewallScope, item: { kind: "group"; row: ProxmoxFirewallGroup } | { kind: "alias"; row: ProxmoxFirewallAlias }, values: ObjectValues): OperationRequest | undefined {
  const comment = values.comment.trim();
  const options: Options = comment === (item.row.comment ?? "") ? {} : { comment };
  const name = item.kind === "group" ? item.row.group : item.row.name;
  if (item.kind === "group" && values.name.trim() !== name) options.rename = values.name.trim();
  if (item.kind === "alias" && values.cidr.trim() !== item.row.cidr) options.cidr = values.cidr.trim();
  return Object.keys(options).length ? request(`${item.kind} set`, connection, scope, [name], options) : undefined;
}

/* ----------------------------------------------------------------- Options */

export type OptionValues = { enabled: boolean; policyIn: string; policyOut: string } & Record<ProxmoxFirewallFilter, boolean>;
export const optionValues = ({ enabled, policyIn, policyOut, filters }: ProxmoxFirewallSummary): OptionValues => ({ dhcp: false, ipfilter: false, macfilter: false, ndp: false, radv: false, ...filters, enabled, policyIn: policyIn ?? "", policyOut: policyOut ?? "" });
export function optionsRequest(connection: string, scope: FirewallScope, now: ProxmoxFirewallSummary, values: OptionValues): OperationRequest | undefined {
  const options: Options = {};
  if (values.enabled !== now.enabled) options[values.enabled ? "enable" : "disable"] = true;
  if (now.policyIn !== null && values.policyIn !== now.policyIn) options["policy-in"] = values.policyIn;
  if (now.policyOut !== null && values.policyOut !== now.policyOut) options["policy-out"] = values.policyOut;
  for (const filter of now.filters ? FILTERS : []) if (values[filter] !== now.filters![filter]) options[values[filter] ? filter : `no-${filter}`] = true;
  return Object.keys(options).length ? request("options set", connection, scope, [], options) : undefined;
}
