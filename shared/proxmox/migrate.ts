/**
 * Migration of Proxmox VMs and containers to another node of the cluster (spec
 * 0092, FR-005).
 *
 * The plan reads the conditions Proxmox gives for a VM and never writes. A VM
 * with local disks still has a plan, with `needsLocalDisks`, so that the person
 * sees what would be copied; `requireLocalDisksOption` refuses to run it.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { requireStorage, sendCopyTask } from "./backups.ts";
import { checkTarget } from "./lifecycle.ts";
import { currentStatus, findGuest, guestPath, listNodes, listStorage, read, requireReachable, type GuestStatus, type GuestType } from "./resources.ts";
import type { TaskRequest } from "./snapshots.ts";
import type { ProxmoxTransport } from "./transport.ts";

/** `online` moves a running VM, `restart` stops and starts a running container. */
export type MigrationMode = "online" | "restart" | "offline";

export interface MigrationRequest {
  connection: string;
  vmid: number;
  target: string;
  /** Accept to copy the disks that only exist on the source node. */
  withLocalDisks?: boolean;
  /** Storage of the disks on the target; the same as the source when omitted. */
  targetStorage?: string;
}

export interface MigrationPlan extends TaskRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  status: GuestStatus;
  target: string;
  mode: MigrationMode;
  targetStorage: string | null;
  /** Disks that only exist on the source node. Proxmox lists them for VMs; null on a container. */
  localDisks: Array<{ volid: string; sizeBytes: number | null }> | null;
  /** The local disks were not accepted: the migration would be refused. */
  needsLocalDisks: boolean;
  warning: string | null;
}

export interface MigrationResult {
  plan: MigrationPlan;
  changed: true;
  upid: string;
  exitStatus: string;
  /** Node of the guest after the task. */
  node: string;
}

const flag = z.union([z.boolean(), z.number(), z.string()]).transform((v) => v === true || v === 1 || v === "1");
const conditionsSchema = z.object({
  running: flag.nullish(),
  // Proxmox VE 8 only sends both for a stopped VM.
  allowed_nodes: z.array(z.string()).nullish(),
  not_allowed_nodes: z.record(z.string(), z.unknown()).nullish().catch(null),
  local_disks: z.array(z.object({ volid: z.string(), size: z.coerce.number().nullish().catch(null), cdrom: flag.nullish() })).nullish(),
});

/** `{ unavailable_storages: ["a"] }` → `unavailable storages: a`. */
function reasonText(reason: unknown): string {
  if (!reason || typeof reason !== "object") return "Proxmox gave no reason";
  const item = (v: unknown) => {
    if (!v || typeof v !== "object") return String(v);
    const { sid, cause } = v as { sid?: unknown; cause?: unknown };
    return sid === undefined ? JSON.stringify(v) : `${sid}${cause ? ` (${cause})` : ""}`;
  };
  return Object.entries(reason).map(([key, value]) => `${key.replace(/[-_]/g, " ")}: ${(Array.isArray(value) ? value : [value]).map(item).join(", ")}`).join("; ") || "Proxmox gave no reason";
}

/** What the migration would do. Never writes. */
export async function planMigration(transport: ProxmoxTransport, request: MigrationRequest): Promise<MigrationPlan> {
  const { connection, vmid, target, targetStorage, withLocalDisks = false } = request;
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const { node, type } = guest;
  const label = `${type} ${vmid}`;
  if ((await listNodes(transport)).length < 2) throw error.usage(`Connection "${connection}" has one node only: a migration needs a cluster with another node.`, { option: "--target" });
  if (target === node) throw error.usage(`${label} is already on node ${node}. Choose another one with --target.`, { option: "--target" });
  await checkTarget(transport, target);
  if (type === "lxc" && withLocalDisks) throw error.usage(`--with-local-disks is only for VMs; ${vmid} is a container.`, { option: "--with-local-disks" });
  if (targetStorage !== undefined) requireStorage(await listStorage(transport, { node: target }), target, targetStorage, type === "vm" ? "images" : "rootdir", "--target-storage");
  // The state comes from the node: the cluster list may be seconds old.
  guest.status = await currentStatus(transport, guest);

  const base = { connection, vmid, name: guest.name, type, status: guest.status, node, target, targetStorage: targetStorage ?? null, method: "POST" as const, path: `${guestPath(guest)}/migrate` };
  if (type === "lxc") {
    const restart = guest.status !== "stopped";
    return {
      ...base, mode: restart ? "restart" : "offline", localDisks: null, needsLocalDisks: false,
      warning: restart ? `${label} restarts: it is stopped on ${node} and started on ${target}.` : null,
      params: { target, ...(restart ? { restart: 1 } : {}), ...(targetStorage === undefined ? {} : { "target-storage": targetStorage }) },
    };
  }

  const conditions = await read(transport, conditionsSchema, `${guestPath(guest)}/migrate`);
  if (conditions.allowed_nodes && !conditions.allowed_nodes.includes(target)) {
    throw error.usage(`Proxmox does not allow ${label} on node ${target}: ${reasonText(conditions.not_allowed_nodes?.[target])}. Allowed: ${conditions.allowed_nodes.join(", ") || "none"}.`, { option: "--target" });
  }
  const local = conditions.local_disks ?? [];
  const media = local.find((d) => d.cdrom && !d.volid.includes("cloudinit"));
  if (media) throw error.usage(`${label} has the local CD ${media.volid}, which Proxmox does not migrate: eject it first.`, { vmid });
  const localDisks = local.map((d) => ({ volid: d.volid, sizeBytes: d.size ?? null }));
  const needsLocalDisks = localDisks.length > 0 && !withLocalDisks;
  const online = conditions.running ?? guest.status !== "stopped";
  return {
    ...base, mode: online ? "online" : "offline", localDisks, needsLocalDisks,
    warning: needsLocalDisks ? `${label} has local disks (${localDisks.map((d) => d.volid).join(", ")}), which have to be copied to ${target}: pass --with-local-disks.` : null,
    params: {
      target, ...(online ? { online: 1 } : {}), ...(withLocalDisks ? { "with-local-disks": 1 } : {}),
      ...(targetStorage === undefined ? {} : { targetstorage: targetStorage }),
    },
  };
}

/** Refuses to run a plan whose local disks were not accepted. */
export function requireLocalDisksOption(plan: MigrationPlan): void {
  if (plan.needsLocalDisks) throw error.usage(plan.warning!, { option: "--with-local-disks" });
}

/** Moves a guest and returns the node where it is. */
export async function runMigration(transport: ProxmoxTransport, request: MigrationRequest, options: GuestActionOptions = {}): Promise<MigrationResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planMigration(transport, request);
    requireLocalDisksOption(plan);
    const task = await sendCopyTask(transport, plan, "migration", options);
    // Under high availability the task only asks for the move, so the node is read and not assumed.
    // The task is done: a failure of this read does not turn it into an error.
    const guest = await findGuest(transport, plan.connection, plan.vmid).catch(() => null);
    return { plan, changed: true, ...task, node: guest?.node ?? plan.target };
  });
}
