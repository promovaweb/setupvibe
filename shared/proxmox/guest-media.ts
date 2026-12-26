/**
 * CD drive and boot order of an existing Proxmox VM (spec 0096, FR-001 and
 * FR-002).
 *
 * Both are keys of the configuration of the VM; a container has neither. As in
 * the other writes, the plan never writes and the run plans again inside the
 * lock of the connection. Proxmox also writes the cloud-init drive as a CD:
 * it is never taken for one here, because a change of media would lose it.
 */
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { isOn, label, planBase, readGuest, type GuestConfig, type HardwarePlan } from "./guest-hardware.ts";
import { sendFollowed, type FollowedTask } from "./images.ts";
import { listImages } from "./provision.ts";
import { bootOrderOf, configSchema, disksOf, findGuest, guestPath, networksOf, read, requireReachable, unusedDisksOf, type GuestDisk, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

function onlyVm(guest: ProxmoxGuest, what: string): void {
  if (guest.type !== "vm") throw error.usage(`${guest.vmid} is a container: only VMs have a ${what}.`, { argument: "vmid" });
}

/* --------------------------------------------------------------- CD drive */

/** Drive made on a VM that has none. */
const NEW_DRIVE = "ide2";
/** Positions that take a CD drive when `ide2` is a disk. */
const DRIVE_POSITIONS = [...[0, 1, 2, 3].map((n) => `ide${n}`), ...[0, 1, 2, 3, 4, 5].map((n) => `sata${n}`)];

export interface MediaChangeRequest {
  connection: string;
  vmid: number;
  /** Volume of the ISO, `storage:iso/file`. */
  iso?: string;
  eject?: boolean;
  /** Position of the drive; the first CD drive of the VM when omitted. */
  drive?: string;
}

export interface MediaChangePlan extends HardwarePlan {
  method: "POST";
  /** Position of the drive, such as `ide2`. */
  drive: string;
  /** Present media; null on an empty or new drive. */
  current: string | null;
  /** Media after the change; null leaves the drive empty. */
  next: string | null;
  /** The VM has no CD drive and this one is made. */
  creates: boolean;
  /** False when the drive already is as asked: nothing would be sent. */
  changes: boolean;
}

export interface MediaChangeResult extends FollowedTask {
  plan: MediaChangePlan;
  changed: boolean;
}

const isCloudInit = (disk: GuestDisk) => /[:/]vm-\d+-cloudinit\b/.test(disk.source);
const mediaOf = (disk: GuestDisk | undefined) => (!disk || disk.source === "none" ? null : disk.source);

/** Chooses the drive; `creates` when the VM has none. */
function chooseDrive(guest: ProxmoxGuest, config: GuestConfig, asked: string | undefined): { drive: string; creates: boolean } {
  const option = "--drive";
  const disks = disksOf(config, "vm");
  const drives = disks.filter((d) => d.cdrom && !isCloudInit(d)).map((d) => d.id);
  const existing = `CD drives of ${label(guest)}: ${drives.join(", ") || "none"}.`;
  const taken = asked === undefined ? undefined : disks.find((d) => d.id === asked);
  if (taken && isCloudInit(taken)) throw error.usage(`"${asked}" is the cloud-init drive of ${label(guest)}, which cannot take another media. ${existing}`, { option });
  if (taken && !taken.cdrom) throw error.usage(`"${asked}" is a disk, not a CD drive. ${existing}`, { option });
  if (taken) return { drive: taken.id, creates: false };
  if (drives.length) {
    if (asked === undefined) return { drive: drives[0]!, creates: false };
    throw new ProxmoxError("not-found", `${label(guest)} has no CD drive "${asked}". ${existing}`, { vmid: guest.vmid, drive: asked });
  }
  const free = DRIVE_POSITIONS.filter((id) => !(id in config));
  if (asked !== undefined && !free.includes(asked)) throw error.usage(`Invalid --drive "${asked}". ${label(guest)} has no CD drive: use a free position ideN or sataN, such as ${free[0] ?? "none"}.`, { option });
  if (asked === undefined && !free.includes(NEW_DRIVE)) {
    throw error.usage(`${label(guest)} has no CD drive and ${NEW_DRIVE} is taken: choose a free position with --drive. Free: ${free.join(", ") || "none"}.`, { option });
  }
  return { drive: asked ?? NEW_DRIVE, creates: true };
}

/** Refuses an ISO that the node of the VM does not have. */
async function requireIso(transport: ProxmoxTransport, node: string, volume: string): Promise<void> {
  const isos = await listImages(transport, { kind: "iso", node });
  if (isos.some((i) => i.volume === volume)) return;
  throw new ProxmoxError("not-found", `There is no ISO "${volume}" on node ${node}. Existing: ${isos.map((i) => i.volume).join(", ") || "none"}.`, { volume, node });
}

/** What would change in the CD drive. Never writes. */
export async function planMediaChange(transport: ProxmoxTransport, request: MediaChangeRequest): Promise<MediaChangePlan> {
  const { connection, vmid, eject = false } = request;
  const option = "--iso";
  const next = request.iso?.trim() || null;
  if (next !== null && eject) throw error.usage("Use --iso or --eject, not both.", { option });
  if (next === null && !eject) throw error.usage("Give the media with --iso or --eject.", { option });
  if (next !== null && !/^[A-Za-z][\w.-]*:iso\/[^/]+$/.test(next)) throw error.usage(`"${next}" is not an ISO: use a volume storage:iso/file, as shown by \`proxmox image list --kind iso\`.`, { option });

  const { guest, config } = await readGuest(transport, connection, vmid);
  onlyVm(guest, "CD drive");
  const { drive, creates } = chooseDrive(guest, config, request.drive?.trim());
  if (next !== null) await requireIso(transport, guest.node, next);
  const current = mediaOf(disksOf(config, "vm").find((d) => d.id === drive));
  // Without a drive there is nothing to eject, so none is made.
  const changes = current !== next;
  return {
    ...planBase(connection, guest), drive, current, next, creates: creates && changes, changes,
    warning: creates && changes && isOn(guest) ? `${label(guest)} is ${guest.status}: the new CD drive may stay pending until a restart.` : null,
    method: "POST", path: `${guestPath(guest)}/config`, params: changes ? { [drive]: `${next ?? "none"},media=cdrom` } : {},
  };
}

/** Changes the media of a CD drive, or takes it out. */
export async function runMediaChange(transport: ProxmoxTransport, request: MediaChangeRequest, options: GuestActionOptions = {}): Promise<MediaChangeResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planMediaChange(transport, request);
    if (!plan.changes) return { plan, changed: false };
    return { plan, changed: true, ...(await sendFollowed(transport, plan, options)) };
  });
}

/* -------------------------------------------------------------- Boot order */

export interface BootDevice {
  /** Position, such as `scsi0` or `net0`. */
  id: string;
  kind: "disk" | "cdrom" | "net";
  /** Volume of a disk, media of a CD drive (`empty` without one) or bridge of a card. */
  label: string;
}

export interface BootOrder {
  /** Empty when the VM has none, or has the old format: Proxmox then uses its default. */
  order: string[];
  /** What can be in the order: disks and CD drives, then network cards. */
  devices: BootDevice[];
}

/** Position that Proxmox can start from: the disks of the firmware and of the TPM are left out. */
const BOOT_DISK = /^(?:ide|sata|scsi|virtio)\d+$/;

function bootOf(config: GuestConfig): BootOrder {
  return {
    order: bootOrderOf(config, "vm") ?? [],
    devices: [
      ...disksOf(config, "vm").filter((d) => BOOT_DISK.test(d.id)).map((d): BootDevice => (d.cdrom ? { id: d.id, kind: "cdrom", label: mediaOf(d) ?? "empty" } : { id: d.id, kind: "disk", label: d.source })),
      ...networksOf(config).map((n): BootDevice => ({ id: n.id, kind: "net", label: n.bridge ?? "no bridge" })),
    ],
  };
}

/** Boot order of a VM and the devices that can be in it. */
export async function readBoot(transport: ProxmoxTransport, connection: string, vmid: number): Promise<BootOrder> {
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  onlyVm(guest, "boot order");
  return bootOf(await read(transport, configSchema, `${guestPath(guest)}/config`));
}

export interface BootChangeRequest {
  connection: string;
  vmid: number;
  /** Devices from the first to the last. */
  order: string[];
}

export interface BootChangePlan extends HardwarePlan {
  method: "POST";
  /** Empty when the VM has no order. */
  current: string[];
  next: string[];
  /** False when the order already is as asked: nothing would be sent. */
  changes: boolean;
}

export interface BootChangeResult extends FollowedTask {
  plan: BootChangePlan;
  changed: boolean;
  /** The order after the change. */
  order: string[];
}

/** What would change in the boot order. Never writes. */
export async function planBootChange(transport: ProxmoxTransport, request: BootChangeRequest): Promise<BootChangePlan> {
  const { connection, vmid } = request;
  const option = "--order";
  const next = request.order.map((id) => id.trim()).filter(Boolean);
  const { guest, config } = await readGuest(transport, connection, vmid);
  onlyVm(guest, "boot order");
  if (!next.length) throw error.usage("Give --order at least one device, such as scsi0,ide2.", { option });
  const { order: current, devices } = bootOf(config);
  const existing = `Devices: ${devices.map((d) => d.id).join(", ") || "none"}.`;
  for (const [at, id] of next.entries()) {
    if (unusedDisksOf(config).some((d) => d.id === id)) throw error.usage(`"${id}" is an unused disk, which ${label(guest)} cannot start from. ${existing}`, { option });
    if (!devices.some((d) => d.id === id)) throw new ProxmoxError("not-found", `${label(guest)} has no boot device "${id}". ${existing}`, { vmid, device: id });
    if (next.indexOf(id) !== at) throw error.usage(`"${id}" is in --order twice.`, { option });
  }
  const changes = current.join() !== next.join();
  return {
    ...planBase(connection, guest), current, next, changes,
    warning: [
      ...(isOn(guest) ? [`${label(guest)} is ${guest.status}: the new order applies at its next start.`] : []),
      ...(next.some((id) => devices.some((d) => d.id === id && d.kind === "disk")) ? [] : ["The order has no disk: the VM may not start its system."]),
    ].join(" ") || null,
    method: "POST", path: `${guestPath(guest)}/config`, params: changes ? { boot: `order=${next.join(";")}` } : {},
  };
}

/** Changes the boot order of a VM. */
export async function runBootChange(transport: ProxmoxTransport, request: BootChangeRequest, options: GuestActionOptions = {}): Promise<BootChangeResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planBootChange(transport, request);
    if (!plan.changes) return { plan, changed: false, order: plan.current };
    return { plan, changed: true, ...(await sendFollowed(transport, plan, options)), order: plan.next };
  });
}
