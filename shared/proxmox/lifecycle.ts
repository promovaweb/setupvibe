/**
 * Clone and removal of Proxmox VMs and containers (spec 0091, FR-005 and
 * FR-006).
 *
 * As in the other actions, the plan checks the rules without writing, and the
 * run plans again inside the lock of the connection before it sends anything.
 * The typed confirmation of the removal belongs to the command.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { currentStatus, findGuest, getGuest, guestPath, listGuests, listNodes, requireReachable, type GuestDisk, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { sendTask, type TaskRequest } from "./snapshots.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

/** Default time limit of a clone, which copies whole disks: 600 s. */
export const CLONE_TIMEOUT_MS = 600_000;

export const MIN_VMID = 100;
export const MAX_VMID = 999_999_999;
/** DNS name: labels of letters, digits and inner hyphens, separated by dots. */
export const GUEST_NAME_PATTERN = /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

export type CloneMode = "full" | "linked";

/* ------------------------------------------------------------------- Clone */

export interface CloneRequest {
  connection: string;
  vmid: number;
  /** Name of the new guest. */
  name: string;
  /** Id of the new guest; the next free one of the cluster when omitted. */
  newid?: number;
  /** `linked` for a template and `full` for the others when omitted. */
  mode?: CloneMode;
  /** Node of the new guest; the node of the source when omitted. */
  target?: string;
  /** Storage of the disks, only for a full clone. */
  storage?: string;
}

export interface ClonePlan extends TaskRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  /** The source is a template. */
  template: boolean;
  status: GuestStatus;
  newid: number;
  newName: string;
  mode: CloneMode;
  target: string;
  /** Null keeps the storage of the source. */
  storage: string | null;
}

export interface CloneResult {
  plan: ClonePlan;
  changed: true;
  upid: string;
  exitStatus: string;
  guest: { vmid: number; name: string; type: GuestType; node: string; status: GuestStatus };
}

export async function nextId(transport: ProxmoxTransport): Promise<number> {
  const parsed = z.coerce.number().int().min(MIN_VMID).max(MAX_VMID).safeParse(await transport.request("GET", "/cluster/nextid"));
  if (!parsed.success) throw new ProxmoxError("unexpected-response", "Proxmox did not return the next free id. Choose one with --newid.", { path: "/cluster/nextid" });
  return parsed.data;
}

export async function checkTarget(transport: ProxmoxTransport, target: string): Promise<void> {
  const nodes = await listNodes(transport);
  const node = nodes.find((n) => n.name === target);
  if (!node) throw new ProxmoxError("not-found", `No node "${target}". Existing: ${nodes.map((n) => n.name).join(", ")}.`, { node: target });
  if (node.status === "offline") throw new ProxmoxError("unreachable", `Node ${target} is offline.`, { node: target });
}

/** What the clone would create. Never writes. */
export async function planClone(transport: ProxmoxTransport, request: CloneRequest): Promise<ClonePlan> {
  const { connection, vmid, name: newName, target, storage } = request;
  if (!GUEST_NAME_PATTERN.test(newName)) {
    throw error.usage(`Invalid --name "${newName}". Use letters, digits, hyphens and dots, starting and ending with a letter or digit.`, { option: "--name" });
  }
  if (request.newid !== undefined && !(Number.isInteger(request.newid) && request.newid >= MIN_VMID && request.newid <= MAX_VMID)) {
    throw error.usage(`Invalid --newid "${request.newid}". Use a number from ${MIN_VMID} to ${MAX_VMID}.`, { option: "--newid" });
  }
  const source = await findGuest(transport, connection, vmid);
  requireReachable(source);
  const label = `${source.type} ${vmid}`;
  const mode = request.mode ?? (source.template ? "linked" : "full");
  if (mode === "linked" && !source.template) throw error.usage(`A linked clone only comes from a template, and ${label} is not one. Use --full.`, { option: "--linked" });
  if (mode === "linked" && storage !== undefined) throw error.usage("A linked clone stays on the storage of its template: use --full to choose --storage.", { option: "--storage" });
  if (request.newid !== undefined && (await listGuests(transport)).some((g) => g.vmid === request.newid)) {
    throw error.usage(`The id ${request.newid} is already in use on connection "${connection}". Choose another one, or leave --newid out for the next free id.`, { option: "--newid" });
  }
  if (target !== undefined) await checkTarget(transport, target);
  const newid = request.newid ?? (await nextId(transport));
  return {
    connection, vmid, name: source.name, type: source.type, template: source.template, status: source.status, node: source.node,
    newid, newName, mode, target: target ?? source.node, storage: storage ?? null,
    method: "POST", path: `${guestPath(source)}/clone`,
    params: {
      newid, [source.type === "vm" ? "name" : "hostname"]: newName, full: mode === "full" ? 1 : 0,
      ...(target === undefined ? {} : { target }), ...(storage === undefined ? {} : { storage }),
    },
  };
}

/** Clones a guest and returns the new one. */
export async function runClone(transport: ProxmoxTransport, request: CloneRequest, options: GuestActionOptions = {}): Promise<CloneResult> {
  const { timeoutMs = CLONE_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, async () => {
    const plan = await planClone(transport, request);
    const task = await sendTask(transport, plan, { ...options, timeoutMs }).catch((e) => {
      // With a UPID the clone was accepted: only the wait ended.
      if (!(e instanceof ProxmoxError) || e.kind !== "timeout" || !e.details.upid) throw e;
      throw new ProxmoxError("timeout", `The clone did not finish in ${Math.round(timeoutMs / 1000)} s, but it continues in Proxmox. Task: ${e.details.upid}`, { ...e.details, newid: plan.newid });
    });
    const guest = { vmid: plan.newid, name: plan.newName, type: plan.type, node: plan.target };
    // The clone is done: a failure to read its state does not turn it into an error.
    const status = await currentStatus(transport, guest as ProxmoxGuest).catch((): GuestStatus => "unknown");
    return { plan, changed: true, ...task, guest: { ...guest, status } };
  });
}

/* ----------------------------------------------------------------- Removal */

export interface GuestRemovalRequest {
  connection: string;
  vmid: number;
  /** Also clean backup jobs, replication and disks that no configuration cites. */
  purge?: boolean;
}

export interface GuestRemovalPlan extends TaskRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  template: boolean;
  status: GuestStatus;
  purge: boolean;
  /** Volumes deleted with the guest. */
  disks: Array<Pick<GuestDisk, "id" | "source" | "storage" | "sizeBytes">>;
  warning: string;
}

export interface GuestRemovalResult {
  plan: GuestRemovalPlan;
  changed: true;
  removed: true;
  upid: string;
  exitStatus: string;
}

/** Detached disks: `getGuest` does not list them, but Proxmox deletes them too. */
async function unusedDisks(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<GuestRemovalPlan["disks"]> {
  const config = z.record(z.string(), z.unknown()).safeParse(await transport.request("GET", `${guestPath(guest)}/config`));
  return Object.entries(config.data ?? {})
    .filter((e): e is [string, string] => /^unused\d+$/.test(e[0]) && typeof e[1] === "string")
    .map(([id, value]) => {
      const source = value.split(",")[0]!;
      return { id, source, storage: source.split(":")[0]!, sizeBytes: null };
    });
}

/** What the removal would delete. Never writes. */
export async function planGuestRemoval(transport: ProxmoxTransport, request: GuestRemovalRequest): Promise<GuestRemovalPlan> {
  const { connection, vmid, purge = false } = request;
  const guest = await getGuest(transport, connection, vmid);
  if (guest.status !== "stopped") {
    throw error.usage(`${guest.type} ${vmid} (${guest.name || "no name"}) is ${guest.status}: shut it down before removing it.`, { vmid, status: guest.status });
  }
  // An ISO, a device and a folder of the node are only detached; the cloud-init drive is a volume of the VM.
  const owned = guest.disks.filter((d) => d.storage !== null && (!d.cdrom || d.source.includes("cloudinit")));
  return {
    connection, vmid, name: guest.name, type: guest.type, template: guest.template, status: guest.status, node: guest.node, purge,
    disks: [...owned.map(({ id, source, storage, sizeBytes }) => ({ id, source, storage, sizeBytes })), ...(await unusedDisks(transport, guest))],
    warning: "The guest and its disks are deleted. This cannot be undone.",
    method: "DELETE", path: guestPath(guest),
    params: purge ? { purge: 1, "destroy-unreferenced-disks": 1 } : {},
  };
}

/** Deletes a stopped guest. */
export async function runGuestRemoval(transport: ProxmoxTransport, request: GuestRemovalRequest, options: GuestActionOptions = {}): Promise<GuestRemovalResult> {
  return withConnectionLock(request.connection, async () => {
    // Planned again here: the guest may have been started while this waited in the queue.
    const plan = await planGuestRemoval(transport, request);
    return { plan, changed: true, removed: true, ...(await sendTask(transport, plan, options)) };
  });
}
