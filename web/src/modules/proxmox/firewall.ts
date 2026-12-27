/**
 * Firewall of Proxmox on the page (spec 0102): the levels and their tabs, the
 * commands the forms send, what a plan says and the sentences of the service
 * in the language of the page. The rules of the fields are in `firewall-form.ts`.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { api } from "../../lib/api.ts";
import type { OperationRequest, OperationView, ProxmoxFirewallAlias, ProxmoxFirewallFilter, ProxmoxFirewallGroup, ProxmoxFirewallIpset, ProxmoxFirewallQuery, ProxmoxFirewallRule, ProxmoxFirewallSummary, ProxmoxFirewallUse, ProxmoxGuest, ProxmoxIpsetEntry, ProxmoxNode, ProxmoxPortExposure } from "../../lib/types.ts";
import { firewallMessages } from "./firewall-messages.ts";
import type { Translate } from "./network.ts";

addWebMessages(firewallMessages);

/* ------------------------------------------------------------------ Levels */

/** Whose firewall is on the screen. */
export type FirewallScope = { kind: "cluster" } | { kind: "node"; node: string } | { kind: "guest"; vmid: number };
/** Where a rule is: a level, or a group of the datacenter. */
export type RuleScope = FirewallScope | { kind: "group"; group: string };
export const CLUSTER: FirewallScope = { kind: "cluster" };

/** Nodes and machines of the server, which are its levels. */
export interface FirewallPlaces {
  nodes: readonly ProxmoxNode[];
  guests: readonly ProxmoxGuest[];
}

/** Text of a level, as it is in the address and in the select. */
export const scopeId = (scope: FirewallScope) => (scope.kind === "cluster" ? "cluster" : scope.kind === "node" ? `node/${scope.node}` : `guest/${scope.vmid}`);
/** The level of the address; the datacenter when it is of another server or is gone. */
export function scopeOf(text: string | null, connection: string, { nodes, guests }: FirewallPlaces): FirewallScope {
  const [, kind, name] = text?.startsWith(`${connection}/`) ? (/^(node|guest)\/(.+)$/.exec(text.slice(connection.length + 1)) ?? []) : [];
  if (kind === "node" && nodes.some((node) => node.name === name)) return { kind, node: name! };
  if (kind === "guest" && guests.some((guest) => String(guest.vmid) === name)) return { kind, vmid: Number(name) };
  return CLUSTER;
}
export const queryOf = (scope: FirewallScope): ProxmoxFirewallQuery => (scope.kind === "node" ? { node: scope.node } : scope.kind === "guest" ? { guest: scope.vmid } : {});
/** What a level is called where a privilege is asked: the node or the vmid. */
export const scopeName = (scope: FirewallScope) => (scope.kind === "node" ? scope.node : scope.kind === "guest" ? String(scope.vmid) : "");
/** The node of a level that does not answer. */
export function offlineNode(scope: FirewallScope, { nodes, guests }: FirewallPlaces): string | undefined {
  const name = scope.kind === "node" ? scope.node : scope.kind === "guest" ? guests.find((guest) => guest.vmid === scope.vmid)?.node : undefined;
  return nodes.find((node) => node.name === name)?.status === "offline" ? name : undefined;
}

/* -------------------------------------------------------------------- Tabs */

export type FirewallTab = "rules" | "groups" | "aliases" | "ipsets" | "options";
export const TAB_ICONS = { rules: "security", groups: "groups", aliases: "network", ipsets: "network", options: "settings" } as const;
export const tabsOf = (scope: FirewallScope): readonly FirewallTab[] =>
  scope.kind === "cluster" ? ["rules", "groups", "aliases", "ipsets", "options"] : scope.kind === "node" ? ["rules", "options"] : ["rules", "aliases", "ipsets", "options"];

/** One line of a list, with what it is. */
export type FirewallItem =
  | { kind: "rule"; row: ProxmoxFirewallRule }
  | { kind: "group"; row: ProxmoxFirewallGroup }
  | { kind: "alias"; row: ProxmoxFirewallAlias }
  | { kind: "ipset"; row: ProxmoxFirewallIpset };
export type FirewallKind = FirewallItem["kind"];
export const KIND: Record<Exclude<FirewallTab, "options">, FirewallKind> = { rules: "rule", groups: "group", aliases: "alias", ipsets: "ipset" };

export const itemId = (item: FirewallItem) => (item.kind === "rule" ? String(item.row.pos) : item.kind === "group" ? item.row.group : item.row.name);
export const itemKey = (connection: string, item: FirewallItem) => `${connection}/${itemId(item)}`;

export type ReadFirewall = typeof api.proxmoxFirewall;
export interface FirewallListData {
  items: FirewallItem[];
  /** Digest of the rules that were read, which every change of one carries. */
  digest: string | null;
  notRead: string[];
}
export async function readList(read: ReadFirewall, connection: string, scope: FirewallScope, tab: FirewallTab): Promise<FirewallListData> {
  const none = { items: [], digest: null, notRead: [] };
  const level = queryOf(scope);
  switch (tab) {
    case "rules": {
      const { rules, digest } = await read(connection, "rules", level);
      return { ...none, items: rules.map((row) => ({ kind: "rule", row })), digest };
    }
    case "groups": {
      const { groups, notRead } = await read(connection, "groups", level);
      return { ...none, items: groups.map((row) => ({ kind: "group", row })), notRead };
    }
    case "aliases": return { ...none, items: (await read(connection, "aliases", level)).aliases.map((row) => ({ kind: "alias", row })) };
    case "ipsets": return { ...none, items: (await read(connection, "ipsets", level)).ipsets.map((row) => ({ kind: "ipset", row })) };
    case "options": return none;
  }
}

/** The state of a level, and whether the firewall of the datacenter is on; null when that is not known. */
export interface LevelState {
  firewall: ProxmoxFirewallSummary;
  cluster: boolean | null;
}
export async function readState(read: ReadFirewall, connection: string, scope: FirewallScope): Promise<LevelState> {
  const { firewall } = await read(connection, "summary", queryOf(scope));
  if (scope.kind === "cluster") return { firewall, cluster: firewall.enabled };
  if (firewall.enabled) return { firewall, cluster: firewall.effective };
  // A level that is off does not tell whether the one of the datacenter is on.
  return { firewall, cluster: await read(connection, "summary", {}).then((above) => above.firewall.enabled, () => null) };
}

/* ---------------------------------------------------------------- Commands */

export type Options = Record<string, string | true>;
const levelOptions = (scope: RuleScope): Options => (scope.kind === "node" ? { node: scope.node } : scope.kind === "guest" ? { guest: String(scope.vmid) } : scope.kind === "group" ? { group: scope.group } : {});
export const request = (words: string, connection: string, scope: RuleScope, args: string[], options: Options = {}): OperationRequest => ({ command: ["proxmox", "firewall", ...words.split(" ")], args, options: { connection, ...levelOptions(scope), ...options }, fixed: ["--yes"] });

/** A rule is only its position, so each change says from which list it was chosen. */
const expecting = (digest: string | null): Options => (digest ? { expect: digest } : {});
export const ruleSetRequest = (connection: string, scope: RuleScope, pos: number, options: Options, digest: string | null) => request("rule set", connection, scope, [String(pos)], { ...options, ...expecting(digest) });
export const toggleRequest = (connection: string, scope: RuleScope, rule: ProxmoxFirewallRule, digest: string | null) => ruleSetRequest(connection, scope, rule.pos, rule.enabled ? { disable: true } : { enable: true }, digest);
export const moveRequest = (connection: string, scope: RuleScope, pos: number, to: number, digest: string | null) => request("rule move", connection, scope, [String(pos)], { to: String(to), ...expecting(digest) });

/** What a removal is about. */
export type FirewallRemoval = { kind: "rule"; scope: RuleScope; row: ProxmoxFirewallRule; digest: string | null } | { kind: "group" | "alias" | "ipset"; scope: FirewallScope; name: string } | { kind: "entry"; scope: FirewallScope; name: string; entry: ProxmoxIpsetEntry };
export function removeRequest(connection: string, removal: FirewallRemoval): OperationRequest {
  if (removal.kind === "rule") return request("rule remove", connection, removal.scope, [String(removal.row.pos)], expecting(removal.digest));
  if (removal.kind === "entry") return request("ipset delete", connection, removal.scope, [removal.name, removal.entry.cidr]);
  return request(`${removal.kind} remove`, connection, removal.scope, [removal.name]);
}

/* ------------------------------------------------------------------- Plans */

export type PlannedRule = Omit<ProxmoxFirewallRule, "coversManagement">;
/** What the plans of the commands bring; each one has its own part. */
export interface FirewallPlan {
  digest?: string | null;
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  management?: ProxmoxPortExposure | null;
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
  entry?: ProxmoxIpsetEntry;
  entries?: ProxmoxIpsetEntry[];
  needsForce?: boolean;
  usedBy?: ProxmoxFirewallUse[];
  notRead?: string[];
}
export const firewallPlan = (view: OperationView | undefined): FirewallPlan | undefined => (view?.plan?.data as { plan?: FirewallPlan } | null | undefined)?.plan;
export const changesNothing = (plan: FirewallPlan | undefined) => Boolean(plan && (plan.changes ? !plan.changes.length : plan.to !== undefined && plan.to === plan.pos));
/** The run was refused because something changed after it was read. */
export const isStaleMessage = (message: string | undefined) => /changed since they were read|no longer the ones shown|detected modified configuration/i.test(message ?? "");
/** Level of the rule that is missing: the one of the node when it is a node that drops the port. */
export function managementScope(command: string | null | undefined): FirewallScope {
  const node = /--node (\S+)/.exec(command ?? "")?.[1];
  return node ? { kind: "node", node } : CLUSTER;
}

/* ------------------------------------------------------------------- Words */

export const actionText = (action: string | null, t: Translate) => (action === "ACCEPT" || action === "DROP" || action === "REJECT" ? t(`pve.fw.act.${action}`) : (action ?? "—"));
export const directionText = (direction: string, t: Translate) => (["in", "out", "group", "forward"].includes(direction) ? t(`pve.fw.dir.${direction}`) : direction);
/** What a rule matches, in one line: its group, its macro or its protocol and ports. */
export function matchText(rule: PlannedRule, t: Translate): string {
  if (rule.group !== null) return t("pve.fw.useOf", { name: rule.group });
  const port = rule.dport && (rule.proto && !rule.macro ? t("pve.fw.port", { proto: rule.proto, port: rule.dport }) : t("pve.fw.onlyPort", { port: rule.dport }));
  return [rule.macro, port || rule.proto, rule.sport && t("pve.fw.fromPort", { port: rule.sport })].filter(Boolean).join(" ") || t("pve.fw.anything");
}

export const FILTERS: readonly ProxmoxFirewallFilter[] = ["dhcp", "ipfilter", "macfilter", "ndp", "radv"];
const isFilter = (field: string) => (FILTERS as readonly string[]).includes(field);
/** Label of a field of a plan; `name` is what the plan of a group calls its new name. */
export const changeLabel = (field: string, about: "rule" | "other", t: Translate) => (field === "enabled" ? t(about === "rule" ? "pve.fw.state" : "pve.fw.firewall") : field === "cidr" ? t("pve.fw.address") : isFilter(field) ? t(`pve.fw.o.${field}`) : t(`pve.fw.${field}`));
export function changeText(field: string, value: string | null, about: "rule" | "other", t: Translate): string {
  if (field === "enabled" || isFilter(field)) return t(`pve.fw.${value === "on" ? "on" : "off"}${about === "rule" ? "Rule" : ""}`);
  if (field === "action" || field === "policyIn" || field === "policyOut") return actionText(value, t);
  if (field === "direction") return directionText(value ?? "", t);
  return value || t("pve.sg.none");
}

/** A place the service names, such as `datacenter rule 3` or `guest 100 IP set office`, in the language of the page; what is none of them is shown as it came. */
export function placeText(place: string, t: Translate): string {
  const inside = /^(.+), (group \S+ rule \d+)$/.exec(place);
  if (inside) return `${placeText(inside[1]!, t)}, ${placeText(inside[2]!, t)}`;
  const rule = /^(?:(datacenter)|(node|guest|group) (\S+)) rule (\d+)$/.exec(place);
  if (rule) return t(`pve.fw.p.rule.${rule[1] ? "cluster" : rule[2]}`, { pos: rule[4]!, name: rule[3] ?? "" });
  const set = /^(?:guest (\d+) )?IP set (\S+)$/.exec(place);
  if (set) return set[1] ? t("pve.fw.p.setGuest", { name: set[2]!, vmid: set[1] }) : t("pve.fw.p.set", { name: set[2]! });
  if (place === "datacenter") return t("pve.fw.level.cluster");
  const level = /^(node|guest) (\S+)$/.exec(place);
  if (level) return level[1] === "node" ? t("pve.fw.level.node", { name: level[2]! }) : `${t("pve.fw.level.guest")} ${level[2]}`;
  return place;
}

/** Why the management is not covered; each pattern takes its sentence out, and what is left is shown as it came. */
export function reasonText(reason: string, t: Translate): string {
  const REASONS: ReadonlyArray<[RegExp, (found: string[]) => string]> = [
    [/the rules(?: of the datacenter)? could not be read: (.+?)(?= Proxmox itself accepts|$)/, ([why]) => `${t("pve.fw.r.unread")}: ${why!.replace(/\.$/, "")}`],
    [/no rule of the datacenter or of the node accepts port \d+ from SetupVibe/, () => t("pve.fw.r.none")],
    [/([^;]+?) drops port \d+ before any rule that accepts it/, ([place]) => t("pve.fw.r.drops", { place: placeText(place!, t) })],
    [/([^;]+?) accepts it only on (\S+), which may not be the interface SetupVibe comes in by/, ([place, value]) => t("pve.fw.r.iface", { place: placeText(place!, t), value: value! })],
    [/([^;]+?) accepts it only from port (\S+), and whether SetupVibe is in it is not known/, ([place, value]) => t("pve.fw.r.sport", { place: placeText(place!, t), value: value! })],
    [/([^;]+?) accepts it only from (\S+), and the address SetupVibe connects from is not known/, ([place, value]) => t("pve.fw.r.source", { place: placeText(place!, t), value: value! })],
    [/([^;]+?) accepts it only to (\S+), and whether SetupVibe is in it is not known/, ([place, value]) => t("pve.fw.r.dest", { place: placeText(place!, t), value: value! })],
    [/([^;]+?) is also before what Proxmox itself accepts from the IP set management and from the local network of the node/, ([place]) => t("pve.fw.r.beforeBuiltin", { place: placeText(place!.trim(), t) })],
    [/Proxmox itself accepts ports .+? needs a rule/, () => t("pve.fw.r.builtin")],
  ];
  const found: string[] = [];
  let rest = reason;
  for (const [pattern, say] of REASONS) {
    const match = pattern.exec(rest);
    if (!match) continue;
    found.push(say(match.slice(1)));
    rest = rest.replace(pattern, "");
  }
  const left = rest.replace(/^[;.\s]+|[;.\s]+$/g, "");
  return [...found, ...(left ? [left] : [])].join("; ");
}

/** The notes of a plan, without the one about the management, which has its own place. */
export function planNotes(plan: Pick<FirewallPlan, "warning" | "management" | "managementCommand">, t: Translate): string[] {
  const lockout = `SetupVibe and the web interface of Proxmox may become unreachable: ${plan.management?.reason}.`;
  let rest = (plan.warning ?? "").replace(lockout, "").replace("This local connection does not use that port.", "").trim();
  const notes: string[] = [];
  if (rest.includes("It accepts from anywhere:")) {
    notes.push(t("pve.fw.w.open"));
    rest = rest.replace(/It accepts from anywhere: [^.]+\./, "").trim();
  }
  const policy = /The input policy is (\w+): only what a rule accepts comes in\./.exec(rest);
  if (policy) {
    notes.push(t("pve.fw.w.policy", { policy: actionText(policy[1]!, t) }));
    rest = rest.replace(policy[0], "").trim();
  }
  return rest ? [...notes, rest] : notes;
}
