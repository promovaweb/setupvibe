/**
 * Physical disks of the Proxmox nodes (spec 0105): the list with use, health
 * and wear, the SMART of one, the pools over them (LVM groups, LVM-thin, ZFS
 * and directories), and what changes them: GPT, wipe, creation and removal of a
 * pool.
 *
 * Every write here may destroy data, so what is not known counts as in use:
 *
 * - the disk of the system is never written to, with any option: the one with
 *   a boot partition, and every disk of the volume group `pve`, of the ZFS pool
 *   `rpool` or of a pool that shares a disk with it;
 * - a GPT and a new pool only take disks without any use, and a wipe only takes
 *   one whose content has no owner;
 * - a pool with the disk of a machine is not removed;
 * - the run reads the disk again and refuses when it is not the one of the plan.
 *
 * Proxmox gives a wipe no permission of its own, so it takes it only from
 * root@pam itself and refuses every API token: it needs a local connection.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { formatBytes } from "../tailscale/status.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import type { InstantRequest } from "./backups.ts";
import { followAnswer, type FollowedTask } from "./images.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, disksOf, flag, guestPath, listGuests, listNodes, num, read, text, unusedDisksOf, type GuestStatus, type GuestType } from "./resources.ts";
import { clean, guestsHidden, HIDDEN_GUESTS, lacksPrivilege, listStorages, validStorageName, type StorageDefinition } from "./storage.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

export const DISK_POOL_KINDS = ["lvm", "lvmthin", "zfs", "directory"] as const;
export type DiskPoolKind = (typeof DISK_POOL_KINDS)[number];
export const ZFS_RAID_LEVELS = ["single", "mirror", "raid10", "raidz", "raidz2", "raidz3"] as const;
export type ZfsRaidLevel = (typeof ZFS_RAID_LEVELS)[number];
export const ZFS_COMPRESSIONS = ["on", "off", "lz4", "zstd", "gzip", "lzjb", "zle"] as const;
export type ZfsCompression = (typeof ZFS_COMPRESSIONS)[number];
export const DISK_FILESYSTEMS = ["ext4", "xfs"] as const;
export type DiskFilesystem = (typeof DISK_FILESYSTEMS)[number];

/** Limit of a task: to format a large disk takes minutes. */
export const DISK_TIMEOUT_MS = 600_000;
/** Wear from which a disk asks for attention, in percent. */
const WEAR_LIMIT = 90;

const AUDIT = "Sys.Audit on /";
const MODIFY = "Sys.Modify on /";
const ALLOCATE = "Datastore.Allocate on /storage";

const POOL_NAME: Record<DiskPoolKind, string> = { lvm: "volume group", lvmthin: "LVM-thin pool", zfs: "ZFS pool", directory: "directory" };
export const poolLabel = ({ kind, name }: { kind: DiskPoolKind; name: string }) => `${POOL_NAME[kind]} ${name}`;

/** Runs `work` with every message of Proxmox masked, and the privilege named when it is what is missing. */
async function guarded<T>(needs: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? clean(value) : value]));
    const named = e.kind === "forbidden" && !e.message.includes("This needs the privilege") ? ` This needs the privilege ${needs}.` : "";
    throw new ProxmoxError(e.kind, `${clean(e.message)}${named}`, details);
  }
}

const readAudit = <S extends z.ZodType>(transport: ProxmoxTransport, schema: S, path: string, params?: Record<string, string>) => guarded(AUDIT, () => read(transport, schema, path, params));
const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const sentences = (parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;

/* ------------------------------------------------------------------- Types */

/** What tells one disk from another. */
export interface DiskIdentity {
  /** Such as `/dev/sda`; it may be of another disk after a restart. */
  path: string;
  model: string | null;
  serial: string | null;
  wwn: string | null;
  sizeBytes: number | null;
}

export interface DiskPartition {
  path: string;
  sizeBytes: number | null;
  /** As Proxmox tells it, such as `EFI`, `LVM` or `ext4`; null when it tells none. */
  used: string | null;
  mounted: boolean;
}

export interface DiskInfo extends DiskIdentity {
  node: string;
  vendor: string | null;
  type: "hdd" | "ssd" | "nvme" | "usb" | "unknown";
  /** Path by which the disk is the same after a restart. */
  byId: string | null;
  /** What Proxmox says of the disk and of its partitions; null without any use. */
  used: string | null;
  /** Without use, partitions, mount or owner: what a GPT and a new pool take. */
  unused: boolean;
  /** Of the system of the node: nothing here writes to it. */
  system: boolean;
  gpt: boolean;
  mounted: boolean;
  /** Pool of LVM or ZFS it is part of. */
  pool: { kind: DiskPoolKind; name: string } | null;
  partitions: DiskPartition[];
  /** As Proxmox writes it, such as `PASSED`; null when the disk does not report it. */
  health: string | null;
  healthy: boolean | null;
  /** Percent of its life already used, from 0 on a new one; null when it does not report it. */
  wearoutUsedPercent: number | null;
  attention: Array<"health" | "wearout">;
}

export interface NodesRead {
  offlineNodes: string[];
  /** Nodes that are online and did not answer. */
  nodesNotRead: string[];
}

export interface DiskList extends NodesRead {
  disks: DiskInfo[];
  /** Nodes where SMART took too long: their disks come without health and wear. */
  healthNotRead: string[];
}

export interface SmartAttribute {
  id: number | null;
  name: string;
  value: number | null;
  worst: number | null;
  threshold: number | null;
  /** When it failed, as SMART tells it; null when it did not. */
  failed: string | null;
  raw: string | null;
  flags: string | null;
}

export interface DiskSmart {
  /** False on a disk that reports nothing. */
  available: boolean;
  health: string | null;
  healthy: boolean | null;
  /** `ata` brings attributes and `text`, of NVMe and SAS, the text. */
  type: string | null;
  attributes: SmartAttribute[];
  text: string | null;
  /** Why it could not be read. */
  reason: string | null;
}

export interface DiskDetail extends DiskInfo {
  smart: DiskSmart;
}

export interface ZfsDevice {
  name: string;
  state: string | null;
  read: number | null;
  write: number | null;
  checksum: number | null;
  message: string | null;
  children: ZfsDevice[];
}

export interface ZfsDetail {
  state: string | null;
  status: string | null;
  action: string | null;
  /** Last check or repair. */
  scan: string | null;
  errors: string | null;
  devices: ZfsDevice[];
}

export interface PoolStorage {
  name: string;
  type: string;
  enabled: boolean;
}

export interface DiskPool {
  node: string;
  kind: DiskPoolKind;
  name: string;
  /** Group of an LVM-thin pool; null on the others. */
  volumeGroup: string | null;
  sizeBytes: number | null;
  freeBytes: number | null;
  disks: DiskIdentity[];
  /** Proxmox does not tell the disk of a directory: this one is the only that can be. */
  disksInferred: boolean;
  /** Only ZFS has it. */
  health: string | null;
  healthy: boolean | null;
  mountPoint: string | null;
  filesystem: string | null;
  /** Logical volumes of a group. */
  logicalVolumes: number | null;
  system: boolean;
  /** Storages of Proxmox over it; null when they could not be read. */
  storages: PoolStorage[] | null;
}

export interface DiskPoolDetail extends DiskPool {
  /** Null on the other kinds. */
  zfs: ZfsDetail | null;
}

export interface DiskPoolList extends NodesRead {
  pools: DiskPool[];
  /** What could not be read, in sentences. */
  notes: string[];
}

/* ----------------------------------------------------------------- Schemas */

/** `N/A` is no number. */
const numberOrNull = z.unknown().optional().transform((v) => num.safeParse(v).data ?? null);
const disksSchema = z.array(z.object({
  devpath: z.string(), parent: text, model: text, vendor: text, serial: text, wwn: text, size: num, type: text, used: text, gpt: flag, health: text,
  wearout: numberOrNull, mounted: flag, by_id_link: text, osdid: num, "osdid-list": z.array(num).nullish(), journals: num, db: num, wal: num,
}));
const smartSchema = z.object({
  health: text, type: text, text,
  attributes: z.array(z.object({ id: text, name: text, value: numberOrNull, worst: numberOrNull, threshold: numberOrNull, fail: text, raw: text, flags: text })).nullish(),
});
const groupsSchema = z.object({ children: z.array(z.object({ name: z.string(), size: num, free: num, lvcount: num, children: z.array(z.object({ name: z.string() })).nullish() })).nullish() });
const thinSchema = z.array(z.object({ lv: z.string(), vg: z.string(), lv_size: num, used: num }));
const zpoolsSchema = z.array(z.object({ name: z.string(), size: num, free: num, health: text }));
interface RawDevice { name?: string | null; state?: string | null; read: number | null; write: number | null; cksum: number | null; msg?: string | null; children?: RawDevice[] | null }
const deviceSchema: z.ZodType<RawDevice, unknown> = z.lazy(() => z.object({ name: text, state: text, read: num, write: num, cksum: num, msg: text, children: z.array(deviceSchema).nullish() }));
const zpoolSchema = z.object({ state: text, status: text, action: text, scan: text, errors: text, children: z.array(deviceSchema).nullish() });
const directoriesSchema = z.array(z.object({ path: z.string(), device: text, type: text }));
const volumesSchema = z.array(z.object({ volid: z.string(), content: text, vmid: num }));

type RawDisk = z.output<typeof disksSchema>[number];

/* ------------------------------------------------------------- Disks: read */

const known = (value: string | null) => (value === null || !value.trim() || value === "unknown" ? null : value.trim());
const healthOf = (value: string | null) => (value === null || value.toUpperCase() === "UNKNOWN" ? null : value);
const isHealthy = (health: string | null) => (health === null ? null : /^(?:PASSED|OK)$/i.test(health));
const cephOf = (d: RawDisk) => {
  const osds = [...new Set([d.osdid ?? -1, ...(d["osdid-list"] ?? [])])].filter((id): id is number => id !== null && id >= 0);
  if (osds.length) return `Ceph OSD ${osds.join(", ")}`;
  return d.journals || d.db || d.wal ? "Ceph journal" : null;
};
const useOf = (d: RawDisk) => cephOf(d) ?? known(d.used);

export const diskLabel = (d: DiskIdentity) => `${d.path} (${d.model ?? "unknown model"}, serial ${d.serial ?? "unknown"}, ${d.sizeBytes === null ? "unknown size" : formatBytes(d.sizeBytes)})`;

const identityOf = ({ path, model, serial, wwn, sizeBytes }: DiskIdentity): DiskIdentity => ({ path, model, serial, wwn, sizeBytes });

/** Disk a device name belongs to: its path, one of its partitions, or a name of `/dev/disk/by-id`. */
function diskOf<D extends Pick<DiskInfo, "path" | "serial" | "wwn" | "byId" | "partitions">>(disks: D[], name: string): D | undefined {
  const path = name.startsWith("/") ? name : `/dev/${name}`;
  const direct = disks.find((d) => d.path === path || d.byId === path || d.partitions.some((p) => p.path === path) || (d.byId !== null && path.startsWith(`${d.byId}-part`)));
  if (direct || !path.startsWith("/dev/disk/by-id/")) return direct;
  const id = path.slice("/dev/disk/by-id/".length).replace(/-part\d+$/, "");
  // Such a name ends with the serial or is the WWN; two disks that fit are none.
  const fits = disks.filter((d) => (d.serial !== null && d.serial.length > 3 && id.endsWith(d.serial.replace(/\s+/g, "_"))) || (d.wwn !== null && id.endsWith(d.wwn)));
  return fits.length === 1 ? fits[0] : undefined;
}

interface Group { name: string; size: number | null; free: number | null; lvcount: number | null; devices: string[] }
interface Zpool { name: string; size: number | null; free: number | null; health: string | null; devices: string[]; detail: ZfsDetail | null }

/** The disks of one node with who owns them. */
interface Inventory {
  node: string;
  disks: DiskInfo[];
  groups: Group[];
  zpools: Zpool[];
  /** Whether every group, and every ZFS pool, was read and all its disks are known: only then a disk outside them has no owner. */
  complete: { lvm: boolean; zfs: boolean };
  healthRead: boolean;
  notes: string[];
}

const deviceOf = (d: RawDevice): ZfsDevice => ({ name: d.name ?? "", state: d.state ?? null, read: d.read, write: d.write, checksum: d.cksum, message: d.msg || null, children: (d.children ?? []).map(deviceOf) });
const leavesOf = (devices: ZfsDevice[]): string[] => devices.flatMap((d) => (d.children.length ? leavesOf(d.children) : [d.name]));

/** Reads what only refines the answer: a refusal goes on, and another failure becomes a note. */
async function optional<T>(what: string, node: string, notes: string[], work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind === "forbidden") throw e;
    // A node without the programs of ZFS has no pool of it.
    if (/not installed/i.test(e.message)) return null;
    notes.push(`The ${what} of ${node} could not be read: ${e.message}`);
    return null;
  }
}

/** The disks as Proxmox lists them; when SMART takes too long, once more without it. */
async function readRaw(transport: ProxmoxTransport, node: string, smart: boolean): Promise<{ rows: RawDisk[]; healthRead: boolean }> {
  const list = (more: Record<string, string>) => readAudit(transport, disksSchema, `/nodes/${node}/disks/list`, { "include-partitions": "1", ...more });
  if (smart) {
    try {
      return { rows: await list({}), healthRead: true };
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
    }
  }
  return { rows: await list({ skipsmart: "1" }), healthRead: false };
}

async function readZpools(transport: ProxmoxTransport, node: string, notes: string[]): Promise<Zpool[] | null> {
  const rows = await optional("ZFS pools", node, notes, () => readAudit(transport, zpoolsSchema, `/nodes/${node}/disks/zfs`));
  return rows && Promise.all(rows.map(async (row): Promise<Zpool> => {
    const raw = await optional(`ZFS pool ${row.name}`, node, notes, () => readAudit(transport, zpoolSchema, `/nodes/${node}/disks/zfs/${row.name}`));
    const devices = (raw?.children ?? []).map(deviceOf);
    return { ...row, devices: leavesOf(devices), detail: raw && { state: raw.state, status: raw.status, action: raw.action, scan: raw.scan, errors: raw.errors, devices } };
  }));
}

const SYSTEM_GROUP = "pve";
const SYSTEM_ZPOOL = "rpool";
const BOOT_USES = ["BIOS boot", "EFI"];

async function readInventory(transport: ProxmoxTransport, node: string, { smart = false }: { smart?: boolean } = {}): Promise<Inventory> {
  const notes: string[] = [];
  const [{ rows, healthRead }, groupRows, zpoolRows] = await Promise.all([
    readRaw(transport, node, smart),
    optional("LVM groups", node, notes, () => readAudit(transport, groupsSchema, `/nodes/${node}/disks/lvm`)),
    readZpools(transport, node, notes),
  ]);
  const groups = (groupRows?.children ?? []).map((g): Group => ({ name: g.name, size: g.size, free: g.free, lvcount: g.lvcount, devices: (g.children ?? []).map((c) => c.name) }));
  const zpools = zpoolRows ?? [];

  const disks = rows.filter((r) => r.parent === null).map((r): DiskInfo => {
    const own = rows.filter((p) => p.parent === r.devpath);
    const partitions = own.map((p): DiskPartition => ({ path: p.devpath, sizeBytes: p.size, used: useOf(p), mounted: p.mounted })).sort((a, b) => byName(a.path, b.path));
    const mounted = r.mounted || partitions.some((p) => p.mounted);
    // With partitions, Proxmox only says `partitions` of the disk.
    const uses = new Set([useOf(r), ...partitions.map((p) => p.used)].filter((u): u is string => u !== null));
    if (uses.size > 1) uses.delete("partitions");
    const health = healthRead ? healthOf(r.health) : null;
    const wear = !healthRead || r.wearout === null ? null : Math.round((100 - r.wearout) * 100) / 100;
    const healthy = isHealthy(health);
    const type = (["hdd", "ssd", "nvme", "usb"] as const).find((t) => t === r.type) ?? "unknown";
    return {
      node, path: r.devpath, model: known(r.model), vendor: known(r.vendor), serial: known(r.serial), wwn: known(r.wwn), sizeBytes: r.size, type, byId: known(r.by_id_link),
      used: [...uses].join(", ") || (partitions.length ? "partitions" : mounted ? "mounted" : null), unused: false, system: false, gpt: r.gpt, mounted, pool: null, partitions,
      health, healthy, wearoutUsedPercent: wear,
      attention: [...(healthy === false ? ["health" as const] : []), ...(wear !== null && wear >= WEAR_LIMIT ? ["wearout" as const] : [])],
    };
  }).sort((a, b) => byName(a.path, b.path));

  const owners = [...groups.map((g) => ({ kind: "lvm" as const, ...g })), ...zpools.map((z) => ({ kind: "zfs" as const, ...z }))].map((owner) => ({ ...owner, found: owner.devices.map((d) => diskOf(disks, d)) }));
  for (const { kind, name, found } of owners) for (const disk of found) if (disk) disk.pool ??= { kind, name };

  for (const disk of disks) disk.system = disk.partitions.some((p) => BOOT_USES.includes(p.used ?? ""));
  for (const { kind, name, found } of owners) {
    if (name === (kind === "lvm" ? SYSTEM_GROUP : SYSTEM_ZPOOL) || found.some((d) => d?.system)) for (const disk of found) if (disk) disk.system = true;
  }
  // Proxmox does not tell where a disk is mounted: when none is known to be of the system, any mounted one may be it.
  if (!disks.some((d) => d.system)) for (const disk of disks) disk.system = disk.mounted;
  for (const disk of disks) disk.unused = disk.used === null && !disk.partitions.length && !disk.mounted && !disk.system && disk.pool === null;

  const complete = (kind: "lvm" | "zfs", wasRead: boolean) => wasRead && owners.filter((o) => o.kind === kind).every((o) => o.found.length > 0 && o.found.every(Boolean));
  return { node, disks, groups, zpools, complete: { lvm: complete("lvm", groupRows !== null), zfs: complete("zfs", zpoolRows !== null) && zpools.every((z) => z.detail) }, healthRead, notes };
}

/** Runs a read on one node, or on every one that is online, where one that fails is only told. */
async function onNodes<T>(transport: ProxmoxTransport, node: string | undefined, work: (node: string) => Promise<T>): Promise<NodesRead & { answers: T[] }> {
  const nodes = await guarded(AUDIT, () => listNodes(transport));
  if (node !== undefined) {
    const found = nodes.find((n) => n.name === node);
    if (!found) throw unknownNode(node, nodes);
    if (found.status === "offline") throw offlineError(node);
    return { answers: [await work(node)], offlineNodes: [], nodesNotRead: [] };
  }
  const nodesNotRead: string[] = [];
  const answers = await Promise.all(nodes.filter((n) => n.status === "online").map(async (n) => {
    try {
      return [await work(n.name)];
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind === "forbidden" || e.kind === "unauthorized") throw e;
      nodesNotRead.push(n.name);
      return [];
    }
  }));
  return { answers: answers.flat(), offlineNodes: nodes.filter((n) => n.status !== "online").map((n) => n.name), nodesNotRead: nodesNotRead.sort(byName) };
}

/** Physical disks of one node or of every one that is online. */
export async function listDisks(transport: ProxmoxTransport, { node, unused = false }: { node?: string; unused?: boolean } = {}): Promise<DiskList> {
  const { answers, ...nodes } = await onNodes(transport, node, (n) => readInventory(transport, n, { smart: true }));
  return { disks: answers.flatMap((a) => a.disks).filter((d) => !unused || d.unused), ...nodes, healthNotRead: answers.filter((a) => !a.healthRead).map((a) => a.node) };
}

/** Node of an action on a disk: the only one there is, or the one that was named. */
async function nodeOf(transport: ProxmoxTransport, node: string | undefined): Promise<string> {
  const nodes = await guarded(AUDIT, () => listNodes(transport));
  if (node === undefined && nodes.length > 1) throw error.usage(`Choose the node with --node: ${nodes.map((n) => n.name).join(", ")}. The same path is another disk on each one.`, { option: "--node" });
  const found = node === undefined ? nodes[0] : nodes.find((n) => n.name === node);
  if (!found) throw unknownNode(node ?? "", nodes);
  if (found.status === "offline") throw offlineError(found.name);
  return found.name;
}

/** The path Proxmox takes; `/dev/disk/by-id` and the like are not one. */
function checkPath(path: string, where: Record<string, string>): void {
  if (!/^\/dev\/[a-z0-9]+$/i.test(path)) throw error.usage(`Invalid disk "${path}": it starts with /dev/, such as /dev/sda, as \`proxmox disk list\` shows it.`, where);
}

function requireDisk({ node, disks }: Inventory, path: string, where: Record<string, string>): DiskInfo {
  const disk = disks.find((d) => d.path === path);
  if (disk) return disk;
  const parent = disks.find((d) => d.partitions.some((p) => p.path === path));
  if (parent) throw error.usage(`${path} is a partition of ${parent.path}: use the whole disk.`, where);
  throw new ProxmoxError("not-found", `No disk "${path}" on ${node}. Existing: ${disks.map((d) => d.path).join(", ") || "none"}.`, { node, disk: path });
}

async function readSmart(transport: ProxmoxTransport, node: string, path: string): Promise<DiskSmart> {
  const none: DiskSmart = { available: false, health: null, healthy: null, type: null, attributes: [], text: null, reason: null };
  try {
    const raw = await readAudit(transport, smartSchema, `/nodes/${node}/disks/smart`, { disk: path });
    const health = healthOf(raw.health);
    const attributes = (raw.attributes ?? []).map((a): SmartAttribute => ({
      id: a.id === null || !/^\s*\d+\s*$/.test(a.id) ? null : Number(a.id), name: a.name ?? "", value: a.value, worst: a.worst, threshold: a.threshold,
      failed: a.fail === null || /^\s*-?\s*$/.test(a.fail) ? null : a.fail.trim(), raw: a.raw, flags: a.flags,
    }));
    const body = raw.text?.trim() ? raw.text : null;
    return { available: health !== null || attributes.length > 0 || body !== null, health, healthy: isHealthy(health), type: raw.type, attributes, text: body, reason: null };
  } catch (e) {
    // Proxmox fails on a disk without SMART: the disk is still there to show.
    if (!(e instanceof ProxmoxError) || e.kind === "forbidden" || e.kind === "unauthorized") throw e;
    return { ...none, reason: e.message };
  }
}

/** One disk with its partitions and its SMART. */
export async function readDisk(transport: ProxmoxTransport, { node: asked, path }: { node?: string; path: string }): Promise<DiskDetail> {
  const where = { argument: "disk" };
  checkPath(path, where);
  const node = await nodeOf(transport, asked);
  const disk = requireDisk(await readInventory(transport, node, { smart: true }), path, where);
  return { ...disk, smart: await readSmart(transport, node, path) };
}

/* ------------------------------------------------------------- Pools: read */

const below = (path: string | null | undefined, root: string) => path === root || !!path?.startsWith(`${root}/`);

/** Whether a storage of Proxmox keeps its volumes in the pool. */
function isOver({ type, fields }: StorageDefinition, pool: Pick<DiskPool, "kind" | "name" | "volumeGroup" | "mountPoint">): boolean {
  switch (pool.kind) {
    case "lvm": return (type === "lvm" || type === "lvmthin") && fields.vgname === pool.name;
    case "lvmthin": return type === "lvmthin" && fields.vgname === pool.volumeGroup && fields.thinpool === pool.name;
    // ZFS mounts a pool on /<name>, unless told otherwise.
    case "zfs": return (type === "zfspool" && below(fields.pool, pool.name)) || below(fields.path, `/${pool.name}`);
    case "directory": return pool.mountPoint !== null && below(fields.path, pool.mountPoint);
  }
}

/** Pools of one node; `storages` are the ones of Proxmox, null when they could not be read. */
async function readPools(transport: ProxmoxTransport, node: string, storages: StorageDefinition[] | null): Promise<{ inventory: Inventory; pools: DiskPoolDetail[]; notes: string[] }> {
  const notes: string[] = [];
  const [inventory, thin, directories] = await Promise.all([
    readInventory(transport, node),
    optional("LVM-thin pools", node, notes, () => readAudit(transport, thinSchema, `/nodes/${node}/disks/lvmthin`)),
    optional("directories", node, notes, () => readAudit(transport, directoriesSchema, `/nodes/${node}/disks/directory`)),
  ]);
  const { disks, groups, zpools } = inventory;
  const disksFrom = (devices: string[]) => {
    const found = devices.map((name): DiskIdentity => {
      const disk = diskOf(disks, name);
      return disk ? identityOf(disk) : { path: name, model: null, serial: null, wwn: null, sizeBytes: null };
    });
    return [...new Map(found.map((d) => [d.path, d])).values()].sort((a, b) => byName(a.path, b.path));
  };
  const poolOf = (kind: DiskPoolKind, name: string, more: Partial<DiskPoolDetail>): DiskPoolDetail => {
    const pool: DiskPoolDetail = {
      node, kind, name, volumeGroup: null, sizeBytes: null, freeBytes: null, disks: [], disksInferred: false, health: null, healthy: null, mountPoint: null, filesystem: null,
      logicalVolumes: null, system: false, storages: null, zfs: null, ...more,
    };
    pool.system = name === SYSTEM_ZPOOL && kind === "zfs" || (kind === "lvm" ? name : pool.volumeGroup) === SYSTEM_GROUP || pool.disks.some((d) => disks.find((i) => i.path === d.path)?.system);
    const over = storages?.filter((s) => (s.nodes === null || s.nodes.includes(node)) && isOver(s, pool));
    pool.storages = over ? over.map((s) => ({ name: s.name, type: s.rawType, enabled: s.enabled })) : null;
    if (kind === "directory") {
      const use = over?.flatMap((s) => s.usage).find((u) => u.node === node && u.active);
      Object.assign(pool, { sizeBytes: use?.total ?? null, freeBytes: use?.available ?? null });
    }
    return pool;
  };
  const free = (size: number | null, used: number | null) => (size === null || used === null ? null : size - used);
  /** Disk of a directory: Proxmox names its file system, so it is only known when one alone fits. */
  const diskOfDirectory = (type: string | null) => {
    const fits = disks.filter((d) => !d.system && d.pool === null && (d.partitions.length ? d.partitions : [d]).some((p) => p.mounted && p.used === type));
    return fits.length === 1 && directories?.filter((d) => d.type === type).length === 1 ? fits.map(identityOf) : [];
  };
  const pools = [
    ...groups.map((g) => poolOf("lvm", g.name, { sizeBytes: g.size, freeBytes: g.free, logicalVolumes: g.lvcount, disks: disksFrom(g.devices) })),
    ...(thin ?? []).map((t) => poolOf("lvmthin", t.lv, { volumeGroup: t.vg, sizeBytes: t.lv_size, freeBytes: free(t.lv_size, t.used), disks: disksFrom(groups.find((g) => g.name === t.vg)?.devices ?? []) })),
    ...zpools.map((z) => poolOf("zfs", z.name, { sizeBytes: z.size, freeBytes: z.free, health: z.health, healthy: z.health === null ? null : z.health === "ONLINE", disks: disksFrom(z.devices), zfs: z.detail })),
    ...(directories ?? []).map((d) => {
      const own = diskOfDirectory(d.type);
      return poolOf("directory", d.path.split("/").at(-1) ?? d.path, { mountPoint: d.path, filesystem: d.type, disks: own, disksInferred: own.length > 0 });
    }),
  ];
  const order = (p: DiskPool) => DISK_POOL_KINDS.indexOf(p.kind);
  pools.sort((a, b) => order(a) - order(b) || byName(a.name, b.name) || byName(a.volumeGroup ?? "", b.volumeGroup ?? ""));
  return { inventory, pools, notes: [...inventory.notes, ...notes] };
}

async function readAllPools(transport: ProxmoxTransport, node: string | undefined): Promise<NodesRead & { pools: DiskPoolDetail[]; notes: string[] }> {
  const notes: string[] = [];
  const storages = await listStorages(transport, {}).then((l) => l.storages, (e: unknown) => {
    if (!(e instanceof ProxmoxError)) throw e;
    notes.push(e.kind === "forbidden" ? "The storages of Proxmox over the pools could not be read: that needs the privilege Datastore.Audit on /storage." : `The storages of Proxmox over the pools could not be read: ${e.message}`);
    return null;
  });
  const { answers, ...nodes } = await onNodes(transport, node, (n) => readPools(transport, n, storages));
  return { ...nodes, pools: answers.flatMap((a) => a.pools), notes: [...notes, ...answers.flatMap((a) => a.notes)] };
}

/** Pools over the disks, of one node or of every one that is online. */
export async function listDiskPools(transport: ProxmoxTransport, { node, kind }: { node?: string; kind?: DiskPoolKind } = {}): Promise<DiskPoolList> {
  const { pools, ...rest } = await readAllPools(transport, node);
  return { ...rest, pools: pools.filter((p) => kind === undefined || p.kind === kind).map(({ zfs: _, ...pool }) => pool) };
}

export interface PoolChoice {
  node?: string;
  name: string;
  kind?: DiskPoolKind;
  volumeGroup?: string;
}

/** The one pool the options name. */
function requirePool(pools: DiskPoolDetail[], { name, kind, volumeGroup }: PoolChoice, notRead: string[] = []): DiskPoolDetail {
  if (volumeGroup !== undefined && kind !== undefined && kind !== "lvmthin") throw error.usage("--volume-group only goes with --kind lvmthin.", { option: "--volume-group" });
  const ofKind = pools.filter((p) => (kind === undefined || p.kind === kind) && (volumeGroup === undefined || p.volumeGroup === volumeGroup));
  const found = ofKind.filter((p) => p.name === name);
  if (!found.length) throw new ProxmoxError("not-found", `No pool "${name}"${kind ? ` of the kind ${kind}` : ""}. Existing: ${ofKind.map((p) => `${p.name} (${p.kind}, ${p.node})`).join(", ") || "none"}.${notRead.length ? ` Not read: ${notRead.join(", ")}.` : ""}`, { pool: name });
  const several = (key: (p: DiskPoolDetail) => string) => [...new Set(found.map(key))];
  const kinds = several((p) => p.kind);
  if (kinds.length > 1) throw error.usage(`More than one pool has the name ${name}. Choose one with --kind: ${kinds.join(", ")}.`, { option: "--kind" });
  const nodes = several((p) => p.node);
  if (nodes.length > 1) throw error.usage(`More than one node has the pool ${name}. Choose one with --node: ${nodes.join(", ")}.`, { option: "--node" });
  if (found.length > 1) throw error.usage(`More than one volume group has the pool ${name}. Choose one with --volume-group: ${several((p) => p.volumeGroup ?? "").join(", ")}.`, { option: "--volume-group" });
  return found[0]!;
}

/** One pool; of ZFS, also its state and its tree of devices. */
export async function readDiskPool(transport: ProxmoxTransport, choice: PoolChoice): Promise<{ pool: DiskPoolDetail; notes: string[] }> {
  const { pools, notes, offlineNodes, nodesNotRead } = await readAllPools(transport, choice.node);
  return { pool: requirePool(pools, choice, [...offlineNodes, ...nodesNotRead]), notes };
}

/* ------------------------------------------------------------- Protections */

export interface DiskGuest {
  vmid: number;
  name: string;
  type: GuestType;
  status: GuestStatus;
}

const guestText = (guests: DiskGuest[]) => guests.map((g) => `${g.type} ${g.vmid} (${g.name || "no name"})`).join(", ");

/** Machines that name a volume or a path `uses` accepts, also in a detached disk. */
async function machinesWith(transport: ProxmoxTransport, node: string, uses: (source: string) => boolean): Promise<{ all: DiskGuest[]; found: DiskGuest[]; notRead: number[] }> {
  const all = (await guarded("VM.Audit on /vms", () => listGuests(transport))).filter((g) => g.node === node);
  const found: DiskGuest[] = [];
  const notRead: number[] = [];
  const brief = all.map(({ vmid, name, type, status }) => ({ vmid, name, type, status }));
  await Promise.all(all.map(async (guest, i) => {
    try {
      const config = await read(transport, configSchema, `${guestPath(guest)}/config`);
      if ([...disksOf(config, guest.type).map((d) => d.source), ...unusedDisksOf(config).map((d) => d.volume)].some(uses)) found.push(brief[i]!);
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      notRead.push(guest.vmid);
    }
  }));
  return { all: brief, found, notRead: notRead.sort((a, b) => a - b) };
}

const refuseSystem = (d: DiskInfo, where: Record<string, string>) => {
  if (d.system) throw error.usage(`${diskLabel(d)} is a disk of the system of ${d.node}: SetupVibe never writes to it, with any option.`, where);
};

/** Refuses a disk that has, or may have, anything in it. */
function requireUnused(disk: DiskInfo, where: Record<string, string>): void {
  refuseSystem(disk, where);
  if (!disk.unused) throw error.usage(`${diskLabel(disk)} is in use: ${disk.pool ? `${poolLabel(disk.pool)}, ` : ""}${disk.used ?? "not known by what"}. Only a disk without any use is taken; what an old one left goes with \`proxmox disk wipe\`.`, where);
}

/** Refuses a disk that is given whole to a machine, which Proxmox itself does not tell. Returns the warning of what cannot be known. */
async function requireNoMachine(transport: ProxmoxTransport, node: string, disks: DiskInfo[], where: Record<string, string>): Promise<string | null> {
  const [{ found, notRead }, hidden] = await Promise.all([machinesWith(transport, node, (source) => source.startsWith("/dev/") && diskOf(disks, source) !== undefined), guestsHidden(transport)]);
  const names = disks.map((d) => d.path).join(", ");
  if (found.length) throw error.usage(`${names}: given whole to ${guestText(found)}. Take the disk from the machine first.`, { ...where, vmids: found.map((g) => g.vmid) });
  if (notRead.length) throw error.usage(`${names}: the configuration of ${notRead.join(", ")} could not be read, and may have the disk. Try again when it can.`, { ...where, vmids: notRead });
  return hidden ? "This token does not see every machine (it has no VM.Audit on /vms), so a disk given whole to one cannot be told." : null;
}

/** File systems an old use leaves. Btrfs is out: of its disks, only one is seen as mounted. */
const LEFTOVERS = ["ext2", "ext3", "ext4", "xfs", "vfat", "exfat", "ntfs", "iso9660"];

/** Refuses the wipe of a disk whose content has, or may have, an owner. */
function requireOwnerless({ complete }: Inventory, disk: DiskInfo, where: Record<string, string>): void {
  refuseSystem(disk, where);
  const refuse = (why: string) => error.usage(`${diskLabel(disk)} is not wiped: ${why}.`, where);
  if (disk.pool) throw refuse(`it is in the ${poolLabel(disk.pool)}. Remove the pool first, with \`proxmox disk pool remove\``);
  const parts = disk.partitions.length ? disk.partitions : [disk];
  for (const { path, used, mounted } of parts) {
    if (used?.startsWith("Ceph")) throw refuse(`${path} is in use by ${used}. Destroy the OSD first, in the web interface of Proxmox`);
    if (mounted) throw refuse(`${path} is mounted. Remove its directory with \`proxmox disk pool remove\`, or unmount it on the node`);
    if (used === null || LEFTOVERS.includes(used)) continue;
    if (["LVM", "LVM2_member"].includes(used)) {
      if (complete.lvm) continue;
      throw refuse(`${path} has LVM, and it could not be told whether a volume group uses it`);
    }
    if (["ZFS", "ZFS reserved", "zfs_member"].includes(used)) {
      if (complete.zfs) continue;
      throw refuse(`${path} has ZFS, and it could not be told whether a pool uses it`);
    }
    if (used === "linux_raid_member") throw refuse(`${path} is in a RAID of Linux. Stop it and clear the disk with mdadm on the node first`);
    if (used === "Device Mapper") throw refuse(`${path} is in use by the device mapper, as by multipath or an open encrypted disk`);
    throw refuse(`${path} is in use: ${used}`);
  }
  if (disk.mounted) throw refuse("it is mounted");
}

type Planned = DiskIdentity & Partial<Pick<DiskInfo, "used" | "partitions">>;

/** Refuses the write when a disk is not the one the plan showed: a path may be of another one by now. */
function requireSame(expected: Planned[] | undefined, current: Planned[]): void {
  if (!expected) return;
  const mark = (d: Planned) => JSON.stringify([d.model, d.serial, d.wwn, d.sizeBytes, d.used, d.partitions?.map((p) => [p.path, p.used, p.sizeBytes])]);
  const list = (disks: Planned[]) => disks.map((d) => `${diskLabel(d)}${d.used ? ` with ${d.used}` : ""}`).join(", ") || "none";
  if (expected.length === current.length && expected.every((e) => current.some((c) => c.path === e.path && mark(c) === mark(e)))) return;
  throw error.usage(`${expected.map((d) => d.path).join(", ")} changed after the plan. It was ${list(expected)}; now it is ${list(current)}. Nothing was sent: see the disks again.`, { reason: "changed" });
}

/**
 * The serial numbers a person saw in an earlier plan, one for each disk and in
 * its order. `requireSame` compares the two readings of one run; this one tells
 * a disk exchanged before the run started.
 */
const SERIAL_WHERE = { option: "--expect-serial" };

/** What can be refused without a request; an empty number is never "no check". */
function checkExpected(expected: string[] | undefined, count: number): void {
  if (!expected) return;
  if (expected.some((serial) => !serial.trim())) throw error.usage("--expect-serial is empty. Pass the serial number that the plan showed.", SERIAL_WHERE);
  if (expected.length !== count) throw error.usage(`--expect-serial takes one serial number for each disk, in their order: there ${count === 1 ? "is 1 disk" : `are ${count} disks`}, and ${expected.length} came.`, SERIAL_WHERE);
}

function requireSerials(expected: string[] | undefined, disks: DiskInfo[]): void {
  expected?.forEach((serial, i) => {
    const disk = disks[i]!;
    const wanted = serial.trim();
    if (disk.serial === null) throw error.usage(`${disk.path} does not report a serial number, so it cannot be checked against the expected ${wanted}. Nothing was sent: look at its model and size, and leave --expect-serial out only if it is the right disk.`, { ...SERIAL_WHERE, reason: "no-serial" });
    if (disk.serial !== wanted) throw error.usage(`${disk.path} is not the disk of the plan: expected the serial number ${wanted}, and found ${disk.serial}. Nothing was sent: see the disks again.`, { ...SERIAL_WHERE, reason: "changed" });
  });
}

/* -------------------------------------------------------------------- Runs */

export interface DiskWriteResult<P> extends FollowedTask {
  plan: P;
  changed: true;
}

/** Sends the one request of a plan and follows its task. Unlike the other writes with PUT, a wipe has one. */
async function send(transport: ProxmoxTransport, { method, path, params }: InstantRequest, options: GuestActionOptions): Promise<FollowedTask> {
  let answer: unknown;
  try {
    answer = await transport.request(method, path, params);
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
    throw new ProxmoxError("timeout", `${e.message} The change may have been made: read the disks again before repeating it.`, e.details);
  }
  return followAnswer(transport, answer, { ...options, timeoutMs: options.timeoutMs ?? DISK_TIMEOUT_MS });
}

/** Plans again inside the lock, checks that the disks are the ones shown, and sends. */
function write<P extends InstantRequest & { connection: string }>(transport: ProxmoxTransport, connection: string, needs: string, make: () => Promise<P>, disksIn: (plan: P) => Planned[], shown: P | undefined, options: GuestActionOptions): Promise<DiskWriteResult<P>> {
  return withConnectionLock(connection, async () => {
    const plan = await make();
    requireSame(shown && disksIn(shown), disksIn(plan));
    return { plan, changed: true, ...(await guarded(needs, () => send(transport, plan, options))) };
  });
}

function requireTyped(expected: string, typed: string | undefined, option: "--confirm" | "--confirm-name", what: string): void {
  if (typed !== expected) throw error.usage(`${what} This cannot be undone. To go on, pass ${option} ${expected}.`, { option });
}

/* -------------------------------------------------------------- GPT and wipe */

export interface DiskRequest {
  connection: string;
  node?: string;
  /** Path of the whole disk. */
  disk: string;
  /** Serial number the disk must have, as a list of one; without it, nothing is compared with an earlier plan. */
  expectSerials?: string[];
}

export interface DiskPlan extends InstantRequest {
  connection: string;
  node: string;
  disk: DiskInfo;
  /** Serial number to send back in `--expect-serial`; null when the disk reports none. */
  expectSerial: string | null;
  warning: string | null;
}

export interface DiskWipePlan extends DiskPlan {
  /** Why this connection cannot do it; null when it can. */
  refusal: string | null;
}

const DISK_ARGUMENT = { argument: "disk" };

/** What a new GPT would change. Never writes. */
export async function planDiskInit(transport: ProxmoxTransport, { connection, node: asked, disk: path, expectSerials }: DiskRequest): Promise<DiskPlan> {
  checkPath(path, DISK_ARGUMENT);
  checkExpected(expectSerials, 1);
  const node = await nodeOf(transport, asked);
  const disk = requireDisk(await readInventory(transport, node), path, DISK_ARGUMENT);
  requireSerials(expectSerials, [disk]);
  requireUnused(disk, DISK_ARGUMENT);
  if (disk.gpt) throw error.usage(`${diskLabel(disk)} is already initialized: it has a GPT and is ready for a pool.`, DISK_ARGUMENT);
  const warning = await requireNoMachine(transport, node, [disk], DISK_ARGUMENT);
  return { connection, node, disk, expectSerial: disk.serial, warning, method: "POST", path: `/nodes/${node}/disks/initgpt`, params: { disk: path } };
}

/** Writes the GPT; `shown` is the plan that was accepted. */
export const runDiskInit = (transport: ProxmoxTransport, request: DiskRequest, options: GuestActionOptions = {}, shown?: DiskPlan): Promise<DiskWriteResult<DiskPlan>> =>
  write(transport, request.connection, MODIFY, () => planDiskInit(transport, request), (p) => [p.disk], shown, options);

/** What a wipe would erase. Never writes. */
export async function planDiskWipe(transport: ProxmoxTransport, { connection, node: asked, disk: path, expectSerials }: DiskRequest): Promise<DiskWipePlan> {
  checkPath(path, DISK_ARGUMENT);
  checkExpected(expectSerials, 1);
  const node = await nodeOf(transport, asked);
  const inventory = await readInventory(transport, node);
  const disk = requireDisk(inventory, path, DISK_ARGUMENT);
  requireSerials(expectSerials, [disk]);
  requireOwnerless(inventory, disk, DISK_ARGUMENT);
  const hidden = await requireNoMachine(transport, node, [disk], DISK_ARGUMENT);
  return {
    connection, node, disk, expectSerial: disk.serial, warning: sentences(["All the data of this disk and its partitions are lost.", hidden]),
    // Only the local transport runs as root@pam itself.
    refusal: transport.nodeCommand ? null : "Proxmox lets only root@pam itself wipe a disk, and refuses every API token, also the ones of root@pam. Use SetupVibe on the node, with a connection added there with --local, or the web interface of Proxmox.",
    method: "PUT", path: `/nodes/${node}/disks/wipedisk`, params: { disk: path },
  };
}

/** Refuses what Proxmox would not take from this connection. */
export function requireWipeAllowed({ refusal }: DiskWipePlan): void {
  if (refusal) throw error.usage(refusal, { reason: "unsupported" });
}

/** Wipes the disk; `confirm` is its path typed again. */
export async function runDiskWipe(transport: ProxmoxTransport, request: DiskRequest & { confirm?: string }, options: GuestActionOptions = {}, shown?: DiskWipePlan): Promise<DiskWriteResult<DiskWipePlan>> {
  return write(transport, request.connection, "of root@pam", async () => {
    const plan = await planDiskWipe(transport, request);
    requireWipeAllowed(plan);
    requireTyped(request.disk, request.confirm, "--confirm", `Wipe ${diskLabel(plan.disk)}.`);
    return plan;
  }, (p) => [p.disk], shown, options);
}

/* --------------------------------------------------------- Pools: creation */

export interface DiskPoolCreateRequest {
  connection: string;
  node?: string;
  kind?: DiskPoolKind;
  name: string;
  /** Paths of whole disks; only ZFS takes more than one. */
  devices: string[];
  /** Serial number of each disk, in the order of `devices`; without it, nothing is compared with an earlier plan. */
  expectSerials?: string[];
  /** Registers a storage of Proxmox with the same name; true when omitted. */
  addStorage?: boolean;
  raid?: ZfsRaidLevel;
  ashift?: string | number;
  compression?: ZfsCompression;
  filesystem?: DiskFilesystem;
}

export interface DiskPoolCreatePlan extends InstantRequest {
  connection: string;
  node: string;
  kind: DiskPoolKind;
  name: string;
  disks: DiskInfo[];
  /** Serial numbers to send back in `--expect-serial`, in the order of the disks; null when one of them reports none. */
  expectSerial: string[] | null;
  addStorage: boolean;
  /** The next four are null on the kinds that do not have them. */
  raid: ZfsRaidLevel | null;
  ashift: number | null;
  compression: ZfsCompression | null;
  /** Usable size, only an estimate: ZFS keeps some for itself. */
  estimatedBytes: number | null;
  filesystem: DiskFilesystem | null;
  mountPoint: string | null;
  warning: string | null;
}

/** Least disks of each level. */
export const RAID_MINIMUM: Record<ZfsRaidLevel, number> = { single: 1, mirror: 2, raid10: 4, raidz: 3, raidz2: 4, raidz3: 5 };

/** Usable size of a ZFS pool, by the smallest disk of each group. */
export function estimateZfs(raid: ZfsRaidLevel, sizes: number[]): number {
  const smallest = Math.min(...sizes);
  switch (raid) {
    case "single": return sizes.reduce((sum, size) => sum + size, 0);
    case "mirror": return smallest;
    // The pairs are made in the order the disks were given.
    case "raid10": return sizes.reduce((sum, size, i) => (i % 2 ? sum + Math.min(size, sizes[i - 1]!) : sum), 0);
    case "raidz": return (sizes.length - 1) * smallest;
    case "raidz2": return (sizes.length - 2) * smallest;
    case "raidz3": return (sizes.length - 3) * smallest;
  }
}

const KIND_TEXT: Record<Exclude<DiskPoolKind, "zfs">, string> = { lvm: "LVM", lvmthin: "LVM-thin", directory: "A directory" };

/** Everything a creation can refuse without a request. */
function checkCreate({ kind, name, devices, raid, ashift, compression, filesystem }: DiskPoolCreateRequest): { kind: DiskPoolKind; raid: ZfsRaidLevel; ashift: number } {
  if (kind === undefined) throw error.usage(`Choose --kind: ${DISK_POOL_KINDS.join(", ")}.`, { option: "--kind" });
  // The storage of Proxmox takes the same name, and its rule is the strictest one.
  if (!validStorageName(name)) throw error.usage(`Invalid name "${name}". Use two characters or more: letters, digits, hyphens, underscores and dots, starting with a letter and ending with a letter or a digit.`, { argument: "name" });
  if (kind === "zfs" && /^(?:mirror|raidz|draid|spare)|^log$/.test(name)) throw error.usage(`Invalid name "${name}": ZFS keeps the names that start with mirror, raidz, draid and spare, and log.`, { argument: "name" });
  for (const [option, value, only] of [["--raid", raid, "zfs"], ["--ashift", ashift, "zfs"], ["--compression", compression, "zfs"], ["--filesystem", filesystem, "directory"]] as const) {
    if (value !== undefined && kind !== only) throw error.usage(`${option} only goes with --kind ${only}.`, { option });
  }
  const shift = ashift ?? 12;
  if (!/^\d+$/.test(String(shift)) || Number(shift) < 9 || Number(shift) > 16) throw error.usage(`Invalid --ashift "${shift}". Use a whole number from 9 to 16.`, { option: "--ashift" });

  const where = { option: "--device" };
  if (!devices.length) throw error.usage(`Choose the disk with --device${kind === "zfs" ? ", once for each one" : ""}: see the free ones with \`proxmox disk list --unused\`.`, where);
  for (const path of devices) checkPath(path, where);
  const twice = devices.find((d, i) => devices.indexOf(d) !== i);
  if (twice) throw error.usage(`${twice} was given twice.`, where);
  if (kind !== "zfs") {
    if (devices.length > 1) throw error.usage(`${KIND_TEXT[kind]} takes one disk. For more than one, use --kind zfs.`, where);
    return { kind, raid: "single", ashift: Number(shift) };
  }
  if (raid === undefined && devices.length > 1) throw error.usage(`Choose how ZFS uses the ${devices.length} disks with --raid: ${ZFS_RAID_LEVELS.slice(1).join(", ")}.`, { option: "--raid" });
  const level = raid ?? "single";
  if (level === "single" && devices.length > 1) throw error.usage("--raid single takes one disk.", { option: "--raid" });
  if (devices.length < RAID_MINIMUM[level]) throw error.usage(`--raid ${level} takes ${RAID_MINIMUM[level]} disks or more, and ${devices.length} came.`, { option: "--raid" });
  if (level === "raid10" && devices.length % 2) throw error.usage(`--raid raid10 takes its disks in pairs, and ${devices.length} came.`, { option: "--raid" });
  return { kind, raid: level, ashift: Number(shift) };
}

/** What a new pool would take and be. Never writes. */
export async function planDiskPoolCreate(transport: ProxmoxTransport, request: DiskPoolCreateRequest): Promise<DiskPoolCreatePlan> {
  const { kind, raid, ashift } = checkCreate(request);
  const { connection, name, devices, addStorage = true, expectSerials } = request;
  checkExpected(expectSerials, devices.length);
  const where = { option: "--device" };
  const node = await nodeOf(transport, request.node);
  const { storages } = await listStorages(transport, {});
  const { inventory, pools, notes } = await readPools(transport, node, storages);
  const disks = devices.map((path) => requireDisk(inventory, path, where));
  requireSerials(expectSerials, disks);
  for (const disk of disks) requireUnused(disk, where);
  const taken = pools.find((p) => p.name === name || p.volumeGroup === name);
  if (taken) throw error.usage(`The name is already in use by the ${poolLabel(taken)} of ${node}: choose another one.`, { argument: "name", reason: "exists" });
  if (storages.some((s) => s.name === name)) throw error.usage(`The name is already in use by the storage ${name} of Proxmox: choose another one.`, { argument: "name", reason: "exists" });
  const hidden = await requireNoMachine(transport, node, disks, where);

  const zfs = kind === "zfs";
  const sizes = disks.map((d) => d.sizeBytes);
  const compression = zfs ? (request.compression ?? "on") : null;
  const filesystem = kind === "directory" ? (request.filesystem ?? "ext4") : null;
  const params: ProxmoxParams = {
    name, ...(zfs ? { devices: devices.join(","), raidlevel: raid, ashift, compression: compression! } : { device: devices[0]! }),
    ...(filesystem ? { filesystem } : {}), add_storage: addStorage ? 1 : 0,
  };
  return {
    connection, node, kind, name, disks, addStorage,
    expectSerial: disks.every((d) => d.serial !== null) ? disks.map((d) => d.serial!) : null,
    raid: zfs ? raid : null, ashift: zfs ? ashift : null, compression,
    estimatedBytes: zfs && sizes.every((s) => s !== null) ? estimateZfs(raid, sizes as number[]) : null,
    filesystem, mountPoint: kind === "directory" ? `/mnt/pve/${name}` : null,
    warning: sentences([
      new Set(sizes).size > 1 && "The disks have different sizes: the capacity follows the smallest one.",
      notes.length > 0 && `Another pool may have this name: ${notes.join(" ")}`,
      hidden,
    ]),
    method: "POST", path: `/nodes/${node}/disks/${kind}`, params,
  };
}

/** Creates the pool; `shown` is the plan that was accepted. */
export const runDiskPoolCreate = (transport: ProxmoxTransport, request: DiskPoolCreateRequest, options: GuestActionOptions = {}, shown?: DiskPoolCreatePlan): Promise<DiskWriteResult<DiskPoolCreatePlan>> =>
  write(transport, request.connection, request.addStorage === false ? MODIFY : `${MODIFY}, and ${ALLOCATE}`, () => planDiskPoolCreate(transport, request), (p) => p.disks, shown, options);

/* ---------------------------------------------------------- Pools: removal */

export interface DiskPoolRemovalRequest extends PoolChoice {
  connection: string;
  /** Also takes the storage of Proxmox over the pool out. */
  cleanupConfig?: boolean;
  /** Also erases the disks. */
  cleanupDisks?: boolean;
}

export interface DiskPoolRemovalPlan extends InstantRequest {
  connection: string;
  node: string;
  kind: DiskPoolKind;
  name: string;
  volumeGroup: string | null;
  disks: DiskIdentity[];
  storages: PoolStorage[];
  /** Machines with disks in it: always empty, because one is enough to refuse. */
  guests: DiskGuest[];
  cleanupConfig: boolean;
  cleanupDisks: boolean;
  warning: string | null;
}

/** Whether a path of the node, which a machine may use directly, is in the pool. */
function isInside(source: string, { kind, name, volumeGroup, mountPoint }: DiskPool): boolean {
  if (kind === "directory") return below(source, mountPoint ?? `/mnt/pve/${name}`);
  if (kind === "zfs") return below(source, `/dev/zvol/${name}`) || below(source, `/${name}`);
  const group = volumeGroup ?? name;
  // The device mapper writes a hyphen of the name twice.
  return below(source, `/dev/${group}`) || source.startsWith(`/dev/mapper/${group.replaceAll("-", "--")}-`);
}

/** What the volumes of the storages over a pool say: whose they are and how many have no machine. */
async function readVolumes(transport: ProxmoxTransport, { node }: DiskPool, storages: PoolStorage[]): Promise<{ disks: number; files: number; vmids: Set<number>; notRead: string[] }> {
  const all = { disks: 0, files: 0, vmids: new Set<number>(), notRead: [] as string[] };
  await Promise.all(storages.map(async ({ name }) => {
    try {
      for (const { content, vmid } of await read(transport, volumesSchema, `/nodes/${node}/storage/${name}/content`)) {
        if (content !== "images" && content !== "rootdir") {
          all.files += 1;
          continue;
        }
        all.disks += 1;
        if (vmid !== null) all.vmids.add(vmid);
      }
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      all.notRead.push(name);
    }
  }));
  return all;
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** What the removal of a pool would destroy. Never writes. */
export async function planDiskPoolRemoval(transport: ProxmoxTransport, request: DiskPoolRemovalRequest): Promise<DiskPoolRemovalPlan> {
  const { connection, cleanupConfig = false, cleanupDisks = false } = request;
  const where = { argument: "name" };
  const node = await nodeOf(transport, request.node);
  const { storages: defined } = await listStorages(transport, {});
  const { pools } = await readPools(transport, node, defined);
  const pool = requirePool(pools, request);
  const { kind, name, volumeGroup, disks } = pool;
  const label = poolLabel(pool);
  if (pool.system) throw error.usage(`The ${label} is of the system of ${node}, or shares a disk with it: SetupVibe never removes it, with any option.`, where);
  if (await lacksPrivilege(transport, "/storage", "Datastore.Audit")) throw error.usage(`The ${label} is not removed: this token does not see every storage, so what uses the pool cannot be told. Give it Datastore.Audit on /storage and try again.`, where);

  const storages = pool.storages ?? [];
  const names = storages.map((s) => s.name);
  const [machines, volumes] = await Promise.all([
    machinesWith(transport, node, (source) => names.some((s) => source.startsWith(`${s}:`)) || isInside(source, pool)),
    readVolumes(transport, pool, storages),
  ]);
  // The volume of a snapshot is in no present configuration, and is still a disk of its machine.
  const guests = machines.all.filter((g) => volumes.vmids.has(g.vmid) || machines.found.some((f) => f.vmid === g.vmid)).sort((a, b) => a.vmid - b.vmid);
  if (guests.length) throw error.usage(`The ${label} is not removed: these machines have disks in it: ${guestText(guests)}. Move or remove their disks first.`, { ...where, vmids: guests.map((g) => g.vmid) });
  if (machines.notRead.length) throw error.usage(`The ${label} is not removed: the configuration of ${machines.notRead.join(", ")} could not be read, and may have disks in it.`, { ...where, vmids: machines.notRead });
  const hidden = await guestsHidden(transport);
  if (hidden && volumes.disks > 0) throw error.usage(`The ${label} is not removed: it has ${count(volumes.disks, "disk")} of machines, and ${HIDDEN_GUESTS}. Give the token VM.Audit and try again.`, where);

  // Proxmox only takes out the definition over the pool itself, not one over a part of it.
  const exact = defined.filter((s) => names.includes(s.name) && (kind === "zfs" ? s.fields.pool === name : kind === "directory" ? s.fields.path === pool.mountPoint : s.type === kind)).map((s) => s.name);
  const staying = cleanupConfig ? names.filter((s) => !exact.includes(s)) : names;
  const params: ProxmoxParams = { ...(kind === "lvmthin" ? { "volume-group": volumeGroup! } : {}), ...(cleanupConfig ? { "cleanup-config": 1 } : {}), ...(cleanupDisks ? { "cleanup-disks": 1 } : {}) };
  const paths = disks.map((d) => d.path).join(", ") || "its disk";
  return {
    connection, node, kind, name, volumeGroup, disks, storages, guests: [], cleanupConfig, cleanupDisks,
    warning: sentences([
      kind !== "directory" ? "All the data of the pool are lost." : cleanupDisks ? "All the data of the directory are lost." : "The directory is unmounted and leaves Proxmox; its data stay on the disk.",
      cleanupDisks && `After it, ${paths} ${disks.length > 1 ? "become" : "becomes"} empty.`,
      kind === "lvm" && !!pool.logicalVolumes && `It has ${count(pool.logicalVolumes, "logical volume")}, which go with it.`,
      volumes.disks > 0 && `It has ${count(volumes.disks, "disk")} of machines that no longer exist.`,
      volumes.files > 0 && `It has ${count(volumes.files, "file")}, such as backups and images.`,
      volumes.notRead.length > 0 && `What these storages have could not be read: ${volumes.notRead.join(", ")}.`,
      staying.length > 0 && `These storages stay defined without their pool: ${staying.join(", ")}. Take them out with ${exact.length && !cleanupConfig ? "--cleanup-config" : "`proxmox storage remove`"}.`,
      hidden && "This token does not see every machine (it has no VM.Audit on /vms), so one that uses the pool directly cannot be told.",
      kind === "directory" && !disks.length && "Proxmox does not tell which disk it is on.",
    ]),
    method: "DELETE", path: `/nodes/${node}/disks/${kind}/${name}`, params,
  };
}

/** Removes the pool; `confirm` is its name typed again. */
export async function runDiskPoolRemoval(transport: ProxmoxTransport, request: DiskPoolRemovalRequest & { confirm?: string }, options: GuestActionOptions = {}, shown?: DiskPoolRemovalPlan): Promise<DiskWriteResult<DiskPoolRemovalPlan>> {
  return write(transport, request.connection, request.cleanupConfig ? `${MODIFY}, and ${ALLOCATE}` : MODIFY, async () => {
    const plan = await planDiskPoolRemoval(transport, request);
    requireTyped(plan.name, request.confirm, "--confirm-name", `Remove the ${poolLabel(plan)}.`);
    return plan;
  }, (p) => p.disks, shown, options);
}
