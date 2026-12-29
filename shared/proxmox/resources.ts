/**
 * Proxmox VE reads: nodes, VMs and containers, detail and storage (spec 0090,
 * FR-005 to FR-008).
 *
 * Each answer is checked with zod and turned into the types below, the ones
 * the CLI, the API, the MCP, the TUI and the web show. Proxmox calls the
 * guests `qemu` and `lxc`; here they are `vm` and `lxc`. Sizes are bytes and a
 * value Proxmox did not send is null, never zero.
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { consoleOf, nodeConsoleOf, type GuestConsole, type NodeConsole } from "./console.ts";
import { PROXMOX_PORT, ProxmoxError, type ConnectionOrigin, type ProxmoxTransport } from "./transport.ts";

export const GUEST_TYPES = ["vm", "lxc"] as const;
export type GuestType = (typeof GUEST_TYPES)[number];
export const GUEST_STATUSES = ["running", "stopped", "paused", "suspended", "unknown"] as const;
export type GuestStatus = (typeof GUEST_STATUSES)[number];

export interface ProxmoxNode {
  name: string;
  status: "online" | "offline" | "unknown";
  /** Used fraction of the CPU, 0 to 1. */
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  /** Root disk of the node. */
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  uptimeSeconds: number | null;
  /** Shell of the node (spec 0098). */
  console: NodeConsole;
}

export interface ProxmoxGuest {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  uptimeSeconds: number | null;
  tags: string[];
  template: boolean;
}

export interface GuestDisk {
  id: string;
  /** Volume (`storage:volume`) or path on the node. */
  source: string;
  storage: string | null;
  sizeBytes: number | null;
  cdrom: boolean;
  /** Path inside a container; null on a VM. */
  mountPoint: string | null;
}

export interface GuestNetwork {
  id: string;
  /** Interface name inside a container; null on a VM. */
  name: string | null;
  model: string | null;
  mac: string | null;
  bridge: string | null;
  vlan: number | null;
  /** Whether the card uses the firewall of Proxmox. */
  firewall: boolean;
  ip: string | null;
  /** IPv4 gateway of a container; null on a VM. */
  gateway: string | null;
  ip6: string | null;
}

/** Volume that belongs to the guest and is attached to nothing. */
export interface UnusedDisk {
  /** Position, such as `unused0`. */
  id: string;
  volume: string;
}

export const BOOT_KINDS = ["disk", "cdrom", "net", "usb", "pci"] as const;

/** Device that can be in the boot order of a VM. */
export interface BootDevice {
  /** Position, such as `scsi0`, `net0`, `usb0` or `hostpci0`. */
  id: string;
  kind: (typeof BOOT_KINDS)[number];
  /** Volume of a disk, media of a CD drive (`empty` without one), bridge of a card, or the device or mapping of the node on USB and PCI. */
  label: string;
}

/** A public key of cloud-init; one that cannot be read is `unknown`, without a fingerprint. */
export interface CloudInitKey {
  type: string;
  comment: string | null;
  /** `SHA256:...`, as `ssh-keygen -lf` shows it. */
  fingerprint: string | null;
  /** The public key as written, for a screen to edit the list, which is sent whole; null when it cannot be read. */
  key: string | null;
}

/** What cloud-init sets on one network card of the VM. */
export interface CloudInitNetwork {
  /** Card, such as `net0`. */
  net: string;
  bridge: string | null;
  /** False without `ipconfigN`: the system of the VM decides. */
  configured: boolean;
  /** `dhcp` or an address with its size. */
  ip: string | null;
  gateway: string | null;
  /** `auto`, `dhcp` or an address with its size. */
  ip6: string | null;
  gateway6: string | null;
}

export interface CloudInitDrive {
  /** Position, such as `ide2`. */
  id: string;
  volume: string;
  storage: string | null;
}

/** Cloud-init of a VM (spec 0097). The password never comes out: only whether there is one. */
export interface CloudInit {
  /** Null when the VM has none: the fields are kept, but do not reach its system. */
  drive: CloudInitDrive | null;
  user: string | null;
  passwordSet: boolean;
  sshKeys: CloudInitKey[];
  networks: CloudInitNetwork[];
  nameserver: string | null;
  searchdomain: string | null;
  /** Whether the packages are upgraded at the first start, which is the default. */
  upgrade: boolean;
  /** `citype`; null leaves it to Proxmox. */
  type: string | null;
  /** `cicustom`, files that replace the generated ones. */
  custom: string | null;
  /** Fields that changed after the last image; null when Proxmox does not tell. */
  pending: string[] | null;
  warning: string | null;
}

export interface ProxmoxGuestDetail extends ProxmoxGuest {
  os: string | null;
  onBoot: boolean;
  description: string | null;
  disks: GuestDisk[];
  /** Disk a VM starts from, which cannot be removed; null on a container or when it starts from something else. */
  bootDisk: string | null;
  /** Boot order of a VM, empty when Proxmox uses its default; null on a container. */
  bootOrder: string[] | null;
  /** What can be in the boot order: disks and CD drives, network cards, USB and PCI devices. Empty on a container. */
  bootDevices: BootDevice[];
  unusedDisks: UnusedDisk[];
  networks: GuestNetwork[];
  /** Null on a container. */
  cloudInit: CloudInit | null;
  /** Way to its console (spec 0098). */
  console: GuestConsole;
}

export interface ProxmoxStorage {
  name: string;
  node: string;
  type: string;
  content: string[];
  usedBytes: number | null;
  totalBytes: number | null;
  active: boolean;
  shared: boolean;
}

/* ----------------------------------------------------------------- Schemas */

// Proxmox is written in Perl: the same field may come as 8 or "8".
export const num = z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?(e[+-]?\d+)?$/i).transform(Number)]).nullish().transform((v) => v ?? null);
export const text = z.union([z.string(), z.number().transform(String)]).nullish().transform((v) => v ?? null);
export const flag = z.union([z.boolean(), z.number(), z.string()]).nullish().transform((v) => v === true || v === 1 || v === "1");

const usage = { cpu: num, maxcpu: num, mem: num, maxmem: num, disk: num, maxdisk: num, uptime: num };
const nodesSchema = z.array(z.object({ node: z.string(), status: text, ...usage }));
const guestsSchema = z.array(z.object({ vmid: z.coerce.number().int(), type: z.enum(["qemu", "lxc"]), node: z.string(), name: text, status: text, lock: text, tags: text, template: flag, ...usage }));
const storageSchema = z.array(z.object({ storage: text, node: z.string(), plugintype: text, content: text, disk: num, maxdisk: num, shared: flag, status: text }));
const addressesSchema = z.array(z.object({ type: text, name: text, ip: text, local: flag }));
const currentSchema = z.object({ status: text, qmpstatus: text, lock: text, cpus: num, ...usage });
export const configSchema = z.record(z.string(), z.unknown());

export async function read<S extends z.ZodType>(transport: ProxmoxTransport, schema: S, path: string, params?: Record<string, string>): Promise<z.output<S>> {
  const parsed = schema.safeParse(await transport.request("GET", path, params));
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  throw new ProxmoxError("unexpected-response", `Proxmox answered ${path} in an unexpected format${issue ? ` (${issue.path.join(".") || "body"}: ${issue.message})` : ""}.`, { path });
}

/* ----------------------------------------------------------- Normalization */

/** API path of a guest: `/nodes/<node>/<qemu|lxc>/<vmid>`. */
export function guestPath(guest: Pick<ProxmoxGuest, "node" | "type" | "vmid">): string {
  return `/nodes/${guest.node}/${guest.type === "vm" ? "qemu" : "lxc"}/${guest.vmid}`;
}

/**
 * State of a guest. `status/current` says `running` for a paused VM and keeps
 * the detail in `qmpstatus`; the cluster list already brings the detail. A
 * hibernated VM is stopped with the lock `suspended`.
 */
function guestStatus(raw: { status: string | null; qmpstatus?: string | null; lock: string | null }): GuestStatus {
  const { status, qmpstatus, lock } = raw;
  if (status === "stopped") return lock === "suspended" ? "suspended" : "stopped";
  const detail = status === "running" && qmpstatus ? qmpstatus : status;
  if (detail === "paused" || detail === "prelaunch") return "paused";
  if (detail === "suspended") return "suspended";
  return status === "running" ? "running" : "unknown";
}

const list = (value: string | null) => (value ?? "").split(/[;,\s]+/).filter(Boolean).sort();

/** `32G` → bytes; Proxmox sizes are powers of 1024. */
function sizeBytes(value: string | undefined): number | null {
  const m = value?.match(/^(\d+(?:\.\d+)?)([KMGT]?)$/i);
  return m ? Math.round(Number(m[1]) * 1024 ** " KMGT".indexOf(m[2]!.toUpperCase() || " ")) : null;
}

/** `local:disk-0,size=8G` → the first bare value and the `key=value` pairs. */
function properties(value: string): { first: string; pairs: Record<string, string> } {
  const pairs: Record<string, string> = {};
  let first = "";
  for (const part of value.split(",")) {
    const at = part.indexOf("=");
    if (at < 0) first ||= part;
    else pairs[part.slice(0, at)] = part.slice(at + 1);
  }
  return { first, pairs };
}

const DISK_KEY = /^(?:(?:ide|sata|scsi|virtio|mp)\d+|rootfs|efidisk0|tpmstate0)$/;
export const NIC_MODEL = /^(?:virtio|e1000|e1000e|e1000-.+|rtl8139|vmxnet3|ne2k_.+|pcnet|i8255.+)$/;

function configEntries(config: Record<string, unknown>, key: RegExp): Array<[string, string]> {
  return Object.entries(config).filter((e): e is [string, string] => key.test(e[0]) && typeof e[1] === "string").sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }));
}

export function disksOf(config: Record<string, unknown>, type: GuestType): GuestDisk[] {
  return configEntries(config, DISK_KEY).map(([id, value]) => {
    const { first, pairs } = properties(value);
    const source = first || pairs.file || pairs.volume || "";
    return {
      id,
      source,
      storage: !source.startsWith("/") && source.includes(":") ? source.slice(0, source.indexOf(":")) : null,
      sizeBytes: sizeBytes(pairs.size),
      cdrom: pairs.media === "cdrom",
      mountPoint: type === "lxc" ? (id === "rootfs" ? "/" : (pairs.mp ?? null)) : null,
    };
  });
}

/** `order=` of the option `boot`; undefined without one or in the old format. */
const orderText = ({ boot }: Record<string, unknown>) => (typeof boot === "string" ? boot.match(/(?:^|,)order=([^,]*)/)?.[1] : undefined);

/** Devices of the boot order; empty without one or in the old format, and null on a container. */
export function bootOrderOf(config: Record<string, unknown>, type: GuestType): string[] | null {
  return type === "vm" ? (orderText(config) ?? "").split(";").filter(Boolean) : null;
}

/** Disk a VM starts from; null when it starts from something else, and on a container. */
export function bootDiskOf(config: Record<string, unknown>, type: GuestType): string | null {
  if (type !== "vm") return null;
  const disks = disksOf(config, type).filter((d) => !d.cdrom).map((d) => d.id);
  const order = orderText(config);
  if (order !== undefined) return order.split(";").find((id) => disks.includes(id)) ?? null;
  // Before the boot order, `bootdisk` named it.
  return [config.bootdisk, "scsi0", "virtio0", "sata0", "ide0"].find((id): id is string => typeof id === "string" && disks.includes(id)) ?? null;
}

export function unusedDisksOf(config: Record<string, unknown>): UnusedDisk[] {
  return configEntries(config, /^unused\d+$/).map(([id, value]) => ({ id, volume: value.split(",")[0]! }));
}

export function networksOf(config: Record<string, unknown>): GuestNetwork[] {
  return configEntries(config, /^net\d+$/).map(([id, value]) => {
    const { pairs } = properties(value);
    const model = Object.keys(pairs).find((k) => NIC_MODEL.test(k));
    return {
      id,
      name: pairs.name ?? null,
      model: model ?? pairs.model ?? pairs.type ?? null,
      mac: (model ? pairs[model] : (pairs.macaddr ?? pairs.hwaddr)) ?? null,
      bridge: pairs.bridge ?? null,
      vlan: pairs.tag ? Number(pairs.tag) : null,
      firewall: pairs.firewall === "1",
      ip: pairs.ip ?? null,
      gateway: pairs.gw ?? null,
      ip6: pairs.ip6 ?? null,
    };
  });
}

/** Position that Proxmox can start from: the disks of the firmware and of the TPM are left out. */
const BOOT_DISK = /^(?:ide|sata|scsi|virtio)\d+$/;

/** Media of a CD drive; null on an empty one. */
export const mediaOf = (disk: GuestDisk | undefined) => (!disk || disk.source === "none" ? null : disk.source);

/** Devices that can be in the boot order of a VM; none on a container. */
export function bootDevicesOf(config: Record<string, unknown>, type: GuestType): BootDevice[] {
  if (type !== "vm") return [];
  const passed = (key: RegExp, kind: "usb" | "pci") => configEntries(config, key).map(([id, value]): BootDevice => {
    const { first, pairs } = properties(value);
    return { id, kind, label: first || pairs.host || pairs.mapping || "unknown" };
  });
  return [
    ...disksOf(config, type).filter((d) => BOOT_DISK.test(d.id)).map((d): BootDevice => (d.cdrom ? { id: d.id, kind: "cdrom", label: mediaOf(d) ?? "empty" } : { id: d.id, kind: "disk", label: d.source })),
    ...networksOf(config).map((n): BootDevice => ({ id: n.id, kind: "net", label: n.bridge ?? "no bridge" })),
    ...passed(/^usb\d+$/, "usb"),
    ...passed(/^hostpci\d+$/, "pci"),
  ];
}

/* -------------------------------------------------------------- Cloud-init */

/** The cloud-init drive, which Proxmox also writes as a CD. */
export const isCloudInit = (disk: GuestDisk) => /[:/]vm-\d+-cloudinit\b/.test(disk.source);

const SSH_KEY_TYPES = ["ssh-ed25519", "ssh-rsa", "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384", "ecdsa-sha2-nistp521", "sk-ssh-ed25519@openssh.com", "sk-ecdsa-sha2-nistp256@openssh.com"];

/** Reads `type base64 [comment]`; null when it is not a public key of SSH. */
export function parseSshKey(line: string): CloudInitKey | null {
  const [, type, data, comment] = line.trim().match(/^(\S+)\s+(\S+)(?:\s+(.+))?$/) ?? [];
  if (!type || !data || !SSH_KEY_TYPES.includes(type) || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null;
  const fingerprint = createHash("sha256").update(Buffer.from(data, "base64")).digest("base64").replace(/=+$/, "");
  return { type, comment: comment ?? null, fingerprint: `SHA256:${fingerprint}`, key: [type, data, comment].filter(Boolean).join(" ") };
}

/** Keys of `sshkeys`, one per line; Proxmox keeps them URL-encoded. */
export function sshKeyLines(config: Record<string, unknown>): string[] {
  const raw = typeof config.sshkeys === "string" ? config.sshkeys : "";
  let plain = raw;
  try {
    plain = decodeURIComponent(raw);
  } catch {
    // Not URL-encoded: it is read as it is.
  }
  return plain.split("\n").map((l) => l.trim()).filter(Boolean);
}

/** Configuration of cloud-init of one network card, from `ipconfigN`. */
export function ipConfigOf(config: Record<string, unknown>, net: string): Pick<CloudInitNetwork, "ip" | "gateway" | "ip6" | "gateway6"> {
  const value = config[net.replace("net", "ipconfig")];
  const { pairs } = properties(typeof value === "string" ? value : "");
  return { ip: pairs.ip ?? null, gateway: pairs.gw ?? null, ip6: pairs.ip6 ?? null, gateway6: pairs.gw6 ?? null };
}

export function cloudInitDriveOf(config: Record<string, unknown>): CloudInitDrive | null {
  const disk = disksOf(config, "vm").find(isCloudInit);
  return disk ? { id: disk.id, volume: disk.source, storage: disk.storage } : null;
}

/** The cloud-init of a configuration, without what is pending. */
export function cloudInitOf(config: Record<string, unknown>): CloudInit {
  const word = (key: string) => text.safeParse(config[key]).data?.trim() || null;
  return {
    drive: cloudInitDriveOf(config),
    user: word("ciuser"),
    passwordSet: word("cipassword") !== null,
    // The text of a line that is not a key is never shown: it may be anything.
    sshKeys: sshKeyLines(config).map((line) => parseSshKey(line) ?? { type: "unknown", comment: null, fingerprint: null, key: null }),
    networks: networksOf(config).map(({ id, bridge }) => ({ net: id, bridge, configured: word(id.replace("net", "ipconfig")) !== null, ...ipConfigOf(config, id) })),
    nameserver: word("nameserver"),
    searchdomain: word("searchdomain"),
    upgrade: config.ciupgrade === undefined || (flag.safeParse(config.ciupgrade).data ?? true),
    type: word("citype"),
    custom: word("cicustom"),
    pending: [],
    warning: null,
  };
}

const pendingSchema = z.array(z.object({ key: z.string(), pending: z.unknown().optional(), delete: flag }));
const PENDING_NAMES: Record<string, string> = { ciuser: "user", cipassword: "password", sshkeys: "sshKeys", ciupgrade: "upgrade", citype: "type", cicustom: "custom" };

/** Names of the fields that changed after the last image. The values are not read further: one may be the password. */
export async function readCloudInitPending(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<string[]> {
  const rows = await read(transport, pendingSchema, `${guestPath(guest)}/cloudinit`);
  const changed = rows.filter((r) => r.delete || (r.pending !== undefined && r.pending !== null));
  return [...new Set(changed.map(({ key }) => PENDING_NAMES[key] ?? key.replace(/^(?:ipconfig|net)(\d+)$/, "network:net$1")))];
}

/* ------------------------------------------------------------------- Reads */

export interface NodeAddress {
  name: string;
  ip: string | null;
  /** Whether it is the node that answered. */
  local: boolean;
}

/** Address of each node, as Proxmox resolves it. */
export async function listNodeAddresses(transport: ProxmoxTransport): Promise<NodeAddress[]> {
  const rows = await read(transport, addressesSchema, "/cluster/status");
  return rows.filter((r) => r.type === "node").map(({ name, ip, local }) => ({ name: name ?? "", ip, local }));
}

/**
 * Connection of the console of each node. An API connection has its address,
 * which serves every node; a local one has none, and one more read brings the
 * address of the nodes. Without the answer there is no address, never a failure.
 */
async function consoleOrigins(transport: ProxmoxTransport, connection = ""): Promise<(node: string) => ConnectionOrigin> {
  const { origin } = transport;
  if (!origin) return () => ({ name: connection, url: null, only: true });
  if (origin.url !== null) return () => origin;
  const addresses = await listNodeAddresses(transport).catch((): NodeAddress[] => []);
  return (node) => {
    const ip = addresses.find((a) => a.name === node)?.ip;
    return { ...origin, url: ip ? `https://${ip.includes(":") ? `[${ip}]` : ip}:${PROXMOX_PORT}` : null };
  };
}

type NodeReading = Omit<ProxmoxNode, "console">;

/** Nodes by name. A node that is not online has no usage. */
export async function listNodes(transport: ProxmoxTransport): Promise<ProxmoxNode[]> {
  const [nodes, originOf] = await Promise.all([readNodes(transport), consoleOrigins(transport)]);
  return nodes.map((n) => ({ ...n, console: nodeConsoleOf(originOf(n.name), n) }));
}

async function readNodes(transport: ProxmoxTransport): Promise<NodeReading[]> {
  const rows = await read(transport, nodesSchema, "/nodes");
  return rows.map((n): NodeReading => {
    const status = n.status === "online" || n.status === "offline" ? n.status : "unknown";
    const live = <T>(value: T) => (status === "online" ? value : null);
    return {
      name: n.node, status,
      cpu: live(n.cpu), cores: live(n.maxcpu),
      memUsedBytes: live(n.mem), memTotalBytes: live(n.maxmem),
      diskUsedBytes: live(n.disk), diskTotalBytes: live(n.maxdisk),
      uptimeSeconds: live(n.uptime),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

export interface GuestFilter {
  node?: string;
  type?: GuestType;
  status?: GuestStatus;
  tag?: string;
}

/** VMs and containers by vmid. The guests of an offline node are `unknown`, whatever the last state was. */
export async function listGuests(transport: ProxmoxTransport, filter: GuestFilter = {}): Promise<ProxmoxGuest[]> {
  const [rows, nodes] = await Promise.all([
    read(transport, guestsSchema, "/cluster/resources", { type: "vm" }),
    // Only refines the state: without the node list, the state of each row stays.
    readNodes(transport).catch((): NodeReading[] => []),
  ]);
  const offline = new Set(nodes.filter((n) => n.status === "offline").map((n) => n.name));
  return rows.map((g): ProxmoxGuest => {
    const status = offline.has(g.node) ? "unknown" : guestStatus(g);
    const live = <T>(value: T) => (status === "unknown" ? null : value);
    return {
      vmid: g.vmid, name: g.name ?? "", type: g.type === "qemu" ? "vm" : "lxc", node: g.node, status,
      cpu: live(g.cpu), cores: g.maxcpu,
      memUsedBytes: live(g.mem), memTotalBytes: g.maxmem,
      diskUsedBytes: live(g.disk), diskTotalBytes: g.maxdisk,
      uptimeSeconds: live(g.uptime),
      tags: list(g.tags), template: g.template,
    };
  }).filter((g) => (!filter.node || g.node === filter.node) && (!filter.type || g.type === filter.type) && (!filter.status || g.status === filter.status) && (!filter.tag || g.tags.includes(filter.tag)))
    .sort((a, b) => a.vmid - b.vmid);
}

/** Looks a guest up by vmid in the whole cluster; `connection` names it in the refusal. */
export async function findGuest(transport: ProxmoxTransport, connection: string, vmid: number): Promise<ProxmoxGuest> {
  const guest = (await listGuests(transport)).find((g) => g.vmid === vmid);
  if (!guest) throw new ProxmoxError("not-found", `No VM or container ${vmid} on connection "${connection}".`, { connection, vmid });
  return guest;
}

/** Refuses a guest whose node does not answer. */
export function requireReachable(guest: ProxmoxGuest): void {
  if (guest.status === "unknown") {
    throw new ProxmoxError("unreachable", `The state of ${guest.type} ${guest.vmid} is unknown: node ${guest.node} is offline or did not report it.`, { node: guest.node, vmid: guest.vmid });
  }
}

/** State right now, from the node of the guest: the cluster list may be seconds old. */
export async function currentStatus(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<GuestStatus> {
  return guestStatus(await read(transport, currentSchema, `${guestPath(guest)}/status/current`));
}

/** One guest with its live state and its configuration. */
export async function getGuest(transport: ProxmoxTransport, connection: string, vmid: number): Promise<ProxmoxGuestDetail> {
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const [current, config, originOf] = await Promise.all([
    read(transport, currentSchema, `${guestPath(guest)}/status/current`),
    read(transport, configSchema, `${guestPath(guest)}/config`),
    consoleOrigins(transport, connection),
  ]);
  const cloudInit = guest.type === "vm" ? cloudInitOf(config) : null;
  if (cloudInit?.drive) {
    // Only refines the detail: a failure here does not take it down.
    cloudInit.pending = await readCloudInitPending(transport, guest).catch((e: unknown) => {
      if (!(e instanceof ProxmoxError)) throw e;
      cloudInit.warning = `The pending changes of cloud-init could not be read (${e.kind}).`;
      return null;
    });
  }
  const word = (key: string) => text.safeParse(config[key]).data ?? null;
  const number = (key: string) => num.safeParse(config[key]).data ?? null;
  const cores = number("cores");
  const name = word(guest.type === "vm" ? "name" : "hostname") ?? guest.name;
  const status = guestStatus(current);
  return {
    ...guest,
    name,
    status,
    cpu: current.cpu ?? guest.cpu,
    cores: current.cpus ?? (cores === null ? guest.cores : cores * (number("sockets") ?? 1)),
    memUsedBytes: current.mem ?? guest.memUsedBytes,
    memTotalBytes: current.maxmem ?? guest.memTotalBytes,
    diskUsedBytes: current.disk ?? guest.diskUsedBytes,
    diskTotalBytes: current.maxdisk ?? guest.diskTotalBytes,
    uptimeSeconds: current.uptime ?? guest.uptimeSeconds,
    os: word("ostype"),
    onBoot: flag.safeParse(config.onboot).data ?? false,
    description: word("description"),
    disks: disksOf(config, guest.type),
    bootDisk: bootDiskOf(config, guest.type),
    bootOrder: bootOrderOf(config, guest.type),
    bootDevices: bootDevicesOf(config, guest.type),
    unusedDisks: unusedDisksOf(config),
    networks: networksOf(config),
    cloudInit,
    // Another kind of serial port is a device of the node, not a console.
    console: consoleOf(originOf(guest.node), { ...guest, name, status, serial: config.serial0 === "socket", cmode: word("cmode") }),
  };
}

/** Storage of each node, by node and name. */
export async function listStorage(transport: ProxmoxTransport, filter: { node?: string } = {}): Promise<ProxmoxStorage[]> {
  const rows = await read(transport, storageSchema, "/cluster/resources", { type: "storage" });
  return rows.filter((s) => !filter.node || s.node === filter.node).map((s): ProxmoxStorage => {
    const active = s.status === "available";
    return {
      name: s.storage ?? "", node: s.node, type: s.plugintype ?? "unknown", content: list(s.content),
      usedBytes: active ? s.disk : null, totalBytes: active ? s.maxdisk : null, active, shared: s.shared,
    };
  }).sort((a, b) => a.node.localeCompare(b.node, "en", { numeric: true }) || a.name.localeCompare(b.name, "en"));
}
