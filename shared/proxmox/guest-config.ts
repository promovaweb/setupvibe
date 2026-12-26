/**
 * Resources and disks of an existing Proxmox VM or container (spec 0094,
 * FR-005 and FR-006).
 *
 * `planGuestSet` compares what was asked with the present configuration and
 * sends only the difference. `planGuestResize` makes a disk larger: Proxmox
 * does not make one smaller. As in the other writes, the plan never writes and
 * the run plans again inside the lock of the connection.
 */
import { error } from "../core/app/errors.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { checkGuestName, wholeNumber } from "./provision.ts";
import { configSchema, currentStatus, findGuest, flag, getGuest, guestPath, num, read, requireReachable, text, type GuestDisk, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/* --------------------------------------------------------------- Resources */

/** The part of the configuration that `guest set` changes. */
export interface GuestSettings {
  /** Null in a container without a limit, which uses every core of the node. */
  cores: number | null;
  memoryMiB: number;
  /** Null in a VM. */
  swapMiB: number | null;
  name: string;
  description: string | null;
  onBoot: boolean;
}

export interface GuestSetRequest {
  connection: string;
  vmid: number;
  cores?: string;
  /** MiB. */
  memory?: string;
  /** MiB; only for containers. */
  swap?: string;
  name?: string;
  /** Empty erases the present one. */
  description?: string;
  onboot?: boolean;
}

export interface GuestSetPlan extends InstantRequest {
  connection: string;
  vmid: number;
  /** Name before the change. */
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  /** The configuration before the change. */
  config: GuestSettings;
  /** Empty when the guest already is as asked: nothing would be sent. */
  changes: FieldChange[];
  warning: string | null;
}

export interface GuestSetResult {
  plan: GuestSetPlan;
  /** False when the guest already was as asked. */
  changed: boolean;
  /** The configuration after the change; null when it could not be read back. */
  config: GuestSettings | null;
}

async function settingsOf(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<GuestSettings> {
  const config = await read(transport, configSchema, `${guestPath(guest)}/config`);
  const number = (key: string) => num.safeParse(config[key]).data ?? null;
  const word = (key: string) => text.safeParse(config[key]).data?.trim() || null;
  const vm = guest.type === "vm";
  // What Proxmox leaves out has its default: 1 core in a VM, 512 MiB of memory and of swap.
  return {
    cores: number("cores") ?? (vm ? 1 : null),
    // The memory of a VM may come as a property, `current=2048`.
    memoryMiB: number("memory") ?? (Number(word("memory")?.match(/(?:^|,)current=(\d+)/)?.[1]) || 512),
    swapMiB: vm ? null : (number("swap") ?? 512),
    name: word(vm ? "name" : "hostname") ?? guest.name,
    description: word("description"),
    onBoot: flag.safeParse(config.onboot).data ?? false,
  };
}

/** What would change in the guest. Never writes. */
export async function planGuestSet(transport: ProxmoxTransport, request: GuestSetRequest): Promise<GuestSetPlan> {
  const { connection, vmid, name, description, onboot } = request;
  if ([request.cores, request.memory, request.swap, name, description, onboot].every((v) => v === undefined)) {
    throw error.usage(`Nothing to change in ${vmid}: give at least one option, such as --cores or --memory.`, { argument: "vmid" });
  }
  const cores = request.cores === undefined ? undefined : wholeNumber(request.cores, "--cores", 1);
  const memory = request.memory === undefined ? undefined : wholeNumber(request.memory, "--memory", 16, "MiB");
  const swap = request.swap === undefined ? undefined : wholeNumber(request.swap, "--swap", 0, "MiB");
  if (name !== undefined) checkGuestName(name, "--name");

  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const vm = guest.type === "vm";
  if (swap !== undefined && vm) throw error.usage(`--swap is only for containers; ${vmid} is a VM.`, { option: "--swap" });
  const [status, config] = await Promise.all([currentStatus(transport, guest), settingsOf(transport, guest)]);

  const params: ProxmoxParams = {};
  const changes: FieldChange[] = [];
  /** Registers one value when it changes; a null one is taken out. */
  const change = (field: string, current: string | null, next: string | null | undefined, param = field, sent: string | number | null | undefined = next) => {
    if (next === undefined || next === current) return;
    changes.push({ field, current, next });
    if (sent === null || sent === undefined) params.delete = param;
    else params[param] = sent;
  };
  const asText = (value: number | null | undefined) => (value === null || value === undefined ? value : String(value));
  const yesNo = (value: boolean) => (value ? "yes" : "no");
  change("cores", asText(config.cores) ?? null, asText(cores), "cores", cores);
  change("memory", String(config.memoryMiB), asText(memory), "memory", memory);
  change("swap", asText(config.swapMiB) ?? null, asText(swap), "swap", swap);
  change("name", config.name, name, vm ? "name" : "hostname");
  change("description", config.description, description === undefined ? undefined : description.trim() || null);
  if (onboot !== undefined) change("onboot", yesNo(config.onBoot), yesNo(onboot), "onboot", onboot ? 1 : 0);

  const resources = changes.some((c) => c.field === "cores" || c.field === "memory");
  return {
    connection, vmid, name: config.name, type: guest.type, node: guest.node, status, config, changes,
    warning: resources && status !== "stopped" ? `${guest.type} ${vmid} is ${status}: new cores and memory may only take effect after a restart.` : null,
    method: "PUT", path: `${guestPath(guest)}/config`, params,
  };
}

/** Changes a guest, sending only what is different, and reads the configuration again. */
export async function runGuestSet(transport: ProxmoxTransport, request: GuestSetRequest): Promise<GuestSetResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planGuestSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false, config: plan.config };
    await sendInstant(transport, plan);
    // The change is made: a failure to read it does not turn it into an error.
    const guest = { vmid: plan.vmid, node: plan.node, type: plan.type, name: plan.name } as ProxmoxGuest;
    return { plan, changed: true, config: await settingsOf(transport, guest).catch(() => null) };
  });
}

/* ------------------------------------------------------------------- Disks */

const GIB = 1024 ** 3;

export interface GuestResizeRequest {
  connection: string;
  vmid: number;
  /** Id of the disk, such as `scsi0` or `rootfs`. */
  disk?: string;
  /** Final size, `50G`, or how much to add, `+10G`. */
  size?: string;
}

export interface GuestResizePlan extends InstantRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  disk: string;
  /** As asked, `50G` or `+10G`. */
  size: string;
  currentGiB: number;
  nextGiB: number;
  warning: string;
}

export interface GuestResizeResult {
  plan: GuestResizePlan;
  changed: true;
  /** Absent when Proxmox answered without a task. */
  upid?: string;
  exitStatus?: string;
  /** The disk after the change; null when it could not be read back. */
  disk: GuestDisk | null;
}

/** GiB with up to two decimals: a present disk may not be a whole number of them. */
const gib = (value: number) => Math.round(value * 100) / 100;

/** What the resize would do. Never writes. */
export async function planGuestResize(transport: ProxmoxTransport, request: GuestResizeRequest): Promise<GuestResizePlan> {
  const { connection, vmid } = request;
  const id = request.disk?.trim();
  if (!id) throw error.usage("Give the disk with --disk, such as scsi0 or rootfs.", { option: "--disk" });
  const size = request.size?.trim();
  if (!size) throw error.usage("Give the size with --size: 50G for the final one, or +10G to add.", { option: "--size" });
  const [, plus, amount] = size.match(/^(\+?)([1-9]\d{0,6})G$/) ?? [];
  if (!amount) throw error.usage(`Invalid --size "${size}". Use whole GiB: 50G for the final size, or +10G to add.`, { option: "--size" });

  const guest = await getGuest(transport, connection, vmid);
  const label = `${guest.type} ${vmid}`;
  if (guest.template) throw error.usage(`${label} is a template: its disks are not resized. Resize the ones of its clones.`, { vmid });
  const disk = guest.disks.find((d) => d.id === id);
  if (!disk) throw new ProxmoxError("not-found", `${label} has no disk "${id}". Existing: ${guest.disks.filter((d) => !d.cdrom).map((d) => d.id).join(", ") || "none"}.`, { vmid, disk: id });
  if (disk.cdrom) throw error.usage(`"${id}" is a CD drive, not a disk.`, { option: "--disk" });
  if (disk.storage === null) throw error.usage(`"${id}" is a folder or device of the node (${disk.source}), not a volume of Proxmox.`, { option: "--disk" });
  if (disk.sizeBytes === null) throw new ProxmoxError("unexpected-response", `Proxmox does not tell the present size of "${id}", so the new one cannot be checked.`, { vmid, disk: id });
  const current = disk.sizeBytes / GIB;
  const next = plus ? current + Number(amount) : Number(amount);
  if (next === current) throw error.usage(`"${id}" already has ${gib(current)} GiB. To add to it, use --size +${amount}G.`, { option: "--size" });
  if (next < current) throw error.usage(`${amount} GiB is smaller than the present ${gib(current)} GiB of "${id}": a disk only grows. To add to it, use --size +${amount}G.`, { option: "--size" });
  return {
    connection, vmid, name: guest.name, type: guest.type, node: guest.node, status: guest.status, disk: id, size, currentGiB: gib(current), nextGiB: gib(next),
    warning: `The disk cannot be made smaller afterwards.${guest.type === "vm" ? " The partition and the file system inside the VM are made larger apart." : ""}`,
    method: "PUT", path: `${guestPath(guest)}/resize`, params: { disk: id, size },
  };
}

/** Makes a disk larger, follows the task when there is one and returns the disk. */
export async function runGuestResize(transport: ProxmoxTransport, request: GuestResizeRequest, options: GuestActionOptions = {}): Promise<GuestResizeResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planGuestResize(transport, request);
    let answer: unknown;
    try {
      answer = await transport.request("PUT", plan.path, plan.params);
    } catch (e) {
      if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
      throw new ProxmoxError("timeout", `${e.message} The disk may have been resized: read the guest again before repeating it.`, e.details);
    }
    let task: { upid?: string; exitStatus?: string } = {};
    // Proxmox may resize at once and answer without a task.
    if (typeof answer === "string" && answer.startsWith("UPID:")) {
      options.onTask?.(answer);
      task = { upid: answer, exitStatus: await waitForTask(transport, answer, options) };
    }
    // The disk is resized: a failure to read it does not turn it into an error.
    const guest = await getGuest(transport, plan.connection, plan.vmid).catch(() => null);
    return { plan, changed: true, ...task, disk: guest?.disks.find((d) => d.id === plan.disk) ?? null };
  });
}
