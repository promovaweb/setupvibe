/**
 * The cluster and the high availability of Proxmox in the web (spec 0103): the
 * lines of each tab, the words of the states, the requests of each change and
 * what a plan says. The service writes its warnings in English: the known ones
 * are said in the language of the page, and another one stays as it came.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { api } from "../../lib/api.ts";
import type { Tone } from "../../components/state/StatusBadge.tsx";
import type { OperationRequest, OperationView, ProxmoxClusterNode, ProxmoxClusterReads, ProxmoxClusterStatus, ProxmoxConnection, ProxmoxHaGroup, ProxmoxHaResource, ProxmoxHaStatus } from "../../lib/types.ts";
import { clusterMessages } from "./cluster-messages.ts";
import type { Translate } from "./network.ts";

addWebMessages(clusterMessages);

export type ReadCluster = typeof api.proxmoxClusterRead;
export type ClusterTab = "nodes" | "ha" | "groups" | "options";
/** Machines of the server, for the ones that may go into the high availability. */
export type ClusterPlaces = Pick<ProxmoxConnection, "guests">;

export type ClusterItem = { kind: "node"; row: ProxmoxClusterNode } | { kind: "resource"; row: ProxmoxHaResource } | { kind: "group"; row: ProxmoxHaGroup };
export type ClusterKind = ClusterItem["kind"];

/** What was read of a tab; the nodes come with the state of the cluster. */
export type ClusterList =
  | { tab: "nodes"; items: ClusterItem[] }
  | { tab: "ha"; items: ClusterItem[]; /** Null when the state of the manager could not be read. */ ha: ProxmoxHaStatus | null }
  | { tab: "groups"; items: ClusterItem[]; supported: boolean }
  | { tab: "options"; items: ClusterItem[]; options: ProxmoxClusterReads["cluster/options"] };

export const TAB_ICONS = { nodes: "host", ha: "health", groups: "groups", options: "configures" } as const;
export const tabsOf = (cluster: ProxmoxClusterStatus | undefined): ClusterTab[] => (cluster?.clustered === false ? ["nodes", "options"] : ["nodes", "ha", "groups", "options"]);

export const itemId = (item: ClusterItem): string => (item.kind === "node" ? item.row.name : item.kind === "resource" ? String(item.row.vmid) : item.row.group);
export const itemKey = (connection: string, item: ClusterItem) => `${connection}/${itemId(item)}`;
export const machineName = (row: { vmid: number; name: string }) => `${row.vmid} ${row.name}`.trim();
export const itemTitle = (item: ClusterItem) => (item.kind === "resource" ? machineName(item.row) : itemId(item));

/** Reads what one tab shows; the nodes are not read here. */
export async function readTab(read: ReadCluster, connection: string, tab: Exclude<ClusterTab, "nodes">): Promise<ClusterList> {
  if (tab === "options") return { tab, items: [], options: await read(connection, "cluster/options") };
  if (tab === "groups") {
    const { groups, supported } = await read(connection, "ha/groups");
    return { tab, supported, items: groups.map((row) => ({ kind: "group", row })) };
  }
  const [{ resources }, status] = await Promise.all([read(connection, "ha/resources"), read(connection, "ha/status").catch(() => null)]);
  return { tab, ha: status?.ha ?? null, items: resources.map((row) => ({ kind: "resource", row })) };
}

/* ------------------------------------------------------------------ Words */

const RESOURCE_TONES: Record<string, Tone> = { started: "ok", stopped: "off", disabled: "off", ignored: "off", error: "error", fence: "error", recovery: "warn", migrate: "warn", relocate: "warn", freeze: "warn", request_stop: "warn", queued: "warn", starting: "warn" };
export const resourceTone = (state: string): Tone => RESOURCE_TONES[state] ?? "warn";
export const resourceText = (state: string, t: Translate) => (RESOURCE_TONES[state] ? t(`pve.clu.s.${state}`) : state);

const MANAGER: ReadonlyArray<readonly [pattern: RegExp, key: string, tone: Tone]> = [[/^active/, "active", "ok"], [/^idle/, "idle", "off"], [/dead/, "dead", "error"], [/maintenance/, "maintenance", "warn"]];
/** State of the manager, or of the agent of a node; an unknown one stays as it came. */
export function managerState(state: string, t: Translate): { tone: Tone; text: string } {
  const known = MANAGER.find(([pattern]) => pattern.test(state));
  return known ? { tone: known[2], text: t(`pve.clu.m.${known[1]}`) } : { tone: "warn", text: state };
}

/** What Proxmox does without the option, which the service tells in English. */
const DEFAULTS: Record<string, string> = { "chosen by Proxmox": "proxmox", "the one of the browser": "browser", "the one of the cluster": "cluster", "no limit": "noLimit", "root@<node>": "root", none: "none" };
export const defaultText = (value: string, t: Translate) => (DEFAULTS[value] ? t(`pve.clu.d.${DEFAULTS[value]}`) : value);
const CHOICES: Record<string, readonly string[]> = { migrationType: ["secure", "insecure"], console: ["html5", "vv", "xtermjs"], haShutdownPolicy: ["conditional", "failover", "freeze", "migrate"] };
/** The value of an option in words, when it is one of a few. */
export const optionText = (name: string, value: string, t: Translate) => (CHOICES[name]?.includes(value) ? t(`pve.clu.v.${name}.${value}`) : value);

export const groupNodesText = (nodes: ProxmoxHaGroup["nodes"]) => [...nodes].sort((a, b) => b.priority - a.priority || a.node.localeCompare(b.node)).map(({ node, priority }) => (priority ? `${node}:${priority}` : node)).join(",");

/* --------------------------------------------------------------- Requests */

const request = (command: string[], args: string[], options: Record<string, string | true>): OperationRequest => ({ command: ["proxmox", ...command], args, options, fixed: ["--yes"] });
export const optionsSetRequest = (connection: string, options: Record<string, string>) => request(["cluster", "options", "set"], [], { connection, ...options });
export const createRequest = (connection: string, name: string, link: string) => request(["cluster", "create"], [name], { connection, ...(link ? { link0: link } : {}), "confirm-name": name });
export const joinRequest = (connection: string, hostname: string, fingerprint: string, link: string) => request(["cluster", "join"], [], { connection, hostname, fingerprint, ...(link ? { link0: link } : {}) });
export const nodeRemoveRequest = (connection: string, node: string) => request(["cluster", "node", "remove"], [node], { connection, "confirm-node": node });
export const resourceRequest = (connection: string, action: "add" | "set" | "remove", vmid: number, options: Record<string, string> = {}) => request(["ha", "resource", action], [String(vmid)], { connection, ...options });
export type HaMove = "migrate" | "relocate";
export const moveRequest = (connection: string, action: HaMove, vmid: number, target: string) => request(["ha", "resource", action], [String(vmid)], { connection, target });
export const groupRequest = (connection: string, action: "create" | "set" | "remove", group: string, options: Record<string, string | true> = {}) => request(["ha", "group", action], [group], { connection, ...options });

/* ------------------------------------------------------------------ Plans */

export interface ClusterChange {
  field: string;
  current: string | null;
  next: string | null;
}
/** What the plan of any of the commands may bring. */
export interface ClusterPlan {
  changes?: ClusterChange[];
  warning?: string | null;
  /** Why this connection cannot do it, and the line that does it on the node. */
  refusal?: string | null;
  command?: string;
  /** Node of the connection. */
  node?: string;
  vmid?: number;
  name?: string;
  state?: string;
  group?: string | null;
  maxRestart?: number;
  maxRelocate?: number;
  comment?: string | null;
  nodes?: ProxmoxHaGroup["nodes"];
  restricted?: boolean;
  nofailback?: boolean;
  from?: string | null;
  target?: string;
  links?: string[];
  guests?: Array<{ vmid: number; name: string }>;
  votes?: { expected: number; total: number; needed: number };
}
export const clusterPlan = (planned: OperationView | undefined): ClusterPlan | undefined => (planned?.plan?.data as { plan?: ClusterPlan } | undefined)?.plan;

type Known = readonly [pattern: RegExp, key: string | ((match: RegExpMatchArray) => string), values?: (match: RegExpMatchArray) => Record<string, string>];
const WARNINGS: readonly Known[] = [
  [/With insecure, the memory of the machines is not encrypted on its way to the other node[^.]*\./, "pve.clu.w.insecure"],
  [/The machine is \w+, and the high availability turns the machine off\./, "pve.clu.w.turnsOffNow"],
  [/The machine is stopped, and the high availability starts it\./, "pve.clu.w.starts"],
  [/The high availability turns the machine off(, and does not take it to another node when its node fails)?\./, (match) => (match[1] ? "pve.clu.w.disables" : "pve.clu.w.turnsOff")],
  [/The high availability turns the machine on, if it is off\./, "pve.clu.w.turnsOn"],
  [/While it is ignored, the high availability neither watches it nor moves it\./, "pve.clu.w.ignored"],
  [/The group (\S+) does not have (\S+), where the machine is: the high availability moves it to (.+?)\.(?=\s|$)/, "pve.clu.w.leaves", (match) => ({ group: match[1]!, node: match[2]!, nodes: match[3]!.replaceAll(" or ", ", ") })],
  [/The high availability may move what is in the group: (.+?)\.(?=\s|$)/, "pve.clu.w.groupMoves", (match) => ({ names: match[1]! })],
  [/The machine is turned off and started again on (\S+)\.(?=\s|$)/, "pve.clu.w.relocate", (match) => ({ node: match[1]! })],
  [/A container does not move while it runs: it is turned off and started again on (\S+)\.(?=\s|$)/, "pve.clu.w.container", (match) => ({ node: match[1]! })],
  [/The machine stays as it is, and is no longer watched[^.]*\./, "pve.clu.w.unwatched"],
];
/** The warnings of a plan, each in its own sentence. */
export function planNotes(warning: string | null | undefined, t: Translate): string[] {
  let rest = warning ?? "";
  const notes = WARNINGS.flatMap(([pattern, key, values]) => {
    const match = rest.match(pattern);
    if (!match) return [];
    rest = rest.replace(match[0], "");
    return [t(typeof key === "string" ? key : key(match), values?.(match))];
  });
  return rest.trim() ? [...notes, rest.trim()] : notes;
}

/** The resources of the refusal of a group in use. */
export const usedByOf = (message: string | undefined): string[] | undefined => message?.match(/^The group \S+ is used by (.+?)\. Take them out/)?.[1]?.split(", ");
/** A refusal in the words of the page, when it is a known one. */
export function refusalText(message: string | undefined, t: Translate): string | undefined {
  const votes = message?.match(/has no quorum \((\d+) of (\d+) votes, and it needs (\d+)\)/);
  if (votes) return t("pve.clu.r.noQuorum", { total: votes[1]!, expected: votes[2]!, needed: votes[3]! });
  const without = message?.match(/^Without (\S+), the cluster would have no quorum: (\d+) of (\d+) votes are online, and it would need (\d+)/);
  if (without) return t("pve.clu.r.losesQuorum", { name: without[1]!, total: without[2]!, expected: without[3]!, needed: without[4]! });
  return message;
}
