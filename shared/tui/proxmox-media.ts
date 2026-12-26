/**
 * CD drive, boot order and move of a disk in the Proxmox screen (spec 0096,
 * FR-010): the jobs, the command each one runs, the text of what it leaves for
 * later, the fields of its form with the rules checked before the plan, and the
 * lines of its plan and of its result.
 *
 * As in `proxmox-hardware.ts`, the command (`shared/proxmox/guest-media.ts` and
 * `guest-hardware.ts`) checks everything again: the rules here only keep the
 * form open on the field that has to change. A form that changes nothing says so
 * and runs no command. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { DISK_FORMATS, type DiskMovePlan, type DiskMoveResult } from "../proxmox/guest-hardware.ts";
import { DRIVE_POSITIONS, isCloudInit, type BootChangePlan, type MediaChangePlan } from "../proxmox/guest-media.ts";
import { mediaOf, type BootDevice, type GuestDisk, type ProxmoxGuestDetail } from "../proxmox/resources.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr } from "./i18n.ts";
import { causeOf, problem, type Line } from "./proxmox-create.ts";
import type { CommandRequest, ConnectionView, Failure, GuestRow, IsosRead } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { gibOf, HARDWARE_KEYS, movable } from "./proxmox-hardware.ts";
import { guestStorages, yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

export type MediaJob = { row: GuestRow; options: Options } & (
  | { kind: "media" | "diskMove" }
  /** `noDisk` says that the new order has no disk to start from. */
  | { kind: "bootOrder"; noDisk: boolean }
);

/** Keys with the focus on the guests; a disk moves through the choice of the disks. */
export const MEDIA_KEYS = { media: "t", boot: "U" } as const;

const JOBS: Record<MediaJob["kind"], { key: string; path: string[] }> = {
  media: { key: MEDIA_KEYS.media, path: ["guest", "media"] },
  bootOrder: { key: MEDIA_KEYS.boot, path: ["guest", "boot"] },
  diskMove: { key: HARDWARE_KEYS.disks, path: ["guest", "disk", "move"] },
};

export const isMediaJob = (job: { kind: string }): job is MediaJob => job.kind in JOBS;
export const mediaKeyOf = (job: MediaJob): string => JOBS[job.kind].key;
export const mediaTitle = (job: MediaJob): string => tr(`px.a.${job.kind}`);
export const mediaRequest = ({ kind, row, options }: MediaJob): CommandRequest => ({ path: JOBS[kind].path, args: [String(row.vmid)], options: { connection: row.connection, ...options, yes: true } });

/** What a missing privilege is called here: the ones of the disks and of the cards. */
export const mediaFailure = (failure: Failure): Failure => (failure.kind === "forbidden" ? { ...failure, kind: "forbidden-hardware" } : failure);

/** Why the media and the boot order of a guest do not change; with `found`, also what the VM lacks. */
export function mediaRefusal(row: GuestRow, kind: "media" | "bootOrder", found?: ProxmoxGuestDetail): Failure | undefined {
  const refused = (name: "vm-only-media" | "vm-only-boot" | "template-media" | "no-boot-device" | "no-drive-position"): Failure => ({ kind: name, message: tr(`px.err.${name}`) });
  if (row.type !== "vm") return refused(kind === "media" ? "vm-only-media" : "vm-only-boot");
  if (row.template) return refused("template-media");
  if (!found) return undefined;
  if (kind === "bootOrder") return found.bootDevices.length ? undefined : refused("no-boot-device");
  return cdDrives(found).length || freePosition(found) ? undefined : refused("no-drive-position");
}

/* ------------------------------------------------------- Plan and result */

const sentence = (...parts: string[]) => `! ${parts.filter(Boolean).join(" ")}`;

/** What the action does or, after `!`, what it loses or leaves for later. The command writes in English: this is the same, in the language of the TUI. */
export function mediaAbout(job: MediaJob, data: unknown): string {
  const on = (data as { status?: string } | undefined)?.status !== "stopped";
  if (job.kind === "media") return on && (data as MediaChangePlan | undefined)?.creates ? sentence(tr("px.md.pending")) : tr("px.about.media");
  if (job.kind === "bootOrder") {
    return job.noDisk || on ? sentence(job.noDisk ? tr("px.bo.noDisk") : "", on ? tr("px.bo.nextStart") : "") : tr("px.about.bootOrder");
  }
  const plan = data as DiskMovePlan | undefined;
  return sentence(plan?.deleteSource ? tr("px.mv.lost") : tr("px.mv.kept", { storage: clean(plan?.source ?? "") }), on ? tr("px.mv.live") : "");
}

const mediaText = (media: string | null) => (media === null ? tr("px.md.none") : clean(media));
export const orderText = (order: readonly string[]): string => order.map(clean).join(", ") || tr("px.bo.default");

export function mediaLines(job: MediaJob, data: unknown): Line[] {
  if (job.kind === "media") {
    const { drive, current, next } = data as MediaChangePlan;
    return [{ label: "px.md.drive", value: drive }, { label: "px.md.media", from: mediaText(current), value: mediaText(next) }];
  }
  if (job.kind === "bootOrder") {
    const { current, next } = data as BootChangePlan;
    return [{ label: "px.bo.title", from: orderText(current), value: orderText(next) }];
  }
  const { disk, volume, sizeBytes, source, target, format, deleteSource } = data as DiskMovePlan;
  return [
    { label: "px.d.disk", value: [disk, sizeBytes === null ? "" : formatBytes(sizeBytes)].filter(Boolean).join(" · ") },
    { label: "px.cl.storage", from: clean(source), value: clean(target) },
    ...(format === null ? [] : [{ label: "px.mv.format" as const, value: format }]),
    { label: "px.d.volume", value: clean(volume) },
    { label: "px.mv.oldVolume", value: tr(deleteSource ? "px.mv.deleted" : "px.mv.stays"), ...(deleteSource ? { tone: "warn" as const } : {}) },
  ];
}

/** What the finished change left. */
export function mediaResult(job: MediaJob, data: unknown): Line[] {
  if (job.kind !== "diskMove") return mediaLines(job, (data as { plan: unknown }).plan);
  const { plan, disk, unused } = data as DiskMoveResult;
  const kept: Line[] = plan.deleteSource
    ? (unused === null ? [] : [{ label: "px.dk.keptAs", value: tr("px.mv.notDeleted", { id: unused }), tone: "warn" }])
    : [unused === null ? { label: "px.dk.keptAs", value: tr("px.dk.keptPending"), tone: "warn" } : { label: "px.dk.keptAs", value: `${unused} · ${tr("px.dk.unused")}` }];
  return [
    { label: "px.d.disk", value: plan.disk }, { label: "px.cl.storage", from: clean(plan.source), value: clean(plan.target) },
    disk ? { label: "px.d.volume", value: clean(disk.source) } : { label: "px.d.volume", value: tr("px.dk.unread"), tone: "warn" },
    ...kept,
  ];
}

/* ----------------------------------------------------------------- Media */

/** CD drives whose media changes: the cloud-init one would lose its content. */
export const cdDrives = ({ disks }: Pick<ProxmoxGuestDetail, "disks">): GuestDisk[] => disks.filter((d) => d.cdrom && !isCloudInit(d));

/** Position of a drive that has to be made: `ide2`, as the command does, or the first one that is free. */
function freePosition({ disks }: ProxmoxGuestDetail): string | undefined {
  const free = DRIVE_POSITIONS.filter((id) => !disks.some((d) => d.id === id));
  return free.includes("ide2") ? "ide2" : free[0];
}

const driveOf = (found: ProxmoxGuestDetail, { drive }: FormValues): string => {
  const drives = cdDrives(found);
  return (drives.find((d) => d.id === drive) ?? drives[0])?.id ?? freePosition(found) ?? "";
};
const currentOf = (found: ProxmoxGuestDetail, values: FormValues): string => mediaOf(cdDrives(found).find((d) => d.id === driveOf(found, values))) ?? "";

/** The answer has the drive in it, so that another drive starts at its own media instead of keeping the choice of the first. */
const mediaValue = (drive: string, media: string) => `${drive} ${media}`;
const chosenMedia = ({ media = "" }: FormValues): string => media.slice(media.indexOf(" ") + 1);
const presentMedia = (found: ProxmoxGuestDetail, values: FormValues) => mediaValue(driveOf(found, values), currentOf(found, values));

export const mediaValues = (found: ProxmoxGuestDetail): FormValues => ({ drive: driveOf(found, {}), media: presentMedia(found, {}) });

/** Gives the ISOs of the node of the VM. */
export type Isos = () => IsosRead;

/** Why there is no ISO to choose; the media can still be ejected. */
export function noIso(row: GuestRow, isos: Isos): { title: string; body: string; failed: boolean } | undefined {
  const read = isos();
  if (read.failure) return { title: `✗ ${tr("px.md.isoFailed")}`, body: `${causeOf(read.failure)} ${tr("px.cr.readAgainHelp")}`, failed: true };
  return read.isos?.length ? undefined : { title: tr("px.md.noIso", { node: clean(row.node) }), body: tr("px.md.noIsoBody"), failed: false };
}

export function mediaFields(found: ProxmoxGuestDetail, isos: Isos): FormField[] {
  const drives = cdDrives(found);
  return [
    ...(drives.length > 1 ? [{ id: "drive", label: "px.md.drive", help: () => tr("px.md.driveHelp"), options: () => drives.map((d) => ({ value: d.id, label: d.id })) } satisfies FormField] : []),
    {
      id: "media", label: "px.md.media",
      help: (values) => {
        const media = chosenMedia(values);
        const drive = driveOf(found, values);
        const iso = isos().isos?.find((i) => i.volume === media);
        const text = !media ? (drives.length ? tr("px.md.noneHelp", { drive }) : "") : [clean(media), iso?.sizeBytes ? formatBytes(iso.sizeBytes) : ""].filter(Boolean).join(" · ");
        return [drives.length ? "" : tr("px.md.creates", { drive }), text].filter(Boolean).join(" ");
      },
      fallback: (values) => presentMedia(found, values),
      list: (values) => {
        const current = currentOf(found, values);
        const list = [...(isos().isos ?? [])].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
        const note = (value: string, storage = "") => [clean(storage), value === current && drives.length ? tr("px.md.now") : ""].filter(Boolean).join(" · ");
        const item = (value: string, label: string, storage?: string) => ({ value: mediaValue(driveOf(found, values), value), label, ...(note(value, storage) ? { note: note(value, storage) } : {}) });
        return [
          item("", tr("px.md.none")),
          // What is in the drive and is not an ISO of the node stays on the list: a physical drive, a file that was deleted.
          ...(current && !list.some((i) => i.volume === current) ? [item(current, clean(current))] : []),
          ...list.map((i) => item(i.volume, clean(i.name), i.storage)),
        ];
      },
    },
  ];
}

export const sameMedia = (found: ProxmoxGuestDetail, values: FormValues): boolean => chosenMedia(values) === currentOf(found, values);
export const checkMedia = (found: ProxmoxGuestDetail, values: FormValues): FormProblem | undefined => (sameMedia(found, values) ? problem("media", "px.e.unchanged") : undefined);
export const mediaOptions = (found: ProxmoxGuestDetail, values: FormValues): Options => ({ ...(chosenMedia(values) ? { iso: chosenMedia(values) } : { eject: true }), drive: driveOf(found, values) });

/* ------------------------------------------------------------ Boot order */

const hasDisk = ({ bootDevices }: ProxmoxGuestDetail, order: readonly string[]) => bootDevices.some((d: BootDevice) => d.kind === "disk" && order.includes(d.id));
const orderOf = ({ order = "" }: FormValues) => order.split(",").filter(Boolean);

/** The present order; a device that the VM no longer has is not on the list. */
export function bootValues({ bootOrder, bootDevices }: ProxmoxGuestDetail): FormValues {
  return { order: (bootOrder ?? []).filter((id) => bootDevices.some((d) => d.id === id)).join(",") };
}

export function bootFields(found: ProxmoxGuestDetail): FormField[] {
  const { bootOrder, bootDevices } = found;
  const text = ({ kind, label }: BootDevice) => `${tr(`px.bo.kind.${kind}`)} · ${kind === "cdrom" && label === "empty" ? tr("px.md.none") : clean(label)}`;
  return [{
    id: "order", label: "px.bo.devices",
    help: (values) => {
      const order = orderOf(values);
      if (!order.length) return tr(bootOrder?.length ? "px.bo.pickOne" : "px.bo.unset");
      return hasDisk(found, order) ? tr("px.bo.help") : `! ${tr("px.bo.noDisk")}`;
    },
    order: () => bootDevices.map((d) => ({ value: d.id, label: `${d.id} · ${text(d)}` })),
  }];
}

export function checkBoot({ bootOrder }: ProxmoxGuestDetail, values: FormValues): FormProblem | undefined {
  const order = orderOf(values);
  if (order.join() === (bootOrder ?? []).join()) return problem("order", "px.e.unchanged");
  return order.length ? undefined : problem("order", "px.bo.pickOne");
}
export const bootChange = (found: ProxmoxGuestDetail, values: FormValues): { options: Options; noDisk: boolean } => ({ options: { order: orderOf(values).join(",") }, noDisk: !hasDisk(found, orderOf(values)) });

/* ----------------------------------------------------------- Move a disk */

export function moveFields(row: GuestRow, view: ConnectionView | undefined, found: ProxmoxGuestDetail): FormField[] {
  const disks = movable(found);
  const chosen = ({ disk }: FormValues) => disks.find((d) => d.id === disk) ?? disks[0];
  const targets = (values: FormValues) => guestStorages(view, row.node, row.type).filter((name) => name !== chosen(values)?.storage);
  return [
    {
      id: "disk", label: "px.d.disk", help: (values) => clean(chosen(values)?.source ?? ""),
      list: () => disks.map((d) => ({ value: d.id, label: [d.id, d.mountPoint ? clean(d.mountPoint) : "", d.sizeBytes === null ? "" : gibOf(d.sizeBytes)].filter(Boolean).join(" · "), note: clean(d.storage ?? "") })),
    },
    {
      id: "storage", label: "px.cl.storage", help: (values) => (targets(values).length ? tr("px.mv.targetHelp", { node: clean(row.node) }) : tr("px.mv.none")),
      list: (values) => { const names = targets(values); return names.length ? names.map((name) => ({ value: name, label: clean(name) })) : [{ value: "", label: tr("px.bk.noStorage") }]; },
    },
    { id: "delete", label: "px.dk.destroy", help: (values) => (values.delete ? tr("px.mv.lost") : tr("px.mv.kept", { storage: clean(chosen(values)?.storage ?? "") })), options: yesNo },
    ...(row.type === "vm" ? [{ id: "format", label: "px.mv.format", help: () => tr("px.mv.formatHelp"), options: () => [{ value: "", label: tr("px.mv.keep") }, ...DISK_FORMATS.map((value) => ({ value, label: value }))] } satisfies FormField] : []),
  ];
}

export const checkMove = ({ storage }: FormValues): FormProblem | undefined => (storage ? undefined : problem("storage", "px.mv.none"));
export const moveOptions = ({ disk = "", storage = "", delete: gone, format }: FormValues): Options => ({ disk, storage, ...(gone ? { "delete-source": true } : {}), ...(format ? { format } : {}) });
