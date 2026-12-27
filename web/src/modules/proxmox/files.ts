/**
 * Rules of the files of Proxmox that need no screen (spec 0104): what an
 * image, a template and a file of cloud-init accept, where each one may go and
 * the requests. As in `model.ts`, they mirror the command, which has the last
 * word. The content of a file of cloud-init is never part of a request here.
 */
import { addWebMessages } from "../../i18n/web-messages.ts";
import type { OperationRequest, OperationView, ProxmoxCloudInit, ProxmoxCloudInitPart, ProxmoxFileContent, ProxmoxImage, ProxmoxImageTarget, ProxmoxSnippet, ProxmoxSnippetUse, ProxmoxStorage, ProxmoxUpload } from "../../lib/types.ts";
import { filesMessages } from "./files-messages.ts";
import { CHECKSUM_ALGORITHMS, validateCreate, createValues, planField } from "./model.ts";

addWebMessages(filesMessages);

type Translate = (key: string, values?: Record<string, string | number>) => string;
export type FileKind = ProxmoxImage["kind"];
export type FieldError = { key: string; values?: Record<string, string | number> };

/* ------------------------------------------------------------------ Upload */

export const FILE_KINDS = ["iso", "template", "disk"] as const satisfies readonly FileKind[];
export const FILE_CONTENT: Record<FileKind, ProxmoxFileContent> = { iso: "iso", template: "vztmpl", disk: "import" };
const EXTENSIONS: Record<FileKind, RegExp> = { iso: /.\.(?:iso|img)$/i, template: /.\.tar\.(?:gz|xz|zst)$/i, disk: /.\.(?:qcow2|raw|vmdk)$/i };
const FILE_NAME = /^[\w.-]{1,255}$/;

/** An `.img` may be an ISO or a disk, which only the person knows: the file is not read. */
export const isEither = (name: string) => /.\.img$/i.test(name);
export const kindOfUpload = (name: string): FileKind | undefined => (isEither(name) ? undefined : FILE_KINDS.find((kind) => EXTENSIONS[kind].test(name)));
export const isImageFile = (name: string) => FILE_KINDS.some((kind) => EXTENSIONS[kind].test(name));

/** The name on the storage: only what Proxmox takes, and never an `.img` for a disk. */
export function destinationName(name: string, kind: FileKind | ""): string {
  const clean = name.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\w.-]+/g, "-").replace(/-+(?=\.|$)/g, "").replace(/^-+/, "");
  return kind === "disk" ? clean.replace(/\.img$/i, ".qcow2") : clean;
}

/** Storages that receive a file of this content now. */
export const targetsOf = (targets: readonly ProxmoxImageTarget[], content: ProxmoxFileContent): ProxmoxImageTarget[] => targets.filter((entry) => entry.active && entry.folderBased && entry.contents.includes(content));
export const nodesOf = (targets: readonly Pick<ProxmoxImageTarget, "node">[]): string[] => [...new Set(targets.map((entry) => entry.node))];

export interface UploadValues {
  kind: FileKind | "";
  node: string;
  storage: string;
  filename: string;
  algorithm: (typeof CHECKSUM_ALGORITHMS)[number];
  checksum: string;
}
export type UploadErrors = Partial<Record<"file" | "kind" | "node" | "storage" | "filename" | "checksum", FieldError>>;

const DIGITS: Record<UploadValues["algorithm"], number> = { md5: 32, sha1: 40, sha224: 56, sha256: 64, sha384: 96, sha512: 128 };

export function validateUpload(file: Pick<File, "name" | "size"> | undefined, values: UploadValues, target: ProxmoxImageTarget | undefined, size: (bytes: number) => string): UploadErrors {
  const errors: UploadErrors = {};
  if (!file) return errors;
  if (!isImageFile(file.name)) return { file: { key: "pve.fl.e.extension" } };
  if (!file.size) return { file: { key: "pve.fl.e.empty" } };
  if (!FILE_NAME.test(values.filename)) errors.filename = { key: "pve.fl.e.name" };
  else if (values.kind && !EXTENSIONS[values.kind].test(values.filename)) errors.filename = { key: "pve.fl.e.nameKind" };
  if (target && target.availableBytes !== null && file.size > target.availableBytes) errors.storage = { key: "pve.fl.e.space", values: { size: size(file.size), free: size(target.availableBytes) } };
  const checksum = values.checksum.trim();
  const n = DIGITS[values.algorithm];
  if (checksum && !(checksum.length === n && /^[0-9a-f]+$/i.test(checksum))) errors.checksum = { key: "pve.fl.e.checksum", values: { algorithm: values.algorithm.toUpperCase().replace("SHA", "SHA-"), n } };
  return errors;
}

export function uploadOf(values: UploadValues & { kind: FileKind }): ProxmoxUpload {
  const checksum = values.checksum.trim();
  return { node: values.node, storage: values.storage, filename: values.filename, kind: values.kind, ...(checksum ? { checksum, checksum_algorithm: values.algorithm } : {}) };
}

/** The command a terminal would run for the same upload; the page sends the file by its own route. */
export const uploadCommand = (connection: string, name: string, upload: ProxmoxUpload): OperationRequest => ({
  command: ["proxmox", "image", "upload"],
  args: [`./${name}`],
  options: {
    connection, node: upload.node, storage: upload.storage, kind: upload.kind,
    ...(upload.filename === name ? {} : { filename: upload.filename }),
    ...(upload.checksum ? { checksum: upload.checksum, "checksum-algorithm": upload.checksum_algorithm! } : {}),
    ...(upload.overwrite ? { overwrite: true as const } : {}),
  },
  fixed: ["--yes"],
});

export interface ImageUse {
  /** VMs that have the ISO in the CD drive. */
  usedBy: number[];
  /** Templates made from the disk image, which have a disk of their own. */
  templates: number[];
  unchecked: number[];
}
const numbers = (value: unknown) => (Array.isArray(value) ? (value as number[]) : []);
/** Who uses an image, from the plan of its removal, which is the one that tells it. */
export const imageUse = (view: OperationView): ImageUse => ({ usedBy: numbers(planField(view, "usedBy")), templates: numbers(planField(view, "templates")), unchecked: numbers(planField(view, "unchecked")) });

/* ---------------------------------------------------------------- Template */

export interface TemplateValues {
  name: string;
  vmid: string;
  storage: string;
  memory: string;
  cores: string;
  bridge: string;
  /** In GiB; empty keeps the size of the image. */
  disk: string;
}

export const templateValues = (image: Pick<ProxmoxImage, "name">, storages: readonly string[]): TemplateValues => ({
  name: image.name.replace(EXTENSIONS.disk, (end) => end.slice(0, 1)).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 63),
  vmid: "", storage: storages.length === 1 ? storages[0]! : "", memory: "2048", cores: "2", bridge: "vmbr0", disk: "",
});

/** With the rules of the creation of a VM, but a disk may keep the size of the image. */
export function validateTemplate(values: TemplateValues, used: readonly number[]): Record<string, string> {
  return validateCreate("vm", { ...createValues("vm", "-"), ...values, disk: values.disk.trim() || "1" }, used);
}

export const templateRequest = (connection: string, image: Pick<ProxmoxImage, "volume" | "node">, values: TemplateValues): OperationRequest => ({
  command: ["proxmox", "image", "template"],
  args: [image.volume],
  options: {
    connection, node: image.node, name: values.name.trim(),
    ...(values.vmid.trim() ? { vmid: values.vmid.trim() } : {}),
    storage: values.storage, memory: values.memory.trim(), cores: values.cores.trim(), bridge: values.bridge,
    ...(values.disk.trim() ? { "disk-size": values.disk.trim() } : {}),
  },
  fixed: ["--yes"],
});

export type StepState = "done" | "failed" | "not-run";
export interface TemplateStep {
  id: string;
  description?: string;
  state?: StepState;
}
export interface TemplateResult {
  vmid?: number;
  steps?: TemplateStep[];
  /** Why it stopped in the middle, and the commands that finish it or take out what stayed. */
  failure?: { step: string; message: string; finish: string[]; /** Node where the qm commands of finish run. */ finishNode?: string | null; remove: string } | null;
}
export const templateResult = (view: OperationView | undefined): TemplateResult => (view?.result?.data as TemplateResult | null | undefined) ?? {};

/** A step in the language of the page; one it does not know is shown as it came. */
export function stepText(step: TemplateStep, plan: { vmid?: number; diskGiB?: number | null }, t: Translate): string {
  if (step.id === "create") return t("pve.fl.step.create", { vmid: plan.vmid ?? "" });
  if (step.id === "resize") return plan.diskGiB ? t("pve.fl.step.resize", { size: plan.diskGiB }) : t("pve.fl.step.resizePlain");
  return step.id === "template" ? t("pve.fl.step.template") : (step.description ?? step.id);
}

/* ------------------------------------------------------ Files of cloud-init */

export const snippetId = (connection: string, snippet: Pick<ProxmoxSnippet, "node" | "volume">) => `${connection}/${snippet.node}/${snippet.volume}`;

export const PARTS = ["user", "network", "meta", "vendor"] as const satisfies readonly ProxmoxCloudInitPart[];
export const PART_LABELS: Record<ProxmoxCloudInitPart, string> = { user: "pve.fl.ownUser", network: "pve.fl.ownNetwork", meta: "pve.fl.ownMeta", vendor: "pve.fl.ownVendor" };

export const machineName = ({ name, vmid }: Pick<ProxmoxSnippetUse, "name" | "vmid">) => (name ? `${name} (${vmid})` : String(vmid));
/** `usuário e fornecedor`. */
export function partsText(parts: readonly ProxmoxCloudInitPart[], t: Translate): string {
  const names = parts.map((part) => t(`pve.fl.part.${part}`));
  return names.length > 1 ? t("pve.fl.and", { first: names.slice(0, -1).join(", "), last: names.at(-1)! }) : (names[0] ?? "");
}

export const SNIPPET_LIMIT = 1024 ** 2;
const SNIPPET_NAME = /^\w[\w.+=-]{0,254}$/;
export const isSnippetName = (name: string) => SNIPPET_NAME.test(name) && /.\.(?:ya?ml|json)$/i.test(name);
export const contentSize = (content: string) => new TextEncoder().encode(content).length;

/** Lines whose value the service hid: saving them would put the mask in the place of the real value. */
export const maskedLines = (content: string): number[] => content.split("\n").flatMap((line, index) => (/\(oculta\)|\(chave privada oculta\)/.test(line) ? [index + 1] : []));

export function contentError(content: string): FieldError | undefined {
  if (!content.trim()) return { key: "pve.fl.e.content" };
  if (contentSize(content) > SNIPPET_LIMIT) return { key: "pve.fl.e.big" };
  const lines = maskedLines(content);
  return lines.length ? { key: "pve.fl.e.masked", values: { lines: lines.join(", ") } } : undefined;
}

/** The command a terminal would run for the same file, which reads the content from a file and not from an argument. */
export const snippetCommand = (connection: string, { name, storage, node }: Pick<ProxmoxSnippet, "name" | "storage" | "node">, overwrite: boolean): OperationRequest => ({
  command: ["proxmox", "snippet", "write"],
  args: [name],
  options: { connection, node, storage, from: `./${name}`, ...(overwrite ? { overwrite: true as const } : {}) },
  fixed: ["--yes"],
});

export const snippetRemoveRequest = (connection: string, { volume, node }: Pick<ProxmoxSnippet, "volume" | "node">, force: boolean): OperationRequest => ({
  command: ["proxmox", "snippet", "remove"],
  args: [volume],
  options: { connection, node, ...(force ? { force: true as const } : {}) },
  fixed: ["--yes"],
});

/** Turns the content of cloud-init on in the first folder storage of the server; undefined when it has none. */
export function enableSnippets(connection: string, storages: readonly ProxmoxStorage[]): OperationRequest | undefined {
  const folder = storages.find((entry) => entry.type === "dir");
  return folder && { command: ["proxmox", "storage", "set"], args: [folder.name], options: { content: [...new Set([...folder.content, "snippets"])].join(","), connection } };
}

/** The file of each part of a VM, or empty: from `customFiles` or, without it, from the text Proxmox keeps. */
export function customParts({ custom, customFiles }: Pick<ProxmoxCloudInit, "custom" | "customFiles">): Record<ProxmoxCloudInitPart, string> {
  const written = new Map((custom ?? "").split(",").map((entry) => [entry.slice(0, entry.indexOf("=")), entry.slice(entry.indexOf("=") + 1)]));
  return Object.fromEntries(PARTS.map((part) => [part, customFiles ? (customFiles[part]?.volume ?? "") : (written.get(part) ?? "")])) as Record<ProxmoxCloudInitPart, string>;
}
