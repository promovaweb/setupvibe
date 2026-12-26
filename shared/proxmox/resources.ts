/**
 * Proxmox VE reads: nodes, VMs and containers, detail and storage (spec 0090,
 * FR-005 to FR-008).
 *
 * Each answer is checked with zod and turned into the types below, the ones
 * the CLI, the API, the MCP, the TUI and the web show. Proxmox calls the
 * guests `qemu` and `lxc`; here they are `vm` and `lxc`. Sizes are bytes and a
 * value Proxmox did not send is null, never zero.
 */
import { z } from "zod";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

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

/* ------------------------------------------------------------------- Reads */

/** Nodes by name. A node that is not online has no usage. */
export async function listNodes(transport: ProxmoxTransport): Promise<ProxmoxNode[]> {
  const rows = await read(transport, nodesSchema, "/nodes");
  return rows.map((n): ProxmoxNode => {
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
}

/** VMs and containers by vmid. The guests of an offline node are `unknown`, whatever the last state was. */
export async function listGuests(transport: ProxmoxTransport, filter: GuestFilter = {}): Promise<ProxmoxGuest[]> {
  const [rows, nodes] = await Promise.all([
    read(transport, guestsSchema, "/cluster/resources", { type: "vm" }),
    // Only refines the state: without the node list, the state of each row stays.
    listNodes(transport).catch((): ProxmoxNode[] => []),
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
  }).filter((g) => (!filter.node || g.node === filter.node) && (!filter.type || g.type === filter.type) && (!filter.status || g.status === filter.status))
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
  const [current, config] = await Promise.all([
    read(transport, currentSchema, `${guestPath(guest)}/status/current`),
    read(transport, configSchema, `${guestPath(guest)}/config`),
  ]);
  const word = (key: string) => text.safeParse(config[key]).data ?? null;
  const number = (key: string) => num.safeParse(config[key]).data ?? null;
  const cores = number("cores");
  return {
    ...guest,
    name: word(guest.type === "vm" ? "name" : "hostname") ?? guest.name,
    status: guestStatus(current),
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
