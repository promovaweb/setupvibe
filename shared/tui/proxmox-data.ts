/**
 * Data of the Proxmox screen and of its Home card (specs 0090, FR-015,
 * 0091, FR-010, 0092, FR-009, 0093, FR-010, 0094, FR-010, 0095, FR-010, and
 * 0100, FR-006, 0101, FR-008, 0102, FR-007, 0103, FR-007, and 0106, FR-008).
 *
 * Reads go straight to `shared/proxmox/`, the functions the commands use.
 * Every connection is read on its own, so a server that is down does not hold
 * the others. Changes run the registered `proxmox` command itself, with the
 * same plan (`--dry-run`), confirmation options and run log as the CLI: the
 * screen has no way of its own to write.
 *
 * `proxmoxTuiDeps` replaces the database, the network, the clock and `pvesh`
 * in the tests. Nothing here draws.
 */
import { createProxmoxCommand } from "../commands/proxmox.ts";
import { AppError } from "../core/app/errors.ts";
import { exitCodeName } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import type { Command, Options, Result } from "../core/cli/registry.ts";
import { effectivePermissions, getRole, getUser, listAcl, listGroups, listRealms, listRoles, listTokens, listUsers, type AccessRealm, type EffectivePermissions } from "../proxmox/access.ts";
import type { GuestAction } from "../proxmox/actions.ts";
import { getBackupJob, listBackupJobs, listUncoveredGuests, type BackupJob, type JobGuest, type UncoveredGuest } from "../proxmox/backup-jobs.ts";
import { listBackups, type ProxmoxBackup } from "../proxmox/backups.ts";
import { getConnection, listConnections, openTransport, requireConnection, type ProxmoxConnection, type ProxmoxDeps } from "../proxmox/connections.ts";
import type { ConsoleDeps, ConsoleEnd } from "../proxmox/console.ts";
import { listDiskPools, listDisks, readDisk, readDiskPool, type DiskInfo, type DiskPool } from "../proxmox/disks.ts";
import { getClusterOptions, getClusterStatus, getHaStatus, getJoinInfo, listHaGroups, listHaResources, type ClusterStatus, type HaGroup, type JoinInfo } from "../proxmox/cluster.ts";
import { getPool, getTag, listPools, listTags, type PoolDetail, type PoolSummary, type TagDetail, type TagListResult } from "../proxmox/groups.ts";
import { listCatalog, type CatalogTemplate } from "../proxmox/images.ts";
import { ALL_IMAGE_KINDS, listBridges, listImages, listSnippetFiles, type AnyImageKind, type ImageKind, type ProxmoxBridge, type ProxmoxImage } from "../proxmox/provision.ts";
import { listSnippets, listUploadTargets, readSnippet, snippetsHint, type SnippetList, type UploadTarget } from "../proxmox/files.ts";
import type { UploadOptions } from "../proxmox/transport.ts";
import type { DisksMore, DisksRead } from "./proxmox-disks.ts";
import type { SnippetChoices } from "./proxmox-files.ts";
import type { MetricReads, MetricRequest } from "./proxmox-metrics.ts";
import type { LogFilter, NodeMore, NodeNotices, NodePart, NodeReads } from "./proxmox-node.ts";
import { getGuest, listGuests, listNodes, listStorage, type ProxmoxGuest, type ProxmoxGuestDetail, type ProxmoxNode, type ProxmoxStorage } from "../proxmox/resources.ts";
import { grantCommands, readTokenAccess, stateOf, type TokenAccess } from "../proxmox/permission-state.ts";
import { markThisMachine } from "../proxmox/this-machine.ts";
import { listNodeCertificates, listNodeServices, listNodeTasks, listNodeUpdates, readNode, readNodeDns, readNodeLog, readNodeTask, readNodeTime, readPackageChangelog, readUpdateGuide } from "../proxmox/node.ts";
import { forecastStorage, readGuestMetrics, readNodeMetrics, readStorageMetrics, topConsumers } from "../proxmox/metrics.ts";
import { getNetworkInterface, listNetwork, type NetworkList, type NetworkUse } from "../proxmox/network.ts";
import { getStorage, listStorages, type StorageDetail, type StorageList } from "../proxmox/storage.ts";
import { listSnapshots, type ProxmoxSnapshot } from "../proxmox/snapshots.ts";
import { ProxmoxError } from "../proxmox/transport.ts";
import { getGroup, getIpset, getSummary, listAliases, listGroups as listSecurityGroups, listIpsets, listMacros, listRules, readLog, type FirewallScope, type RuleScope } from "../proxmox/firewall.ts";
import { hasText, tr } from "./i18n.ts";
import type { AccessItem, AccessMore, AccessRead, AccessTab } from "./proxmox-access.ts";
import { optionRows, type ClusterRead, type ClusterTab } from "./proxmox-cluster.ts";
import { CLUSTER, type WallMore, type WallRead, type WallState, type WallTab } from "./proxmox-firewall.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** What a console opens on: a guest, or a node of a connection (spec 0098). */
export type ConsoleTarget = { kind: "guest"; row: GuestRow } | { kind: "node"; connection: string; node: string };

/** Way to the machine and to the servers, replaceable in tests. `openConsole` takes the place of the whole session, which has the terminal while it runs. */
export const proxmoxTuiDeps: ProxmoxDeps & ConsoleDeps & { openConsole?: (target: ConsoleTarget) => Promise<ConsoleEnd> } = {};

export interface Failure {
  /** `kind` of a Proxmox failure, or the name of the exit code (`credentials`, `usage`). */
  kind: string;
  message: string;
  field?: string;
  /** What to do, when the message says more than its kind. */
  fix?: string;
  /** State of the guest, when it is what refused the action. */
  status?: string;
}

/** A connection with what the last read brought. */
export interface ConnectionView {
  connection: ProxmoxConnection;
  /** No answer yet since the screen opened. */
  loading: boolean;
  nodes: ProxmoxNode[];
  /** `thisMachine` marks the VM where SetupVibe runs (spec 0121). */
  guests: Array<ProxmoxGuest & { thisMachine?: boolean; mac?: string | null }>;
  storage: ProxmoxStorage[];
  /** What the token may see, from the same module as the CLI, the API and the MCP; absent before the first read. */
  access?: TokenAccess;
  failure?: Failure;
}

/** Three kinds say more here: Proxmox answered with an error of its own, a task that outlived the wait, and a certificate that expired (spec 0120). */
function kindOf(kind: string, details: { status?: unknown; upid?: unknown; reason?: unknown }): string {
  if (kind === "tls" && details.reason === "expired") return "tls-expired";
  if (kind === "unexpected-response" && typeof details.status === "number" && details.status >= 500) return "server-error";
  return kind === "timeout" && details.upid ? "task-running" : kind;
}

export function failureOf(e: unknown): Failure {
  const message = clean(e instanceof Error ? e.message : String(e));
  if (e instanceof ProxmoxError) return { kind: kindOf(e.kind, e.details), message };
  if (e instanceof AppError) {
    const details = (e.details ?? {}) as { kind?: unknown; field?: unknown; reason?: unknown; status?: unknown; upid?: unknown };
    const field = typeof details.field === "string" ? details.field : undefined;
    const kind = typeof details.kind === "string" ? kindOf(details.kind, details) : typeof details.reason === "string" ? details.reason : exitCodeName(e.code).toLowerCase();
    return { kind, message, ...(field ? { field } : {}), ...(typeof details.status === "string" ? { status: details.status } : {}) };
  }
  return { kind: "other", message };
}

/** What went wrong and what to do, in the language of the TUI. */
export function failureText(failure: Failure): { cause: string; fix?: string } {
  const key = `px.err.${failure.kind}`;
  const known = `${key}.fix`;
  const fix = failure.fix ?? (hasText(known) ? tr(known) : undefined);
  return { cause: hasText(key) ? tr(key) : failure.message, ...(fix ? { fix } : {}) };
}

export const emptyView = (connection: ProxmoxConnection): ConnectionView => ({ connection, loading: true, nodes: [], guests: [], storage: [] });

/** Registered connections, without a request to any server. */
export const connectionsOf = (): ProxmoxConnection[] => listConnections(proxmoxTuiDeps);

/** Nodes, guests and storage of one connection, or its failure. Never throws. */
export async function readView(connection: ProxmoxConnection): Promise<ConnectionView> {
  try {
    const transport = openTransport(connection, proxmoxTuiDeps);
    const [nodes, listed, storage, access] = await Promise.all([
      listNodes(transport), listGuests(transport), listStorage(transport),
      connection.mode === "local" ? undefined : readTokenAccess(transport),
    ]);
    const guests = await markThisMachine(transport, listed);
    return { connection, loading: false, nodes, guests, storage, ...(access ? { access } : {}) };
  } catch (e) {
    return { ...emptyView(connection), loading: false, failure: failureOf(e) };
  }
}

/** Every connection, for the Home card. */
export const readViews = (): Promise<ConnectionView[]> => Promise.all(connectionsOf().map(readView));

export async function readGuest(connection: string, vmid: number): Promise<ProxmoxGuestDetail> {
  return getGuest(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), connection, vmid);
}

/** Snapshots of a guest, newest first. */
export async function readSnapshots(connection: string, vmid: number): Promise<ProxmoxSnapshot[]> {
  return listSnapshots(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), connection, vmid);
}

/** Backups of a guest in every storage that takes them, newest first. */
export async function readBackups(connection: string, vmid: number): Promise<ProxmoxBackup[]> {
  return listBackups(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { vmid });
}

export interface JobsRead {
  jobs: BackupJob[];
  /** Guests in no job; null when Proxmox did not answer that part. */
  uncovered: UncoveredGuest[] | null;
}

/** Backup jobs of the cluster of a connection, with the guests that are in none of them. */
export async function readJobs(connection: string): Promise<JobsRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const [jobs, uncovered] = await Promise.all([listBackupJobs(transport), listUncoveredGuests(transport).catch(() => null)]);
  return { jobs, uncovered };
}

/** Guests a job covers now, those of a pool included. */
export async function readJobGuests(connection: string, id: string): Promise<JobGuest[]> {
  return (await getBackupJob(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), id)).guests;
}

/** What a node offers to a new guest. One read that fails does not hide the other. */
export interface NodePlaces {
  images?: ProxmoxImage[];
  imagesFailure?: Failure;
  bridges?: ProxmoxBridge[];
  bridgesFailure?: Failure;
}

/** ISOs or templates and bridges of a node. Never throws. */
export async function readPlaces(connection: string, node: string, kind: ImageKind): Promise<NodePlaces> {
  try {
    const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
    const [images, bridges] = await Promise.all([
      listImages(transport, { kind, node }).then((found): NodePlaces => ({ images: found }), (e: unknown): NodePlaces => ({ imagesFailure: failureOf(e) })),
      listBridges(transport, { node }).then((found): NodePlaces => ({ bridges: found.bridges }), (e: unknown): NodePlaces => ({ bridgesFailure: failureOf(e) })),
    ]);
    return { ...images, ...bridges };
  } catch (e) {
    return { imagesFailure: failureOf(e), bridgesFailure: failureOf(e) };
  }
}

/** ISOs and templates of every node of a connection. */
export async function readImages(connection: string): Promise<Array<ProxmoxImage<AnyImageKind>>> {
  return listImages<AnyImageKind>(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { kinds: ALL_IMAGE_KINDS });
}

/** Storages that take a file of this machine, with the free space of each one. */
export async function readUploadTargets(connection: string): Promise<UploadTarget[]> {
  return (await listUploadTargets(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps))).targets;
}

/** Files of cloud-init of the server and, when no storage takes them, the command that turns them on. */
export interface SnippetsRead extends SnippetList { hint: string | null }
export async function readSnippets(connection: string): Promise<SnippetsRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const found = await listSnippets(transport);
  return { ...found, hint: found.configured ? null : await snippetsHint(transport) };
}

/** Content of a file of cloud-init, always masked: this screen never asks for all of it. */
export async function readSnippetContent(connection: string, { volume, node }: { volume: string; node: string }): Promise<{ path: string; content: string }> {
  const { path, content } = await readSnippet(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), volume, { node });
  return { path, content };
}

/** Files of cloud-init that a machine of the node may use. Never throws: the form has other fields. */
export async function readSnippetChoices(connection: string, node: string): Promise<SnippetChoices> {
  try {
    return { volumes: (await listSnippetFiles(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node })).files.map((file) => file.volume) };
  } catch {
    return { volumes: [], failed: true };
  }
}

export interface CatalogRead { templates?: CatalogTemplate[]; failure?: Failure }

/** Templates that Proxmox offers to a node. Never throws. */
export async function readCatalog(connection: string, node: string): Promise<CatalogRead> {
  try {
    return { templates: (await listCatalog(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node })).templates };
  } catch (e) {
    return { failure: failureOf(e) };
  }
}

export interface IsosRead { isos?: ProxmoxImage[]; failure?: Failure }

/** ISOs of a node. Never throws. */
export async function readIsos(connection: string, node: string): Promise<IsosRead> {
  try {
    return { isos: await listImages(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { kind: "iso", node }) };
  } catch (e) {
    return { failure: failureOf(e) };
  }
}

export interface BridgesRead { bridges?: ProxmoxBridge[]; failure?: Failure }

/** Bridges of a node. Never throws. */
export async function readBridges(connection: string, node: string): Promise<BridgesRead> {
  try {
    return { bridges: (await listBridges(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node })).bridges };
  } catch (e) {
    return { failure: failureOf(e) };
  }
}

/** Interfaces of a node, with what waits to be applied (spec 0099). */
export async function readNetwork(connection: string, node: string): Promise<NetworkList> {
  return listNetwork(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node });
}

/** Guests, bridges, bonds and VLANs that use an interface. */
export async function readNetworkUse(connection: string, node: string, name: string): Promise<NetworkUse> {
  return (await getNetworkInterface(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), node, name)).usedBy;
}

/** Storages a server defines, with the use on each node (spec 0100). */
export async function readStorages(connection: string): Promise<StorageList> {
  return listStorages(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps));
}

/** One storage with who uses it. */
export async function readStorage(connection: string, name: string): Promise<StorageDetail> {
  return getStorage(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), name);
}

/** One of the lists of the access (spec 0101), and only that one. */
export async function readAccess(connection: string, tab: AccessTab): Promise<AccessRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const of = (items: AccessItem[], complete = true, privileges: string[] = []): AccessRead => ({ items, complete, privileges });
  switch (tab) {
    case "users": { const { users, complete } = await listUsers(transport); return of(users.map((entry) => ({ tab, entry })), complete); }
    case "groups": { const { groups, complete } = await listGroups(transport); return of(groups.map((entry) => ({ tab, entry })), complete); }
    case "roles": { const { roles, privileges } = await listRoles(transport); return of(roles.map((entry) => ({ tab, entry })), true, privileges); }
    case "tokens": { const { tokens, complete } = await listTokens(transport); return of(tokens.map((entry) => ({ tab, entry })), complete); }
    case "permissions": { const { acl, complete } = await listAcl(transport); return of(acl.map((entry) => ({ tab, entry })), complete); }
  }
}

/** What the detail of a user or of a role needs and its list does not bring. */
export async function readAccessMore(connection: string, tab: AccessMore["tab"], id: string): Promise<AccessMore> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  return tab === "users" ? { tab, detail: await getUser(transport, id) } : { tab, detail: await getRole(transport, id) };
}

/** What Proxmox works out that a user or a token can do, on every path with a permission or on one. */
export const readEffective = async (connection: string, subject: string, path?: string): Promise<EffectivePermissions> =>
  effectivePermissions(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { subject, ...(path ? { path } : {}) });

export interface AccessChoices { realms: AccessRealm[]; groups: string[]; users: string[]; roles: string[]; tokens: string[] }

/** What the form of a list offers to choose from. The ones of a group and of a role need nothing more. */
export async function readAccessChoices(connection: string, tab: AccessTab, exists: boolean): Promise<AccessChoices> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const [realms, groups, users, roles, tokens] = await Promise.all([
    tab === "users" && !exists ? listRealms(transport) : [],
    tab === "users" || (tab === "permissions" && !exists) ? listGroups(transport).then((found) => found.groups.map((g) => g.groupid)) : [],
    (tab === "tokens" || tab === "permissions") && !exists ? listUsers(transport).then((found) => found.users.map((u) => u.userid)) : [],
    tab === "permissions" && !exists ? listRoles(transport).then((found) => found.roles.map((r) => r.roleid)) : [],
    // A token with the privileges of its user is given nothing of its own.
    tab === "permissions" && !exists ? listTokens(transport).then((found) => found.tokens.filter((t) => t.privsep).map((t) => t.tokenid)) : [],
  ]);
  return { realms, groups, users, roles, tokens };
}

/** Lines of the log that its panel shows. */
const LOG_LINES = 200;

/** One of the lists of the firewall of a level or of a group (spec 0102), and only that one. The options come with the state. */
export async function readWall(connection: string, scope: RuleScope, tab: Exclude<WallTab, "options">): Promise<WallRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const none = { digest: null, notRead: [] };
  if (tab === "rules") {
    const { rules, digest } = await listRules(transport, connection, scope);
    return { ...none, items: rules.map((entry) => ({ tab, entry })), digest };
  }
  if (tab === "groups" || scope.kind === "group") {
    const { groups, notRead } = await listSecurityGroups(transport);
    return { ...none, items: groups.map((entry) => ({ tab: "groups", entry })), notRead };
  }
  if (tab === "aliases") return { ...none, items: (await listAliases(transport, connection, scope)).map((entry) => ({ tab, entry })) };
  return { ...none, items: (await listIpsets(transport, connection, scope)).map((entry) => ({ tab, entry })) };
}

/** State of the firewall of a level. One that is off does not tell whether the firewall of the datacenter is on, which is asked apart. */
export async function readWallState(connection: string, scope: FirewallScope): Promise<WallState> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const summary = await getSummary(transport, connection, scope);
  if (scope.kind === "cluster") return { summary, cluster: summary.enabled };
  if (summary.enabled) return { summary, cluster: summary.effective };
  return { summary, cluster: await getSummary(transport, connection, CLUSTER).then((above) => above.enabled, () => null) };
}

/** The rules of a group or the entries of an IP set, which their lists only count. */
export async function readWallMore(connection: string, scope: FirewallScope, tab: WallMore["tab"], name: string): Promise<WallMore> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  return tab === "groups" ? { tab, rules: (await getGroup(transport, name)).group.rules } : { tab, entries: (await getIpset(transport, connection, scope, name)).entries };
}

/** The last lines that the firewall of a node or of a guest wrote. */
export async function readWallLog(connection: string, scope: FirewallScope): Promise<string[]> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  return (await readLog(transport, connection, scope, { lines: LOG_LINES })).lines.map(({ text }) => clean(text));
}

/** What the form of a rule offers. `count` is how many rules the list has. */
export interface WallChoices { count: number; macros: Array<{ macro: string; description: string | null }>; groups: string[]; aliases: string[]; sets: string[] }

/** What a rule or an entry can name. A list that is not read only leaves the form without its suggestions. */
export async function readWallChoices(connection: string, scope: RuleScope, { rule }: { rule: boolean }): Promise<WallChoices> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const or = <T>(read: Promise<T[]>): Promise<T[]> => read.catch(() => []);
  // A node has no names of its own: it uses the ones of the datacenter.
  const scopes: FirewallScope[] = scope.kind === "guest" ? [scope, CLUSTER] : [CLUSTER];
  const [count, macros, groups, aliases, sets] = await Promise.all([
    rule ? listRules(transport, connection, scope).then(({ rules }) => rules.length) : 0,
    rule ? or(listMacros(transport)) : [],
    rule && scope.kind !== "group" ? or(listSecurityGroups(transport).then((found) => found.groups.map((g) => g.group))) : [],
    Promise.all(scopes.map((level) => or(listAliases(transport, connection, level)))).then((found) => found.flat().map((a) => a.name)),
    rule ? Promise.all(scopes.map((level) => or(listIpsets(transport, connection, level)))).then((found) => found.flat().map((s) => `+${s.name}`)) : [],
  ]);
  return { count, macros, groups, aliases: [...new Set(aliases)], sets: [...new Set(sets)] };
}

/** State of the cluster of a server (spec 0103), with its nodes. */
export const readClusterState = async (connection: string): Promise<ClusterStatus> => getClusterStatus(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps));

/** One of the lists of the cluster, and only that one. The nodes come with the state. */
export async function readClusterList(connection: string, tab: Exclude<ClusterTab, "nodes">): Promise<ClusterRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const none = { supported: true, complete: true, manager: null };
  if (tab === "options") {
    const { options, other, complete } = await getClusterOptions(transport);
    return { ...none, items: optionRows(options, other), complete };
  }
  if (tab === "groups") {
    const { groups, supported } = await listHaGroups(transport);
    return { ...none, items: groups.map((entry) => ({ tab, entry })), supported };
  }
  // The machines are on the screen even when the manager does not say how it is.
  const [{ resources }, manager] = await Promise.all([listHaResources(transport), getHaStatus(transport).catch(() => null)]);
  return { ...none, items: resources.map((entry) => ({ tab, entry })), manager };
}

/** What another node needs to join the cluster of this one. */
export const readJoinInfo = async (connection: string): Promise<JoinInfo> => getJoinInfo(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps));

/** What the forms of the high availability offer: `guests` are the machines that can still go in, and `groups` is null on a server that has none any more. */
export interface ClusterChoices { guests: Array<{ vmid: number; name: string; node: string }>; groups: HaGroup[] | null }
export async function readClusterChoices(connection: string, { adding }: { adding: boolean }): Promise<ClusterChoices> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const [guests, taken, { groups, supported }] = await Promise.all([
    adding ? listGuests(transport) : [], adding ? listHaResources(transport).then(({ resources }) => new Set(resources.map(({ vmid }) => vmid))) : new Set<number>(), listHaGroups(transport),
  ]);
  return { guests: guests.filter(({ template, vmid }) => !template && !taken.has(vmid)).sort((a, b) => a.vmid - b.vmid), groups: supported ? groups : null };
}

/** Disks and pools of every node of a server (spec 0105). Pools that are not read leave the disks on the screen. */
export async function readDisks(connection: string): Promise<DisksRead> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const [disks, pools] = await Promise.all([listDisks(transport), listDiskPools(transport).then((found) => ({ pools: found }), (e: unknown) => ({ poolsFailure: failureOf(e) }))]);
  return { disks, ...pools };
}

/** One disk with its SMART. */
export const readDiskMore = async (connection: string, { node, path }: Pick<DiskInfo, "node" | "path">): Promise<DisksMore> => ({ disk: await readDisk(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node, path }) });

/** One pool with the devices of ZFS and what could not be read of it. */
export const readPoolMore = async (connection: string, { node, name, kind, volumeGroup }: Pick<DiskPool, "node" | "name" | "kind" | "volumeGroup">): Promise<DisksMore> =>
  readDiskPool(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), { node, name, kind, ...(volumeGroup ? { volumeGroup } : {}) });

/** One part of a node, read only when it is on the screen. `log` is what the person asked of the log, and `errors` leaves only the tasks that failed. */
export async function readNodePart<P extends keyof NodeReads>(connection: string, node: string, part: P, { log, errors }: { log: LogFilter; errors: boolean }): Promise<NodeReads[P]> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const now = proxmoxTuiDeps.now?.();
  const reads: { [K in keyof NodeReads]: () => Promise<NodeReads[K]> } = {
    summary: () => readNode(transport, node),
    notices: async () => {
      const [services, updates, certificates] = await Promise.allSettled([listNodeServices(transport, node), listNodeUpdates(transport, node), listNodeCertificates(transport, node, now)]);
      const unread = ([["services", services], ["updates", updates], ["certificates", certificates]] as const).flatMap(([name, read]): NodePart[] => (read.status === "rejected" ? [name] : []));
      const notices: NodeNotices = { services: services.status === "fulfilled" ? services.value : [], updates: updates.status === "fulfilled" ? updates.value.updates.length : 0, certificates: certificates.status === "fulfilled" ? certificates.value : [], unread };
      return notices;
    },
    services: () => listNodeServices(transport, node),
    updates: () => listNodeUpdates(transport, node),
    guide: () => readUpdateGuide(transport, node),
    network: async () => {
      const [dns, time] = await Promise.allSettled([readNodeDns(transport, node), readNodeTime(transport, node)]);
      if (dns.status === "rejected" && time.status === "rejected") throw dns.reason;
      return { ...(dns.status === "fulfilled" ? { dns: dns.value } : { dnsFailure: failureOf(dns.reason) }), ...(time.status === "fulfilled" ? { time: time.value } : { timeFailure: failureOf(time.reason) }) };
    },
    certificates: () => listNodeCertificates(transport, node, now),
    log: () => readNodeLog(transport, node, { lines: log.lines, since: log.since || undefined, service: log.service || undefined }, now),
    tasks: () => listNodeTasks(transport, node, { errors }, now),
  };
  return reads[part]();
}

/** Notes of the new version of a package, or the log of a task. */
export async function readNodeMore(connection: string, node: string, item: { package: string } | { upid: string }): Promise<NodeMore> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  return "upid" in item ? { task: await readNodeTask(transport, item.upid) } : { changelog: await readPackageChangelog(transport, { node, package: item.package }) };
}

/** One part of the history of use: the charts of a target, the top consumers or the forecast of the storages. */
export async function readHistory<R extends MetricRequest>(connection: string, request: R): Promise<MetricReads[R["part"]]> {
  const transport = openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps);
  const read = async (asked: MetricRequest): Promise<MetricReads[MetricRequest["part"]]> => {
    if (asked.part === "top") return topConsumers(transport, { metric: asked.metric, by: asked.by, timeframe: asked.timeframe, node: asked.node });
    if (asked.part === "forecast") return forecastStorage(transport, { timeframe: asked.timeframe }, proxmoxTuiDeps.now?.());
    const { target, timeframe, cf, points } = asked;
    if (target.kind === "node") return readNodeMetrics(transport, target.name, { timeframe, cf, points });
    if (target.kind === "guest") return readGuestMetrics(transport, connection, target.vmid, { timeframe, cf, points });
    return readStorageMetrics(transport, target.name, { timeframe, cf, points, node: target.node });
  };
  return await read(request) as MetricReads[R["part"]];
}

export const connectionExists = (name: string): boolean => getConnection(name, proxmoxTuiDeps) !== undefined;

/* --------------------------------------------------------------- Commands */

export interface CommandRequest {
  path: string[];
  args: string[];
  options: Options;
}

/** Runs `proxmox <path>` in this process. `secret` answers `--token-stdin` or `--password-stdin` and goes nowhere else; `upload` follows and cuts the file on its way. */
export async function runProxmox(request: CommandRequest, extra: { onProgress?: (line: string) => void; secret?: string; upload?: Pick<UploadOptions, "onProgress" | "signal"> } = {}): Promise<Result> {
  const { secret, onProgress, upload } = extra;
  let command: Command = createProxmoxCommand({ ...proxmoxTuiDeps, ...(upload ? { uploadOptions: upload } : {}), ...(secret === undefined ? {} : { readStdin: async () => secret }) });
  for (const name of request.path) command = command.subcommands!.find((c) => c.name === name)!;
  return command.run!({
    args: request.args, options: request.options, json: false, path: ["proxmox", ...request.path], interactive: false,
    stdout: () => {},
    stderr: (line) => onProgress?.(clean(line)),
  });
}

/** A value as the shell takes it. */
const quoted = (value: string) => (/^[\w@%+:,./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`);

/** Options that a command takes many times: their values come together, one in each line. */
const REPEATED = ["device", "expect-serial", "server", "vmid", "storage", "tag"];

/** Resource pools and guest tags of a connection (spec 0108). */
export const readGroupPools = async (connection: string): Promise<PoolSummary[]> =>
  listPools(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps));

export const readGroupPoolDetail = async (connection: string, poolid: string): Promise<PoolDetail> =>
  getPool(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), poolid);

export const readGroupTags = async (connection: string): Promise<TagListResult> =>
  listTags(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps));

export const readGroupTagDetail = async (connection: string, tag: string): Promise<TagDetail> =>
  getTag(openTransport(requireConnection(connection, proxmoxTuiDeps), proxmoxTuiDeps), tag);

/** The CLI command of a request, shown in the plan. */
export function commandText({ path, args, options }: CommandRequest): string {
  const entries = Object.entries(options).flatMap(([name, value]) => (REPEATED.includes(name) && typeof value === "string" ? value.split("\n").map((one): [string, typeof value] => [name, one]) : [[name, value] as [string, typeof value]]));
  const flags = entries.flatMap(([name, value]) => (value === true ? [`--${name}`] : typeof value !== "string" ? [] : value.startsWith("-") ? [`--${name}=${quoted(value)}`] : [`--${name}`, quoted(value)]));
  return [manifest.bin, manifest.edition, "proxmox", ...path, ...args.map((arg) => (/\s/.test(arg) ? quoted(arg) : arg)), ...flags].join(" ");
}

/** `stop` cuts the power: its confirmation is the vmid, typed by the person. */
export const guestRequest = (connection: string, vmid: number, action: GuestAction, thisMachine?: string): CommandRequest => ({
  path: ["guest", action],
  args: [String(vmid)],
  options: { connection, ...(action === "stop" ? { confirm: String(vmid) } : { yes: true }), ...(thisMachine ? { "this-machine": thisMachine } : {}) },
});

/** Actions that take this machine down (spec 0121): alone, they ask its name typed. */
const GUARDED: readonly GuestAction[] = ["shutdown", "stop", "reboot", "suspend"];

/** The name to type before an action on the VM where SetupVibe runs; undefined when the action does not take it down. */
export const thisMachineTyped = (row: Pick<GuestRow, "name" | "vmid"> & { thisMachine?: boolean }, action: GuestAction): string | undefined =>
  row.thisMachine && GUARDED.includes(action) ? row.name || String(row.vmid) : undefined;

/* ----------------------------------------------------------------- Models */

/** A guest with the connection it came from. */
export type GuestRow = ProxmoxGuest & { connection: string; thisMachine?: boolean };
export const rowKey = (row: Pick<GuestRow, "connection" | "vmid">) => `${row.connection}/${row.vmid}`;

/** The actions that make sense now, the same rule as the web (web/src/modules/proxmox/model.ts). */
export function guestActions(guest: Pick<ProxmoxGuest, "type" | "status" | "template">): GuestAction[] {
  if (guest.template) return [];
  switch (guest.status) {
    case "running": return guest.type === "vm" ? ["shutdown", "reboot", "suspend", "stop"] : ["shutdown", "reboot", "stop"];
    case "stopped": return ["start"];
    case "paused": return guest.type === "vm" ? ["resume", "stop"] : ["stop"];
    case "suspended": return guest.type === "vm" ? ["resume"] : ["start"];
    default: return [];
  }
}

export interface GuestFilters {
  text: string;
  type?: ProxmoxGuest["type"];
  status?: ProxmoxGuest["status"];
}

export interface GuestGroup {
  connection: string;
  node: string;
  offline: boolean;
  running: number;
  /** Guests of the node before the filter. */
  total: number;
  rows: GuestRow[];
}

/**
 * Guests by connection and node, filtered by name, vmid or tags, type and
 * state. Without a filter, a node that has no guest or is offline keeps its
 * heading; with one, only the nodes with a match stay.
 */
export function guestGroups(views: readonly ConnectionView[], filters: GuestFilters): GuestGroup[] {
  const text = filters.text.trim().toLowerCase();
  const filtering = Boolean(text || filters.type || filters.status);
  return views.flatMap((view) => {
    const names = [...new Set([...view.nodes.map((n) => n.name), ...view.guests.map((g) => g.node)])].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    return names.map((node): GuestGroup => {
      const all = view.guests.filter((g) => g.node === node);
      const rows = all.filter((g) => (!filters.type || g.type === filters.type) && (!filters.status || g.status === filters.status)
        && (!text || g.name.toLowerCase().includes(text) || String(g.vmid).includes(text) || g.tags.some((tag) => tag.toLowerCase().includes(text))));
      return {
        connection: view.connection.name, node, offline: view.nodes.find((n) => n.name === node)?.status === "offline",
        running: all.filter((g) => g.status === "running").length, total: all.length,
        rows: rows.map((g) => ({ ...g, connection: view.connection.name })),
      };
    });
  }).filter((group) => !filtering || group.rows.length);
}

export interface Totals { vms: number; vmsOn: number; lxcs: number; lxcsOn: number; nodes: number; nodesOn: number }

export function totalsOf(views: readonly ConnectionView[]): Totals {
  const guests = views.flatMap((v) => v.guests);
  const nodes = views.flatMap((v) => v.nodes);
  const count = (type: ProxmoxGuest["type"], on: boolean) => guests.filter((g) => g.type === type && (!on || g.status === "running")).length;
  return { vms: count("vm", false), vmsOn: count("vm", true), lxcs: count("lxc", false), lxcsOn: count("lxc", true), nodes: nodes.length, nodesOn: nodes.filter((n) => n.status === "online").length };
}

/** Storage to draw: a shared one is reported by every node and counts once per connection. */
export function storageRows(views: readonly ConnectionView[]): Array<ProxmoxStorage & { connection: string }> {
  return views.flatMap((view) => {
    const seen = new Set<string>();
    return view.storage.filter((s) => {
      if (!s.shared) return true;
      if (seen.has(s.name)) return false;
      seen.add(s.name);
      return true;
    }).map((s) => ({ ...s, connection: view.connection.name }));
  });
}

/** Whole percentage; what is not full never reads 100%. */
export function percentOf(used: number | null, total: number | null): number | undefined {
  if (used === null || !total) return undefined;
  const ratio = used / total;
  return ratio >= 1 ? 100 : Math.min(99, Math.round(ratio * 100));
}

export interface StateLook { symbol: string; word: string; tone: Tone }

export function guestState(guest: Pick<ProxmoxGuest, "status" | "template">): StateLook {
  if (guest.template) return { symbol: "◇", word: tr("px.template"), tone: "dim" };
  switch (guest.status) {
    case "running": return { symbol: "●", word: tr("px.state.running"), tone: "ok" };
    case "stopped": return { symbol: "○", word: tr("px.state.stopped"), tone: "dim" };
    case "paused": return { symbol: "◐", word: tr("px.state.paused"), tone: "warn" };
    case "suspended": return { symbol: "◌", word: tr("px.state.suspended"), tone: "warn" };
    default: return { symbol: "?", word: tr("px.state.unknown"), tone: "warn" };
  }
}

export function connectionState(view: ConnectionView): StateLook {
  if (view.failure) return { symbol: "✗", word: tr("px.c.failed"), tone: "error" };
  if (view.loading) return { symbol: "…", word: tr("px.c.reading"), tone: undefined };
  if (stateOf(null, view.access ?? null) === "no-permission") return { symbol: "!", word: tr("px.c.noPermission"), tone: "warn" };
  return { symbol: "✓", word: tr("px.c.connected"), tone: "ok" };
}

/** The lines of the fix of a token without permission, with the commands of both roles; empty when nothing is missing. */
export function permissionFixLines(view: ConnectionView): string[] {
  const access = view.access;
  if (!access || stateOf(null, access) !== "no-permission") return [];
  return [
    tr("px.perm.title", { name: view.connection.name }),
    tr("px.perm.where"),
    tr("px.perm.view"),
    ...grantCommands(access, "PVEAuditor").map((command) => `  ${command}`),
    tr("px.perm.manage"),
    ...grantCommands(access, "PVEAdmin").map((command) => `  ${command}`),
    tr("px.perm.leaves"),
    tr("px.perm.again"),
  ];
}

/** The system as people know it: Proxmox names the ones of a VM by a code, such as "l26". */
export function osLabel(os: string | null): string | undefined {
  if (!os || os === "other") return undefined;
  if (/^l2\d$/.test(os)) return "Linux";
  if (/^(win|w2k|wxp|wvista)/.test(os)) return "Windows";
  return clean(os);
}
