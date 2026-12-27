/**
 * Catalog of container templates, download and removal of images (spec 0095,
 * FR-001 to FR-003).
 *
 * The node downloads the file, never SetupVibe: by URL, or by name from the
 * catalog that `pveam update` loads. As in the other writes, the plan checks
 * everything without writing and the run plans again inside the lock of the
 * connection. The typed confirmation of the removal belongs to the command.
 *
 * A URL may carry a password, so no message repeats the one it refuses.
 */
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { sendCopyTask, sendInstant, type InstantRequest } from "./backups.ts";
import { checkTarget } from "./lifecycle.ts";
import { ALL_IMAGE_KINDS, DISK_IMAGE_FILE, IMAGE_CONTENT, listImages, requireContent, type AnyImageKind, type ImageKind, type ProxmoxImage } from "./provision.ts";
import { configSchema, disksOf, flag, guestPath, listGuests, listNodes, listStorage, read, text } from "./resources.ts";
import type { TaskRequest } from "./snapshots.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

/** Default time limit of a download: 1800 s. */
export const IMAGE_TIMEOUT_MS = 1_800_000;

export const CHECKSUM_ALGORITHMS = ["md5", "sha1", "sha224", "sha256", "sha384", "sha512"] as const;
export type ChecksumAlgorithm = (typeof CHECKSUM_ALGORITHMS)[number];

/** Task of a write; empty when Proxmox answered without one. */
export interface FollowedTask {
  upid?: string;
  exitStatus?: string;
}

/** Sends one write and follows its task, when the answer brings one. */
export async function sendFollowed(transport: ProxmoxTransport, request: InstantRequest, options: GuestActionOptions = {}): Promise<FollowedTask> {
  if (request.method === "PUT") {
    await sendInstant(transport, request);
    return {};
  }
  let answer: unknown;
  try {
    answer = await transport.request(request.method, request.path, request.params);
  } catch (e) {
    if (!(e instanceof ProxmoxError) || e.kind !== "timeout") throw e;
    throw new ProxmoxError("timeout", `${e.message} The change may have been made: read it again before repeating it.`, e.details);
  }
  return followAnswer(transport, answer, options);
}

/** Follows the task of an answer, when it brings one. */
export async function followAnswer(transport: ProxmoxTransport, answer: unknown, options: GuestActionOptions = {}): Promise<FollowedTask> {
  if (typeof answer !== "string" || !answer.startsWith("UPID:")) return {};
  options.onTask?.(answer);
  return { upid: answer, exitStatus: await waitForTask(transport, answer, options) };
}

/* ----------------------------------------------------------------- Catalog */

export interface CatalogTemplate {
  /** File name: what a download takes. */
  template: string;
  package: string | null;
  version: string | null;
  section: string | null;
  os: string | null;
  headline: string | null;
  /** Volume, when the file already is on a storage of the node. */
  volume: string | null;
}

export interface CatalogFilter {
  /** The first node that is online when omitted. */
  node?: string;
  section?: string;
  /** Text of the name or of the headline. */
  search?: string;
}

export interface TemplateCatalog {
  /** Node the catalog was read from. */
  node: string;
  /** Size of the catalog before the filters; zero when the node never loaded it. */
  total: number;
  templates: CatalogTemplate[];
}

const catalogSchema = z.array(z.object({ template: z.string(), package: text, version: text, section: text, os: text, headline: text }));

/** Templates that Proxmox offers to a node, by section and name. */
export async function listCatalog(transport: ProxmoxTransport, filter: CatalogFilter = {}): Promise<TemplateCatalog> {
  let node = filter.node;
  if (node !== undefined) await checkTarget(transport, node);
  else node = (await listNodes(transport)).find((n) => n.status === "online")?.name;
  if (node === undefined) throw new ProxmoxError("unreachable", "No node is online to read the catalog from.");
  const [rows, images] = await Promise.all([
    read(transport, catalogSchema, `/nodes/${node}/aplinfo`),
    listImages(transport, { kind: "template", node }),
  ]);
  const section = filter.section?.trim().toLowerCase();
  const search = filter.search?.trim().toLowerCase();
  const templates = rows
    .filter((t) => !section || t.section?.toLowerCase() === section)
    .filter((t) => !search || `${t.template}\n${t.headline ?? ""}`.toLowerCase().includes(search))
    .map((t): CatalogTemplate => ({ ...t, volume: images.find((i) => i.name === t.template)?.volume ?? null }))
    .sort((a, b) => (a.section ?? "").localeCompare(b.section ?? "", "en") || a.template.localeCompare(b.template, "en", { numeric: true }));
  return { node, total: rows.length, templates };
}

/* ---------------------------------------------------------------- Download */

export interface ImageDownloadRequest {
  connection: string;
  node?: string;
  storage?: string;
  url?: string;
  /** Name of a template of the catalog, instead of a URL. */
  template?: string;
  /** The last part of the URL when omitted. */
  filename?: string;
  /** From the extension when omitted. */
  kind?: AnyImageKind;
  checksum?: string;
  checksumAlgorithm?: ChecksumAlgorithm;
}

export interface ImageDownloadPlan<K extends AnyImageKind = ImageKind> extends TaskRequest {
  connection: string;
  storage: string;
  kind: K;
  filename: string;
  /** Volume the file will have. */
  volume: string;
  /** Null on a template of the catalog. */
  url: string | null;
  /** Null on a download by URL. */
  template: string | null;
  checksum: string | null;
  checksumAlgorithm: ChecksumAlgorithm | null;
}

export interface ImageDownloadResult {
  plan: ImageDownloadPlan<AnyImageKind>;
  changed: true;
  upid: string;
  exitStatus: string;
  volume: string;
}

const EXTENSIONS: Array<[ImageKind, RegExp]> = [["iso", /.\.(?:iso|img)$/i], ["template", /.\.tar\.(?:gz|xz|zst)$/i]];

/** Name of a file that Proxmox takes. */
export const IMAGE_FILENAME = /^[\w.-]{1,255}$/;

/** Kind of an image by the extension of its file; undefined when it is neither an ISO nor a template. */
export const imageKindOf = (filename: string): ImageKind | undefined => EXTENSIONS.find(([, extension]) => extension.test(filename))?.[0];

const KIND_TEXT: Record<AnyImageKind, string> = { iso: "an ISO", template: "a container template", disk: "a disk image" };

/**
 * Kind of a file that goes to a storage, by its extension and by the kind that
 * was asked. An `.img` is an ISO unless it is asked as a disk, and then it needs
 * the name of its format, which Proxmox reads from the extension: `renamed`.
 */
export function fileKind(filename: string, asked: AnyImageKind | undefined, option: string): { kind: AnyImageKind; renamed: boolean } {
  if (asked === "disk" && /.\.img$/i.test(filename)) return { kind: "disk", renamed: true };
  const kind = DISK_IMAGE_FILE.test(filename) ? "disk" : imageKindOf(filename);
  if (!kind) throw error.usage(`"${filename}" is not an ISO (.iso, .img), a container template (.tar.gz, .tar.xz, .tar.zst) or a disk image (.qcow2, .raw, .vmdk).`, { option });
  if (asked !== undefined && asked !== kind) throw error.usage(`--kind ${asked} does not match the file "${filename}", which has the extension of ${KIND_TEXT[kind]}.`, { option: "--kind" });
  return { kind, renamed: false };
}

/** Last part of an address, which may not be a file name. */
export function urlFilename(url: URL): string {
  const last = url.pathname.split("/").pop()!;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

/** What a URL and its options ask for, checked without a request. */
function urlSource(request: ImageDownloadRequest) {
  const option = "--url";
  const raw = request.url!.trim();
  if (!/^https?:\/\//i.test(raw) || !URL.canParse(raw)) throw error.usage("Invalid --url: use a whole address that starts with http:// or https://.", { option });
  const url = new URL(raw);
  if (url.username || url.password) throw error.usage("The address in --url has a user or a password: Proxmox would keep it in the log of the task. Use an address that needs none.", { option });

  const { kind: asked, checksumAlgorithm: algorithm = null } = request;
  const checksum = request.checksum?.trim() || null;
  if (checksum !== null && algorithm === null) throw error.usage(`--checksum needs --checksum-algorithm: ${CHECKSUM_ALGORITHMS.join(", ")}.`, { option: "--checksum-algorithm" });
  if (checksum === null && algorithm !== null) throw error.usage("--checksum-algorithm needs the value to compare in --checksum.", { option: "--checksum" });

  let filename = request.filename?.trim();
  if (filename === undefined) {
    filename = urlFilename(url);
    if (!IMAGE_FILENAME.test(filename)) throw error.usage("The address in --url does not end in a file name that Proxmox takes: give one with --filename.", { option: "--filename" });
  } else if (!IMAGE_FILENAME.test(filename)) {
    throw error.usage(`Invalid --filename "${filename}". Use only letters, digits, dots, hyphens and underscores, up to 255.`, { option: "--filename" });
  }
  if (!DISK_IMAGE_FILE.test(filename) && !imageKindOf(filename)) throw error.usage(`"${filename}" is not an ISO (.iso, .img), a container template (.tar.gz, .tar.xz, .tar.zst) or a disk image (.qcow2, .raw, .vmdk). If the address does not end in the file name, give it with --filename.`, { option: "--filename" });
  const { kind, renamed } = fileKind(filename, asked, "--filename");
  if (renamed) throw error.usage(`Proxmox does not take "${filename}" as a disk image: give the name with the extension of its format in --filename, .qcow2, .raw or .vmdk. The .img of a cloud image is often a qcow2.`, { option: "--filename" });
  return { url: url.href, filename, kind, checksum, algorithm };
}

/** What the download would bring. Never writes. */
export async function planImageDownload(transport: ProxmoxTransport, request: ImageDownloadRequest): Promise<ImageDownloadPlan<AnyImageKind>> {
  const { connection } = request;
  const node = request.node?.trim();
  const storage = request.storage?.trim();
  const template = request.template?.trim() || null;
  const hasUrl = !!request.url?.trim();
  if (!node) throw error.usage("Give the node that downloads the image with --node.", { option: "--node" });
  if (!storage) throw error.usage("Give the storage of the image with --storage.", { option: "--storage" });
  if (hasUrl && template !== null) throw error.usage("Use --url or --template, not both.", { option: "--template" });
  if (!hasUrl && template === null) throw error.usage("Give what to download with --url or --template.", { option: "--url" });
  if (template !== null) {
    const extra = ([["--filename", request.filename], ["--kind", request.kind], ["--checksum", request.checksum], ["--checksum-algorithm", request.checksumAlgorithm]] as const).find(([, value]) => value !== undefined);
    if (extra) throw error.usage(`${extra[0]} only goes with --url: the catalog already has it.`, { option: extra[0] });
  }
  const source = template === null ? urlSource(request) : { url: null, filename: template, kind: "template" as const, checksum: null, algorithm: null };
  const { url, filename, kind, checksum, algorithm } = source;
  const { content, one } = IMAGE_CONTENT[kind];

  await checkTarget(transport, node);
  requireContent(await listStorage(transport, { node }), node, storage, content);
  if (template !== null && !(await listCatalog(transport, { node })).templates.some((t) => t.template === template)) {
    throw new ProxmoxError("not-found", `The template "${template}" is not in the catalog of node ${node}. See the ones that are with: proxmox image catalog --node ${node}`, { template, node });
  }
  const volume = `${storage}:${content}/${filename}`;
  if ((await listImages(transport, { kind, storage, node })).some((i) => i.volume === volume)) {
    throw error.usage(`The ${one} "${volume}" already exists on node ${node}. To download it again, delete it first with: proxmox image remove ${volume}`, { volume });
  }
  return {
    connection, node, storage, kind, filename, volume, url, template, checksum, checksumAlgorithm: algorithm,
    method: "POST",
    ...(url === null
      ? { path: `/nodes/${node}/aplinfo`, params: { storage, template: filename } }
      : { path: `/nodes/${node}/storage/${storage}/download-url`, params: { content, filename, url, ...(checksum === null || algorithm === null ? {} : { checksum, "checksum-algorithm": algorithm }) } }),
  };
}

/** Has the node download an image and returns its volume. */
export async function runImageDownload(transport: ProxmoxTransport, request: ImageDownloadRequest, options: GuestActionOptions = {}): Promise<ImageDownloadResult> {
  const { timeoutMs = IMAGE_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, async () => {
    // Planned again here: the same file may have arrived while this waited in the queue.
    const plan = await planImageDownload(transport, request);
    const task = await sendCopyTask(transport, plan, "download", { ...options, timeoutMs });
    return { plan, changed: true, ...task, volume: plan.volume };
  });
}

/* ----------------------------------------------------------------- Removal */

export interface ImageRemovalRequest {
  connection: string;
  volume: string;
  /** Needed when the same volume exists on more than one node. */
  node?: string;
}

export interface ImageRemovalPlan<K extends AnyImageKind = ImageKind> extends TaskRequest {
  connection: string;
  volume: string;
  kind: K;
  storage: string;
  sizeBytes: number | null;
  /** VMs whose CD drive has the ISO. */
  usedBy: number[];
  /** VMs whose configuration could not be read, so they may use it too. */
  unchecked: number[];
  /** Only on a disk image: templates that `image template` made from it, which have their own copy. */
  templates?: number[];
  warning: string;
}

export interface ImageRemovalResult extends FollowedTask {
  plan: ImageRemovalPlan<AnyImageKind>;
  changed: true;
  removed: true;
  volume: string;
}

/** Mark that `image template` leaves in the description of a template, for the removal to find what came from an image. */
export const templateMark = (volume: string) => `Template made by SetupVibe from the image ${volume}`;

/** VMs whose configuration has the image, as `uses` tells; the configuration of each one is read once. */
async function imageUsers(transport: ProxmoxTransport, image: ProxmoxImage<AnyImageKind>, uses: (config: Record<string, unknown>) => boolean): Promise<{ usedBy: number[]; unchecked: number[] }> {
  const [guests, storages] = await Promise.all([listGuests(transport, { type: "vm" }), listStorage(transport)]);
  const shared = storages.some((s) => s.name === image.storage && s.shared);
  // A storage that is not shared may have the same name on another node, with other files.
  const vms = guests.filter((g) => shared || g.node === image.node);
  const found = await Promise.all(vms.map(async (vm) => {
    const config = await read(transport, configSchema, `${guestPath(vm)}/config`).catch(() => null);
    return { vmid: vm.vmid, uses: config && uses(config) };
  }));
  return { usedBy: found.filter((f) => f.uses).map((f) => f.vmid), unchecked: found.filter((f) => f.uses === null).map((f) => f.vmid) };
}

/** What the removal would delete. Never writes. */
export async function planImageRemoval(transport: ProxmoxTransport, request: ImageRemovalRequest): Promise<ImageRemovalPlan<AnyImageKind>> {
  const { connection, volume } = request;
  const node = request.node?.trim() || undefined;
  const [, storage, content] = volume.match(/^([A-Za-z][\w.-]*):(iso|vztmpl|import)\/[^/\s]+$/) ?? [];
  if (!storage) throw error.usage(`"${volume}" is not an ISO or a container template, nor a disk image: this only deletes storage:iso/file, storage:vztmpl/file and storage:import/file. For a backup, use proxmox backup remove.`, { argument: "volume" });
  const kind = ALL_IMAGE_KINDS.find((k) => IMAGE_CONTENT[k].content === content)!;
  const present = await listImages(transport, { kind, storage, node });
  const found = present.filter((i) => i.volume === volume);
  const [image] = found;
  if (!image) throw new ProxmoxError("not-found", `There is no image "${volume}" on storage "${storage}"${node === undefined ? "" : ` on node ${node}`}.${kind === "disk" && present.length ? ` Existing: ${present.map((i) => i.volume).join(", ")}.` : ""} See the ones that exist with: proxmox image list`, { volume, storage });
  // The local storage has the same name on every node, so the volume alone may not tell which file it is.
  if (found.length > 1) throw error.usage(`The image "${volume}" exists on more than one node (${found.map((i) => i.node).join(", ")}): choose one with --node.`, { option: "--node" });

  const vms = (ids: number[]) => `VM ${ids.join(", ")}`;
  const target = { method: "DELETE" as const, path: `/nodes/${image.node}/storage/${storage}/content/${volume}`, params: {} };
  if (kind === "disk") {
    // A template has its own copy of the disk: this only tells what came from the file.
    const mark = templateMark(volume);
    const { usedBy: templates, unchecked } = await imageUsers(transport, image, (c) => flag.parse(c.template) && typeof c.description === "string" && c.description.split("\n").some((l) => l.trim() === mark));
    return {
      connection, volume, kind, storage, node: image.node, sizeBytes: image.sizeBytes, usedBy: [], unchecked, templates,
      warning: ["The image is deleted. This cannot be undone.", ...(templates.length ? [`Made from it: ${vms(templates)}, which have their own copy of the disk and do not depend on the file.`] : [])].join(" "),
      ...target,
    };
  }
  const { usedBy, unchecked } = kind === "iso" ? await imageUsers(transport, image, (c) => disksOf(c, "vm").some((d) => d.cdrom && d.source === volume)) : { usedBy: [], unchecked: [] };
  return {
    connection, volume, kind, storage, node: image.node, sizeBytes: image.sizeBytes, usedBy, unchecked,
    warning: [
      "The image is deleted. This cannot be undone.",
      ...(usedBy.length ? [`In use: ${vms(usedBy)} has it in the CD drive.`] : []),
      ...(unchecked.length ? [`SetupVibe could not read the configuration of ${vms(unchecked)}, which may use it too.`] : []),
    ].join(" "),
    ...target,
  };
}

/** Deletes an image. */
export async function runImageRemoval(transport: ProxmoxTransport, request: ImageRemovalRequest, options: GuestActionOptions = {}): Promise<ImageRemovalResult> {
  return withConnectionLock(request.connection, async () => {
    const plan = await planImageRemoval(transport, request);
    return { plan, changed: true, removed: true, volume: plan.volume, ...(await sendFollowed(transport, plan, options)) };
  });
}
