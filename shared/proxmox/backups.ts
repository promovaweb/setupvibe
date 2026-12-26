/**
 * Backups of Proxmox VMs and containers (spec 0092, FR-001 to FR-004; notes
 * and protection of an existing one, spec 0093, FR-006).
 *
 * `listBackups` reads the storage that takes backups. Creation (vzdump),
 * removal and restore have a plan that checks the rules without writing, and a
 * run that plans again inside the lock of the connection before it sends
 * anything. The typed confirmation of what deletes data belongs to the command.
 *
 * Proxmox names the guest of a backup `qemu` or `lxc`, and so does
 * `ProxmoxBackup.type`; the plans use the `vm` and `lxc` of the other modules.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { nextId } from "./lifecycle.ts";
import { currentStatus, findGuest, listGuests, listNodes, listStorage, read, requireReachable, type GuestStatus, type GuestType, type ProxmoxGuest, type ProxmoxNode, type ProxmoxStorage } from "./resources.ts";
import { sendTask, type TaskRequest } from "./snapshots.ts";
import { ProxmoxError, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

/** Default time limit of a backup, a restore and a migration, which copy whole disks: 1800 s. */
export const COPY_TIMEOUT_MS = 1_800_000;

export const BACKUP_MODES = ["snapshot", "suspend", "stop"] as const;
export type BackupMode = (typeof BACKUP_MODES)[number];
export const BACKUP_COMPRESSIONS = ["zstd", "gzip", "lzo", "none"] as const;
export type BackupCompression = (typeof BACKUP_COMPRESSIONS)[number];

export interface ProxmoxBackup {
  /** Volume, `storage:path`: the id of the backup. */
  volid: string;
  storage: string;
  /** Node it was read from; a shared storage is read from one node only. */
  node: string;
  /** Null on a file whose name does not tell the guest. */
  vmid: number | null;
  type: "qemu" | "lxc" | null;
  /** ISO date. */
  createdAt: string | null;
  /** Bytes. */
  size: number | null;
  format: string | null;
  notes: string | null;
  protected: boolean;
}

/* ----------------------------------------------------------------- Storage */

const CONTENT_TEXT = { backup: "backups", images: "VM disks", rootdir: "container disks", iso: "ISOs", vztmpl: "container templates" } as const;

/** The named storage of a node; refuses one that is missing, does not take the content or is not active. */
export function requireStorage(storages: ProxmoxStorage[], node: string, name: string, content: keyof typeof CONTENT_TEXT, option = "--storage"): ProxmoxStorage {
  const here = storages.filter((s) => s.node === node);
  const found = here.find((s) => s.name === name);
  const usable = here.filter((s) => s.content.includes(content)).map((s) => s.name).join(", ") || "none";
  if (!found) throw new ProxmoxError("not-found", `No storage "${name}" on node ${node}. For ${CONTENT_TEXT[content]}: ${usable}.`, { storage: name, node });
  if (!found.content.includes(content)) throw error.usage(`Storage "${name}" does not take ${CONTENT_TEXT[content]}. On node ${node}: ${usable}.`, { option });
  if (!found.active) throw new ProxmoxError("unreachable", `Storage "${name}" is not active on node ${node}.`, { storage: name, node });
  return found;
}

/** Storage to read backups from, a shared one only once. */
async function backupStorages(transport: ProxmoxTransport, name?: string): Promise<ProxmoxStorage[]> {
  const [all, nodes] = await Promise.all([
    listStorage(transport),
    // Only leaves the offline nodes out: without the list, the state of each storage decides.
    listNodes(transport).catch((): ProxmoxNode[] => []),
  ]);
  const offline = new Set(nodes.filter((n) => n.status === "offline").map((n) => n.name));
  const named = name === undefined ? all : all.filter((s) => s.name === name);
  const taking = named.filter((s) => s.content.includes("backup"));
  const active = taking.filter((s) => s.active && !offline.has(s.node));
  if (name !== undefined) {
    if (!named.length) throw new ProxmoxError("not-found", `No storage "${name}". For backups: ${[...new Set(all.filter((s) => s.content.includes("backup")).map((s) => s.name))].join(", ") || "none"}.`, { storage: name });
    if (!taking.length) throw error.usage(`Storage "${name}" does not take backups.`, { option: "--storage" });
    if (!active.length) throw new ProxmoxError("unreachable", `Storage "${name}" is not active on any online node.`, { storage: name });
  }
  return active.filter((s, i) => !s.shared || active.findIndex((o) => o.shared && o.name === s.name) === i);
}

/* ------------------------------------------------------------------- Reads */

// Proxmox is written in Perl: a number may come as text.
const number = z.coerce.number().int().nonnegative().nullish().catch(null).transform((v) => v ?? null);
const text = z.string().nullish().transform((v) => v?.trim() || null);
const contentSchema = z.array(z.object({
  volid: z.string(), vmid: number, ctime: number, size: number, format: text, notes: text, subtype: text,
  protected: z.union([z.boolean(), z.number(), z.string()]).nullish().transform((v) => v === true || v === 1 || v === "1"),
}));

/** Type of the guest: from Proxmox, from the name of the volume or from the format of the file. */
function backupType(volid: string, subtype: string | null, format: string | null): ProxmoxBackup["type"] {
  if (subtype === "qemu" || subtype === "lxc") return subtype;
  if (/[:/]vzdump-qemu-|:backup\/vm\//.test(volid) || /^vma/.test(format ?? "")) return "qemu";
  if (/[:/]vzdump-(?:lxc|openvz)-|:backup\/ct\//.test(volid) || /^(?:tar|tgz)/.test(format ?? "")) return "lxc";
  return null;
}

async function backupsOf(transport: ProxmoxTransport, storage: Pick<ProxmoxStorage, "node" | "name">, vmid?: number): Promise<ProxmoxBackup[]> {
  const rows = await read(transport, contentSchema, `/nodes/${storage.node}/storage/${storage.name}/content`, { content: "backup", ...(vmid === undefined ? {} : { vmid: String(vmid) }) });
  return rows.map((b) => ({
    volid: b.volid, storage: storage.name, node: storage.node, vmid: b.vmid, type: backupType(b.volid, b.subtype, b.format),
    createdAt: b.ctime === null ? null : new Date(b.ctime * 1000).toISOString(),
    size: b.size, format: b.format, notes: b.notes, protected: b.protected,
  }));
}

const newestFirst = (backups: ProxmoxBackup[]) => backups.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.volid.localeCompare(b.volid, "en"));

export interface BackupFilter {
  vmid?: number;
  storage?: string;
}

/** Backups of every active storage that takes them, newest first. */
export async function listBackups(transport: ProxmoxTransport, filter: BackupFilter = {}): Promise<ProxmoxBackup[]> {
  const storages = await backupStorages(transport, filter.storage);
  const found = await Promise.all(storages.map((s) => backupsOf(transport, s, filter.vmid)));
  return newestFirst(found.flat());
}

/** One backup by its volume. */
async function findBackup(transport: ProxmoxTransport, volume: string): Promise<ProxmoxBackup> {
  const [, storage] = volume.match(/^([A-Za-z][\w.-]*):\S+$/) ?? [];
  if (!storage) throw error.usage(`Invalid volume "${volume}". Use the volume shown by the backup list, storage:path.`, { argument: "volume" });
  const found = (await listBackups(transport, { storage })).filter((b) => b.volid === volume);
  if (!found.length) throw new ProxmoxError("not-found", `There is no backup "${volume}" on storage "${storage}".`, { volume, storage });
  // The local storage has the same name on every node, so the volume alone may not tell which file it is.
  if (found.length > 1) throw error.usage(`The backup "${volume}" exists on more than one node (${found.map((b) => b.node).join(", ")}): use Proxmox to choose one.`, { argument: "volume" });
  return found[0]!;
}

/* ------------------------------------------------------------------ Writes */

/** `sendTask` for work that copies disks: at the time limit it says that the work goes on. */
export async function sendCopyTask(transport: ProxmoxTransport, plan: TaskRequest, what: string, options: GuestActionOptions = {}): Promise<{ upid: string; exitStatus: string }> {
  const { timeoutMs = COPY_TIMEOUT_MS } = options;
  return sendTask(transport, plan, { ...options, timeoutMs }).catch((e) => {
    // With a UPID the task was accepted: only the wait ended.
    if (!(e instanceof ProxmoxError) || e.kind !== "timeout" || !e.details.upid) throw e;
    throw new ProxmoxError("timeout", `The ${what} did not finish in ${Math.round(timeoutMs / 1000)} s, but it continues in Proxmox. Task: ${e.details.upid}`, e.details);
  });
}

/** A write that Proxmox answers at once, without a task. */
export interface InstantRequest {
  method: "POST" | "PUT" | "DELETE";
  path: string;
  params: ProxmoxParams;
}

/** One value a change replaces, as text; null is a value that is not set. */
export interface FieldChange {
  field: string;
  current: string | null;
  next: string | null;
}

/** Sends a write that has no task to follow. */
export async function sendInstant(transport: ProxmoxTransport, { method, path, params }: InstantRequest): Promise<void> {
  try {
    if (method === "PUT") await transport.update(path, params);
    else await transport.request(method, path, params);
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
    throw new ProxmoxError("timeout", `${e.message} The change may have been made: read it again before repeating it.`, e.details);
  }
}

/* ------------------------------------------------------------------ Create */

export interface BackupCreateRequest {
  connection: string;
  vmid: number;
  /** The only one of the node that takes backups when omitted. */
  storage?: string;
  /** `snapshot` when omitted. */
  mode?: BackupMode;
  /** `zstd` when omitted. */
  compress?: BackupCompression;
  notes?: string;
  protected?: boolean;
}

export interface BackupCreatePlan extends TaskRequest {
  connection: string;
  vmid: number;
  name: string;
  type: GuestType;
  status: GuestStatus;
  storage: string;
  mode: BackupMode;
  /** Null when the storage compresses by itself; see `compressNote`. */
  compress: BackupCompression | null;
  compressNote: string | null;
  notes: string | null;
  protected: boolean;
  warning: string | null;
}

export interface BackupCreateResult {
  plan: BackupCreatePlan;
  changed: true;
  upid: string;
  exitStatus: string;
  /** The new backup; null when it could not be read back. */
  backup: ProxmoxBackup | null;
}

/** What the backup would do. Never writes. */
export async function planBackup(transport: ProxmoxTransport, request: BackupCreateRequest): Promise<BackupCreatePlan> {
  const { connection, vmid, mode = "snapshot" } = request;
  const guest = await findGuest(transport, connection, vmid);
  requireReachable(guest);
  const { node, type } = guest;
  const storages = await listStorage(transport, { node });
  let name = request.storage;
  if (name === undefined) {
    const usable = storages.filter((s) => s.active && s.content.includes("backup")).map((s) => s.name);
    if (!usable.length) throw new ProxmoxError("not-found", `Node ${node} has no active storage that takes backups.`, { node });
    if (usable.length > 1) throw error.usage(`Node ${node} has more than one storage for backups: choose one with --storage. Available: ${usable.join(", ")}.`, { option: "--storage", storages: usable });
    name = usable[0]!;
  }
  const storage = requireStorage(storages, node, name, "backup");
  const compress = storage.type === "pbs" ? null : (request.compress ?? "zstd");
  const notes = request.notes?.trim() || null;
  return {
    connection, vmid, name: guest.name, type, status: guest.status, node, storage: storage.name, mode, compress,
    compressNote: compress === null ? "the Proxmox Backup Server compresses by itself, so --compress is not sent" : null,
    notes, protected: request.protected === true,
    warning: mode === "stop" ? `${type} ${vmid} stays off while the backup is copied.` : null,
    method: "POST", path: `/nodes/${node}/vzdump`,
    params: {
      vmid, storage: storage.name, mode,
      // Proxmox prunes by the retention of the storage unless told not to: a backup must not delete another one.
      remove: 0,
      ...(compress === null ? {} : { compress: compress === "none" ? "0" : compress }),
      // The template is one line, with the backslash and the line break escaped.
      ...(notes === null ? {} : { "notes-template": notes.replaceAll("\\", "\\\\").replace(/\r?\n/g, "\\n") }),
      ...(request.protected ? { protected: 1 } : {}),
    },
  };
}

/** Backs a guest up and returns the new backup. */
export async function runBackup(transport: ProxmoxTransport, request: BackupCreateRequest, options: GuestActionOptions = {}): Promise<BackupCreateResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planBackup(transport, request);
    // The list before and after tells which backup is the new one; neither read decides the result.
    const existing = () => backupsOf(transport, { node: plan.node, name: plan.storage }, plan.vmid).catch((): ProxmoxBackup[] => []);
    const before = new Set((await existing()).map((b) => b.volid));
    const task = await sendCopyTask(transport, plan, "backup", options);
    return { plan, changed: true, ...task, backup: newestFirst(await existing()).find((b) => !before.has(b.volid)) ?? null };
  });
}

/* ------------------------------------------------------------------ Remove */

export interface BackupRemovalRequest {
  connection: string;
  volume: string;
}

export interface BackupRemovalPlan extends TaskRequest {
  connection: string;
  volume: string;
  vmid: number | null;
  backup: ProxmoxBackup;
  warning: string;
}

export interface BackupRemovalResult {
  plan: BackupRemovalPlan;
  changed: true;
  removed: true;
  upid: string;
  exitStatus: string;
}

/** What the removal would delete. Never writes. */
export async function planBackupRemoval(transport: ProxmoxTransport, request: BackupRemovalRequest): Promise<BackupRemovalPlan> {
  const { connection, volume } = request;
  const backup = await findBackup(transport, volume);
  if (backup.protected) throw error.usage(`The backup "${volume}" is protected: take the protection off in Proxmox before removing it.`, { argument: "volume" });
  return {
    connection, volume, vmid: backup.vmid, backup, node: backup.node,
    warning: "The backup is deleted. This cannot be undone.",
    method: "DELETE", path: `/nodes/${backup.node}/storage/${backup.storage}/content/${volume}`, params: {},
  };
}

/** Deletes a backup. */
export async function runBackupRemoval(transport: ProxmoxTransport, request: BackupRemovalRequest, options: GuestActionOptions = {}): Promise<BackupRemovalResult> {
  return withConnectionLock(request.connection, async () => {
    // Planned again here: the backup may have been protected while this waited in the queue.
    const plan = await planBackupRemoval(transport, request);
    return { plan, changed: true, removed: true, ...(await sendTask(transport, plan, options)) };
  });
}

/* ------------------------------------------------------------------ Update */

export interface BackupUpdateRequest {
  connection: string;
  volume: string;
  /** Empty erases the present ones. */
  notes?: string;
  protected?: boolean;
}

export interface BackupUpdatePlan extends InstantRequest {
  connection: string;
  volume: string;
  vmid: number | null;
  node: string;
  /** The backup before the change. */
  backup: ProxmoxBackup;
  /** Empty when the backup already is as asked: nothing would be sent. */
  changes: FieldChange[];
  /** Takes the protection off, which needs the typed confirmation. */
  unprotects: boolean;
  warning: string | null;
}

export interface BackupUpdateResult {
  plan: BackupUpdatePlan;
  /** False when the backup already was as asked. */
  changed: boolean;
  backup: ProxmoxBackup;
}

/** What would change in the backup. Never writes. */
export async function planBackupUpdate(transport: ProxmoxTransport, request: BackupUpdateRequest): Promise<BackupUpdatePlan> {
  const { connection, volume } = request;
  if (request.notes === undefined && request.protected === undefined) throw error.usage("Nothing to change: give --notes or --protected.", { option: "--notes" });
  const backup = await findBackup(transport, volume);
  const notes = request.notes?.trim();
  const newNotes = notes !== undefined && notes !== (backup.notes ?? "");
  const newProtection = request.protected !== undefined && request.protected !== backup.protected;
  const word = (value: boolean) => (value ? "yes" : "no");
  const unprotects = newProtection && !request.protected;
  return {
    connection, volume, vmid: backup.vmid, node: backup.node, backup,
    changes: [
      ...(newNotes ? [{ field: "notes", current: backup.notes, next: notes || null }] : []),
      ...(newProtection ? [{ field: "protected", current: word(backup.protected), next: word(!backup.protected) }] : []),
    ],
    unprotects,
    warning: unprotects ? "Without the protection the backup can be deleted, also by the retention of a backup job." : null,
    method: "PUT", path: `/nodes/${backup.node}/storage/${backup.storage}/content/${volume}`,
    params: { ...(newNotes ? { notes } : {}), ...(newProtection ? { protected: request.protected ? 1 : 0 } : {}) },
  };
}

/** Changes the notes or the protection of a backup and returns it. `confirmed` says that the volume was typed. */
export async function runBackupUpdate(transport: ProxmoxTransport, request: BackupUpdateRequest, { confirmed = false }: { confirmed?: boolean } = {}): Promise<BackupUpdateResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planBackupUpdate(transport, request);
    if (!plan.changes.length) return { plan, changed: false, backup: plan.backup };
    // The backup may have been protected while this waited in the queue.
    if (plan.unprotects && !confirmed) throw error.usage(`The backup "${plan.volume}" is protected. ${plan.warning} To go on, pass --confirm ${plan.volume}.`, { option: "--confirm" });
    await sendInstant(transport, plan);
    // The change is made: a failure to read the backup does not turn it into an error.
    const backup = await findBackup(transport, plan.volume).catch((): ProxmoxBackup => ({
      ...plan.backup,
      ...(request.notes === undefined ? {} : { notes: request.notes.trim() || null }),
      ...(request.protected === undefined ? {} : { protected: request.protected }),
    }));
    return { plan, changed: true, backup };
  });
}

/* ----------------------------------------------------------------- Restore */

export interface BackupRestoreRequest {
  connection: string;
  volume: string;
  /** Id of the restored guest; the next free one of the cluster when omitted. */
  vmid?: number;
  /** Storage of the disks. */
  storage?: string;
  /** Replace the guest that has the id. */
  force?: boolean;
}

export interface BackupRestorePlan extends TaskRequest {
  connection: string;
  volume: string;
  backup: ProxmoxBackup;
  /** Id of the restored guest. */
  vmid: number;
  type: GuestType;
  /** Null lets Proxmox choose. */
  storage: string | null;
  /** Guest whose disks are replaced; null on a new id. */
  replaces: { vmid: number; name: string; status: GuestStatus } | null;
  /** The network cards get new MAC addresses: only on a new id, where the original may still be running. */
  unique: boolean;
  warning: string | null;
}

export interface BackupRestoreResult {
  plan: BackupRestorePlan;
  changed: true;
  upid: string;
  exitStatus: string;
  guest: { vmid: number; name: string; type: GuestType; node: string; status: GuestStatus };
}

const KIND: Record<GuestType, string> = { vm: "VM", lxc: "container" };

/** What the restore would create or replace. Never writes. */
export async function planRestore(transport: ProxmoxTransport, request: BackupRestoreRequest): Promise<BackupRestorePlan> {
  const { connection, volume, force = false } = request;
  if (force && request.vmid === undefined) throw error.usage("--force replaces an existing guest: give its id with --vmid.", { option: "--vmid" });
  const backup = await findBackup(transport, volume);
  if (backup.type === null) throw error.usage(`Proxmox does not tell whether "${volume}" is of a VM or of a container, so it cannot be restored here.`, { argument: "volume" });
  const type: GuestType = backup.type === "qemu" ? "vm" : "lxc";
  const current = request.vmid === undefined ? undefined : (await listGuests(transport)).find((g) => g.vmid === request.vmid);
  if (current) await checkReplacement(transport, current, type, force);

  // Proxmox only replaces a guest on the node where it is.
  const node = current?.node ?? backup.node;
  const storages = await listStorage(transport);
  if (node !== backup.node) {
    if (!storages.some((s) => s.name === backup.storage && s.node === backup.node && s.shared)) {
      throw error.usage(`The backup is on node ${backup.node} and ${type} ${current!.vmid} is on node ${node}: restore it to a new id, or migrate the guest first.`, { option: "--vmid" });
    }
    requireStorage(storages, node, backup.storage, "backup");
  }
  if (request.storage !== undefined) requireStorage(storages, node, request.storage, type === "vm" ? "images" : "rootdir");

  const vmid = request.vmid ?? (await nextId(transport).catch((e) => {
    // The message of the clone names its own option.
    throw e instanceof ProxmoxError ? new ProxmoxError(e.kind, e.message.replace("--newid", "--vmid"), e.details) : e;
  }));
  return {
    connection, volume, backup, vmid, type, node, storage: request.storage ?? null,
    replaces: current ? { vmid, name: current.name, status: current.status } : null,
    unique: !current,
    warning: current ? `The present disks of ${type} ${vmid} (${current.name || "no name"}) are deleted and replaced by the ones of the backup. This cannot be undone.` : null,
    method: "POST", path: `/nodes/${node}/${backup.type}`,
    params: {
      vmid, ...(type === "vm" ? { archive: volume } : { ostemplate: volume, restore: 1 }),
      ...(request.storage === undefined ? {} : { storage: request.storage }),
      ...(current ? { force: 1 } : { unique: 1 }),
    },
  };
}

/** Refuses to restore over a guest without `force`, of the other type or not stopped. Reads its live state. */
async function checkReplacement(transport: ProxmoxTransport, guest: ProxmoxGuest, type: GuestType, force: boolean): Promise<void> {
  const { vmid } = guest;
  if (!force) throw error.usage(`The id ${vmid} is already in use by ${guest.type} ${guest.name || "without a name"}. Choose another one, leave --vmid out for the next free id, or replace the guest with --force --confirm ${vmid}.`, { option: "--vmid" });
  if (guest.type !== type) throw error.usage(`The backup is of a ${KIND[type]} and ${vmid} is a ${KIND[guest.type]}: choose another id.`, { option: "--vmid" });
  requireReachable(guest);
  guest.status = await currentStatus(transport, guest);
  if (guest.status !== "stopped") throw error.usage(`${type} ${vmid} (${guest.name || "no name"}) is ${guest.status}: shut it down before restoring over it.`, { vmid, status: guest.status });
}

/** Restores a backup and returns the guest. */
export async function runRestore(transport: ProxmoxTransport, request: BackupRestoreRequest, options: GuestActionOptions = {}): Promise<BackupRestoreResult> {
  return withConnectionLock(request.connection, async () => {
    // Planned again here: the guest may have been started while this waited in the queue.
    const plan = await planRestore(transport, request);
    const task = await sendCopyTask(transport, plan, "restore", options);
    // The restore is done: a failure to read the guest does not turn it into an error.
    const guest = await findGuest(transport, plan.connection, plan.vmid).catch(() => null);
    return {
      plan, changed: true, ...task,
      guest: { vmid: plan.vmid, name: guest?.name ?? "", type: plan.type, node: guest?.node ?? plan.node, status: guest?.status ?? "unknown" },
    };
  });
}
