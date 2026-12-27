/**
 * Cluster and high availability of Proxmox in its screen (spec 0103, FR-007):
 * the state of the cluster, its four lists and how a row of each one reads, the
 * detail, the command that each change runs, and the words of its plan and of
 * its result. The forms are in `proxmox-cluster-forms.ts`.
 *
 * Proxmox lets only `root@pam` itself create a cluster and remove a node, and
 * the entry in one asks for the credential of another node. What the connection
 * cannot do has a plan with the `pvecm` command to run on the node, in the
 * place of the confirmation, and nothing here runs it. The entry never runs from
 * SetupVibe, on any connection. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { CONSOLE_VIEWERS, HA_SHUTDOWN_POLICIES, MIGRATION_TYPES, type ClusterNode, type ClusterOption, type ClusterOptionName, type ClusterStatus, type HaGroup, type HaGroupNode, type HaResource, type HaStatus, type JoinInfo } from "../proxmox/cluster.ts";
import { hasText, tr, type TextKey } from "./i18n.ts";
import { needText } from "./proxmox-access.ts";
import type { Line } from "./proxmox-create.ts";
import type { CommandRequest, Failure, StateLook } from "./proxmox-data.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** Keys of the panel. `panel` opens it from anywhere in the screen; the others act inside it, where ← and → change the list. `join` is the guide on a server alone and, in a cluster, the data another node needs to join. */
export const CLUSTER_KEYS = { panel: "]", create: "n", edit: "i", remove: "d", migrate: "m", relocate: "r", join: "e", filter: "/" } as const;

export type ClusterTab = "nodes" | "ha" | "groups" | "options";
/** The lists of the server: one that is alone has no high availability. */
export const clusterTabs = (state: ClusterStatus | undefined): readonly ClusterTab[] => (state?.clustered === false ? ["nodes", "options"] : ["nodes", "ha", "groups", "options"]);

/** An option of the datacenter as a line of its list; `other` is one that SetupVibe only reads. */
export interface OptionRow { name: string; value: string | null; fallback: string; other: boolean }
export type ClusterItem = { tab: "nodes"; entry: ClusterNode } | { tab: "ha"; entry: HaResource } | { tab: "groups"; entry: HaGroup } | { tab: "options"; entry: OptionRow };
/** What a read of a list brings. The nodes come with the state of the cluster. */
export interface ClusterRead {
  items: ClusterItem[];
  /** False on a server that has rules in the place of the groups. */
  supported: boolean;
  /** False when Proxmox left options out, for lack of a privilege. */
  complete: boolean;
  /** State of the manager of the high availability; null when it was not read. */
  manager: HaStatus | null;
}
export const nodeRead = ({ nodes }: ClusterStatus): ClusterRead => ({ items: nodes.map((entry) => ({ tab: "nodes", entry })), supported: true, complete: true, manager: null });
export const optionRows = (options: ClusterOption[], other: Array<{ name: string; value: string }>): ClusterItem[] => [
  ...options.map(({ name, value, default: fallback }): ClusterItem => ({ tab: "options", entry: { name, value, fallback, other: false } })),
  ...other.map(({ name, value }): ClusterItem => ({ tab: "options", entry: { name, value, fallback: "", other: true } })),
];

/** Name of a machine by its `vm:100`; the id itself when the machine is not known. */
export type NameOf = (sid: string) => string;
export const machineName = ({ vmid, name }: { vmid: number; name: string }): string => (name ? `${clean(name)} (${vmid})` : String(vmid));
const machines = (guests: Array<{ vmid: number; name: string }>) => guests.map(machineName).join(", ");

/* ------------------------------------------------------------------ Jobs */

const KINDS = {
  clusterOptions: ["cluster", "options", "set"], clusterCreate: ["cluster", "create"], clusterJoin: ["cluster", "join"], clusterNodeRemove: ["cluster", "node", "remove"],
  haAdd: ["ha", "resource", "add"], haSet: ["ha", "resource", "set"], haRemove: ["ha", "resource", "remove"], haMigrate: ["ha", "resource", "migrate"], haRelocate: ["ha", "resource", "relocate"],
  haGroupCreate: ["ha", "group", "create"], haGroupSet: ["ha", "group", "set"], haGroupRemove: ["ha", "group", "remove"],
} as const;
export type ClusterJobKind = keyof typeof KINDS;
/** A change of the cluster. `name` is what the titles show. */
export interface ClusterJob { kind: ClusterJobKind; connection: string; name: string; args: string[]; options: Options }

export const isClusterJob = (job: { kind: string }): job is ClusterJob => job.kind in KINDS;
const moves = ({ kind }: ClusterJob) => kind === "haMigrate" || kind === "haRelocate";
const removes = ({ kind }: ClusterJob) => kind.endsWith("Remove");
export function clusterKeyOf(job: ClusterJob): string {
  switch (job.kind) {
    case "clusterJoin": return CLUSTER_KEYS.join;
    case "haMigrate": return CLUSTER_KEYS.migrate;
    case "haRelocate": return CLUSTER_KEYS.relocate;
    case "clusterCreate": case "haAdd": case "haGroupCreate": return CLUSTER_KEYS.create;
    default: return removes(job) ? CLUSTER_KEYS.remove : CLUSTER_KEYS.edit;
  }
}
export const clusterTitle = (job: ClusterJob): string => tr(`px.clu.a.${job.kind}`);

/** What the screen reads of the plan of any of the changes. */
export interface ClusterPlanData {
  changes?: Array<{ field: string; current: string | null; next: string | null }>;
  warning?: string | null;
  refusal?: string | null;
  command?: string;
  /** Node of the connection. */
  node?: string;
  name?: string;
  state?: string;
  group?: string | null;
  maxRestart?: number;
  maxRelocate?: number;
  comment?: string | null;
  resource?: HaResource;
  current?: HaGroup;
  nodes?: HaGroupNode[];
  restricted?: boolean;
  nofailback?: boolean;
  from?: string | null;
  target?: string;
  links?: string[];
  hostname?: string;
  fingerprint?: string;
  removed?: string;
  guests?: Array<{ vmid: number; name: string }>;
  votes?: { expected: number; total: number; needed: number };
  method?: string;
  path?: string;
}
const planOf = (data: unknown) => (data ?? {}) as ClusterPlanData;

/** What the person runs on the node, for what does not run from here; undefined when the plan can be confirmed. */
export function clusterManual(job: { kind: string }, data: unknown): { why: string; node: string; command: string } | undefined {
  const { refusal, command, node = "" } = planOf(data);
  if (!isClusterJob(job) || !command || !(refusal || job.kind === "clusterJoin")) return undefined;
  return { why: tr(job.kind === "clusterJoin" ? "px.clu.r.join" : job.kind === "clusterCreate" ? "px.clu.r.create" : "px.clu.r.remove"), node: tr("px.clu.r.run", { name: clean(node) }), command: clean(command) };
}

/** The name that is typed before a cluster is created or a node is removed. */
export const clusterTyped = (job: ClusterJob, data: unknown): string | undefined => ((job.kind === "clusterCreate" || job.kind === "clusterNodeRemove") && !clusterManual(job, data) ? job.args[0] : undefined);

/** The command of the change. The one of the entry in a cluster is only asked for its plan. */
export function clusterRequest(job: ClusterJob): CommandRequest {
  const confirm: Options = job.kind === "clusterCreate" ? { "confirm-name": job.args[0]! } : job.kind === "clusterNodeRemove" ? { "confirm-node": job.args[0]! } : {};
  return { path: [...KINDS[job.kind]], args: job.args, options: { connection: job.connection, ...job.options, ...confirm, ...(job.kind === "clusterJoin" ? {} : { yes: true }) } };
}

export const resourceJob = (kind: "haAdd" | "haSet" | "haRemove" | "haMigrate" | "haRelocate", connection: string, row: { vmid: number; name: string }, options: Options = {}): ClusterJob => ({ kind, connection, name: machineName(row), args: [String(row.vmid)], options });
export const namedJob = (kind: "haGroupCreate" | "haGroupSet" | "haGroupRemove" | "clusterCreate" | "clusterNodeRemove", connection: string, name: string, options: Options = {}): ClusterJob => ({ kind, connection, name, args: [name], options });
export const clusterRemoval = (connection: string, item: Exclude<ClusterItem, { tab: "options" }>): ClusterJob => (item.tab === "nodes" ? namedJob("clusterNodeRemove", connection, item.entry.name) : item.tab === "ha" ? resourceJob("haRemove", connection, item.entry) : namedJob("haGroupRemove", connection, item.entry.group));

/** The list where the item of a change is once it ran, and its line there. */
export const clusterMade = ({ kind, args }: ClusterJob): { tab: ClusterTab; id: string } | undefined => (kind === "haAdd" ? { tab: "ha", id: args[0]! } : kind === "haGroupCreate" ? { tab: "groups", id: args[0]! } : undefined);

/** Why a node is not removed from here; undefined when it may be. */
export const nodeRemovalRefusal = ({ local, online }: ClusterNode): string | undefined => (local ? tr("px.clu.whyLocal") : online ? tr("px.clu.whyOnline") : undefined);
export const refusedCluster = (message: string): Failure => ({ kind: "cluster-refused", message });

/* ----------------------------------------------------------------- Words */

const oneLine = (text: string) => clean(text).replace(/\s+/g, " ").trim();
const yes = (on: boolean) => tr(on ? "px.yes" : "px.no");
/** A sentence of a value that is one of a few; what is none of them is shown as it came. */
const known = (key: string, value: string) => (hasText(key) ? tr(key as TextKey) : clean(value));

const RESOURCE_TONES: Record<string, Tone> = { started: "ok", stopped: "dim", disabled: "dim", ignored: "dim", error: "error", fence: "error" };
const SYMBOLS = { ok: "●", dim: "○", error: "✗", warn: "…" } as const;
export const stateWord = (state: string): string => known(`px.clu.s.${state}`, state);
/** The present state of a machine; what is on its way to another state has the sign of a wait. */
export function resourceLook(state: string | null): StateLook {
  if (!state) return { symbol: "?", word: tr("px.clu.unseen"), tone: "dim" };
  const tone = RESOURCE_TONES[state] ?? "warn";
  return { symbol: SYMBOLS[tone as keyof typeof SYMBOLS], word: stateWord(state), tone };
}
const MANAGER: ReadonlyArray<readonly [RegExp, TextKey, keyof typeof SYMBOLS]> = [[/^active/, "px.clu.m.active", "ok"], [/^idle/, "px.clu.m.idle", "dim"], [/dead/, "px.clu.m.dead", "error"], [/maintenance/, "px.clu.m.maintenance", "warn"]];
function managerLook(state: string): StateLook {
  const found = MANAGER.find(([pattern]) => pattern.test(state));
  return found ? { symbol: SYMBOLS[found[2]], word: tr(found[1]), tone: found[2] } : { symbol: "?", word: clean(state), tone: "warn" };
}
/** The master of the high availability and how it is, for the header of its list. */
export function managerParts(manager: HaStatus | null): Array<{ text: string; tone: Tone }> {
  if (!manager) return [{ text: `! ${tr("px.clu.managerUnread")}`, tone: "warn" }];
  if (!manager.master) return [{ text: `○ ${tr("px.clu.noMaster")}`, tone: "dim" }];
  const look = managerLook(manager.masterState ?? "");
  return [{ text: tr("px.clu.master", { name: clean(manager.master) }), tone: undefined }, ...(manager.masterState ? [{ text: `${look.symbol} ${look.word}`, tone: look.tone }] : [])];
}

/** Whether the cluster has quorum, in the words of the header. */
export const quorumLook = ({ name, quorate }: ClusterStatus): StateLook => (quorate ? { symbol: "●", word: `${clean(name ?? "")} · ${tr("px.clu.quorate")}`, tone: "ok" } : { symbol: "✗", word: `${clean(name ?? "")} · ${tr("px.clu.inquorate")}`, tone: "error" });

const DEFAULTS: Record<string, TextKey> = { "chosen by Proxmox": "px.clu.d.proxmox", "the one of the browser": "px.clu.d.browser", "the one of the cluster": "px.clu.d.cluster", "no limit": "px.clu.d.noLimit", "root@<node>": "px.clu.d.root", none: "px.clu.d.none" };
const CHOICES: Partial<Record<string, readonly string[]>> = { console: CONSOLE_VIEWERS, migrationType: MIGRATION_TYPES, haShutdownPolicy: HA_SHUTDOWN_POLICIES } satisfies Partial<Record<ClusterOptionName, readonly string[]>>;
/** The value of an option in words, when it is one of a few. */
export const optionText = (name: string, value: string): string => (CHOICES[name]?.includes(value) ? known(`px.clu.v.${name}.${value}`, value) : oneLine(value));
/** What Proxmox does without the option, which the core tells in English. */
export const defaultText = (name: string, fallback: string): string => (DEFAULTS[fallback] ? tr(DEFAULTS[fallback]) : optionText(name, fallback));
export const optionLabel = (name: string): string => known(`px.clu.o.${name}`, name);

const nodesText = (nodes: readonly HaGroupNode[]) => nodes.map(({ node, priority }) => (priority ? `${clean(node)}:${priority}` : clean(node))).join(", ");
const votesText = (n: number) => (n === 1 ? tr("px.clu.oneVote") : tr("px.clu.nVotes", { n }));

/* ----------------------------------------------------------------- Lists */

export const clusterId = ({ tab, entry }: ClusterItem): string => (tab === "ha" ? String(entry.vmid) : tab === "groups" ? entry.group : entry.name);
/** What the row and the titles call it. */
export const clusterName = ({ tab, entry }: ClusterItem): string => (tab === "ha" ? machineName(entry) : tab === "groups" ? clean(entry.group) : tab === "options" ? optionLabel(entry.name) : clean(entry.name));

export function clusterItemState({ tab, entry }: ClusterItem): StateLook {
  switch (tab) {
    case "nodes": return entry.online ? { symbol: "●", word: tr("px.clu.online"), tone: "ok" } : { symbol: "✗", word: tr("px.clu.offline"), tone: "error" };
    case "ha": return resourceLook(entry.status);
    case "groups": return entry.usedBy.length ? { symbol: "●", word: tr("px.clu.nUses", { n: entry.usedBy.length }), tone: "ok" } : { symbol: "○", word: tr("px.clu.unused"), tone: "dim" };
    case "options": return entry.other ? { symbol: "◇", word: tr("px.clu.readOnly"), tone: undefined } : entry.value === null ? { symbol: "○", word: tr("px.clu.isDefault"), tone: "dim" } : { symbol: "◆", word: tr("px.clu.isSet"), tone: "ok" };
  }
}

/** What is under the first line of a row. */
export function clusterParts({ tab, entry }: ClusterItem): string[] {
  switch (tab) {
    case "nodes": return [...(entry.address ? [clean(entry.address)] : []), ...(entry.id ? [tr("px.clu.idOf", { id: entry.id })] : []), ...(entry.votes === null ? [] : [votesText(entry.votes)])];
    case "ha": return [clean(entry.node ?? "—"), ...(entry.group ? [tr("px.clu.groupOf", { name: clean(entry.group) })] : []), ...(entry.state === entry.status ? [] : [tr("px.clu.askedFor", { state: stateWord(entry.state) })]), ...(entry.comment ? [oneLine(entry.comment)] : [])];
    case "groups": return [nodesText(entry.nodes), ...(entry.restricted ? [tr("px.clu.restricted").toLowerCase()] : []), ...(entry.nofailback ? [tr("px.clu.nofailback").toLowerCase()] : []), ...(entry.comment ? [oneLine(entry.comment)] : [])];
    case "options": return [entry.value === null ? defaultText(entry.name, entry.fallback) : optionText(entry.name, entry.value)];
  }
}
/** Marks of a row, each one with a symbol and a word. */
export const clusterMarks = ({ tab, entry }: ClusterItem): string[] => (tab === "nodes" && entry.local ? [`◆ ${tr("px.clu.local")}`] : []);

/** Whether the typed text is in what the row and its detail show. */
export function clusterMatches(item: ClusterItem, text: string): boolean {
  const links = item.tab === "nodes" ? item.entry.links.map((link) => link.address) : [];
  return [clusterId(item), clusterName(item), clusterItemState(item).word, ...clusterParts(item), ...clusterMarks(item), ...links].join("\n").toLowerCase().includes(text.trim().toLowerCase());
}

/* ---------------------------------------------------------------- Detail */

/** A label once and its values under each other. */
const listed = (label: TextKey, values: string[], none: TextKey): Line[] => (values.length ? values.map((value, i) => ({ label: i ? " " as TextKey : label, value })) : [{ label, value: tr(none), tone: "dim" }]);
const optional = (label: TextKey, value: string | null | undefined): Line[] => (value ? [{ label, value: oneLine(value) }] : []);
const stateLine = ({ symbol, word, tone }: StateLook, label: TextKey = "px.d.state"): Line => ({ label, value: `${symbol} ${word}`, tone });

const resourceLines = ({ type, state, status, node, group, maxRestart, maxRelocate, comment }: HaResource): Line[] => [
  { label: "px.clu.requested", value: stateWord(state) }, stateLine(resourceLook(status), "px.clu.current"), { label: "px.d.node", value: clean(node ?? "—") },
  group ? { label: "px.clu.group", value: clean(group) } : { label: "px.clu.group", value: tr("px.clu.anyNode"), tone: "dim" },
  { label: "px.clu.restarts", value: String(maxRestart) }, { label: "px.clu.relocates", value: String(maxRelocate) }, { label: "px.d.type", value: tr(type === "ct" ? "px.type.lxc" : "px.type.vm") }, ...optional("px.clu.comment", comment),
];
const groupLines = ({ nodes, restricted, nofailback, comment }: Pick<HaGroup, "nodes" | "restricted" | "nofailback" | "comment">): Line[] => [
  { label: "px.clu.tab.nodes", value: nodesText(nodes) }, { label: "px.clu.restricted", value: yes(restricted) }, { label: "px.clu.nofailback", value: yes(nofailback) }, ...optional("px.clu.comment", comment),
];

/** The fields of a line, and what each one is for. */
export function clusterLines(item: ClusterItem, nameOf: NameOf): Line[] {
  const { tab, entry } = item;
  switch (tab) {
    case "nodes": return [
      stateLine(clusterItemState(item)), ...(entry.local ? [{ label: "px.clu.connection" as const, value: tr("px.clu.localLong") }] : []), ...(entry.id ? [{ label: "px.clu.corosync" as const, value: String(entry.id) }] : []),
      ...optional("px.clu.address", entry.address), ...(entry.votes === null ? [] : [{ label: "px.clu.nodeVotes" as const, value: String(entry.votes) }, ...listed("px.clu.links", entry.links.map(({ link, address }) => `${link}: ${clean(address)}`), "px.clu.noLinks")]),
    ];
    case "ha": return resourceLines(entry);
    case "groups": return [...groupLines(entry), ...listed("px.clu.usedBy", entry.usedBy.map(nameOf), "px.clu.unused")];
    case "options": {
      const help = `px.clu.oh.${entry.name}`;
      return [
        stateLine(clusterItemState(item)), ...(entry.value === null ? [] : [{ label: "px.clu.value" as const, value: optionText(entry.name, entry.value) }]), ...(entry.other ? [] : [{ label: "px.clu.default" as const, value: defaultText(entry.name, entry.fallback), tone: "dim" as const }]),
        { label: "px.clu.meaning", value: entry.other ? tr("px.clu.otherHelp") : known(help, "—") },
      ];
    }
  }
}

/** What another node needs to join the cluster of this one. */
export const joinLines = ({ node, address, fingerprint }: JoinInfo): Line[] => [
  { label: "px.d.node", value: clean(node ?? "—") }, { label: "px.clu.address", ...(address ? { value: clean(address) } : { value: tr("px.clu.joinMissing"), tone: "warn" as const }) },
  { label: "px.clu.fingerprint", ...(fingerprint ? { value: clean(fingerprint) } : { value: tr("px.clu.joinMissing"), tone: "warn" as const }) },
];

/* ----------------------------------------------------------------- Plans */

type Known = readonly [pattern: RegExp, key: TextKey, values?: (match: RegExpExecArray) => Record<string, string>];
/** What the core warns about, in English. The machines come by their ids. */
const WARNINGS: readonly Known[] = [
  [/With insecure, the memory of the machines is not encrypted on its way to the other node[^.]*\./, "px.clu.w.insecure"],
  [/The machine is \w+, and the high availability turns the machine off\./, "px.clu.w.turnsOffNow"],
  [/The machine is stopped, and the high availability starts it\./, "px.clu.w.starts"],
  [/The high availability turns the machine off, and does not take it to another node when its node fails\./, "px.clu.w.disables"],
  [/The high availability turns the machine off\./, "px.clu.w.turnsOff"],
  [/The high availability turns the machine on, if it is off\./, "px.clu.w.turnsOn"],
  [/While it is ignored, the high availability neither watches it nor moves it\./, "px.clu.w.ignored"],
  [/The group (\S+) does not have (\S+), where the machine is: the high availability moves it to (.+?)\.(?=\s|$)/, "px.clu.w.leaves", (match) => ({ group: match[1]!, node: match[2]!, nodes: match[3]!.replaceAll(" or ", ", ") })],
  [/The high availability may move what is in the group: (.+?)\.(?=\s|$)/, "px.clu.w.groupMoves", (match) => ({ names: match[1]! })],
  [/The machine is turned off and started again on (\S+)\.(?=\s|$)/, "px.clu.w.relocate", (match) => ({ node: match[1]! })],
  [/A container does not move while it runs: it is turned off and started again on (\S+)\.(?=\s|$)/, "px.clu.w.container", (match) => ({ node: match[1]! })],
  [/The machine stays as it is, and is no longer watched[^.]*\./, "px.clu.w.unwatched"],
];
/** The warnings of a plan, each in its own sentence; one that is not known stays as it came. */
function planNotes(warning: string | null | undefined, nameOf: NameOf): string[] {
  let rest = clean(warning ?? "");
  const notes: string[] = [];
  for (const [pattern, key, values] of WARNINGS) {
    const match = pattern.exec(rest);
    if (!match) continue;
    rest = rest.replace(match[0], "").trim();
    const found = values?.(match) ?? {};
    if (found.names) found.names = found.names.split(", ").map(nameOf).join(", ");
    notes.push(tr(key, found));
  }
  return rest ? [...notes, rest] : notes;
}

/** What the change does or, after `!`, what it may cost: one sentence to a line. */
export function clusterNotes(job: ClusterJob, data: unknown, nameOf: NameOf): string[] {
  const { warning, node = "", removed = "", guests = [], votes } = planOf(data);
  switch (job.kind) {
    case "clusterCreate": return [`! ${tr("px.clu.w.create")}`];
    case "clusterJoin": return [
      `! ${tr("px.clu.w.joinEmpty", { name: clean(node) })}${guests.length ? ` ${tr("px.clu.w.joinGuests", { names: machines(guests) })}` : ""}`,
      `! ${tr("px.clu.w.joinConfig")}`, `! ${tr("px.clu.w.joinDrop")}`,
    ];
    case "clusterNodeRemove": return [
      `! ${tr("px.clu.w.removed", { name: clean(removed) })}`, ...(guests.length ? [`! ${tr("px.clu.w.removedGuests", { names: machines(guests) })}`] : []),
      ...(votes ? [tr("px.clu.w.votesAfter", { total: votes.total, expected: votes.expected, needed: votes.needed })] : []),
    ];
    default: {
      const notes = planNotes(warning, nameOf).map((note) => `! ${note}`);
      if (notes.length) return notes;
      return [removes(job) ? `! ${tr("px.ac.about.remove")}` : tr(job.kind === "haMigrate" ? "px.clu.about.migrate" : job.kind === "haAdd" ? "px.clu.about.add" : job.kind === "haGroupCreate" ? "px.ac.about.create" : "px.ac.about.set")];
    }
  }
}

const CHANGE_LABELS: Record<string, TextKey> = { state: "px.clu.requested", group: "px.clu.group", maxRestart: "px.clu.restarts", maxRelocate: "px.clu.relocates", comment: "px.clu.comment", nodes: "px.clu.tab.nodes", restricted: "px.clu.restricted", nofailback: "px.clu.nofailback" };
function changeText(field: string, value: string | null): string {
  if (field === "group") return value ? clean(value) : tr("px.clu.none");
  if (field === "restricted" || field === "nofailback") return yes(value === "yes");
  if (!value) return tr("px.jb.unset");
  return field === "state" ? stateWord(value) : field === "nodes" ? clean(value).replaceAll(",", ", ") : oneLine(value);
}

/** What the plan sets, changes or takes out. `fallback` is what Proxmox does without an option. */
export function clusterPlanLines(job: ClusterJob, data: unknown, fallback: (option: string) => string): Line[] {
  const plan = planOf(data);
  if (job.kind === "clusterOptions") {
    const said = (field: string, value: string | null) => (value ? optionText(field, value) : tr("px.clu.useDefault", { value: defaultText(field, fallback(field)) }));
    return (plan.changes ?? []).map(({ field, current, next }) => ({ label: optionLabel(field) as TextKey, value: said(field, next), from: said(field, current) }));
  }
  if (plan.changes) return plan.changes.map(({ field, current, next }) => ({ label: CHANGE_LABELS[field] ?? (clean(field) as TextKey), value: changeText(field, next), from: changeText(field, current) }));
  const links = () => listed("px.clu.link", (plan.links ?? []).map(clean), "px.clu.mainAddress");
  switch (job.kind) {
    case "haAdd": return [
      { label: "px.clu.requested", value: stateWord(plan.state ?? "started") }, { label: "px.clu.group", value: changeText("group", plan.group ?? null) },
      { label: "px.clu.restarts", value: String(plan.maxRestart ?? "—") }, { label: "px.clu.relocates", value: String(plan.maxRelocate ?? "—") }, ...optional("px.clu.comment", plan.comment),
    ];
    case "haRemove": return plan.resource ? resourceLines(plan.resource) : [];
    case "haMigrate": case "haRelocate": return [{ label: "px.d.node", value: clean(plan.target ?? ""), from: clean(plan.from ?? "—") }];
    case "haGroupCreate": return groupLines({ nodes: plan.nodes ?? [], restricted: plan.restricted ?? false, nofailback: plan.nofailback ?? false, comment: plan.comment ?? null });
    case "haGroupRemove": return plan.current ? groupLines(plan.current) : [];
    case "clusterCreate": return [{ label: "px.d.node", value: clean(plan.node ?? "") }, ...links()];
    case "clusterJoin": return [{ label: "px.d.node", value: clean(plan.node ?? "") }, { label: "px.clu.hostname", value: clean(plan.hostname ?? "") }, { label: "px.clu.fingerprint", value: clean(plan.fingerprint ?? "") }, ...links()];
    default: return [];
  }
}

export const clusterSteps = (job: ClusterJob): TextKey[] => ["px.step.request", job.kind === "clusterCreate" ? "px.step.task" : moves(job) ? "px.clu.step.asked" : removes(job) ? "px.clu.step.gone" : "px.clu.step.saved"];

/** The sentences of the result. */
export function clusterResult(job: ClusterJob, data: { changed?: boolean; comigrated?: string[] }, nameOf: NameOf): string[] {
  if (data.changed === false) return [tr("px.planNoop")];
  const target = typeof job.options.target === "string" ? clean(job.options.target) : "";
  return [tr(`px.clu.done.${job.kind}` as TextKey, { name: clean(job.name), node: target }), ...(data.comigrated?.length ? [tr("px.clu.together", { names: data.comigrated.map(nameOf).join(", ") })] : [])];
}

/* -------------------------------------------------------------- Failures */

/** The command says these in English. What Proxmox answered stays, under the cause. */
export function clusterFailure(failure: Failure): Failure {
  const { kind, message } = failure;
  if (kind === "forbidden") {
    const needs = message.match(/This needs the privilege (.+?)\.(?= |$)/)?.[1];
    return { ...failure, kind: "forbidden-access", fix: needs ? tr("px.ac.needs", { needs: needText(needs) }) : tr("px.clu.needs") };
  }
  const said = (key: TextKey, values: Record<string, string> = {}) => refusedCluster(tr(key, values));
  const found = (pattern: RegExp) => pattern.exec(message);
  const used = found(/^The group (\S+) is used by (.+?)\. Take them out/);
  if (used) return said("px.clu.r.inUse", { name: used[1]!, names: used[2]! });
  const votes = found(/has no quorum \((\d+) of (\d+) votes, and it needs (\d+)\)/);
  if (votes) return said("px.clu.r.noQuorum", { total: votes[1]!, expected: votes[2]!, needed: votes[3]! });
  const without = found(/^Without (\S+), the cluster would have no quorum: (\d+) of (\d+) votes are online, and it would need (\d+)/);
  if (without) return said("px.clu.r.losesQuorum", { name: without[1]!, total: without[2]!, expected: without[3]!, needed: without[4]! });
  const blocked = found(/does not move to (\S+): blocked by (.+)\.$/s);
  if (blocked) return said("px.clu.r.blocked", { node: blocked[1]!, names: blocked[2]! });
  const taken = found(/^The group (\S+) already exists/);
  if (taken) return said("px.clu.r.groupExists", { name: taken[1]! });
  if (found(/is already in the high availability/)) return said("px.clu.r.already");
  const there = found(/^\S+ is already on (\S+)\.$/);
  if (there) return said("px.clu.r.there", { node: there[1]! });
  const joined = found(/^This server is already in the cluster (\S+):/);
  if (joined) return said("px.clu.r.joined", { name: joined[1]! });
  if (found(/ is online: turn it off first/)) return said("px.clu.whyOnline");
  if (found(/ is the node of this connection:/)) return said("px.clu.whyLocal");
  if (found(/no longer has groups in the high availability/)) return said("px.clu.gone");
  return failure;
}
