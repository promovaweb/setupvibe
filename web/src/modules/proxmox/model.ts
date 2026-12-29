/**
 * Rules of the Proxmox module that need no screen (specs 0090 to 0096): what
 * the forms accept, which power actions a guest takes in its state, how a
 * state reads and the requests of the snapshots, the clone, the removals, the
 * backups, the migration, the backup jobs, the creation, the resources, the disks, the
 * images, the network cards, the CD media and the boot order. The
 * rules mirror the ones of the command (`shared/proxmox/`), which has the last word: here they only spare a trip to
 * the service.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import { ApiError } from "../../lib/api.ts";
import type { OperationRequest, OperationView, ProxmoxBackup, ProxmoxBackupJob, ProxmoxBootDevice, ProxmoxConnection, ProxmoxConnectionEdit, ProxmoxGuest, ProxmoxGuestDetail, ProxmoxGuestSettings, ProxmoxImage, ProxmoxJobNodeResult, ProxmoxJobRunPlan, ProxmoxNewConnection, ProxmoxRetention, ProxmoxStorage } from "../../lib/types.ts";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export type GuestAction = "start" | "shutdown" | "reboot" | "suspend" | "resume" | "stop";

/** A guest with the connection it came from: the list joins the guests of every server. */
export type GuestRow = ProxmoxGuest & { connection: string };

export const guestRows = (connections: readonly ProxmoxConnection[]): GuestRow[] =>
  connections.flatMap((connection) => connection.guests.map((guest) => ({ ...guest, connection: connection.name })));

export const nodeHref = (connection: string, node: string) => `/proxmox/${encodeURIComponent(connection)}/node/${encodeURIComponent(node)}`;
export const guestHref = (connection: string, vmid: number) => `/proxmox/${encodeURIComponent(connection)}/guests/${vmid}`;

/** The actions that make sense now; a template and a guest whose node does not answer take none. */
export function actionsFor(guest: Pick<ProxmoxGuest, "type" | "status" | "template">): GuestAction[] {
  if (guest.template) return [];
  switch (guest.status) {
    case "running":
      return guest.type === "vm" ? ["shutdown", "reboot", "suspend", "stop"] : ["shutdown", "reboot", "stop"];
    case "stopped":
      return ["start"];
    case "paused":
      return guest.type === "vm" ? ["resume", "stop"] : ["stop"];
    case "suspended":
      return guest.type === "vm" ? ["resume"] : ["start"];
    default:
      return [];
  }
}

const GUEST_STATES = ["running", "stopped", "paused", "suspended", "unknown"] as const;

/** Message key of the state of a guest; a state this version does not know reads as unknown. */
export const guestStateKey = (status: string) => `pve.state.${(GUEST_STATES as readonly string[]).includes(status) ? status : "unknown"}`;
export const guestTone = (status: string): Tone => (status === "running" ? "ok" : status === "paused" || status === "suspended" ? "warn" : "off");

const FAILURES = ["unauthorized", "forbidden", "tls", "unreachable", "timeout", "not-found", "unexpected-response", "permission", "credentials"];

/** Message key of why a server could not be read; a certificate that expired has a text of its own (spec 0120). */
export const failureKey = (kind: unknown, reason?: unknown) => (kind === "tls" && reason === "expired" ? "pve.err.tls-expired" : `pve.err.${typeof kind === "string" && FAILURES.includes(kind) ? kind : "other"}`);

/** Why a read of one guest failed: the `kind` of the answer, or the lack of permission of a 403. */
export const failureKind = (cause: unknown): unknown => (cause instanceof ApiError ? (cause.details?.kind ?? (cause.status === 403 ? "forbidden" : undefined)) : undefined);

/** The system as people know it: Proxmox names the ones of a VM by a code, such as "l26" and "win11". */
export function osLabel(os: string | null): string | null {
  if (!os) return null;
  if (/^l2\d$/.test(os)) return "Linux";
  if (/^(win|w2k|wxp|wvista)/.test(os)) return "Windows";
  return os === "other" ? null : os;
}

/** Part of a whole as 0 to 100, or undefined when Proxmox did not measure one of the two. */
export function share(used: number | null, total: number | null): number | undefined {
  return used === null || !total ? undefined : (used / total) * 100;
}

export interface ConnectionValues {
  name: string;
  mode: "api" | "local";
  url: string;
  tokenId: string;
  tokenSecret: string;
  insecure: boolean;
}

export type ConnectionField = "name" | "url" | "tokenId" | "tokenSecret";
export type ConnectionErrors = Partial<Record<ConnectionField, string>>;

const NAME = /^[a-z0-9][a-z0-9-]{0,31}$/;
const TOKEN_ID = /^[^\s:/!=]{1,60}@[A-Za-z][\w.-]*![A-Za-z][\w.-]*$/;
const TOKEN_SECRET = /^[\x21-\x7e]+$/;

function urlError(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "pve.e.url";
  }
  if (url.protocol !== "https:" || !url.hostname) return "pve.e.url";
  return url.username || url.password || url.pathname !== "/" || url.search || url.hash ? "pve.e.urlExtra" : undefined;
}

/** Message key of what is wrong in each field; empty when the form can go. */
export function validateConnection(values: ConnectionValues): ConnectionErrors {
  const errors: ConnectionErrors = {};
  if (!NAME.test(values.name.trim())) errors.name = "pve.e.name";
  if (values.mode === "local") return errors;
  const url = urlError(values.url.trim());
  if (url) errors.url = url;
  if (!TOKEN_ID.test(values.tokenId.trim())) errors.tokenId = "pve.e.tokenId";
  // Empty is allowed: the vault may already hold the secret of this name, and the service says when it does not.
  if (values.tokenSecret.trim() && !TOKEN_SECRET.test(values.tokenSecret.trim())) errors.tokenSecret = "pve.e.tokenSecret";
  return errors;
}

/** The body of the addition: the local mode takes only the name. */
export function connectionBody(values: ConnectionValues): ProxmoxNewConnection {
  const name = values.name.trim();
  if (values.mode === "local") return { name, mode: "local" };
  const secret = values.tokenSecret.trim();
  return { name, mode: "api", url: values.url.trim(), tokenId: values.tokenId.trim(), ...(secret ? { tokenSecret: secret } : {}), ...(values.insecure ? { insecure: true } : {}) };
}

/** Address as the service keeps it: https, the default port 8006 and no slash at the end; an explicit 443, which URL drops, stays. */
function keptUrl(raw: string): string {
  try {
    const url = new URL(raw);
    return `${url.protocol}//${url.hostname}:${url.port || (/^https:\/\/[^/]*:0*443\/?$/i.test(raw.trim()) ? "443" : "8006")}`;
  } catch {
    return raw;
  }
}

/**
 * The body of an edition (spec 0120): only what changes, and the new address
 * the stored token would go to. An empty secret keeps the one in the vault.
 */
export function editBody(saved: { url: string | null; tokenId: string | null; tlsVerify: boolean }, values: ConnectionValues): { body: ProxmoxConnectionEdit; goesTo?: string } {
  const url = values.url.trim();
  const tokenId = values.tokenId.trim();
  const secret = values.tokenSecret.trim();
  const moved = url !== "" && keptUrl(url) !== saved.url;
  const body: ProxmoxConnectionEdit = {
    ...(moved ? { url } : {}),
    ...(tokenId !== saved.tokenId ? { tokenId } : {}),
    ...(secret ? { tokenSecret: secret } : {}),
    ...(values.insecure === saved.tlsVerify ? { insecure: values.insecure } : {}),
  };
  return { body, ...(moved ? { goesTo: keptUrl(url) } : {}) };
}

/** Puts the focus on a field of the form by its name, for the first error of a submit. */
export function focusField(form: EventTarget | null, name: string): void {
  if (form instanceof HTMLFormElement) form.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
}

/* ------------------------------------------- Snapshots, clone and removal */

/** What a write of Proxmox answers, in the fields the screens read. */
export interface TaskData {
  plan?: { status?: string };
  changed?: boolean;
  upid?: string | null;
  exitStatus?: string | null;
  status?: string;
  /** The new guest of a creation or a clone, or the restored one; only the creation tells its state. */
  guest?: { vmid: number; name: string; status?: string };
  /** A disk after it was made larger, when it could be read back. */
  disk?: { id?: string; sizeBytes: number | null; /** Volume, after a move. */ source?: string } | null;
  /** Volume of an image that was downloaded. */
  volume?: string;
  /** Unused disk that keeps the volume of one that was taken out. */
  unused?: string | null;
  /** The network card that was added. */
  nic?: { id: string } | null;
  /** The new backup, when it could be read back. */
  backup?: { volid: string } | null;
  /** Node of a guest after its migration. */
  node?: string;
  /** Id of the backup job that was written. */
  id?: string;
}

export const taskData = (view: OperationView | undefined): TaskData | undefined => (view?.result?.data as TaskData | null | undefined) ?? undefined;

/** Lines of the outcome: the task of Proxmox with its end and the state the guest is in now. */
export function taskLines(view: OperationView, t: Translate): string[] {
  const data = taskData(view);
  if (!data) return [];
  const before = data.plan?.status;
  const after = data.status;
  return [
    ...(data.changed === false ? [t("pve.r.unchanged")] : []),
    ...(data.upid ? [`UPID: ${data.upid}`, t("pve.r.task", { status: data.exitStatus ?? t("pve.r.taskRunning") })] : []),
    ...(after ? [before && before !== after ? t("pve.r.changed", { before: t(guestStateKey(before)), after: t(guestStateKey(after)) }) : t("pve.r.state", { state: t(guestStateKey(after)) })] : []),
  ];
}

/** A field of the plan of a dry run, such as `warning` and `newid`. */
export const planField = (view: OperationView | undefined, field: string): unknown => (view?.plan?.data as { plan?: Record<string, unknown> } | null | undefined)?.plan?.[field];

export interface SnapshotValues {
  name: string;
  description: string;
  vmstate: boolean;
}

const SNAPSHOT_NAME = /^[A-Za-z][A-Za-z0-9_-]{1,39}$/;
const RESERVED_SNAPSHOTS = ["current", "pending"];

/** Message key of what is wrong in the name of a new snapshot. */
export function snapshotNameError(value: string, existing: readonly string[]): string | undefined {
  const name = value.trim();
  if (!SNAPSHOT_NAME.test(name)) return "pve.e.snapName";
  if (RESERVED_SNAPSHOTS.includes(name)) return "pve.e.snapReserved";
  return existing.includes(name) ? "pve.e.snapTaken" : undefined;
}

export function snapshotCreateRequest(connection: string, vmid: number, values: SnapshotValues): OperationRequest {
  const description = values.description.trim();
  return {
    command: ["proxmox", "snapshot", "create"],
    args: [String(vmid), values.name.trim()],
    options: { connection, ...(description ? { description } : {}), ...(values.vmstate ? { vmstate: true as const } : {}) },
    fixed: ["--yes"],
  };
}

/** Going back to a snapshot or deleting it. The plan already carries the name as the confirmation: the service refuses a run whose options differ from the plan. */
export const snapshotRequest = (action: "rollback" | "remove", connection: string, vmid: number, name: string): OperationRequest => ({
  command: ["proxmox", "snapshot", action],
  args: [String(vmid), name],
  options: { connection, confirm: name },
});

export const guestRemoveRequest = (connection: string, vmid: number, purge: boolean): OperationRequest => ({
  command: ["proxmox", "guest", "remove"],
  args: [String(vmid)],
  options: { connection, confirm: String(vmid), ...(purge ? { purge: true as const } : {}) },
});

export interface CloneValues {
  name: string;
  /** Empty lets Proxmox pick the next free one. */
  newid: string;
  mode: "full" | "linked";
  /** Empty keeps the node of the original. */
  target: string;
  /** Empty keeps the storage of the original. */
  storage: string;
}

export type CloneErrors = Partial<Record<"name" | "newid", string>>;

const GUEST_NAME = /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;
const VMID = /^[1-9]\d{2,8}$/;

/** Message key of what is wrong in each field of the clone; `used` are the ids of the server. */
export function validateClone(values: Pick<CloneValues, "name" | "newid">, used: readonly number[]): CloneErrors {
  const errors: CloneErrors = {};
  if (!GUEST_NAME.test(values.name.trim())) errors.name = "pve.e.cloneName";
  const id = values.newid.trim();
  if (id && !VMID.test(id)) errors.newid = "pve.e.cloneId";
  else if (id && used.includes(Number(id))) errors.newid = "pve.e.cloneIdTaken";
  return errors;
}

export function cloneRequest(connection: string, vmid: number, values: CloneValues): OperationRequest {
  const id = values.newid.trim();
  return {
    command: ["proxmox", "guest", "clone"],
    args: [String(vmid)],
    options: {
      connection,
      name: values.name.trim(),
      ...(id ? { newid: id } : {}),
      [values.mode]: true as const,
      ...(values.target ? { target: values.target } : {}),
      ...(values.mode === "full" && values.storage ? { storage: values.storage } : {}),
    },
    fixed: ["--yes"],
  };
}

/** The plan that tells the next free id: the command asks a name, and a dry run changes nothing. */
export const nextIdRequest = (connection: string, vmid: number): OperationRequest => ({ command: ["proxmox", "guest", "clone"], args: [String(vmid)], options: { connection, name: "clone" } });

/** Names of the storages of a node that take the disks of a guest of this type. */
export function cloneStorages(storages: readonly ProxmoxStorage[], node: string, type: ProxmoxGuest["type"]): string[] {
  const content = type === "vm" ? "images" : "rootdir";
  return [...new Set(storages.filter((entry) => entry.active && entry.node === node && entry.content.includes(content)).map((entry) => entry.name))];
}

/* -------------------------------------------------- Backups and migration */

/** What the backup and migration screens need from the read of a server. */
export type Places = Pick<ProxmoxConnection, "nodes" | "guests" | "storage">;

/** Id of a backup on the page: the same volume may exist on two nodes. */
export const backupId = (connection: string, backup: Pick<ProxmoxBackup, "node" | "volid">) => `${connection}/${backup.node}/${backup.volid}`;

/** Type of the guest a backup is of, in the words of the other screens; null when Proxmox does not tell. */
export const backupType = (backup: Pick<ProxmoxBackup, "type">): ProxmoxGuest["type"] | null => (backup.type === "qemu" ? "vm" : backup.type);

/** Name of the guest of a backup; without one (it was deleted), its type and id. */
export function backupGuestName(backup: Pick<ProxmoxBackup, "type" | "vmid">, guests: readonly Pick<ProxmoxGuest, "vmid" | "name" | "type">[], t: Translate): string {
  if (backup.vmid === null) return t("pve.bk.unknownGuest");
  const type = backupType(backup);
  const guest = guests.find((entry) => entry.vmid === backup.vmid && (type === null || entry.type === type));
  return guest?.name || `${type ? `${t(`pve.type.${type}`)} ` : ""}${backup.vmid}`;
}

/** Active storages of a node that take backups. */
export const backupStorages = (storages: readonly ProxmoxStorage[], node: string): ProxmoxStorage[] => storages.filter((entry) => entry.active && entry.node === node && entry.content.includes("backup"));

export const BACKUP_MODES = ["snapshot", "suspend", "stop"] as const;
export const BACKUP_COMPRESSIONS = ["zstd", "gzip", "lzo", "none"] as const;

export interface BackupValues {
  /** Id of the guest, as the field holds it. */
  vmid: string;
  /** Empty lets the command use the only one of the node. */
  storage: string;
  mode: (typeof BACKUP_MODES)[number];
  /** Undefined on a Proxmox Backup Server, which compresses by itself. */
  compress?: (typeof BACKUP_COMPRESSIONS)[number];
  notes: string;
  protected: boolean;
}

export function backupCreateRequest(connection: string, values: BackupValues): OperationRequest {
  const notes = values.notes.trim();
  return {
    command: ["proxmox", "backup", "create"],
    args: [values.vmid],
    options: {
      connection,
      ...(values.storage ? { storage: values.storage } : {}),
      mode: values.mode,
      ...(values.compress ? { compress: values.compress } : {}),
      ...(notes ? { notes } : {}),
      ...(values.protected ? { protected: true as const } : {}),
    },
    fixed: ["--yes"],
  };
}

export const backupRemoveRequest = (connection: string, volid: string): OperationRequest => ({ command: ["proxmox", "backup", "remove"], args: [volid], options: { connection, confirm: volid } });

export interface RestoreValues {
  vmid: string;
  /** Empty keeps the storage written in the backup; a container always names one. */
  storage: string;
  /** Replace the guest that has the id. */
  force: boolean;
}

export type RestoreErrors = Partial<Record<"vmid" | "storage", { key: string; values?: Record<string, string | number> }>>;

/** What is wrong in each field of the restore; `guests` are the ones of the server. */
export function validateRestore(values: RestoreValues, type: ProxmoxGuest["type"], guests: readonly ProxmoxGuest[] | undefined): RestoreErrors {
  const errors: RestoreErrors = {};
  const id = values.vmid.trim();
  const current = guests?.find((guest) => String(guest.vmid) === id);
  if (!VMID.test(id)) errors.vmid = { key: "pve.e.cloneId" };
  else if (!values.force) {
    if (current) errors.vmid = { key: "pve.e.restoreTaken", values: { id } };
  } else if (guests && !current) errors.vmid = { key: "pve.e.restoreMissing", values: { id } };
  else if (current && current.type !== type) errors.vmid = { key: "pve.e.restoreType", values: { id } };
  else if (current && current.status !== "stopped") errors.vmid = { key: "pve.e.restoreOn", values: { name: current.name } };
  if (type === "lxc" && !values.storage) errors.storage = { key: "pve.e.restoreStorage" };
  return errors;
}

/** The restore; without values, the dry run that tells the next free id. */
export function restoreRequest(connection: string, volid: string, values?: RestoreValues): OperationRequest {
  const vmid = values?.vmid.trim();
  return {
    command: ["proxmox", "backup", "restore"],
    args: [volid],
    options: {
      connection,
      ...(vmid ? { vmid } : {}),
      ...(values?.storage ? { storage: values.storage } : {}),
      // The plan already carries the confirmation: the service refuses a run whose options differ from the plan.
      ...(values?.force && vmid ? { force: true as const, confirm: vmid } : {}),
    },
    ...(values && !values.force ? { fixed: ["--yes"] } : {}),
  };
}

/** Online nodes a guest can move to. */
export const migrationTargets = (nodes: Places["nodes"], node: string): string[] => nodes.filter((entry) => entry.status === "online" && entry.name !== node).map((entry) => entry.name);

export interface MigrateValues {
  target: string;
  localDisks: boolean;
  /** Empty keeps the storage of the same name. */
  storage: string;
}

export const migrateRequest = (connection: string, vmid: number, values: MigrateValues): OperationRequest => ({
  command: ["proxmox", "guest", "migrate"],
  args: [String(vmid)],
  options: { connection, target: values.target, ...(values.localDisks ? { "with-local-disks": true as const } : {}), ...(values.storage ? { "target-storage": values.storage } : {}) },
  fixed: ["--yes"],
});

/* ------------------------------------------- Backup jobs and backup edition */

/** Id of a job on the page: two servers may have the same one. */
export const jobId = (connection: string, job: Pick<ProxmoxBackupJob, "id">) => `${connection}/${job.id}`;

const WEEKDAY = "(?:mon|tue|wed|thu|fri|sat|sun)";
const EVENT = new RegExp(`^(?:(${WEEKDAY}(?:(?:\\.\\.|,)${WEEKDAY})*)\\s+)?(\\d{1,2}):(\\d{2})$`, "i");

/** A calendar event of Proxmox in words ("mon..fri 02:00" is "seg a sex às 02:00"); the less common ones stay as they are written. */
export function scheduleText(schedule: string | null, t: Translate): string {
  const event = schedule?.trim() ?? "";
  if (!event) return "—";
  if (/^daily$/i.test(event)) return t("pve.jb.when.daily", { time: "00:00" });
  const parts = EVENT.exec(event);
  if (!parts) return event;
  const time = `${parts[2]!.padStart(2, "0")}:${parts[3]}`;
  if (!parts[1]) return t("pve.jb.when.daily", { time });
  const days = parts[1].toLowerCase().split(",").map((range) => range.split("..").map((day) => t(`pve.jb.day.${day}`)).join(t("pve.jb.when.to")));
  return t("pve.jb.when.days", { days: days.join(", "), time });
}

export const KEEP_RULES = ["last", "hourly", "daily", "weekly", "monthly", "yearly"] as const;
export type KeepRule = (typeof KEEP_RULES)[number];
const KEEP_FIELD = { last: "keepLast", hourly: "keepHourly", daily: "keepDaily", weekly: "keepWeekly", monthly: "keepMonthly", yearly: "keepYearly" } as const;

/** How many backups a job keeps, in words: "7 dias, 4 semanas". */
export function retentionText(retention: ProxmoxRetention | null, t: Translate): string {
  if (!retention) return t("pve.jb.keep.storage");
  if (retention.keepAll) return t("pve.jb.keep.all");
  const rules = KEEP_RULES.flatMap((rule) => {
    const n = retention[KEEP_FIELD[rule]];
    return n ? [t(`pve.jb.keep.${rule}${n === 1 ? ".one" : ""}`, { n })] : [];
  });
  // Every rule at 0 deletes nothing.
  return rules.join(", ") || t("pve.jb.keep.all");
}

type NamedGuest = { vmid: number; name: string | null };

/** `web (100), banco (101)`; past `most`, only how many are left. */
export function guestNames(guests: readonly NamedGuest[], t: Translate, most = 12): string {
  const names = guests.slice(0, most).map((guest) => (guest.name ? `${guest.name} (${guest.vmid})` : String(guest.vmid)));
  return guests.length > most ? t("pve.jb.andMore", { names: names.join(", "), n: guests.length - most }) : names.join(", ");
}

/** The guests a job takes, short enough for a row. */
export function selectionText(selection: ProxmoxBackupJob["selection"], guests: readonly NamedGuest[], t: Translate): string {
  if (selection.kind === "pool") return t("pve.jb.pool", { name: selection.pool });
  const ids = selection.kind === "all" ? selection.exclude : selection.vmids;
  const names = ids.slice(0, 3).map((vmid) => guests.find((guest) => guest.vmid === vmid)?.name || String(vmid)).join(", ");
  const text = ids.length > 3 ? t("pve.jb.andMore", { names, n: ids.length - 3 }) : names;
  if (selection.kind === "vmid") return text || "—";
  return ids.length ? t("pve.jb.allBut", { names: text }) : t("pve.jb.all");
}

/** Storages that take backups, one per name, on one node or, without it, on any. */
export function jobStorages(storages: readonly ProxmoxStorage[], node: string): ProxmoxStorage[] {
  const usable = storages.filter((entry) => entry.active && (!node || entry.node === node) && entry.content.includes("backup"));
  return usable.filter((entry, index) => usable.findIndex((other) => other.name === entry.name) === index);
}

export interface JobValues {
  schedule: string;
  storage: string;
  pick: ProxmoxBackupJob["selection"]["kind"];
  vmids: number[];
  exclude: number[];
  pool: string;
  /** Empty is any node. */
  node: string;
  mode: string;
  /** Empty when the job does not say. */
  compress: string;
  /** `storage` leaves it to the storage, `all` deletes nothing and `rules` keeps the quantities of `keep`. */
  retention: "storage" | "all" | "rules";
  keep: Record<KeepRule, string>;
  notes: string;
  comment: string;
  enabled: boolean;
}

/** The fields of these texts have one line: the breaks of a text written elsewhere become spaces. */
export const oneLine = (text: string | null) => (text ?? "").replace(/\s*\r?\n\s*/g, " ");

const keepValues = (retention: ProxmoxRetention | null) => Object.fromEntries(KEEP_RULES.map((rule) => [rule, String(retention?.[KEEP_FIELD[rule]] ?? "")])) as Record<KeepRule, string>;

/** What the form of a new job opens with, and of a job that exists, its present values. */
export function jobValues(job?: ProxmoxBackupJob): JobValues {
  if (!job) return { schedule: "", storage: "", pick: "vmid", vmids: [], exclude: [], pool: "", node: "", mode: "snapshot", compress: "zstd", retention: "storage", keep: keepValues(null), notes: "", comment: "", enabled: true };
  const { selection, retention } = job;
  return {
    schedule: job.schedule ?? "", storage: job.storage ?? "", pick: selection.kind,
    vmids: selection.kind === "vmid" ? selection.vmids : [], exclude: selection.kind === "all" ? selection.exclude : [], pool: selection.kind === "pool" ? selection.pool : "",
    node: job.node ?? "", mode: job.mode, compress: job.compress ?? "",
    retention: !retention ? "storage" : retention.keepAll ? "all" : "rules", keep: keepValues(retention),
    notes: oneLine(job.notesTemplate), comment: oneLine(job.comment), enabled: job.enabled,
  };
}

export type JobField = "schedule" | "storage" | "guests" | "pool" | "keep";
export type JobErrors = Partial<Record<JobField, string>>;

/** The service takes options of up to this many characters, the list of ids included. */
const OPTION_LIMIT = 1024;

/** Message key of what is wrong in each field, in the order of the form. */
export function validateJob(values: JobValues, storages: readonly Pick<ProxmoxStorage, "name">[]): JobErrors {
  const errors: JobErrors = {};
  if (!values.schedule.trim()) errors.schedule = "pve.e.jobSchedule";
  if (!storages.some((entry) => entry.name === values.storage)) errors.storage = !storages.length ? "pve.e.jobNoStorage" : "pve.e.jobStorage";
  if (values.pick === "vmid" && !values.vmids.length) errors.guests = "pve.e.jobGuests";
  else if (values.pick !== "pool" && (values.pick === "all" ? values.exclude : values.vmids).join(",").length > OPTION_LIMIT) errors.guests = "pve.e.jobTooMany";
  if (values.pick === "pool" && !values.pool.trim()) errors.pool = "pve.e.jobPool";
  if (values.retention === "rules") {
    const given = KEEP_RULES.map((rule) => values.keep[rule].trim()).filter(Boolean);
    if (given.some((value) => !/^\d{1,9}$/.test(value))) errors.keep = "pve.e.jobKeep";
    else if (!given.some((value) => Number(value) > 0)) errors.keep = "pve.e.jobKeepNone";
  }
  return errors;
}

type Options = NonNullable<OperationRequest["options"]>;
const ids = (list: readonly number[]) => [...list].sort((a, b) => a - b).join(",");

/** The creation, with the choices of the form; `compresses` is false on a Proxmox Backup Server. */
export function jobCreateRequest(connection: string, values: JobValues, compresses: boolean): OperationRequest {
  const notes = values.notes.trim();
  const comment = values.comment.trim();
  const options: Options = { connection, schedule: values.schedule.trim(), storage: values.storage };
  if (values.pick === "vmid") options.vmid = ids(values.vmids);
  else if (values.pick === "pool") options.pool = values.pool.trim();
  else {
    options.all = true;
    if (values.exclude.length) options.exclude = ids(values.exclude);
  }
  if (values.node) options.node = values.node;
  options.mode = values.mode;
  if (compresses && values.compress) options.compress = values.compress;
  if (values.retention === "all") options["keep-all"] = true;
  if (values.retention === "rules") for (const rule of KEEP_RULES) if (Number(values.keep[rule]) > 0) options[`keep-${rule}`] = values.keep[rule].trim();
  if (notes) options["notes-template"] = notes;
  if (comment) options.comment = comment;
  if (!values.enabled) options.disabled = true;
  return { command: ["proxmox", "backup", "job", "create"], options, fixed: ["--yes"] };
}

const jobUpdate = (connection: string, id: string, options: Options): OperationRequest => ({ command: ["proxmox", "backup", "job", "update"], args: [id], options: { connection, ...options }, fixed: ["--yes"] });

/** The update with only what changed from `before`, or undefined when nothing did. */
export function jobUpdateRequest(connection: string, id: string, before: JobValues, values: JobValues, compresses: boolean): OperationRequest | undefined {
  const options: Options = {};
  const clear: string[] = [];
  const now = (field: "schedule" | "storage" | "pool" | "node" | "mode" | "notes" | "comment") => (values[field].trim() === before[field].trim() ? undefined : values[field].trim());
  const schedule = now("schedule");
  if (schedule !== undefined) options.schedule = schedule;
  const storage = now("storage");
  if (storage !== undefined) options.storage = storage;

  const moved = values.pick !== before.pick;
  if (values.pick === "vmid" && (moved || ids(values.vmids) !== ids(before.vmids))) options.vmid = ids(values.vmids);
  if (values.pick === "pool" && (moved || now("pool") !== undefined)) options.pool = values.pool.trim();
  if (values.pick === "all" && (moved || ids(values.exclude) !== ids(before.exclude))) {
    // On a job of all the guests, the exceptions alone are enough; without any, it goes back to all of them.
    if (moved || !values.exclude.length) options.all = true;
    if (values.exclude.length) options.exclude = ids(values.exclude);
  }
  const mode = now("mode");
  if (mode !== undefined) options.mode = mode;
  if (compresses && values.compress && values.compress !== before.compress) options.compress = values.compress;

  if (values.retention === "storage" && before.retention !== "storage") clear.push("retention");
  if (values.retention === "all" && before.retention !== "all") options["keep-all"] = true;
  if (values.retention === "rules") {
    for (const rule of KEEP_RULES) {
      const count = Number(values.keep[rule] || 0);
      // A rule that is not named keeps its value, so the one that was emptied goes as 0.
      if (count !== (before.retention === "rules" ? Number(before.keep[rule] || 0) : 0)) options[`keep-${rule}`] = String(count);
    }
  }
  for (const [field, option] of [["node", "node"], ["notes", "notes-template"], ["comment", "comment"]] as const) {
    const next = now(field);
    if (next === "") clear.push(option);
    else if (next !== undefined) options[option] = next;
  }
  if (values.enabled !== before.enabled) options[values.enabled ? "enable" : "disable"] = true;
  if (clear.length) options.clear = clear.join(",");
  return Object.keys(options).length ? jobUpdate(connection, id, options) : undefined;
}

/** Turns a job on or off. */
export const jobSwitchRequest = (connection: string, id: string, on: boolean): OperationRequest => jobUpdate(connection, id, { [on ? "enable" : "disable"]: true });

/** The plan already carries the confirmation: the service refuses a run whose options differ from the plan. */
export const jobRemoveRequest = (connection: string, id: string): OperationRequest => ({ command: ["proxmox", "backup", "job", "remove"], args: [id], options: { connection, confirm: id } });

export interface BackupEdition {
  notes: string;
  protected: boolean;
}

/**
 * The change of the notes and of the protection of a backup, with only what is
 * different, or undefined. The protection goes as text, which the service takes
 * as well as a boolean, so the command shown to copy has its value.
 */
export function backupUpdateRequest(connection: string, volid: string, before: BackupEdition, values: BackupEdition): OperationRequest | undefined {
  const notes = values.notes.trim();
  const options: Options = {};
  if (notes !== before.notes.trim()) options.notes = notes;
  if (values.protected !== before.protected) options.protected = String(values.protected);
  if (!Object.keys(options).length) return undefined;
  if (before.protected && !values.protected) options.confirm = volid;
  return { command: ["proxmox", "backup", "update"], args: [volid], options: { connection, ...options }, fixed: ["--yes"] };
}

/* --------------------------------------- Creation, resources and disks (spec 0094) */

export type CreateKind = "vm" | "ct";
export const CREATE_TYPE: Record<CreateKind, ProxmoxGuest["type"]> = { vm: "vm", ct: "lxc" };
export const OS_TYPES = ["l26", "l24", "win11", "win10", "win8", "win7", "solaris", "other"] as const;
export const VM_FIRMWARES = ["seabios", "ovmf"] as const;

export interface CreateValues {
  node: string;
  name: string;
  /** Empty lets the command use the next free one. */
  vmid: string;
  cores: string;
  /** MiB, as the swap. */
  memory: string;
  swap: string;
  storage: string;
  /** Whole GiB. */
  disk: string;
  /** Volume of the ISO of a VM, empty for none, or of the template of a container. */
  image: string;
  bridge: string;
  address: "dhcp" | "fixed";
  ip: string;
  gateway: string;
  sshKey: string;
  ostype: (typeof OS_TYPES)[number];
  bios: (typeof VM_FIRMWARES)[number];
  agent: boolean;
  privileged: boolean;
  nesting: boolean;
  onboot: boolean;
  start: boolean;
}

/** What the form opens with: the defaults of the command. */
export const createValues = (kind: CreateKind, node: string): CreateValues => ({
  node, name: "", vmid: "", cores: kind === "vm" ? "2" : "1", memory: kind === "vm" ? "2048" : "512", swap: "512", storage: "", disk: "", image: "", bridge: "vmbr0",
  address: "dhcp", ip: "", gateway: "", sshKey: "", ostype: "l26", bios: "seabios", agent: false, privileged: false, nesting: false, onboot: false, start: false,
});

/** Fields that may be refused, in the order of the form. */
export const CREATE_FIELDS = ["node", "name", "vmid", "cores", "memory", "swap", "storage", "disk", "image", "bridge", "ip", "gateway", "sshKey"] as const;
export type CreateField = (typeof CREATE_FIELDS)[number];
export type CreateErrors = Partial<Record<CreateField, string>>;

/** A whole number as the command reads it, of at least `min`. */
const isWhole = (value: string, min: number) => /^(?:0|[1-9]\d{0,8})$/.test(value.trim()) && Number(value) >= min;
const isGuestName = (value: string) => value.trim().length <= 63 && GUEST_NAME.test(value.trim());
const IPV4 = "(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?!$|/)|(?=$|/))){4}";
export const ADDRESS = new RegExp(`^${IPV4}$`);
const CIDR = new RegExp(`^${IPV4}/(?:[1-9]|[12]\\d|3[0-2])$`);
const PUBLIC_KEY = /^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9]+|sk-[a-z0-9-]+@openssh\.com) AAAA[A-Za-z0-9+/]+={0,3}(?:[ \t].*)?$/;

/** Message key of what is wrong in each field; `used` are the ids of the server. */
export function validateCreate(kind: CreateKind, values: CreateValues, used: readonly number[]): CreateErrors {
  const errors: CreateErrors = {};
  const id = values.vmid.trim();
  const key = values.sshKey.trim();
  if (!values.node) errors.node = "pve.e.createNode";
  if (!isGuestName(values.name)) errors.name = "pve.e.guestName";
  if (id && !VMID.test(id)) errors.vmid = "pve.e.cloneId";
  else if (id && used.includes(Number(id))) errors.vmid = "pve.e.cloneIdTaken";
  if (!isWhole(values.cores, 1)) errors.cores = "pve.e.cores";
  if (!isWhole(values.memory, 16)) errors.memory = "pve.e.memory";
  if (kind === "ct" && !isWhole(values.swap, 0)) errors.swap = "pve.e.swap";
  if (!values.storage) errors.storage = "pve.e.createStorage";
  if (!isWhole(values.disk, 1)) errors.disk = "pve.e.disk";
  if (kind === "ct" && !values.image) errors.image = "pve.e.template";
  if (!values.bridge) errors.bridge = "pve.e.bridge";
  if (kind === "vm") return errors;
  if (values.address === "fixed") {
    if (!CIDR.test(values.ip.trim())) errors.ip = "pve.e.ip";
    if (values.gateway.trim() && !ADDRESS.test(values.gateway.trim())) errors.gateway = "pve.e.gateway";
  }
  if (key && !PUBLIC_KEY.test(key)) errors.sshKey = "pve.e.sshKey";
  else if (key.length > OPTION_LIMIT) errors.sshKey = "pve.e.sshKeyLong";
  return errors;
}

export function createRequest(connection: string, kind: CreateKind, values: CreateValues): OperationRequest {
  const vm = kind === "vm";
  const options: Options = { connection, node: values.node, [vm ? "name" : "hostname"]: values.name.trim() };
  const give = (option: string, value: string) => {
    if (value.trim()) options[option] = value.trim();
  };
  const turn = (option: string, on: boolean) => {
    if (on) options[option] = true;
  };
  give("vmid", values.vmid);
  give(vm ? "iso" : "template", values.image);
  give("cores", values.cores);
  give("memory", values.memory);
  if (!vm) give("swap", values.swap);
  give("storage", values.storage);
  give("disk", values.disk);
  give("bridge", values.bridge);
  if (vm) {
    options.ostype = values.ostype;
    options.bios = values.bios;
    turn("agent", values.agent);
  } else {
    options.ip = values.address === "dhcp" ? "dhcp" : values.ip.trim();
    if (values.address === "fixed") give("gateway", values.gateway);
    give("ssh-public-key", values.sshKey);
    turn("privileged", values.privileged);
    turn("nesting", values.nesting);
  }
  turn("onboot", values.onboot);
  turn("start", values.start);
  return { command: ["proxmox", kind, "create"], options, fixed: ["--yes"] };
}

/** Lines of the outcome of a creation: the id, the task and the state of the new guest. */
export function createLines(view: OperationView, t: Translate): string[] {
  const guest = taskData(view)?.guest;
  return [...(guest ? [`ID: ${guest.vmid}`] : []), ...taskLines(view, t), ...(guest?.status ? [t("pve.r.state", { state: t(guestStateKey(guest.status)) })] : [])];
}

export interface SettingsValues {
  cores: string;
  memory: string;
  swap: string;
  name: string;
  description: string;
  onboot: boolean;
}

export const settingsValues = (config: ProxmoxGuestSettings): SettingsValues => ({
  cores: String(config.cores ?? ""), memory: String(config.memoryMiB), swap: String(config.swapMiB ?? ""), name: config.name, description: oneLine(config.description), onboot: config.onBoot,
});

export const SETTINGS_FIELDS = ["cores", "memory", "swap", "name"] as const;
export type SettingsErrors = Partial<Record<(typeof SETTINGS_FIELDS)[number], string>>;

/** Message key of what is wrong in each field that changed: what the guest already has is no reason to refuse another change. */
export function validateSettings(before: SettingsValues, values: SettingsValues): SettingsErrors {
  const errors: SettingsErrors = {};
  const changed = (field: keyof SettingsErrors) => values[field].trim() !== before[field].trim();
  if (changed("cores") && !isWhole(values.cores, 1)) errors.cores = "pve.e.cores";
  if (changed("memory") && !isWhole(values.memory, 16)) errors.memory = "pve.e.memory";
  if (changed("swap") && !isWhole(values.swap, 0)) errors.swap = "pve.e.swap";
  if (changed("name") && !isGuestName(values.name)) errors.name = "pve.e.guestName";
  return errors;
}

/** The dry run that brings the present configuration: it asks for the automatic start the guest already has, and changes nothing. */
export const settingsReadRequest = (connection: string, guest: Pick<ProxmoxGuestDetail, "vmid" | "onBoot">): OperationRequest => ({ command: ["proxmox", "guest", "set"], args: [String(guest.vmid)], options: { connection, onboot: String(guest.onBoot) } });

/** The change with only what is different, or undefined. The automatic start goes as text, so the command shown to copy has its value. */
export function settingsRequest(connection: string, vmid: number, before: SettingsValues, values: SettingsValues): OperationRequest | undefined {
  const options: Options = {};
  for (const field of ["cores", "memory", "swap", "name", "description"] as const) if (values[field].trim() !== before[field].trim()) options[field] = values[field].trim();
  if (values.onboot !== before.onboot) options.onboot = String(values.onboot);
  return Object.keys(options).length ? { command: ["proxmox", "guest", "set"], args: [String(vmid)], options: { connection, ...options }, fixed: ["--yes"] } : undefined;
}

export type GuestDisk = ProxmoxGuestDetail["disks"][number];
export type ResizeMode = "add" | "final";
const GIB = 1024 ** 3;

/** GiB with up to two decimals: a present disk may not be a whole number of them. */
export const toGib = (value: number) => Math.round((value / GIB) * 100) / 100;

/** A disk that Proxmox can make larger: a volume of known size, not a CD drive nor a folder of the node. */
export const canResize = (guest: Pick<ProxmoxGuestDetail, "template" | "status">, disk: GuestDisk) => !guest.template && guest.status !== "unknown" && !disk.cdrom && disk.storage !== null && disk.sizeBytes !== null;

/** The size to send and the one the disk gets, or the message key of what is wrong. */
export function resizeOf(mode: ResizeMode, value: string, currentBytes: number): { size: string; nextGiB: number } | { error: string } {
  const amount = value.trim().replace(mode === "add" ? /^\+/ : /^$/, "");
  if (!/^[1-9]\d{0,6}$/.test(amount)) return { error: mode === "add" ? "pve.e.resizeAdd" : "pve.e.disk" };
  if (mode === "add") return { size: `+${amount}G`, nextGiB: toGib(currentBytes + Number(amount) * GIB) };
  return Number(amount) * GIB > currentBytes ? { size: `${amount}G`, nextGiB: Number(amount) } : { error: "pve.e.resizeSmall" };
}

export const resizeRequest = (connection: string, vmid: number, disk: string, size: string): OperationRequest => ({ command: ["proxmox", "guest", "resize"], args: [String(vmid)], options: { connection, disk, size }, fixed: ["--yes"] });

/* --------------------------------------- Images, disks and network cards (spec 0095) */

/** The images that a node downloads by itself. */
export type ImageKind = ProxmoxImage["kind"];
export const IMAGE_CONTENT: Record<ImageKind, string> = { iso: "iso", template: "vztmpl", disk: "import" };
export const CHECKSUM_ALGORITHMS = ["sha256", "sha512", "sha384", "sha224", "sha1", "md5"] as const;

/** Id of an image on the page: the storage of the same name on two nodes may have the same file. */
export const imageId = (image: Pick<ProxmoxImage, "node" | "volume">) => `${image.node}/${image.volume}`;

/** Names of the active storages of a node that take images of a kind or, without it, of any. An ESXi has disk images, but nothing is written on it. */
export function imageStorages(storages: readonly ProxmoxStorage[], node: string, kind?: ImageKind): string[] {
  const contents = kind ? [IMAGE_CONTENT[kind]] : Object.values(IMAGE_CONTENT);
  return [...new Set(storages.filter((entry) => entry.active && entry.node === node && entry.type !== "esxi" && contents.some((content) => entry.content.includes(content))).map((entry) => entry.name))];
}

const FILE_NAME = /^[\w.-]{1,255}$/;

/** An `.img` is an ISO unless the person says that it is a disk. */
export const isImg = (name: string) => /.\.img$/i.test(name);

/** The kind of an image by the extension of its file. Proxmox takes the one of a disk only in lower case. */
export const kindOfFile = (name: string): ImageKind | undefined => (/.\.(?:iso|img)$/i.test(name) ? "iso" : /.\.tar\.(?:gz|xz|zst)$/i.test(name) ? "template" : /.\.(?:qcow2|raw|vmdk)$/.test(name) ? "disk" : undefined);

/** The file name at the end of an address, or empty when it has none that Proxmox takes. */
export function fileOfUrl(address: string): string {
  if (!URL.canParse(address.trim())) return "";
  const last = new URL(address.trim()).pathname.split("/").pop() ?? "";
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // A stray percent sign: the name goes as it was written.
  }
  return FILE_NAME.test(name) ? name : "";
}

export interface DownloadValues {
  source: "url" | "catalog";
  node: string;
  storage: string;
  url: string;
  /** Already with what the address gives, when the person typed nothing. */
  filename: string;
  /** Empty when the name does not tell and nothing was chosen. */
  kind: ImageKind | "";
  algorithm: (typeof CHECKSUM_ALGORITHMS)[number];
  checksum: string;
  /** File name of a template of the catalog. */
  template: string;
}

/** Fields that may be refused, in the order of the form. */
export const DOWNLOAD_FIELDS = ["node", "storage", "url", "filename", "kind", "checksum", "template"] as const;
export type DownloadErrors = Partial<Record<(typeof DOWNLOAD_FIELDS)[number], string>>;

/** Message key of what is wrong in each field, with the rules of the command. */
export function validateDownload(values: DownloadValues): DownloadErrors {
  const errors: DownloadErrors = {};
  if (!values.node) errors.node = "pve.e.createNode";
  if (!values.storage) errors.storage = "pve.e.imageStorage";
  if (values.source === "catalog") {
    if (!values.template) errors.template = "pve.e.imageTemplate";
    return errors;
  }
  const address = values.url.trim();
  const name = values.filename.trim();
  if (!/^https?:\/\//i.test(address) || !URL.canParse(address)) errors.url = "pve.e.imageUrl";
  else if (new URL(address).username || new URL(address).password) errors.url = "pve.e.imageUrlUser";
  else if (address.length > OPTION_LIMIT) errors.url = "pve.e.imageUrlLong";
  if (!name) errors.filename = "pve.e.imageNoName";
  else if (!FILE_NAME.test(name)) errors.filename = "pve.e.imageName";
  else if (!kindOfFile(name)) errors.filename = "pve.fl.e.downloadExtension";
  // The name of a disk image on the storage says its format, which an .img does not.
  else if (values.kind === "disk" && isImg(name)) errors.filename = "pve.fl.e.img";
  else if (values.kind && values.kind !== kindOfFile(name)) errors.kind = "pve.e.imageKind";
  if (values.checksum.trim().length > OPTION_LIMIT) errors.checksum = "pve.e.imageChecksum";
  return errors;
}

export function downloadRequest(connection: string, values: DownloadValues): OperationRequest {
  const { node, storage } = values;
  const checksum = values.checksum.trim();
  return {
    command: ["proxmox", "image", "download"],
    options: {
      connection, node, storage,
      ...(values.source === "catalog"
        ? { template: values.template }
        : { url: values.url.trim(), filename: values.filename.trim(), ...(values.kind ? { kind: values.kind } : {}), ...(checksum ? { checksum, "checksum-algorithm": values.algorithm } : {}) }),
    },
    fixed: ["--yes"],
  };
}

/** The plan already carries the confirmation: the service refuses a run whose options differ from the plan. */
export const imageRemoveRequest = (connection: string, image: Pick<ProxmoxImage, "volume" | "node">): OperationRequest => ({ command: ["proxmox", "image", "remove"], args: [image.volume], options: { connection, node: image.node, confirm: image.volume } });

type HardwareGuest = Pick<ProxmoxGuestDetail, "type" | "status" | "template" | "disks" | "bootDisk">;

/**
 * The disk a VM starts from: the one the service read from the boot order.
 * Without that field, the rule the command uses when no order is set.
 */
export const bootDisk = (guest: Pick<HardwareGuest, "type" | "disks"> & { bootDisk?: string | null }): string | undefined => (guest.bootDisk !== undefined ? guest.bootDisk ?? undefined : guest.type === "vm" ? ["scsi0", "virtio0", "sata0", "ide0"].find((id) => guest.disks.some((disk) => disk.id === id && !disk.cdrom)) : undefined);

/** A disk that can be taken out: not the one it starts from, the main one of a container nor a CD drive. */
export const canRemoveDisk = (guest: HardwareGuest, disk: GuestDisk) => !guest.template && guest.status !== "unknown" && !disk.cdrom && disk.id !== "rootfs" && disk.id !== bootDisk(guest);

export const DISK_BUSES = ["scsi", "virtio", "sata"] as const;

export interface DiskValues {
  storage: string;
  /** Whole GiB. */
  size: string;
  bus: (typeof DISK_BUSES)[number];
  ssd: boolean;
  discard: boolean;
  /** Where a container mounts it. */
  path: string;
  backup: boolean;
}

export const DISK_FIELDS = ["storage", "size", "path"] as const;
export type DiskErrors = Partial<Record<(typeof DISK_FIELDS)[number], { key: string; values?: Record<string, string> }>>;

const plainPath = (path: string) => `/${path.split("/").filter(Boolean).join("/")}`;

function pathError(raw: string, disks: readonly GuestDisk[]): DiskErrors["path"] {
  const path = raw.trim();
  if (!path.startsWith("/")) return { key: "pve.e.mountStart" };
  // A comma would start another property of the disk.
  if (/[,\p{Cc}]/u.test(path) || path.split("/").some((part) => part === "." || part === "..")) return { key: "pve.e.mountPlain" };
  if (path.length > OPTION_LIMIT) return { key: "pve.e.mountLong" };
  if (plainPath(path) === "/") return { key: "pve.e.mountRoot" };
  const taken = disks.find((disk) => disk.mountPoint !== null && plainPath(disk.mountPoint) === plainPath(path));
  return taken && { key: "pve.e.mountTaken", values: { disk: taken.id } };
}

/** What is wrong in each field of a new disk. */
export function validateDisk(values: DiskValues, guest: Pick<HardwareGuest, "type" | "disks">): DiskErrors {
  const path = guest.type === "lxc" ? pathError(values.path, guest.disks) : undefined;
  return {
    ...(values.storage ? {} : { storage: { key: "pve.e.createStorage" } }),
    ...(isWhole(values.size, 1) ? {} : { size: { key: "pve.e.disk" } }),
    ...(path ? { path } : {}),
  };
}

export function diskAddRequest(connection: string, guest: Pick<ProxmoxGuestDetail, "vmid" | "type">, values: DiskValues): OperationRequest {
  const options: Options = { connection, storage: values.storage, size: values.size.trim() };
  if (guest.type === "vm") {
    options.bus = values.bus;
    // The virtio bus has no such property.
    if (values.ssd && values.bus !== "virtio") options.ssd = true;
    if (values.discard) options.discard = true;
  } else {
    options.path = values.path.trim();
    if (!values.backup) options["no-backup"] = true;
  }
  return { command: ["proxmox", "guest", "disk", "add"], args: [String(guest.vmid)], options, fixed: ["--yes"] };
}

/** Takes a disk out; with `destroy`, its volume goes too and the plan already carries the id as the confirmation. */
export const diskRemoveRequest = (connection: string, vmid: number, disk: string, destroy: boolean): OperationRequest => ({
  command: ["proxmox", "guest", "disk", "remove"],
  args: [String(vmid)],
  options: { connection, disk, ...(destroy ? { destroy: true as const, confirm: String(vmid) } : {}) },
  ...(destroy ? {} : { fixed: ["--yes"] }),
});

export type GuestNic = ProxmoxGuestDetail["networks"][number];
export const NIC_MODELS = ["virtio", "e1000", "rtl8139", "vmxnet3"] as const;

export interface NicValues {
  bridge: string;
  /** Empty is no VLAN. */
  vlan: string;
  firewall: boolean;
  /** Only in a VM. */
  model: string;
  /** Only in a container; `none` is a card that exists without an IPv4 of its own. */
  address: "dhcp" | "fixed" | "none";
  ip: string;
  gateway: string;
}

/** What the form opens with: the defaults of the command, or the present values of a card. */
export function nicValues(card?: GuestNic): NicValues {
  if (!card) return { bridge: "vmbr0", vlan: "", firewall: false, model: "virtio", address: "dhcp", ip: "", gateway: "" };
  const fixed = card.ip?.includes("/") ?? false;
  return { bridge: card.bridge ?? "", vlan: card.vlan === null ? "" : String(card.vlan), firewall: card.firewall, model: card.model ?? "", address: fixed ? "fixed" : card.ip === "dhcp" ? "dhcp" : "none", ip: fixed ? card.ip! : "", gateway: card.gateway ?? "" };
}

export const NIC_FIELDS = ["bridge", "vlan", "ip", "gateway"] as const;
export type NicErrors = Partial<Record<(typeof NIC_FIELDS)[number], string>>;

/** Message key of what is wrong in each field; of a card that exists, only in what changed. */
export function validateNic(type: ProxmoxGuest["type"], values: NicValues, before?: NicValues): NicErrors {
  const errors: NicErrors = {};
  const changed = (field: "bridge" | "vlan" | "ip" | "gateway") => !before || values[field].trim() !== before[field].trim();
  const vlan = values.vlan.trim();
  const gateway = values.gateway.trim();
  if (changed("bridge") && !values.bridge) errors.bridge = "pve.e.bridge";
  if (changed("vlan") && vlan && !(isWhole(vlan, 1) && Number(vlan) <= 4094)) errors.vlan = "pve.e.vlan";
  if (type === "vm" || values.address !== "fixed") return errors;
  if ((changed("ip") || before?.address !== "fixed") && !CIDR.test(values.ip.trim())) errors.ip = "pve.e.ip";
  if (changed("gateway")) {
    if (gateway && !ADDRESS.test(gateway)) errors.gateway = "pve.e.gateway";
    // The command has no option that takes only the gateway out.
    else if (!gateway && before?.gateway) errors.gateway = "pve.e.gatewayStays";
  }
  return errors;
}

export function nicAddRequest(connection: string, guest: Pick<ProxmoxGuestDetail, "vmid" | "type">, values: NicValues): OperationRequest {
  const options: Options = { connection, bridge: values.bridge };
  if (values.vlan.trim()) options.vlan = values.vlan.trim();
  if (values.firewall) options.firewall = true;
  if (guest.type === "vm") options.model = values.model;
  else {
    options.ip = values.address === "fixed" ? values.ip.trim() : "dhcp";
    if (values.address === "fixed" && values.gateway.trim()) options.gateway = values.gateway.trim();
  }
  return { command: ["proxmox", "guest", "nic", "add"], args: [String(guest.vmid)], options, fixed: ["--yes"] };
}

/** The change with only what is different, or undefined. The firewall goes as text, so the command shown to copy has its value. */
export function nicSetRequest(connection: string, guest: Pick<ProxmoxGuestDetail, "vmid" | "type">, nic: string, before: NicValues, values: NicValues): OperationRequest | undefined {
  const options: Options = {};
  const now = (field: "bridge" | "vlan" | "model" | "ip" | "gateway") => (values[field].trim() === before[field].trim() ? undefined : values[field].trim());
  const bridge = now("bridge");
  const vlan = now("vlan");
  const model = now("model");
  if (bridge !== undefined) options.bridge = bridge;
  if (vlan !== undefined) options.vlan = vlan || "none";
  if (values.firewall !== before.firewall) options.firewall = String(values.firewall);
  if (guest.type === "vm") {
    if (model !== undefined) options.model = model;
  } else if (values.address !== before.address || values.address === "fixed") {
    if (values.address === "dhcp") options.ip = "dhcp";
    if (values.address === "fixed") {
      if (before.address !== "fixed" || now("ip") !== undefined) options.ip = values.ip.trim();
      const gateway = now("gateway");
      if (gateway !== undefined) options.gateway = gateway;
    }
  }
  return Object.keys(options).length ? { command: ["proxmox", "guest", "nic", "set"], args: [String(guest.vmid)], options: { connection, nic, ...options }, fixed: ["--yes"] } : undefined;
}

export const nicRemoveRequest = (connection: string, vmid: number, nic: string): OperationRequest => ({ command: ["proxmox", "guest", "nic", "remove"], args: [String(vmid)], options: { connection, nic }, fixed: ["--yes"] });

/* --------------------------- CD media, boot order, move of a disk and run of a job (spec 0096) */

/** Proxmox writes the cloud-init drive as a CD: its media is not one to change. */
export const isCloudInit = (disk: Pick<GuestDisk, "source">) => /[:/]vm-\d+-cloudinit\b/.test(disk.source);

/** Media of a CD drive; null on an empty one. */
export const mediaOf = (disk: Pick<GuestDisk, "source">): string | null => (disk.source === "none" ? null : disk.source);

type MediaGuest = Pick<ProxmoxGuestDetail, "type" | "status" | "disks">;

/** A CD drive whose media can be changed. */
export const canChangeMedia = (guest: MediaGuest, disk: GuestDisk) => guest.type === "vm" && guest.status !== "unknown" && disk.cdrom && !isCloudInit(disk);

/** Where a CD drive is made on a VM that has none: `ide2`, as Proxmox does, or the first free position. */
export function newDrive(disks: readonly Pick<GuestDisk, "id">[]): string | undefined {
  const positions = ["ide2", ...[0, 1, 3].map((n) => `ide${n}`), ...[0, 1, 2, 3, 4, 5].map((n) => `sata${n}`)];
  return positions.find((position) => !disks.some((disk) => disk.id === position));
}

/** Puts an ISO in a CD drive or, without one, empties it. */
export const mediaRequest = (connection: string, vmid: number, drive: string, iso: string | null): OperationRequest => ({
  command: ["proxmox", "guest", "media"],
  args: [String(vmid)],
  options: { connection, drive, ...(iso === null ? { eject: true as const } : { iso }) },
  fixed: ["--yes"],
});

/** What a boot device is, in words: the service writes the lack of a media, of a bridge and of a name in English. */
export function bootLabel(device: ProxmoxBootDevice, t: Translate): string {
  if (device.kind === "cdrom" && device.label === "empty") return t("pve.md.none");
  if (device.kind === "net" && device.label === "no bridge") return t("pve.bo.noBridge");
  return device.label === "unknown" ? t("pve.bo.unknown") : device.label;
}

export const bootRequest = (connection: string, vmid: number, order: readonly string[]): OperationRequest => ({ command: ["proxmox", "guest", "boot"], args: [String(vmid)], options: { connection, order: order.join(",") }, fixed: ["--yes"] });

/** A disk that can go to another storage: a volume, and not a CD drive nor a folder of the node. */
export const canMoveDisk = (guest: Pick<ProxmoxGuestDetail, "template" | "status">, disk: GuestDisk) => !guest.template && guest.status !== "unknown" && !disk.cdrom && disk.storage !== null;

/** Proxmox never moves a volume of a container that is on. */
export const moveWaits = (guest: Pick<ProxmoxGuestDetail, "type" | "status">) => guest.type === "lxc" && guest.status !== "stopped";

export const DISK_FORMATS = ["raw", "qcow2", "vmdk"] as const;

export interface MoveValues {
  storage: string;
  deleteSource: boolean;
  /** Empty leaves it to Proxmox; only in a VM. */
  format: "" | (typeof DISK_FORMATS)[number];
}

export const diskMoveRequest = (connection: string, guest: Pick<ProxmoxGuestDetail, "vmid" | "type">, disk: string, values: MoveValues): OperationRequest => ({
  command: ["proxmox", "guest", "disk", "move"],
  args: [String(guest.vmid)],
  options: { connection, disk, storage: values.storage, ...(values.deleteSource ? { "delete-source": true as const } : {}), ...(guest.type === "vm" && values.format ? { format: values.format } : {}) },
  fixed: ["--yes"],
});

export const jobRunRequest = (connection: string, id: string): OperationRequest => ({ command: ["proxmox", "backup", "job", "run"], args: [id], options: { connection }, fixed: ["--yes"] });

/** The plan of the run of a job; undefined until it is read, or when the command refused it. */
export function jobRunPlan(view: OperationView | undefined): ProxmoxJobRunPlan | undefined {
  const plan = (view?.plan?.data as { plan?: ProxmoxJobRunPlan } | null | undefined)?.plan;
  return Array.isArray(plan?.runs) ? plan : undefined;
}

/** How each node ended, which comes on a failure too. */
export function jobRunResults(view: OperationView | undefined): ProxmoxJobNodeResult[] {
  const runs = (view?.result?.data as { runs?: ProxmoxJobNodeResult[] } | null | undefined)?.runs;
  return Array.isArray(runs) ? runs : [];
}

/**
 * What the plan of a run warns about. The job being off and the retention
 * come as fields of the plan. The rest the command writes in English: the
 * sentences it is known to write have their translation, and any other is
 * shown as it came.
 */
export function jobRunWarnings(plan: ProxmoxJobRunPlan, guests: readonly NamedGuest[], t: Translate): string[] {
  const named = (ids: string) => guestNames(ids.split(",").map((id) => guests.find((guest) => guest.vmid === Number(id)) ?? { vmid: Number(id), name: null }), t);
  const found: string[] = (plan.disabled ?? !plan.job.enabled) ? [t("pve.jr.off")] : [];
  let pruneSaid = false;
  const rest = (plan.warning ?? "")
    .replace("The job is off; running it now does not turn it on.", "")
    .replace(/Node (\S+) is offline: ([\d, ]+) stay out\./g, (_, node: string, ids: string) => (found.push(t("pve.jr.offline", { node, names: named(ids) })), ""))
    .replace(/No longer exist: ([\d, ]+)\./, (_, ids: string) => (found.push(t("pve.jr.gone", { ids })), ""))
    .replace("Each guest stays off while its backup is copied.", () => (found.push(t("pve.jb.stopWarn")), ""))
    .replace("The backups beyond the retention are deleted, except the protected ones.", () => ((pruneSaid = true), found.push(t("pve.jr.prune")), ""))
    .replace(/\s+/g, " ")
    .trim();
  if (plan.prunes && !pruneSaid) found.push(t("pve.jr.prune"));
  return rest ? [...found, rest] : found;
}

/** Nodes whose backup already started, in order, by the tasks the run reported. */
export const startedNodes = (events: readonly { message?: string }[], nodes: readonly string[]): string[] => nodes.filter((node) => events.some((event) => event.message?.includes(`UPID:${node}:`)));
