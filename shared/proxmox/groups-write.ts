/**
 * Writes for Proxmox VE resource pools, guest tags, bulk power actions and
 * node-wide guest operations (spec 0108, FR-002 to FR-005, NFR-001 to NFR-003).
 *
 * Every plan reads state without writing; every run re-plans inside the
 * connection lock before sending requests. Destructive actions enforce typed
 * confirmations (`--confirm-count` for bulk actions other than start, and
 * `--confirm-name` for pool removal, node stopall and node migrateall).
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { ACTION_TIMEOUT_MS, waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { listHaResources } from "./cluster.ts";
import { maskLines, maskText } from "./node.ts";
import { offlineError, unknownNode } from "./provision.ts";
import { configSchema, flag, guestPath, listGuests, listNodes, num, read, text, type GuestStatus, type GuestType } from "./resources.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";
import { findThisMachine, localMachine, matchOf } from "./this-machine.ts";
import {
  BULK_ACTIONS, BULK_PARALLEL_DEFAULT, BULK_PARALLEL_MAX, NODE_GUEST_ACTIONS, NODE_GUESTS_TIMEOUT_MS,
  NODE_MIGRATE_ALL, NODE_POWER_ALL, POOL_ALLOCATE, VM_OPTIONS, VM_POWER,
  getPool, guardedGroup, listPools, readTagConfig, resolveSelection, validateComment, validatePoolName, validateTagName,
  type BulkAction, type ExcludedGuest, type GroupSelector, type NodeGuestAction, type PoolDetail, type SelectionGuest,
} from "./groups.ts";

/* ----------------------------------------------------------- Pool writes */

export interface PoolCreateRequest {
  connection: string;
  poolid: string;
  comment?: string;
}

export interface PoolCreatePlan extends InstantRequest {
  connection: string;
  poolid: string;
  comment: string | null;
  warning: string | null;
}

export async function planPoolCreate(transport: ProxmoxTransport, { connection, poolid, comment }: PoolCreateRequest): Promise<PoolCreatePlan> {
  validatePoolName(poolid);
  validateComment(comment);
  const pools = await listPools(transport);
  if (pools.some((p) => p.poolid === poolid)) {
    throw error.usage(`Pool "${poolid}" already exists. Edit it with proxmox pool set ${poolid}.`, { argument: "pool", reason: "exists" });
  }
  return {
    connection, poolid, comment: comment || null, warning: null,
    method: "POST", path: "/pools",
    params: { poolid, ...(comment ? { comment } : {}) },
  };
}

export async function runPoolCreate(transport: ProxmoxTransport, request: PoolCreateRequest): Promise<{ plan: PoolCreatePlan; changed: true }> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planPoolCreate(transport, request);
    await guardedGroup(POOL_ALLOCATE, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface PoolSetRequest {
  connection: string;
  poolid: string;
  comment: string;
}

export interface PoolSetPlan extends InstantRequest {
  connection: string;
  poolid: string;
  changes: FieldChange[];
  warning: string | null;
}

export async function planPoolSet(transport: ProxmoxTransport, { connection, poolid, comment }: PoolSetRequest): Promise<PoolSetPlan> {
  validateComment(comment);
  const pool = await getPool(transport, poolid);
  const current = pool.comment ?? "";
  const changes: FieldChange[] = current === comment ? [] : [{ field: "comment", current: pool.comment, next: comment || null }];
  return {
    connection, poolid, changes, warning: null,
    method: "PUT", path: `/pools/${encodeURIComponent(poolid)}`,
    params: { comment },
  };
}

export async function runPoolSet(transport: ProxmoxTransport, request: PoolSetRequest): Promise<{ plan: PoolSetPlan; changed: boolean }> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planPoolSet(transport, request);
    if (!plan.changes.length) return { plan, changed: false };
    await guardedGroup(POOL_ALLOCATE, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface PoolRemovePlan extends InstantRequest {
  connection: string;
  poolid: string;
  pool: PoolDetail;
  warning: string | null;
}

export async function planPoolRemove(transport: ProxmoxTransport, { connection, poolid }: { connection: string; poolid: string }): Promise<PoolRemovePlan> {
  const pool = await getPool(transport, poolid);
  const members = [
    ...pool.guests.map((g) => `${g.type}:${g.vmid}`),
    ...pool.storages.map((s) => `storage:${s.storage}`),
  ];
  if (members.length) {
    throw error.usage(`Pool "${poolid}" is not empty (${members.join(", ")}). Remove its members first with proxmox pool drop ${poolid}.`, { argument: "pool", members });
  }
  return {
    connection, poolid, pool,
    warning: `Pool "${poolid}" will be deleted.`,
    method: "DELETE", path: `/pools/${encodeURIComponent(poolid)}`, params: {},
  };
}

export async function runPoolRemove(transport: ProxmoxTransport, request: { connection: string; poolid: string; confirmName?: string }): Promise<{ plan: PoolRemovePlan; changed: true; removed: true }> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planPoolRemove(transport, request);
    if (request.confirmName !== plan.poolid) {
      throw error.usage(`Removing pool "${plan.poolid}" requires its exact name: pass --confirm-name ${plan.poolid}.`, { option: "--confirm-name" });
    }
    await guardedGroup(POOL_ALLOCATE, () => sendInstant(transport, plan));
    return { plan, changed: true, removed: true };
  });
}

/* ----------------------------------------------------------- Pool members */

export interface PoolMembersRequest {
  connection: string;
  poolid: string;
  vmids?: number[];
  storages?: string[];
  move?: boolean;
}

export interface PoolAddPlan extends InstantRequest {
  connection: string;
  poolid: string;
  addVmids: number[];
  addStorages: string[];
  alreadyInPool: string[];
  movingFrom: Array<{ vmid: number; name: string; fromPool: string }>;
  move: boolean;
  noop: boolean;
  refusal: string | null;
  warning: string | null;
}

const resourcePoolSchema = z.array(z.object({ vmid: num, type: text, name: text, pool: text }));

export async function planPoolAdd(transport: ProxmoxTransport, { connection, poolid, vmids = [], storages = [], move = false }: PoolMembersRequest): Promise<PoolAddPlan> {
  if (!vmids.length && !storages.length) {
    throw error.usage("Specify at least one member with --vmid or --storage.", { option: "--vmid" });
  }
  const [pool, allGuests] = await Promise.all([
    getPool(transport, poolid),
    vmids.length ? guardedGroup("VM.Audit on /vms", () => read(transport, resourcePoolSchema, "/cluster/resources", { type: "vm" })) : Promise.resolve([]),
  ]);
  const existingVmids = new Set(pool.guests.map((g) => g.vmid));
  const existingStorages = new Set(pool.storages.map((s) => s.storage));

  const addVmids: number[] = [];
  const alreadyInPool: string[] = [];
  const movingFrom: Array<{ vmid: number; name: string; fromPool: string }> = [];

  for (const vmid of [...new Set(vmids)]) {
    const found = allGuests.find((g) => g.vmid === vmid);
    if (!found) throw new ProxmoxError("not-found", `Guest ${vmid} does not exist on connection "${connection}".`, { vmid });
    if (existingVmids.has(vmid)) {
      alreadyInPool.push(`vmid:${vmid}`);
    } else {
      addVmids.push(vmid);
      if (found.pool && found.pool !== poolid) movingFrom.push({ vmid, name: found.name ?? "", fromPool: found.pool });
    }
  }

  const addStorages: string[] = [];
  for (const storage of [...new Set(storages)]) {
    if (existingStorages.has(storage)) alreadyInPool.push(`storage:${storage}`);
    else addStorages.push(storage);
  }

  const noop = !addVmids.length && !addStorages.length;
  const refusal = movingFrom.length > 0 && !move
    ? `Guests already in another pool: ${movingFrom.map((m) => `${m.vmid} (pool ${m.fromPool})`).join(", ")}. Pass --move to move them to ${poolid}.`
    : null;
  const params: ProxmoxParams = {
    ...(addVmids.length ? { vms: addVmids.join(",") } : {}),
    ...(addStorages.length ? { storage: addStorages.join(",") } : {}),
    ...(move && movingFrom.length ? { "allow-move": 1 } : {}),
  };
  return {
    connection, poolid, addVmids, addStorages, alreadyInPool, movingFrom, move, noop, refusal,
    warning: movingFrom.length > 0 && move ? `Moving ${movingFrom.map((m) => `${m.vmid} from ${m.fromPool}`).join(", ")} to ${poolid}.` : null,
    method: "PUT", path: `/pools/${encodeURIComponent(poolid)}`, params,
  };
}

export function requirePoolAddAllowed(plan: PoolAddPlan): void {
  if (plan.refusal) throw error.usage(plan.refusal, { option: "--move", reason: "pool-move" });
}

export async function runPoolAdd(transport: ProxmoxTransport, request: PoolMembersRequest): Promise<{ plan: PoolAddPlan; changed: boolean }> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planPoolAdd(transport, request);
    if (plan.noop) return { plan, changed: false };
    requirePoolAddAllowed(plan);
    await guardedGroup(POOL_ALLOCATE, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

export interface PoolDropPlan extends InstantRequest {
  connection: string;
  poolid: string;
  dropVmids: number[];
  dropStorages: string[];
  notInPool: string[];
  noop: boolean;
  warning: string | null;
}

export async function planPoolDrop(transport: ProxmoxTransport, { connection, poolid, vmids = [], storages = [] }: PoolMembersRequest): Promise<PoolDropPlan> {
  if (!vmids.length && !storages.length) {
    throw error.usage("Specify at least one member with --vmid or --storage.", { option: "--vmid" });
  }
  const pool = await getPool(transport, poolid);
  const existingVmids = new Set(pool.guests.map((g) => g.vmid));
  const existingStorages = new Set(pool.storages.map((s) => s.storage));

  const dropVmids: number[] = [];
  const dropStorages: string[] = [];
  const notInPool: string[] = [];

  for (const vmid of [...new Set(vmids)]) {
    if (existingVmids.has(vmid)) dropVmids.push(vmid);
    else notInPool.push(`vmid:${vmid}`);
  }
  for (const storage of [...new Set(storages)]) {
    if (existingStorages.has(storage)) dropStorages.push(storage);
    else notInPool.push(`storage:${storage}`);
  }

  const noop = !dropVmids.length && !dropStorages.length;
  const params: ProxmoxParams = {
    ...(dropVmids.length ? { vms: dropVmids.join(",") } : {}),
    ...(dropStorages.length ? { storage: dropStorages.join(",") } : {}),
    delete: 1,
  };
  return {
    connection, poolid, dropVmids, dropStorages, notInPool, noop, warning: null,
    method: "PUT", path: `/pools/${encodeURIComponent(poolid)}`, params,
  };
}

export async function runPoolDrop(transport: ProxmoxTransport, request: PoolMembersRequest): Promise<{ plan: PoolDropPlan; changed: boolean }> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planPoolDrop(transport, request);
    if (plan.noop) return { plan, changed: false };
    await guardedGroup(POOL_ALLOCATE, () => sendInstant(transport, plan));
    return { plan, changed: true };
  });
}

/* ------------------------------------------------------------- Tag writes */

export interface TagChangeRequest {
  connection: string;
  action: "add" | "remove";
  tag: string;
  selector: GroupSelector;
}

export interface TagGuestChange {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  before: string[];
  after: string[];
  path: string;
}

export interface TagChangePlan {
  connection: string;
  action: "add" | "remove";
  tag: string;
  changes: TagGuestChange[];
  skipped: Array<{ vmid: number; name: string; type: GuestType; node: string; reason: string }>;
  warning: string | null;
}

export interface TagChangeResult {
  plan: TagChangePlan;
  changed: boolean;
  results: Array<{ vmid: number; name: string; node: string; status: "ok" | "failed"; error: string | null }>;
  succeeded: number;
  failed: number;
}

export async function planTagChange(transport: ProxmoxTransport, { connection, action, tag, selector }: TagChangeRequest): Promise<TagChangePlan> {
  validateTagName(tag);
  const [selection, { rules }] = await Promise.all([
    resolveSelection(transport, selector, { includeTemplates: true }),
    readTagConfig(transport),
  ]);

  const changes: TagGuestChange[] = [];
  const skipped: TagChangePlan["skipped"] = [];
  for (const g of selection.guests) {
    const has = g.tags.includes(tag);
    if (action === "add" && has) {
      skipped.push({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, reason: `Already has tag "${tag}"` });
      continue;
    }
    if (action === "remove" && !has) {
      skipped.push({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, reason: `Does not have tag "${tag}"` });
      continue;
    }
    const after = action === "add" ? [...g.tags, tag].sort() : g.tags.filter((t) => t !== tag);
    changes.push({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status, before: g.tags, after, path: `${guestPath(g)}/config` });
  }

  const warnings: string[] = [];
  if (selection.hiddenWarning) warnings.push(selection.hiddenWarning);
  const isRegistered = rules.registeredTags.includes(tag);
  const restrictedByPolicy =
    rules.userAllow === "none" ||
    (rules.userAllow === "list" && !rules.userAllowList.includes(tag)) ||
    (isRegistered && rules.allowedTags !== null && !rules.allowedTags.includes(tag));
  if (restrictedByPolicy) {
    warnings.push(`The datacenter restricts tags (mode: ${rules.userAllow}); Proxmox may refuse this change unless the token has Sys.Modify on /.`);
  }

  return { connection, action, tag, changes, skipped, warning: warnings.join(" ") || null };
}

export async function runTagChange(transport: ProxmoxTransport, request: TagChangeRequest): Promise<TagChangeResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planTagChange(transport, request);
    if (!plan.changes.length) return { plan, changed: false, results: [], succeeded: 0, failed: 0 };
    const results: TagChangeResult["results"] = [];
    for (const item of plan.changes) {
      try {
        await guardedGroup(VM_OPTIONS, () => transport.request("PUT", item.path, item.after.length ? { tags: item.after.join(";") } : { delete: "tags" }));
        results.push({ vmid: item.vmid, name: item.name, node: item.node, status: "ok", error: null });
      } catch (e) {
        const message = maskText(e instanceof Error ? e.message : String(e));
        results.push({ vmid: item.vmid, name: item.name, node: item.node, status: "failed", error: message });
      }
    }
    const succeeded = results.filter((r) => r.status === "ok").length;
    const failed = results.length - succeeded;
    return { plan, changed: succeeded > 0, results, succeeded, failed };
  });
}

/* ----------------------------------------------------------- Bulk actions */

export interface BulkActionRequest {
  connection: string;
  action: BulkAction;
  selector: GroupSelector;
  parallel?: number;
  stopOnError?: boolean;
  timeoutSeconds?: number;
}

export interface BulkTarget {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: GuestStatus;
  protection: boolean;
  ha: boolean;
  startupOrder: number | null;
  path: string;
  warnings: string[];
}

export interface BulkActionPlan {
  connection: string;
  action: BulkAction;
  selector: GroupSelector;
  parallel: number;
  stopOnError: boolean;
  timeoutSeconds: number | null;
  requiresConfirmCount: boolean;
  targets: BulkTarget[];
  excluded: ExcludedGuest[];
  warning: string | null;
}

export interface BulkGuestResult {
  vmid: number;
  name: string;
  type: GuestType;
  node: string;
  status: "ok" | "failed" | "skipped";
  upid: string | null;
  exitStatus: string | null;
  error: string | null;
}

export interface BulkActionResult {
  plan: BulkActionPlan;
  changed: boolean;
  results: BulkGuestResult[];
  succeeded: number;
  failed: number;
  skipped: number;
}

export interface BulkRunOptions extends GuestActionOptions {
  confirmCount?: number;
  onProgress?: (event: { vmid: number; name: string; node: string; status: "running" | "ok" | "failed"; upid?: string; error?: string }) => void;
}

export function validateParallel(value: number | undefined): number {
  if (value === undefined) return BULK_PARALLEL_DEFAULT;
  if (!Number.isInteger(value) || value < 1 || value > BULK_PARALLEL_MAX) {
    throw error.usage(`Invalid --parallel "${value}". Use a whole number from 1 to ${BULK_PARALLEL_MAX}.`, { option: "--parallel" });
  }
  return value;
}

function startupOrderOf(config: Record<string, unknown>): number | null {
  if (typeof config.startup !== "string") return null;
  const m = config.startup.match(/(?:^|,)order=(\d+)/);
  return m ? Number(m[1]) : null;
}

function classifyBulkGuest(g: SelectionGuest, action: BulkAction): ExcludedGuest | null {
  const base = { vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status };
  if (g.status === "unknown") return { ...base, reason: "unreachable", detail: `Node ${g.node} is offline or did not report status` };
  if (g.lock && !(g.lock === "suspended" && action === "start")) return { ...base, reason: "locked", detail: `Locked by ${g.lock}` };
  if (g.type === "lxc" && action === "suspend") return { ...base, reason: "unsupported-type", detail: "Containers do not support suspend" };
  if (action === "start" && g.status === "paused") return { ...base, reason: "already-in-state", detail: "Paused: resume it instead of starting it" };
  if (action === "start" && g.status === "running") return { ...base, reason: "already-in-state", detail: "Already running" };
  if ((action === "shutdown" || action === "stop") && g.status === "stopped") return { ...base, reason: "already-in-state", detail: "Already stopped" };
  if (action === "reboot" && g.status === "stopped") return { ...base, reason: "already-in-state", detail: "Guest is stopped" };
  if (action === "suspend" && (g.status === "paused" || g.status === "suspended" || g.status === "stopped")) {
    return { ...base, reason: "already-in-state", detail: g.status === "stopped" ? "Guest is stopped" : `Already ${g.status}` };
  }
  return null;
}

/** Plans a bulk power action over a group selection without writing. */
export async function planBulkAction(transport: ProxmoxTransport, request: BulkActionRequest): Promise<BulkActionPlan> {
  if (!(BULK_ACTIONS as readonly string[]).includes(request.action)) {
    throw error.usage(`Unknown bulk action "${request.action}". Use ${BULK_ACTIONS.join(", ")}.`, { argument: "action" });
  }
  const parallel = validateParallel(request.parallel);
  const selection = await resolveSelection(transport, request.selector);

  const excluded: ExcludedGuest[] = [...selection.excluded];
  const eligible: SelectionGuest[] = [];
  for (const g of selection.guests) {
    const skip = classifyBulkGuest(g, request.action);
    if (skip) excluded.push(skip);
    else eligible.push(g);
  }

  const [haRes, configs] = await Promise.all([
    listHaResources(transport).catch(() => ({ resources: [] })),
    Promise.all(eligible.map(async (g) => {
      const cfg = await read(transport, configSchema, `${guestPath(g)}/config`).catch(() => null);
      return [g.vmid, cfg as Record<string, unknown> | null] as const;
    })),
  ]);
  const haSet = new Set(haRes.resources.map((r) => r.vmid));
  const cfgMap = new Map(configs.map(([vmid, cfg]) => [vmid, cfg ?? {}] as const));
  const unread = new Set(configs.filter(([, cfg]) => cfg === null).map(([vmid]) => vmid));
  // Spec 0121: the VM where SetupVibe runs never goes in a batch that takes it down; alone, it asks its name.
  const macs = transport.origin?.url === null ? [] : localMachine.macs();
  for (const g of [...eligible]) {
    if (!macs.length || g.status !== "running") continue;
    if (unread.has(g.vmid)) {
      eligible.splice(eligible.indexOf(g), 1);
      excluded.push({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status, reason: "unreachable", detail: "Its configuration could not be read, so it is not known whether SetupVibe runs on it" });
      continue;
    }
    const mac = matchOf(cfgMap.get(g.vmid) ?? {}, macs);
    if (!mac) continue;
    eligible.splice(eligible.indexOf(g), 1);
    excluded.push({ vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status, reason: "this-machine", detail: `The VM where SetupVibe runs (card ${mac}): do it alone, typing its name` });
  }

  const targets: BulkTarget[] = eligible.map((g) => {
    const cfg = cfgMap.get(g.vmid) ?? {};
    const protection = flag.safeParse(cfg.protection).data ?? false;
    const ha = haSet.has(g.vmid);
    const warnings: string[] = [];
    if (protection) warnings.push("Protection is enabled on this guest.");
    if (ha) warnings.push("Managed by high availability: Proxmox routes the power request through the HA manager.");
    return {
      vmid: g.vmid, name: g.name, type: g.type, node: g.node, status: g.status,
      protection, ha, startupOrder: startupOrderOf(cfg),
      path: `${guestPath(g)}/status/${request.action}`, warnings,
    };
  }).sort((a, b) => {
    if (a.startupOrder !== null && b.startupOrder !== null && a.startupOrder !== b.startupOrder) return a.startupOrder - b.startupOrder;
    if (a.startupOrder !== null) return -1;
    if (b.startupOrder !== null) return 1;
    return a.vmid - b.vmid;
  });

  excluded.sort((a, b) => a.vmid - b.vmid);
  const warnings = [
    selection.hiddenWarning,
    targets.some((t) => t.protection) ? "One or more guests have protection enabled." : null,
    targets.some((t) => t.ha) ? "One or more guests are managed by high availability." : null,
  ].filter(Boolean);

  return {
    connection: request.connection,
    action: request.action,
    selector: request.selector,
    parallel,
    stopOnError: request.stopOnError === true,
    timeoutSeconds: request.timeoutSeconds ?? null,
    requiresConfirmCount: request.action !== "start",
    targets,
    excluded,
    warning: warnings.join(" ") || null,
  };
}

/** Runs a bulk power action with bounded concurrency and per-guest task tracking. */
export async function runBulkAction(transport: ProxmoxTransport, request: BulkActionRequest, options: BulkRunOptions = {}): Promise<BulkActionResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planBulkAction(transport, request);
    if (plan.requiresConfirmCount) {
      if (options.confirmCount === undefined) {
        throw error.usage(`This action affects ${plan.targets.length} guests. Pass --confirm-count ${plan.targets.length} to confirm.`, { option: "--confirm-count" });
      }
      if (options.confirmCount !== plan.targets.length) {
        throw error.usage(`Selection changed: expected ${options.confirmCount} guests, but the current plan affects ${plan.targets.length}. Review the plan again.`, {
          option: "--confirm-count", expected: options.confirmCount, actual: plan.targets.length,
        });
      }
    }
    if (!plan.targets.length) {
      return { plan, changed: false, results: [], succeeded: 0, failed: 0, skipped: plan.excluded.length };
    }

    const results: BulkGuestResult[] = [];
    let cursor = 0;
    let stop = false;
    const params: ProxmoxParams = plan.action === "shutdown" && plan.timeoutSeconds !== null ? { timeout: plan.timeoutSeconds } : {};

    async function worker(): Promise<void> {
      while (!stop && cursor < plan.targets.length) {
        const target = plan.targets[cursor++]!;
        options.onProgress?.({ vmid: target.vmid, name: target.name, node: target.node, status: "running" });
        let task: string | null = null;
        try {
          const upid = await guardedGroup(VM_POWER, () => transport.request("POST", target.path, params));
          if (typeof upid !== "string" || !upid.startsWith("UPID:")) {
            throw new ProxmoxError("unexpected-response", `Proxmox did not return a task for ${target.path}.`);
          }
          task = upid;
          options.onTask?.(upid);
          const exitStatus = await waitForTask(transport, upid, options);
          results.push({ vmid: target.vmid, name: target.name, type: target.type, node: target.node, status: "ok", upid, exitStatus, error: null });
          options.onProgress?.({ vmid: target.vmid, name: target.name, node: target.node, status: "ok", upid });
        } catch (e) {
          const message = maskText(e instanceof Error ? e.message : String(e));
          results.push({ vmid: target.vmid, name: target.name, type: target.type, node: target.node, status: "failed", upid: task, exitStatus: null, error: message });
          options.onProgress?.({ vmid: target.vmid, name: target.name, node: target.node, status: "failed", error: message });
          if (plan.stopOnError) stop = true;
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(plan.parallel, plan.targets.length) }, () => worker()));
    const done = new Map(results.map((r) => [r.vmid, r]));
    // Every guest of the plan has a result, in the order of the plan, also the ones a failure left waiting.
    const all = plan.targets.map((t): BulkGuestResult => done.get(t.vmid) ?? { vmid: t.vmid, name: t.name, type: t.type, node: t.node, status: "skipped", upid: null, exitStatus: null, error: "Not started: an earlier guest failed." });
    const succeeded = all.filter((r) => r.status === "ok").length;
    const failed = all.filter((r) => r.status === "failed").length;
    return { plan, changed: succeeded > 0, results: all, succeeded, failed, skipped: plan.excluded.length + all.length - succeeded - failed };
  });
}

/* ----------------------------------------------------- Node-wide actions */

export interface NodeGuestsRequest {
  connection: string;
  node: string;
  action: NodeGuestAction;
  target?: string;
  maxWorkers?: number;
  withLocalDisks?: boolean;
  timeoutSeconds?: number;
  force?: boolean;
}

export interface NodeMigrateGuestPreview {
  vmid: number;
  name: string;
  type: GuestType;
  status: GuestStatus;
  mode: "online" | "restart" | "offline";
  canMigrate: boolean;
  reason: string | null;
}

export interface NodeGuestsPlan extends InstantRequest {
  connection: string;
  node: string;
  action: NodeGuestAction;
  target: string | null;
  maxWorkers: number | null;
  withLocalDisks: boolean;
  requiresConfirmName: boolean;
  guests: NodeMigrateGuestPreview[];
  warning: string | null;
}

export interface NodeGuestsResult {
  plan: NodeGuestsPlan;
  changed: true;
  upid: string;
  exitStatus: string;
  logLines: string[];
}

const migrateConditionsSchema = z.object({
  running: flag.nullish(),
  allowed_nodes: z.array(z.string()).nullish(),
  not_allowed_nodes: z.record(z.string(), z.unknown()).nullish().catch(null),
  local_disks: z.array(z.object({ volid: z.string(), size: num.catch(null), cdrom: flag.nullish() })).nullish(),
  local_resources: z.array(z.string()).nullish(),
});

function formatBlockReason(reason: unknown): string {
  if (!reason || typeof reason !== "object") return "Proxmox does not allow migration to this node";
  return Object.entries(reason).map(([k, v]) => `${k.replace(/[-_]/g, " ")}: ${Array.isArray(v) ? v.join(", ") : String(v)}`).join("; ");
}

/** Plans startall, stopall or migrateall for a Proxmox node without writing. */
export async function planNodeGuests(transport: ProxmoxTransport, request: NodeGuestsRequest): Promise<NodeGuestsPlan> {
  const { connection, node, action, target, maxWorkers, withLocalDisks = false, timeoutSeconds, force = false } = request;
  if (!(NODE_GUEST_ACTIONS as readonly string[]).includes(action)) {
    throw error.usage(`Unknown node guests action "${action}". Use ${NODE_GUEST_ACTIONS.join(", ")}.`, { argument: "action" });
  }
  if (maxWorkers !== undefined && (!Number.isInteger(maxWorkers) || maxWorkers < 1 || maxWorkers > BULK_PARALLEL_MAX)) {
    throw error.usage(`Invalid --max-workers "${maxWorkers}". Use a whole number from 1 to ${BULK_PARALLEL_MAX}.`, { option: "--max-workers" });
  }
  const nodes = await guardedGroup("Sys.Audit on /", () => listNodes(transport));
  const sourceNode = nodes.find((n) => n.name === node);
  if (!sourceNode) throw unknownNode(node, nodes);
  if (sourceNode.status === "offline") throw offlineError(node);

  if (action === "migrate") {
    if (!target) throw error.usage("Specify the destination node with --target.", { option: "--target" });
    if (nodes.length < 2) throw error.usage(`Connection "${connection}" has only one node: migrating requires another node in the cluster.`, { option: "--target" });
    if (target === node) throw error.usage(`Target node cannot be the same as source node "${node}".`, { option: "--target" });
    const targetNode = nodes.find((n) => n.name === target);
    if (!targetNode) throw unknownNode(target, nodes);
    if (targetNode.status === "offline") throw offlineError(target);
  }

  const rawGuests = (await guardedGroup("VM.Audit on /vms", () => listGuests(transport, { node }))).filter((g) => !g.template);
  const guests: NodeMigrateGuestPreview[] = await Promise.all(rawGuests.map(async (g): Promise<NodeMigrateGuestPreview> => {
    if (action !== "migrate") {
      return { vmid: g.vmid, name: g.name, type: g.type, status: g.status, mode: g.status === "stopped" ? "offline" : "online", canMigrate: true, reason: null };
    }
    if (g.type === "lxc") {
      return { vmid: g.vmid, name: g.name, type: g.type, status: g.status, mode: g.status === "stopped" ? "offline" : "restart", canMigrate: true, reason: null };
    }
    const cond = await read(transport, migrateConditionsSchema, `${guestPath(g)}/migrate`).catch(() => null);
    const mode = cond?.running ?? g.status !== "stopped" ? "online" : "offline";
    if (!cond) return { vmid: g.vmid, name: g.name, type: g.type, status: g.status, mode, canMigrate: true, reason: null };
    const reasons: string[] = [];
    if (cond.allowed_nodes && !cond.allowed_nodes.includes(target!)) {
      reasons.push(`Not allowed on ${target}: ${formatBlockReason(cond.not_allowed_nodes?.[target!])}`);
    }
    const localDisks = cond.local_disks ?? [];
    const cd = localDisks.find((d) => d.cdrom && !d.volid.includes("cloudinit"));
    if (cd) reasons.push(`Local CD attached (${cd.volid})`);
    const nonCd = localDisks.filter((d) => !d.cdrom);
    if (nonCd.length && !withLocalDisks) reasons.push(`Local disks require --with-local-disks (${nonCd.map((d) => d.volid).join(", ")})`);
    if (cond.local_resources?.length) reasons.push(`Local devices attached (${cond.local_resources.join(", ")})`);
    return { vmid: g.vmid, name: g.name, type: g.type, status: g.status, mode, canMigrate: reasons.length === 0, reason: reasons.join("; ") || null };
  }));

  // Spec 0121: stopping every guest, or migrating them with restarts, would take this machine down too.
  if (action !== "start") {
    const mine = await findThisMachine(transport, rawGuests);
    const moved = guests.find((g) => g.vmid === mine?.vmid);
    if (mine && moved && (action === "stop" || moved.mode === "restart")) {
      throw error.usage(`Node ${node} runs ${moved.type} ${moved.vmid} (${moved.name || "no name"}), the VM where SetupVibe runs (card ${mine.mac}): ${action === "stop" ? "stopping every guest" : "migrating every guest"} takes the panel down. Act on the other guests by group, or on this one alone typing its name.`, { reason: "this-machine", vmid: moved.vmid, mac: mine.mac });
    }
  }

  const route = action === "start" ? "startall" : action === "stop" ? "stopall" : "migrateall";
  const params: ProxmoxParams = action === "start"
    ? { ...(force ? { force: 1 } : {}) }
    : action === "stop"
      ? { ...(timeoutSeconds !== undefined ? { timeout: timeoutSeconds } : {}), ...(force ? { "force-stop": 1 } : {}) }
      : { target: target!, ...(maxWorkers !== undefined ? { maxworkers: maxWorkers } : {}), ...(withLocalDisks ? { "with-local-disks": 1 } : {}) };

  const blockedCount = guests.filter((g) => !g.canMigrate).length;
  const warning = action === "stop"
    ? `Stops all guests on node ${node}.`
    : action === "migrate" && blockedCount > 0
      ? `${blockedCount} guest(s) on ${node} cannot migrate as configured.`
      : action === "start" && !force
        ? "Proxmox starts only the guests set to start at boot; --force starts all of them."
        : null;

  return {
    connection, node, action, target: target ?? null, maxWorkers: maxWorkers ?? null, withLocalDisks,
    requiresConfirmName: action === "stop" || action === "migrate",
    guests, warning, method: "POST", path: `/nodes/${node}/${route}`, params,
  };
}

const taskLogSchema = z.array(z.object({ n: num, t: text }));

/** Runs startall, stopall or migrateall on a node, follows its UPID and returns masked tail log lines. */
export async function runNodeGuests(
  transport: ProxmoxTransport,
  request: NodeGuestsRequest & { confirmName?: string },
  options: GuestActionOptions = {},
): Promise<NodeGuestsResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planNodeGuests(transport, request);
    if (plan.requiresConfirmName && request.confirmName !== plan.node) {
      throw error.usage(`This affects all guests on node "${plan.node}". Pass --confirm-name ${plan.node} to confirm.`, { option: "--confirm-name" });
    }
    const needs = plan.action === "migrate" ? NODE_MIGRATE_ALL : NODE_POWER_ALL;
    const upid = await guardedGroup(needs, () => transport.request("POST", plan.path, plan.params));
    if (typeof upid !== "string" || !upid.startsWith("UPID:")) {
      throw new ProxmoxError("unexpected-response", `Proxmox did not return a task for ${plan.path}.`);
    }
    options.onTask?.(upid);
    const exitStatus = await waitForTask(transport, upid, { timeoutMs: NODE_GUESTS_TIMEOUT_MS, ...options });
    const rows = await read(transport, taskLogSchema, `/nodes/${plan.node}/tasks/${upid}/log`, { start: "0", limit: "0" }).catch(() => []);
    const logLines = maskLines(rows.map((r) => r.t ?? "")).slice(-20);
    return { plan, changed: true, upid, exitStatus, logLines };
  });
}
