/**
 * Power actions of Proxmox VMs and containers (spec 0090, FR-009 to FR-011).
 *
 * `planGuestAction` finds the node and the type by vmid, applies the rules and
 * says what would be sent. `runGuestAction` does the same inside the lock of
 * the connection, sends the request and follows the task (UPID) until it stops
 * or the time limit ends. Actions of one connection run one at a time, in
 * order; different connections do not wait for each other. The lock is in
 * memory, so it holds within one process.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { currentStatus, findGuest, guestPath, requireReachable, type GuestStatus, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

export const GUEST_ACTIONS = ["start", "shutdown", "stop", "reboot", "suspend", "resume"] as const;
export type GuestAction = (typeof GUEST_ACTIONS)[number];

/** Default time limit of an action: 120 s. */
export const ACTION_TIMEOUT_MS = 120_000;
/** Pause between two reads of the task. */
export const TASK_POLL_MS = 1000;

export interface GuestActionRequest {
  connection: string;
  vmid: number;
  action: GuestAction;
}

export interface GuestActionPlan extends GuestActionRequest {
  node: string;
  type: GuestType;
  name: string;
  /** State before the action. */
  status: GuestStatus;
  method: "POST";
  path: string;
  /** The guest is already in the state asked: nothing would be sent. */
  noop: boolean;
}

export interface GuestActionResult {
  plan: GuestActionPlan;
  /** False when the guest was already in the state asked. */
  changed: boolean;
  upid: string | null;
  /** `OK`, or `WARNINGS: n` for a task that ended with warnings. */
  exitStatus: string | null;
  /** State after the action. */
  status: GuestStatus;
}

export interface GuestActionOptions {
  timeoutMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Called once with the UPID, when Proxmox accepted the action. */
  onTask?: (upid: string) => void;
}

/** States in which an action changes nothing. */
const DONE: Record<GuestAction, readonly GuestStatus[]> = {
  start: ["running"],
  shutdown: ["stopped"],
  stop: ["stopped"],
  reboot: [],
  suspend: ["paused", "suspended"],
  resume: ["running"],
};

/** Refuses what Proxmox cannot do with this guest. */
function checkRules(guest: ProxmoxGuest, action: GuestAction): void {
  const label = `${guest.type} ${guest.vmid}`;
  if (guest.template) throw error.usage(`${label} is a template: templates have no power actions.`, { vmid: guest.vmid, action });
  if (guest.type === "lxc" && (action === "suspend" || action === "resume")) {
    throw error.usage(`suspend and resume are only for VMs; ${guest.vmid} is a container.`, { vmid: guest.vmid, action });
  }
  requireReachable(guest);
  if (guest.status === "stopped" && (action === "reboot" || action === "suspend" || action === "resume")) {
    throw error.usage(`${label} is stopped; use start.`, { vmid: guest.vmid, action, status: guest.status });
  }
  if (guest.status === "paused" && action === "start") throw error.usage(`${label} is paused; use resume.`, { vmid: guest.vmid, action, status: guest.status });
}

/** What the action would do. Never writes. */
export async function planGuestAction(transport: ProxmoxTransport, request: GuestActionRequest): Promise<GuestActionPlan> {
  const { connection, vmid, action } = request;
  const guest = await findGuest(transport, connection, vmid);
  // The state comes from the node: the cluster list may be seconds old.
  if (guest.status !== "unknown" && !guest.template) guest.status = await currentStatus(transport, guest);
  checkRules(guest, action);
  return {
    connection, vmid, action,
    node: guest.node, type: guest.type, name: guest.name, status: guest.status,
    method: "POST", path: `${guestPath(guest)}/status/${action}`,
    noop: DONE[action].includes(guest.status),
  };
}

const locks = new Map<string, Promise<unknown>>();

/** Runs `work` after the actions already waiting on the same connection. */
export async function withConnectionLock<T>(connection: string, work: () => Promise<T>): Promise<T> {
  const previous = locks.get(connection) ?? Promise.resolve();
  const mine = previous.then(work, work);
  // The queue only needs the end, not the outcome, which goes to the caller.
  const settled = mine.then(() => {}, () => {});
  locks.set(connection, settled);
  try {
    return await mine;
  } finally {
    if (locks.get(connection) === settled) locks.delete(connection);
  }
}

const taskSchema = z.object({ status: z.string(), exitstatus: z.string().nullish() });

/** Follows a task until it stops and returns its exit status; a failed task throws. */
export async function waitForTask(transport: ProxmoxTransport, upid: string, options: GuestActionOptions = {}): Promise<string> {
  const { timeoutMs = ACTION_TIMEOUT_MS, now = () => performance.now(), sleep = (ms: number) => Bun.sleep(ms) } = options;
  // With high availability the task may run on another node than the guest: the UPID names it.
  const node = upid.split(":")[1]!;
  const started = now();
  for (;;) {
    let task: z.output<typeof taskSchema> | undefined;
    try {
      const parsed = taskSchema.safeParse(await transport.request("GET", `/nodes/${node}/tasks/${upid}/status`));
      if (!parsed.success) throw new ProxmoxError("unexpected-response", "Proxmox answered the task status in an unexpected format.");
      task = parsed.data;
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      // A lost read does not stop the task: keep asking until the time limit.
      if (e.kind !== "unreachable" && e.kind !== "timeout") {
        throw new ProxmoxError(e.kind, `The action started, but its task could not be followed: ${e.message} Task: ${upid}`, { ...e.details, upid });
      }
    }
    if (task?.status === "stopped") {
      const exitStatus = task.exitstatus ?? "unknown";
      if (exitStatus === "OK" || exitStatus.startsWith("WARNINGS")) return exitStatus;
      throw new ProxmoxError("task-failed", `The Proxmox task failed: ${exitStatus}. Task: ${upid}`, { upid, exitStatus });
    }
    const left = timeoutMs - (now() - started);
    if (left <= 0) throw new ProxmoxError("timeout", `The task did not finish in ${Math.round(timeoutMs / 1000)} s and is still running in Proxmox. Task: ${upid}`, { upid });
    await sleep(Math.min(TASK_POLL_MS, left));
  }
}

/** Runs one action from the plan to the new state, one at a time per connection. */
export async function runGuestAction(transport: ProxmoxTransport, request: GuestActionRequest, options: GuestActionOptions = {}): Promise<GuestActionResult> {
  return withConnectionLock(request.connection, async () => {
    // Planned again here: an action that was ahead in the queue may have changed the state.
    const plan = await planGuestAction(transport, request);
    if (plan.noop) return { plan, changed: false, upid: null, exitStatus: null, status: plan.status };
    let upid: unknown;
    try {
      upid = await transport.request("POST", plan.path);
    } catch (e) {
      if (e instanceof ProxmoxError && e.kind === "timeout") {
        throw new ProxmoxError("timeout", `${e.message} The action may have started: check the tasks of node ${plan.node} before repeating it.`, e.details);
      }
      throw e;
    }
    if (typeof upid !== "string" || !upid.startsWith("UPID:")) throw new ProxmoxError("unexpected-response", `Proxmox did not return a task for ${plan.path}.`, { path: plan.path });
    options.onTask?.(upid);
    const exitStatus = await waitForTask(transport, upid, options);
    // The action is done: a failure to read the new state does not turn it into an error.
    const guest = { vmid: plan.vmid, node: plan.node, type: plan.type } as ProxmoxGuest;
    const status = await currentStatus(transport, guest).catch((): GuestStatus => "unknown");
    return { plan, changed: true, upid, exitStatus, status };
  });
}
