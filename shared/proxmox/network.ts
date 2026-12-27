/**
 * Network of the Proxmox nodes (spec 0099): the interfaces, what waits to be
 * applied, and the changes of bridges, VLANs and bonds.
 *
 * Proxmox keeps two files on each node: the network in use and, after a
 * change, the one that waits. Every read already comes with the changes in, and
 * the difference between the two files comes beside it. Creating, changing and
 * removing only save what waits: applying and discarding are separate requests,
 * and nothing here applies on its own.
 *
 * The management interface is the one the node is reached by, with its ports,
 * its members and the interfaces below. It is never removed, and changing it or
 * applying a change of it takes an explicit permission: a mistake there takes
 * the node off the network. When it is not known, every change counts as one.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection.
 */
import { createHash } from "node:crypto";
import { isIPv4, isIPv6 } from "node:net";
import { z } from "zod";
import { manifest } from "../core/app/manifest.ts";
import { error } from "../core/app/errors.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, flag, guestPath, listGuests, listNodeAddresses, listNodes, networksOf, num, read, text, type GuestType, type NodeAddress } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/** `other` is what is only read: Open vSwitch, SDN and what else Proxmox shows. */
export const NETWORK_TYPES = ["eth", "bridge", "bond", "vlan", "other"] as const;
export type NetworkType = (typeof NETWORK_TYPES)[number];
export const EDITABLE_NETWORK_TYPES = ["bridge", "vlan", "bond"] as const;
export type NewNetworkType = (typeof EDITABLE_NETWORK_TYPES)[number];
/** Modes of a Linux bond; Open vSwitch has others. */
export const BOND_MODES = ["balance-rr", "active-backup", "balance-xor", "broadcast", "802.3ad", "balance-tlb", "balance-alb"] as const;

const DEFAULT_BOND_MODE = "balance-rr";
const MTU_RANGE = [1280, 65520] as const;
const VLAN_RANGE = [1, 4094] as const;

export interface NetworkInterface {
  node: string;
  name: string;
  type: NetworkType;
  /** Type as Proxmox writes it, such as `OVSBridge`. */
  rawType: string | null;
  active: boolean;
  /** Whether it starts with the node. */
  autostart: boolean;
  /** How it gets its IPv4 and IPv6: `static`, `dhcp`, `manual` or `auto`. */
  method: string | null;
  method6: string | null;
  cidr: string | null;
  gateway: string | null;
  cidr6: string | null;
  gateway6: string | null;
  ports: string[];
  vlanAware: boolean;
  members: string[];
  bondMode: string | null;
  bondPrimary: string | null;
  vlanDevice: string | null;
  vlanId: number | null;
  mtu: number | null;
  comment: string | null;
  /** The node is reached by it, or by an interface that is on it. */
  management: boolean;
  /** It has a change that was saved and not applied. */
  pending: boolean;
  /** False on an interface that is only read. */
  editable: boolean;
}

export interface NodeNetworkState {
  node: string;
  /** Difference between the network in use and the saved one; null without one. */
  pending: string | null;
  /** False when this connection cannot tell what waits on the node. */
  pendingKnown: boolean;
  /** Empty when no management interface was found. */
  management: string[];
}

export interface NetworkList {
  interfaces: NetworkInterface[];
  nodes: NodeNetworkState[];
  /** Nodes that were not read because they are not online. */
  offlineNodes: string[];
}

export interface NetworkUse {
  /** Guests of the node with a card in this bridge. */
  guests: Array<{ vmid: number; name: string; type: GuestType; nic: string }>;
  /** Guests whose configuration could not be read. */
  guestsNotRead: number[];
  /** Bridge or bond that has it. */
  parent: string | null;
  /** VLANs on it. */
  vlans: string[];
}

export interface NetworkInterfaceDetail extends NetworkInterface {
  usedBy: NetworkUse;
}

/* ------------------------------------------------------------------- Reads */

const rowsSchema = z.array(z.object({
  iface: z.string(), type: text, active: flag, autostart: flag, method: text, method6: text,
  cidr: text, address: text, gateway: text, cidr6: text, address6: text, gateway6: text,
  bridge_ports: text, bridge_vlan_aware: flag, slaves: text, bond_mode: text, "bond-primary": text,
  ovs_ports: text, ovs_bonds: text, "vlan-raw-device": text, "vlan-id": num, mtu: num, comments: text, vrf: text,
  altnames: z.array(z.string()).nullish(),
}));

/** One interface with what only this module needs. */
type Row = NetworkInterface & { altnames: string[]; vrf: string };

interface NodeNetwork extends NodeNetworkState {
  rows: Row[];
  /** Addresses this node is reached by. */
  hosts: string[];
}

const words = (value: string | null) => (value ?? "").split(/[;,\s]+/).filter(Boolean);
const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const sameSet = (a: string[], b: string[]) => [...a].sort().join(" ") === [...b].sort().join(" ");

/** `vmbr0.20` → `vmbr0` and `20`. */
const splitVlan = (name: string) => name.match(/^(.+)\.(\d+)$/);

/** The interface with this name, or with this other name of a network port. */
const lookup = (rows: Row[], name: string) => rows.find((r) => r.name === name) ?? rows.find((r) => r.altnames.includes(name));

/** An address without its size, in the form both sides of a comparison have. */
function plainAddress(value: string): string | null {
  const address = value.replace(/^\[|\]$/g, "").split("/")[0]!;
  if (isIPv4(address)) return address;
  return isIPv6(address) ? new URL(`http://[${address}]`).hostname : null;
}

function hostOf(url: string | null | undefined): string | null {
  return url ? plainAddress(new URL(url).hostname) : null;
}

const addressesOf = (r: Row) => [r.cidr, r.cidr6].map((c) => (c === null ? null : plainAddress(c)));

/**
 * The interfaces the node is reached by: the ones with the address of the
 * connection, else with the address the cluster knows, else with the default
 * gateway, else with an address given by the network, which brings its gateway.
 */
function managementRoots(rows: Row[], hosts: string[]): Row[] {
  const ways = [...hosts.map((host) => (r: Row) => addressesOf(r).includes(host)), (r: Row) => r.gateway !== null || r.gateway6 !== null, (r: Row) => r.method === "dhcp" || r.method6 === "dhcp" || r.method6 === "auto"];
  for (const way of ways) {
    const found = rows.filter(way);
    if (found.length) return found;
  }
  return [];
}

/** Marks the management interfaces with everything below them. */
function markManagement(rows: Row[], hosts: string[]): void {
  const seen = new Set<string>();
  const follow = (name: string | null) => {
    if (name === null || seen.has(name)) return;
    seen.add(name);
    const row = lookup(rows, name);
    // A port such as `eno1.5` may exist only in the bridge that has it.
    if (!row) return follow(splitVlan(name)?.[1] ?? null);
    if (row.management) return;
    row.management = true;
    for (const below of [...row.ports, ...row.members, row.vlanDevice]) follow(below);
  };
  for (const root of managementRoots(rows, hosts)) follow(root.name);
}

/* -------------------------------------------------------- Pending changes */

const STANZA = /^\s*(?:auto|allow-\S+|iface)\s+(.+)$/;

/** Whether one line of the network file is a value of this interface; null when the line does not tell. */
function matches(row: Row, line: string): boolean | null {
  const comment = line.match(/^\s*#(.*)$/)?.[1];
  if (comment !== undefined) return (row.comment ?? "").split("\n").some((c) => c.trim() === comment.trim());
  const [, key = "", value = ""] = line.match(/^\s*(\S+)\s+(.*?)\s*$/) ?? [];
  switch (key.replaceAll("_", "-")) {
    case "address": return plainAddress(value) !== null && addressesOf(row).includes(plainAddress(value));
    case "gateway": return [row.gateway, row.gateway6].includes(value);
    case "bridge-ports": return row.type === "bridge" && sameSet(row.ports, value === "none" ? [] : words(value));
    case "bond-slaves": return sameSet(row.members, value === "none" ? [] : words(value));
    case "bond-mode": return row.bondMode === value;
    case "bond-primary": return row.bondPrimary === value;
    case "vlan-raw-device": return row.vlanDevice === value;
    case "vlan-id": return row.vlanId === Number(value);
    case "mtu": return row.mtu === Number(value);
    default: return null;
  }
}

/**
 * Reads the difference of the network file. `changed` has the interfaces with a
 * changed line and `cited` also the ones a changed line names, such as a port
 * that another bridge takes. A part of the difference may start in the middle of
 * an interface: then the values around tell which one it is, and every interface
 * they fit counts, or all of them when they tell nothing. `removed` has the
 * lines that go.
 */
function readDiff(diff: string, rows: Row[]): { changed: Set<string>; cited: Set<string>; removed: string[] } {
  const changed = new Set<string>();
  const cited = new Set<string>();
  const removed: string[] = [];
  const change = (name: string) => { changed.add(name); cited.add(name); };
  const guess = (lines: string[]) => {
    const fits = rows.filter((r) => {
      const told = lines.map((l) => matches(r, l)).filter((m) => m !== null);
      return told.length > 0 && told.every(Boolean);
    });
    for (const r of fits.length ? fits : rows) change(r.name);
  };

  for (const hunk of diff.split(/^@@.*$/m).slice(1)) {
    // Each side has its own place: a name, "" outside any interface, or null before the first name.
    const place: Record<"old" | "new", string | null> = { old: null, new: null };
    const head: string[] = [];
    let headChanged = false;
    for (const raw of hunk.split("\n").slice(1)) {
      const sign = raw[0];
      if (sign !== "+" && sign !== "-" && sign !== " ") continue;
      const line = raw.slice(1);
      const sides = sign === "+" ? (["new"] as const) : sign === "-" ? (["old"] as const) : (["old", "new"] as const);
      const isChange = sign !== " ";
      const stanza = line.match(STANZA)?.[1];
      if (stanza !== undefined) {
        const names = line.trimStart().startsWith("iface") ? [stanza.split(/\s+/)[0]!] : words(stanza);
        if (isChange) names.forEach(change);
        for (const side of sides) place[side] = names[0]!;
      } else if (!line.trim()) {
        for (const side of sides) place[side] = "";
      } else {
        const here = place[sides[0]];
        const comment = line.trimStart().startsWith("#");
        if (here === null) {
          if (sign !== "-") head.push(line);
          if (isChange) headChanged = true;
        } else if (isChange && here) change(here);
        // Outside an interface a comment changes nothing; anything else may change everything.
        else if (isChange && !comment) guess([]);
        if (isChange && !comment) for (const word of line.trim().split(/\s+/).slice(1)) { const named = lookup(rows, word); if (named) cited.add(named.name); }
      }
      if (sign === "-") removed.push(line.trim());
    }
    // The first lines of the file are its header.
    if (headChanged && !head.every((l) => l.trimStart().startsWith("#") && !rows.some((r) => matches(r, l)))) guess(head);
  }
  return { changed, cited, removed };
}

/** Whether the difference changes the management interface, takes a part of it, or removes it. */
function touchesManagement({ rows, hosts, management }: NodeNetwork, diff: string): boolean {
  const { cited, removed } = readDiff(diff, rows);
  if (!management.length || management.some((name) => cited.has(name))) return true;
  // The interfaces come with the changes in: one that lost its address or its gateway is no longer marked.
  return removed.some((line) => /^gateway\s/.test(line) || (/^address\s/.test(line) && hosts.includes(plainAddress(line.split(/\s+/)[1]!) ?? "")));
}

/* ------------------------------------------------------------ Node network */

async function readNetwork(transport: ProxmoxTransport, node: string, addresses: NodeAddress[]): Promise<NodeNetwork> {
  const path = `/nodes/${node}/network`;
  const self = addresses.find((a) => a.name === node);
  const [answer, bridges] = await Promise.all([
    transport.requestNetwork?.(path, async () => self?.local === true) ?? transport.request("GET", path).then((data) => ({ data, changes: undefined })),
    // The only read that every version answers with the networks of SDN: without it, only they are missing.
    read(transport, rowsSchema, path, { type: "any_bridge" }).catch(() => []),
  ]);
  const parsed = rowsSchema.safeParse(answer.data);
  if (!parsed.success) throw new ProxmoxError("unexpected-response", `Proxmox answered ${path} in an unexpected format.`, { path });
  const own = new Set(parsed.data.map((r) => r.iface));
  const rows = [...parsed.data, ...bridges.filter((b) => !own.has(b.iface))].map((r): Row => {
    const type = NETWORK_TYPES.find((t) => t === r.type) ?? "other";
    const vlan = type === "vlan" ? splitVlan(r.iface) : null;
    return {
      node, name: r.iface, type, rawType: r.type, active: r.active, autostart: r.autostart, method: r.method, method6: r.method6,
      cidr: r.cidr || r.address || null, gateway: r.gateway || null, cidr6: r.cidr6 || r.address6 || null, gateway6: r.gateway6 || null,
      ports: words(r.bridge_ports || r.ovs_ports), vlanAware: r.bridge_vlan_aware, members: words(r.slaves || r.ovs_bonds),
      bondMode: r.bond_mode, bondPrimary: r["bond-primary"] || null,
      vlanDevice: r["vlan-raw-device"] || vlan?.[1] || null, vlanId: r["vlan-id"] ?? (vlan ? Number(vlan[2]) : null),
      mtu: r.mtu, comment: r.comments?.trim() || null,
      management: false, pending: false, editable: type !== "other",
      altnames: r.altnames ?? [], vrf: r.vrf ?? "",
    };
  }).sort((a, b) => byName(a.name, b.name));
  const hosts = [hostOf(transport.origin?.url), self?.ip ? plainAddress(self.ip) : null].filter((h) => h !== null);
  markManagement(rows, hosts);
  const { changes } = answer;
  if (changes) {
    const { changed } = readDiff(changes, rows);
    for (const r of rows) r.pending = changed.has(r.name);
  }
  return { node, pending: changes ?? null, pendingKnown: changes !== undefined, management: rows.filter((r) => r.management).map((r) => r.name), rows, hosts };
}

const publicRow = ({ altnames: _altnames, vrf: _vrf, ...row }: Row): NetworkInterface => row;
const publicState = ({ node, pending, pendingKnown, management }: NodeNetwork): NodeNetworkState => ({ node, pending, pendingKnown, management });

/** Address of each node; only refines the management interface, so a refusal leaves it out. */
const nodeAddresses = (transport: ProxmoxTransport) => listNodeAddresses(transport).catch((): NodeAddress[] => []);

/** Network of one node, which may be left out when the connection has only one. */
async function nodeNetwork(transport: ProxmoxTransport, name: string | undefined): Promise<NodeNetwork> {
  const nodes = await listNodes(transport);
  if (name === undefined && nodes.length !== 1) throw error.usage(`Give the node with --node: ${nodes.map((n) => n.name).join(", ") || "none was found"}.`, { option: "--node" });
  const node = name === undefined ? nodes[0]! : nodes.find((n) => n.name === name);
  if (!node) throw unknownNode(name!, nodes);
  if (node.status === "offline") throw offlineError(node.name);
  return readNetwork(transport, node.name, await nodeAddresses(transport));
}

function requireInterface({ node, rows }: NodeNetwork, name: string): Row {
  const row = lookup(rows, name);
  if (!row) throw new ProxmoxError("not-found", `No interface "${name}" on node ${node}. Existing: ${rows.map((r) => r.name).join(", ") || "none"}.`, { interface: name, node });
  return row;
}

/** Interfaces of one node, or of every node that is online, with what waits on each. */
export async function listNetwork(transport: ProxmoxTransport, { node, type }: { node?: string; type?: NetworkType } = {}): Promise<NetworkList> {
  let found: NodeNetwork[];
  let offlineNodes: string[] = [];
  if (node !== undefined) found = [await nodeNetwork(transport, node)];
  else {
    const [nodes, addresses] = await Promise.all([listNodes(transport), nodeAddresses(transport)]);
    found = await Promise.all(nodes.filter((n) => n.status === "online").map((n) => readNetwork(transport, n.name, addresses)));
    offlineNodes = nodes.filter((n) => n.status !== "online").map((n) => n.name);
  }
  // The type is chosen here: the management interface is only found among all of them.
  return { interfaces: found.flatMap((n) => n.rows).filter((r) => type === undefined || r.type === type).map(publicRow), nodes: found.map(publicState), offlineNodes };
}

async function useOf(transport: ProxmoxTransport, { node, rows }: NodeNetwork, row: Row): Promise<NetworkUse> {
  const names = [row.name, ...row.altnames];
  const use: NetworkUse = {
    guests: [], guestsNotRead: [],
    parent: rows.find((r) => [...r.ports, ...r.members].some((p) => names.includes(p)))?.name ?? null,
    vlans: rows.filter((r) => r.vlanDevice !== null && names.includes(r.vlanDevice)).map((r) => r.name),
  };
  // Guests connect to bridges, also of Open vSwitch and SDN.
  if (row.type !== "bridge" && row.type !== "other") return use;
  await Promise.all((await listGuests(transport, { node })).map(async (guest) => {
    try {
      const config = await read(transport, configSchema, `${guestPath(guest)}/config`);
      for (const card of networksOf(config)) if (card.bridge === row.name) use.guests.push({ vmid: guest.vmid, name: guest.name, type: guest.type, nic: card.id });
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      use.guestsNotRead.push(guest.vmid);
    }
  }));
  use.guests.sort((a, b) => a.vmid - b.vmid || byName(a.nic, b.nic));
  use.guestsNotRead.sort((a, b) => a - b);
  return use;
}

/** One interface with what uses it. */
export async function getNetworkInterface(transport: ProxmoxTransport, node: string | undefined, name: string): Promise<NetworkInterfaceDetail> {
  const network = await nodeNetwork(transport, node);
  const row = requireInterface(network, name);
  return { ...publicRow(row), usedBy: await useOf(transport, network, row) };
}

/* ------------------------------------------------------------------ Values */

/** Values of an interface as they are typed; on a change, an empty text takes the value out. */
export interface NetworkValues {
  ports?: string;
  vlanAware?: boolean;
  members?: string;
  bondMode?: string;
  bondPrimary?: string;
  vlanDevice?: string;
  vlanId?: string;
  address?: string;
  gateway?: string;
  address6?: string;
  gateway6?: string;
  mtu?: string;
  autostart?: boolean;
  comment?: string;
}

type Field = keyof NetworkValues;
type State = Record<Field, string | null>;

/** Option and parameter of Proxmox of each value, in the order they are shown. */
const FIELDS: Record<Field, { option: string; param: string; only?: NetworkType }> = {
  ports: { option: "--ports", param: "bridge_ports", only: "bridge" },
  vlanAware: { option: "--vlan-aware", param: "bridge_vlan_aware", only: "bridge" },
  members: { option: "--members", param: "slaves", only: "bond" },
  bondMode: { option: "--bond-mode", param: "bond_mode", only: "bond" },
  bondPrimary: { option: "--bond-primary", param: "bond-primary", only: "bond" },
  vlanDevice: { option: "--vlan-device", param: "vlan-raw-device", only: "vlan" },
  vlanId: { option: "--vlan-id", param: "vlan-id", only: "vlan" },
  address: { option: "--address", param: "cidr" },
  gateway: { option: "--gateway", param: "gateway" },
  address6: { option: "--address6", param: "cidr6" },
  gateway6: { option: "--gateway6", param: "gateway6" },
  mtu: { option: "--mtu", param: "mtu" },
  autostart: { option: "--autostart", param: "autostart" },
  comment: { option: "--comment", param: "comments" },
};
const FIELD_NAMES = Object.keys(FIELDS) as Field[];
const PHYSICAL_FIELDS: readonly Field[] = ["comment", "mtu", "autostart"];

const yesNo = (value: boolean) => (value ? "yes" : "no");
const list = (value: string[]) => value.join(" ") || null;

const stateOf = (r: Row): State => ({
  ports: list(r.ports), vlanAware: yesNo(r.vlanAware), members: list(r.members), bondMode: r.bondMode, bondPrimary: r.bondPrimary,
  vlanDevice: r.vlanDevice, vlanId: r.vlanId === null ? null : String(r.vlanId), address: r.cidr, gateway: r.gateway, address6: r.cidr6, gateway6: r.gateway6,
  mtu: r.mtu === null ? null : String(r.mtu), autostart: yesNo(r.autostart), comment: r.comment,
});

function wholeIn(value: string, option: string, [min, max]: readonly [number, number], what: string): string {
  if (!/^\d{1,9}$/.test(value) || Number(value) < min || Number(value) > max) throw error.usage(`Invalid ${option} "${value}": ${what} goes from ${min} to ${max}.`, { option });
  return String(Number(value));
}

function checkCidr(value: string, option: string, valid: (address: string) => boolean, bits: number, example: string): void {
  const [, address = "", size = ""] = value.match(/^([^/]+)\/(\d{1,3})$/) ?? [];
  if (!valid(address) || Number(size) < 8 || Number(size) > bits) throw error.usage(`Invalid ${option} "${value}". Use an address with its mask, 8 to ${bits}, such as ${example}.`, { option });
}

/** What was typed, checked on its own and in the form the values are compared. Undefined is what was not given. */
function typedValues(type: NetworkType, name: string, values: NetworkValues): Partial<State> {
  const typed: Partial<State> = {};
  for (const field of FIELD_NAMES) {
    const value = values[field];
    if (value === undefined) continue;
    const { option, only } = FIELDS[field];
    if (type === "eth" && !PHYSICAL_FIELDS.includes(field)) throw error.usage(`${name} is a physical interface: only --comment, --mtu, --autostart and --no-autostart change it, not ${option}.`, { option });
    if (only && only !== type) throw error.usage(`${option} is only for a ${only}; ${name} is a ${type}.`, { option });
    typed[field] = typeof value === "boolean" ? yesNo(value) : value.trim() || null;
  }
  for (const field of ["ports", "members"] as const) if (typed[field]) typed[field] = list([...new Set(words(typed[field]))]);
  const { address, address6, gateway, gateway6, mtu, vlanId, bondMode } = typed;
  if (address) checkCidr(address, "--address", isIPv4, 32, "10.0.1.1/24");
  if (address6) checkCidr(address6, "--address6", isIPv6, 128, "fd00::1/64");
  if (gateway && !isIPv4(gateway)) throw error.usage(`Invalid --gateway "${gateway}". Use an IPv4 address, such as 192.168.1.1.`, { option: "--gateway" });
  if (gateway6 && !isIPv6(gateway6)) throw error.usage(`Invalid --gateway6 "${gateway6}". Use an IPv6 address, such as fd00::1.`, { option: "--gateway6" });
  if (mtu) typed.mtu = wholeIn(mtu, "--mtu", MTU_RANGE, "the MTU");
  if (vlanId) typed.vlanId = wholeIn(vlanId, "--vlan-id", VLAN_RANGE, "the number of a VLAN");
  if (bondMode && !(BOND_MODES as readonly string[]).includes(bondMode)) throw error.usage(`Invalid --bond-mode "${bondMode}". Use ${BOND_MODES.join(", ")}.`, { option: "--bond-mode" });
  return typed;
}

/** Refuses what was typed (`typed`) when it does not go with the rest of the interface (`next`) or of the node. */
function checkAgainstNode({ node, rows }: NodeNetwork, type: NetworkType, name: string, typed: Partial<State>, next: State): void {
  for (const [address, gateway] of [["address", "gateway"], ["address6", "gateway6"]] as const) {
    if (typed[address] === undefined && typed[gateway] === undefined) continue;
    if (next[gateway] === null || next[address] !== null) continue;
    const option = FIELDS[gateway].option;
    throw error.usage(typed[gateway] ? `${option} needs the address of the interface: give it with ${FIELDS[address].option}.` : `${name} has the gateway ${next[gateway]}, which needs an address: take it out too, with ${option}=.`, { option });
  }
  const own = lookup(rows, name);
  for (const gateway of ["gateway", "gateway6"] as const) {
    const other = typed[gateway] ? rows.find((r) => r !== own && r[gateway] !== null && r.vrf === (own?.vrf ?? "")) : undefined;
    if (other) throw error.usage(`${other.name} already has the gateway ${other[gateway]}: a node has one default gateway for IPv4 and one for IPv6.`, { option: FIELDS[gateway].option });
  }

  for (const field of ["ports", "members"] as const) {
    const { option } = FIELDS[field];
    for (const port of words(typed[field] ?? null)) {
      const row = lookup(rows, port);
      // A bridge may take a VLAN of a port without an interface of its own.
      const base = row ?? (field === "ports" ? lookup(rows, splitVlan(port)?.[1] ?? "") : undefined);
      if (!base) throw error.usage(`The interface "${port}" of ${option} does not exist on node ${node}. Existing: ${rows.map((r) => r.name).join(", ")}.`, { option });
      if (port === name) throw error.usage(`${name} cannot be in itself.`, { option });
      const names = [port, ...(row ? [row.name, ...row.altnames] : [])];
      const taken = rows.find((r) => r !== own && [...r.ports, ...r.members].some((p) => names.includes(p)));
      if (taken) throw error.usage(`${port} is already in ${taken.name}: an interface is in one bridge or bond only.`, { option });
      if (field === "members" && row!.type !== "eth" && row!.type !== "bond") throw error.usage(`${port} is a ${row!.rawType}: the members of a bond are physical interfaces.`, { option });
      if (field === "ports" && row && (row.cidr !== null || row.cidr6 !== null)) throw error.usage(`${port} has the address ${row.cidr ?? row.cidr6}: a port of a bridge has none, the bridge has it.`, { option });
    }
  }

  if (type === "bond") {
    const members = words(next.members);
    if (typed.members !== undefined && members.length < 2) throw error.usage("A bond needs at least two members: give them with --members, such as eno2,eno3.", { option: "--members" });
    if (next.bondPrimary !== null && next.bondMode !== "active-backup") throw error.usage("--bond-primary only goes with --bond-mode active-backup.", { option: "--bond-primary" });
    if (next.bondPrimary !== null && !members.includes(next.bondPrimary)) throw error.usage(`The primary ${next.bondPrimary} is not a member of ${name}. Its members: ${members.join(", ")}.`, { option: "--bond-primary" });
  }
  if (type === "vlan" && (typed.vlanDevice !== undefined || typed.vlanId !== undefined)) {
    if (next.vlanDevice === null || next.vlanId === null) throw error.usage(`${name} needs the interface and the number of the VLAN: give --vlan-device and --vlan-id.`, { option: next.vlanDevice === null ? "--vlan-device" : "--vlan-id" });
    const inName = splitVlan(name) ?? name.match(/^(vlan)(\d+)$/);
    const wrong = inName && (Number(inName[2]) !== Number(next.vlanId) || (inName[1] !== "vlan" && inName[1] !== next.vlanDevice));
    if (wrong) throw error.usage(`The name ${name} already sets ${inName[1] === "vlan" ? `the number ${inName[2]}` : `the interface ${inName[1]} and the number ${inName[2]}`} of the VLAN: use another name for other values.`, { option: "--vlan-id" });
    const device = lookup(rows, next.vlanDevice);
    if (!device) throw error.usage(`The interface "${next.vlanDevice}" of the VLAN does not exist on node ${node}. Existing: ${rows.map((r) => r.name).join(", ")}.`, { option: "--vlan-device" });
    if (device === own || device.type === "other") throw error.usage(`A VLAN goes on a physical interface, a bridge, a bond or another VLAN, not on ${next.vlanDevice}.`, { option: "--vlan-device" });
  }
}

/** Parameter of a value; a list goes with spaces, and yes or no as 1 or 0. */
const paramOf = (field: Field, value: string): string | number => (field === "autostart" || field === "vlanAware" ? (value === "yes" ? 1 : 0) : value);

/* -------------------------------------------------------------- Management */

const unreachableWarning = (node: string) => `Node ${node} may become unreachable, and then only its own console brings it back.`;

interface NetworkPlan extends InstantRequest {
  connection: string;
  node: string;
  warning: string | null;
  /** It changes the interface the node is reached by, or may do it. */
  touchesManagement: boolean;
}

/** Refuses to run a plan that touches the management interface without the explicit permission. */
export function requireManagementPermission(plan: NetworkPlan, allowed: boolean | undefined): void {
  if (plan.touchesManagement && !allowed) throw error.usage(plan.warning ?? "Pass --allow-management to go on.", { option: "--allow-management", node: plan.node });
}

const permissionWarning = (node: string, why: string, allowed: boolean | undefined) => `${why} ${unreachableWarning(node)}${allowed ? "" : " Pass --allow-management to go on."}`;
const notIdentified = (node: string) => `The management interface of node ${node} was not identified, so any change may be one of it.`;

/** `<bin> <edition> proxmox network apply`, for this node and connection. */
function applyCommand(transport: ProxmoxTransport, connection: string, node: string): string {
  return `${manifest.bin} ${manifest.edition} proxmox network apply --node ${node}${transport.origin?.only === false ? ` --connection ${connection}` : ""}`;
}

/** Result of a change that waits to be applied. */
export interface PendingChangeResult<P> {
  plan: P;
  /** False when the interface already was as asked. */
  changed: boolean;
  /** The change was saved and is not in use yet. */
  pending: boolean;
  applyCommand: string;
}

async function save<P extends NetworkPlan>(transport: ProxmoxTransport, plan: P): Promise<PendingChangeResult<P>> {
  await sendInstant(transport, plan);
  return { plan, changed: true, pending: true, applyCommand: applyCommand(transport, plan.connection, plan.node) };
}

/* ------------------------------------------------------------------ Create */

export interface NetworkCreateRequest extends NetworkValues {
  connection: string;
  node?: string;
  type?: NewNetworkType;
  name?: string;
}

export interface NetworkCreatePlan extends NetworkPlan {
  type: NewNetworkType;
  name: string;
  /** Values the interface gets. */
  values: Array<{ field: string; value: string }>;
}

/** Refuses a name that Proxmox would read as another type, or not take. */
function checkNewName(type: NewNetworkType, name: string): void {
  const refuse = (why: string) => error.usage(`Invalid --name "${name}": ${why}.`, { option: "--name" });
  if (type === "bridge" && !/^vmbr\d{1,4}$/.test(name)) throw refuse("a bridge is named vmbr and a number, such as vmbr1");
  if (type === "bond" && !/^bond\d{1,4}$/.test(name)) throw refuse("a bond is named bond and a number, such as bond0");
  if (name.length > 15) throw refuse("Linux takes names of up to 15 characters");
  if (type !== "vlan") return;
  const parts = splitVlan(name);
  if (parts) wholeIn(parts[2]!, "--name", VLAN_RANGE, `the number of the VLAN in ${name}`);
  else if (!/^[a-z][a-z0-9_]+$/i.test(name) || /^(?:vmbr|bond)\d+$/.test(name)) throw refuse("a VLAN is named after its interface and number, such as vmbr0.30, or with its own name of letters, digits and _, such as vlan30");
}

/** What the new interface would be. Never writes. */
export async function planNetworkCreate(transport: ProxmoxTransport, request: NetworkCreateRequest): Promise<NetworkCreatePlan> {
  const { connection, type, node: _node, name: _name, ...values } = request;
  if (!type) throw error.usage(`Give the type of the interface with --type: ${EDITABLE_NETWORK_TYPES.join(", ")}.`, { option: "--type" });
  const name = request.name?.trim();
  if (!name) throw error.usage("Give the name of the interface with --name, such as vmbr1, bond0 or vmbr0.30.", { option: "--name" });
  checkNewName(type, name);
  const typed = typedValues(type, name, values);
  if (type === "bond") Object.assign(typed, { members: typed.members ?? null, bondMode: typed.bondMode ?? DEFAULT_BOND_MODE });
  // The name of a VLAN may bring its values; Proxmox reads them from it, so they are checked but not sent.
  const parts = type === "vlan" ? splitVlan(name) : null;
  const next: State = { ...(Object.fromEntries(FIELD_NAMES.map((f) => [f, null])) as State), ...typed, autostart: typed.autostart ?? "yes" };
  if (type === "vlan") {
    next.vlanDevice ??= parts?.[1] ?? null;
    next.vlanId ??= parts?.[2] ?? null;
    Object.assign(typed, { vlanDevice: next.vlanDevice, vlanId: next.vlanId });
  }

  const network = await nodeNetwork(transport, request.node);
  const { node, rows, management } = network;
  if (lookup(rows, name)) throw error.usage(`The interface ${name} already exists on node ${node}: change it with \`proxmox network set\`, or use another name.`, { option: "--name", reason: "exists" });
  checkAgainstNode(network, type, name, typed, next);

  const shown = FIELD_NAMES.filter((f) => next[f] !== null && !(f === "vlanAware" && next[f] === "no"));
  const params: ProxmoxParams = { iface: name, type };
  for (const f of shown) if (!(parts && FIELDS[f].only === "vlan")) params[FIELDS[f].param] = paramOf(f, next[f]!);
  const taken = [...words(next.ports), ...words(next.members)].find((p) => management.includes(lookup(rows, p)?.name ?? splitVlan(p)?.[1] ?? ""));
  return {
    connection, node, type, name, values: shown.map((field) => ({ field, value: next[field]! })),
    // It is only saved: apply asks for the permission.
    touchesManagement: false,
    warning: taken ? `Node ${node} is reached through ${taken}, which ${name} would take. ${unreachableWarning(node)}` : null,
    method: "POST", path: `/nodes/${node}/network`, params,
  };
}

/** Saves a new interface, which waits to be applied. */
export async function runNetworkCreate(transport: ProxmoxTransport, request: NetworkCreateRequest): Promise<PendingChangeResult<NetworkCreatePlan>> {
  return withConnectionLock(request.connection, async () => save(transport, await planNetworkCreate(transport, request)));
}

/* --------------------------------------------------------------------- Set */

export interface NetworkSetRequest extends NetworkValues {
  connection: string;
  node?: string;
  name: string;
  allowManagement?: boolean;
}

export interface NetworkSetPlan extends NetworkPlan {
  type: NetworkType;
  name: string;
  /** Empty when the interface already is as asked: nothing would be sent. */
  changes: FieldChange[];
}

function requireEditable(row: Row): void {
  if (!row.editable) throw error.usage(`${row.name} is of the type ${row.rawType ?? "unknown"}, which is only read here: change it in Proxmox.`, { interface: row.name });
}

/** What would change in the interface. Never writes. */
export async function planNetworkSet(transport: ProxmoxTransport, request: NetworkSetRequest): Promise<NetworkSetPlan> {
  const { connection, allowManagement, node: _node, name: _name, ...values } = request;
  const network = await nodeNetwork(transport, request.node);
  const { node, rows, management } = network;
  const row = requireInterface(network, request.name.trim());
  const { name, type } = row;
  requireEditable(row);
  if (FIELD_NAMES.every((f) => values[f] === undefined)) throw error.usage(`Nothing to change in ${name}: give at least one option, such as --comment or --address.`, { interface: name });
  const typed = typedValues(type, name, values);
  if (typed.bondMode === null) throw error.usage(`A bond always has a mode: use ${BOND_MODES.join(", ")}.`, { option: "--bond-mode" });
  const current = stateOf(row);
  // The primary only exists in this mode: a change of mode takes it out too.
  if (typed.bondMode && typed.bondMode !== "active-backup" && typed.bondPrimary === undefined && current.bondPrimary !== null) typed.bondPrimary = null;
  const next: State = { ...current, ...typed };
  const isList = (f: Field) => f === "ports" || f === "members";
  const changed = FIELD_NAMES.filter((f) => (isList(f) ? !sameSet(words(current[f]), words(next[f])) : current[f] !== next[f]));
  checkAgainstNode(network, type, name, Object.fromEntries(changed.map((f) => [f, next[f]])), next);

  const params: ProxmoxParams = { type };
  const gone: string[] = [];
  /*
   * Proxmox works the method and the families out of the addresses of the request
   * alone: without the ones that stay, IPv6 is lost and the interface turns to
   * manual. So they always go, and an address given by the network, which cannot
   * go, does not survive any change.
   */
  for (const [field, method] of [["address", row.method], ["address6", row.method6]] as const) {
    if (next[field] !== null) params[FIELDS[field].param] = next[field];
    else if (changed.length && typed[field] === undefined && (method === "dhcp" || method === "auto")) {
      throw error.usage(`${name} gets its ${field === "address" ? "IPv4" : "IPv6"} address by ${method === "dhcp" ? "DHCP" : "automatic configuration"}, and any change through the API of Proxmox turns that off. Give a fixed one with ${FIELDS[field].option}, or change the interface in the network file of the node.`, { option: FIELDS[field].option });
    }
  }
  for (const f of changed) {
    // Proxmox turns VLANs on when the field is there, whatever its value.
    if (next[f] === null || (f === "vlanAware" && next[f] === "no")) gone.push(FIELDS[f].param);
    else params[FIELDS[f].param] = paramOf(f, next[f]!);
  }
  if (gone.length) params.delete = gone.join(",");

  const added = [...words(next.ports), ...words(next.members)].filter((p) => ![...row.ports, ...row.members].includes(p));
  const taken = added.find((p) => management.includes(lookup(rows, p)?.name ?? splitVlan(p)?.[1] ?? ""));
  const touches = changed.length > 0 && (!management.length || row.management || taken !== undefined);
  const why = !management.length ? notIdentified(node) : `Node ${node} is reached through ${row.management ? name : taken}.`;
  return {
    connection, node, type, name,
    changes: changed.map((field) => ({ field, current: current[field], next: next[field] })),
    touchesManagement: touches, warning: touches ? permissionWarning(node, why, allowManagement) : null,
    method: "PUT", path: `/nodes/${node}/network/${name}`, params,
  };
}

/** Saves the change of an interface, which waits to be applied. */
export async function runNetworkSet(transport: ProxmoxTransport, request: NetworkSetRequest): Promise<PendingChangeResult<NetworkSetPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNetworkSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false, pending: false, applyCommand: applyCommand(transport, plan.connection, plan.node) };
    requireManagementPermission(plan, request.allowManagement);
    return save(transport, plan);
  });
}

/* ------------------------------------------------------------------ Remove */

export interface NetworkRemovalRequest {
  connection: string;
  node?: string;
  name: string;
}

export interface NetworkRemovalPlan extends NetworkPlan {
  name: string;
  interface: NetworkInterface;
  usedBy: NetworkUse;
}

/** What the removal would take out. Never writes. */
export async function planNetworkRemoval(transport: ProxmoxTransport, request: NetworkRemovalRequest): Promise<NetworkRemovalPlan> {
  const network = await nodeNetwork(transport, request.node);
  const { node, management } = network;
  const row = requireInterface(network, request.name.trim());
  const { name } = row;
  if (row.type === "eth") throw error.usage(`${name} is a physical interface, which is not created or removed by SetupVibe.`, { interface: name });
  requireEditable(row);
  if (row.management) throw error.usage(`${name} is not removed: node ${node} is reached through it.`, { interface: name, node });
  const usedBy = await useOf(transport, network, row);
  const { guests, guestsNotRead, parent, vlans } = usedBy;
  const warning = [
    management.length ? null : `${notIdentified(node)} ${unreachableWarning(node)}`,
    guests.length ? `Without network on this bridge: ${guests.map((g) => `${g.type} ${g.vmid} (${g.name || "no name"})`).filter((g, i, all) => all.indexOf(g) === i).join(", ")}.` : null,
    guestsNotRead.length ? `The configuration of ${guestsNotRead.join(", ")} could not be read, and may use it too.` : null,
    // Checked by Proxmox, which answers with its own message.
    vlans.length ? `Proxmox refuses the removal while these VLANs are on it: ${vlans.join(", ")}.` : null,
    parent ? `Proxmox refuses the removal while it is in ${parent}.` : null,
  ].filter((w) => w !== null).join(" ") || null;
  return { connection: request.connection, node, name, interface: publicRow(row), usedBy, touchesManagement: false, warning, method: "DELETE", path: `/nodes/${node}/network/${name}`, params: {} };
}

/** Saves the removal of an interface, which waits to be applied. */
export async function runNetworkRemoval(transport: ProxmoxTransport, request: NetworkRemovalRequest): Promise<PendingChangeResult<NetworkRemovalPlan>> {
  return withConnectionLock(request.connection, async () => save(transport, await planNetworkRemoval(transport, request)));
}

/* -------------------------------------------------------- Apply and discard */

export interface NetworkApplyRequest {
  connection: string;
  node?: string;
  allowManagement?: boolean;
  /** `pendingDigest` of the plan that was read: with another difference, nothing is sent. */
  expect?: string;
}

export interface NetworkPendingPlan extends NetworkPlan {
  /** The whole difference, also of changes made elsewhere; null when nothing waits, and nothing would be sent. */
  pending: string | null;
  /** SHA-256 of `pending` in hexadecimal, for `--expect`; null when nothing waits. */
  pendingDigest: string | null;
}

export interface NetworkApplyResult {
  plan: NetworkPendingPlan;
  changed: boolean;
  upid?: string;
  exitStatus?: string;
  /** The network after the changes; null when it could not be read. */
  network: NodeNetworkState | null;
}

export interface NetworkRevertResult {
  plan: NetworkPendingPlan;
  changed: boolean;
}

async function readPending(transport: ProxmoxTransport, request: NetworkApplyRequest): Promise<{ network: NodeNetwork; plan: NetworkPendingPlan }> {
  const network = await nodeNetwork(transport, request.node);
  const { node, pending } = network;
  if (!network.pendingKnown) {
    throw error.usage(`The pending changes of node ${node} cannot be read through this connection, so they are neither applied nor discarded. Use a connection through the API of Proxmox, or run it on that node.`, { node });
  }
  return { network, plan: { connection: request.connection, node, pending, pendingDigest: pending === null ? null : createHash("sha256").update(pending).digest("hex"), touchesManagement: false, warning: null, method: "PUT", path: `/nodes/${node}/network`, params: {} } };
}

/** What would be applied. Never writes. */
export async function planNetworkApply(transport: ProxmoxTransport, request: NetworkApplyRequest): Promise<NetworkPendingPlan> {
  const { network, plan } = await readPending(transport, request);
  if (plan.pending === null) return plan;
  const { node, management } = network;
  const touches = touchesManagement(network, plan.pending);
  const why = management.length ? `These changes touch the interface node ${node} is reached through.` : notIdentified(node);
  return { ...plan, touchesManagement: touches, warning: `The network of node ${node} is reloaded.${touches ? ` ${permissionWarning(node, why, request.allowManagement)}` : ""}` };
}

/** Refuses to go on with other changes than the ones a person was shown. */
function requireSame(plan: NetworkPendingPlan, shown: NetworkPendingPlan | undefined): void {
  if (shown && shown.pending !== plan.pending) throw error.usage(`The pending changes of node ${plan.node} are no longer the ones shown. Run the command again to see them.`, { node: plan.node });
}

/** Refuses to go on when what waits is not what the plan with this digest had, also when nothing waits any more. */
export function requireExpected(plan: NetworkPendingPlan, expect: string | undefined): void {
  if (expect !== undefined && expect !== plan.pendingDigest) throw error.usage(`The pending changes of node ${plan.node} changed since the plan, so nothing was sent. Read the plan again, with --dry-run, before going on.`, { option: "--expect", node: plan.node });
}

/** Applies what waits on the node, follows the task and reads the network again. */
export async function runNetworkApply(transport: ProxmoxTransport, request: NetworkApplyRequest, options: GuestActionOptions = {}, shown?: NetworkPendingPlan): Promise<NetworkApplyResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNetworkApply(transport, request);
    requireExpected(plan, request.expect);
    requireSame(plan, shown);
    if (plan.pending === null) return { plan, changed: false, network: null };
    requireManagementPermission(plan, request.allowManagement);
    let upid: unknown;
    try {
      upid = await transport.request(plan.method, plan.path, plan.params);
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      if (/ifupdown2/.test(e.message)) throw new ProxmoxError(e.kind, `${e.message.replace(/[.\s]*$/, "")}. The changes stay saved and take effect at the next restart of the node.`, e.details);
      if (e.kind === "timeout") throw new ProxmoxError("timeout", `${e.message} The changes may have been applied: check the tasks of node ${plan.node} before repeating it.`, e.details);
      throw e;
    }
    if (typeof upid !== "string" || !upid.startsWith("UPID:")) throw new ProxmoxError("unexpected-response", `Proxmox did not return a task for ${plan.path}.`, { path: plan.path });
    options.onTask?.(upid);
    const exitStatus = await waitForTask(transport, upid, options);
    // The changes are applied: a failure to read them does not turn it into an error.
    const network = await nodeNetwork(transport, plan.node).then(publicState, () => null);
    return { plan, changed: true, upid, exitStatus, network };
  });
}

/** What would be discarded. Never writes. */
export async function planNetworkRevert(transport: ProxmoxTransport, request: NetworkApplyRequest): Promise<NetworkPendingPlan> {
  return { ...(await readPending(transport, request)).plan, method: "DELETE" };
}

/** Discards what waits on the node: the network in use does not change. */
export async function runNetworkRevert(transport: ProxmoxTransport, request: NetworkApplyRequest, shown?: NetworkPendingPlan): Promise<NetworkRevertResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNetworkRevert(transport, request);
    requireExpected(plan, request.expect);
    requireSame(plan, shown);
    if (plan.pending === null) return { plan, changed: false };
    await sendInstant(transport, plan);
    return { plan, changed: true };
  });
}
