/**
 * Firewall of Proxmox (spec 0102): options, rules, security groups, aliases, IP
 * sets, macros and log of the datacenter, of a node and of a VM or container,
 * and their creation, change and removal.
 *
 * A rule is only its position in a list. Every change of one reads the list,
 * shows the whole rule and sends the digest that came with it: when somebody
 * changed the list in between, Proxmox refuses and nothing is written.
 *
 * SetupVibe does not lock itself out. The management port (8006) is covered
 * when an incoming ACCEPT of the datacenter or of the node of the connection
 * reaches it, before any rule that drops it, from anywhere or from the address
 * SetupVibe connects from. That address is only known when the server is in a
 * network of this machine; without it, a rule with a source does not count as
 * certain. Neither does a rule of one interface, which may not be the one
 * SetupVibe comes in by, nor what Proxmox accepts by itself after the rules: the
 * IP set `management` and the local network of the node. A change that leaves the port uncovered needs `allowLockout`, except
 * on a local connection, which does not use the port: there it is a warning.
 *
 * What Proxmox does and its documentation does not tell, from `pve-firewall`:
 * a new rule always enters first, whatever `pos` says; `moveto` counts before
 * the rule leaves its place; a group with rules is not removed; the rules of
 * the node come before the ones of the datacenter; and a node has no policies.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection.
 */
import { isIPv4, isIPv6 } from "node:net";
import { networkInterfaces } from "node:os";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { withConnectionLock } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, findGuest, flag, guestPath, listGuests, listNodeAddresses, listNodes, networksOf, num, read, requireReachable, text, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

export const RULE_DIRECTIONS = ["in", "out"] as const;
export type RuleDirection = (typeof RULE_DIRECTIONS)[number];
export const RULE_ACTIONS = ["ACCEPT", "DROP", "REJECT"] as const;
export type RuleAction = (typeof RULE_ACTIONS)[number];
export const RULE_LOG_LEVELS = ["emerg", "alert", "crit", "err", "warning", "notice", "info", "debug", "nolog"] as const;
export const GUEST_FILTERS = ["dhcp", "ipfilter", "macfilter", "ndp", "radv"] as const;
export type GuestFilterName = (typeof GUEST_FILTERS)[number];

const DATACENTER = "/cluster/firewall";
const MANAGEMENT_PORT = 8006;
const SSH_PORT = 22;

/* ------------------------------------------------------------------- Types */

/** Whose firewall it is; without a node or a guest, the one of the datacenter. */
export type FirewallScope = { kind: "cluster" } | { kind: "node"; node: string } | { kind: "guest"; vmid: number };
/** Where a rule may be. */
export type RuleScope = FirewallScope | { kind: "group"; group: string };

/** A scope that exists; a guest comes with its node. */
export type FirewallLevel = { kind: "cluster" } | { kind: "node"; node: string } | { kind: "guest"; vmid: number; node: string; type: ProxmoxGuest["type"]; name: string } | { kind: "group"; group: string };

export interface FirewallRule {
  /** Position in the list, which is what identifies it. */
  pos: number;
  /** `group` uses a security group; `forward` is only read. */
  direction: string;
  /** Null on a rule that uses a group. */
  action: string | null;
  group: string | null;
  macro: string | null;
  proto: string | null;
  source: string | null;
  dest: string | null;
  sport: string | null;
  dport: string | null;
  iface: string | null;
  log: string | null;
  enabled: boolean;
  comment: string | null;
  /** It accepts the management port from where SetupVibe connects. */
  coversManagement: boolean;
}

export interface RuleList {
  level: FirewallLevel;
  rules: FirewallRule[];
  /** Digest of the list; null on an empty one. */
  digest: string | null;
}

/** Whether the rules let SetupVibe reach a port. */
export interface PortExposure {
  covered: boolean;
  by: { place: string; source: string | null } | null;
  /** Why it is not covered. */
  reason: string | null;
}

export interface FirewallSummary {
  level: FirewallLevel;
  enabled: boolean;
  /** Whether the rules are in effect; null when the datacenter could not be read. */
  effective: boolean | null;
  /** Null on a node, which has no policies. */
  policyIn: string | null;
  policyOut: string | null;
  /** Only on a guest. */
  filters: Record<GuestFilterName, boolean> | null;
  /** The other options, as Proxmox has them. */
  other: Record<string, string>;
  counts: { rules: number; groups: number | null; aliases: number | null; ipsets: number | null };
  management: PortExposure;
  ssh: PortExposure;
  /** The IP set `management`, which Proxmox accepts by itself; null when it could not be read. */
  builtin: { exists: boolean; entries: IpsetEntry[] } | null;
  /** Cards of the guest that its firewall does not reach. */
  cardsWithout: string[];
}

export interface FirewallUse {
  /** Such as `datacenter rule 3`, `guest 100 rule 1` or `IP set office`. */
  place: string;
}

export interface SecurityGroup {
  group: string;
  comment: string | null;
  rules: number;
  usedBy: FirewallUse[];
}

export interface FirewallAlias {
  name: string;
  cidr: string;
  comment: string | null;
}

export interface IpsetEntry {
  /** Address, network or alias. */
  cidr: string;
  /** It is left out of the set. */
  nomatch: boolean;
  comment: string | null;
}

export interface FirewallIpset {
  name: string;
  comment: string | null;
  entries: number;
}

/* ------------------------------------------------------------------ Errors */

const levelPath = (level: FirewallLevel): string => {
  switch (level.kind) {
    case "cluster": return DATACENTER;
    case "node": return `/nodes/${level.node}/firewall`;
    case "guest": return `${guestPath(level)}/firewall`;
    case "group": return `${DATACENTER}/groups/${level.group}`;
  }
};
/** Path of the list of rules: the one of a group is the group itself. */
const rulesPath = (level: FirewallLevel) => (level.kind === "group" ? levelPath(level) : `${levelPath(level)}/rules`);

export const levelText = (level: FirewallLevel): string => {
  switch (level.kind) {
    case "cluster": return "datacenter";
    case "node": return `node ${level.node}`;
    case "guest": return `guest ${level.vmid}`;
    case "group": return `group ${level.group}`;
  }
};
const levelArgs = (level: FirewallLevel): string => {
  switch (level.kind) {
    case "cluster": return "";
    case "node": return ` --node ${level.node}`;
    case "guest": return ` --guest ${level.vmid}`;
    case "group": return ` --group ${level.group}`;
  }
};
const nodeOf = (level: FirewallLevel) => (level.kind === "node" || level.kind === "guest" ? level.node : null);

const readNeeds = (level: FirewallLevel) => (level.kind === "guest" ? `VM.Audit on /vms/${level.vmid}` : level.kind === "node" ? `Sys.Audit on /nodes/${level.node}` : "Sys.Audit on /");
const writeNeeds = (level: FirewallLevel) => (level.kind === "guest" ? `VM.Config.Network on /vms/${level.vmid}` : level.kind === "node" ? `Sys.Modify on /nodes/${level.node}` : "Sys.Modify on /");
const logNeeds = (level: FirewallLevel) => (level.kind === "guest" ? `VM.Console on /vms/${level.vmid}` : `Sys.Syslog on ${level.kind === "node" ? `/nodes/${level.node}` : "/"}`);

/** Names the privilege that is missing when Proxmox refuses for lack of it. */
async function guarded<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind !== "forbidden") throw e;
    throw new ProxmoxError(e.kind, `${e.message} This needs the privilege ${needs}.`, e.details);
  }
}

const isForbidden = (e: unknown) => e instanceof ProxmoxError && e.kind === "forbidden";

/** A command of this module ready to run, with the connection when there is more than one. */
const commandText = (transport: ProxmoxTransport, rest: string) =>
  `${manifest.bin} ${manifest.edition} proxmox firewall ${rest}${transport.origin?.only === false ? ` --connection ${transport.origin.name}` : ""}`;

const notFound = (what: string, name: string, existing: string[]) => new ProxmoxError("not-found", `No ${what} "${name}". Existing: ${existing.join(", ") || "none"}.`, { name });
const exists = (what: string, name: string) => error.usage(`The ${what} ${name} already exists.`, { argument: "name", reason: "exists" });

/** Sends one write; a digest that is no longer the present one comes with how to read it again. */
async function send(transport: ProxmoxTransport, level: FirewallLevel, request: InstantRequest, readAgain: string): Promise<void> {
  try {
    await guarded(writeNeeds(level), () => sendInstant(transport, request));
  } catch (e) {
    if (!(e instanceof ProxmoxError) || !/detected modified configuration/i.test(e.message)) throw e;
    throw new ProxmoxError(e.kind, `${e.message} Nothing was changed. Read it again with: ${commandText(transport, readAgain)}`, e.details);
  }
}

/* --------------------------------------------------------------- Addresses */

interface Net {
  family: 4 | 6;
  first: bigint;
  last: bigint;
  /** Null on a range. */
  prefix: number | null;
}

function addressNumber(address: string): bigint | null {
  if (isIPv4(address)) return address.split(".").reduce((n, part) => n * 256n + BigInt(part), 0n);
  if (!isIPv6(address) || address.includes("%")) return null;
  // The URL turns an IPv4 tail into two groups.
  const [head = "", tail] = new URL(`http://[${address}]`).hostname.slice(1, -1).split("::");
  const [left, right] = [head, tail ?? ""].map((s) => s.split(":").filter(Boolean));
  const groups = [...left!, ...Array(8 - left!.length - right!.length).fill("0"), ...right!];
  return groups.reduce((n, part) => n * 65536n + BigInt(`0x${part}`), 0n);
}

/** An address, a network or a range; null when it is none, or a network with bits of a host, which Proxmox refuses. */
function parseNet(value: string): Net | null {
  const range = value.split("-");
  if (range.length === 2) {
    const [a, b] = [parseNet(range[0]!), parseNet(range[1]!)];
    if (!a || !b || a.family !== b.family || a.first !== a.last || b.first !== b.last || a.first > b.first) return null;
    return { family: a.family, first: a.first, last: b.first, prefix: null };
  }
  const [, address = "", size] = value.match(/^([^/]+)(?:\/(\d{1,3}))?$/) ?? [];
  const first = addressNumber(address);
  if (first === null) return null;
  const family = isIPv4(address) ? 4 : 6;
  const bits = family === 4 ? 32 : 128;
  const prefix = size === undefined ? bits : Number(size);
  if (prefix > bits) return null;
  const span = 1n << BigInt(bits - prefix);
  return first % span === 0n ? { family, first, last: first + span - 1n, prefix } : null;
}

const holds = (net: Net, address: Net) => net.family === address.family && net.first <= address.first && address.last <= net.last;
const sameNet = (a: string, b: string) => {
  const [x, y] = [parseNet(a), parseNet(b)];
  return x && y ? x.family === y.family && x.first === y.first && x.last === y.last : a.toLowerCase() === b.toLowerCase();
};

const NAME = "[A-Za-z][A-Za-z0-9_-]+";
const SET_REFERENCE = /^\+(?:(dc|guest|sdn)\/)?([A-Za-z][\w.-]*)$/;
const ALIAS_REFERENCE = new RegExp(`^(?:(dc|guest)/)?(${NAME})$`);

type Address = { kind: "ipset" | "alias"; scope: string | null; name: string } | { kind: "nets"; nets: Net[] };

/** The value of a source or a destination; null when Proxmox would not take it. */
function parseAddress(value: string): Address | null {
  const set = value.match(SET_REFERENCE);
  if (set) return { kind: "ipset", scope: set[1] ?? null, name: set[2]! };
  const parts = value.split(",").map((p) => p.trim());
  const nets = parts.map(parseNet);
  if (nets.every((n) => n !== null)) {
    const oneFamily = nets.every((n) => n.family === nets[0]!.family);
    return oneFamily && (nets.length === 1 || nets.every((n) => n.prefix !== null)) ? { kind: "nets", nets } : null;
  }
  const alias = value.match(ALIAS_REFERENCE);
  return alias ? { kind: "alias", scope: alias[1] ?? null, name: alias[2]! } : null;
}

type Interfaces = Record<string, Array<{ address: string; cidr: string | null }> | undefined>;

/**
 * Addresses this machine reaches the server from: the ones it has in the
 * network of the server. A name, or a server behind a gateway, a proxy or a
 * translation, does not tell, and the answer is empty.
 */
export function clientAddresses(url: string | null | undefined, interfaces: Interfaces = networkInterfaces()): string[] {
  const server = url ? parseNet(new URL(url).hostname.replace(/^\[|\]$/g, "")) : null;
  if (!server) return [];
  const found = Object.values(interfaces).flatMap((list) => list ?? []).filter(({ address, cidr }) => {
    const own = parseNet(address);
    const size = Number(cidr?.split("/")[1] ?? "");
    if (!own || !cidr || own.family !== server.family) return false;
    const shift = BigInt((own.family === 4 ? 32 : 128) - size);
    return own.first >> shift === server.first >> shift;
  });
  return [...new Set(found.map((f) => f.address))];
}

/* ------------------------------------------------------------------- Reads */

const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const digestField = { digest: text };
const rulesSchema = z.array(z.object({
  pos: num, type: z.string(), action: text, macro: text, proto: text, source: text, dest: text, sport: text, dport: text, iface: text, log: text, enable: flag, comment: text, errors: z.unknown().optional(), ...digestField,
}));
const optionsSchema = z.record(z.string(), z.unknown());
const groupsSchema = z.array(z.object({ group: z.string(), comment: text, ...digestField }));
const aliasesSchema = z.array(z.object({ name: z.string(), cidr: z.string(), comment: text, ...digestField }));
const ipsetsSchema = z.array(z.object({ name: z.string(), comment: text, ...digestField }));
const entriesSchema = z.array(z.object({ cidr: z.string(), nomatch: flag, comment: text, ...digestField }));
const refsSchema = z.array(z.object({ type: z.string(), name: z.string(), scope: text }));
const macrosSchema = z.array(z.object({ macro: z.string(), descr: text }));
const logSchema = z.array(z.object({ n: z.coerce.number(), t: text }));

/** A rule as read; one with an error of Proxmox is not in effect. */
type Rule = Omit<FirewallRule, "coversManagement"> & { broken?: boolean };

async function readRules(transport: ProxmoxTransport, level: FirewallLevel): Promise<{ rules: Rule[]; digest: string | null }> {
  const rows = await guarded(readNeeds(level), () => read(transport, rulesSchema, rulesPath(level)));
  const rules = rows.map((r, i): Rule => {
    const isGroup = r.type === "group";
    return {
      pos: r.pos ?? i, direction: r.type, action: isGroup ? null : r.action, group: isGroup ? r.action : null, macro: r.macro || null, proto: r.proto || null, source: r.source || null, dest: r.dest || null,
      sport: r.sport || null, dport: r.dport || null, iface: r.iface || null, log: r.log || null, enabled: r.enable, comment: r.comment?.trim() || null, ...(r.errors ? { broken: true } : {}),
    };
  });
  return { rules: rules.sort((a, b) => a.pos - b.pos), digest: rows[0]?.digest ?? null };
}

const listOf = <S extends z.ZodType>(transport: ProxmoxTransport, level: FirewallLevel, schema: S, rest: string): Promise<z.output<S>> => guarded(readNeeds(level), () => read(transport, schema, `${levelPath(level)}/${rest}`));
const readAliases = (transport: ProxmoxTransport, level: FirewallLevel) => listOf(transport, level, aliasesSchema, "aliases");
const readIpsets = (transport: ProxmoxTransport, level: FirewallLevel) => listOf(transport, level, ipsetsSchema, "ipset");
const readEntries = (transport: ProxmoxTransport, level: FirewallLevel, name: string) => listOf(transport, level, entriesSchema, `ipset/${name}`);
const readOptions = (transport: ProxmoxTransport, level: FirewallLevel) => listOf(transport, level, optionsSchema, "options");
const readGroups = (transport: ProxmoxTransport) => listOf(transport, CLUSTER, groupsSchema, "groups");

const CLUSTER: FirewallLevel = { kind: "cluster" };

/** Finds what a name points to, whatever its case, as Proxmox does. */
function pick<T>(what: string, name: string, rows: T[], nameOf: (row: T) => string): T {
  const found = rows.find((r) => nameOf(r) === name) ?? rows.find((r) => nameOf(r).toLowerCase() === name.toLowerCase());
  if (!found) throw notFound(what, name, rows.map(nameOf).sort(byName));
  return found;
}

async function resolveLevel(transport: ProxmoxTransport, connection: string, scope: RuleScope): Promise<FirewallLevel> {
  switch (scope.kind) {
    case "cluster": return CLUSTER;
    case "node": {
      const nodes = await listNodes(transport);
      const node = nodes.find((n) => n.name === scope.node);
      if (!node) throw unknownNode(scope.node, nodes);
      if (node.status === "offline") throw offlineError(node.name);
      return { kind: "node", node: node.name };
    }
    case "guest": {
      const guest = await findGuest(transport, connection, scope.vmid);
      requireReachable(guest);
      return { kind: "guest", vmid: guest.vmid, node: guest.node, type: guest.type, name: guest.name };
    }
    case "group": return { kind: "group", group: pick("group", scope.group, await readGroups(transport), (g) => g.group).group };
  }
}

const optionOn = (value: unknown, fallback: boolean) => (value === undefined || value === null ? fallback : Number(value) > 0 || value === true);
const optionText = (value: unknown, fallback: string) => (typeof value === "string" && value ? value : fallback);

/** What a level has when an option is not set. */
const FILTER_DEFAULT: Record<GuestFilterName, boolean> = { dhcp: false, ipfilter: false, macfilter: true, ndp: true, radv: false };

interface Options {
  enabled: boolean;
  policyIn: string | null;
  policyOut: string | null;
  filters: Record<GuestFilterName, boolean> | null;
}

function optionsOf(level: FirewallLevel, raw: Record<string, unknown>): Options {
  const onNode = level.kind === "node";
  return {
    enabled: optionOn(raw.enable, onNode),
    policyIn: onNode ? null : optionText(raw.policy_in, "DROP"),
    policyOut: onNode ? null : optionText(raw.policy_out, "ACCEPT"),
    filters: level.kind === "guest" ? (Object.fromEntries(GUEST_FILTERS.map((f) => [f, optionOn(raw[f], FILTER_DEFAULT[f])])) as Record<GuestFilterName, boolean>) : null,
  };
}

/* ------------------------------------------------------ Management coverage */

type Entries = Array<Pick<IpsetEntry, "cidr" | "nomatch">>;

/** What the rules of a host cite, read when it is needed; a planned change replaces a part of it. */
interface Lookup {
  /** Addresses SetupVibe connects from; empty when they are not known. */
  clients: Net[];
  group(name: string): Promise<Rule[]>;
  /** Null when there is none with the name. */
  alias(name: string): Promise<string | null>;
  ipset(name: string): Promise<Entries | null>;
}

interface HostFirewall extends Lookup {
  /** Node that answers the connection; null when it cannot be told. */
  node: string | null;
  /** Whether the rules are applied on the node. */
  enabled: { cluster: boolean; node: boolean };
  policyIn: string;
  clusterRules: Rule[];
  nodeRules: Rule[];
}

const once = <T>(work: () => Promise<T>) => {
  let value: Promise<T> | undefined;
  return () => (value ??= work());
};

function lookup(transport: ProxmoxTransport): Lookup {
  const aliases = once(() => readAliases(transport, CLUSTER));
  const ipsets = once(() => readIpsets(transport, CLUSTER));
  const same = (name: string) => (row: { name: string }) => row.name.toLowerCase() === name.toLowerCase();
  const kept = new Map<string, Promise<unknown>>();
  const keep = <T>(key: string, work: () => Promise<T>) => {
    if (!kept.has(key)) kept.set(key, work());
    return kept.get(key) as Promise<T>;
  };
  return {
    clients: clientAddresses(transport.origin?.url).map(parseNet).filter((n) => n !== null),
    group: (name) => keep(`group ${name}`, async () => (await readRules(transport, { kind: "group", group: name })).rules),
    alias: async (name) => (await aliases()).find(same(name))?.cidr ?? null,
    ipset: (name) => keep(`ipset ${name.toLowerCase()}`, async () => {
      const found = (await ipsets()).find(same(name));
      return found ? readEntries(transport, CLUSTER, found.name) : null;
    }),
  };
}

async function readHost(transport: ProxmoxTransport): Promise<HostFirewall> {
  const node = (await listNodeAddresses(transport).catch(() => [])).find((n) => n.local)?.name ?? null;
  const level: FirewallLevel | null = node === null ? null : { kind: "node", node };
  const [cluster, clusterRules, own, nodeRules] = await Promise.all([
    readOptions(transport, CLUSTER), readRules(transport, CLUSTER), level ? readOptions(transport, level) : {}, level ? readRules(transport, level) : { rules: [] },
  ]);
  const { enabled, policyIn } = optionsOf(CLUSTER, cluster);
  return { ...lookup(transport), node, enabled: { cluster: enabled, node: optionsOf({ kind: "node", node: "" }, own).enabled }, policyIn: policyIn!, clusterRules: clusterRules.rules, nodeRules: nodeRules.rules };
}

type Match = "yes" | "no" | "maybe";

/** Macros of Proxmox that reach the two ports; its API lists them without ports. */
const MACRO_PORTS: Record<string, number> = { pmg: MANAGEMENT_PORT, ssh: SSH_PORT };

function matchesPort(rule: Rule, port: number): boolean {
  if (rule.macro) return MACRO_PORTS[rule.macro.toLowerCase()] === port;
  if (rule.proto && !["tcp", "6"].includes(rule.proto.toLowerCase())) return false;
  if (!rule.dport) return true;
  return rule.dport.split(",").some((part) => {
    const [first, last = first] = part.trim().split(":").map((p) => (p === "ssh" ? SSH_PORT : Number(p)));
    return first! <= port && port <= last!;
  });
}

/** The networks a source has: the ones in it and, in an IP set, the ones left out. Null when they cannot be known. */
async function networksIn(source: string, from: Lookup): Promise<{ inside: Net[]; outside: Net[] } | null> {
  const address = parseAddress(source);
  if (!address) return null;
  if (address.kind === "nets") return { inside: address.nets, outside: [] };
  if (address.scope === "sdn") return null;
  const aliased = async (name: string) => {
    const cidr = await from.alias(name);
    return cidr === null ? null : parseNet(cidr);
  };
  if (address.kind === "alias") {
    const net = await aliased(address.name);
    return { inside: net ? [net] : [], outside: [] };
  }
  const found = { inside: [] as Net[], outside: [] as Net[] };
  for (const { cidr, nomatch } of (await from.ipset(address.name)) ?? []) {
    const net = parseNet(cidr) ?? (await aliased(cidr.replace(/^dc\//, "")));
    if (net) found[nomatch ? "outside" : "inside"].push(net);
  }
  return found;
}

/** In an IP set the narrowest network with the address decides. */
function matchesClient(nets: { inside: Net[]; outside: Net[] } | null, clients: Net[]): Match {
  if (!nets) return "maybe";
  if (!nets.outside.length && nets.inside.some((n) => n.prefix === 0)) return "yes";
  if (!clients.length) return nets.inside.length ? "maybe" : "no";
  const size = (n: Net) => n.last - n.first;
  const narrowest = (list: Net[], client: Net) => list.filter((n) => holds(n, client)).map(size).sort((a, b) => (a < b ? -1 : 1))[0];
  const inside = clients.filter((client) => {
    const [into, out] = [narrowest(nets.inside, client), narrowest(nets.outside, client)];
    return into !== undefined && (out === undefined || into < out);
  });
  return inside.length === clients.length ? "yes" : inside.length ? "maybe" : "no";
}

/** A rule that may let SetupVibe in, with what it accepts, to tell when a change takes a part of it. */
interface Candidate {
  place: string;
  /** What makes it uncertain. */
  why: string;
  key: string;
  inside: string[];
  outside: string[];
}

interface Verdict {
  exposure: PortExposure;
  /** Rule that drops the port before one that surely accepts it. */
  dropped: string | null;
  candidates: Candidate[];
}

/** What `pve-firewall` adds after the rules of the node and of the datacenter. */
const BUILTIN = `Proxmox itself accepts ports ${MANAGEMENT_PORT} and ${SSH_PORT} from the IP set management and from the local network of the node, but who comes from another network, such as Tailscale, needs a rule`;

const netKey = (n: Net) => `${n.family}:${n.first}-${n.last}`;

/** Follows the incoming rules in order until one decides about the port. */
async function judge(rules: Array<{ place: string; rule: Rule }>, port: number, from: Lookup): Promise<Verdict> {
  const steps: typeof rules = [];
  for (const step of rules) {
    const { rule, place } = step;
    if (!rule.enabled || rule.broken) continue;
    if (rule.group !== null) steps.push(...(await from.group(rule.group)).map((r) => ({ place: `${place}, group ${rule.group} rule ${r.pos}`, rule: { ...r, iface: rule.iface } })));
    else steps.push(step);
  }
  const candidates: Candidate[] = [];
  const answer = (exposure: PortExposure, dropped: string | null = null): Verdict => ({ exposure, dropped, candidates });
  const uncovered = (otherwise: string, builtin = BUILTIN): PortExposure => {
    const [first] = candidates;
    return { covered: false, by: null, reason: `${first ? `${first.place} ${first.why}` : otherwise}; ${builtin}` };
  };
  for (const { place, rule } of steps) {
    if (!rule.enabled || rule.broken || rule.direction !== "in" || !matchesPort(rule, port)) continue;
    const nets = rule.source === null ? null : await networksIn(rule.source, from);
    const match: Match = rule.source === null ? "yes" : matchesClient(nets, from.clients);
    if (match === "no") continue;
    if (rule.action !== "ACCEPT") {
      // A block of an unknown origin, or of one source port, is not taken as a block of SetupVibe.
      if (match === "maybe" || rule.sport) continue;
      return answer(uncovered(`${place} drops port ${port} before any rule that accepts it`, `${place} is also before what Proxmox itself accepts from the IP set management and from the local network of the node`), place);
    }
    const why = rule.iface ? `accepts it only on ${rule.iface}, which may not be the interface SetupVibe comes in by`
      : match === "maybe" ? `accepts it only from ${rule.source}, and the address SetupVibe connects from is not known`
      : rule.dest || rule.sport ? `accepts it only ${rule.dest ? `to ${rule.dest}` : `from port ${rule.sport}`}, and whether SetupVibe is in it is not known` : null;
    if (why === null) return answer({ covered: true, by: { place, source: rule.source }, reason: null });
    const { pos: _pos, comment: _comment, log: _log, ...what } = rule;
    candidates.push({ place, why, key: JSON.stringify(what), inside: nets?.inside.map(netKey) ?? [], outside: nets?.outside.map(netKey) ?? [] });
  }
  return answer(uncovered(`no rule of the datacenter or of the node accepts port ${port} from SetupVibe`));
}

/** The rules of the node come before the ones of the datacenter. */
const hostRules = (host: HostFirewall) => [
  ...host.nodeRules.map((rule, i) => ({ place: `node ${host.node} rule ${i}`, rule })),
  ...host.clusterRules.map((rule, i) => ({ place: `datacenter rule ${i}`, rule })),
];

const surelyOpen = (host: HostFirewall, { exposure, dropped }: Verdict) => !host.enabled.cluster || !host.enabled.node || exposure.covered || (dropped === null && host.policyIn === "ACCEPT");

/** Whether a rule that may let SetupVibe in is gone, or accepts less. */
const losesCandidate = (before: Verdict, after: Verdict) =>
  before.candidates.some((b) => !after.candidates.some((a) => a.key === b.key && b.inside.every((n) => a.inside.includes(n)) && a.outside.every((n) => b.outside.includes(n))));

/** What every plan that may close the management port has. */
export interface LockoutPlan {
  /** Coverage of the port after the change; null when the change does not touch it. */
  management: PortExposure | null;
  needsAllowLockout: boolean;
  /** Command of the rule that is missing. */
  managementCommand: string | null;
  warning: string | null;
}

const LOCKOUT = "SetupVibe and the web interface of Proxmox may become unreachable";
const UNTOUCHED: LockoutPlan = { management: null, needsAllowLockout: false, managementCommand: null, warning: null };

/** Compares the way to the management port before and after a change. */
async function assess(transport: ProxmoxTransport, change: (host: HostFirewall) => HostFirewall): Promise<LockoutPlan> {
  let management: PortExposure;
  let closes: boolean;
  let onNode = "";
  try {
    const host = await readHost(transport);
    const next = change(host);
    const [before, after] = await Promise.all([judge(hostRules(host), MANAGEMENT_PORT, host), judge(hostRules(next), MANAGEMENT_PORT, next)]);
    management = after.exposure;
    closes = !surelyOpen(next, after) && (surelyOpen(host, before) || losesCandidate(before, after));
    // The rule that is missing has to come before the one that drops it.
    if (after.dropped?.startsWith("node ")) onNode = ` --node ${host.node}`;
  } catch (e) {
    if (!isForbidden(e)) throw e;
    management = { covered: false, by: null, reason: `the rules could not be read: ${(e as Error).message} ${BUILTIN}` };
    closes = true;
  }
  if (!closes) return { ...UNTOUCHED, management };
  const managementCommand = commandText(transport, `rule add --direction in --action ACCEPT --proto tcp --dport ${MANAGEMENT_PORT}${onNode}`);
  const local = transport.origin?.url === null;
  return { management, needsAllowLockout: !local, managementCommand, warning: `${LOCKOUT}: ${management.reason}.${local ? " This local connection does not use that port." : ""}` };
}

/** Refuses a change that may close the management port, unless the person allows it. */
export function requireAllowLockout(plan: LockoutPlan, allowed: boolean | undefined): void {
  if (!plan.needsAllowLockout || allowed) return;
  throw error.usage(`${LOCKOUT}: ${plan.management?.reason}. Add the rule first, with your network in --source if you want, with: ${plan.managementCommand}. To go on anyway, pass --allow-lockout.`, { option: "--allow-lockout", command: plan.managementCommand });
}

const joinWarnings = (...parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;

/** The host with other rules in one level; null when the level does not reach the node of the connection. */
function withRules(level: FirewallLevel, rules: Rule[]): ((host: HostFirewall) => HostFirewall) | null {
  switch (level.kind) {
    case "guest": return null;
    case "cluster": return (host) => ({ ...host, clusterRules: rules });
    case "node": return (host) => (host.node === null || host.node === level.node ? { ...host, node: level.node, nodeRules: rules } : host);
    case "group": return (host) => ({ ...host, group: async (name) => (name === level.group ? rules : host.group(name)) });
  }
}

const assessRules = async (transport: ProxmoxTransport, level: FirewallLevel, rules: Rule[]) => {
  const change = withRules(level, rules.map((r, pos) => ({ ...r, pos })));
  return change ? assess(transport, change) : UNTOUCHED;
};

/* ----------------------------------------------------------- Public reads */

/** The IP set `management` of the datacenter; null when the token may not read it. */
async function readBuiltin(transport: ProxmoxTransport): Promise<FirewallSummary["builtin"]> {
  try {
    const set = (await readIpsets(transport, CLUSTER)).find((s) => s.name.toLowerCase() === "management");
    return { exists: set !== undefined, entries: set ? (await readEntries(transport, CLUSTER, set.name)).map(publicEntry) : [] };
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    return null;
  }
}

/** Options, counts and coverage of a level. */
export async function getSummary(transport: ProxmoxTransport, connection: string, scope: FirewallScope): Promise<FirewallSummary> {
  const level = await resolveLevel(transport, connection, scope);
  const none = async () => null;
  const [raw, { rules }, groups, aliases, ipsets, config, builtin, host] = await Promise.all([
    readOptions(transport, level), readRules(transport, level),
    level.kind === "cluster" ? readGroups(transport) : none(),
    level.kind === "node" ? none() : readAliases(transport, level),
    level.kind === "node" ? none() : readIpsets(transport, level),
    level.kind === "guest" ? read(transport, configSchema, `${guestPath(level)}/config`) : none(),
    readBuiltin(transport),
    readHost(transport).catch((e: unknown) => {
      if (!(e instanceof ProxmoxError)) throw e;
      return e;
    }),
  ]);
  const options = optionsOf(level, raw);
  const exposures = async (): Promise<[PortExposure, PortExposure]> => {
    try {
      if (host instanceof ProxmoxError) throw host;
      const steps = hostRules(host);
      return [(await judge(steps, MANAGEMENT_PORT, host)).exposure, (await judge(steps, SSH_PORT, host)).exposure];
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      const unread = { covered: false, by: null, reason: `the rules of the datacenter could not be read: ${e.message} ${BUILTIN}` };
      return [unread, unread];
    }
  };
  const [management, ssh] = await exposures();
  const known = new Set(["digest", "enable", "policy_in", "policy_out", ...(level.kind === "guest" ? GUEST_FILTERS : [])]);
  return {
    level, ...options,
    effective: !options.enabled ? false : level.kind === "cluster" ? true : host instanceof ProxmoxError ? null : host.enabled.cluster,
    other: Object.fromEntries(Object.entries(raw).filter(([k]) => !known.has(k)).map(([k, v]) => [k, String(v)])),
    counts: { rules: rules.length, groups: groups?.length ?? null, aliases: aliases?.length ?? null, ipsets: ipsets?.length ?? null },
    management, ssh, builtin,
    cardsWithout: config && options.enabled ? networksOf(config).filter((n) => !n.firewall).map((n) => n.id) : [],
  };
}

async function publicRules(transport: ProxmoxTransport, level: FirewallLevel, rules: Rule[]): Promise<FirewallRule[]> {
  const from = lookup(transport);
  return Promise.all(rules.map(async ({ broken, ...rule }) => {
    const covers = async () => (await judge([{ place: "", rule: { ...rule, broken } }], MANAGEMENT_PORT, from)).exposure.covered;
    return { ...rule, coversManagement: level.kind !== "guest" && (await covers().catch(() => false)) };
  }));
}

/** Rules of a level or of a group, in their order. */
export async function listRules(transport: ProxmoxTransport, connection: string, scope: RuleScope): Promise<RuleList> {
  const level = await resolveLevel(transport, connection, scope);
  const { rules, digest } = await readRules(transport, level);
  return { level, rules: await publicRules(transport, level, rules), digest };
}

interface Scanned {
  uses: Array<{ place: string; guest: FirewallLevel | null; rule?: Rule; entry?: string }>;
  /** What did not answer, such as `node pve2`. */
  notRead: string[];
}

/** Everything that may use a group, an alias or an IP set; with a guest, only what is in it. */
async function scan(transport: ProxmoxTransport, { entries, only }: { entries: boolean; only?: FirewallLevel }): Promise<Scanned> {
  const notRead: string[] = [];
  const attempt = async (what: string, work: () => Promise<Scanned["uses"]>) => {
    try {
      return await work();
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      notRead.push(what);
      return [];
    }
  };
  const inside = async (level: FirewallLevel): Promise<Scanned["uses"]> => {
    const guest = level.kind === "guest" ? level : null;
    const { rules } = await readRules(transport, level);
    const sets = entries && (level.kind === "guest" || level.kind === "cluster") ? await readIpsets(transport, level) : [];
    const lists = await Promise.all(sets.map(async (s) => (await readEntries(transport, level, s.name)).map((e) => ({ place: `${guest ? `${levelText(guest)} ` : ""}IP set ${s.name}`, guest, entry: e.cidr }))));
    return [...rules.map((rule) => ({ place: `${levelText(level)} rule ${rule.pos}`, guest, rule })), ...lists.flat()];
  };
  if (only) return { uses: await inside(only), notRead };
  const [nodes, guests, groups] = await Promise.all([listNodes(transport), listGuests(transport), readGroups(transport)]);
  const online = nodes.filter((n) => n.status !== "offline").map((n) => n.name);
  notRead.push(...nodes.map((n) => n.name).filter((n) => !online.includes(n)).map((n) => `node ${n}`));
  const levels: FirewallLevel[] = [
    ...groups.map(({ group }): FirewallLevel => ({ kind: "group", group })),
    ...online.map((node): FirewallLevel => ({ kind: "node", node })),
    ...guests.filter((g) => online.includes(g.node)).map(({ vmid, node, type, name }): FirewallLevel => ({ kind: "guest", vmid, node, type, name })),
  ];
  const [cluster, ...others] = await Promise.all([inside(CLUSTER), ...levels.map((level) => attempt(levelText(level), () => inside(level)))]);
  return { uses: [...cluster!, ...others.flat()], notRead: notRead.sort(byName) };
}

const groupUses = ({ uses }: Scanned, group: string): FirewallUse[] => uses.filter((u) => u.rule?.group === group).map(({ place }) => ({ place }));

/** Groups with how many rules they have and where they are used. */
export async function listGroups(transport: ProxmoxTransport): Promise<{ groups: SecurityGroup[]; notRead: string[] }> {
  const [groups, scanned] = await Promise.all([readGroups(transport), scan(transport, { entries: false })]);
  return {
    groups: groups.map(({ group, comment }) => ({
      group, comment: comment || null, usedBy: groupUses(scanned, group), rules: scanned.uses.filter((u) => u.place.startsWith(`group ${group} rule `)).length,
    })).sort((a, b) => byName(a.group, b.group)),
    notRead: scanned.notRead,
  };
}

/** One group with its rules. */
export async function getGroup(transport: ProxmoxTransport, name: string): Promise<{ group: { group: string; comment: string | null; rules: FirewallRule[]; digest: string | null; usedBy: FirewallUse[] }; notRead: string[] }> {
  const { group, comment } = pick("group", name, await readGroups(transport), (g) => g.group);
  const level: FirewallLevel = { kind: "group", group };
  const [{ rules, digest }, scanned] = await Promise.all([readRules(transport, level), scan(transport, { entries: false })]);
  return { group: { group, comment: comment || null, rules: await publicRules(transport, level, rules), digest, usedBy: groupUses(scanned, group) }, notRead: scanned.notRead };
}

const publicAlias = ({ name, cidr, comment }: FirewallAlias): FirewallAlias => ({ name, cidr, comment: comment || null });
const publicEntry = ({ cidr, nomatch, comment }: IpsetEntry): IpsetEntry => ({ cidr, nomatch, comment: comment || null });

export async function listAliases(transport: ProxmoxTransport, connection: string, scope: FirewallScope): Promise<FirewallAlias[]> {
  const level = await resolveLevel(transport, connection, scope);
  return (await readAliases(transport, level)).map(publicAlias).sort((a, b) => byName(a.name, b.name));
}

export async function listIpsets(transport: ProxmoxTransport, connection: string, scope: FirewallScope): Promise<FirewallIpset[]> {
  const level = await resolveLevel(transport, connection, scope);
  const sets = await readIpsets(transport, level);
  const found = await Promise.all(sets.map(async ({ name, comment }) => ({ name, comment: comment || null, entries: (await readEntries(transport, level, name)).length })));
  return found.sort((a, b) => byName(a.name, b.name));
}

export async function getIpset(transport: ProxmoxTransport, connection: string, scope: FirewallScope, name: string): Promise<{ name: string; comment: string | null; entries: IpsetEntry[] }> {
  const level = await resolveLevel(transport, connection, scope);
  const set = pick("IP set", name, await readIpsets(transport, level), (s) => s.name);
  return { name: set.name, comment: set.comment || null, entries: (await readEntries(transport, level, set.name)).map(publicEntry) };
}

export async function listMacros(transport: ProxmoxTransport): Promise<Array<{ macro: string; description: string | null }>> {
  const rows = await read(transport, macrosSchema, `${DATACENTER}/macros`);
  return rows.map(({ macro, descr }) => ({ macro, description: descr })).sort((a, b) => byName(a.macro, b.macro));
}

/** Lines of one read of the log; Proxmox counts them from its start. */
const LOG_PAGE = 50_000;

/** The last lines of the log of a node or of a guest. */
export async function readLog(transport: ProxmoxTransport, connection: string, scope: FirewallScope, { lines }: { lines: number }): Promise<{ level: FirewallLevel; lines: Array<{ n: number; text: string }> }> {
  if (scope.kind === "cluster") throw error.usage("The datacenter has no firewall log: each node keeps its own. Use --node or --guest.", { option: "--node" });
  const level = await resolveLevel(transport, connection, scope);
  let last: Array<{ n: number; text: string }> = [];
  for (let start = 0; ; start += LOG_PAGE) {
    const page = await guarded(logNeeds(level), () => read(transport, logSchema, `${levelPath(level)}/log`, { start: String(start), limit: String(LOG_PAGE) }));
    // Proxmox answers an empty log with this line.
    last = [...last, ...page.filter((l) => l.t !== "no content").map((l) => ({ n: l.n, text: l.t ?? "" }))].slice(-lines);
    if (page.length < LOG_PAGE) return { level, lines: last };
  }
}

/* ------------------------------------------------------------- Validation */

const invalid = (option: string, value: string, hint: string) => error.usage(`Invalid ${option} "${value}". ${hint}`, { option });

function checkName(name: string, max: number): void {
  if (!new RegExp(`^${NAME}$`).test(name) || name.length > max) throw error.usage(`Invalid name "${name}". Start with a letter and use letters, digits, hyphens and underscores, 2 to ${max}.`, { argument: "name" });
}

function checkComment(comment: string | undefined): void {
  if (comment !== undefined && /[\r\n]/.test(comment)) throw invalid("--comment", comment, "Use a single line.");
}

/** Protocols with ports, by name and by number. */
const PORT_PROTOCOLS = new Set(["tcp", "udp", "udplite", "dccp", "sctp", "6", "17", "33", "132", "136"]);
const ICMP_PROTOCOLS = new Set(["icmp", "1", "icmpv6", "ipv6-icmp", "58"]);

function checkPorts(option: string, value: string): void {
  let count = 0;
  for (const part of value.split(",")) {
    if (/^\d+-\d+$/.test(part)) throw invalid(option, value, `Write a range with a colon: ${part.replace("-", ":")}.`);
    const numbers = part.split(":");
    count += numbers.length;
    if (/^\d+(:\d+)?$/.test(part)) {
      const [first, last = first] = numbers.map(Number);
      const wrong = [first!, last!].find((n) => n > 65535);
      if (wrong !== undefined) throw invalid(option, value, `${wrong} is not a port: they go up to 65535.`);
      if (first! > last!) throw invalid(option, value, "A range goes from the lower to the higher port.");
    } else if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(part)) {
      throw invalid(option, value, "Use a port, a range such as 8000:8100, a list such as 80,443 or the name of a service.");
    }
  }
  if (count > 15) throw invalid(option, value, "Proxmox takes up to 15 ports in a rule.");
}

export interface RuleValues {
  direction?: RuleDirection;
  action?: RuleAction;
  /** Security group the rule uses, instead of a direction and an action. */
  useGroup?: string;
  macro?: string;
  proto?: string;
  source?: string;
  dest?: string;
  sport?: string;
  dport?: string;
  iface?: string;
  log?: string;
  comment?: string;
  enabled?: boolean;
}

/** Fields of a rule that an empty value takes out, in the order Proxmox shows them. */
const RULE_FIELDS = ["macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment"] as const;
type RuleField = (typeof RULE_FIELDS)[number];
const GROUP_FIELDS: readonly RuleField[] = ["iface", "comment"];

/** What can be told of the values alone, before any request. */
function checkRuleValues(values: RuleValues, scope: RuleScope): void {
  const { iface, log, proto } = values;
  checkComment(values.comment);
  if (values.useGroup !== undefined && scope.kind === "group") throw error.usage("A rule of a group cannot use another group.", { option: "--use-group" });
  if (values.useGroup === "") throw invalid("--use-group", "", "Give the name of a group.");
  if (iface && scope.kind === "group") throw error.usage("A rule of a group takes no --iface: set it on the rule that uses the group.", { option: "--iface" });
  if (iface && scope.kind === "guest" && !/^net\d+$/.test(iface)) throw invalid("--iface", iface, "On a machine use its card, such as net0.");
  if (iface && scope.kind !== "guest" && !/^[a-z][a-z0-9_]{1,20}([:.]\d+)?$/i.test(iface)) throw invalid("--iface", iface, "Use the name of an interface, such as vmbr0.");
  if (log && !(RULE_LOG_LEVELS as readonly string[]).includes(log)) throw invalid("--log", log, `Use ${RULE_LOG_LEVELS.join(", ")}.`);
  if (proto && !/^[a-z0-9][a-z0-9.+-]*$/i.test(proto)) throw invalid("--proto", proto, "Use the name or the number of a protocol, such as tcp.");
  for (const field of ["source", "dest"] as const) {
    const value = values[field];
    if (value && (value.length > 512 || !parseAddress(value))) throw invalid(`--${field}`, value, "Use an address, a network such as 10.0.0.0/24, a range such as 10.0.0.1-10.0.0.9, a list of addresses, +name of an IP set or the name of an alias.");
  }
}

/** The rule as it ends: ports need a protocol that has them. */
function checkRule(rule: Rule): void {
  for (const field of ["sport", "dport"] as const) {
    const value = rule[field];
    if (value === null) continue;
    if (rule.proto === null) {
      if (rule.macro === null) throw error.usage(`--${field} needs --proto, such as --proto tcp, or a --macro, which has its own ports.`, { option: `--${field}` });
    } else if (field === "dport" && ICMP_PROTOCOLS.has(rule.proto.toLowerCase())) {
      continue;
    } else if (!PORT_PROTOCOLS.has(rule.proto.toLowerCase())) {
      throw error.usage(`--${field} does not go with --proto ${rule.proto}, which has no ports.`, { option: `--${field}` });
    }
    checkPorts(`--${field}`, value);
  }
}

/** Checks what a rule cites, and returns the macro with the name Proxmox gives it. */
async function checkCited(transport: ProxmoxTransport, level: FirewallLevel, values: RuleValues): Promise<{ macro?: string; group?: string }> {
  const cited = ([values.source, values.dest].filter(Boolean) as string[]).map(parseAddress).filter((a) => a !== null && a.kind !== "nets");
  const [macros, groups, refs] = await Promise.all([
    values.macro ? listMacros(transport) : null,
    values.useGroup ? readGroups(transport) : null,
    // A token that may not read the names leaves the check to Proxmox.
    cited.length ? read(transport, refsSchema, `${level.kind === "guest" ? levelPath(level) : DATACENTER}/refs`).catch((e: unknown) => { if (isForbidden(e)) return null; throw e; }) : null,
  ]);
  if (refs) {
    for (const { kind, scope, name } of cited) {
      const known = refs.filter((r) => r.type === kind && (scope === null ? r.scope !== "sdn" : r.scope === scope));
      if (!known.some((r) => r.name.toLowerCase() === name.toLowerCase())) throw notFound(kind === "ipset" ? "IP set" : "alias", name, [...new Set(known.map((r) => r.name))].sort(byName));
    }
  }
  const macro = macros?.find((m) => m.macro.toLowerCase() === values.macro!.toLowerCase());
  if (macros && !macro) throw new ProxmoxError("not-found", `No macro "${values.macro}". See them with: ${commandText(transport, "macros")}`, { macro: values.macro });
  return { macro: macro?.macro, group: groups ? pick("group", values.useGroup!, groups, (g) => g.group).group : undefined };
}

/* ------------------------------------------------------------ Rule writes */

/** One line with the whole rule. */
export function ruleText(rule: Omit<FirewallRule, "pos" | "coversManagement">): string {
  return [
    rule.group === null ? `${rule.direction} ${rule.action}` : `group ${rule.group}`, rule.macro, rule.proto,
    rule.sport && `from port ${rule.sport}`, rule.dport && `port ${rule.dport}`, rule.source && `from ${rule.source}`, rule.dest && `to ${rule.dest}`, rule.iface && `on ${rule.iface}`,
    rule.log && `log ${rule.log}`, rule.enabled ? null : "(off)", rule.comment && `# ${rule.comment}`,
  ].filter(Boolean).join(" ");
}

const plainRule = ({ broken: _, ...rule }: Rule): PlannedRule => rule;
export type PlannedRule = Omit<FirewallRule, "coversManagement">;

const openToAll = (rule: Rule) => rule.enabled && rule.direction === "in" && rule.action === "ACCEPT" && rule.source === null && "It accepts from anywhere: use --source to say who may come in.";

interface RulePlan extends LockoutPlan {
  connection: string;
  node: string | null;
  level: FirewallLevel;
  /** Digest of the list the plan was made from. */
  digest: string | null;
}

export interface WriteOutcome<P> {
  plan: P;
  changed: boolean;
}

const rulesHint = (level: FirewallLevel) => `rule list${levelArgs(level)}`;
const withDigest = (params: ProxmoxParams, digest: string | null | undefined): ProxmoxParams => (digest ? { ...params, digest } : params);

function requireRule(level: FirewallLevel, rules: Rule[], pos: number): Rule {
  const rule = rules[pos];
  if (rule) return rule;
  const where = levelText(level);
  throw new ProxmoxError("not-found", rules.length ? `No rule ${pos} in the ${where}: the positions are 0 to ${rules.length - 1}.` : `No rule ${pos}: there are no rules in the ${where}.`, { pos });
}

/** Refuses to go on with another list than the one a person was shown. */
function requireDigest(transport: ProxmoxTransport, plan: RulePlan, expect: string | null | undefined): void {
  if (expect && expect !== plan.digest) throw error.usage(`The rules of the ${levelText(plan.level)} changed since they were read, so nothing was sent. Read them again with: ${commandText(transport, rulesHint(plan.level))}`, { option: "--expect" });
}

/** Text of the fields of a rule, as Proxmox takes them. */
function ruleParams(rule: Rule): ProxmoxParams {
  const fields = Object.fromEntries(RULE_FIELDS.filter((f) => rule[f] !== null).map((f) => [f, rule[f]!]));
  return { type: rule.direction, action: rule.group ?? rule.action!, ...fields, enable: rule.enabled ? "1" : "0" };
}

export interface RuleAddRequest extends RuleValues {
  connection: string;
  level: RuleScope;
  /** Position it ends in; the first one when absent. */
  pos?: number;
  allowLockout?: boolean;
}

export interface RuleAddPlan extends RulePlan, InstantRequest {
  pos: number;
  rule: PlannedRule;
}

/** The new rule with where it enters. Never writes. */
export async function planRuleAdd(transport: ProxmoxTransport, request: RuleAddRequest): Promise<RuleAddPlan> {
  const { connection, useGroup, pos } = request;
  checkRuleValues(request, request.level);
  if (useGroup !== undefined) {
    const extra = (["direction", "action", ...RULE_FIELDS] as const).filter((f) => request[f] !== undefined && !(GROUP_FIELDS as readonly string[]).includes(f));
    if (extra.length) throw error.usage(`A rule with --use-group takes what the group has: leave out ${extra.map((f) => `--${f}`).join(", ")}.`, { option: "--use-group" });
  } else if (!request.direction || !request.action) {
    throw error.usage("A rule needs --direction and --action, or --use-group.", { option: request.direction ? "--action" : "--direction" });
  }
  const values = Object.fromEntries(RULE_FIELDS.map((f) => [f, request[f] || null])) as Record<RuleField, string | null>;
  const rule: Rule = { pos: pos ?? 0, direction: useGroup === undefined ? request.direction! : "group", action: useGroup === undefined ? request.action! : null, group: useGroup ?? null, ...values, enabled: request.enabled ?? true };
  checkRule(rule);
  const level = await resolveLevel(transport, connection, request.level);
  const [{ rules, digest }, cited] = await Promise.all([readRules(transport, level), checkCited(transport, level, request)]);
  rule.macro = cited.macro ?? rule.macro;
  rule.group = cited.group ?? rule.group;
  if (rule.pos > rules.length) throw invalid("--pos", String(pos), `Use a position from 0 to ${rules.length}.`);
  const lockout = await assessRules(transport, level, rules.toSpliced(rule.pos, 0, rule));
  return {
    connection, node: nodeOf(level), level, digest, ...lockout, warning: joinWarnings(lockout.warning, openToAll(rule)),
    pos: rule.pos, rule, method: "POST", path: rulesPath(level), params: { ...ruleParams(rule), ...(pos === undefined ? {} : { pos: String(pos) }) },
  };
}

/** Index `moveto` for a rule to end at `to`: it counts with the rule still in its place. */
const moveTarget = (from: number, to: number) => String(to > from ? to + 1 : to);

/** Creates the rule. In another position than the first it enters off, moves and is then turned on. */
export async function runRuleAdd(transport: ProxmoxTransport, request: RuleAddRequest): Promise<WriteOutcome<RuleAddPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planRuleAdd(transport, request);
    requireAllowLockout(plan, request.allowLockout);
    const { level, pos, path } = plan;
    const hint = rulesHint(level);
    if (pos === 0) {
      await send(transport, level, plan, hint);
      return { plan, changed: true };
    }
    await send(transport, level, { ...plan, params: { ...plan.params, enable: "0" } }, hint);
    let at = 0;
    try {
      const step = async (params: ProxmoxParams) => {
        const { rules, digest } = await readRules(transport, level);
        const found = rules[at];
        if (!found || ruleText({ ...found, enabled: true }) !== ruleText({ ...plan.rule, enabled: true })) throw new ProxmoxError("unexpected-response", `Rule ${at} is not the new one: the list changed.`, { path });
        await send(transport, level, { method: "PUT", path: `${path}/${at}`, params: withDigest(params, digest) }, hint);
      };
      await step({ moveto: moveTarget(0, pos) });
      at = pos;
      if (plan.rule.enabled) await step({ enable: "1" });
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      throw new ProxmoxError(e.kind, `${e.message.replace(/ Nothing was changed\..*$/s, "")} The rule was created and is off, and may be out of its position (it was last at ${at}). See it with: ${commandText(transport, hint)}`, e.details);
    }
    return { plan, changed: true };
  });
}

export interface RuleSetRequest extends RuleValues {
  connection: string;
  level: RuleScope;
  pos: number;
  allowLockout?: boolean;
  /** Digest of the list that was read. */
  expect?: string;
}

export interface RuleSetPlan extends RulePlan, InstantRequest {
  pos: number;
  /** The rule as it is now. */
  rule: PlannedRule;
  changes: FieldChange[];
}

/** The rule with the present and the new values. Never writes. */
export async function planRuleSet(transport: ProxmoxTransport, request: RuleSetRequest): Promise<RuleSetPlan> {
  const { connection, pos } = request;
  const given = (["direction", "action", "useGroup", ...RULE_FIELDS, "enabled"] as const).filter((f) => request[f] !== undefined);
  if (!given.length) throw error.usage("Nothing to change: pass at least one value of the rule.", {});
  checkRuleValues(request, request.level);
  const level = await resolveLevel(transport, connection, request.level);
  const { rules, digest } = await readRules(transport, level);
  const rule = requireRule(level, rules, pos);
  if (rule.group !== null) {
    const extra = given.filter((f) => !["useGroup", "enabled", ...GROUP_FIELDS].includes(f));
    if (extra.length) throw error.usage(`Rule ${pos} uses a group, and takes what the group has: leave out ${extra.map((f) => `--${f}`).join(", ")}.`, { option: `--${extra[0]}` });
  } else if (request.useGroup !== undefined) {
    throw error.usage(`Rule ${pos} does not use a group. Create one that does, with \`rule add --use-group\`.`, { option: "--use-group" });
  }
  const cited = await checkCited(transport, level, request);
  const next: Rule = { ...rule, broken: false, enabled: request.enabled ?? rule.enabled, direction: request.direction ?? rule.direction, action: request.action ?? rule.action, group: cited.group ?? rule.group };
  for (const field of RULE_FIELDS) if (request[field] !== undefined) next[field] = request[field] || null;
  if (request.macro) next.macro = cited.macro!;
  checkRule(next);
  const fields = (["direction", "action", "group", ...RULE_FIELDS] as const).filter((f) => rule[f] !== next[f]);
  const changes: FieldChange[] = fields.map((field) => ({ field, current: rule[field], next: next[field] }));
  if (rule.enabled !== next.enabled) changes.push({ field: "enabled", current: rule.enabled ? "on" : "off", next: next.enabled ? "on" : "off" });
  const cleared = fields.filter((f) => next[f] === null);
  const params: ProxmoxParams = {
    ...Object.fromEntries(fields.filter((f) => next[f] !== null).map((f) => [f === "direction" ? "type" : f === "group" ? "action" : f, next[f]!])),
    ...(rule.enabled === next.enabled ? {} : { enable: next.enabled ? "1" : "0" }),
    ...(cleared.length ? { delete: cleared.join(",") } : {}),
  };
  const lockout = changes.length ? await assessRules(transport, level, rules.with(pos, next)) : UNTOUCHED;
  return {
    connection, node: nodeOf(level), level, digest, ...lockout, warning: joinWarnings(lockout.warning, !openToAll(rule) && openToAll(next)),
    pos, rule: plainRule(rule), changes, method: "PUT", path: `${rulesPath(level)}/${pos}`, params: withDigest(params, digest),
  };
}

export async function runRuleSet(transport: ProxmoxTransport, request: RuleSetRequest, shown?: RuleSetPlan): Promise<WriteOutcome<RuleSetPlan>> {
  return changeList(transport, request, () => planRuleSet(transport, request), shown, (plan) => plan.changes.length > 0);
}

export interface RuleMoveRequest {
  connection: string;
  level: RuleScope;
  pos: number;
  to: number;
  allowLockout?: boolean;
  expect?: string;
}

export interface RuleMovePlan extends RulePlan, InstantRequest {
  pos: number;
  to: number;
  rule: PlannedRule;
  rules: PlannedRule[];
  /** Present positions, in the present and in the new order. */
  order: { current: number[]; next: number[] };
}

/** The present and the new order. Never writes. */
export async function planRuleMove(transport: ProxmoxTransport, request: RuleMoveRequest): Promise<RuleMovePlan> {
  const { connection, pos, to } = request;
  const level = await resolveLevel(transport, connection, request.level);
  const { rules, digest } = await readRules(transport, level);
  const rule = requireRule(level, rules, pos);
  if (to >= rules.length) throw invalid("--to", String(to), `Use a position from 0 to ${rules.length - 1}.`);
  const current = rules.map((_, i) => i);
  const next = current.toSpliced(pos, 1).toSpliced(to, 0, pos);
  const lockout = pos === to ? UNTOUCHED : await assessRules(transport, level, next.map((i) => rules[i]!));
  return {
    connection, node: nodeOf(level), level, digest, ...lockout, pos, to, rule: plainRule(rule), rules: rules.map(plainRule), order: { current, next },
    method: "PUT", path: `${rulesPath(level)}/${pos}`, params: withDigest({ moveto: moveTarget(pos, to) }, digest),
  };
}

export async function runRuleMove(transport: ProxmoxTransport, request: RuleMoveRequest, shown?: RuleMovePlan): Promise<WriteOutcome<RuleMovePlan>> {
  return changeList(transport, request, () => planRuleMove(transport, request), shown, (plan) => plan.pos !== plan.to);
}

export interface RuleRemovalRequest {
  connection: string;
  level: RuleScope;
  pos: number;
  allowLockout?: boolean;
  expect?: string;
}

export interface RuleRemovalPlan extends RulePlan, InstantRequest {
  pos: number;
  rule: PlannedRule;
}

/** The whole rule that goes. Never writes. */
export async function planRuleRemoval(transport: ProxmoxTransport, request: RuleRemovalRequest): Promise<RuleRemovalPlan> {
  const { connection, pos } = request;
  const level = await resolveLevel(transport, connection, request.level);
  const { rules, digest } = await readRules(transport, level);
  const rule = requireRule(level, rules, pos);
  const lockout = await assessRules(transport, level, rules.toSpliced(pos, 1));
  return { connection, node: nodeOf(level), level, digest, ...lockout, pos, rule: plainRule(rule), method: "DELETE", path: `${rulesPath(level)}/${pos}`, params: withDigest({}, digest) };
}

export async function runRuleRemoval(transport: ProxmoxTransport, request: RuleRemovalRequest, shown?: RuleRemovalPlan): Promise<WriteOutcome<RuleRemovalPlan>> {
  return changeList(transport, request, () => planRuleRemoval(transport, request), shown, () => true);
}

/** Refuses, before the question, a plan made from another list than the one of `--expect`. */
export const requireExpectedRules = (transport: ProxmoxTransport, plan: RuleSetPlan | RuleMovePlan | RuleRemovalPlan, expect: string | undefined) => requireDigest(transport, plan, expect);

/** Plans again inside the lock and sends the change of a rule by its position. */
async function changeList<P extends RulePlan & InstantRequest>(transport: ProxmoxTransport, request: { connection: string; allowLockout?: boolean; expect?: string }, make: () => Promise<P>, shown: P | undefined, changes: (plan: P) => boolean): Promise<WriteOutcome<P>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await make();
    requireDigest(transport, plan, request.expect ?? shown?.digest);
    if (!changes(plan)) return { plan, changed: false };
    requireAllowLockout(plan, request.allowLockout);
    await send(transport, plan.level, plan, rulesHint(plan.level));
    return { plan, changed: true };
  });
}

/* ----------------------------------------------------------- Group writes */

interface ObjectPlan {
  connection: string;
  node: string | null;
  level: FirewallLevel;
  name: string;
}

/** Plans again inside the lock, and sends the one request of the plan. */
async function changeObject<P extends ObjectPlan & InstantRequest>(transport: ProxmoxTransport, make: () => Promise<P>, connection: string, readAgain: string, check: (plan: P) => void = () => {}, changes: (plan: P) => boolean = () => true): Promise<WriteOutcome<P>> {
  return withConnectionLock(connection, async () => {
    const plan = await make();
    if (!changes(plan)) return { plan, changed: false };
    check(plan);
    await send(transport, plan.level, plan, `${readAgain}${levelArgs(plan.level)}`);
    return { plan, changed: true };
  });
}

const taken = (rows: string[], name: string) => rows.some((r) => r.toLowerCase() === name.toLowerCase());
const optionalComment = (comment: string | undefined): ProxmoxParams => (comment ? { comment } : {});

export interface GroupCreateRequest {
  connection: string;
  group: string;
  comment?: string;
}

export interface GroupCreatePlan extends ObjectPlan, InstantRequest {
  comment: string | null;
}

export async function planGroupCreate(transport: ProxmoxTransport, { connection, group, comment }: GroupCreateRequest): Promise<GroupCreatePlan> {
  checkName(group, 18);
  checkComment(comment);
  if (taken((await readGroups(transport)).map((g) => g.group), group)) throw exists("group", group);
  return { connection, node: null, level: CLUSTER, name: group, comment: comment || null, method: "POST", path: `${DATACENTER}/groups`, params: { group, ...optionalComment(comment) } };
}

export const runGroupCreate = (transport: ProxmoxTransport, request: GroupCreateRequest) => changeObject(transport, () => planGroupCreate(transport, request), request.connection, "group list");

export interface GroupSetRequest {
  connection: string;
  group: string;
  rename?: string;
  comment?: string;
}

export interface GroupSetPlan extends ObjectPlan, InstantRequest {
  changes: FieldChange[];
}

/** Changes the comment or the name; Proxmox puts the new name in every rule that uses it. */
export async function planGroupSet(transport: ProxmoxTransport, request: GroupSetRequest): Promise<GroupSetPlan> {
  const { connection, rename, comment } = request;
  if (rename === undefined && comment === undefined) throw error.usage("Nothing to change: pass --comment or --rename.", { option: "--comment" });
  if (rename !== undefined) checkName(rename, 18);
  checkComment(comment);
  const groups = await readGroups(transport);
  const found = pick("group", request.group, groups, (g) => g.group);
  const name = rename ?? found.group;
  if (name !== found.group && taken(groups.map((g) => g.group).filter((g) => g !== found.group), name)) throw exists("group", name);
  const changes: FieldChange[] = [];
  if (name !== found.group) changes.push({ field: "name", current: found.group, next: name });
  if (comment !== undefined && comment !== (found.comment ?? "")) changes.push({ field: "comment", current: found.comment || null, next: comment || null });
  return { connection, node: null, level: CLUSTER, name: found.group, changes, method: "POST", path: `${DATACENTER}/groups`, params: withDigest({ group: name, rename: found.group, ...(comment === undefined ? {} : { comment }) }, found.digest) };
}

export const runGroupSet = (transport: ProxmoxTransport, request: GroupSetRequest) => changeObject(transport, () => planGroupSet(transport, request), request.connection, "group list", undefined, (p) => p.changes.length > 0);

/** What a removal has: where the object is used and what could not be read. */
export interface UsePlan {
  usedBy: FirewallUse[];
  notRead: string[];
}

export interface GroupRemovalPlan extends ObjectPlan, UsePlan {
  /** Rules that go with it. */
  rules: PlannedRule[];
  /** The rules go first, from the last one: Proxmox only removes an empty group. */
  runs: InstantRequest[];
}

export async function planGroupRemoval(transport: ProxmoxTransport, { connection, group }: { connection: string; group: string }): Promise<GroupRemovalPlan> {
  const found = pick("group", group, await readGroups(transport), (g) => g.group);
  const own: FirewallLevel = { kind: "group", group: found.group };
  const [{ rules }, scanned] = await Promise.all([readRules(transport, own), scan(transport, { entries: false })]);
  const path = rulesPath(own);
  return {
    connection, node: null, level: CLUSTER, name: found.group, rules: rules.map(plainRule), usedBy: groupUses(scanned, found.group), notRead: scanned.notRead,
    runs: [...rules.map((r): InstantRequest => ({ method: "DELETE", path: `${path}/${r.pos}`, params: {} })).reverse(), { method: "DELETE", path, params: {} }],
  };
}

/** Refuses to remove what is in use, or may be. */
export function requireUnused(plan: ObjectPlan & UsePlan, what: string): void {
  if (plan.usedBy.length) throw error.usage(`The ${what} ${plan.name} is in use: ${plan.usedBy.map((u) => u.place).join(", ")}. Take it out of there first.`, { argument: "name", usedBy: plan.usedBy });
  if (plan.notRead.length) throw error.usage(`The ${what} ${plan.name} is not removed: ${plan.notRead.join(", ")} could not be read, and may use it.`, { argument: "name", notRead: plan.notRead });
}

export async function runGroupRemoval(transport: ProxmoxTransport, request: { connection: string; group: string }): Promise<WriteOutcome<GroupRemovalPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planGroupRemoval(transport, request);
    requireUnused(plan, "group");
    const own: FirewallLevel = { kind: "group", group: plan.name };
    let gone = 0;
    try {
      for (const expected of plan.rules.toReversed()) {
        const { rules, digest } = await readRules(transport, own);
        const last = rules.at(-1);
        if (rules.length !== plan.rules.length - gone || !last || ruleText(last) !== ruleText(expected)) throw new ProxmoxError("unexpected-response", `The rules of the group ${plan.name} changed in the middle.`, {});
        await send(transport, own, { method: "DELETE", path: `${rulesPath(own)}/${last.pos}`, params: withDigest({}, digest) }, rulesHint(own));
        gone++;
      }
      await send(transport, own, { method: "DELETE", path: rulesPath(own), params: {} }, "group list");
    } catch (e) {
      if (!(e instanceof ProxmoxError) || !gone) throw e;
      throw new ProxmoxError(e.kind, `${e.message.replace(/ Nothing was changed\..*$/s, "")} The group ${plan.name} stays, without ${gone} of its ${plan.rules.length} rules.`, e.details);
    }
    return { plan, changed: true };
  });
}

/* ------------------------------------------------------- Alias and IP set */

/** Places that cite an alias or an IP set of a level. */
async function usesOf(transport: ProxmoxTransport, level: FirewallLevel, kind: "alias" | "ipset", name: string): Promise<UsePlan> {
  const inGuest = level.kind === "guest";
  const { uses, notRead } = await scan(transport, { entries: kind === "alias", only: inGuest ? level : undefined });
  const own = new Map<number, Promise<string[]>>();
  /** A name without its scope is the one of the machine, when it has one. */
  const ownNames = (guest: FirewallLevel & { kind: "guest" }) => {
    if (!own.has(guest.vmid)) own.set(guest.vmid, (async () => (kind === "alias" ? await readAliases(transport, guest) : await readIpsets(transport, guest)).map((r) => r.name))());
    return own.get(guest.vmid)!;
  };
  const cites = async (value: string | null | undefined, guest: FirewallLevel | null) => {
    const address = value ? parseAddress(value) : null;
    if (address?.kind !== kind || address.name.toLowerCase() !== name.toLowerCase()) return false;
    if (address.scope !== null) return address.scope === (inGuest ? "guest" : "dc");
    return inGuest || guest?.kind !== "guest" || !taken(await ownNames(guest), name);
  };
  const usedBy: FirewallUse[] = [];
  for (const { place, guest, rule, entry } of uses) {
    if ((await cites(rule?.source, guest)) || (await cites(rule?.dest, guest)) || (await cites(entry, guest))) usedBy.push({ place });
  }
  return { usedBy, notRead };
}

const checkCidr = (cidr: string, option: string) => {
  const net = parseNet(cidr);
  if (!net || net.prefix === null) throw invalid(option, cidr, "Use an address or a network, such as 203.0.113.7 or 203.0.113.0/24.");
};

export interface AliasCreateRequest {
  connection: string;
  level: FirewallScope;
  name: string;
  cidr?: string;
  comment?: string;
}

export interface AliasCreatePlan extends ObjectPlan, InstantRequest {
  cidr: string;
  comment: string | null;
}

export async function planAliasCreate(transport: ProxmoxTransport, request: AliasCreateRequest): Promise<AliasCreatePlan> {
  const { connection, name, cidr, comment } = request;
  checkName(name, 64);
  if (!cidr) throw error.usage("An alias needs its address: pass --cidr.", { option: "--cidr" });
  checkCidr(cidr, "--cidr");
  checkComment(comment);
  const level = await resolveLevel(transport, connection, request.level);
  if (taken((await readAliases(transport, level)).map((a) => a.name), name)) throw exists("alias", name);
  return { connection, node: nodeOf(level), level, name, cidr, comment: comment || null, method: "POST", path: `${levelPath(level)}/aliases`, params: { name, cidr, ...optionalComment(comment) } };
}

export const runAliasCreate = (transport: ProxmoxTransport, request: AliasCreateRequest) => changeObject(transport, () => planAliasCreate(transport, request), request.connection, "alias list");

export interface AliasSetRequest extends AliasCreateRequest {
  allowLockout?: boolean;
}

export interface AliasSetPlan extends ObjectPlan, InstantRequest, LockoutPlan {
  changes: FieldChange[];
}

export async function planAliasSet(transport: ProxmoxTransport, request: AliasSetRequest): Promise<AliasSetPlan> {
  const { connection, cidr, comment } = request;
  if (cidr === undefined && comment === undefined) throw error.usage("Nothing to change: pass --cidr or --comment.", { option: "--cidr" });
  if (cidr !== undefined) checkCidr(cidr, "--cidr");
  checkComment(comment);
  const level = await resolveLevel(transport, connection, request.level);
  const alias = pick("alias", request.name, await readAliases(transport, level), (a) => a.name);
  const changes: FieldChange[] = [];
  const moves = cidr !== undefined && !sameNet(cidr, alias.cidr);
  if (moves) changes.push({ field: "cidr", current: alias.cidr, next: cidr });
  if (comment !== undefined && comment !== (alias.comment ?? "")) changes.push({ field: "comment", current: alias.comment || null, next: comment || null });
  const lockout = moves && level.kind === "cluster" ? await assess(transport, (host) => ({ ...host, alias: async (name) => (name.toLowerCase() === alias.name.toLowerCase() ? cidr : host.alias(name)) })) : UNTOUCHED;
  // Proxmox always wants the address, and takes the comment out when it does not come.
  const kept = comment ?? alias.comment;
  return {
    connection, node: nodeOf(level), level, name: alias.name, changes, ...lockout, method: "PUT", path: `${levelPath(level)}/aliases/${alias.name}`,
    params: withDigest({ cidr: moves ? cidr : alias.cidr, ...(kept === null ? {} : { comment: kept }) }, alias.digest),
  };
}

export const runAliasSet = (transport: ProxmoxTransport, request: AliasSetRequest) =>
  changeObject(transport, () => planAliasSet(transport, request), request.connection, "alias list", (p) => requireAllowLockout(p, request.allowLockout), (p) => p.changes.length > 0);

export interface ObjectRequest {
  connection: string;
  level: FirewallScope;
  name: string;
}

export interface AliasRemovalPlan extends ObjectPlan, InstantRequest, UsePlan {
  cidr: string;
}

export async function planAliasRemoval(transport: ProxmoxTransport, { connection, level: scope, name }: ObjectRequest): Promise<AliasRemovalPlan> {
  const level = await resolveLevel(transport, connection, scope);
  const alias = pick("alias", name, await readAliases(transport, level), (a) => a.name);
  return { connection, node: nodeOf(level), level, name: alias.name, cidr: alias.cidr, ...(await usesOf(transport, level, "alias", alias.name)), method: "DELETE", path: `${levelPath(level)}/aliases/${alias.name}`, params: withDigest({}, alias.digest) };
}

export const runAliasRemoval = (transport: ProxmoxTransport, request: ObjectRequest) => changeObject(transport, () => planAliasRemoval(transport, request), request.connection, "alias list", (p) => requireUnused(p, "alias"));

export interface IpsetCreateRequest extends ObjectRequest {
  comment?: string;
}

export interface IpsetCreatePlan extends ObjectPlan, InstantRequest {
  comment: string | null;
}

export async function planIpsetCreate(transport: ProxmoxTransport, { connection, level: scope, name, comment }: IpsetCreateRequest): Promise<IpsetCreatePlan> {
  checkName(name, 64);
  checkComment(comment);
  const level = await resolveLevel(transport, connection, scope);
  if (taken((await readIpsets(transport, level)).map((s) => s.name), name)) throw exists("IP set", name);
  return { connection, node: nodeOf(level), level, name, comment: comment || null, method: "POST", path: `${levelPath(level)}/ipset`, params: { name, ...optionalComment(comment) } };
}

export const runIpsetCreate = (transport: ProxmoxTransport, request: IpsetCreateRequest) => changeObject(transport, () => planIpsetCreate(transport, request), request.connection, "ipset list");

/** An IP set with its entries. */
async function requireIpset(transport: ProxmoxTransport, { connection, level: scope, name }: ObjectRequest) {
  const level = await resolveLevel(transport, connection, scope);
  const set = pick("IP set", name, await readIpsets(transport, level), (s) => s.name);
  const entries = await readEntries(transport, level, set.name);
  return { level, name: set.name, entries, digest: entries[0]?.digest ?? null, path: `${levelPath(level)}/ipset/${set.name}` };
}

export interface IpsetRemovalPlan extends ObjectPlan, InstantRequest, UsePlan {
  entries: IpsetEntry[];
  needsForce: boolean;
}

export async function planIpsetRemoval(transport: ProxmoxTransport, request: ObjectRequest): Promise<IpsetRemovalPlan> {
  const { level, name, entries, path } = await requireIpset(transport, request);
  const needsForce = entries.length > 0;
  return {
    connection: request.connection, node: nodeOf(level), level, name, entries: entries.map(publicEntry), needsForce, ...(await usesOf(transport, level, "ipset", name)),
    method: "DELETE", path, params: needsForce ? { force: "1" } : {},
  };
}

/** Refuses to remove a set in use, or one with entries without `force`. */
export function requireIpsetRemoval(plan: IpsetRemovalPlan, force: boolean | undefined): void {
  requireUnused(plan, "IP set");
  const count = plan.entries.length;
  if (plan.needsForce && !force) throw error.usage(`The IP set ${plan.name} has ${count} ${count === 1 ? "entry" : "entries"}. To remove it with them, pass --force.`, { option: "--force" });
}

export async function runIpsetRemoval(transport: ProxmoxTransport, request: ObjectRequest & { force?: boolean }, shown?: IpsetRemovalPlan): Promise<WriteOutcome<IpsetRemovalPlan>> {
  return changeObject(transport, () => planIpsetRemoval(transport, request), request.connection, "ipset list", (plan) => {
    requireIpsetRemoval(plan, request.force);
    // Proxmox takes no digest here: what a person was shown is compared.
    if (shown && JSON.stringify(shown.entries) !== JSON.stringify(plan.entries)) throw error.usage(`The entries of the IP set ${plan.name} are no longer the ones shown. Run the command again to see them.`, { argument: "name" });
  });
}

export interface IpsetEntryRequest extends ObjectRequest {
  cidr: string;
  nomatch?: boolean;
  comment?: string;
  allowLockout?: boolean;
}

export interface IpsetEntryPlan extends ObjectPlan, InstantRequest, LockoutPlan {
  entry: IpsetEntry;
}

/** Coverage with other entries in a set of the datacenter. */
const assessEntries = async (transport: ProxmoxTransport, level: FirewallLevel, set: string, entries: Entries) =>
  level.kind === "cluster" ? assess(transport, (host) => ({ ...host, ipset: async (name) => (name.toLowerCase() === set.toLowerCase() ? entries : host.ipset(name)) })) : UNTOUCHED;

export async function planIpsetAdd(transport: ProxmoxTransport, request: IpsetEntryRequest): Promise<IpsetEntryPlan> {
  const { connection, cidr, comment, nomatch = false } = request;
  const net = parseNet(cidr);
  const address = parseAddress(cidr);
  if (net?.prefix === 0) throw error.usage(`Proxmox takes no ${cidr} in an IP set: it is every address. Leave the source out of the rule instead.`, { argument: "cidr" });
  if (net ? net.prefix === null : address?.kind !== "alias") throw error.usage(`Invalid address "${cidr}". Use an address, a network such as 10.0.0.0/24 or the name of an alias.`, { argument: "cidr" });
  checkComment(comment);
  const { level, name, entries, path } = await requireIpset(transport, request);
  if (entries.some((e) => sameNet(e.cidr, cidr))) throw error.usage(`${cidr} is already in the IP set ${name}.`, { argument: "cidr", reason: "exists" });
  if (!net) await checkCited(transport, level, { source: cidr });
  const entry: IpsetEntry = { cidr, nomatch, comment: comment || null };
  return {
    connection, node: nodeOf(level), level, name, entry, ...(await assessEntries(transport, level, name, [...entries, entry])),
    method: "POST", path, params: { cidr, ...(nomatch ? { nomatch: "1" } : {}), ...optionalComment(comment) },
  };
}

export const runIpsetAdd = (transport: ProxmoxTransport, request: IpsetEntryRequest) =>
  changeObject(transport, () => planIpsetAdd(transport, request), request.connection, `ipset show ${request.name}`, (p) => requireAllowLockout(p, request.allowLockout));

export async function planIpsetDelete(transport: ProxmoxTransport, request: IpsetEntryRequest): Promise<IpsetEntryPlan> {
  const { connection, cidr } = request;
  const { level, name, entries, digest, path } = await requireIpset(transport, request);
  const entry = entries.find((e) => sameNet(e.cidr, cidr));
  if (!entry) throw notFound("entry", cidr, entries.map((e) => e.cidr));
  return {
    connection, node: nodeOf(level), level, name, entry: publicEntry(entry), ...(await assessEntries(transport, level, name, entries.filter((e) => e !== entry))),
    // Proxmox takes the rest of the path as one name, with the slash of the network.
    method: "DELETE", path: `${path}/${entry.cidr}`, params: withDigest({}, digest),
  };
}

export const runIpsetDelete = (transport: ProxmoxTransport, request: IpsetEntryRequest) =>
  changeObject(transport, () => planIpsetDelete(transport, request), request.connection, `ipset show ${request.name}`, (p) => requireAllowLockout(p, request.allowLockout));

/* --------------------------------------------------------------- Options */

export interface FirewallOptionsRequest extends Partial<Record<GuestFilterName, boolean>> {
  connection: string;
  level: FirewallScope;
  enabled?: boolean;
  policyIn?: RuleAction;
  policyOut?: RuleAction;
  allowLockout?: boolean;
}

export interface FirewallOptionsPlan extends InstantRequest, LockoutPlan {
  connection: string;
  node: string | null;
  level: FirewallLevel;
  changes: FieldChange[];
}

const onOff = (value: boolean) => (value ? "on" : "off");

export async function planFirewallOptions(transport: ProxmoxTransport, request: FirewallOptionsRequest): Promise<FirewallOptionsPlan> {
  const { connection, enabled, policyIn, policyOut } = request;
  const filters = GUEST_FILTERS.filter((f) => request[f] !== undefined);
  if (enabled === undefined && policyIn === undefined && policyOut === undefined && !filters.length) throw error.usage("Nothing to change: pass --enable, --disable, a policy or an option of the machine.", {});
  if (filters.length && request.level.kind !== "guest") throw error.usage(`--${filters[0]} is an option of a machine: use it with --guest.`, { option: `--${filters[0]}` });
  if (request.level.kind === "node" && (policyIn ?? policyOut) !== undefined) {
    const option = policyIn === undefined ? "--policy-out" : "--policy-in";
    throw error.usage(`${option} does not go with --node: a node has no policy of its own, and uses the one of the datacenter.`, { option });
  }
  const level = await resolveLevel(transport, connection, request.level);
  const raw = await readOptions(transport, level);
  const now = optionsOf(level, raw);
  const changes: FieldChange[] = [];
  const params: ProxmoxParams = {};
  const change = (field: string, param: string, current: string, next: string | undefined, value: string) => {
    if (next === undefined || next === current) return;
    changes.push({ field, current, next });
    params[param] = value;
  };
  const toggle = (field: string, param: string, current: boolean, next: boolean | undefined) => change(field, param, onOff(current), next === undefined ? undefined : onOff(next), next ? "1" : "0");
  toggle("enabled", "enable", now.enabled, enabled);
  change("policyIn", "policy_in", now.policyIn ?? "", policyIn, policyIn ?? "");
  change("policyOut", "policy_out", now.policyOut ?? "", policyOut, policyOut ?? "");
  for (const f of filters) toggle(f, f, now.filters![f], request[f]);
  const nextEnabled = enabled ?? now.enabled;
  const nextPolicy = policyIn ?? now.policyIn;
  const lockout = !changes.length || level.kind === "guest" ? UNTOUCHED : await assess(transport, (host) =>
    level.kind === "cluster" ? { ...host, enabled: { ...host.enabled, cluster: nextEnabled }, policyIn: nextPolicy! }
    : host.node === null || host.node === nodeOf(level) ? { ...host, enabled: { ...host.enabled, node: nextEnabled } } : host);
  const closes = level.kind === "guest" && nextEnabled && nextPolicy !== "ACCEPT" && changes.some((c) => c.field === "enabled" || c.field === "policyIn");
  return {
    connection, node: nodeOf(level), level, changes, ...lockout, warning: joinWarnings(lockout.warning, closes && `The input policy is ${nextPolicy}: only what a rule accepts comes in.`),
    method: "PUT", path: `${levelPath(level)}/options`, params: withDigest(params, typeof raw.digest === "string" ? raw.digest : null),
  };
}

export async function runFirewallOptions(transport: ProxmoxTransport, request: FirewallOptionsRequest): Promise<WriteOutcome<FirewallOptionsPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planFirewallOptions(transport, request);
    if (!plan.changes.length) return { plan, changed: false };
    requireAllowLockout(plan, request.allowLockout);
    await send(transport, plan.level, plan, `show${levelArgs(plan.level)}`);
    return { plan, changed: true };
  });
}
