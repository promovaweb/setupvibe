/**
 * Cluster and high availability of Proxmox (spec 0103): state of the cluster,
 * options of the datacenter, resources and groups of the high availability,
 * and the creation of a cluster, the entry in one and the removal of a node.
 *
 * Proxmox lets only `root@pam` itself create a cluster, join one and remove a
 * node (their methods have no `permissions`), and a token of `root@pam` does
 * not count as it. A local connection runs `pvesh` as root, so it creates and
 * removes; it does not join, because `pvesh` takes the password of the other
 * node only as an argument. What a connection cannot do still has a plan, with
 * `refusal` and the `pvecm` command that does it, and its run refuses before
 * any request. Nothing here takes the password of another node: `pvecm add`
 * asks for it on the node itself.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection. A move of a resource has no task: Proxmox queues
 * it for the manager of the high availability. The rules of the values come
 * from `pve-cluster`, `pve-ha-manager` and `pve-common`.
 */
import { isIP } from "node:net";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, findGuest, flag, listGuests, listNodes, num, read, text, type ProxmoxGuest } from "./resources.ts";
import { sendTask } from "./snapshots.ts";
import { clean } from "./storage.ts";
import { refuseThisMachine } from "./this-machine.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

const AUDIT = "Sys.Audit on /";
const OPTIONS_WRITE = "Sys.Modify on /";
/** `pve-ha-manager` asks for it in every write of the high availability. */
const HA_WRITE = "Sys.Console on /";

const RESOURCES = "/cluster/ha/resources";
const GROUPS = "/cluster/ha/groups";
const CONFIG = "/cluster/config";

/* ------------------------------------------------------------------ Errors */

/** Takes out the credential of an address, up to its last @, and what `clean` knows. */
const masked = (value: string) => clean(value.replace(/\b([a-z][a-z\d+.-]*:\/\/)[^\s"']*@/gi, "$1***@"));
const maskedOrNull = (value: string | null) => (value === null ? null : masked(value));

/** Runs `work` with every message of Proxmox masked, and the privilege named when it is what is missing. */
async function guarded<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? masked(value) : value]));
    throw new ProxmoxError(e.kind, `${masked(e.message)}${e.kind === "forbidden" ? ` This needs the privilege ${needs}.` : ""}`, details);
  }
}

const readAudit = <S extends z.ZodType>(transport: ProxmoxTransport, schema: S, path: string) => guarded(AUDIT, () => read(transport, schema, path));
const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const CONTROL = /[\x00-\x1f\x7f]/;

/* ----------------------------------------------------------------- Cluster */

export interface ClusterLink {
  /** Number of the link of corosync, from 0. */
  link: number;
  address: string;
}

export interface ClusterNode {
  name: string;
  id: number | null;
  address: string | null;
  online: boolean;
  /** Null on a server that is not in a cluster. */
  votes: number | null;
  /** The node that answers this connection. */
  local: boolean;
  links: ClusterLink[];
}

export interface ClusterVotes {
  expected: number;
  /** Votes of the nodes that are online. */
  total: number;
  /** Votes the quorum needs. */
  needed: number;
}

export interface ClusterStatus {
  clustered: boolean;
  name: string | null;
  /** Null on a server that is not in a cluster. */
  quorate: boolean | null;
  votes: ClusterVotes | null;
  nodes: ClusterNode[];
  warning: string | null;
}

const NO_QUORUM = "The cluster has no quorum: the high availability is stopped, and Proxmox refuses changes to the cluster until enough nodes are back.";

const statusSchema = z.array(z.object({ type: text, name: text, nodeid: num, ip: text, local: flag, online: flag, quorate: flag }));
const corosyncSchema = z.array(z.looseObject({ name: text, node: text, nodeid: num, quorum_votes: num }));

function votesOf(nodes: ClusterNode[]): ClusterVotes {
  const sum = (list: ClusterNode[]) => list.reduce((total, n) => total + (n.votes ?? 0), 0);
  const expected = sum(nodes);
  return { expected, total: sum(nodes.filter((n) => n.online)), needed: Math.floor(expected / 2) + 1 };
}

/** The cluster of the server with quorum, votes, nodes and links; a server alone has only its node. */
export async function getClusterStatus(transport: ProxmoxTransport): Promise<ClusterStatus> {
  const rows = await readAudit(transport, statusSchema, "/cluster/status");
  const cluster = rows.find((r) => r.type === "cluster");
  const nodes = rows.filter((r) => r.type === "node").map((r): ClusterNode => ({ name: r.name ?? "", id: r.nodeid, address: r.ip, online: r.online, votes: null, local: r.local, links: [] })).sort((a, b) => byName(a.name, b.name));
  if (!cluster) return { clustered: false, name: null, quorate: null, votes: null, nodes, warning: null };
  for (const row of await readAudit(transport, corosyncSchema, `${CONFIG}/nodes`)) {
    const name = row.name ?? row.node ?? "";
    const links = Object.entries(row).flatMap(([key, value]): ClusterLink[] => {
      const link = key.match(/^ring(\d+)_addr$/)?.[1];
      return link !== undefined && typeof value === "string" && value ? [{ link: Number(link), address: value }] : [];
    }).sort((a, b) => a.link - b.link);
    let node = nodes.find((n) => n.name === name);
    // A node that never came up after it was added is only in the configuration of corosync.
    if (!node) nodes.push((node = { name, id: row.nodeid, address: null, online: false, votes: null, local: false, links: [] }));
    Object.assign(node, { votes: row.quorum_votes ?? 1, links, address: node.address ?? links[0]?.address ?? null });
  }
  nodes.sort((a, b) => byName(a.name, b.name));
  return { clustered: true, name: cluster.name, quorate: cluster.quorate, votes: votesOf(nodes), nodes, warning: cluster.quorate ? null : NO_QUORUM };
}

/* ----------------------------------------------------------------- Options */

const KEYBOARDS = ["da", "de", "de-ch", "en-gb", "en-us", "es", "fi", "fr", "fr-be", "fr-ca", "fr-ch", "hu", "is", "it", "ja", "lt", "mk", "nl", "no", "pl", "pt", "pt-br", "sl", "sv", "tr"];
const LANGUAGES = ["ar", "ca", "da", "de", "en", "es", "eu", "fa", "fr", "he", "hr", "it", "ja", "ka", "kr", "nb", "nl", "nn", "pl", "pt_BR", "ru", "sl", "sv", "tr", "ukr", "zh_CN", "zh_TW"];
export const CONSOLE_VIEWERS = ["html5", "vv", "xtermjs"] as const;
export const MIGRATION_TYPES = ["secure", "insecure"] as const;
export const HA_SHUTDOWN_POLICIES = ["conditional", "failover", "freeze", "migrate"] as const;
const BANDWIDTH = /^(?:default|restore|migration|clone|move)=\d+(?:\.\d+)?$/;

export const CLUSTER_OPTION_NAMES = ["keyboard", "language", "console", "migrationType", "migrationNetwork", "bwlimit", "macPrefix", "emailFrom", "httpProxy", "haShutdownPolicy", "description", "maxWorkers"] as const;
export type ClusterOptionName = (typeof CLUSTER_OPTION_NAMES)[number];

interface OptionRule {
  option: string;
  param: string;
  /** Key inside `param`, which is a list of `key=value`. */
  key?: string;
  default: string;
  /** The default is a value of the option, not only its description. */
  exact?: true;
  /** What to use, for a value that is refused; undefined accepts it. */
  refuse(value: string): string | undefined;
  /** The value may have more than one line. */
  multiline?: true;
}

const oneOf = (values: readonly string[]) => (value: string) => (values.includes(value) ? undefined : `Use ${values.join(", ")}.`);
const rule = (accepts: (value: string) => boolean, help: string) => (value: string) => (accepts(value) ? undefined : help);

function isNetwork(value: string): boolean {
  const [address = "", bits = "", ...rest] = value.split("/");
  const version = isIP(address);
  return version > 0 && rest.length === 0 && /^\d{1,3}$/.test(bits) && Number(bits) <= (version === 4 ? 32 : 128);
}

function isBandwidth(value: string): boolean {
  const parts = value.split(",");
  return parts.every((p) => BANDWIDTH.test(p)) && new Set(parts.map((p) => p.split("=")[0])).size === parts.length;
}

const OPTIONS: Record<ClusterOptionName, OptionRule> = {
  keyboard: { option: "--keyboard", param: "keyboard", default: "chosen by Proxmox", refuse: oneOf(KEYBOARDS) },
  language: { option: "--language", param: "language", default: "the one of the browser", refuse: oneOf(LANGUAGES) },
  console: { option: "--console", param: "console", default: "chosen by Proxmox", refuse: oneOf(CONSOLE_VIEWERS) },
  migrationType: { option: "--migration-type", param: "migration", key: "type", default: "secure", exact: true, refuse: oneOf(MIGRATION_TYPES) },
  migrationNetwork: { option: "--migration-network", param: "migration", key: "network", default: "the one of the cluster", refuse: rule(isNetwork, "Use a network with its size, such as 10.10.0.0/24.") },
  bwlimit: { option: "--bwlimit", param: "bwlimit", default: "no limit", refuse: rule(isBandwidth, "Use limits in KiB/s separated by commas, among default, restore, migration, clone and move, such as migration=102400,restore=51200.") },
  macPrefix: { option: "--mac-prefix", param: "mac_prefix", default: "BC:24:11", exact: true, refuse: rule((v) => /^[A-F\d][02468ACE](?::[A-F\d]{2}){0,2}(?::[A-F\d]?)?$/.test(v), "Use the start of a unicast MAC address, such as BC:24:11.") },
  emailFrom: { option: "--email-from", param: "email_from", default: "root@<node>", refuse: rule((v) => /^[\w+~-]+(?:\.[\w+~-]+)*@[A-Za-z\d-]+(?:\.[A-Za-z\d-]+)*$/.test(v), "Use an e-mail address, such as pve@example.com.") },
  httpProxy: { option: "--http-proxy", param: "http_proxy", default: "none", refuse: rule((v) => /^http:\/\/(?:\[[A-Fa-f\d:.]+\]|[\w.-]+)(?::\d{1,5})?\/?$/.test(v), "Use http://host:port.") },
  haShutdownPolicy: { option: "--ha-shutdown-policy", param: "ha", key: "shutdown_policy", default: "conditional", exact: true, refuse: oneOf(HA_SHUTDOWN_POLICIES) },
  description: { option: "--description", param: "description", default: "none", multiline: true, refuse: rule((v) => v.length <= 64 * 1024, "It has up to 65536 characters.") },
  maxWorkers: { option: "--max-workers", param: "max_workers", default: "4", exact: true, refuse: rule((v) => /^[1-9]\d{0,3}$/.test(v), "Use a whole number, 1 to 9999.") },
};
const PARAMS = new Set(Object.values(OPTIONS).map((o) => o.param));

/** What Proxmox does without the option. */
export const clusterOptionDefault = (name: string): string | undefined => OPTIONS[name as ClusterOptionName]?.default;

export interface ClusterOption {
  name: ClusterOptionName;
  /** As it is set; null when it is not. */
  value: string | null;
  /** What Proxmox does without it. */
  default: string;
  isDefault: boolean;
}

export interface ClusterOptions {
  options: ClusterOption[];
  /** The ones SetupVibe only reads. */
  other: Array<{ name: string; value: string }>;
  /** False when Proxmox left most of them out, for lack of Sys.Audit. */
  complete: boolean;
  warning: string | null;
}

type RawOptions = Record<string, unknown>;

/** `type=secure,network=...`, which Proxmox gives as text or already split. */
function pairsOf(value: unknown, defaultKey: string): Record<string, string> {
  if (value && typeof value === "object" && !Array.isArray(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, String(v)]));
  if (typeof value !== "string") return {};
  return Object.fromEntries(value.split(",").filter(Boolean).map((part) => {
    const at = part.indexOf("=");
    return at < 0 ? [defaultKey, part] : [part.slice(0, at), part.slice(at + 1)];
  }));
}

const pairsText = (pairs: Record<string, string>) => Object.entries(pairs).map(([k, v]) => `${k}=${v}`).join(",");
const mainKey = (param: string) => (param === "ha" ? "shutdown_policy" : "type");

function optionValue(raw: RawOptions, name: ClusterOptionName): string | null {
  const { param, key } = OPTIONS[name];
  const value = key === undefined ? raw[param] : pairsOf(raw[param], mainKey(param))[key];
  if (value === undefined || value === null) return null;
  return (typeof value === "object" ? pairsText(pairsOf(value, "")) : String(value)).trimEnd() || null;
}

/** Without Sys.Audit, Proxmox cuts the options and gives no error; the description and the MAC prefix always come with it. */
const seesOptions = (raw: RawOptions) => "mac_prefix" in raw || "description" in raw;
const readOptions = (transport: ProxmoxTransport) => readAudit(transport, configSchema, "/cluster/options");

/** The options of the datacenter, with the default of what is not set. */
export async function getClusterOptions(transport: ProxmoxTransport): Promise<ClusterOptions> {
  const raw = await readOptions(transport);
  const complete = seesOptions(raw);
  return {
    options: CLUSTER_OPTION_NAMES.map((name) => {
      const value = optionValue(raw, name);
      return { name, value: maskedOrNull(value), default: OPTIONS[name].default, isDefault: value === null || (OPTIONS[name].exact === true && value === OPTIONS[name].default) };
    }),
    // `allowed-tags` is about who asks, not an option.
    other: Object.entries(raw).filter(([name]) => !PARAMS.has(name) && name !== "allowed-tags" && name !== "digest").sort(([a], [b]) => byName(a, b))
      .map(([name, value]) => ({ name, value: masked(Array.isArray(value) ? value.join(",") : value && typeof value === "object" ? pairsText(pairsOf(value, "")) : String(value ?? "")) })),
    complete,
    warning: complete ? null : `Proxmox only gave some of the options, so the ones shown as default may be set. To see all of them, this token needs ${AUDIT}.`,
  };
}

export type ClusterOptionValues = Partial<Record<ClusterOptionName, string>>;

export interface ClusterOptionsPlan extends InstantRequest {
  connection: string;
  changes: FieldChange[];
  warning: string | null;
}

/** One value as Proxmox takes it; null takes the option out. */
function checkOption(name: ClusterOptionName, raw: string): string | null {
  const { option, refuse, multiline } = OPTIONS[name];
  const value = name === "macPrefix" ? raw.trim().toUpperCase() : multiline ? raw.trimEnd() : raw.trim();
  if (!value) return null;
  // Never repeated: it may have the password.
  if (name === "httpProxy" && value.includes("@")) throw error.usage(`${option} does not take a user and a password: every user who can read the options would see them. Use http://host:port.`, { option });
  if (!multiline && CONTROL.test(value)) throw error.usage(`Invalid ${option}: it has a line break or a control character.`, { option });
  const help = refuse(value);
  if (help) throw error.usage(`Invalid ${option}${value.length > 100 ? "" : ` "${masked(value)}"`}. ${help}`, { option });
  return value;
}

/** The options that would change. Never writes. */
export async function planClusterOptions(transport: ProxmoxTransport, { connection, values }: { connection: string; values: ClusterOptionValues }): Promise<ClusterOptionsPlan> {
  const asked = CLUSTER_OPTION_NAMES.flatMap((name): Array<[ClusterOptionName, string | null]> => (values[name] === undefined ? [] : [[name, checkOption(name, values[name])]]));
  if (!asked.length) throw error.usage("Nothing to change: pass at least one option, such as --migration-network.", { option: "--migration-network" });
  const raw = await readOptions(transport);
  if (!seesOptions(raw)) throw new ProxmoxError("forbidden", `Proxmox did not give the present options, and a change without them could lose what is set. This needs the privilege ${AUDIT}.`);

  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  const gone: string[] = [];
  const lists = new Map<string, Record<string, string>>();
  const touched = new Set<string>();
  for (const [name, next] of asked) {
    const { param, key, exact, default: fallback } = OPTIONS[name];
    const current = optionValue(raw, name);
    const effective = (value: string | null) => value ?? (exact ? fallback : null);
    const changed = effective(next) !== effective(name === "macPrefix" ? (current?.toUpperCase() ?? null) : current);
    if (changed) changes.push({ field: name, current: maskedOrNull(current), next });
    if (key === undefined) {
      if (!changed) continue;
      if (next === null) gone.push(param);
      else params[param] = next;
      continue;
    }
    if (changed) touched.add(param);
    // The whole list is sent, so a value put back to its default also leaves it.
    const pairs = lists.get(param) ?? pairsOf(raw[param], mainKey(param));
    if (next === null) delete pairs[key];
    else pairs[key] = next;
    lists.set(param, pairs);
  }
  for (const [param, { type, ...rest }] of lists) {
    if (!touched.has(param)) continue;
    // Proxmox does not take a migration without its type.
    const pairs = param === "migration" && (type !== undefined || Object.keys(rest).length) ? { type: type ?? OPTIONS.migrationType.default, ...rest } : rest;
    if (Object.keys(pairs).length) params[param] = pairsText(pairs);
    else gone.push(param);
  }
  if (gone.length) params.delete = gone.join(",");
  const insecure = changes.some((c) => c.field === "migrationType" && c.next === "insecure");
  return { connection, changes, warning: insecure ? "With insecure, the memory of the machines is not encrypted on its way to the other node: use it only in a network of your own." : null, method: "PUT", path: "/cluster/options", params };
}

export interface WriteOutcome<P> {
  plan: P;
  changed: boolean;
}

/** Plans again inside the lock and sends the one request of the plan. */
async function change<P extends InstantRequest>(transport: ProxmoxTransport, connection: string, needs: string, make: () => Promise<P>, changes: (plan: P) => boolean = () => true): Promise<WriteOutcome<P>> {
  return withConnectionLock(connection, async () => {
    const plan = await make();
    if (!changes(plan)) return { plan, changed: false };
    await guarded(needs, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

const hasChanges = (plan: { changes: FieldChange[] }) => plan.changes.length > 0;

export const runClusterOptions = (transport: ProxmoxTransport, request: { connection: string; values: ClusterOptionValues }) => change(transport, request.connection, OPTIONS_WRITE, () => planClusterOptions(transport, request), hasChanges);

/* -------------------------------------------------- High availability: read */

export const HA_STATES = ["started", "stopped", "disabled", "ignored"] as const;
export type HaState = (typeof HA_STATES)[number];

export interface HaStatus {
  quorate: boolean;
  /** Node whose manager decides; null when there is none, as before the first resource. */
  master: string | null;
  masterState: string | null;
  nodes: Array<{ node: string; state: string }>;
  warning: string | null;
}

export interface HaResource {
  /** `vm:<vmid>` or `ct:<vmid>`. */
  sid: string;
  vmid: number;
  type: "vm" | "ct";
  name: string;
  /** What was asked for. */
  state: string;
  /** How it is now; null before the manager sees it. */
  status: string | null;
  node: string | null;
  group: string | null;
  maxRestart: number;
  maxRelocate: number;
  comment: string | null;
}

export interface HaGroupNode {
  node: string;
  /** The highest is preferred. */
  priority: number;
}

export interface HaGroup {
  group: string;
  nodes: HaGroupNode[];
  /** Its resources run on no other node. */
  restricted: boolean;
  /** They do not go back when a preferred node returns. */
  nofailback: boolean;
  comment: string | null;
  /** `sid` of the resources in it. */
  usedBy: string[];
}

export interface HaGroups {
  /** False on a server that changed the groups for rules, from Proxmox VE 9 on. */
  supported: boolean;
  groups: HaGroup[];
}

export const GROUPS_GONE = "This server no longer has groups in the high availability: Proxmox VE 9 changed them for affinity rules, which SetupVibe does not manage. See them in its web interface, in Datacenter, HA, Affinity Rules.";

const currentSchema = z.array(z.object({ type: text, node: text, status: text, sid: text, state: text, crm_state: text, quorate: flag }));
const resourcesSchema = z.array(z.object({ sid: z.string(), state: text, group: text, max_restart: num, max_relocate: num, comment: text, digest: text }));
const groupsSchema = z.array(z.object({ group: z.string(), nodes: text, restricted: flag, nofailback: flag, comment: text, digest: text }));

const readCurrent = (transport: ProxmoxTransport) => readAudit(transport, currentSchema, "/cluster/ha/status/current");
/** `pve1 (active, Sun Dec 27 10:00:00 2026)` → `active`. */
const managerState = (status: string | null) => status?.match(/\(([^,)]+)/)?.[1] ?? status ?? "unknown";
const isQuorate = (rows: z.output<typeof currentSchema>) => rows.some((r) => r.type === "quorum" && r.quorate);

/** The manager of the high availability: its master, the state on each node and the quorum. */
export async function getHaStatus(transport: ProxmoxTransport): Promise<HaStatus> {
  const rows = await readCurrent(transport);
  const master = rows.find((r) => r.type === "master");
  const quorate = isQuorate(rows);
  return {
    quorate, master: master?.node ?? null, masterState: master ? managerState(master.status) : null,
    nodes: rows.filter((r) => r.type === "lrm").map((r) => ({ node: r.node ?? "", state: managerState(r.status) })).sort((a, b) => byName(a.node, b.node)),
    warning: quorate ? null : NO_QUORUM,
  };
}

/** A resource or a group as Proxmox has it, not masked, with what the change of it needs. */
type Own<T> = T & { digest: string | null };

async function readResources(transport: ProxmoxTransport, guests: ProxmoxGuest[]): Promise<{ resources: Array<Own<HaResource>>; warning: string | null }> {
  const [rows, current] = await Promise.all([readAudit(transport, resourcesSchema, RESOURCES), readCurrent(transport)]);
  const resources = rows.flatMap((r): Array<Own<HaResource>> => {
    const [, type, id] = r.sid.match(/^(vm|ct):(\d+)$/) ?? [];
    if (!type) return [];
    const vmid = Number(id);
    const guest = guests.find((g) => g.vmid === vmid);
    const service = current.find((c) => c.type === "service" && c.sid === r.sid);
    return [{
      sid: r.sid, vmid, type: type as "vm" | "ct", name: guest?.name ?? "", state: !r.state || r.state === "enabled" ? "started" : r.state, status: service?.state ?? service?.crm_state ?? null,
      node: service?.node ?? guest?.node ?? null, group: r.group || null, maxRestart: r.max_restart ?? 1, maxRelocate: r.max_relocate ?? 1, comment: r.comment || null, digest: r.digest,
    }];
  });
  return { resources: resources.sort((a, b) => a.vmid - b.vmid), warning: isQuorate(current) ? null : NO_QUORUM };
}

const shown = <T extends { comment: string | null }>({ digest: _, ...value }: Own<T>) => ({ ...value, comment: maskedOrNull(value.comment) }) as unknown as T;

/** Every machine the high availability watches. */
export async function listHaResources(transport: ProxmoxTransport): Promise<{ resources: HaResource[]; warning: string | null }> {
  const { resources, warning } = await readResources(transport, await listGuests(transport));
  return { resources: resources.map((r) => shown<HaResource>(r)), warning };
}

function requireResource(resources: Array<Own<HaResource>>, vmid: number): Own<HaResource> {
  const found = resources.find((r) => r.vmid === vmid);
  if (!found) throw new ProxmoxError("not-found", `Machine ${vmid} is not in the high availability. In it: ${resources.map((r) => r.sid).join(", ") || "none"}.`, { vmid });
  return found;
}

export async function getHaResource(transport: ProxmoxTransport, vmid: number): Promise<HaResource> {
  return shown<HaResource>(requireResource((await readResources(transport, await listGuests(transport))).resources, vmid));
}

/** The nodes of a group, the preferred ones first. */
const groupNodes = (value: string | null) => (value ?? "").split(/[,;\s]+/).filter(Boolean).map((part): HaGroupNode => {
  const [node = "", priority] = part.split(":");
  return { node, priority: Number(priority ?? 0) };
}).sort((a, b) => b.priority - a.priority || byName(a.node, b.node));

/** `pve1:2,pve2`, as Proxmox takes it. */
export const groupNodesText = (nodes: HaGroupNode[]) => nodes.map((n) => (n.priority ? `${n.node}:${n.priority}` : n.node)).join(",");

/** Null on a server that has rules in place of groups. */
async function readGroups(transport: ProxmoxTransport, resources: HaResource[]): Promise<Array<Own<HaGroup>> | null> {
  let rows: z.output<typeof groupsSchema>;
  try {
    rows = await readAudit(transport, groupsSchema, GROUPS);
  } catch (e) {
    if (e instanceof ProxmoxError && /migrated to rules/.test(e.message)) return null;
    throw e;
  }
  return rows.map((g) => ({
    group: g.group, nodes: groupNodes(g.nodes), restricted: g.restricted, nofailback: g.nofailback, comment: g.comment || null,
    usedBy: resources.filter((r) => r.group === g.group).map((r) => r.sid), digest: g.digest,
  })).sort((a, b) => byName(a.group, b.group));
}

const readBoth = async (transport: ProxmoxTransport) => {
  const { resources } = await readResources(transport, []);
  return readGroups(transport, resources);
};

/** Every group with who uses it; `supported` is false on a server without groups. */
export async function listHaGroups(transport: ProxmoxTransport): Promise<HaGroups> {
  const groups = await readBoth(transport);
  return { supported: groups !== null, groups: (groups ?? []).map((g) => shown<HaGroup>(g)) };
}

function requireGroup(groups: Array<Own<HaGroup>> | null, name: string): Own<HaGroup> {
  if (!groups) throw error.usage(GROUPS_GONE, { reason: "unsupported" });
  const found = groups.find((g) => g.group === name);
  if (!found) throw new ProxmoxError("not-found", `No group "${name}" in the high availability. Existing: ${groups.map((g) => g.group).join(", ") || "none"}.`, { group: name });
  return found;
}

/** One group; null with `supported` false on a server without groups. */
export async function getHaGroup(transport: ProxmoxTransport, name: string): Promise<{ supported: boolean; group: HaGroup | null }> {
  const groups = await readBoth(transport);
  return groups ? { supported: true, group: shown<HaGroup>(requireGroup(groups, name)) } : { supported: false, group: null };
}

/* --------------------------------------------- High availability: resources */

export interface HaResourceValues {
  /** An empty value takes it out of the group, in a change. */
  group?: string;
  state?: string;
  maxRestart?: number;
  maxRelocate?: number;
  /** An empty value takes it out, in a change. */
  comment?: string;
}

export interface HaResourceRequest extends HaResourceValues {
  connection: string;
  vmid: number;
}

interface ResourcePlan extends InstantRequest {
  connection: string;
  sid: string;
  vmid: number;
  name: string;
  warning: string | null;
}

export interface HaResourceAddPlan extends ResourcePlan {
  state: string;
  group: string | null;
  maxRestart: number;
  maxRelocate: number;
  comment: string | null;
}

export interface HaResourceSetPlan extends ResourcePlan {
  changes: FieldChange[];
}

export interface HaResourceRemovalPlan extends ResourcePlan {
  resource: HaResource;
}

function checkComment(comment: string | undefined): void {
  if (comment === undefined) return;
  if (CONTROL.test(comment)) throw error.usage("Invalid --comment: it has a line break or a control character.", { option: "--comment" });
  if (comment.length > 4096) throw error.usage("Invalid --comment: it has up to 4096 characters.", { option: "--comment" });
}

function checkValues({ state, maxRestart, maxRelocate, comment }: HaResourceValues): void {
  if (state !== undefined && !(HA_STATES as readonly string[]).includes(state)) throw error.usage(`Invalid --state "${state}". Use ${HA_STATES.join(", ")}.`, { option: "--state" });
  for (const [option, value] of [["--max-restart", maxRestart], ["--max-relocate", maxRelocate]] as const) {
    if (value !== undefined && !(Number.isInteger(value) && value >= 0)) throw error.usage(`Invalid ${option} "${value}". Use a whole number, 0 or higher.`, { option });
  }
  checkComment(comment);
}

const turnsOff = (state: string | undefined) => state === "stopped" || state === "disabled";
/** Spec 0121: the high availability does not turn off the VM where SetupVibe runs. */
const keepThisMachine = async (transport: ProxmoxTransport, vmid: number, action: "ha-off" | "ha-move") => refuseThisMachine(transport, (await listGuests(transport)).filter((g) => g.vmid === vmid), action);
const joined = (...warnings: Array<string | false | null | undefined>) => warnings.filter(Boolean).join(" ") || null;
const IGNORED = "While it is ignored, the high availability neither watches it nor moves it.";
/** The manager takes a resource to a node of its group. */
const leavesNode = (group: HaGroup | null, node: string | null) => group !== null && node !== null && !group.nodes.some((n) => n.node === node) && `The group ${group.group} does not have ${node}, where the machine is: the high availability moves it to ${group.nodes.map((n) => n.node).join(" or ")}.`;

/** The new resource, with what the manager does as soon as it sees it. Never writes. */
export async function planHaResourceAdd(transport: ProxmoxTransport, request: HaResourceRequest): Promise<HaResourceAddPlan> {
  const { connection, vmid, group: groupName, state, maxRestart, maxRelocate, comment } = request;
  checkValues(request);
  const guest = await findGuest(transport, connection, vmid);
  const sid = `${guest.type === "vm" ? "vm" : "ct"}:${vmid}`;
  if (guest.template) throw error.usage(`${vmid} is a template: it is never turned on, so the high availability does not take it.`, { argument: "vmid" });
  if (turnsOff(state)) await keepThisMachine(transport, vmid, "ha-off");
  const { resources } = await readResources(transport, [guest]);
  if (resources.some((r) => r.vmid === vmid)) throw error.usage(`${vmid} is already in the high availability. Change it with ha resource set ${vmid}.`, { argument: "vmid", reason: "exists" });
  const group = groupName ? requireGroup(await readGroups(transport, resources), groupName) : null;
  return {
    connection, sid, vmid, name: guest.name, state: state ?? "started", group: group?.group ?? null, maxRestart: maxRestart ?? 1, maxRelocate: maxRelocate ?? 1, comment: comment || null,
    warning: joined(
      turnsOff(state) ? guest.status !== "stopped" && `The machine is ${guest.status}, and the high availability turns the machine off.` : state !== "ignored" && guest.status === "stopped" && "The machine is stopped, and the high availability starts it.",
      state === "ignored" && IGNORED, leavesNode(group, guest.node),
    ),
    method: "POST", path: RESOURCES,
    params: {
      sid, ...(state === undefined ? {} : { state }), ...(group ? { group: group.group } : {}), ...(maxRestart === undefined ? {} : { max_restart: maxRestart }),
      ...(maxRelocate === undefined ? {} : { max_relocate: maxRelocate }), ...(comment ? { comment } : {}),
    },
  };
}

export const runHaResourceAdd = (transport: ProxmoxTransport, request: HaResourceRequest) => change(transport, request.connection, HA_WRITE, () => planHaResourceAdd(transport, request));

/** Reads the machine only for its name and node: a resource whose machine is gone can still be changed. */
async function resourceOf(transport: ProxmoxTransport, vmid: number): Promise<{ resource: Own<HaResource>; resources: Array<Own<HaResource>> }> {
  const { resources } = await readResources(transport, await listGuests(transport));
  return { resource: requireResource(resources, vmid), resources };
}

export async function planHaResourceSet(transport: ProxmoxTransport, request: HaResourceRequest): Promise<HaResourceSetPlan> {
  const { connection, vmid, state, maxRestart, maxRelocate, comment } = request;
  if ([request.group, state, maxRestart, maxRelocate, comment].every((v) => v === undefined)) throw error.usage("Nothing to change: pass --state, --group, --max-restart, --max-relocate or --comment.", { option: "--state" });
  checkValues(request);
  const { resource, resources } = await resourceOf(transport, vmid);
  const group = request.group ? requireGroup(await readGroups(transport, resources), request.group) : null;

  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  const gone: string[] = [];
  const set = (field: "state" | "group" | "maxRestart" | "maxRelocate" | "comment", param: string, next: string | number | undefined) => {
    if (next === undefined || (next || (next === 0 ? 0 : null)) === resource[field]) return;
    const text = (value: string | number | null) => (value === null || value === "" ? null : masked(String(value)));
    changes.push({ field, current: text(resource[field]), next: text(next) });
    if (next === "") gone.push(param);
    else params[param] = next;
  };
  set("state", "state", state);
  set("group", "group", request.group);
  set("maxRestart", "max_restart", maxRestart);
  set("maxRelocate", "max_relocate", maxRelocate);
  set("comment", "comment", comment);
  if (gone.length) params.delete = gone.join(",");
  if (resource.digest) params.digest = resource.digest;
  const newState = changes.find((c) => c.field === "state")?.next;
  if (newState && turnsOff(newState)) await keepThisMachine(transport, vmid, "ha-off");
  return {
    connection, sid: resource.sid, vmid, name: resource.name, changes,
    warning: joined(
      newState && turnsOff(newState) && `The high availability turns the machine off${newState === "disabled" ? ", and does not take it to another node when its node fails" : ""}.`,
      newState === "started" && "The high availability turns the machine on, if it is off.", newState === "ignored" && IGNORED,
      changes.some((c) => c.field === "group") && leavesNode(group, resource.node),
    ),
    method: "PUT", path: `${RESOURCES}/${resource.sid}`, params,
  };
}

export const runHaResourceSet = (transport: ProxmoxTransport, request: HaResourceRequest) => change(transport, request.connection, HA_WRITE, () => planHaResourceSet(transport, request), hasChanges);

export async function planHaResourceRemoval(transport: ProxmoxTransport, { connection, vmid }: { connection: string; vmid: number }): Promise<HaResourceRemovalPlan> {
  const { resource } = await resourceOf(transport, vmid);
  return {
    connection, sid: resource.sid, vmid, name: resource.name, resource: shown<HaResource>(resource),
    warning: "The machine stays as it is, and is no longer watched: if its node fails, nothing starts it on another one.",
    method: "DELETE", path: `${RESOURCES}/${resource.sid}`, params: {},
  };
}

export const runHaResourceRemoval = (transport: ProxmoxTransport, request: { connection: string; vmid: number }) => change(transport, request.connection, HA_WRITE, () => planHaResourceRemoval(transport, request));

export type HaMove = "migrate" | "relocate";

export interface HaMoveRequest {
  connection: string;
  vmid: number;
  action: HaMove;
  target: string;
}

export interface HaMovePlan extends ResourcePlan {
  action: HaMove;
  /** Where it is. */
  from: string | null;
  target: string;
}

export interface HaMoveResult extends WriteOutcome<HaMovePlan> {
  /** `sid` of the resources a rule takes along. */
  comigrated: string[];
  /** The ones a rule keeps in the way: with any, the machine does not move. */
  blocking: Array<{ sid: string; cause: string }>;
}

const moveSchema = z.object({
  "comigrated-resources": z.array(z.string()).nullish().transform((v) => v ?? []),
  "blocking-resources": z.array(z.object({ sid: z.string(), cause: z.string() })).nullish().transform((v) => v ?? []),
});

export async function planHaMove(transport: ProxmoxTransport, { connection, vmid, action, target }: HaMoveRequest): Promise<HaMovePlan> {
  if (!target) throw error.usage("Tell where the machine goes, with --target and the name of a node.", { option: "--target" });
  const { resource, resources } = await resourceOf(transport, vmid);
  const nodes = await listNodes(transport);
  const node = nodes.find((n) => n.name === target);
  if (!node) throw unknownNode(target, nodes);
  if (resource.node === target) throw error.usage(`${resource.sid} is already on ${target}.`, { option: "--target" });
  if (node.status === "offline") throw offlineError(target);
  const group = resource.group === null ? undefined : (await readGroups(transport, resources))?.find((g) => g.group === resource.group);
  if (group?.restricted && !group.nodes.some((n) => n.node === target)) {
    throw error.usage(`${resource.sid} is in the group ${group.group}, which is restricted to its nodes: ${group.nodes.map((n) => n.node).join(", ")}. Choose one of them.`, { option: "--target" });
  }
  if (action === "relocate" || resource.type === "ct") await keepThisMachine(transport, vmid, "ha-move");
  return {
    connection, sid: resource.sid, vmid, name: resource.name, action, from: resource.node, target,
    warning: action === "relocate" ? `The machine is turned off and started again on ${target}.` : resource.type === "ct" ? `A container does not move while it runs: it is turned off and started again on ${target}.` : null,
    method: "POST", path: `${RESOURCES}/${resource.sid}/${action}`, params: { node: target },
  };
}

/** Asks for the move; the manager of the high availability does it later, without a task to follow. */
export async function runHaMove(transport: ProxmoxTransport, request: HaMoveRequest): Promise<HaMoveResult> {
  return withConnectionLock(request.connection, () => guarded(HA_WRITE, async () => {
    const plan = await planHaMove(transport, request);
    let answer: unknown;
    try {
      answer = await transport.request(plan.method, plan.path, plan.params);
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
      throw new ProxmoxError("timeout", `${e.message} The move may have been asked for: read the resource again before repeating it.`, e.details);
    }
    // Versions before the rules answer without a body.
    const { data } = moveSchema.safeParse(answer ?? {});
    return { plan, changed: true, comigrated: data?.["comigrated-resources"] ?? [], blocking: data?.["blocking-resources"] ?? [] };
  }));
}

/* ------------------------------------------------ High availability: groups */

export interface HaGroupRequest {
  connection: string;
  group: string;
  /** `pve1:2,pve2:1,pve3`. */
  nodes?: string;
  restricted?: boolean;
  nofailback?: boolean;
  comment?: string;
}

export interface HaGroupCreatePlan extends InstantRequest {
  connection: string;
  group: string;
  nodes: HaGroupNode[];
  restricted: boolean;
  nofailback: boolean;
  comment: string | null;
}

export interface HaGroupSetPlan extends InstantRequest {
  connection: string;
  group: string;
  changes: FieldChange[];
  warning: string | null;
}

export interface HaGroupRemovalPlan extends InstantRequest {
  connection: string;
  group: string;
  current: HaGroup;
}

/** The nodes of `--nodes`, checked against the ones of the cluster. */
async function checkNodes(transport: ProxmoxTransport, value: string): Promise<HaGroupNode[]> {
  const option = "--nodes";
  const parts = value.split(/[,;\s]+/).filter(Boolean);
  const bad = parts.find((p) => !/^[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?(?::\d{1,6})?$/.test(p));
  if (!parts.length || bad !== undefined) throw error.usage(`Invalid ${option} "${bad ?? value}". Use nodes separated by commas, each with an optional priority, such as pve1:2,pve2:1; the highest is preferred.`, { option });
  const asked = groupNodes(parts.join(","));
  const twice = asked.find((n, i) => asked.findIndex((o) => o.node === n.node) !== i);
  if (twice) throw error.usage(`Invalid ${option}: ${twice.node} is there twice.`, { option });
  const nodes = await listNodes(transport);
  const unknown = asked.find((n) => !nodes.some((o) => o.name === n.node));
  if (unknown) throw unknownNode(unknown.node, nodes);
  return asked;
}

export async function planHaGroupCreate(transport: ProxmoxTransport, { connection, group, nodes: value, restricted = false, nofailback = false, comment }: HaGroupRequest): Promise<HaGroupCreatePlan> {
  if (!/^[a-z][a-z\d_-]+$/i.test(group)) throw error.usage(`Invalid group name "${group}". It starts with a letter and has letters, digits, hyphens and underscores, 2 or more.`, { argument: "group" });
  checkComment(comment);
  if (!value) throw error.usage("Tell the nodes of the group, with --nodes, such as --nodes pve1:2,pve2:1.", { option: "--nodes" });
  const groups = await readBoth(transport);
  if (!groups) throw error.usage(GROUPS_GONE, { reason: "unsupported" });
  if (groups.some((g) => g.group === group)) throw error.usage(`The group ${group} already exists: change it with ha group set ${group}.`, { argument: "group", reason: "exists" });
  const nodes = await checkNodes(transport, value);
  return {
    connection, group, nodes, restricted, nofailback, comment: comment || null, method: "POST", path: GROUPS,
    params: { group, nodes: groupNodesText(nodes), ...(restricted ? { restricted: 1 } : {}), ...(nofailback ? { nofailback: 1 } : {}), ...(comment ? { comment } : {}) },
  };
}

export const runHaGroupCreate = (transport: ProxmoxTransport, request: HaGroupRequest) => change(transport, request.connection, HA_WRITE, () => planHaGroupCreate(transport, request));

export async function planHaGroupSet(transport: ProxmoxTransport, request: HaGroupRequest): Promise<HaGroupSetPlan> {
  const { connection, nodes: value, restricted, nofailback, comment } = request;
  if ([value, restricted, nofailback, comment].every((v) => v === undefined)) throw error.usage("Nothing to change: pass --nodes, --restricted, --nofailback or --comment.", { option: "--nodes" });
  checkComment(comment);
  const found = requireGroup(await readBoth(transport), request.group);
  const nodes = value === undefined ? undefined : await checkNodes(transport, value);

  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  const present = groupNodesText(found.nodes);
  if (nodes && groupNodesText(nodes) !== present) {
    params.nodes = groupNodesText(nodes);
    changes.push({ field: "nodes", current: present, next: params.nodes });
  }
  for (const [field, next] of [["restricted", restricted], ["nofailback", nofailback]] as const) {
    if (next === undefined || next === found[field]) continue;
    params[field] = next ? 1 : 0;
    changes.push({ field, current: found[field] ? "yes" : "no", next: next ? "yes" : "no" });
  }
  if (comment !== undefined && comment !== (found.comment ?? "")) {
    params[comment ? "comment" : "delete"] = comment || "comment";
    changes.push({ field: "comment", current: maskedOrNull(found.comment), next: comment ? masked(comment) : null });
  }
  if (found.digest) params.digest = found.digest;
  const moves = found.usedBy.length > 0 && changes.some((c) => c.field !== "comment");
  return { connection, group: found.group, changes, warning: moves ? `The high availability may move what is in the group: ${found.usedBy.join(", ")}.` : null, method: "PUT", path: `${GROUPS}/${found.group}`, params };
}

export const runHaGroupSet = (transport: ProxmoxTransport, request: HaGroupRequest) => change(transport, request.connection, HA_WRITE, () => planHaGroupSet(transport, request), hasChanges);

export async function planHaGroupRemoval(transport: ProxmoxTransport, { connection, group }: { connection: string; group: string }): Promise<HaGroupRemovalPlan> {
  const found = requireGroup(await readBoth(transport), group);
  if (found.usedBy.length) throw error.usage(`The group ${group} is used by ${found.usedBy.join(", ")}. Take them out of it first, with ha resource set <vmid> --group=.`, { argument: "group", usedBy: found.usedBy });
  return { connection, group, current: shown<HaGroup>(found), method: "DELETE", path: `${GROUPS}/${group}`, params: {} };
}

export const runHaGroupRemoval = (transport: ProxmoxTransport, request: { connection: string; group: string }) => change(transport, request.connection, HA_WRITE, () => planHaGroupRemoval(transport, request));

/* -------------------------------------- Create, join and remove from a cluster */

/** What the three plans have. */
interface RootPlan extends InstantRequest {
  connection: string;
  /** The node of the connection. */
  node: string;
  /** Why this connection cannot do it; null when it can. */
  refusal: string | null;
  /** The command that does the same on the node. */
  command: string;
  warning: string;
}

const isLocal = (transport: ProxmoxTransport) => transport.origin?.url === null;
const onTheNode = (command: string) => `Do it on the node, as root, with: ${command}`;
const rootOnly = (transport: ProxmoxTransport, what: string, command: string) =>
  isLocal(transport) ? null : `Proxmox lets only root@pam itself ${what}, and refuses every API token, also the ones of root@pam. ${onTheNode(command)}`;

function requireAllowed(refusal: string | null, command: string): void {
  if (refusal) throw error.usage(refusal, { reason: "unsupported", command });
}

/** Refuses a change that cannot be undone without its name typed again. */
export function requireTypedName(expected: string, typed: string | undefined, option: "--confirm-name" | "--confirm-node"): void {
  if (typed !== expected) throw error.usage(`This cannot be undone. To go on, pass ${option} ${expected}.`, { option });
}

function checkLinks(links: Array<string | undefined>): string[] {
  links.forEach((value, i) => {
    const option = `--link${i}`;
    if (value !== undefined && !isIP(value)) throw error.usage(`Invalid ${option} "${value}". Use an IP address of this node.`, { option });
    if (value !== undefined && i > 0 && links[i - 1] === undefined) throw error.usage(`${option} goes with --link${i - 1}.`, { option });
  });
  return links.filter((v): v is string => v !== undefined);
}

const linkParams = (links: string[]) => Object.fromEntries(links.map((address, i) => [`link${i}`, address]));
const linkArgs = (links: string[]) => links.map((address, i) => ` --link${i} ${address}`).join("");

/** The node of a server that is in no cluster. */
async function requireAlone(transport: ProxmoxTransport): Promise<string> {
  const { clustered, name, nodes } = await getClusterStatus(transport);
  if (clustered) throw error.usage(`This server is already in the cluster ${name}: a node is in only one.`, { cluster: name });
  return (nodes.find((n) => n.local) ?? nodes[0])?.name ?? "";
}

export interface ClusterCreateRequest {
  connection: string;
  name: string;
  /** Addresses of this node on each link of corosync; its own address when there is none. */
  links?: Array<string | undefined>;
}

export interface ClusterCreatePlan extends RootPlan {
  name: string;
  links: string[];
}

const createCommand = (name: string, links: string[]) => `pvecm create ${name}${linkArgs(links)}`;

function checkCreate(transport: ProxmoxTransport, { name, links: values = [] }: ClusterCreateRequest) {
  if (name.length > 15 || !/^[A-Za-z\d](?:[A-Za-z\d-]*[A-Za-z\d])?$/.test(name)) throw error.usage(`Invalid cluster name "${name}". Use letters, digits and hyphens, starting and ending with a letter or a digit, up to 15.`, { argument: "name" });
  const links = checkLinks(values);
  const command = createCommand(name, links);
  return { links, command, refusal: rootOnly(transport, "create a cluster", command) };
}

/** Refuses, before any request, what Proxmox would not take from this connection. */
export function requireClusterCreate(transport: ProxmoxTransport, request: ClusterCreateRequest): void {
  const { refusal, command } = checkCreate(transport, request);
  requireAllowed(refusal, command);
}

export async function planClusterCreate(transport: ProxmoxTransport, request: ClusterCreateRequest): Promise<ClusterCreatePlan> {
  const { links, command, refusal } = checkCreate(transport, request);
  const { connection, name } = request;
  return {
    connection, node: await requireAlone(transport), name, links, refusal, command,
    warning: "The name cannot be changed later. The services of the cluster are started on this node, and its configuration is kept.",
    method: "POST", path: CONFIG, params: { clustername: name, ...linkParams(links) },
  };
}

export async function runClusterCreate(transport: ProxmoxTransport, request: ClusterCreateRequest & { confirm?: string }, options: GuestActionOptions = {}): Promise<WriteOutcome<ClusterCreatePlan> & { upid: string; exitStatus: string }> {
  requireClusterCreate(transport, request);
  requireTypedName(request.name, request.confirm, "--confirm-name");
  return withConnectionLock(request.connection, () => guarded("of root@pam", async () => {
    const plan = await planClusterCreate(transport, request);
    const task = await sendTask(transport, { ...plan, method: "POST" }, options);
    return { plan, changed: true, ...task };
  }));
}

export interface JoinInfo {
  cluster: string | null;
  /** The node Proxmox suggests to join through. */
  node: string;
  address: string | null;
  fingerprint: string | null;
  nodes: Array<{ name: string; id: number | null; address: string | null; fingerprint: string | null; votes: number | null }>;
}

const joinSchema = z.object({
  preferred_node: text,
  totem: z.looseObject({ cluster_name: text }).nullish(),
  nodelist: z.array(z.object({ name: z.string(), nodeid: num, pve_addr: text, pve_fp: text, quorum_votes: num })),
});

export const joinCommand = (hostname: string, fingerprint: string, links: string[] = []) => `pvecm add ${hostname} --fingerprint ${fingerprint}${linkArgs(links)}`;

/** What another node needs to join this cluster; the password is not in it. */
export async function getJoinInfo(transport: ProxmoxTransport): Promise<JoinInfo> {
  const info = await readAudit(transport, joinSchema, `${CONFIG}/join`).catch((e: unknown) => {
    if (!(e instanceof ProxmoxError) || !/not in a cluster/i.test(e.message)) throw e;
    throw new ProxmoxError("not-found", "This server is not in a cluster, so there is none to join. Create one with proxmox cluster create.", e.details);
  });
  const nodes = info.nodelist.map((n) => ({ name: n.name, id: n.nodeid, address: n.pve_addr, fingerprint: n.pve_fp, votes: n.quorum_votes })).sort((a, b) => byName(a.name, b.name));
  const preferred = nodes.find((n) => n.name === info.preferred_node) ?? nodes[0];
  return { cluster: info.totem?.cluster_name ?? null, node: preferred?.name ?? "", address: preferred?.address ?? null, fingerprint: preferred?.fingerprint ?? null, nodes };
}

export interface ClusterJoinRequest {
  connection: string;
  /** A node that is already in the cluster. */
  hostname: string;
  fingerprint: string;
  links?: Array<string | undefined>;
}

export interface ClusterJoinPlan extends RootPlan {
  hostname: string;
  fingerprint: string;
  links: string[];
  /** Machines of the node, which must leave it first. */
  guests: Array<{ vmid: number; name: string }>;
  refusal: string;
}

function checkJoin(transport: ProxmoxTransport, { hostname, fingerprint, links: values = [] }: ClusterJoinRequest) {
  if (!isIP(hostname) && !/^(?=.{1,253}$)[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*$/i.test(hostname)) throw error.usage(`Invalid --hostname "${hostname}". Use the address or the name of a node of the cluster, without the protocol or the port.`, { option: "--hostname" });
  if (!/^(?:[A-F\d]{2}:){31}[A-F\d]{2}$/i.test(fingerprint)) throw error.usage("Invalid --fingerprint. It is the SHA-256 of the certificate of the other node, 32 pairs of hexadecimal digits separated by colons, as proxmox cluster join-info shows it.", { option: "--fingerprint" });
  const links = checkLinks(values);
  const command = joinCommand(hostname, fingerprint, links);
  const refusal = rootOnly(transport, "join a cluster", command) ?? `pvesh takes the password of the other node only as an argument, which every user of this machine can read in the list of processes. ${onTheNode(command)}`;
  return { links, command, refusal };
}

/** No connection can join: an API token is refused, and pvesh would show the password. */
export function requireClusterJoin(transport: ProxmoxTransport, request: ClusterJoinRequest): never {
  const { refusal, command } = checkJoin(transport, request);
  throw error.usage(refusal, { reason: "unsupported", command });
}

export async function planClusterJoin(transport: ProxmoxTransport, request: ClusterJoinRequest): Promise<ClusterJoinPlan> {
  const { links, command, refusal } = checkJoin(transport, request);
  const { connection, hostname, fingerprint } = request;
  const node = await requireAlone(transport);
  const guests = (await listGuests(transport)).map(({ vmid, name }) => ({ vmid, name }));
  return {
    connection, node, hostname, fingerprint, links, guests, refusal, command,
    warning: `${node} must have no machine${guests.length ? `, and it has ${guests.map((g) => g.vmid).join(", ")}: back them up and remove them first, or it does not join` : ""}. Its configuration, with storage, users and tokens, is replaced by the one of the cluster. The connection with it drops while it joins, and the token of this connection may stop working: read the status again after it.`,
    method: "POST", path: `${CONFIG}/join`, params: { hostname, fingerprint, ...linkParams(links) },
  };
}

export interface NodeRemovalPlan extends RootPlan {
  removed: string;
  /** Machines that are still on it. */
  guests: Array<{ vmid: number; name: string }>;
  /** After it leaves. */
  votes: ClusterVotes;
}

const removalCommand = (node: string) => `pvecm delnode ${node}`;
const removalRefusal = (transport: ProxmoxTransport, node: string) => rootOnly(transport, "remove a node", removalCommand(node));

export function requireNodeRemoval(transport: ProxmoxTransport, node: string): void {
  requireAllowed(removalRefusal(transport, node), removalCommand(node));
}

export async function planNodeRemoval(transport: ProxmoxTransport, { connection, node: name }: { connection: string; node: string }): Promise<NodeRemovalPlan> {
  const argument = { argument: "node" };
  const status = await getClusterStatus(transport);
  if (!status.clustered || !status.votes) throw error.usage("This server is not in a cluster, so there is no node to remove.", argument);
  const node = status.nodes.find((n) => n.name === name);
  if (!node) throw new ProxmoxError("not-found", `No node "${name}". Existing: ${status.nodes.map((n) => n.name).join(", ")}.`, { node: name });
  if (node.local) throw error.usage(`${name} is the node of this connection: a node does not remove itself. Use a connection to one that stays.`, argument);
  if (node.online) throw error.usage(`${name} is online: turn it off first, and do not turn it on again in this network.`, argument);
  if (!status.quorate) throw error.usage(`The cluster has no quorum (${status.votes.total} of ${status.votes.expected} votes, and it needs ${status.votes.needed}), and Proxmox removes no node without it. Bring nodes back first; in a cluster of two nodes, where that is not possible, see "pvecm expected 1" in the manual of Proxmox.`, argument);
  const votes = votesOf(status.nodes.filter((n) => n !== node));
  if (votes.total < votes.needed) throw error.usage(`Without ${name}, the cluster would have no quorum: ${votes.total} of ${votes.expected} votes are online, and it would need ${votes.needed}. Bring nodes back first.`, argument);
  const guests = (await listGuests(transport)).filter((g) => g.node === name).map(({ vmid, name: guest }) => ({ vmid, name: guest }));
  return {
    connection, node: status.nodes.find((n) => n.local)?.name ?? "", removed: name, guests, votes, refusal: removalRefusal(transport, name), command: removalCommand(name),
    warning: `${name} must never be turned on again in the same network with its present installation: it would still act as a node of the cluster.${guests.length ? ` It has machines (${guests.map((g) => g.vmid).join(", ")}), and their configuration is lost: have a backup of them first.` : ""}`,
    method: "DELETE", path: `${CONFIG}/nodes/${name}`, params: {},
  };
}

export async function runNodeRemoval(transport: ProxmoxTransport, request: { connection: string; node: string; confirm?: string }): Promise<WriteOutcome<NodeRemovalPlan>> {
  requireNodeRemoval(transport, request.node);
  requireTypedName(request.node, request.confirm, "--confirm-node");
  return change(transport, request.connection, "of root@pam", () => planNodeRemoval(transport, request));
}
