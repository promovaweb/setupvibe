/**
 * Backup jobs of a Proxmox cluster (spec 0093, FR-001 to FR-005; running one
 * now, spec 0096, FR-004).
 *
 * A job runs in Proxmox itself: here it is read, created, changed and removed.
 * As in the other modules, each write has a plan that checks the rules without
 * writing, and a run that plans again inside the lock of the connection.
 * Proxmox answers these writes at once, without a task to follow; only the run
 * of a job has tasks, one per node. The typed confirmation of the removal belongs to the command.
 *
 * The requests take the options as they were typed, so the refusals come in
 * one order and name the option.
 */
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, requireStorage, sendCopyTask, sendInstant, type FieldChange, type InstantRequest } from "./backups.ts";
import { listGuests, listNodes, listStorage, read, type GuestType, type ProxmoxGuest } from "./resources.ts";
import type { TaskRequest } from "./snapshots.ts";
import { ProxmoxError, type ProxmoxErrorKind, type ProxmoxParams, type ProxmoxTransport } from "./transport.ts";

const JOBS_PATH = "/cluster/backup";

/** Which guests a job backs up. */
export type JobSelection =
  | { kind: "vmid"; vmids: number[] }
  | { kind: "all"; exclude: number[] }
  | { kind: "pool"; pool: string };

/** Rules of retention, in the order Proxmox writes them. */
export const KEEP_RULES = ["last", "hourly", "daily", "weekly", "monthly", "yearly"] as const;
export type KeepRule = (typeof KEEP_RULES)[number];

/** How many backups a job keeps; null is a rule that is not set. */
export type JobRetention = { keepAll: boolean } & Record<`keep${Capitalize<KeepRule>}`, number | null>;

export interface BackupJob {
  id: string;
  /** Calendar event of Proxmox, such as `mon..fri 02:00`. */
  schedule: string | null;
  enabled: boolean;
  storage: string | null;
  selection: JobSelection;
  /** The only node it runs on; null is every node. */
  node: string | null;
  mode: string;
  /** Null when the job does not say. */
  compress: string | null;
  /** Null when the retention of the storage applies. */
  retention: JobRetention | null;
  notesTemplate: string | null;
  comment: string | null;
  /** ISO date; null on a job that is off, or when Proxmox does not say. */
  nextRun: string | null;
}

/** A guest of a job; only the id is known of one that no longer exists. */
export interface JobGuest {
  vmid: number;
  name: string | null;
  type: GuestType | null;
  node: string | null;
}

export interface BackupJobDetail extends BackupJob {
  guests: JobGuest[];
}

export interface UncoveredGuest {
  vmid: number;
  name: string | null;
  type: GuestType;
}

/* ------------------------------------------------------------------- Texts */

const keepKey = (rule: KeepRule) => `keep${rule[0]!.toUpperCase()}${rule.slice(1)}` as `keep${Capitalize<KeepRule>}`;

/** `keep-daily=7,keep-weekly=4`, as Proxmox writes it. */
export function retentionText(retention: JobRetention): string {
  if (retention.keepAll) return "keep-all=1";
  return KEEP_RULES.flatMap((rule) => (retention[keepKey(rule)] === null ? [] : [`keep-${rule}=${retention[keepKey(rule)]}`])).join(",");
}

export function selectionText(selection: JobSelection): string {
  if (selection.kind === "pool") return `pool ${selection.pool}`;
  if (selection.kind === "vmid") return selection.vmids.join(",") || "none";
  return selection.exclude.length ? `all except ${selection.exclude.join(",")}` : "all";
}

// The template of the notes is one line, with the backslash and the line break escaped.
const escapeNotes = (notes: string) => notes.replaceAll("\\", "\\\\").replace(/\r?\n/g, "\\n");
const unescapeNotes = (notes: string) => notes.replace(/\\(n|\\)/g, (_, c: string) => (c === "n" ? "\n" : c));

/* ------------------------------------------------------------------- Reads */

// Proxmox is written in Perl: the same field may come as 8 or "8".
const text = z.union([z.string(), z.number().transform(String)]).nullish().transform((v) => v?.trim() || null);
const flag = z.union([z.boolean(), z.number(), z.string()]).nullish();
const isOn = (value: z.output<typeof flag>) => value === true || value === 1 || value === "1";
const jobFields = {
  schedule: text, enabled: flag, storage: text, vmid: text, all: flag, exclude: text, pool: text, node: text, mode: text, compress: text,
  "prune-backups": z.union([z.string(), z.record(z.string(), z.union([z.string(), z.number()]))]).nullish(),
  "notes-template": text, comment: text,
  "next-run": z.coerce.number().int().positive().nullish().catch(null),
};
const jobSchema = z.looseObject({ ...jobFields, id: z.string().optional() });
const jobsSchema = z.array(z.object({ ...jobFields, id: z.string() }));
const poolSchema = z.object({ members: z.array(z.object({ vmid: z.coerce.number().int().optional() })).nullish() });
const uncoveredSchema = z.array(z.object({ vmid: z.coerce.number().int(), name: text, type: z.enum(["qemu", "lxc"]) }));

const ids = (value: string | null) => (value ?? "").split(/[,;\s]+/).filter(Boolean).map(Number);

/** Reads the retention Proxmox keeps on a job or on a storage; null without a rule. */
export function retentionOf(raw: z.output<typeof jobSchema>["prune-backups"]): JobRetention | null {
  const pairs = typeof raw === "string" ? Object.fromEntries(raw.split(",").map((p) => p.trim().split("="))) as Record<string, string> : (raw ?? {});
  const count = (rule: KeepRule) => (/^\d+$/.test(String(pairs[`keep-${rule}`] ?? "")) ? Number(pairs[`keep-${rule}`]) : null);
  const retention: JobRetention = {
    keepAll: String(pairs["keep-all"] ?? "0") === "1",
    keepLast: count("last"), keepHourly: count("hourly"), keepDaily: count("daily"), keepWeekly: count("weekly"), keepMonthly: count("monthly"), keepYearly: count("yearly"),
  };
  return retentionText(retention) ? retention : null;
}

function jobOf(raw: z.output<typeof jobSchema>, id: string): BackupJob {
  const enabled = raw.enabled === null || raw.enabled === undefined || isOn(raw.enabled);
  return {
    id, schedule: raw.schedule, enabled, storage: raw.storage,
    selection: isOn(raw.all) ? { kind: "all", exclude: ids(raw.exclude) } : raw.pool !== null ? { kind: "pool", pool: raw.pool } : { kind: "vmid", vmids: ids(raw.vmid) },
    node: raw.node, mode: raw.mode ?? "snapshot",
    // `1` is the old way of asking for lzo.
    compress: raw.compress === "0" ? "none" : raw.compress === "1" ? "lzo" : raw.compress,
    retention: retentionOf(raw["prune-backups"]),
    notesTemplate: raw["notes-template"] === null ? null : unescapeNotes(raw["notes-template"]),
    comment: raw.comment,
    nextRun: enabled && raw["next-run"] ? new Date(raw["next-run"] * 1000).toISOString() : null,
  };
}

/** Backup jobs of the cluster, by id. */
export async function listBackupJobs(transport: ProxmoxTransport): Promise<BackupJob[]> {
  const rows = await read(transport, jobsSchema, JOBS_PATH);
  return rows.map((raw) => jobOf(raw, raw.id)).sort((a, b) => a.id.localeCompare(b.id, "en"));
}

const readJob = async (transport: ProxmoxTransport, id: string): Promise<BackupJob> => jobOf(await readJobRow(transport, id), id);

/** The job as Proxmox writes it, with the options that `BackupJob` does not have. */
async function readJobRow(transport: ProxmoxTransport, id: string): Promise<z.output<typeof jobSchema>> {
  if (!/^\w[\w.:-]*$/.test(id)) throw error.usage(`Invalid job id "${id}". Use the id shown by the job list.`, { argument: "id" });
  try {
    return await read(transport, jobSchema, `${JOBS_PATH}/${id}`);
  } catch (e) {
    // Proxmox refuses an unknown id as an invalid parameter, not as a missing page.
    if (!(e instanceof ProxmoxError) || (e.kind !== "not-found" && !/no such job/i.test(e.message))) throw e;
    throw new ProxmoxError("not-found", `There is no backup job "${id}".`, { ...e.details, id });
  }
}

/** Guests a selection covers. A job of one node leaves out the guests of the others. */
async function coveredGuests(transport: ProxmoxTransport, selection: JobSelection, node: string | null, known?: ProxmoxGuest[]): Promise<JobGuest[]> {
  const guests = known ?? (await listGuests(transport));
  const here = guests.filter((g) => node === null || g.node === node);
  const asJobGuest = (g: ProxmoxGuest): JobGuest => ({ vmid: g.vmid, name: g.name || null, type: g.type, node: g.node });
  if (selection.kind === "all") return here.filter((g) => !selection.exclude.includes(g.vmid)).map(asJobGuest);
  if (selection.kind === "pool") {
    const pool = await read(transport, poolSchema, `/pools/${selection.pool}`).catch((e) => {
      if (e instanceof ProxmoxError && e.kind === "not-found") return { members: [] };
      throw e;
    });
    const members = new Set((pool.members ?? []).map((m) => m.vmid));
    return here.filter((g) => members.has(g.vmid)).map(asJobGuest);
  }
  return selection.vmids.flatMap((vmid): JobGuest[] => {
    const guest = guests.find((g) => g.vmid === vmid);
    if (!guest) return [{ vmid, name: null, type: null, node: null }];
    return here.includes(guest) ? [asJobGuest(guest)] : [];
  });
}

/** One job with the guests it covers. */
export async function getBackupJob(transport: ProxmoxTransport, id: string): Promise<BackupJobDetail> {
  const job = await readJob(transport, id);
  return { ...job, guests: await coveredGuests(transport, job.selection, job.node) };
}

/** Guests outside every backup job, by vmid. */
export async function listUncoveredGuests(transport: ProxmoxTransport): Promise<UncoveredGuest[]> {
  const rows = await read(transport, uncoveredSchema, "/cluster/backup-info/not-backed-up");
  return rows.map((g): UncoveredGuest => ({ vmid: g.vmid, name: g.name, type: g.type === "qemu" ? "vm" : "lxc" })).sort((a, b) => a.vmid - b.vmid);
}

/* -------------------------------------------------------------- Validation */

/** Options that creation and update share, as typed. */
export interface JobOptions {
  schedule?: string;
  storage?: string;
  /** Ids separated by commas. */
  vmid?: string;
  all?: boolean;
  /** Ids separated by commas; only with all the guests. */
  exclude?: string;
  pool?: string;
  node?: string;
  mode?: string;
  compress?: string;
  keep?: Partial<Record<KeepRule, string>>;
  keepAll?: boolean;
  notesTemplate?: string;
  comment?: string;
}

function parseIds(raw: string, option: string): number[] {
  const parts = raw.split(",").map((p) => p.trim());
  const wrong = parts.find((p) => !/^[1-9]\d{2,8}$/.test(p));
  if (wrong !== undefined) throw error.usage(`Invalid ${option} "${wrong}". Use ids of 100 or higher, separated by commas.`, { option });
  return [...new Set(parts.map(Number))];
}

/** The selection asked, or undefined when no option chooses one. `current` is the one of the job being changed. */
function parseSelection(options: JobOptions, current?: JobSelection): JobSelection | undefined {
  const { vmid, all = false, exclude, pool } = options;
  const ways = [vmid !== undefined, all, pool !== undefined].filter(Boolean).length;
  if (ways > 1) throw error.usage("Use only one way of choosing the guests: --vmid, --all or --pool.", { option: "--vmid" });
  // On a job that already takes all the guests, --exclude alone changes the exceptions.
  const everyone = all || (ways === 0 && current?.kind === "all");
  if (exclude !== undefined && !everyone) throw error.usage("--exclude only goes with --all.", { option: "--exclude" });
  if (vmid !== undefined) return { kind: "vmid", vmids: parseIds(vmid, "--vmid") };
  if (pool !== undefined) {
    if (!pool.trim()) throw error.usage("Give the name of the pool in --pool.", { option: "--pool" });
    return { kind: "pool", pool: pool.trim() };
  }
  return all || exclude !== undefined ? { kind: "all", exclude: exclude === undefined ? [] : parseIds(exclude, "--exclude") } : undefined;
}

/** The retention asked, or undefined without an option. Rules that are not named keep the value of `current`. */
function parseRetention({ keep = {}, keepAll = false }: JobOptions, current: JobRetention | null = null): JobRetention | undefined {
  const named = KEEP_RULES.filter((rule) => keep[rule] !== undefined);
  for (const rule of named) {
    if (!/^\d{1,9}$/.test(keep[rule]!)) throw error.usage(`Invalid --keep-${rule} "${keep[rule]}". The retention is a whole number, 0 or higher.`, { option: `--keep-${rule}` });
  }
  if (keepAll && named.length) throw error.usage(`--keep-all does not go with the other rules (--keep-${named[0]}).`, { option: "--keep-all" });
  if (!keepAll && !named.length) return undefined;
  const count = (rule: KeepRule) => (keepAll ? null : keep[rule] === undefined ? (current?.[keepKey(rule)] ?? null) : Number(keep[rule]));
  return { keepAll, keepLast: count("last"), keepHourly: count("hourly"), keepDaily: count("daily"), keepWeekly: count("weekly"), keepMonthly: count("monthly"), keepYearly: count("yearly") };
}

/** Whether the retention deletes anything: with every rule at 0 Proxmox keeps all. */
const prunes = (retention: JobRetention) => !retention.keepAll && KEEP_RULES.some((rule) => (retention[keepKey(rule)] ?? 0) > 0);

const requiredSchedule = (schedule: string | undefined) => {
  if (!schedule?.trim()) throw error.usage("Give when the job runs with --schedule, such as 'mon..fri 02:00' or 'daily'.", { option: "--schedule" });
  return schedule.trim();
};

/** The guests as listed now; refuses the ids that do not exist. */
async function requireGuests(transport: ProxmoxTransport, connection: string, selection: JobSelection): Promise<ProxmoxGuest[]> {
  const guests = await listGuests(transport);
  const missing = selection.kind === "vmid" ? selection.vmids.filter((vmid) => !guests.some((g) => g.vmid === vmid)) : [];
  if (missing.length) throw new ProxmoxError("not-found", `No VM or container ${missing.join(", ")} on connection "${connection}".`, { connection, vmids: missing });
  return guests;
}

/**
 * Checks the storage, on the node of the job or on any, then the node. Returns
 * whether the storage is a Proxmox Backup Server.
 */
async function requireJobStorage(transport: ProxmoxTransport, name: string | null, node: string | null, checkOptions: () => void = () => {}): Promise<boolean> {
  const [storages, nodes] = await Promise.all([listStorage(transport), node === null ? [] : listNodes(transport)]);
  const knownNode = nodes.some((n) => n.name === node);
  // An unknown node has its own refusal below: it must not look like a missing storage.
  const here = storages.filter((s) => !knownNode || s.node === node);
  const where = knownNode ? ` on node ${node}` : "";
  const found = here.filter((s) => s.name === name);
  const usable = [...new Set(here.filter((s) => s.content.includes("backup")).map((s) => s.name))].join(", ") || "none";
  if (name !== null) {
    if (!found.length) throw new ProxmoxError("not-found", `No storage "${name}"${where}. For backups: ${usable}.`, { storage: name });
    if (!found.some((s) => s.content.includes("backup"))) throw error.usage(`Storage "${name}" does not take backups. For backups${where}: ${usable}.`, { option: "--storage" });
  }
  checkOptions();
  if (node !== null && !knownNode) throw new ProxmoxError("not-found", `There is no node "${node}" in the cluster. Nodes: ${nodes.map((n) => n.name).join(", ")}.`, { node });
  return found.some((s) => s.type === "pbs");
}

function checkModeAndCompression({ mode, compress }: JobOptions): void {
  if (mode !== undefined && !(BACKUP_MODES as readonly string[]).includes(mode)) throw error.usage(`Invalid --mode "${mode}". Use ${BACKUP_MODES.join(", ")}.`, { option: "--mode" });
  if (compress !== undefined && !(BACKUP_COMPRESSIONS as readonly string[]).includes(compress)) throw error.usage(`Invalid --compress "${compress}". Use ${BACKUP_COMPRESSIONS.join(", ")}.`, { option: "--compress" });
}

const COMPRESS_NOTE = "the Proxmox Backup Server compresses by itself, so --compress is not sent";
const compressParam = (compress: string) => (compress === "none" ? "0" : compress);
const sentences = (parts: Array<string | null | false>) => parts.filter(Boolean).join(" ") || null;

/** Parameters of a selection. */
function selectionParams(selection: JobSelection): Record<string, string | number> {
  if (selection.kind === "pool") return { pool: selection.pool };
  if (selection.kind === "vmid") return selection.vmids.length ? { vmid: selection.vmids.join(",") } : {};
  return { all: 1, ...(selection.exclude.length ? { exclude: selection.exclude.join(",") } : {}) };
}

/* ------------------------------------------------------------------ Create */

export interface JobCreateRequest extends JobOptions {
  connection: string;
  /** Create the job off. */
  disabled?: boolean;
}

export interface JobCreatePlan extends InstantRequest {
  connection: string;
  schedule: string;
  enabled: boolean;
  storage: string;
  selection: JobSelection;
  /** Guests covered today. */
  guests: JobGuest[];
  node: string | null;
  mode: string;
  /** Null when the storage compresses by itself; see `compressNote`. */
  compress: string | null;
  compressNote: string | null;
  /** Null leaves the retention to the storage. */
  retention: JobRetention | null;
  notesTemplate: string | null;
  comment: string | null;
  warning: string | null;
}

export interface JobCreateResult {
  plan: JobCreatePlan;
  changed: true;
  id: string;
  /** The new job; null when it could not be read back. */
  job: BackupJob | null;
}

/** What the new job would be. Never writes; the id is only made when the job is created. */
export async function planJobCreation(transport: ProxmoxTransport, request: JobCreateRequest): Promise<JobCreatePlan> {
  const { connection } = request;
  const schedule = requiredSchedule(request.schedule);
  const storage = request.storage?.trim();
  if (!storage) throw error.usage("Give the storage of the backups with --storage.", { option: "--storage" });
  if (request.vmid === undefined && !request.all && request.pool === undefined) throw error.usage("Choose the guests with --vmid, --all or --pool.", { option: "--vmid" });
  const selection = parseSelection(request)!;
  const retention = parseRetention(request) ?? null;
  const node = request.node ?? null;

  const known = await requireGuests(transport, connection, selection);
  const pbs = await requireJobStorage(transport, storage, node, () => checkModeAndCompression(request));
  const guests = await coveredGuests(transport, selection, node, known);
  const mode = request.mode ?? "snapshot";
  const compress = pbs ? null : (request.compress ?? "zstd");
  const notesTemplate = request.notesTemplate?.trim() || null;
  const comment = request.comment?.trim() || null;
  const enabled = !request.disabled;
  return {
    connection, schedule, enabled, storage, selection, guests, node, mode, compress, compressNote: pbs ? COMPRESS_NOTE : null, retention, notesTemplate, comment,
    warning: sentences([
      retention && prunes(retention) && "The backups beyond the retention are deleted at each run, except the protected ones.",
      !guests.length && "Today the job covers no VM or container.",
    ]),
    method: "POST", path: JOBS_PATH,
    params: {
      schedule, storage, ...selectionParams(selection), mode,
      ...(compress === null ? {} : { compress: compressParam(compress) }),
      enabled: enabled ? 1 : 0,
      ...(node === null ? {} : { node }),
      ...(retention === null ? {} : { "prune-backups": retentionText(retention) }),
      ...(notesTemplate === null ? {} : { "notes-template": escapeNotes(notesTemplate) }),
      ...(comment === null ? {} : { comment }),
    },
  };
}

/** Id in the format of Proxmox, which does not return the one it would make. */
function newJobId(): string {
  const hex = randomBytes(6).toString("hex");
  return `backup-${hex.slice(0, 8)}-${hex.slice(8)}`;
}

/** Creates a job and returns its id. */
export async function runJobCreation(transport: ProxmoxTransport, request: JobCreateRequest, { newId = newJobId }: { newId?: () => string } = {}): Promise<JobCreateResult> {
  return withConnectionLock(request.connection, async () => {
    const planned = await planJobCreation(transport, request);
    const id = newId();
    const plan = { ...planned, params: { id, ...planned.params } };
    await sendInstant(transport, plan);
    // The job is created: a failure to read it does not turn it into an error.
    return { plan, changed: true, id, job: await readJob(transport, id).catch(() => null) };
  });
}

/* ------------------------------------------------------------------ Update */

/** What `--clear` takes out, and the parameter of each. */
export const CLEARABLE = { retention: "prune-backups", comment: "comment", "notes-template": "notes-template", node: "node" } as const;
type Clearable = keyof typeof CLEARABLE;

export interface JobUpdateRequest extends JobOptions {
  connection: string;
  id: string;
  enable?: boolean;
  disable?: boolean;
  /** Names of `CLEARABLE`, separated by commas. */
  clear?: string;
}

export interface JobUpdatePlan extends InstantRequest {
  connection: string;
  id: string;
  /** The job before the change. */
  job: BackupJob;
  /** Empty when the job already is as asked: nothing would be sent. */
  changes: FieldChange[];
  /** Guests covered after the change; null when the selection stays. */
  guests: JobGuest[] | null;
  compressNote: string | null;
  warning: string | null;
}

export interface JobUpdateResult {
  plan: JobUpdatePlan;
  /** False when the job already was as asked. */
  changed: boolean;
  id: string;
  /** The job after the change; null when it could not be read back. */
  job: BackupJob | null;
}

function parseClear(request: JobUpdateRequest): Clearable[] {
  if (request.clear === undefined) return [];
  const names = [...new Set(request.clear.split(",").map((n) => n.trim()))];
  const wrong = names.find((n) => !Object.hasOwn(CLEARABLE, n));
  if (wrong !== undefined) throw error.usage(`Invalid --clear "${wrong}". Use ${Object.keys(CLEARABLE).join(", ")}.`, { option: "--clear" });
  const given: Record<Clearable, string | false | undefined> = {
    retention: request.keepAll ? "--keep-all" : KEEP_RULES.filter((r) => request.keep?.[r] !== undefined).map((r) => `--keep-${r}`)[0],
    comment: request.comment !== undefined && "--comment",
    "notes-template": request.notesTemplate !== undefined && "--notes-template",
    node: request.node !== undefined && "--node",
  };
  const both = (names as Clearable[]).find((n) => given[n]);
  if (both) throw error.usage(`Use --clear ${both} or ${given[both]}, not both.`, { option: "--clear" });
  return names as Clearable[];
}

/** What a new retention deletes at the next run, when it keeps less than the present one. */
function retentionWarning(current: JobRetention | null, next: JobRetention | null): string | null {
  if (next === null) return "The retention of the storage applies from the next run on, and may delete older backups.";
  if (!prunes(next)) return null;
  const lower = current === null || !prunes(current) || KEEP_RULES.some((rule) => (next[keepKey(rule)] ?? 0) < (current[keepKey(rule)] ?? 0));
  return lower ? "The backups beyond the new retention are deleted at the next run, except the protected ones." : null;
}

/** What would change in the job. Never writes. */
export async function planJobUpdate(transport: ProxmoxTransport, request: JobUpdateRequest): Promise<JobUpdatePlan> {
  const { connection, id, enable = false, disable = false } = request;
  if (enable && disable) throw error.usage("Use --enable or --disable, not both.", { option: "--enable" });
  const clear = parseClear(request);
  const asked = [request.schedule, request.storage, request.vmid, request.exclude, request.pool, request.node, request.mode, request.compress, request.notesTemplate, request.comment, ...Object.values(request.keep ?? {})].some((v) => v !== undefined);
  if (!asked && !request.all && !request.keepAll && !enable && !disable && !clear.length) throw error.usage(`Nothing to change in "${id}": give at least one option, such as --schedule or --disable.`, { argument: "id" });
  const schedule = request.schedule === undefined ? undefined : requiredSchedule(request.schedule);

  const job = await readJob(transport, id);
  const selection = parseSelection(request, job.selection);
  const retention = parseRetention(request, job.retention);
  const node = clear.includes("node") ? null : (request.node ?? job.node);
  const storage = request.storage?.trim() ?? job.storage;
  if (storage === "") throw error.usage("Give the name of the storage in --storage.", { option: "--storage" });
  const known = selection ? await requireGuests(transport, connection, selection) : undefined;
  let pbs = false;
  if (request.storage !== undefined || request.node !== undefined || request.compress !== undefined) pbs = await requireJobStorage(transport, storage, node, () => checkModeAndCompression(request));
  else checkModeAndCompression(request);

  const params: ProxmoxParams = {};
  const gone: string[] = [];
  const changes: FieldChange[] = [];
  /** Registers one value when it changes; a null one is taken out. */
  const change = (field: string, param: string, current: string | null, next: string | null | undefined, sent: string | number | null | undefined = next) => {
    if (next === undefined || next === current) return;
    changes.push({ field, current, next });
    if (sent === null || sent === undefined) gone.push(param);
    else params[param] = sent;
  };
  const optional = (name: Clearable, value: string | undefined) => (clear.includes(name) ? null : value === undefined ? undefined : value.trim() || null);

  change("schedule", "schedule", job.schedule, schedule);
  change("storage", "storage", job.storage, storage ?? undefined);
  if (selection && selectionText(selection) !== selectionText(job.selection)) {
    const before = selectionParams(job.selection);
    const after = selectionParams(selection);
    changes.push({ field: "guests", current: selectionText(job.selection), next: selectionText(selection) });
    for (const [key, value] of Object.entries(after)) if (before[key] !== value) params[key] = value;
    gone.push(...Object.keys(before).filter((key) => !(key in after)));
  }
  change("mode", "mode", job.mode, request.mode);
  if (request.compress !== undefined && !pbs) change("compress", "compress", job.compress, request.compress, compressParam(request.compress));
  if (enable || disable) change("enabled", "enabled", job.enabled ? "yes" : "no", enable ? "yes" : "no", enable ? 1 : 0);
  // The order of --clear is the one of `delete`.
  const nextRetention = clear.includes("retention") ? null : retention;
  const notes = optional("notes-template", request.notesTemplate);
  const last: Record<Clearable, () => void> = {
    retention: () => change("retention", CLEARABLE.retention, job.retention && retentionText(job.retention), nextRetention && retentionText(nextRetention)),
    comment: () => change("comment", CLEARABLE.comment, job.comment, optional("comment", request.comment)),
    "notes-template": () => change("notesTemplate", CLEARABLE["notes-template"], job.notesTemplate, notes, notes && escapeNotes(notes)),
    node: () => change("node", CLEARABLE.node, job.node, optional("node", request.node)),
  };
  for (const name of new Set([...clear, ...(Object.keys(CLEARABLE) as Clearable[])])) last[name]();

  const changed = (field: string) => changes.some((c) => c.field === field);
  const guests = selection && changed("guests") ? await coveredGuests(transport, selection, node, known) : null;
  return {
    connection, id, job, changes, guests,
    compressNote: pbs && request.compress !== undefined ? COMPRESS_NOTE : null,
    warning: sentences([
      disable && changed("enabled") && "While the job is off, its VMs and containers get no automatic backup from it.",
      changed("retention") && retentionWarning(job.retention, nextRetention ?? null),
      guests !== null && !guests.length && "Today the job covers no VM or container.",
    ]),
    method: "PUT", path: `${JOBS_PATH}/${id}`,
    params: { ...params, ...(gone.length ? { delete: gone.join(",") } : {}) },
  };
}

/** Changes a job, sending only what is different, and returns it. */
export async function runJobUpdate(transport: ProxmoxTransport, request: JobUpdateRequest): Promise<JobUpdateResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planJobUpdate(transport, request);
    const { id } = plan;
    if (!plan.changes.length) return { plan, changed: false, id, job: plan.job };
    await sendInstant(transport, plan);
    return { plan, changed: true, id, job: await readJob(transport, id).catch(() => null) };
  });
}

/* ------------------------------------------------------------------ Remove */

export interface JobRemovalRequest {
  connection: string;
  id: string;
}

export interface JobRemovalPlan extends InstantRequest {
  connection: string;
  id: string;
  job: BackupJobDetail;
  warning: string;
}

export interface JobRemovalResult {
  plan: JobRemovalPlan;
  changed: true;
  removed: true;
  id: string;
  /** The list was read again without the job; false when it could not be read. */
  confirmed: boolean;
}

/** What the removal would leave without a backup. Never writes. */
export async function planJobRemoval(transport: ProxmoxTransport, request: JobRemovalRequest): Promise<JobRemovalPlan> {
  const { connection, id } = request;
  return {
    connection, id, job: await getBackupJob(transport, id),
    warning: "These VMs and containers get no more automatic backups from this job. The backups already made are kept.",
    method: "DELETE", path: `${JOBS_PATH}/${id}`, params: {},
  };
}

/** Removes a job and checks that it left the list. */
export async function runJobRemoval(transport: ProxmoxTransport, request: JobRemovalRequest): Promise<JobRemovalResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planJobRemoval(transport, request);
    const { id } = plan;
    await sendInstant(transport, plan);
    const left = await listBackupJobs(transport).catch(() => null);
    if (left?.some((j) => j.id === id)) throw new ProxmoxError("unexpected-response", `Proxmox accepted the removal, but the backup job "${id}" is still in the list.`, { id });
    return { plan, changed: true, removed: true, id, confirmed: left !== null };
  });
}

/* ----------------------------------------------------------------- Run now */

/** Default time limit of the backup of each node: 14400 s. */
export const JOB_RUN_TIMEOUT_MS = 14_400_000;

export interface JobRunRequest {
  connection: string;
  id: string;
  /** Run only on this node. */
  node?: string;
}

/** The backup of one node: one request, one task. */
export interface JobNodeBackup extends TaskRequest {
  method: "POST";
  vmids: number[];
  guests: JobGuest[];
}

export interface JobRunPlan {
  connection: string;
  id: string;
  job: BackupJob;
  /** Null leaves the storage to Proxmox. */
  storage: string | null;
  mode: string;
  compress: string | null;
  retention: JobRetention | null;
  notesTemplate: string | null;
  /** The other options of the job that go with the backup, as Proxmox names them, such as `protected`. */
  options: ProxmoxParams;
  /** One backup per node, in the order they are sent. */
  runs: JobNodeBackup[];
  /** The job is off; running it does not turn it on. */
  disabled: boolean;
  /** Nodes with guests of the job that stay out because they are offline. */
  offlineNodes: string[];
  /** The retention of the job deletes old backups in this run. */
  prunes: boolean;
  warning: string | null;
}

export interface JobNodeResult {
  node: string;
  vmids: number[];
  /** Null when Proxmox did not accept the backup. */
  upid: string | null;
  ok: boolean;
  /** End of the task, or why it failed. */
  message: string;
  /** Kind of the failure; null on a backup that worked. */
  errorKind: ProxmoxErrorKind | null;
}

export interface JobRunResult {
  plan: JobRunPlan;
  /** Whether Proxmox accepted at least one backup. */
  changed: boolean;
  /** Whether at least one node failed. */
  failed: boolean;
  runs: JobNodeResult[];
}

/** Keys that belong to the job and not to the backup, the ones that the interface of Proxmox leaves out too, and the choice of guests, which goes as `vmid`. */
const JOB_KEYS = ["id", "schedule", "enabled", "comment", "next-run", "type", "node", "repeat-missed", "starttime", "dow", "digest", "vmid", "all", "exclude", "pool"];
/** Options that the plan has in fields of its own. */
const OWN_FIELDS = ["storage", "mode", "compress", "prune-backups", "notes-template"];

/** The other options of the job in the format `vzdump` takes: a group of properties, such as `fleecing`, goes as text. */
function otherOptions(row: Record<string, unknown>): ProxmoxParams {
  const plain = (value: unknown) => (typeof value === "boolean" ? Number(value) : value);
  return Object.fromEntries(Object.entries(row).flatMap(([key, value]): Array<[string, ProxmoxParams[string]]> => {
    if (JOB_KEYS.includes(key) || OWN_FIELDS.includes(key) || value === null || value === undefined || value === "") return [];
    if (Array.isArray(value)) return value.length ? [[key, value.map(String)]] : [];
    if (typeof value !== "object") return [[key, plain(value) as string | number]];
    const properties = Object.entries(value).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => `${k}=${plain(v)}`).join(",");
    return properties ? [[key, properties]] : [];
  }));
}

/** The job as Proxmox writes it; one that does not exist is refused with the ones that do. */
async function requireJobRow(transport: ProxmoxTransport, id: string) {
  try {
    return await readJobRow(transport, id);
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind !== "not-found") throw e;
    const jobs = await listBackupJobs(transport).catch(() => null);
    throw jobs ? new ProxmoxError("not-found", `${e.message} Existing: ${jobs.map((j) => j.id).join(", ") || "none"}.`, e.details) : e;
  }
}

/** What running the job now would send to each node. Never writes. */
export async function planJobRun(transport: ProxmoxTransport, request: JobRunRequest): Promise<JobRunPlan> {
  const { connection, id } = request;
  const only = request.node?.trim();
  if (only === "") throw error.usage("Give the name of the node in --node.", { option: "--node" });
  const row = await requireJobRow(transport, id);
  const job = jobOf(row, id);
  const [known, nodes, storages] = await Promise.all([listGuests(transport), listNodes(transport), listStorage(transport)]);
  if (only !== undefined && !nodes.some((n) => n.name === only)) throw new ProxmoxError("not-found", `No node "${only}". Existing: ${nodes.map((n) => n.name).join(", ")}.`, { node: only });

  const covered = await coveredGuests(transport, job.selection, job.node, known);
  const gone = covered.filter((g) => g.node === null);
  const present = covered.filter((g) => g.node !== null);
  if (!present.length) throw new ProxmoxError("not-found", `The backup job "${id}" covers no VM or container that exists: there is nothing to back up.`, { id });
  // The nodes come in order, so the backups do too.
  const covering = nodes.filter((n) => present.some((g) => g.node === n.name));
  const chosen = covering.filter((n) => only === undefined || n.name === only);
  if (!chosen.length) throw error.usage(`No VM or container of the backup job "${id}" is on node ${only}. Nodes with them: ${covering.map((n) => n.name).join(", ")}.`, { option: "--node" });
  const guestsOf = (node: string) => present.filter((g) => g.node === node);
  const list = (guests: JobGuest[]) => guests.map((g) => g.vmid).join(", ");
  const offline = chosen.filter((n) => n.status === "offline").map((n) => n.name);
  const online = chosen.filter((n) => n.status !== "offline").map((n) => n.name);
  if (!online.length) throw new ProxmoxError("unreachable", `Nothing was sent: ${offline.map((n) => `node ${n} is offline`).join(", ")}.`, { nodes: offline });
  const { storage, mode, compress, retention, notesTemplate } = job;
  if (storage !== null) for (const node of online) requireStorage(storages, node, storage, "backup", "--node");

  const pruning = retention !== null && prunes(retention);
  const options = otherOptions(row);
  const params: ProxmoxParams = {
    ...(storage === null ? {} : { storage }), mode,
    ...(compress === null ? {} : { compress: compressParam(compress) }),
    ...(notesTemplate === null ? {} : { "notes-template": escapeNotes(notesTemplate) }),
    ...(retention === null ? {} : { "prune-backups": retentionText(retention) }),
    ...options,
  };
  return {
    connection, id, job, storage, mode, compress, retention, notesTemplate, options,
    runs: online.map((node): JobNodeBackup => {
      const guests = guestsOf(node);
      const vmids = guests.map((g) => g.vmid);
      return { node, vmids, guests, method: "POST", path: `/nodes/${node}/vzdump`, params: { vmid: vmids.join(","), ...params } };
    }),
    disabled: !job.enabled, offlineNodes: offline, prunes: pruning,
    warning: sentences([
      !job.enabled && "The job is off; running it now does not turn it on.",
      ...offline.map((node) => `Node ${node} is offline: ${list(guestsOf(node))} stay out.`),
      gone.length > 0 && `No longer exist: ${list(gone)}.`,
      mode === "stop" && "Each guest stays off while its backup is copied.",
      pruning && "The backups beyond the retention are deleted, except the protected ones.",
    ]),
  };
}

/** Runs a job now, one node after the other. A node that fails does not stop the next ones: see `failed`. */
export async function runJobRun(transport: ProxmoxTransport, request: JobRunRequest, options: GuestActionOptions = {}): Promise<JobRunResult> {
  const { timeoutMs = JOB_RUN_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, async () => {
    const plan = await planJobRun(transport, request);
    const runs: JobNodeResult[] = [];
    for (const backup of plan.runs) {
      const { node, vmids } = backup;
      try {
        const { upid, exitStatus } = await sendCopyTask(transport, backup, "backup", { ...options, timeoutMs });
        runs.push({ node, vmids, upid, ok: true, message: exitStatus, errorKind: null });
      } catch (e) {
        if (!(e instanceof ProxmoxError)) throw e;
        runs.push({ node, vmids, upid: typeof e.details.upid === "string" ? e.details.upid : null, ok: false, message: e.message, errorKind: e.kind });
      }
    }
    return { plan, changed: runs.some((r) => r.upid !== null), failed: runs.some((r) => !r.ok), runs };
  });
}
