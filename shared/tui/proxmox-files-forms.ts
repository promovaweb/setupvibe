/**
 * Forms of the files of Proxmox in the TUI (spec 0104, FR-008): the upload of
 * an image, the template made from a disk image and the file of cloud-init, with
 * the rules checked before the plan. The command checks everything again: these
 * only keep the form open on the field that has to change.
 *
 * No form reads a file. They take its path, and its name says what it is. The
 * content of a file of cloud-init has no field, because it may have a password.
 */
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { CHECKSUM_ALGORITHMS, fileKind, IMAGE_FILENAME } from "../proxmox/images.ts";
import type { UploadTarget } from "../proxmox/files.ts";
import { ALL_IMAGE_KINDS, DISK_IMAGE_FILE, IMAGE_CONTENT, type AnyImageKind } from "../proxmox/provision.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr } from "./i18n.ts";
import { isWhole, problem } from "./proxmox-create.ts";
import type { BridgesRead, ConnectionView } from "./proxmox-data.ts";
import type { AnyImage, FilesJob } from "./proxmox-files.ts";
import type { FormField, FormProblem, FormValues } from "./proxmox-form.ts";
import { checkNewId, guestStorages } from "./proxmox-lifecycle.ts";
import { clean } from "./virtual-details.ts";

/** A path as the shell would take it: `~/` is the folder of the person. */
const pathOf = (raw = "") => { const text = raw.trim(); return text === "~" || text.startsWith("~/") ? join(homedir(), text.slice(1)) : text; };
const byName = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
const none = () => [{ value: "", label: tr("px.bk.noStorage") }];

/* ---------------------------------------------------------------- Upload */

/** Name the file will have there: the one that was typed or its own. */
export const uploadName = ({ file, filename }: FormValues): string => filename?.trim() || (file?.trim() ? basename(pathOf(file)) : "");

/** Kind of the file, by the one that was asked and by its name; undefined when neither tells. */
function uploadKind(values: FormValues): AnyImageKind | undefined {
  const asked = (values.kind || undefined) as AnyImageKind | undefined;
  try {
    return fileKind(uploadName(values), asked, "file").kind;
  } catch {
    return undefined;
  }
}

const targetsOf = (targets: readonly UploadTarget[], node: string, kind: AnyImageKind | undefined) => targets.filter((t) => t.node === node && t.active && t.folderBased && (kind ? t.contents.includes(IMAGE_CONTENT[kind].content) : t.contents.some((content) => content !== "snippets"))).sort((a, b) => byName(a.storage, b.storage));
const nodesOf = (targets: readonly UploadTarget[]) => [...new Set(targets.map((t) => t.node))].sort(byName);
const noTarget = (node: string, kind: AnyImageKind | undefined) => tr("px.fl.noStorage", { node: clean(node), kind: kind ? tr(`px.im.group.${kind}`) : tr("px.fl.anyKind") });

export function uploadFields(targets: readonly UploadTarget[]): FormField[] {
  return [
    { id: "file", label: "px.fl.file", help: () => tr("px.fl.fileHelp"), maxLength: 4096 },
    { id: "node", label: "px.d.node", help: () => tr("px.fl.nodeHelp"), options: () => nodesOf(targets).map((name) => ({ value: name, label: clean(name) })) },
    {
      id: "kind", label: "px.d.type", help: (values) => { const kind = uploadKind(values); return kind ? tr("px.im.kindReads", { kind: tr(`px.im.kind.${kind}`) }) : tr("px.fl.kindHelp"); },
      options: () => [{ value: "", label: tr("px.im.kindAuto") }, ...ALL_IMAGE_KINDS.map((value) => ({ value, label: tr(`px.im.kind.${value}`) }))],
    },
    {
      id: "storage", label: "px.cl.storage",
      help: (values) => {
        const [kind, node] = [uploadKind(values), values.node ?? ""];
        const target = targetsOf(targets, node, kind).find((t) => t.storage === values.storage);
        return !target ? noTarget(node, kind) : target.availableBytes === null ? tr("px.im.storageHelp") : tr("px.fl.free", { size: formatBytes(target.availableBytes) });
      },
      options: (values) => { const found = targetsOf(targets, values.node ?? "", uploadKind(values)); return found.length ? found.map(({ storage }) => ({ value: storage, label: clean(storage) })) : none(); },
    },
    { id: "filename", label: "px.fl.filename", help: ({ file }) => (file?.trim() ? tr("px.im.filenameUses", { name: clean(uploadName({ file })) }) : tr("px.fl.filenameHelp")), maxLength: 255 },
    { id: "algorithm", label: "px.fl.verify", help: () => tr("px.fl.verifyHelp"), options: () => [{ value: "", label: tr("px.no") }, ...CHECKSUM_ALGORITHMS.map((value) => ({ value, label: value }))] },
    { id: "checksum", label: "px.fl.checksum", help: () => tr("px.fl.checksumHelp"), maxLength: 256, when: ({ algorithm }) => Boolean(algorithm) },
  ];
}

export function checkUpload(targets: readonly UploadTarget[], values: FormValues): FormProblem | undefined {
  const { file, node = "", storage, filename, algorithm, checksum = "" } = values;
  if (!file?.trim()) return problem("file", "px.fl.e.file");
  if (!IMAGE_FILENAME.test(uploadName(values))) return problem("filename", "px.fl.e.filename");
  const kind = uploadKind(values);
  if (!kind) return values.kind ? problem("kind", "px.fl.e.kind") : problem(filename ? "filename" : "file", "px.fl.e.extension");
  if (!storage || !targetsOf(targets, node, kind).some((t) => t.storage === storage)) return { field: "storage", message: noTarget(node, kind) };
  return algorithm && !/^[0-9a-f]+$/i.test(checksum.trim()) ? problem("checksum", "px.fl.e.checksum") : undefined;
}

export function uploadJob(connection: string, values: FormValues): FilesJob {
  const { file, node = "", storage = "", kind, filename, algorithm, checksum } = values;
  return {
    kind: "imageUpload", connection, name: uploadName(values), file: pathOf(file),
    options: { node, storage, ...(filename?.trim() ? { filename: filename.trim() } : {}), ...(kind ? { kind } : {}), ...(algorithm ? { "checksum-algorithm": algorithm, checksum: checksum!.trim() } : {}) },
  };
}

/* -------------------------------------------------------------- Template */

export interface TemplateForm {
  connection: string;
  image: AnyImage;
  view: ConnectionView | undefined;
  bridges: BridgesRead;
}

const NAME = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i;

/** The name of the file, as the name of a machine takes it. */
const suggested = (image: AnyImage) => image.name.replace(DISK_IMAGE_FILE, (end) => end[0]!).replace(/[^a-z0-9.-]+/gi, "-").replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, "").slice(0, 63).replace(/[^a-z0-9]+$/i, "");

export const templateValues = ({ image, bridges }: TemplateForm): FormValues => ({ name: suggested(image), vmid: "", memory: "2048", cores: "2", disk: "", bridge: bridges.bridges?.some((b) => b.name === "vmbr0") ? "vmbr0" : bridges.bridges?.[0]?.name ?? "" });

export function templateFields({ image, view, bridges }: TemplateForm): FormField[] {
  const storages = guestStorages(view, image.node, "vm");
  const names = (bridges.bridges ?? []).map((bridge) => bridge.name);
  return [
    { id: "name", label: "px.f.name", help: () => tr("px.cl.nameHelp"), maxLength: 63 },
    { id: "vmid", label: "px.cl.id", help: () => tr("px.cr.idHelp"), maxLength: 9 },
    { id: "storage", label: "px.cl.storage", help: () => tr(storages.length ? "px.fl.diskStorageHelp" : "px.e.crStorage"), options: () => (storages.length ? storages.map((name) => ({ value: name, label: clean(name) })) : none()) },
    { id: "memory", label: "px.cr.memory", help: () => tr("px.cr.memoryHelp"), maxLength: 9 },
    { id: "cores", label: "px.cr.cores", help: () => tr("px.cr.coresHelp"), maxLength: 9 },
    { id: "bridge", label: "px.cr.bridge", help: () => tr(names.length ? "px.cr.bridgeHelp" : bridges.failure ? "px.cr.bridgeFailed" : "px.cr.noBridge"), options: () => (names.length ? names.map((name) => ({ value: name, label: clean(name) })) : none()) },
    { id: "disk", label: "px.cr.disk", help: () => tr("px.fl.diskHelp"), maxLength: 9 },
  ];
}

export function checkTemplate({ view }: TemplateForm, values: FormValues): FormProblem | undefined {
  const { name = "", vmid = "", storage, memory, cores, bridge, disk } = values;
  if (name.length > 63 || !NAME.test(name)) return problem("name", "px.e.crName");
  const id = checkNewId(vmid, (view?.guests ?? []).map((guest) => guest.vmid));
  if (id) return { ...id, field: "vmid" };
  if (!storage) return problem("storage", "px.e.crStorage");
  if (!isWhole(memory, 16)) return problem("memory", "px.e.crMemory");
  if (!isWhole(cores, 1)) return problem("cores", "px.e.crCores");
  if (!bridge) return problem("bridge", "px.cr.noBridge");
  return disk && !isWhole(disk, 1) ? problem("disk", "px.fl.e.disk") : undefined;
}

export function templateJob({ connection, image }: TemplateForm, { name = "", vmid, storage = "", memory = "", cores = "", bridge = "", disk }: FormValues): FilesJob {
  return { kind: "imageTemplate", connection, name, image, options: { name, ...(vmid ? { vmid } : {}), storage, memory, cores, bridge, ...(disk ? { "disk-size": disk } : {}) } };
}

/* -------------------------------------------------------------- Snippets */

/** Storages that take a file of cloud-init. The command only writes on its own node. */
export const snippetStorages = (targets: readonly UploadTarget[]): string[] => [...new Set(targets.filter((t) => t.active && t.folderBased && t.contents.includes("snippets")).map((t) => t.storage))].sort(byName);

/** `item` is the file that gets another content, which keeps its name and its place. */
export function snippetFields(storages: readonly string[], item?: { name: string; storage: string }): FormField[] {
  const file: FormField = { id: "from", label: "px.fl.file", help: () => tr("px.fl.fromHelp"), maxLength: 4096 };
  if (item) return [file];
  return [
    { id: "name", label: "px.f.name", help: () => tr("px.fl.nameHelp"), maxLength: 255 },
    { id: "storage", label: "px.cl.storage", help: () => tr("px.fl.snippetStorageHelp"), options: () => (storages.length ? storages.map((name) => ({ value: name, label: clean(name) })) : none()) },
    file,
  ];
}

export function checkSnippet({ name = "", storage, from }: FormValues, item?: { name: string; storage: string }): FormProblem | undefined {
  if (!item && !/^\w[\w.+=-]{0,249}\.(?:ya?ml|json)$/.test(name.trim())) return problem("name", "px.fl.e.snippetName");
  if (!item && !storage) return problem("storage", "px.fl.off");
  return from?.trim() ? undefined : problem("from", "px.fl.e.file");
}

export const snippetJob = (connection: string, { name = "", storage = "", from }: FormValues, item?: { name: string; storage: string }): FilesJob => ({
  kind: "snippetWrite", connection, update: item !== undefined, name: item?.name ?? name.trim(), options: { storage: item?.storage ?? storage, from: pathOf(from) },
});
