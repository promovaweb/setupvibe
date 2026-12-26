/**
 * Snapshots of Proxmox VMs and containers (spec 0091, FR-001 to FR-004).
 *
 * `listSnapshots` reads them; `planSnapshotAction` checks the rules and says
 * what would be sent; `runSnapshotAction` does the same inside the lock of the
 * connection, sends the request and follows the task. The typed confirmation
 * of rollback and remove belongs to the command, not to this module.
 *
 * `sendTask` is the shared step of every write of the spec: one request that
 * returns a task (UPID), followed until it stops.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { currentStatus, findGuest, guestPath, requireReachable, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

export const SNAPSHOT_ACTIONS = ["create", "rollback", "remove"] as const;
export type SnapshotAction = (typeof SNAPSHOT_ACTIONS)[number];

export const SNAPSHOT_NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{1,39}$/;
/** Names Proxmox keeps for itself; `current` is also the entry of the running state. */
const RESERVED_NAMES = ["current", "pending"];

export interface ProxmoxSnapshot {
  name: string;
  description: string | null;
  /** ISO date. */
  createdAt: string | null;
  /** Snapshot this one was taken from. */
  parent: string | null;
  /** Whether it keeps the memory of the VM. */
  vmstate: boolean;
}

export interface SnapshotActionRequest {
  connection: string;
  vmid: number;
  action: SnapshotAction;
  name: string;
  /** Only for `create`. */
  description?: string;
  /** Keep the memory; only for `create`, on a running VM. */
  vmstate?: boolean;
}

/** What a write sends and to which node, common to every plan of the spec. */
export interface TaskRequest {
  node: string;
  method: "POST" | "DELETE";
  path: string;
  params: ProxmoxParams;
}

export interface SnapshotActionPlan extends TaskRequest {
  connection: string;
  vmid: number;
  action: SnapshotAction;
  type: GuestType;
  guestName: string;
  /** State before the action. */
  status: GuestStatus;
  /** Name of the snapshot. */
  name: string;
  description: string | null;
  vmstate: boolean;
  /** What is lost with the action; null when nothing is. */
  warning: string | null;
}

export interface SnapshotActionResult {
  plan: SnapshotActionPlan;
  changed: true;
  upid: string;
  /** `OK`, or `WARNINGS: n` for a task that ended with warnings. */
  exitStatus: string;
  /** The new snapshot, on `create`; null when it could not be read back. */
  snapshot?: ProxmoxSnapshot | null;
  /** State after the action, on `rollback`. */
  status?: GuestStatus;
}

/* ------------------------------------------------------------------- Reads */

const text = z.string().nullish().transform((v) => v?.trim() || null);
const snapshotsSchema = z.array(z.object({
  name: z.string(),
  description: text,
  parent: text,
  // Seconds since 1970. Proxmox is written in Perl: a number may come as text.
  snaptime: z.coerce.number().int().positive().nullish().catch(null),
  vmstate: z.union([z.boolean(), z.number(), z.string()]).nullish().transform((v) => v === true || v === 1 || v === "1"),
}));

async function snapshotsOf(transport: ProxmoxTransport, guest: ProxmoxGuest): Promise<ProxmoxSnapshot[]> {
  const path = `${guestPath(guest)}/snapshot`;
  const parsed = snapshotsSchema.safeParse(await transport.request("GET", path));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ProxmoxError("unexpected-response", `Proxmox answered ${path} in an unexpected format${issue ? ` (${issue.path.join(".") || "body"}: ${issue.message})` : ""}.`, { path });
  }
  return parsed.data
    .filter((s) => s.name !== "current")
    .sort((a, b) => (b.snaptime ?? 0) - (a.snaptime ?? 0) || a.name.localeCompare(b.name, "en"))
    .map((s) => ({ name: s.name, description: s.description, createdAt: s.snaptime ? new Date(s.snaptime * 1000).toISOString() : null, parent: s.parent, vmstate: s.vmstate }));
}

/** Snapshots of a VM or container, newest first, without the `current` entry. */
export async function listSnapshots(transport: ProxmoxTransport, connection: string, vmid: number): Promise<ProxmoxSnapshot[]> {
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  return snapshotsOf(transport, guest);
}

/* ------------------------------------------------------------------ Writes */

function validateSnapshotName(name: string): void {
  if (!SNAPSHOT_NAME_PATTERN.test(name)) {
    throw error.usage(`Invalid snapshot name "${name}". It must start with a letter and use only letters, digits, hyphens and underscores, 2 to 40 characters.`, { argument: "name" });
  }
  if (RESERVED_NAMES.includes(name)) throw error.usage(`The snapshot name "${name}" is reserved by Proxmox. Choose another one.`, { argument: "name" });
}

/** What the action would do. Never writes. */
export async function planSnapshotAction(transport: ProxmoxTransport, request: SnapshotActionRequest): Promise<SnapshotActionPlan> {
  const { connection, vmid, action, name } = request;
  const create = action === "create";
  if (create) validateSnapshotName(name);
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const label = `${guest.type} ${vmid}`;
  // The state comes from the node: the cluster list may be seconds old.
  guest.status = await currentStatus(transport, guest);
  const vmstate = create && request.vmstate === true;
  if (vmstate && guest.type === "lxc") throw error.usage(`${label} is a container: only VMs keep the memory in a snapshot. Leave --vmstate out.`, { option: "--vmstate" });
  if (vmstate && guest.status !== "running") throw error.usage(`The memory is only kept while the VM is running; ${label} is ${guest.status}. Leave --vmstate out.`, { option: "--vmstate" });

  const existing = (await snapshotsOf(transport, guest)).map((s) => s.name);
  if (create && existing.includes(name)) throw error.usage(`${label} already has a snapshot "${name}". Choose another name.`, { argument: "name" });
  if (!create && !existing.includes(name)) {
    throw new ProxmoxError("not-found", `${label} has no snapshot "${name}". ${existing.length ? `Existing: ${existing.join(", ")}.` : "It has no snapshot at all."}`, { connection, vmid, name, snapshots: existing });
  }

  const description = create ? request.description?.trim() || null : null;
  const base = `${guestPath(guest)}/snapshot`;
  return {
    connection, vmid, action, node: guest.node, type: guest.type, guestName: guest.name, status: guest.status,
    name, description, vmstate,
    warning: action === "rollback" ? `Everything that changed after "${name}" will be lost.` : action === "remove" ? `The snapshot "${name}" cannot be recovered.` : null,
    method: action === "remove" ? "DELETE" : "POST",
    path: create ? base : action === "rollback" ? `${base}/${name}/rollback` : `${base}/${name}`,
    params: create ? { snapname: name, ...(description === null ? {} : { description }), ...(vmstate ? { vmstate: 1 } : {}) } : {},
  };
}

/** Sends one write and follows its task until it stops. */
export async function sendTask(transport: ProxmoxTransport, request: TaskRequest, options: GuestActionOptions = {}): Promise<{ upid: string; exitStatus: string }> {
  let upid: unknown;
  try {
    upid = await transport.request(request.method, request.path, request.params);
  } catch (e) {
    if (e instanceof ProxmoxError && e.kind === "timeout") {
      throw new ProxmoxError("timeout", `${e.message} The action may have started: check the tasks of node ${request.node} before repeating it.`, e.details);
    }
    throw e;
  }
  if (typeof upid !== "string" || !upid.startsWith("UPID:")) throw new ProxmoxError("unexpected-response", `Proxmox did not return a task for ${request.path}.`, { path: request.path });
  options.onTask?.(upid);
  return { upid, exitStatus: await waitForTask(transport, upid, options) };
}

/** Runs one snapshot action from the plan to the end of its task, one at a time per connection. */
export async function runSnapshotAction(transport: ProxmoxTransport, request: SnapshotActionRequest, options: GuestActionOptions = {}): Promise<SnapshotActionResult> {
  return withConnectionLock(request.connection, async () => {
    // Planned again here: an action that was ahead in the queue may have changed the snapshots.
    const plan = await planSnapshotAction(transport, request);
    const task = await sendTask(transport, plan, options);
    const result: SnapshotActionResult = { plan, changed: true, ...task };
    // The action is done: a failure of the reads below does not turn it into an error.
    const guest = { vmid: plan.vmid, node: plan.node, type: plan.type } as ProxmoxGuest;
    if (plan.action === "create") result.snapshot = (await snapshotsOf(transport, guest).catch(() => [])).find((s) => s.name === plan.name) ?? null;
    if (plan.action === "rollback") result.status = await currentStatus(transport, guest).catch((): GuestStatus => "unknown");
    return result;
  });
}
