/**
 * Backups, restore and migration of the Proxmox screen (spec 0092, FR-009), and
 * the notes and protection of a backup (spec 0093, FR-010):
 * the jobs, the command each one runs, the text of what it loses and the
 * fields of its form with the rules checked before the plan.
 *
 * As in `proxmox-lifecycle.ts`, the command (`shared/proxmox/backups.ts` and
 * `migrate.ts`) checks everything again: the rules here only keep the form
 * open on the field that has to change. Nothing here draws.
 */
import { BACKUP_COMPRESSIONS, BACKUP_MODES, type BackupCompression, type BackupMode, type ProxmoxBackup } from "../proxmox/backups.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { CommandRequest, ConnectionView, Failure, GuestRow } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { checkNewId, guestStorages, yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

export interface BackupValues {
  storage: string;
  mode: BackupMode;
  /** Empty on a Proxmox Backup Server, which compresses by itself. */
  compress: BackupCompression | "";
  notes: string;
  protect: boolean;
}

export interface RestoreValues {
  /** Over the guest of the backup, whose disks are lost. */
  replace: boolean;
  /** Id of the new guest; empty lets the plan pick the next free one. */
  newid: string;
  /** Empty keeps the storage of the backup. */
  storage: string;
}

export interface MigrateValues {
  target: string;
  /** Empty uses the storage of the same name on the target. */
  storage: string;
  /** Turned on in the plan, when it says that there are local disks. */
  localDisks: boolean;
}

export type BackupJob =
  | { kind: "backup"; row: GuestRow; values: BackupValues }
  | { kind: "restore"; row: GuestRow; backup: ProxmoxBackup; values: RestoreValues }
  | { kind: "unbackup"; row: GuestRow; backup: ProxmoxBackup }
  /** Only what changes is here. */
  | { kind: "editBackup"; row: GuestRow; backup: ProxmoxBackup; notes?: string; protect?: boolean }
  | { kind: "migrate"; row: GuestRow; values: MigrateValues };

/** Keys of the module. `panel` and `migrate` act with the focus on the guests; the others, on the backups. */
export const BACKUP_KEYS = { panel: "o", create: "n", restore: "r", remove: "d", edit: "i", migrate: "m" } as const;

const KEY_OF: Record<BackupJob["kind"], string> = { backup: BACKUP_KEYS.create, restore: BACKUP_KEYS.restore, unbackup: BACKUP_KEYS.remove, editBackup: BACKUP_KEYS.edit, migrate: BACKUP_KEYS.migrate };

export const isBackupJob = (job: { kind: string }): job is BackupJob => job.kind in KEY_OF;
export const backupKeyOf = (job: BackupJob): string => KEY_OF[job.kind];
export const backupTitle = (job: BackupJob): string => tr(`px.a.${job.kind}`);

/** The same volume may exist on two nodes, in a storage that is not shared. */
export const backupId = (backup: Pick<ProxmoxBackup, "node" | "volid">): string => `${backup.node} ${backup.volid}`;

/** Takes the protection off, which lets the backup be deleted. */
export const unprotects = (job: { kind: string; protect?: boolean }): boolean => job.kind === "editBackup" && job.protect === false;

/** Text the person types to confirm what deletes data or lets it be deleted: the volume, or the id of the replaced guest. */
export const backupTyped = (job: BackupJob): string | undefined => job.kind === "unbackup" || (job.kind === "editBackup" && unprotects(job)) ? job.backup.volid : job.kind === "restore" && job.values.replace ? String(job.row.vmid) : undefined;

export function backupRequest(job: BackupJob): CommandRequest {
  const { connection, vmid } = job.row;
  const id = String(vmid);
  switch (job.kind) {
    case "backup": {
      const { storage, mode, compress, notes, protect } = job.values;
      return { path: ["backup", "create"], args: [id], options: { connection, storage, mode, ...(compress ? { compress } : {}), ...(notes ? { notes } : {}), ...(protect ? { protected: true } : {}), yes: true } };
    }
    case "unbackup": return { path: ["backup", "remove"], args: [job.backup.volid], options: { connection, confirm: job.backup.volid } };
    case "editBackup": {
      const { backup: { volid }, notes, protect } = job;
      return { path: ["backup", "update"], args: [volid], options: { connection, ...(notes === undefined ? {} : { notes }), ...(protect === undefined ? {} : { protected: String(protect) }), ...(unprotects(job) ? { confirm: volid } : { yes: true }) } };
    }
    case "restore": {
      const { replace, newid, storage } = job.values;
      return {
        path: ["backup", "restore"], args: [job.backup.volid],
        options: { connection, ...(replace ? { vmid: id } : newid ? { vmid: newid } : {}), ...(storage ? { storage } : {}), ...(replace ? { force: true, confirm: id } : { yes: true }) },
      };
    }
    case "migrate": {
      const { target, storage, localDisks } = job.values;
      return { path: ["guest", "migrate"], args: [id], options: { connection, target, ...(localDisks ? { "with-local-disks": true } : {}), ...(storage ? { "target-storage": storage } : {}), yes: true } };
    }
  }
}

/** What the screen reads of these plans to say what they do. */
interface AboutPlan { warning?: string | null; mode?: string; needsLocalDisks?: boolean; node: string }

/** What the action does or, after `!`, what it loses or stops. The command writes in English: this is the same, in the language of the TUI. */
export function backupAbout(job: BackupJob, plan: AboutPlan | undefined): string {
  const name = `${clean(job.row.name) || "-"} (${job.row.vmid})`;
  switch (job.kind) {
    case "backup": return job.values.mode === "stop" ? `! ${tr("px.about.backup.stop")}` : tr("px.about.backup");
    case "unbackup": return `! ${tr("px.about.unbackup")}`;
    case "editBackup": return unprotects(job) ? `! ${tr("px.about.unprotect")}` : tr("px.about.editBackup");
    case "restore": return job.values.replace ? `! ${tr("px.about.restore.replace", { name })}` : tr("px.about.restore");
    case "migrate": {
      const places = { node: clean(plan?.node ?? job.row.node), target: clean(job.values.target) };
      if (plan?.needsLocalDisks) return `! ${tr("px.about.migrate.disks", places)}`;
      if (plan?.mode === "restart") return `! ${tr("px.about.migrate.restart", places)}`;
      return tr(plan?.mode === "online" ? "px.about.migrate.online" : "px.about.migrate.offline");
    }
  }
}

/** Failures that mean something more precise in these jobs. */
export function backupFailure(job: BackupJob, failure: Failure): Failure {
  if (failure.kind === "forbidden") return { ...failure, kind: job.kind === "editBackup" ? "forbidden-edit" : "forbidden-backup" };
  if (failure.kind !== "usage") return failure;
  if (job.kind === "unbackup" && job.backup.protected) return { ...failure, kind: "backup-protected" };
  // Only the refusal of a guest that is on carries its state.
  if (job.kind === "restore" && failure.status) return { ...failure, kind: "guest-on-restore" };
  return job.kind === "migrate" ? { ...failure, kind: "migrate-refused" } : failure;
}

/** Why there is no migration to plan: no form can be filled without a target. */
export function migrationRefusal(row: GuestRow, view: ConnectionView | undefined): Failure | undefined {
  const kind = (view?.nodes.length ?? 0) < 2 ? "one-node" : migrationTargets(row, view).length ? undefined : "no-target";
  return kind && { kind, message: tr(`px.err.${kind}`) };
}

/** Proxmox does not tell of what a backup is: there is no restore to plan. */
export const restoreRefusal = (backup: ProxmoxBackup): Failure | undefined => (backup.type ? undefined : { kind: "backup-type", message: tr("px.err.backup-type") });

/* ----------------------------------------------------------------- Forms */

const option = (value: string) => ({ value, label: clean(value) });

export function backupFields(row: GuestRow, view: ConnectionView | undefined): FormField[] {
  const places = (view?.storage ?? []).filter((s) => s.active && s.node === row.node && s.content.includes("backup"));
  const compresses = ({ storage }: FormValues) => places.find((s) => s.name === storage)?.type !== "pbs";
  return [
    {
      id: "storage", label: "px.cl.storage", help: () => tr(places.length ? "px.bk.storageHelp" : "px.bk.noStorageHelp"),
      options: () => (places.length ? places.map((s) => option(s.name)) : [{ value: "", label: tr("px.bk.noStorage") }]),
    },
    {
      id: "mode", label: "px.bk.mode", help: ({ mode }) => tr(`px.bk.mode.${(mode || "snapshot") as BackupMode}.help`),
      options: () => BACKUP_MODES.map((value) => ({ value, label: tr(`px.bk.mode.${value}`) })),
    },
    {
      id: "compress", label: "px.bk.compress", help: (values) => tr(compresses(values) ? "px.bk.compressHelp" : "px.bk.compressPbsHelp"),
      options: (values) => (compresses(values) ? BACKUP_COMPRESSIONS.map((value) => ({ value, label: tr(`px.bk.compress.${value}`) })) : [{ value: "", label: tr("px.bk.compressPbs") }]),
    },
    { id: "notes", label: "px.d.notes", help: () => tr("px.bk.notesHelp"), maxLength: 256 },
    { id: "protect", label: "px.bk.protect", help: () => tr("px.bk.protectHelp"), options: yesNo },
  ];
}

export const checkBackup = ({ storage }: FormValues): FormProblem | undefined => (storage ? undefined : { field: "storage", message: tr("px.e.bkStorage") });

export const backupValues = (values: FormValues): BackupValues => ({
  storage: values.storage ?? "", mode: (values.mode || "snapshot") as BackupMode, compress: (values.compress ?? "") as BackupValues["compress"], notes: values.notes ?? "", protect: values.protect === "yes",
});

const notesOf = (backup: ProxmoxBackup) => clean(backup.notes ?? "").replace(/\s*\r?\n\s*/g, " ").trim();

export function editFields(backup: ProxmoxBackup): FormField[] {
  return [
    // The field has one line: a text of several ones only changes when the person changes it.
    { id: "notes", label: "px.d.notes", help: () => tr(backup.notes?.trim().includes("\n") ? "px.jb.linesHelp" : "px.bk.notesHelp"), maxLength: Math.max(1024, backup.notes?.length ?? 0) },
    { id: "protect", label: "px.bk.protect", help: () => tr("px.bk.protectHelp"), options: yesNo },
  ];
}

export const editValues = (backup: ProxmoxBackup): FormValues => ({ notes: notesOf(backup), protect: backup.protected ? "yes" : "" });

/** What the form changes in the backup; empty when nothing does. */
export function editChanges(backup: ProxmoxBackup, { notes = "", protect = "" }: FormValues): { notes?: string; protect?: boolean } {
  return { ...(notes === notesOf(backup) ? {} : { notes }), ...((protect === "yes") === backup.protected ? {} : { protect: protect === "yes" }) };
}

export function restoreFields(row: GuestRow, backup: ProxmoxBackup, view: ConnectionView | undefined, idHelp: () => string): FormField[] {
  const type = backup.type === "lxc" ? "lxc" : "vm";
  const name = `${clean(row.name) || "-"} (${row.vmid})`;
  // An id may have changed hands: a VM only takes the place of a VM.
  const replaces = row.type === type && row.status !== "unknown";
  return [
    {
      id: "replace", label: "px.bk.where", help: ({ replace }) => (replace ? tr("px.bk.replaceHelp", { name }) : tr("px.bk.newHelp")),
      options: () => [{ value: "", label: tr("px.d.newGuest") }, ...(replaces ? [{ value: "yes", label: tr("px.bk.replace", { name: clean(row.name) || String(row.vmid) }) }] : [])],
    },
    { id: "newid", label: "px.cl.id", help: idHelp, maxLength: 9, when: ({ replace }) => !replace },
    {
      id: "storage", label: "px.cl.storage", help: () => tr("px.bk.restoreStorage"),
      options: ({ replace }) => {
        const names = guestStorages(view, replace ? row.node : backup.node, type).map(option);
        // Proxmox does not keep the storage of a container: without a choice it uses one that may not take disks.
        return type === "vm" ? [{ value: "", label: tr("px.bk.sameStorage") }, ...names] : names.length ? names : [{ value: "", label: tr("px.bk.anyStorage") }];
      },
    },
  ];
}

/** `used` are the ids of the server. */
export const checkRestore = ({ replace, newid = "" }: FormValues, used: readonly number[]): FormProblem | undefined => (replace ? undefined : checkNewId(newid, used));

export const restoreValues = (values: FormValues): RestoreValues => ({ replace: values.replace === "yes", newid: values.replace === "yes" ? "" : (values.newid ?? ""), storage: values.storage ?? "" });

const migrationTargets = (row: GuestRow, view: ConnectionView | undefined): string[] => (view?.nodes ?? []).filter((n) => n.status === "online" && n.name !== row.node).map((n) => n.name);

export function migrateFields(row: GuestRow, view: ConnectionView | undefined): FormField[] {
  return [
    { id: "target", label: "px.mg.target", help: () => tr("px.mg.targetHelp", { node: clean(row.node) }), options: () => migrationTargets(row, view).map(option) },
    {
      id: "storage", label: "px.cl.storage", help: () => tr("px.mg.storageHelp"),
      options: ({ target }) => [{ value: "", label: tr("px.mg.sameStorage") }, ...guestStorages(view, target ?? "", row.type).map(option)],
    },
  ];
}

export const migrateValues = (values: FormValues): MigrateValues => ({ target: values.target ?? "", storage: values.storage ?? "", localDisks: false });

/** How a plan names the way it copies or moves a guest. */
export const modeText = (job: BackupJob, mode: string | undefined): string => tr((job.kind === "migrate" ? `px.mg.mode.${mode}` : `px.bk.mode.${mode}`) as TextKey);
