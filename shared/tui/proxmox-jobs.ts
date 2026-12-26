/**
 * Backup jobs of the Proxmox screen (spec 0093, FR-010): the changes of a job,
 * the command each one runs, the text of what it loses, the fields of its form
 * with the rules checked before the plan, and the lines of a job in the panel.
 *
 * As in `proxmox-backups.ts`, the command (`shared/proxmox/backup-jobs.ts`)
 * checks everything again: the rules here only keep the form open on the field
 * that has to change. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { KEEP_RULES, retentionText as retentionCode, type BackupJob, type JobGuest, type JobNodeResult, type JobRetention, type JobRunPlan, type JobSelection, type KeepRule } from "../proxmox/backup-jobs.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES } from "../proxmox/backups.ts";
import { hasText, tr, type TextKey } from "./i18n.ts";
import type { CommandRequest, ConnectionView, Failure, StateLook } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

/** A change of a job. `name` is what the plan and the result show: the job, or the server of a new one. */
export type ScheduleJob = { connection: string; name: string } & (
  | { kind: "jobCreate"; values: FormValues; storageType: string | undefined }
  | { kind: "jobUpdate"; options: Options }
  | { kind: "jobSwitch"; on: boolean }
  | { kind: "jobRemove" }
  /** One backup per node, now. */
  | { kind: "jobRun" }
);

/** Keys of the panel. `panel` opens it from anywhere in the screen; the others act with the focus on it. */
export const JOB_KEYS = { panel: "h", create: "n", edit: "i", toggle: "w", remove: "d", run: "r" } as const;

const KEY_OF: Record<ScheduleJob["kind"], string> = { jobCreate: JOB_KEYS.create, jobUpdate: JOB_KEYS.edit, jobSwitch: JOB_KEYS.toggle, jobRemove: JOB_KEYS.remove, jobRun: JOB_KEYS.run };

export const isScheduleJob = (job: { kind: string }): job is ScheduleJob => job.kind in KEY_OF;
export const scheduleKeyOf = (job: ScheduleJob): string => KEY_OF[job.kind];
export const scheduleTitle = (job: ScheduleJob): string => tr(job.kind === "jobSwitch" ? (job.on ? "px.a.jobOn" : "px.a.jobOff") : `px.a.${job.kind}`);
/** Only the removal asks for a typed text: the id of the job. */
export const scheduleTyped = (job: ScheduleJob): string | undefined => (job.kind === "jobRemove" ? job.name : undefined);

export function scheduleRequest(job: ScheduleJob): CommandRequest {
  const { connection, name } = job;
  switch (job.kind) {
    case "jobCreate": return { path: ["backup", "job", "create"], args: [], options: { connection, ...createOptions(job.values, job.storageType), yes: true } };
    case "jobUpdate": return { path: ["backup", "job", "update"], args: [name], options: { connection, ...job.options, yes: true } };
    case "jobSwitch": return { path: ["backup", "job", "update"], args: [name], options: { connection, [job.on ? "enable" : "disable"]: true, yes: true } };
    case "jobRun": return { path: ["backup", "job", "run"], args: [name], options: { connection, yes: true } };
    case "jobRemove": return { path: ["backup", "job", "remove"], args: [name], options: { connection, confirm: name } };
  }
}

/** What a missing privilege is called here: jobs need more than the guests do. */
export const scheduleFailure = (failure: Failure): Failure => (failure.kind === "forbidden" ? { ...failure, kind: "forbidden-jobs" } : failure);

/* ----------------------------------------------------------------- Texts */

const DAY = "(?:mon|tue|wed|thu|fri|sat|sun)";
const EVENT = new RegExp(`^(?:(${DAY}(?:(?:\\.\\.|,)${DAY})*)\\s+)?(\\d{1,2}):(\\d{2})$`, "i");

/** A calendar event of Proxmox in words ("mon..fri 02:00" is "seg a sex às 02:00"); the less common ones stay as written. */
export function scheduleText(schedule: string | null): string {
  const event = clean(schedule ?? "").trim();
  if (/^daily$/i.test(event)) return tr("px.jb.daily", { time: "00:00" });
  const parts = EVENT.exec(event);
  if (!parts) return event || "-";
  const time = `${parts[2]!.padStart(2, "0")}:${parts[3]}`;
  if (!parts[1]) return tr("px.jb.daily", { time });
  const days = parts[1].toLowerCase().split(",").map((range) => range.split("..").map((day) => tr(`px.jb.day.${day}` as TextKey)).join(tr("px.jb.to")));
  return tr("px.jb.days", { days: days.join(", "), time });
}

/** How many backups a job keeps, from the text of Proxmox (`keep-daily=7`): "7 dias, 4 semanas". */
export function retentionWords(code: string | null): string {
  if (code === null) return tr("px.jb.retention.storage");
  const rules = KEEP_RULES.flatMap((rule) => {
    const n = Number(code.match(new RegExp(`keep-${rule}=(\\d+)`))?.[1] ?? 0);
    return n ? [tr(`px.jb.keep.${rule}${n === 1 ? ".one" : ""}` as TextKey, { n })] : [];
  });
  // Every rule at 0 deletes nothing.
  return rules.join(", ") || tr("px.jb.keep.all");
}
export const retentionOf = (retention: JobRetention | null): string => retentionWords(retention && retentionCode(retention));

type NamedGuest = { vmid: number; name: string | null };

/** `web (100), banco (101)`; past `most`, only how many are left. */
export function guestNames(guests: readonly NamedGuest[], most = 12): string {
  const names = guests.slice(0, most).map((g) => (g.name ? `${clean(g.name)} (${g.vmid})` : String(g.vmid))).join(", ");
  return guests.length > most ? tr("px.jb.more", { names, n: guests.length - most }) : names;
}

/** The machines a job takes, short enough for a row. */
export function selectionWords(selection: JobSelection, guests: readonly NamedGuest[]): string {
  if (selection.kind === "pool") return tr("px.jb.pool", { name: clean(selection.pool) });
  const ids = selection.kind === "all" ? selection.exclude : selection.vmids;
  const names = ids.slice(0, 3).map((vmid) => clean(guests.find((g) => g.vmid === vmid)?.name || String(vmid))).join(", ");
  const text = ids.length > 3 ? tr("px.jb.more", { names, n: ids.length - 3 }) : names;
  if (selection.kind === "vmid") return text || "-";
  return ids.length ? tr("px.jb.allBut", { names: text }) : tr("px.jb.all");
}

/** The selection back from the text of a plan: `all except 105`, `pool x` or the ids. */
function selectionFrom(text: string): JobSelection {
  const ids = (list: string) => list.split(",").map(Number).filter(Boolean);
  if (text === "all" || text.startsWith("all except ")) return { kind: "all", exclude: ids(text.slice("all except ".length)) };
  return text.startsWith("pool ") ? { kind: "pool", pool: text.slice("pool ".length) } : { kind: "vmid", vmids: ids(text) };
}

export const jobState = (job: Pick<BackupJob, "enabled">): StateLook => (job.enabled ? { symbol: "●", word: tr("px.jb.on"), tone: "ok" } : { symbol: "○", word: tr("px.jb.off"), tone: "dim" });

const oneOf = (prefix: string, value: string | null) => {
  const key = `${prefix}.${value}`;
  return hasText(key) ? tr(key) : clean(value ?? "") || "-";
};
export const modeWords = (mode: string | null): string => oneOf("px.bk.mode", mode);
export const compressWords = (compress: string | null): string => (compress === null ? tr("px.jb.compressUnset") : oneOf("px.bk.compress", compress));

/** Label of a field that changes and how a value of it reads. */
const CHANGES: Record<string, { label: TextKey; words?: (value: string | null, guests: readonly NamedGuest[]) => string }> = {
  schedule: { label: "px.jb.schedule", words: scheduleText },
  storage: { label: "px.cl.storage" },
  guests: { label: "px.jb.machines", words: (value, guests) => selectionWords(selectionFrom(value ?? ""), guests) },
  mode: { label: "px.bk.mode", words: modeWords },
  compress: { label: "px.bk.compress", words: compressWords },
  enabled: { label: "px.d.state", words: (value) => { const { symbol, word } = jobState({ enabled: value === "yes" }); return `${symbol} ${word}`; } },
  retention: { label: "px.jb.retention", words: retentionWords },
  notesTemplate: { label: "px.d.notes" },
  notes: { label: "px.d.notes" },
  comment: { label: "px.jb.comment" },
  node: { label: "px.d.node", words: (value) => clean(value ?? "") || tr("px.jb.anyNode") },
  protected: { label: "px.d.protection", words: (value) => tr(value === "yes" ? "px.bk.protected" : "px.bk.unprotected") },
};

export interface PlannedChange { field: string; current: string | null; next: string | null }

/** A change of a plan in the words of the screen. */
export function changeWords({ field, current, next }: PlannedChange, guests: readonly NamedGuest[] = []): { label: TextKey; current: string; next: string } {
  const { label, words } = CHANGES[field] ?? { label: field as TextKey };
  const read = (value: string | null) => (words ? words(value, guests) : clean(value ?? "").replace(/\s+/g, " ").trim() || tr("px.jb.unset"));
  return { label, current: read(current), next: read(next) };
}

/** What the screen reads of these plans to say what they do. */
interface AboutPlan extends Partial<Pick<JobRunPlan, "disabled" | "offlineNodes" | "prunes" | "mode">> { changes?: PlannedChange[]; guests?: JobGuest[] | null; job?: { guests?: JobGuest[]; selection?: JobSelection }; params?: Record<string, unknown> }

/** Whether the retention sent deletes anything. */
const prunes = (code: unknown) => typeof code === "string" && /keep-(?!all)\w+=0*[1-9]/.test(code);

/** What the change does or, after `!`, what it loses. The command writes in English: this is the same, in the language of the TUI. */
export function scheduleAbout(job: ScheduleJob, plan: AboutPlan | undefined, known: readonly NamedGuest[] = []): string {
  if (job.kind === "jobRun") return runAbout(plan, known);
  if (job.kind === "jobSwitch") return job.on ? tr("px.about.jobOn") : `! ${tr("px.about.jobOff")}`;
  if (job.kind === "jobRemove") {
    const names = guestNames(plan?.job?.guests ?? []);
    return `! ${names ? tr("px.about.jobRemove", { names }) : tr("px.about.jobRemoveNone")} ${tr("px.about.jobKept")}`;
  }
  const next = (field: string) => plan?.changes?.find((change) => change.field === field)?.next;
  const mode = job.kind === "jobCreate" ? job.values.mode : next("mode");
  const warnings: TextKey[] = [
    ...(mode === "stop" ? ["px.about.jobStop" as const] : []),
    ...(prunes(plan?.params?.["prune-backups"]) ? ["px.about.jobPrune" as const] : next("retention") === null ? ["px.about.jobStorageRule" as const] : []),
    ...(next("enabled") === "no" ? ["px.about.jobOff" as const] : []),
    ...(plan?.guests && !plan.guests.length ? ["px.about.jobEmpty" as const] : []),
  ];
  return warnings.length ? `! ${warnings.map((key) => tr(key)).join(" ")}` : tr(`px.about.${job.kind}`);
}

/** What running a job now leaves out, stops or deletes. */
function runAbout(plan: AboutPlan | undefined, known: readonly NamedGuest[]): string {
  const selection = plan?.job?.selection;
  // Without the list of the server nothing is known to be gone.
  const gone = selection?.kind === "vmid" && known.length ? selection.vmids.filter((vmid) => !known.some((g) => g.vmid === vmid)) : [];
  const warnings = [
    plan?.disabled ? tr("px.jr.off") : "",
    plan?.offlineNodes?.length ? tr("px.jr.offline", { nodes: plan.offlineNodes.map(clean).join(", ") }) : "",
    gone.length ? tr("px.jr.gone", { ids: gone.join(", ") }) : "",
    plan?.mode === "stop" ? tr("px.about.jobStop") : "",
    plan?.prunes ? tr("px.jr.prune") : "",
  ].filter(Boolean);
  return warnings.length ? `! ${warnings.join(" ")}` : tr("px.about.jobRun");
}

/** One node of a run: its state, symbol and word. */
export type RunStep = StateLook & { node: string };

/**
 * State of each node while a job runs. Proxmox gives one task per node, in
 * order: the one of the last task runs and the ones before it have ended. How
 * each one ended is only known in the result.
 */
export function runSteps(nodes: readonly string[], upid: string): RunStep[] {
  const at = Math.max(0, nodes.indexOf(upid.split(":")[1] ?? ""));
  return nodes.map((node, i) => ({
    node: clean(node),
    ...(i < at ? { symbol: "✓", word: tr("px.jr.ended"), tone: "ok" as const } : i === at ? { symbol: "…", word: tr("px.jr.running"), tone: undefined } : { symbol: "○", word: tr("px.jr.waiting"), tone: "dim" as const }),
  }));
}

/** Failure of the backup of a node, which the command gives as a kind and a message. */
export const nodeFailure = ({ errorKind, message, upid }: JobNodeResult): Failure => ({
  // The privilege that is missing here is the one of a backup; a task that outlived the wait goes on.
  kind: errorKind === "forbidden" ? "forbidden-backup" : errorKind === "timeout" && upid ? "task-running" : (errorKind ?? "task-failed"), message: clean(message),
});

/** Text parts put side by side while they fit, one line after the other. */
export function packed(parts: readonly string[], width: number): string[] {
  return parts.filter(Boolean).reduce<string[]>((lines, part) => {
    const last = lines.at(-1);
    if (last !== undefined && `${last} · ${part}`.length <= width) lines[lines.length - 1] = `${last} · ${part}`;
    else lines.push(part);
    return lines;
  }, []);
}

/** What a row says under the id: schedule, machines, retention and next run. */
export const jobParts = (job: BackupJob, guests: readonly NamedGuest[], date: (iso: string) => string): string[] => [
  scheduleText(job.schedule), selectionWords(job.selection, guests),
  job.retention ? tr("px.jb.keepLine", { rules: retentionOf(job.retention) }) : tr("px.jb.keep.storage"),
  job.nextRun ? tr("px.jb.nextLine", { date: date(job.nextRun) }) : tr("px.jb.noNext"),
];

/* ----------------------------------------------------------------- Form */

/** Ready schedules, which the arrows of the field bring one by one. */
const EXAMPLES = ["02:00", "mon..fri 02:00", "sat 02:00"];
const TEXT_LIMIT = 1024;

/** The fields of these texts have one line: the breaks of a text written elsewhere become spaces. */
export const oneLine = (text: string | null | undefined): string => clean(text ?? "").replace(/\s*\r?\n\s*/g, " ").trim();

const keepField = (rule: KeepRule) => `keep-${rule}`;
const idList = (ids: readonly number[]) => [...ids].sort((a, b) => a - b).join(",");
/** Values of a list of machines, kept as the ids separated by commas. */
export const idsOf = (value: string | undefined): number[] => (value ?? "").split(",").filter(Boolean).map(Number);

/** What the form opens with: the present values of a job or, for a new one, the machines without a scheduled backup. */
export function jobValues(job: BackupJob | undefined, uncovered: readonly NamedGuest[] = []): FormValues {
  if (!job) return { pick: "vmid", vmids: idList(uncovered.map((g) => g.vmid)), enabled: "yes" };
  const { selection, retention } = job;
  const counts = retention && !retention.keepAll ? retentionCode(retention) : "";
  return {
    schedule: oneLine(job.schedule), storage: job.storage ?? "", pick: selection.kind,
    vmids: selection.kind === "vmid" ? idList(selection.vmids) : "", exclude: selection.kind === "all" ? idList(selection.exclude) : "", pool: selection.kind === "pool" ? selection.pool : "",
    node: job.node ?? "", mode: job.mode, compress: job.compress ?? "",
    retention: !retention ? "" : retention.keepAll ? "all" : "rules",
    ...Object.fromEntries(KEEP_RULES.map((rule) => [keepField(rule), counts.match(new RegExp(`keep-${rule}=(\\d+)`))?.[1] ?? ""])),
    notes: oneLine(job.notesTemplate), comment: oneLine(job.comment), enabled: job.enabled ? "yes" : "",
  };
}

/** Storages that take backups, one per name, on one node or, without it, on any. */
const jobStorages = (view: ConnectionView | undefined, node: string | undefined) =>
  (view?.storage ?? []).filter((s, i, all) => s.active && (!node || s.node === node) && s.content.includes("backup") && all.findIndex((other) => other.name === s.name && other.active && (!node || other.node === node)) === i);
export const storageTypeOf = (view: ConnectionView | undefined, name: string | undefined): string | undefined => view?.storage.find((s) => s.name === name)?.type;

const option = (value: string) => ({ value, label: clean(value) });

export function jobFields(view: ConnectionView | undefined, job?: BackupJob): FormField[] {
  const known = view?.guests ?? [];
  // What the job names and the server no longer has stays on the list, so that opening the form changes nothing.
  const named = job && job.selection.kind !== "pool" ? (job.selection.kind === "all" ? job.selection.exclude : job.selection.vmids) : [];
  const machines = () => [
    ...known.map((g) => ({ value: String(g.vmid), label: `${clean(g.name) || "-"} (${g.vmid})`, note: `${tr(`px.type.${g.type}`)} · ${clean(g.node)}` })),
    ...named.filter((vmid) => !known.some((g) => g.vmid === vmid)).map((vmid) => ({ value: String(vmid), label: String(vmid), note: tr("px.jb.missing") })),
  ].sort((a, b) => Number(a.value) - Number(b.value));
  const isPbs = ({ storage }: FormValues) => storageTypeOf(view, storage) === "pbs";
  const lines = (text: string | null | undefined, help: TextKey) => () => tr(text?.trim().includes("\n") ? "px.jb.linesHelp" : help);
  return [
    {
      id: "schedule", label: "px.jb.schedule", maxLength: Math.max(128, job?.schedule?.length ?? 0), examples: EXAMPLES,
      help: ({ schedule = "" }) => (EVENT.test(schedule) || /^daily$/i.test(schedule) ? tr("px.jb.reads", { when: scheduleText(schedule) }) : tr("px.jb.scheduleHelp")),
    },
    {
      id: "storage", label: "px.cl.storage", help: (values) => tr(jobStorages(view, values.node).length ? "px.bk.storageHelp" : "px.e.jobNoStorage"),
      options: ({ node }) => {
        const names = jobStorages(view, node).map((s) => s.name);
        const lost = job?.storage && (node ?? "") === (job.node ?? "") && !names.includes(job.storage) ? [job.storage] : [];
        // A job may write to a folder instead of a storage: it stays so until the person picks one.
        if (job && !job.storage) return [{ value: "", label: tr("px.jb.unset") }, ...names.map(option)];
        return names.length || lost.length ? [...lost, ...names].map(option) : [{ value: "", label: tr("px.bk.noStorage") }];
      },
    },
    {
      id: "pick", label: "px.jb.which", help: ({ pick }) => tr(`px.jb.pick.${(pick || "vmid") as JobSelection["kind"]}.help`),
      options: () => (["vmid", "all", "pool"] as const).map((value) => ({ value, label: tr(`px.jb.pick.${value}`) })),
    },
    { id: "vmids", label: "px.jb.machines", help: () => tr(job ? "px.jb.machinesHelp" : "px.jb.machinesNewHelp"), multi: machines, when: ({ pick }) => pick === "vmid" },
    { id: "exclude", label: "px.jb.exceptions", help: () => tr("px.jb.exceptionsHelp"), multi: machines, when: ({ pick }) => pick === "all" },
    { id: "pool", label: "px.jb.poolName", help: () => tr("px.jb.poolHelp"), maxLength: 256, when: ({ pick }) => pick === "pool" },
    {
      id: "node", label: "px.d.node", help: () => tr("px.jb.nodeHelp"),
      options: () => [{ value: "", label: tr("px.jb.anyNode") }, ...[...new Set([...(view?.nodes ?? []).map((n) => n.name), ...(job?.node ? [job.node] : [])])].map(option)],
    },
    {
      id: "mode", label: "px.bk.mode", help: ({ mode }) => { const key = `px.bk.mode.${mode || "snapshot"}.help`; return hasText(key) ? tr(key) : ""; },
      options: () => [...new Set<string>([...BACKUP_MODES, ...(job ? [job.mode] : [])])].map((value) => ({ value, label: modeWords(value) })),
    },
    {
      id: "compress", label: "px.bk.compress", help: (values) => tr(isPbs(values) ? "px.bk.compressPbsHelp" : "px.bk.compressHelp"),
      // On a Proxmox Backup Server the choice is only put aside: it comes back with another storage.
      options: (values) => (isPbs(values) ? [{ value: values.compress ?? "", label: tr("px.bk.compressPbs") }]
        : [...(job && !job.compress ? [""] : []), ...new Set<string>([...BACKUP_COMPRESSIONS, ...(job?.compress ? [job.compress] : [])])].map((value) => ({ value, label: compressWords(value || null) }))),
    },
    {
      id: "retention", label: "px.jb.retention", help: ({ retention }) => tr(`px.jb.retention.${(retention || "storage") as "storage" | "all" | "rules"}.help`),
      options: () => (["", "all", "rules"] as const).map((value) => ({ value, label: tr(`px.jb.retention.${value || "storage"}`) })),
    },
    {
      id: "keep", label: "px.jb.quantities", help: () => tr("px.jb.quantitiesHelp"), when: ({ retention }) => retention === "rules",
      counters: KEEP_RULES.map((rule) => ({ id: keepField(rule), label: `px.jb.rule.${rule}` as TextKey })),
    },
    { id: "notes", label: "px.jb.notes", help: lines(job?.notesTemplate, "px.jb.notesHelp"), maxLength: Math.max(TEXT_LIMIT, job?.notesTemplate?.length ?? 0) },
    { id: "comment", label: "px.jb.comment", help: lines(job?.comment, "px.jb.commentHelp"), maxLength: Math.max(TEXT_LIMIT, job?.comment?.length ?? 0) },
    { id: "enabled", label: "px.jb.enabled", help: () => tr("px.jb.enabledHelp"), options: () => yesNo().reverse() },
  ];
}

/** What is wrong with the form. What the job already is and was not touched is no reason to refuse another change. */
export function checkJob(values: FormValues, before?: FormValues): FormProblem | undefined {
  const problem = (field: string, key: TextKey): FormProblem => ({ field, message: tr(key) });
  const same = (...fields: string[]) => before !== undefined && fields.every((field) => (values[field] ?? "") === (before[field] ?? ""));
  if (!values.schedule && !same("schedule")) return problem("schedule", "px.e.jobSchedule");
  if (!values.storage && !same("storage")) return problem("storage", "px.e.jobNoStorage");
  if (values.pick === "vmid" && !values.vmids && !same("pick", "vmids")) return problem("vmids", "px.e.jobGuests");
  if (values.pick === "pool" && !values.pool) return problem("pool", "px.e.jobPool");
  if (values.retention === "rules" && !same("retention", ...KEEP_RULES.map(keepField)) && !KEEP_RULES.some((rule) => Number(values[keepField(rule)]) > 0)) return problem("keep", "px.e.jobKeep");
  if (before && !Object.keys(updateOptions(before, values, undefined)).length) return problem("schedule", "px.e.unchanged");
  return undefined;
}

function createOptions(values: FormValues, storageType: string | undefined): Options {
  const { schedule = "", storage = "", pick, vmids = "", exclude, pool = "", node, mode, compress, retention, notes, comment } = values;
  return {
    schedule, storage,
    ...(pick === "pool" ? { pool } : pick === "all" ? { all: true, ...(exclude ? { exclude } : {}) } : { vmid: vmids }),
    ...(node ? { node } : {}), ...(mode ? { mode } : {}), ...(compress && storageType !== "pbs" ? { compress } : {}),
    ...(retention === "all" ? { "keep-all": true } : {}),
    ...(retention === "rules" ? Object.fromEntries(KEEP_RULES.map(keepField).filter((id) => Number(values[id]) > 0).map((id) => [id, String(Number(values[id]))])) : {}),
    ...(notes ? { "notes-template": notes } : {}), ...(comment ? { comment } : {}),
    ...(values.enabled ? {} : { disabled: true }),
  };
}

/** Options with only what changed from `before`; empty when nothing did. */
export function updateOptions(before: FormValues, values: FormValues, storageType: string | undefined): Options {
  const options: Options = {};
  const clear: string[] = [];
  const now = (field: string) => ((values[field] ?? "") === (before[field] ?? "") ? undefined : (values[field] ?? ""));
  for (const field of ["schedule", "storage"]) if (now(field) !== undefined) options[field] = now(field);
  const moved = now("pick") !== undefined;
  if (values.pick === "vmid" && (moved || now("vmids") !== undefined)) options.vmid = values.vmids;
  if (values.pick === "pool" && (moved || now("pool") !== undefined)) options.pool = values.pool;
  if (values.pick === "all" && (moved || now("exclude") !== undefined)) {
    // On a job of all the machines the exceptions alone are enough; without any, it goes back to all of them.
    if (moved || !values.exclude) options.all = true;
    if (values.exclude) options.exclude = values.exclude;
  }
  if (now("mode")) options.mode = now("mode");
  if (now("compress") && storageType !== "pbs") options.compress = now("compress");
  if (now("retention") === "") clear.push("retention");
  if (now("retention") === "all") options["keep-all"] = true;
  if (values.retention === "rules") {
    for (const id of KEEP_RULES.map(keepField)) {
      // A rule that is not named keeps its value, so the one that was emptied goes as 0.
      const count = Number(values[id] || 0);
      if (count !== (before.retention === "rules" ? Number(before[id] || 0) : 0)) options[id] = String(count);
    }
  }
  for (const [field, name] of [["node", "node"], ["notes", "notes-template"], ["comment", "comment"]] as const) {
    const next = now(field);
    if (next === "") clear.push(name);
    else if (next !== undefined) options[name] = next;
  }
  if (now("enabled") !== undefined) options[values.enabled ? "enable" : "disable"] = true;
  if (clear.length) options.clear = clear.join(",");
  return options;
}
