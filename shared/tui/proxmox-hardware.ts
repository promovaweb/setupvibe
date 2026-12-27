/**
 * Images, disks and network cards in the Proxmox screen (spec 0095, FR-010):
 * the jobs, the command each one runs, the text of what it loses, the fields
 * of its form with the rules checked before the plan, and the lines of its plan
 * and of its result.
 *
 * As in `proxmox-create.ts`, the command (`shared/proxmox/images.ts` and
 * `guest-hardware.ts`) checks everything again: the rules here only keep the
 * form open on the field that has to change. A change of a card sends only what
 * is different from the present card. Nothing here draws.
 */
import type { Options } from "../core/cli/registry.ts";
import { DISK_BUSES, mountPathOf, NIC_MODELS, type DiskAddPlan, type DiskAddResult, type DiskRemovePlan, type DiskRemoveResult, type NicAddPlan, type NicRemovePlan, type NicResult, type NicSetPlan } from "../proxmox/guest-hardware.ts";
import { fileKind, IMAGE_FILENAME, urlFilename, type CatalogTemplate, type ImageDownloadPlan, type ImageRemovalPlan } from "../proxmox/images.ts";
import { ALL_IMAGE_KINDS, checkAddress, IMAGE_CONTENT, type AnyImageKind, type ProxmoxBridge, type ProxmoxImage } from "../proxmox/provision.ts";
import type { GuestDisk, GuestNetwork, ProxmoxGuestDetail, UnusedDisk } from "../proxmox/resources.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { causeOf, isWhole, onlineNodes, problem, takes, type Line } from "./proxmox-create.ts";
import type { BridgesRead, CatalogRead, CommandRequest, ConnectionView, Failure, GuestRow } from "./proxmox-data.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { guestStorages, yesNo } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

export type HardwareJob =
  /** `name` is the file; `connection`, the server that receives it. */
  | { kind: "imageDownload"; connection: string; name: string; options: Options }
  | { kind: "imageRemove"; connection: string; name: string; image: ProxmoxImage<AnyImageKind> }
  /** `destroy` deletes the volume, always so on an unused disk. */
  | { kind: "diskRemove"; row: GuestRow; options: Options; destroy: boolean }
  /** `only` says that the guest has no other card. */
  | { kind: "nicRemove"; row: GuestRow; options: Options; only: boolean }
  /** Only what the form asks for, or what changes, is in the options. */
  | { kind: "diskAdd" | "nicAdd" | "nicSet"; row: GuestRow; options: Options };

/** Keys: the first three open a panel or a choice, the other two act on the images. */
export const HARDWARE_KEYS = { images: "y", disks: "b", nics: "w", download: "n", remove: "d" } as const;

const JOBS: Record<HardwareJob["kind"], { key: string; path: string[] }> = {
  imageDownload: { key: HARDWARE_KEYS.download, path: ["image", "download"] },
  imageRemove: { key: HARDWARE_KEYS.remove, path: ["image", "remove"] },
  diskAdd: { key: HARDWARE_KEYS.disks, path: ["guest", "disk", "add"] },
  diskRemove: { key: HARDWARE_KEYS.disks, path: ["guest", "disk", "remove"] },
  nicAdd: { key: HARDWARE_KEYS.nics, path: ["guest", "nic", "add"] },
  nicSet: { key: HARDWARE_KEYS.nics, path: ["guest", "nic", "set"] },
  nicRemove: { key: HARDWARE_KEYS.nics, path: ["guest", "nic", "remove"] },
};

export const isHardwareJob = (job: { kind: string }): job is HardwareJob => job.kind in JOBS;
export const hardwareKeyOf = (job: HardwareJob): string => JOBS[job.kind].key;
export const hardwareTitle = (job: HardwareJob): string => tr(`px.a.${job.kind}`);

/** What the person types to confirm: the volume of an image or the vmid, for what deletes data. */
export const hardwareTyped = (job: HardwareJob): string | undefined => (job.kind === "imageRemove" ? job.image.volume : job.kind === "diskRemove" && job.destroy ? String(job.row.vmid) : undefined);

export function hardwareRequest(job: HardwareJob): CommandRequest {
  const { path } = JOBS[job.kind];
  if (job.kind === "imageDownload") return { path, args: [], options: { connection: job.connection, ...job.options, yes: true } };
  // The same volume may exist on another node.
  if (job.kind === "imageRemove") return { path, args: [job.image.volume], options: { connection: job.connection, node: job.image.node, confirm: job.image.volume } };
  const typed = hardwareTyped(job);
  return { path, args: [String(job.row.vmid)], options: { connection: job.row.connection, ...job.options, ...(typed === undefined ? { yes: true } : { confirm: typed }) } };
}

/** What a missing privilege is called here. */
export const hardwareFailure = (job: HardwareJob, failure: Failure): Failure => (failure.kind === "forbidden" ? { ...failure, kind: "row" in job ? "forbidden-hardware" : "forbidden-image" } : failure);

/** Why the disks and the cards of a guest do not change. */
export const hardwareRefusal = (row: GuestRow): Failure | undefined => (row.template ? { kind: "template-hardware", message: tr("px.err.template-hardware") } : undefined);

/** One image; the local storage has the same volume on every node. */
export const imageId = ({ node, volume }: Pick<ProxmoxImage<AnyImageKind>, "node" | "volume">): string => `${node} ${volume}`;

/** ISOs first and disk images last, each kind by name. */
export const sortedImages = (images: ReadonlyArray<ProxmoxImage<AnyImageKind>>): Array<ProxmoxImage<AnyImageKind>> => [...images].sort((a, b) => ALL_IMAGE_KINDS.indexOf(a.kind) - ALL_IMAGE_KINDS.indexOf(b.kind) || a.name.localeCompare(b.name, "en", { numeric: true }) || a.node.localeCompare(b.node, "en", { numeric: true }));

/* ------------------------------------------------------- Plan and result */

/** What the action does or, after `!`, what it loses or leaves for later. The command writes in English: this is the same, in the language of the TUI. */
export function hardwareAbout(job: HardwareJob, data: unknown, view: ConnectionView | undefined): string {
  const warned = (...parts: string[]) => `! ${parts.filter(Boolean).join(" ")}`;
  const on = "row" in job && (data as { status?: string } | undefined)?.status !== "stopped";
  switch (job.kind) {
    case "imageDownload": return tr("px.about.imageDownload");
    case "imageRemove": {
      const { usedBy = [], unchecked = [], templates = [] } = (data ?? {}) as Partial<ImageRemovalPlan>;
      const names = (ids: number[]) => ids.map((id) => { const name = view?.guests.find((g) => g.vmid === id)?.name; return name ? `${clean(name)} (${id})` : String(id); }).join(", ");
      return warned(tr("px.about.imageRemove"), usedBy.length ? tr("px.im.usedBy", { names: names(usedBy) }) : "", unchecked.length ? tr("px.im.unchecked", { names: names(unchecked) }) : "", templates.length ? tr("px.fl.templatesOf", { names: names(templates) }) : "");
    }
    case "diskAdd": return on ? warned(tr("px.dk.pending")) : tr("px.about.diskAdd");
    case "diskRemove": {
      const plan = data as DiskRemovePlan | undefined;
      const unused = plan?.disk.startsWith("unused");
      return warned(plan?.destroy ? tr("px.dk.lost") : plan?.storage === null ? tr("px.dk.folder", { path: clean(plan.volume) }) : tr("px.dk.kept"), on && !unused ? tr("px.dk.inUse") : "");
    }
    case "nicRemove": return warned(tr("px.nc.lost"), job.only ? tr("px.nc.only") : "", on ? tr("px.nc.cut") : "");
    default: return on ? warned(tr("px.nc.cut")) : tr(`px.about.${job.kind}`);
  }
}

export const gib = (value: number): string => `${value} GiB`;
/** Size in GiB with at most two decimals. */
export const gibOf = (bytes: number): string => gib(Math.round((bytes / 1024 ** 3) * 100) / 100);
const yes = (on: boolean) => tr(on ? "px.yes" : "px.no");
const kindText = (kind: AnyImageKind) => tr(`px.im.kind.${kind}`);
const modelText = (model: string | null) => (model === null ? "-" : MODEL_LABELS[model] ?? clean(model));
const addressText = (ip: string | null) => (ip === "dhcp" ? "DHCP" : ip ? clean(ip) : tr("px.jb.unset"));
const vlanText = (vlan: number | string | null) => (vlan === null ? tr("px.jb.unset") : String(vlan));
const MODEL_LABELS: Record<string, string> = { virtio: "VirtIO", e1000: "E1000", rtl8139: "RTL8139", vmxnet3: "VMXNET3" };

/** A card in a few words: position, bridge and VLAN. */
export const nicText = ({ id, bridge, vlan }: Pick<GuestNetwork, "id" | "bridge" | "vlan">): string => [id, clean(bridge ?? ""), vlan === null ? "" : `VLAN ${vlan}`].filter(Boolean).join(" · ");

/** Label of each property of a card and how a value of it reads. */
const NIC_FIELDS: Record<string, { label: TextKey; words: (value: string | null) => string }> = {
  model: { label: "px.nc.model", words: modelText },
  bridge: { label: "px.cr.bridge", words: (value) => clean(value ?? "") || tr("px.jb.unset") },
  vlan: { label: "px.nc.vlan", words: vlanText },
  firewall: { label: "px.nc.firewall", words: (value) => yes(value === "yes") },
  ip: { label: "px.d.address", words: addressText },
  gateway: { label: "px.cr.gateway", words: (value) => (value ? clean(value) : tr("px.jb.unset")) },
};

const nicChanges = ({ nic, changes }: NicSetPlan): Line[] => [{ label: "px.nc.card", value: nic }, ...changes.map(({ field, current, next }): Line => {
  const { label, words } = NIC_FIELDS[field]!;
  return { label, from: words(current), value: words(next) };
})];

function nicLines({ nic, bridge, vlan, firewall, model, ip, gateway }: NicAddPlan): Line[] {
  return [
    { label: "px.nc.card", value: nic }, { label: "px.cr.bridge", value: clean(bridge) }, { label: "px.nc.vlan", value: vlanText(vlan) }, { label: "px.nc.firewall", value: yes(firewall) },
    ...(model === null ? [{ label: "px.d.address" as const, value: addressText(ip) }, ...(gateway === null ? [] : [{ label: "px.cr.gateway" as const, value: clean(gateway) }])] : [{ label: "px.nc.model" as const, value: modelText(model) }]),
  ];
}

export function hardwareLines(job: HardwareJob, data: unknown): Line[] {
  switch (job.kind) {
    case "imageDownload": {
      const { kind, volume, url, storage } = data as ImageDownloadPlan;
      return [{ label: "px.d.type", value: kindText(kind) }, { label: "px.im.source", value: url === null ? tr("px.im.fromCatalog") : clean(url) }, { label: "px.cl.storage", value: clean(storage) }, { label: "px.d.volume", value: clean(volume) }];
    }
    case "imageRemove": {
      const { kind, sizeBytes, storage } = data as ImageRemovalPlan;
      return [{ label: "px.d.type", value: kindText(kind) }, { label: "px.d.size", value: sizeBytes === null ? "-" : formatBytes(sizeBytes) }, { label: "px.cl.storage", value: clean(storage) }];
    }
    case "diskAdd": {
      const { disk, sizeGiB, storage, mountPath, ssd, discard, backup } = data as DiskAddPlan;
      return [
        { label: "px.d.disk", value: `${disk} · ${gib(sizeGiB)} · ${clean(storage)}` },
        ...(mountPath === null ? [{ label: "px.dk.ssd" as const, value: yes(ssd) }, { label: "px.dk.discard" as const, value: yes(discard) }] : [{ label: "px.dk.mount" as const, value: clean(mountPath) }, { label: "px.d.backup" as const, value: yes(backup) }]),
      ];
    }
    case "diskRemove": {
      const { disk, volume, sizeBytes } = data as DiskRemovePlan;
      return [{ label: "px.d.disk", value: [disk, sizeBytes === null ? "" : formatBytes(sizeBytes)].filter(Boolean).join(" · ") }, { label: "px.d.volume", value: clean(volume) }];
    }
    case "nicAdd": return nicLines(data as NicAddPlan);
    case "nicSet": return nicChanges(data as NicSetPlan);
    case "nicRemove": {
      const { card } = data as NicRemovePlan;
      return [{ label: "px.nc.card", from: nicText(card), value: tr("px.nc.removed") }, ...(card.mac ? [{ label: "MAC" as TextKey, value: clean(card.mac) }] : [])];
    }
  }
}

/** What the finished change left. */
export function hardwareResult(job: HardwareJob, data: unknown): Line[] {
  switch (job.kind) {
    case "imageDownload": return [{ label: "px.d.volume", value: clean((data as { volume: string }).volume) }];
    case "imageRemove": return [{ label: "px.d.erased", value: clean((data as { volume: string }).volume) }];
    case "diskAdd": {
      const { plan, disk } = data as DiskAddResult;
      return [...hardwareLines(job, plan), disk ? { label: "px.d.volume", value: clean(disk.source) } : { label: "px.d.volume", value: tr("px.dk.unread"), tone: "warn" }];
    }
    case "diskRemove": {
      const { plan, destroyed, unused } = data as DiskRemoveResult;
      const volume = clean(plan.volume);
      if (destroyed) return [{ label: "px.d.disk", value: plan.disk }, { label: "px.d.erased", value: volume }];
      // A folder of the node was never a volume of the guest.
      const kept: Line[] = plan.storage === null ? [] : [unused === null ? { label: "px.dk.keptAs", value: tr("px.dk.keptPending"), tone: "warn" } : { label: "px.dk.keptAs", value: `${unused} · ${tr("px.dk.unused")}` }];
      return [{ label: "px.d.disk", value: plan.disk }, { label: "px.d.volume", value: volume }, ...kept];
    }
    case "nicAdd": {
      const { plan, nic } = data as NicResult<NicAddPlan>;
      return [...nicLines(plan), ...(nic?.mac ? [{ label: "MAC" as TextKey, value: clean(nic.mac) }] : [])];
    }
    case "nicSet": return nicChanges((data as NicResult<NicSetPlan>).plan);
    case "nicRemove": return hardwareLines(job, (data as { plan: NicRemovePlan }).plan);
  }
}

/* -------------------------------------------------------------- Download */

/** An ESXi has disk images, but nothing is written on it. */
const imageStorages = (view: ConnectionView | undefined, node: string, kind: AnyImageKind): string[] => [...new Set((view?.storage ?? []).filter((s) => s.active && s.node === node && s.type !== "esxi" && s.content.includes(IMAGE_CONTENT[kind].content)).map((s) => s.name))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

/** Gives the catalog of a node, or nothing while it is being read. */
export type Catalogs = (node: string) => CatalogRead | undefined;

const fromCatalog = ({ source }: FormValues) => source === "catalog";
/** What the node does not have yet. */
const missing = (read: CatalogRead | undefined): CatalogTemplate[] => (read?.templates ?? []).filter((t) => t.volume === null);

function addressOf(raw = ""): URL | undefined {
  return /^https?:\/\//i.test(raw) && URL.canParse(raw) ? new URL(raw) : undefined;
}

/** Name the file will have: the one that was typed or the end of the address. */
function fileOf({ url, filename }: FormValues): string {
  if (filename) return filename;
  const address = addressOf(url);
  return address ? urlFilename(address) : "";
}

/** Kind by the name of the file and by the one that was asked, as the command reads them; undefined when they do not agree. */
function kindByName(name: string, asked?: string): AnyImageKind | undefined {
  try {
    return fileKind(name, (asked || undefined) as AnyImageKind | undefined, "--filename").kind;
  } catch {
    return undefined;
  }
}

/** Kind of the image, which says what storages take it. */
const kindOf = (values: FormValues): AnyImageKind => (fromCatalog(values) ? "template" : ((values.kind || kindByName(fileOf(values))) as AnyImageKind | undefined) ?? "iso");

const isImg = (name: string) => /.\.img$/i.test(name);
/** A disk image says its format in the name, which an `.img` does not. */
const unnamedDisk = (values: FormValues) => values.kind === "disk" && isImg(fileOf(values));
const noStorage = (values: FormValues) => (kindOf(values) === "disk" ? tr("px.fl.noStorage", { node: clean(values.node ?? ""), kind: tr("px.im.group.disk") }) : tr("px.e.imStorage"));

/** Why the catalog of the chosen node has nothing to pick. */
export function noCatalog(values: FormValues, catalogs: Catalogs): { title: string; body: string; failed: boolean } | undefined {
  if (!fromCatalog(values)) return undefined;
  const node = values.node ?? "";
  const read = catalogs(node);
  if (!read) return undefined;
  if (read.failure) return { title: `✗ ${tr("px.im.catalogFailed")}`, body: `${causeOf(read.failure)} ${tr("px.cr.readAgainHelp")}`, failed: true };
  if (!read.templates?.length) return { title: tr("px.im.catalogEmpty", { node: clean(node) }), body: tr("px.im.catalogEmptyBody"), failed: false };
  return missing(read).length ? undefined : { title: tr("px.im.catalogAll", { node: clean(node) }), body: tr("px.im.catalogAllBody"), failed: false };
}

export function downloadFields(view: ConnectionView | undefined, catalogs: Catalogs): FormField[] {
  const byUrl = (values: FormValues) => !fromCatalog(values);
  const ready = (values: FormValues) => fromCatalog(values) && !noCatalog(values, catalogs);
  const inSection = ({ node = "", section }: FormValues) => missing(catalogs(node)).filter((t) => !section || t.section === section);
  return [
    {
      id: "source", label: "px.im.source", help: (values) => tr(fromCatalog(values) ? "px.im.catalogHelp" : "px.im.urlSourceHelp"),
      options: () => [{ value: "url", label: "URL" }, { value: "catalog", label: tr("px.im.catalog") }],
    },
    { id: "node", label: "px.d.node", help: () => tr("px.im.nodeHelp"), options: () => onlineNodes(view).map((name) => ({ value: name, label: clean(name) })) },
    { id: "url", label: "px.f.url", help: () => tr("px.im.urlHelp"), maxLength: 2048, when: byUrl },
    {
      id: "filename", label: "px.im.filename", maxLength: 255, when: byUrl,
      help: (values) => {
        if (unnamedDisk(values)) return tr("px.fl.e.img");
        const name = fileOf({ url: values.url ?? "" });
        return name && kindByName(name) ? tr("px.im.filenameUses", { name: clean(name) }) : tr("px.im.filenameHelp");
      },
    },
    {
      id: "kind", label: "px.d.type", when: byUrl,
      help: (values) => { const file = fileOf(values); const kind = kindByName(file); return isImg(file) ? tr("px.fl.kindHelp") : kind ? tr("px.im.kindReads", { kind: kindText(kind) }) : tr("px.im.kindHelp"); },
      options: () => [{ value: "", label: tr("px.im.kindAuto") }, ...ALL_IMAGE_KINDS.map((value) => ({ value, label: kindText(value) }))],
    },
    {
      id: "section", label: "px.im.section", help: () => tr("px.im.sectionHelp"), when: ready,
      options: ({ node = "" }) => [{ value: "", label: tr("px.im.allSections") }, ...[...new Set(missing(catalogs(node)).map((t) => t.section ?? ""))].filter(Boolean).map((value) => ({ value, label: clean(value) }))],
    },
    {
      id: "template", label: "px.cr.template", when: ready,
      help: (values) => {
        if (!catalogs(values.node ?? "")) return tr("px.im.catalogReading");
        const item = inSection(values).find((t) => t.template === values.template);
        return item ? [clean(item.headline ?? ""), clean(item.template)].filter(Boolean).join(" · ") : tr("px.im.templateHelp");
      },
      // What was chosen waits for the read.
      list: (values) => (catalogs(values.node ?? "") ? inSection(values).map((t) => ({ value: t.template, label: clean(t.template) })) : [{ value: values.template ?? "", label: tr("px.cr.reading") }]),
    },
    {
      id: "storage", label: "px.cl.storage", when: (values) => byUrl(values) || ready(values),
      help: (values) => (imageStorages(view, values.node ?? "", kindOf(values)).length ? tr("px.im.storageHelp") : noStorage(values)),
      options: (values) => {
        const names = imageStorages(view, values.node ?? "", kindOf(values));
        return names.length ? names.map((name) => ({ value: name, label: clean(name) })) : [{ value: "", label: tr("px.bk.noStorage") }];
      },
    },
  ];
}

/** `images` are the ones of the server. */
export function checkDownload(values: FormValues, catalogs: Catalogs, images: ReadonlyArray<ProxmoxImage<AnyImageKind>>): FormProblem | undefined {
  const { node = "", url, kind, template, storage } = values;
  if (fromCatalog(values)) {
    if (!catalogs(node)) return problem("template", "px.e.crReading");
    if (!template) return problem("template", "px.im.templateHelp");
  } else {
    const address = addressOf(url);
    if (!address) return problem("url", "px.e.imUrl");
    // Proxmox would keep them in the log of the task; the value is not repeated here.
    if (address.username || address.password) return problem("url", "px.e.imSecret");
    const file = fileOf(values);
    if (!IMAGE_FILENAME.test(file) || !kindByName(file)) return problem("filename", "px.e.imName");
    if (unnamedDisk(values)) return problem("filename", "px.fl.e.img");
    if (kind && !kindByName(file, kind)) return problem("kind", "px.e.imKind");
  }
  if (!storage) return { field: "storage", message: noStorage(values) };
  const volume = `${storage}:${IMAGE_CONTENT[kindOf(values)].content}/${downloadName(values)}`;
  return images.some((i) => i.node === node && i.volume === volume) ? problem(fromCatalog(values) ? "template" : "filename", "px.e.imExists", { storage: clean(storage) }) : undefined;
}

export const downloadName = (values: FormValues): string => (fromCatalog(values) ? (values.template ?? "") : fileOf(values));

export function downloadOptions(values: FormValues): Options {
  const { node = "", storage = "", url = "", filename, kind, template = "" } = values;
  return { node, storage, ...(fromCatalog(values) ? { template } : { url, ...(filename ? { filename } : {}), ...(kind ? { kind } : {}) }) };
}

/* ---------------------------------------------------------------- Choice */

/** What to do with the disks or the cards; a change or a removal of a card also asks which one. */
export function choiceFields(what: "disks" | "nics", detail: ProxmoxGuestDetail): FormField[] {
  const actions = what === "disks" ? (["add", "move", "remove"] as const) : (["add", "set", "remove"] as const);
  return [
    { id: "do", label: "px.hw.what", help: (values) => tr(`px.hw.${what}.${(values.do || "add") as "add" | "remove"}` as TextKey), options: () => actions.map((value) => ({ value, label: tr(`px.hw.${value}`) })) },
    ...(what === "nics" && detail.networks.length ? [{
      id: "nic", label: "px.nc.card", when: (values: FormValues) => values.do === "set" || values.do === "remove",
      help: ({ nic }: FormValues) => { const card = detail.networks.find((n) => n.id === nic); return card ? [modelText(card.model), card.vlan === null ? "" : `VLAN ${card.vlan}`, card.mac ?? "", card.ip ? addressText(card.ip) : ""].filter(Boolean).map(clean).join(" · ") : tr("px.nc.cardHelp"); },
      options: () => detail.networks.map((card) => ({ value: card.id, label: nicText({ ...card, vlan: null }) })),
    } satisfies FormField] : []),
  ];
}

export function checkChoice(what: "disks" | "nics", detail: ProxmoxGuestDetail, values: FormValues): FormProblem | undefined {
  if (!values.do || values.do === "add") return undefined;
  if (what === "disks" && values.do === "move") return moveRefusal(detail);
  if (what === "disks") return removable(detail).length || detail.unusedDisks.length ? undefined : problem("do", "px.e.noDisk");
  return detail.networks.length ? undefined : problem("do", "px.e.noNic");
}

/* ----------------------------------------------------------------- Disks */

export const diskDefaults = (): FormValues => ({ bus: "scsi", backup: "yes" });

export function diskFields(row: GuestRow, view: ConnectionView | undefined): FormField[] {
  const storages = guestStorages(view, row.node, row.type);
  const toggle = (id: string, label: TextKey, help: TextKey): FormField => ({ id, label, help: () => tr(help), options: yesNo });
  return [
    {
      id: "storage", label: "px.cl.storage", help: () => tr(storages.length ? "px.cr.storageHelp" : "px.e.crStorage"),
      options: () => (storages.length ? storages.map((name) => ({ value: name, label: clean(name) })) : [{ value: "", label: tr("px.bk.noStorage") }]),
    },
    { id: "size", label: "px.cr.size", help: () => tr("px.cr.diskHelp"), maxLength: 9 },
    ...(row.type === "vm" ? [
      { id: "bus", label: "px.dk.bus", help: ({ bus }) => tr(bus === "virtio" ? "px.dk.busVirtio" : "px.dk.busHelp"), options: () => DISK_BUSES.map((value) => ({ value, label: tr(`px.dk.bus.${value}`) })) },
      // Proxmox has no such property on VirtIO.
      { ...toggle("ssd", "px.dk.ssd", "px.dk.ssdHelp"), when: ({ bus }) => bus !== "virtio" },
      toggle("discard", "px.dk.discard", "px.dk.discardHelp"),
    ] satisfies FormField[] : [
      { id: "path", label: "px.dk.path", help: () => tr("px.dk.pathHelp"), maxLength: 255 },
      toggle("backup", "px.dk.backup", "px.dk.backupHelp"),
    ] satisfies FormField[]),
  ];
}

export function checkDisk({ type }: Pick<GuestRow, "type">, detail: ProxmoxGuestDetail, { storage, size, path = "" }: FormValues): FormProblem | undefined {
  if (!storage) return problem("storage", "px.e.crStorage");
  if (!isWhole(size, 1)) return problem("size", "px.e.crDisk");
  if (type === "vm") return undefined;
  if (!takes(() => mountPathOf(path, []))) return problem("path", "px.e.dkPath");
  const taken = detail.disks.find((disk) => !takes(() => mountPathOf(path, [disk])));
  return taken ? problem("path", "px.e.dkPathTaken", { disk: taken.id }) : undefined;
}

export function diskOptions({ type }: Pick<GuestRow, "type">, { storage = "", size = "", bus = "scsi", ssd, discard, path = "", backup }: FormValues): Options {
  return { storage, size, ...(type === "vm" ? { bus, ...(ssd && bus !== "virtio" ? { ssd: true } : {}), ...(discard ? { discard: true } : {}) } : { path, ...(backup ? {} : { "no-backup": true }) }) };
}

/** Disks with a volume of Proxmox, the only ones that move; unlike in the removal, the main one is among them. */
export const movable = ({ disks }: ProxmoxGuestDetail): GuestDisk[] => disks.filter((d) => !d.cdrom && d.storage !== null)
  // The main disk of a container comes first, as the one of a VM does.
  .sort((a, b) => Number(b.id === "rootfs") - Number(a.id === "rootfs"));

/** Proxmox never moves a volume of a container that is on. */
function moveRefusal(detail: ProxmoxGuestDetail): FormProblem | undefined {
  if (detail.type === "lxc" && detail.status !== "stopped") return problem("do", "px.mv.turnOff");
  return movable(detail).length ? undefined : problem("do", "px.mv.noDisk");
}

/** Not the disk the VM starts from, the main one of a container nor a CD drive. */
const removable = ({ disks, bootDisk }: ProxmoxGuestDetail): GuestDisk[] => disks.filter((d) => !d.cdrom && d.id !== "rootfs" && d.id !== bootDisk);

/** An unused disk can only be deleted. Its answer is not `yes`, so passing by it marks nothing on the others. */
const ALWAYS = "always";

export function diskRemoveFields(detail: ProxmoxGuestDetail): FormField[] {
  const disks: Array<GuestDisk | UnusedDisk> = [...removable(detail), ...detail.unusedDisks];
  const chosen = ({ disk }: FormValues) => disks.find((d) => d.id === disk) ?? disks[0]!;
  const isUnused = (disk: GuestDisk | UnusedDisk): disk is UnusedDisk => "volume" in disk;
  const isFolder = (disk: GuestDisk | UnusedDisk) => !isUnused(disk) && disk.storage === null;
  const describe = (disk: GuestDisk | UnusedDisk) => (isUnused(disk) ? `${disk.id} · ${tr("px.dk.unused")}` : [disk.id, disk.mountPoint ? clean(disk.mountPoint) : "", disk.sizeBytes === null ? "" : gibOf(disk.sizeBytes)].filter(Boolean).join(" · "));
  return [
    {
      id: "disk", label: "px.d.disk", help: (values) => { const disk = chosen(values); return clean(isUnused(disk) ? disk.volume : disk.source); },
      options: () => disks.map((disk) => ({ value: disk.id, label: describe(disk) })),
    },
    {
      id: "destroy", label: "px.dk.destroy",
      help: (values) => { const disk = chosen(values); return tr(isUnused(disk) ? "px.dk.unusedHelp" : isFolder(disk) ? "px.dk.folderHelp" : values.destroy ? "px.dk.destroyOn" : "px.dk.destroyHelp"); },
      options: (values) => { const disk = chosen(values); return isUnused(disk) ? [{ value: ALWAYS, label: tr("px.f.yes") }] : isFolder(disk) ? yesNo().slice(0, 1) : yesNo(); },
    },
  ];
}

export const diskRemoval = ({ disk = "", destroy }: FormValues): { options: Options; destroy: boolean } => ({ options: { disk, ...(destroy === "yes" ? { destroy: true } : {}) }, destroy: Boolean(destroy) });

/* ----------------------------------------------------------------- Cards */

/** Gives the bridges of the node of the guest, or nothing while they are being read. */
export type Bridges = () => BridgesRead | undefined;

const isFixed = (ip: string | null) => ip?.includes("/") === true;

/** The present card, or the defaults of a new one. */
export const nicValues = (card?: GuestNetwork): FormValues => (card ? {
  bridge: card.bridge ?? "", vlan: String(card.vlan ?? ""), firewall: card.firewall ? "yes" : "", model: card.model ?? "",
  address: isFixed(card.ip) ? "fixed" : card.ip === "dhcp" ? "dhcp" : "none", ip: isFixed(card.ip) ? card.ip! : "", gateway: card.gateway ?? "",
} : { bridge: "vmbr0", model: "virtio", address: "dhcp" });

/** With `card`, the form of a change. */
export function nicFields({ type }: Pick<GuestRow, "type">, bridges: Bridges, card?: GuestNetwork): FormField[] {
  const fixed = ({ address }: FormValues) => address === "fixed";
  /** The list, with the bridge the card has now: another change of the card does not depend on it. */
  const names = () => {
    const found = [...(bridges()?.bridges ?? [])].sort((a: ProxmoxBridge, b: ProxmoxBridge) => Number(b.name === "vmbr0") - Number(a.name === "vmbr0")).map((b) => b.name);
    return card?.bridge && !found.includes(card.bridge) ? [card.bridge, ...found] : found;
  };
  // A model that the form does not offer stays until another one is chosen.
  const models: string[] = [...(card?.model && !NIC_MODELS.some((m) => m === card.model) ? [card.model] : []), ...NIC_MODELS];
  return [
    {
      id: "bridge", label: "px.cr.bridge",
      help: ({ bridge: chosen }) => {
        const read = bridges();
        if (!read) return tr("px.cr.readingHelp");
        if (read.failure) return `${tr("px.cr.bridgeFailed")} ${causeOf(read.failure)}`;
        const item = read.bridges?.find((b) => b.name === chosen);
        if (!item) return tr("px.cr.noBridge");
        return [tr("px.cr.bridgeHelp"), ...[item.comment, item.address].flatMap((text) => (text ? [clean(text)] : []))].join(" · ");
      },
      options: ({ bridge: chosen }) => {
        if (!bridges()) return [{ value: chosen ?? "", label: tr("px.cr.reading") }];
        const found = names();
        return found.length ? found.map((name) => ({ value: name, label: clean(name) })) : [{ value: "", label: tr("px.bk.noStorage") }];
      },
    },
    { id: "vlan", label: "px.nc.vlan", help: () => tr("px.nc.vlanHelp"), maxLength: 4 },
    { id: "firewall", label: "px.nc.firewall", help: () => tr("px.nc.firewallHelp"), options: yesNo },
    ...(type === "vm" ? [
      { id: "model", label: "px.nc.model", help: () => tr("px.nc.modelHelp"), options: () => models.map((value) => ({ value, label: modelText(value) })) },
    ] satisfies FormField[] : [
      {
        id: "address", label: "px.d.address", help: ({ address }) => tr(address === "fixed" ? "px.cr.fixedHelp" : address === "none" ? "px.nc.noAddressHelp" : "px.cr.dhcpHelp"),
        options: () => [...(card && nicValues(card).address === "none" ? [{ value: "none", label: tr("px.nc.noAddress") }] : []), { value: "dhcp", label: "DHCP" }, { value: "fixed", label: tr("px.cr.fixed") }],
      },
      { id: "ip", label: "px.cr.ip", help: () => tr("px.cr.ipHelp"), maxLength: 18, when: fixed },
      { id: "gateway", label: "px.cr.gateway", help: () => tr("px.cr.gatewayHelp"), maxLength: 15, when: fixed },
    ] satisfies FormField[]),
  ];
}

const isVlan = (value: string) => /^[1-9]\d{0,3}$/.test(value) && Number(value) <= 4094;

/** `before` are the values of the present card, on a change. */
export function checkNic({ type }: Pick<GuestRow, "type">, bridges: Bridges, values: FormValues, before?: FormValues): FormProblem | undefined {
  const { bridge, vlan = "", address, ip = "", gateway = "" } = values;
  if (before && type === "lxc" && address === "fixed" && before.address === "fixed" && before.gateway && !gateway) return problem("gateway", "px.e.ncGateway");
  if (before && !Object.keys(nicOptions({ type }, values, before)).length) return problem("bridge", "px.e.unchanged");
  if (!bridge) return bridges() ? problem("bridge", bridges()?.failure ? "px.cr.bridgeFailed" : "px.cr.noBridge") : problem("bridge", "px.e.crReading");
  if (vlan && !isVlan(vlan)) return problem("vlan", "px.e.ncVlan");
  if (type === "vm" || address !== "fixed") return undefined;
  if (ip === "dhcp" || !takes(() => checkAddress(ip, null))) return problem("ip", "px.e.crIp");
  return gateway && !takes(() => checkAddress(ip, gateway)) ? problem("gateway", "px.e.crGateway") : undefined;
}

/** Options of a new card or, with `before`, only what changed; empty when nothing did. */
export function nicOptions({ type }: Pick<GuestRow, "type">, values: FormValues, before?: FormValues): Options {
  const { bridge = "", vlan = "", firewall = "", model = "", address, ip = "", gateway = "" } = values;
  const vm = type === "vm";
  const fixed = address === "fixed";
  if (!before) {
    return {
      bridge, ...(vlan ? { vlan } : {}), ...(firewall ? { firewall: "true" } : {}),
      ...(vm ? { model } : { ip: fixed ? ip : "dhcp", ...(fixed && gateway ? { gateway } : {}) }),
    };
  }
  const wasFixed = before.address === "fixed";
  return {
    ...(bridge !== before.bridge ? { bridge } : {}), ...(vlan !== before.vlan ? { vlan: vlan || "none" } : {}), ...(firewall !== before.firewall ? { firewall: String(Boolean(firewall)) } : {}),
    ...(vm ? (model !== before.model ? { model } : {}) : fixed ? {
      ...(!wasFixed || ip !== before.ip ? { ip } : {}), ...(gateway && (!wasFixed || gateway !== before.gateway) ? { gateway } : {}),
    } : address !== before.address ? { ip: "dhcp" } : {}),
  };
}
