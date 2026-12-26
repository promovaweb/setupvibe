/**
 * Disks and network cards of an existing Proxmox VM or container (spec 0095,
 * FR-004 to FR-006; the move of a disk to another storage, spec 0096, FR-003).
 *
 * A disk that is taken out keeps its volume as `unusedN`, unless `destroy`
 * asks to delete it, which is a second request. A network card is one text of
 * properties: a change reads the present one and replaces only what was asked,
 * so the MAC address stays. As in the other writes, the plan never writes and
 * the run plans again inside the lock of the connection. The typed
 * confirmation of what deletes data belongs to the command.
 */
import { posix } from "node:path";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { requireStorage, sendCopyTask, sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { sendFollowed, type FollowedTask } from "./images.ts";
import { checkAddress, checkBridge, CREATE_TIMEOUT_MS, wholeNumber } from "./provision.ts";
import { bootDiskOf, configSchema, currentStatus, disksOf, findGuest, guestPath, listStorage, networksOf, NIC_MODEL, read, requireReachable, unusedDisksOf, type GuestDisk, type GuestNetwork, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

export type GuestConfig = Record<string, unknown>;

/** What every plan of this module says about the guest. */
export interface HardwarePlan extends InstantRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  warning: string | null;
}

/** The guest with its live state, and its configuration as Proxmox writes it. */
export async function readGuest(transport: ProxmoxTransport, connection: string, vmid: number): Promise<{ guest: ProxmoxGuest; config: GuestConfig }> {
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const [status, config] = await Promise.all([currentStatus(transport, guest), read(transport, configSchema, `${guestPath(guest)}/config`)]);
  return { guest: { ...guest, status }, config };
}

export const planBase = (connection: string, { vmid, name, type, node, status }: ProxmoxGuest) => ({ connection, vmid, name, type, node, status });
const planGuest = (plan: HardwarePlan) => ({ vmid: plan.vmid, node: plan.node, type: plan.type }) as ProxmoxGuest;
export const readConfig = (transport: ProxmoxTransport, plan: HardwarePlan) => read(transport, configSchema, `${guestPath(planGuest(plan))}/config`);
export const label = (guest: Pick<ProxmoxGuest, "type" | "vmid">) => `${guest.type} ${guest.vmid}`;
export const isOn = (guest: ProxmoxGuest) => guest.status !== "stopped";

/** The first position that is not in the configuration; undefined when all are taken. */
function freePosition(config: GuestConfig, prefix: string, count: number): string | undefined {
  return Array.from({ length: count }, (_, n) => `${prefix}${n}`).find((id) => !(id in config));
}

/** Refuses the first given option that does not go with this type of guest. */
function onlyFor(guest: ProxmoxGuest, type: GuestType, options: Array<[string, unknown]>): void {
  const given = options.find(([, value]) => value !== undefined && value !== false);
  if (!given || guest.type === type) return;
  throw error.usage(`${given[0]} is only for ${type === "vm" ? "VMs" : "containers"}; ${guest.vmid} is a ${guest.type === "vm" ? "VM" : "container"}.`, { option: given[0] });
}

/* ---------------------------------------------------------------- New disk */

export const DISK_BUSES = ["scsi", "virtio", "sata"] as const;
export type DiskBus = (typeof DISK_BUSES)[number];
/** Positions of each bus in Proxmox. */
const BUS_POSITIONS: Record<DiskBus, number> = { scsi: 31, virtio: 16, sata: 6 };
const MOUNT_POSITIONS = 256;

export interface DiskAddRequest {
  connection: string;
  vmid: number;
  storage?: string;
  /** Whole GiB. */
  size?: string;
  /** VM only; `scsi` when omitted. */
  bus?: DiskBus;
  /** VM only: tell the system that it is a solid state disk. */
  ssd?: boolean;
  /** VM only: give the freed space back to the storage. */
  discard?: boolean;
  /** Container only: where it is mounted. */
  path?: string;
  /** Container only: leave it out of the backups. */
  noBackup?: boolean;
}

export interface DiskAddPlan extends HardwarePlan {
  /** Position of the new disk, such as `scsi1` or `mp0`. */
  disk: string;
  storage: string;
  sizeGiB: number;
  ssd: boolean;
  discard: boolean;
  /** Null on a VM. */
  mountPath: string | null;
  /** False on a mount point that stays out of the backups. */
  backup: boolean;
}

export interface DiskAddResult extends FollowedTask {
  plan: DiskAddPlan;
  changed: true;
  /** The new disk; null when it could not be read back. */
  disk: GuestDisk | null;
}

/** Checks a mount path and takes the spare slashes out. */
export function mountPathOf(raw: string, disks: GuestDisk[]): string {
  const option = "--path";
  if (!raw.startsWith("/")) throw error.usage(`Invalid --path "${raw}". The mount path starts with /, such as /data.`, { option });
  // A comma would start another property of the disk.
  if (/[,\p{Cc}]/u.test(raw) || raw.split("/").some((part) => part === "." || part === "..")) throw error.usage(`Invalid --path ${JSON.stringify(raw)}. Use a plain path, without commas, "." or "..".`, { option });
  const clean = (path: string) => posix.normalize(`${path}/`).slice(0, -1);
  const path = clean(raw);
  if (!path) throw error.usage("/ is the main disk of the container: give another path with --path.", { option });
  const taken = disks.find((d) => d.mountPoint !== null && clean(d.mountPoint) === path);
  if (taken) throw error.usage(`"${path}" is already the mount path of ${taken.id}.`, { option });
  return path;
}

/** What the new disk would be. Never writes. */
export async function planDiskAdd(transport: ProxmoxTransport, request: DiskAddRequest): Promise<DiskAddPlan> {
  const { connection, vmid, ssd = false, discard = false, noBackup = false } = request;
  const storage = request.storage?.trim();
  if (!storage) throw error.usage("Give the storage of the disk with --storage.", { option: "--storage" });
  if (!request.size?.trim()) throw error.usage("Give the size of the disk in GiB with --size.", { option: "--size" });
  const sizeGiB = wholeNumber(request.size.trim(), "--size", 1, "GiB");

  const { guest, config } = await readGuest(transport, connection, vmid);
  const vm = guest.type === "vm";
  if (guest.template) throw error.usage(`${label(guest)} is a template: it takes no new disk. Add it to its clones.`, { vmid });
  onlyFor(guest, "vm", [["--bus", request.bus], ["--ssd", ssd], ["--discard", discard]]);
  onlyFor(guest, "lxc", [["--path", request.path], ["--no-backup", noBackup]]);
  const bus = request.bus ?? "scsi";
  if (ssd && bus === "virtio") throw error.usage("--ssd does not go with --bus virtio, which has no such property in Proxmox: use scsi or sata.", { option: "--ssd" });
  if (!vm && !request.path?.trim()) throw error.usage(`${vmid} is a container: give the path where the disk is mounted with --path.`, { option: "--path" });
  const mountPath = vm ? null : mountPathOf(request.path!.trim(), disksOf(config, "lxc"));
  requireStorage(await listStorage(transport, { node: guest.node }), guest.node, storage, vm ? "images" : "rootdir");
  const disk = vm ? freePosition(config, bus, BUS_POSITIONS[bus]) : freePosition(config, "mp", MOUNT_POSITIONS);
  if (!disk) throw error.usage(`${label(guest)} has no free position for a disk on ${vm ? `the bus ${bus}: choose another one with --bus` : "mp0 to mp255"}.`, { option: vm ? "--bus" : "--path" });

  const value = `${storage}:${sizeGiB}${vm ? `${ssd ? ",ssd=1" : ""}${discard ? ",discard=on" : ""}` : `,mp=${mountPath}${noBackup ? ",backup=0" : ""}`}`;
  return {
    ...planBase(connection, guest), disk, storage, sizeGiB, ssd, discard, mountPath, backup: !noBackup,
    warning: isOn(guest) ? `${label(guest)} is ${guest.status}: the new disk may stay pending until a restart.` : null,
    method: vm ? "POST" : "PUT", path: `${guestPath(guest)}/config`, params: { [disk]: value },
  };
}

/** Adds a disk and returns it. */
export async function runDiskAdd(transport: ProxmoxTransport, request: DiskAddRequest, options: GuestActionOptions = {}): Promise<DiskAddResult> {
  const { timeoutMs = CREATE_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, async () => {
    const plan = await planDiskAdd(transport, request);
    const task = await sendFollowed(transport, plan, { ...options, timeoutMs });
    // The disk is made: a failure to read it does not turn it into an error.
    const config = await readConfig(transport, plan).catch((): GuestConfig => ({}));
    return { plan, changed: true, ...task, disk: disksOf(config, plan.type).find((d) => d.id === plan.disk) ?? null };
  });
}

/* ------------------------------------------------------------ Disk removal */

export interface DiskRemoveRequest {
  connection: string;
  vmid: number;
  /** Position of the disk, such as `scsi1`, `mp0` or `unused0`. */
  disk?: string;
  /** Also delete the volume. */
  destroy?: boolean;
}

export interface DiskRemovePlan extends HardwarePlan {
  disk: string;
  /** Volume, or path on the node. */
  volume: string;
  /** Null on a folder or device of the node, which has no volume to keep or delete. */
  storage: string | null;
  sizeBytes: number | null;
  /** The volume is deleted: always so on an unused disk. */
  destroy: boolean;
}

export interface DiskRemoveResult extends FollowedTask {
  plan: DiskRemovePlan;
  changed: true;
  /** Whether the volume was deleted. */
  destroyed: boolean;
  /** Unused disk that keeps the volume; null when it was deleted or does not show yet. */
  unused: string | null;
  /** Tasks in order: a removal that also deletes has two. `upid` is the last one. */
  tasks: FollowedTask[];
}

const UNUSED = /^unused\d+$/;

/** What the removal would do. Never writes. */
export async function planDiskRemove(transport: ProxmoxTransport, request: DiskRemoveRequest): Promise<DiskRemovePlan> {
  const { connection, vmid } = request;
  const { guest, config } = await readGuest(transport, connection, vmid);
  const disks = disksOf(config, guest.type);
  const unused = unusedDisksOf(config);
  const existing = [...disks.filter((d) => !d.cdrom), ...unused].map((d) => d.id).join(", ") || "none";
  const id = request.disk?.trim();
  if (!id) throw error.usage(`Give the disk of ${label(guest)} with --disk. Existing: ${existing}.`, { option: "--disk" });

  const option = "--disk";
  const spare = unused.find((d) => d.id === id);
  const disk = disks.find((d) => d.id === id);
  if (!spare && !disk) throw new ProxmoxError("not-found", `${label(guest)} has no disk "${id}". Existing: ${existing}.`, { vmid, disk: id });
  if (id === "rootfs") throw error.usage("rootfs is the main disk of the container: it only goes with the container.", { option });
  if (disk?.cdrom) throw error.usage(`"${id}" is a CD drive, not a disk.`, { option });
  if (id === bootDiskOf(config, guest.type)) throw error.usage(`"${id}" is the boot disk of ${label(guest)}: change the boot order in Proxmox before removing it.`, { option });

  const volume = spare?.volume ?? disk!.source;
  const storage = spare ? volume.slice(0, volume.indexOf(":")) : disk!.storage;
  const destroy = spare !== undefined || request.destroy === true;
  if (destroy && storage === null) throw error.usage(`"${id}" is a folder or device of the node (${volume}), not a volume of Proxmox: remove it without --destroy.`, { option: "--destroy" });
  return {
    ...planBase(connection, guest), disk: id, volume, storage, sizeBytes: disk?.sizeBytes ?? null, destroy,
    warning: [
      destroy ? `The volume ${volume} is deleted. This cannot be undone.` : storage === null ? `${volume} stays on the node as it is.` : "The volume is kept, as an unused disk of the guest.",
      ...(isOn(guest) && !spare ? [`${label(guest)} is ${guest.status}: its system may be using the disk.`] : []),
    ].join(" "),
    method: guest.type === "vm" ? "POST" : "PUT", path: `${guestPath(guest)}/config`, params: { delete: id },
  };
}

/** Detaches a disk and, when asked, deletes its volume. */
export async function runDiskRemove(transport: ProxmoxTransport, request: DiskRemoveRequest, options: GuestActionOptions = {}): Promise<DiskRemoveResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planDiskRemove(transport, request);
    const { disk, volume } = plan;
    const first = await sendFollowed(transport, plan, options);
    if (UNUSED.test(disk)) return { plan, changed: true, ...first, destroyed: true, unused: null, tasks: [first] };

    // Proxmox chooses the number of the unused disk; the volume tells which one it is.
    const kept = async () => unusedDisksOf(await readConfig(transport, plan)).find((d) => d.volume === volume)?.id ?? null;
    if (!plan.destroy) return { plan, changed: true, ...first, destroyed: false, unused: await kept().catch(() => null), tasks: [first] };

    let unused: string | null;
    try {
      unused = await kept();
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      throw new ProxmoxError(e.kind, `${disk} was detached, but its volume ${volume} was not deleted: the guest could not be read again. ${e.message}`, e.details);
    }
    if (unused === null) {
      throw new ProxmoxError("unexpected-response", `Proxmox accepted the removal of ${disk}, but its volume ${volume} was not deleted: it does not show as an unused disk. On a running guest the removal may be pending until a restart; delete the unused disk after that.`, { vmid: plan.vmid, disk, volume });
    }
    try {
      const second = await sendFollowed(transport, { ...plan, params: { delete: unused } }, options);
      return { plan, changed: true, ...first, ...second, destroyed: true, unused: null, tasks: [first, second] };
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      // At a time limit nobody knows yet whether the volume is gone.
      const state = e.kind === "timeout" ? `but the end of the deletion of its volume ${volume}, ${unused}, was not seen` : `but its volume ${volume} is still kept as ${unused}`;
      throw new ProxmoxError(e.kind, `${disk} was detached, ${state}: ${e.message}`, { ...e.details, disk, unused, volume });
    }
  });
}

/* --------------------------------------------------------------- Disk move */

/** Default time limit of a move, which copies the whole disk: 3600 s. */
export const MOVE_TIMEOUT_MS = 3_600_000;

export const DISK_FORMATS = ["raw", "qcow2", "vmdk"] as const;
export type DiskFormat = (typeof DISK_FORMATS)[number];

export interface DiskMoveRequest {
  connection: string;
  vmid: number;
  /** Position of the disk, such as `scsi1`, `rootfs` or `mp0`. */
  disk?: string;
  /** Storage that receives it, on the node of the guest. */
  storage?: string;
  /** Delete the old volume after the copy, instead of keeping it as an unused disk. */
  deleteSource?: boolean;
  /** VM only; Proxmox chooses when omitted. */
  format?: DiskFormat;
}

export interface DiskMovePlan extends HardwarePlan {
  method: "POST";
  disk: string;
  /** Present volume. */
  volume: string;
  sizeBytes: number | null;
  /** Present storage. */
  source: string;
  /** Storage that receives the disk. */
  target: string;
  deleteSource: boolean;
  /** Null lets Proxmox choose. */
  format: DiskFormat | null;
}

export interface DiskMoveResult {
  plan: DiskMovePlan;
  changed: true;
  upid: string;
  exitStatus: string;
  /** The disk on the new storage; null when it could not be read back. */
  disk: GuestDisk | null;
  /** Unused disk that keeps the old volume, also when Proxmox could not delete it; null when there is none or it could not be read. */
  unused: string | null;
}

/** What the move would do. Never writes. */
export async function planDiskMove(transport: ProxmoxTransport, request: DiskMoveRequest): Promise<DiskMovePlan> {
  const { connection, vmid, deleteSource = false, format = null } = request;
  const { guest, config } = await readGuest(transport, connection, vmid);
  const vm = guest.type === "vm";
  const disks = disksOf(config, guest.type);
  const existing = disks.filter((d) => !d.cdrom).map((d) => d.id).join(", ") || "none";
  const option = "--disk";
  const id = request.disk?.trim();
  if (!id) throw error.usage(`Give the disk of ${label(guest)} with --disk. Existing: ${existing}.`, { option });
  const target = request.storage?.trim();
  if (!target) throw error.usage("Give the storage that receives the disk with --storage.", { option: "--storage" });
  onlyFor(guest, "vm", [["--format", request.format]]);

  if (unusedDisksOf(config).some((d) => d.id === id)) throw error.usage(`"${id}" is an unused disk: only a disk in use can be moved. Existing: ${existing}.`, { option });
  const disk = disks.find((d) => d.id === id);
  if (!disk) throw new ProxmoxError("not-found", `${label(guest)} has no disk "${id}". Existing: ${existing}.`, { vmid, disk: id });
  if (disk.cdrom) throw error.usage(`"${id}" is a CD drive, not a disk.`, { option });
  const { source: volume, storage: source, sizeBytes } = disk;
  if (source === null) throw error.usage(`"${id}" is a folder or device of the node (${volume}), not a volume of Proxmox: it cannot be moved.`, { option });
  if (source === target) throw error.usage(`"${id}" of ${label(guest)} is already on ${target}: choose another storage.`, { option: "--storage" });
  // Proxmox never moves a volume of a container that is on.
  if (!vm && isOn(guest)) throw error.usage(`${label(guest)} is ${guest.status}: Proxmox does not move a volume of a container that is on. Shut it down first.`, { argument: "vmid" });
  requireStorage(await listStorage(transport, { node: guest.node }), guest.node, target, vm ? "images" : "rootdir");
  return {
    ...planBase(connection, guest), disk: id, volume, sizeBytes, source, target, deleteSource, format,
    warning: [
      deleteSource ? `The old volume ${volume} is deleted after the copy.` : `The old volume ${volume} is kept as an unused disk and still takes space on ${source}.`,
      ...(isOn(guest) ? [`${label(guest)} is ${guest.status}: the disk is copied while it is in use.`] : []),
    ].join(" "),
    method: "POST", path: `${guestPath(guest)}/${vm ? "move_disk" : "move_volume"}`,
    params: { [vm ? "disk" : "volume"]: id, storage: target, ...(deleteSource ? { delete: 1 } : {}), ...(format === null ? {} : { format }) },
  };
}

/** Moves a disk to another storage and returns its new volume. */
export async function runDiskMove(transport: ProxmoxTransport, request: DiskMoveRequest, options: GuestActionOptions = {}): Promise<DiskMoveResult> {
  const { timeoutMs = MOVE_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, async () => {
    const plan = await planDiskMove(transport, request);
    const task = await sendCopyTask(transport, plan, "move", { ...options, timeoutMs });
    // The disk is moved: a failure to read it does not turn it into an error.
    const config = await readConfig(transport, plan).catch((): GuestConfig => ({}));
    return {
      plan, changed: true, ...task,
      disk: disksOf(config, plan.type).find((d) => d.id === plan.disk) ?? null,
      unused: unusedDisksOf(config).find((d) => d.volume === plan.volume)?.id ?? null,
    };
  });
}

/* ----------------------------------------------------------- Network cards */

export const NIC_MODELS = ["virtio", "e1000", "rtl8139", "vmxnet3"] as const;
export type NicModel = (typeof NIC_MODELS)[number];
const NIC_POSITIONS = 32;

const networkWarning = (guest: ProxmoxGuest) => (isOn(guest) ? `${label(guest)} is ${guest.status}: the change may cut its access to the network.` : null);

/** VLAN given as text; null is `none`, which only a change takes. */
function vlanOf(value: string | undefined, takesNone: boolean): number | null | undefined {
  if (value === undefined) return undefined;
  if (takesNone && value === "none") return null;
  if (!/^[1-9]\d{0,3}$/.test(value) || Number(value) > 4094) throw error.usage(`Invalid --vlan "${value}". Use a number from 1 to 4094${takesNone ? ", or none to take it out" : ""}.`, { option: "--vlan" });
  return Number(value);
}

export interface NicAddRequest {
  connection: string;
  vmid: number;
  bridge?: string;
  vlan?: string;
  firewall?: boolean;
  /** VM only; `virtio` when omitted. */
  model?: NicModel;
  /** Container only: `dhcp`, the default, or an IPv4 with its mask. */
  ip?: string;
  gateway?: string;
}

export interface NicAddPlan extends HardwarePlan {
  /** Position of the new card, such as `net1`. */
  nic: string;
  bridge: string;
  vlan: number | null;
  firewall: boolean;
  /** Null on a container. */
  model: NicModel | null;
  /** Null on a VM, as the gateway. */
  ip: string | null;
  gateway: string | null;
}

/** Result of a new or changed card. */
export interface NicResult<P extends HardwarePlan> {
  plan: P;
  /** False when the card already was as asked. */
  changed: boolean;
  /** The card after the change; null when it could not be read back. */
  nic: GuestNetwork | null;
}

/** Sends a change of a card and reads it again. */
async function writeNic<P extends NicAddPlan | NicSetPlan>(transport: ProxmoxTransport, plan: P): Promise<NicResult<P>> {
  await sendInstant(transport, plan);
  // The change is made: a failure to read it does not turn it into an error.
  const config = await readConfig(transport, plan).catch((): GuestConfig => ({}));
  return { plan, changed: true, nic: networksOf(config).find((n) => n.id === plan.nic) ?? null };
}

/** What the new card would be. Never writes. */
export async function planNicAdd(transport: ProxmoxTransport, request: NicAddRequest): Promise<NicAddPlan> {
  const { connection, vmid, firewall = false } = request;
  const bridge = request.bridge?.trim();
  if (!bridge) throw error.usage("Give the bridge of the network card with --bridge.", { option: "--bridge" });
  const vlan = vlanOf(request.vlan, false) ?? null;
  const { guest, config } = await readGuest(transport, connection, vmid);
  const vm = guest.type === "vm";
  onlyFor(guest, "vm", [["--model", request.model]]);
  onlyFor(guest, "lxc", [["--ip", request.ip], ["--gateway", request.gateway]]);
  const model = vm ? (request.model ?? "virtio") : null;
  const ip = vm ? null : request.ip?.trim() || "dhcp";
  const gateway = request.gateway?.trim() || null;
  if (ip !== null) checkAddress(ip, gateway);
  await checkBridge(transport, guest.node, bridge);
  const nic = freePosition(config, "net", NIC_POSITIONS);
  if (!nic) throw error.usage(`${label(guest)} has no free position for a network card: net0 to net31 are taken.`, { argument: "vmid" });

  // The interface has the number of the card, unless another card already took that name.
  const names = networksOf(config).map((n) => n.name);
  let number = Number(nic.slice(3));
  while (names.includes(`eth${number}`)) number++;
  const value = [
    ...(vm ? [model, `bridge=${bridge}`] : [`name=eth${number}`, `bridge=${bridge}`, `ip=${ip}`, ...(gateway === null ? [] : [`gw=${gateway}`])]),
    ...(vlan === null ? [] : [`tag=${vlan}`]), ...(firewall ? ["firewall=1"] : []),
  ].join(",");
  return {
    ...planBase(connection, guest), nic, bridge, vlan, firewall, model, ip, gateway, warning: networkWarning(guest),
    method: "PUT", path: `${guestPath(guest)}/config`, params: { [nic]: value },
  };
}

/** Adds a network card and returns it. */
export async function runNicAdd(transport: ProxmoxTransport, request: NicAddRequest): Promise<NicResult<NicAddPlan>> {
  return withConnectionLock(request.connection, async () => writeNic(transport, await planNicAdd(transport, request)));
}

export interface NicSetRequest extends Omit<NicAddRequest, "vlan"> {
  /** Position of the card, such as `net0`. */
  nic?: string;
  /** `none` takes the VLAN out. */
  vlan?: string;
}

export interface NicSetPlan extends HardwarePlan {
  nic: string;
  /** Empty when the card already is as asked: nothing would be sent. */
  changes: FieldChange[];
}

/** The named card and its text; without the name, the refusal lists the cards. */
function requireNic(guest: ProxmoxGuest, config: GuestConfig, raw: string | undefined): { nic: string; value: string; card: GuestNetwork } {
  const cards = networksOf(config);
  const existing = cards.map((n) => n.id).join(", ") || "none";
  const nic = raw?.trim();
  if (!nic) throw error.usage(`Give the network card of ${label(guest)} with --nic. Existing: ${existing}.`, { option: "--nic" });
  const card = cards.find((n) => n.id === nic);
  if (!card) throw new ProxmoxError("not-found", `${label(guest)} has no network card "${nic}". Existing: ${existing}.`, { vmid: guest.vmid, nic });
  return { nic, value: config[nic] as string, card };
}

/** What would change in the card. Never writes. */
export async function planNicSet(transport: ProxmoxTransport, request: NicSetRequest): Promise<NicSetPlan> {
  const { connection, vmid, firewall, model } = request;
  const bridge = request.bridge?.trim() || undefined;
  const ip = request.ip?.trim() || undefined;
  const newGateway = request.gateway?.trim() || undefined;
  const vlan = vlanOf(request.vlan, true);
  const { guest, config } = await readGuest(transport, connection, vmid);
  const { nic, value, card } = requireNic(guest, config, request.nic);
  if ([bridge, vlan, firewall, model, ip, newGateway].every((v) => v === undefined)) {
    throw error.usage(`Nothing to change in ${nic} of ${label(guest)}: give at least one option, such as --bridge or --vlan.`, { option: "--nic" });
  }
  onlyFor(guest, "vm", [["--model", model]]);
  onlyFor(guest, "lxc", [["--ip", ip], ["--gateway", newGateway]]);

  // The order and what was not asked stay as they are: `key=value`, or a bare model without a MAC.
  const parts = value.split(",").map((part): [string, string | undefined] => {
    const at = part.indexOf("=");
    return at < 0 ? [part, undefined] : [part.slice(0, at), part.slice(at + 1)];
  });
  const current = (key: string) => parts.find(([k]) => k === key)?.[1] ?? null;
  const put = (key: string, next: string | null) => {
    const at = parts.findIndex(([k]) => k === key);
    if (next === null) {
      if (at >= 0) parts.splice(at, 1);
    } else if (at >= 0) parts[at] = [key, next];
    else parts.push([key, next]);
  };
  const changes: FieldChange[] = [];
  const change = (field: string, before: string | null, next: string | null | undefined, apply: () => void) => {
    if (next === undefined || next === before) return;
    changes.push({ field, current: before, next });
    apply();
  };

  if (ip !== undefined) checkAddress(ip, null);
  if (newGateway !== undefined) {
    const address = ip ?? current("ip") ?? "dhcp";
    // `manual` and an empty address have no gateway either.
    checkAddress(address.includes("/") ? address : "dhcp", newGateway);
  }
  if (bridge !== undefined && bridge !== current("bridge")) await checkBridge(transport, guest.node, bridge);
  // A gateway only goes with a fixed address: dhcp takes the present one out.
  const gateway = ip === "dhcp" ? null : newGateway;

  change("model", card.model, model, () => {
    const at = parts.findIndex(([k]) => NIC_MODEL.test(k));
    if (at >= 0) parts[at] = [model!, parts[at]![1]];
    else put("model", model!);
  });
  change("bridge", current("bridge"), bridge, () => put("bridge", bridge!));
  change("vlan", current("tag"), vlan === undefined || vlan === null ? vlan : String(vlan), () => put("tag", vlan === null ? null : String(vlan)));
  const yesNo = (state: boolean) => (state ? "yes" : "no");
  change("firewall", yesNo(current("firewall") === "1"), firewall === undefined ? undefined : yesNo(firewall), () => put("firewall", firewall ? "1" : null));
  change("ip", current("ip"), ip, () => put("ip", ip!));
  change("gateway", current("gw"), gateway, () => put("gw", gateway!));

  return {
    ...planBase(connection, guest), nic, changes, warning: networkWarning(guest),
    method: "PUT", path: `${guestPath(guest)}/config`,
    params: changes.length ? { [nic]: parts.map(([k, v]) => (v === undefined ? k : `${k}=${v}`)).join(",") } : {},
  };
}

/** Changes a network card, keeping its MAC address, and returns it. */
export async function runNicSet(transport: ProxmoxTransport, request: NicSetRequest): Promise<NicResult<NicSetPlan>> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNicSet(transport, request);
    return plan.changes.length ? writeNic(transport, plan) : { plan, changed: false, nic: null };
  });
}

export interface NicRemoveRequest {
  connection: string;
  vmid: number;
  nic?: string;
}

export interface NicRemovePlan extends HardwarePlan {
  nic: string;
  /** The card before the removal. */
  card: GuestNetwork;
}

export interface NicRemoveResult {
  plan: NicRemovePlan;
  changed: true;
  removed: true;
}

/** What the removal would take out. Never writes. */
export async function planNicRemove(transport: ProxmoxTransport, request: NicRemoveRequest): Promise<NicRemovePlan> {
  const { connection, vmid } = request;
  const { guest, config } = await readGuest(transport, connection, vmid);
  const { nic, card } = requireNic(guest, config, request.nic);
  const last = networksOf(config).length === 1;
  return {
    ...planBase(connection, guest), nic, card,
    warning: [last ? `It is the only network card: ${label(guest)} is left without a network.` : null, networkWarning(guest)].filter((w) => w !== null).join(" ") || null,
    method: "PUT", path: `${guestPath(guest)}/config`, params: { delete: nic },
  };
}

/** Takes a network card out. */
export async function runNicRemove(transport: ProxmoxTransport, request: NicRemoveRequest): Promise<NicRemoveResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNicRemove(transport, request);
    await sendInstant(transport, plan);
    return { plan, changed: true, removed: true };
  });
}
