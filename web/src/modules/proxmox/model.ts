/**
 * Rules of the Proxmox module that need no screen (specs 0090 to 0093): what
 * the forms accept, which power actions a guest takes in its state, how a
 * state reads and the requests of the snapshots, the clone, the removals, the
 * backups, the migration and the backup jobs. The rules mirror the ones of the command
 * (`shared/proxmox/`), which has the last word: here they only spare a trip to
 * the service.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import { ApiError } from "../../lib/api.ts";
import type { OperationRequest, OperationView, ProxmoxBackup, ProxmoxBackupJob, ProxmoxConnection, ProxmoxGuest, ProxmoxNewConnection, ProxmoxRetention, ProxmoxStorage } from "../../lib/types.ts";

type Translate = (key: string, values?: Record<string, string | number>) => string;

export type GuestAction = "start" | "shutdown" | "reboot" | "suspend" | "resume" | "stop";

/** A guest with the connection it came from: the list joins the guests of every server. */
export type GuestRow = ProxmoxGuest & { connection: string };

export const guestRows = (connections: readonly ProxmoxConnection[]): GuestRow[] =>
  connections.flatMap((connection) => connection.guests.map((guest) => ({ ...guest, connection: connection.name })));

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

/** Message key of why a server could not be read. */
export const failureKey = (kind: unknown) => `pve.err.${typeof kind === "string" && FAILURES.includes(kind) ? kind : "other"}`;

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
  /** The new guest of a clone or the restored one. */
  guest?: { vmid: number; name: string };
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
