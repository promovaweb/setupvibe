/**
 * Snapshots, clone and removal of the Proxmox screen (spec 0091, FR-010):
 * the jobs, the command each one runs, the text of what it loses and the
 * fields of its form with the rules checked before the plan.
 *
 * The rules mirror the ones of the command (`shared/proxmox/`), which checks
 * everything again: here they only keep the form open on the field that has
 * to change. Nothing here draws.
 */
import type { SnapshotAction } from "../proxmox/snapshots.ts";
import { SNAPSHOT_NAME_PATTERN } from "../proxmox/snapshots.ts";
import { tr, type TextKey } from "./i18n.ts";
import type { CommandRequest, ConnectionView, Failure, GuestRow } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { clean } from "./virtual-details.ts";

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

export type LifecycleJob =
  | { kind: "snapshot"; action: SnapshotAction; row: GuestRow; name: string; description?: string; vmstate?: boolean }
  | { kind: "clone"; row: GuestRow; values: CloneValues }
  | { kind: "erase"; row: GuestRow; purge: boolean };

/** Keys of the module: the panel and each action. The same key deletes a snapshot in its panel and a guest in the list. */
export const LIFECYCLE_KEYS = { panel: "p", create: "n", rollback: "b", remove: "d", clone: "l", erase: "d" } as const;

export const lifecycleKey = (job: LifecycleJob): string => LIFECYCLE_KEYS[job.kind === "snapshot" ? job.action : job.kind];
export const lifecycleTitle = (job: LifecycleJob): string => tr(job.kind === "snapshot" ? `px.a.snap.${job.action}` : job.kind === "clone" ? "px.a.clone" : "px.a.erase");

/** Text the person types to confirm what deletes data: the snapshot name or the vmid. */
export const lifecycleTyped = (job: LifecycleJob): string | undefined => job.kind === "erase" ? String(job.row.vmid) : job.kind === "snapshot" && job.action !== "create" ? job.name : undefined;

export function lifecycleRequest(job: LifecycleJob): CommandRequest {
  const { connection, vmid } = job.row;
  const id = String(vmid);
  if (job.kind === "snapshot") {
    return {
      path: ["snapshot", job.action], args: [id, job.name],
      options: job.action === "create"
        ? { connection, ...(job.description ? { description: job.description } : {}), ...(job.vmstate ? { vmstate: true } : {}), yes: true }
        : { connection, confirm: job.name },
    };
  }
  if (job.kind === "erase") return { path: ["guest", "remove"], args: [id], options: { connection, ...(job.purge ? { purge: true } : {}), confirm: id } };
  const { name, newid, mode, target, storage } = job.values;
  return {
    path: ["guest", "clone"], args: [id],
    options: { connection, name, ...(newid ? { newid } : {}), [mode]: true, ...(target ? { target } : {}), ...(mode === "full" && storage ? { storage } : {}), yes: true },
  };
}

/** What the action does or, when the plan carries a `warning`, what it loses. */
export function aboutText(job: LifecycleJob, warning: string | null | undefined): string {
  if (!warning) return tr(job.kind === "clone" ? `px.about.clone.${job.values.mode}` : "px.about.snap.create");
  // The command writes in English: the same loss, in the language of the TUI.
  return `! ${job.kind === "erase" ? tr("px.about.erase") : job.kind === "snapshot" ? tr(`px.about.snap.${job.action}`, { name: job.name }) : warning}`;
}

/** Failures that mean something else in these jobs. */
export function lifecycleFailure(job: LifecycleJob, failure: Failure): Failure {
  // The vmid is right and the confirmation is checked here: what is left to refuse is a guest that is not stopped.
  if (job.kind === "erase" && failure.kind === "usage") return { ...failure, kind: "guest-on" };
  // Snapshots, clone and removal need more than the role of the power actions.
  return failure.kind === "forbidden" ? { ...failure, kind: "forbidden-write" } : failure;
}

/* ----------------------------------------------------------------- Forms */

export const yesNo = () => [{ value: "", label: tr("px.f.no") }, { value: "yes", label: tr("px.f.yes") }];

export function snapshotFields(row: GuestRow): FormField[] {
  return [
    { id: "name", label: "px.f.name", help: () => tr("px.sn.nameHelp"), maxLength: 40 },
    { id: "description", label: "px.d.description", help: () => tr("px.sn.descriptionHelp"), maxLength: 256 },
    // Only a running VM has a memory to keep.
    ...(row.type === "vm" && row.status === "running" ? [{ id: "vmstate", label: "px.sn.keep", help: () => tr("px.sn.keepHelp"), options: yesNo } satisfies FormField] : []),
  ];
}

export function checkSnapshot({ name = "" }: FormValues, existing: readonly string[]): FormProblem | undefined {
  const key: TextKey | undefined = !SNAPSHOT_NAME_PATTERN.test(name) ? "px.e.snapName" : name === "current" || name === "pending" ? "px.e.snapReserved" : existing.includes(name) ? "px.e.snapTaken" : undefined;
  return key ? { field: "name", message: tr(key) } : undefined;
}

/** Names of the storages of a node that take the disks of a guest of this type. */
export function guestStorages(view: ConnectionView | undefined, node: string, type: GuestRow["type"]): string[] {
  const content = type === "vm" ? "images" : "rootdir";
  return [...new Set((view?.storage ?? []).filter((s) => s.active && s.node === node && s.content.includes(content)).map((s) => s.name))];
}

export function cloneFields(row: GuestRow, view: ConnectionView | undefined, idHelp: () => string): FormField[] {
  return [
    { id: "name", label: "px.f.name", help: () => tr("px.cl.nameHelp"), maxLength: 253 },
    { id: "newid", label: "px.cl.id", help: idHelp, maxLength: 9 },
    {
      id: "mode", label: "px.cl.mode", help: ({ mode }) => tr(row.template ? `px.about.clone.${mode === "linked" ? "linked" : "full"}` : "px.cl.linkedOnly"),
      options: () => [...(row.template ? [{ value: "linked", label: tr("px.cl.linked") }] : []), { value: "full", label: tr("px.cl.full") }],
    },
    {
      id: "target", label: "px.d.node", help: () => tr("px.cl.nodeHelp"),
      options: () => [{ value: "", label: tr("px.cl.sameNode", { node: clean(row.node) }) }, ...(view?.nodes ?? []).filter((n) => n.status === "online" && n.name !== row.node).map((n) => ({ value: n.name, label: clean(n.name) }))],
    },
    {
      id: "storage", label: "px.cl.storage", help: ({ mode }) => tr(mode === "linked" ? "px.cl.storageLinked" : "px.cl.storageHelp"),
      options: ({ mode, target }) => [{ value: "", label: tr("px.cl.sameStorage") }, ...(mode === "linked" ? [] : guestStorages(view, target || row.node, row.type)).map((name) => ({ value: name, label: clean(name) }))],
    },
  ];
}

const GUEST_NAME = /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/;

/** `used` are the ids of the server. */
export function checkClone({ name = "", newid = "" }: FormValues, used: readonly number[]): FormProblem | undefined {
  if (!GUEST_NAME.test(name)) return { field: "name", message: tr("px.e.cloneName") };
  return checkNewId(newid, used);
}

/** Id of a guest that is about to be created; empty lets the plan pick it. */
export function checkNewId(newid: string, used: readonly number[]): FormProblem | undefined {
  if (newid && !/^[1-9]\d{2,8}$/.test(newid)) return { field: "newid", message: tr("px.e.cloneId") };
  if (newid && used.includes(Number(newid))) return { field: "newid", message: tr("px.e.cloneIdTaken", { id: newid }) };
  return undefined;
}

export const cloneValues = (values: FormValues): CloneValues => ({ name: values.name ?? "", newid: values.newid ?? "", mode: values.mode === "linked" ? "linked" : "full", target: values.target ?? "", storage: values.storage ?? "" });
