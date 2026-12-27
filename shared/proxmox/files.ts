/**
 * Local files on the storage of Proxmox (spec 0104): upload of images,
 * templates made from a disk image and the snippets of cloud-init.
 *
 * An upload by the API is the multipart form of `upload`, sent in pieces. A
 * local connection has no such form, because `pvesh` takes no file: there the
 * file is copied into the folder of the content, on the node itself. The file may
 * also come as a stream, from a request to the service: it is read once, never
 * kept, and on a local connection it goes through the standard input of `dd`.
 *
 * The API neither reads nor writes a snippet, so its content only goes through
 * a local connection. A snippet may have a password in it: no plan, result,
 * message, argument or log has its content, and the read masks what
 * `maskSecrets` knows unless a person asks for all of it.
 *
 * As in the other writes, the plan never writes, and the run plans again inside
 * the lock of the connection. What exists or is in use can be planned, and
 * `requireOverwrite` and `requireSnippetForce` refuse the run.
 */
import { open, stat } from "node:fs/promises";
import { basename, resolve } from "node:path";
import { z } from "zod";
import { AppError, error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { waitForTask, withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { type InstantRequest } from "./backups.ts";
import { customPartsOf, maskSecrets, type CloudInitCustomPart } from "./cloudinit.ts";
import { CHECKSUM_ALGORITHMS, fileKind, followAnswer, IMAGE_FILENAME, IMAGE_TIMEOUT_MS, sendFollowed, templateMark, type ChecksumAlgorithm, type FollowedTask } from "./images.ts";
import { checkTarget } from "./lifecycle.ts";
import { checkBridge, checkGuestName, checkId, chooseId, CREATE_TIMEOUT_MS, DISK_IMAGE_FILE, HIDDEN_SNIPPETS, IMAGE_CONTENT, listImages, listSnippetFiles, requireContent, wholeNumber, type AnyImageKind, type SnippetFile } from "./provision.ts";
import { configSchema, guestPath, listGuests, listNodeAddresses, listStorage, num, read, text } from "./resources.ts";
import { clean, listStorages } from "./storage.ts";
import { ProxmoxError, type CommandInput, type ProxmoxTransport, type UploadSource } from "./transport.ts";

/** Largest snippet that Proxmox reads: 1 MiB. */
export const SNIPPET_MAX_BYTES = 1024 * 1024;

/** Contents that receive a local file. */
export const FILE_CONTENTS = ["iso", "vztmpl", "import", "snippets"] as const;
export type FileContent = (typeof FILE_CONTENTS)[number];

/** Types whose storage is a folder of the node; the others take no upload. */
const FOLDER_TYPES = ["dir", "nfs", "cifs", "cephfs", "glusterfs", "btrfs"];

/** Folder of each content inside the path of the storage, unless `content-dirs` says another. */
const FOLDERS: Record<FileContent, string> = { iso: "template/iso", vztmpl: "template/cache", import: "import", snippets: "snippets" };

/** Path of `local`, which Proxmox keeps the same on every node. */
const SYSTEM_PATH = "/var/lib/vz";

const mebibytes = (bytes: number) => `${Math.ceil((bytes / 1024 ** 2) * 10) / 10} MiB`;

/** Runs `work` with every message masked, and the privilege named when it is the one missing. */
async function guarded<T>(privilege: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (!(e instanceof ProxmoxError)) throw e;
    const details = Object.fromEntries(Object.entries(e.details).map(([key, value]) => [key, typeof value === "string" ? clean(value) : value]));
    const needs = e.kind === "forbidden" && !e.message.includes("This needs") ? ` This needs ${privilege}.` : "";
    throw new ProxmoxError(e.kind, `${clean(e.message)}${needs}`, details);
  }
}

/* ---------------------------------------------------------- Files and node */

interface LocalFile {
  /** Whole path. */
  path: string;
  name: string;
  source: UploadSource;
}

/** A file of this machine, checked and not read. */
async function openFile(raw: string | undefined, where: { argument: string } | { option: string }): Promise<LocalFile> {
  const given = raw?.trim();
  if (!given) throw error.usage("Give the file to send.", where);
  const path = resolve(given);
  try {
    const info = await stat(path);
    if (!info.isFile()) throw error.usage(`"${given}" is not a file.`, where);
    if (!info.size) throw error.usage(`The file "${given}" is empty.`, where);
    await (await open(path, "r")).close();
    return { path, name: basename(path), source: { size: info.size, stream: () => Bun.file(path).stream() } };
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw error.usage((e as { code?: string }).code === "ENOENT" ? `The file "${given}" does not exist on this machine.` : `The file "${given}" cannot be read: ${(e as Error).message}`, where);
  }
}

/** Extension of a disk image by its first bytes; one without a mark is `raw`. */
async function diskFormat(path: string): Promise<"qcow2" | "vmdk" | "raw"> {
  const file = await open(path, "r");
  try {
    const { buffer } = await file.read(Buffer.alloc(21), 0, 21, 0);
    if (buffer.subarray(0, 4).equals(Buffer.from([0x51, 0x46, 0x49, 0xfb]))) return "qcow2";
    return buffer.subarray(0, 4).toString("latin1") === "KDMV" || buffer.toString("latin1") === "# Disk DescriptorFile" ? "vmdk" : "raw";
  } finally {
    await file.close();
  }
}

/** Whether the connection runs on the node, where its files are. */
const isLocal = (transport: ProxmoxTransport) => transport.nodeCommand !== undefined;

/** Node of a local connection; refuses another one, whose files it does not reach. */
async function requireHere(transport: ProxmoxTransport, node: string | undefined): Promise<string> {
  const here = (await listNodeAddresses(transport)).find((n) => n.local)?.name;
  if (!here) throw new ProxmoxError("unexpected-response", "Proxmox did not tell which node this connection runs on.");
  if (node !== undefined && node !== here) throw error.usage(`This connection runs on node ${here} and only reaches the files of that node, not the ones of ${node}. Run SetupVibe on ${node} for them.`, { option: "--node" });
  return here;
}

const definitionSchema = z.object({ type: z.string(), path: text, "content-dirs": text });

/** Folder of a content on the node. */
async function folderOf(transport: ProxmoxTransport, storage: string, content: FileContent): Promise<string> {
  const definition = await read(transport, definitionSchema, `/storage/${storage}`);
  if (!definition.path) throw notFolder(storage, definition.type);
  const own = definition["content-dirs"]?.split(/[\s,;]+/).find((d) => d.startsWith(`${content}=`))?.slice(content.length + 1);
  return `${definition.path.replace(/\/+$/, "")}/${(own || FOLDERS[content]).replace(/^\/+|\/+$/g, "")}`;
}

const notFolder = (storage: string, type: string) => error.usage(`Storage "${storage}" (${type}) is not a folder of the node, so it takes no files from here.`, { option: "--storage" });

/** Puts a file in a folder of the node, under another name until `fill` made it whole. */
async function placeOnNode(transport: ProxmoxTransport, folder: string, name: string, timeoutMs: number, fill: (part: string) => Promise<void>): Promise<void> {
  const run = transport.nodeCommand!;
  const part = `${folder}/.setupvibe-${crypto.randomUUID()}.part`;
  await run(["mkdir", "-p", "--", folder]);
  try {
    await fill(part);
    await run(["mv", "-fT", "--", part, `${folder}/${name}`], { timeoutMs });
  } catch (e) {
    await run(["rm", "-f", "--", part]).catch(() => undefined);
    throw e;
  }
}

type FileMode = "0644" | "0600";

/** Copies a file of this machine. The system does it in pieces. */
const copyOnNode = (transport: ProxmoxTransport, source: string, folder: string, name: string, mode: FileMode, timeoutMs: number) =>
  placeOnNode(transport, folder, name, timeoutMs, async (part) => void (await transport.nodeCommand!(["install", "-m", mode, "--", source, part], { timeoutMs })));

/** Writes what comes in `input`, into a file that has its mode before it has any content. `check` refuses it before it takes its name. */
const writeOnNode = (transport: ProxmoxTransport, input: CommandInput, folder: string, name: string, mode: FileMode, timeoutMs: number, check?: () => void) =>
  placeOnNode(transport, folder, name, timeoutMs, async (part) => {
    await transport.nodeCommand!(["install", "-m", mode, "--", "/dev/null", part], { timeoutMs });
    await transport.nodeCommand!(["dd", `of=${part}`, "bs=1M", "iflag=fullblock", "status=none"], { timeoutMs, input });
    check?.();
  });

/** The stream of a source, that fails when it does not have its size and tells `onChunk` each piece. */
function measured(source: UploadSource, onChunk: (chunk: Uint8Array, sent: number) => void) {
  const state: { failure?: string } = {};
  const reader = source.stream().getReader();
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (value) sent += value.length;
        if (sent > source.size || (done && sent !== source.size)) throw new Error("it does not have the size that was told");
        if (done) return controller.close();
        onChunk(value, sent);
        controller.enqueue(value);
      } catch (e) {
        state.failure = e instanceof Error ? e.message : String(e);
        void reader.cancel().catch(() => undefined);
        controller.error(e);
      }
    },
    cancel: (reason) => reader.cancel(reason),
  }, { highWaterMark: 0 });
  return { stream, state };
}

/* ----------------------------------------------------------------- Targets */

export interface UploadTarget {
  node: string;
  storage: string;
  /** Type as Proxmox writes it. */
  type: string;
  /** What it takes, of `FILE_CONTENTS`. */
  contents: FileContent[];
  /** Whether it is a folder of the node; only these receive a file. */
  folderBased: boolean;
  active: boolean;
  availableBytes: number | null;
  totalBytes: number | null;
}

export interface UploadTargets {
  targets: UploadTarget[];
  offlineNodes: string[];
  nodesNotRead: string[];
}

/** Storages of each node that take files, with the free space. */
export async function listUploadTargets(transport: ProxmoxTransport, { node }: { node?: string } = {}): Promise<UploadTargets> {
  const { storages, offlineNodes, nodesNotRead } = await listStorages(transport, { node });
  const targets = storages.flatMap((s) => {
    const contents = FILE_CONTENTS.filter((c) => s.content.includes(c));
    if (!contents.length) return [];
    return s.usage.map((u): UploadTarget => ({ node: u.node, storage: s.name, type: s.rawType, contents, folderBased: FOLDER_TYPES.includes(s.rawType), active: u.active, availableBytes: u.available, totalBytes: u.total }));
  });
  return { targets: targets.sort((a, b) => a.node.localeCompare(b.node, "en", { numeric: true }) || a.storage.localeCompare(b.storage, "en", { numeric: true })), offlineNodes, nodesNotRead };
}

/* ------------------------------------------------------------------ Upload */

export interface ImageUploadRequest {
  connection: string;
  /** Path of the file on this machine. */
  file?: string;
  /** The file itself, when it is not on this machine: read once, by the run. It needs `filename`. */
  source?: UploadSource;
  node?: string;
  storage?: string;
  /** The name of the file when omitted. */
  filename?: string;
  /** From the extension when omitted; an `.img` is an ISO unless this says `disk`. */
  kind?: AnyImageKind;
  checksum?: string;
  checksumAlgorithm?: ChecksumAlgorithm;
  overwrite?: boolean;
}

export interface ImageUploadPlan {
  connection: string;
  node: string;
  storage: string;
  kind: AnyImageKind;
  /** Path of the file on this machine; null when it comes as a stream. */
  file: string | null;
  filename: string;
  /** Volume the file will have. */
  volume: string;
  sizeBytes: number;
  /** Free space of the storage; null when Proxmox does not tell. */
  availableBytes: number | null;
  /** The volume is there already. */
  exists: boolean;
  overwrite: boolean;
  checksum: string | null;
  checksumAlgorithm: ChecksumAlgorithm | null;
  /** Folder of the node the file is copied to, on a local connection; null by the API. */
  folder: string | null;
  warning: string | null;
  /** Empty on a local connection, which copies the file and sends no request. */
  runs: InstantRequest[];
}

export interface ImageUploadResult extends FollowedTask {
  plan: ImageUploadPlan;
  changed: true;
  volume: string;
}

export interface UploadRunOptions extends GuestActionOptions {
  /** Bytes sent so far, and the size of the file. The local copy of a file of this machine tells nothing. */
  onProgress?: (sent: number, total: number) => void;
  /** Cuts the upload. */
  signal?: AbortSignal;
}

const freeSchema = z.array(z.object({ storage: z.string(), avail: num }));

/** What the upload would send. Never writes. */
export async function planImageUpload(transport: ProxmoxTransport, request: ImageUploadRequest): Promise<ImageUploadPlan> {
  const { connection, overwrite = false, checksumAlgorithm: algorithm = null } = request;
  const node = request.node?.trim();
  const storage = request.storage?.trim();
  if (!node) throw error.usage("Give the node of the storage with --node.", { option: "--node" });
  if (!storage) throw error.usage("Give the storage of the image with --storage.", { option: "--storage" });
  const checksum = request.checksum?.trim() || null;
  if (checksum !== null && algorithm === null) throw error.usage(`--checksum needs --checksum-algorithm: ${CHECKSUM_ALGORITHMS.join(", ")}.`, { option: "--checksum-algorithm" });
  if (checksum === null && algorithm !== null) throw error.usage("--checksum-algorithm needs the value to compare in --checksum.", { option: "--checksum" });
  if (checksum !== null && !/^[0-9a-f]+$/i.test(checksum)) throw error.usage("Invalid --checksum: use only the hexadecimal digits of the checksum.", { option: "--checksum" });
  const asked = request.filename?.trim();
  if (request.source && !asked) throw error.usage("Give the name of the file with --filename.", { option: "--filename" });
  const { path, name, source } = request.source ? { path: null, name: "", source: request.source } : await openFile(request.file, { argument: "file" });

  let filename = asked ?? name;
  if (!IMAGE_FILENAME.test(filename)) {
    throw error.usage(asked === undefined
      ? `Proxmox does not take the name "${name}": give another one with --filename, with letters, digits, dots, hyphens and underscores.`
      : `Invalid --filename "${filename}". Use only letters, digits, dots, hyphens and underscores, up to 255.`, { option: "--filename" });
  }
  const { kind, renamed } = fileKind(filename, request.kind, asked === undefined ? "file" : "--filename");
  // Proxmox reads the format from the extension and takes no `.img` as a disk.
  if (renamed && path === null) throw error.usage(`Proxmox takes no .img as a disk image: give "${filename}" the extension of its format, .qcow2, .raw or .vmdk.`, { option: "--filename" });
  if (renamed && path !== null) filename = filename.replace(/\.img$/i, `.${await diskFormat(path)}`);
  const { content } = IMAGE_CONTENT[kind];

  return guarded("the privileges Datastore.AllocateTemplate and Datastore.Audit on the storage", async () => {
    if (isLocal(transport)) await requireHere(transport, node);
    await checkTarget(transport, node);
    const place = requireContent(await listStorage(transport, { node }), node, storage, content);
    if (!FOLDER_TYPES.includes(place.type)) throw notFolder(storage, place.type);
    const volume = `${storage}:${content}/${filename}`;
    const [images, free, folder] = await Promise.all([
      listImages(transport, { kind, storage, node }),
      read(transport, freeSchema, `/nodes/${node}/storage`),
      isLocal(transport) ? folderOf(transport, storage, content) : null,
    ]);
    const exists = images.some((i) => i.volume === volume);
    const availableBytes = free.find((s) => s.storage === storage)?.avail ?? null;
    if (availableBytes !== null && source.size > availableBytes) {
      throw error.usage(`There is not enough free space on storage "${storage}" of node ${node}: the file has ${mebibytes(source.size)} and there are ${mebibytes(availableBytes)}.`, { option: "--storage" });
    }
    return {
      connection, node, storage, kind, file: path, filename, volume, sizeBytes: source.size, availableBytes, exists, overwrite, checksum, checksumAlgorithm: algorithm, folder,
      warning: exists ? `${volume} already exists${overwrite ? " and is replaced" : ": the upload needs --overwrite"}.` : null,
      runs: folder === null ? [{ method: "POST", path: `/nodes/${node}/storage/${storage}/upload`, params: { content, ...(checksum === null || algorithm === null ? {} : { "checksum-algorithm": algorithm, checksum }), filename } }] : [],
    };
  });
}

/** Refuses to replace a file that nobody asked to replace. */
export function requireOverwrite({ exists, overwrite, volume, node }: Pick<ImageUploadPlan, "exists" | "overwrite" | "volume"> & { node: string }): void {
  if (exists && !overwrite) throw error.usage(`"${volume}" already exists on node ${node}. To replace it, pass --overwrite.`, { option: "--overwrite", volume });
}

/** Sends the file and follows the task of Proxmox, or copies it on the node. */
export async function runImageUpload(transport: ProxmoxTransport, request: ImageUploadRequest, options: UploadRunOptions = {}): Promise<ImageUploadResult> {
  const { timeoutMs = IMAGE_TIMEOUT_MS, onProgress, signal } = options;
  return withConnectionLock(request.connection, () => guarded("the privilege Datastore.AllocateTemplate on the storage", async () => {
    const plan = await planImageUpload(transport, request);
    requireOverwrite(plan);
    const source = request.source ?? (await openFile(plan.file ?? undefined, { argument: "file" })).source;
    const [sent] = plan.runs;
    if (sent) {
      if (!transport.upload) throw new ProxmoxError("unexpected-response", "This connection cannot send a file.");
      const { filename: _, ...fields } = sent.params;
      const answer = await transport.upload(sent.path, fields as Record<string, string>, plan.filename, source, { timeoutMs, onProgress, signal });
      return { plan, changed: true, volume: plan.volume, ...(await followAnswer(transport, answer, { ...options, timeoutMs })) };
    }
    const hash = plan.checksumAlgorithm === null ? null : new Bun.CryptoHasher(plan.checksumAlgorithm);
    const compare = () => {
      const got = hash?.digest("hex");
      if (got !== undefined && got !== plan.checksum?.toLowerCase()) throw error.usage(`The checksum of the file does not match: it has ${got}. Nothing was copied.`, { option: "--checksum" });
    };
    if (plan.file === null) {
      // It is read only once: the checksum is made on the way, and compared before the file takes its name.
      const { stream, state } = measured(source, (chunk, sent) => {
        hash?.update(chunk);
        onProgress?.(sent, source.size);
      });
      try {
        await writeOnNode(transport, stream, plan.folder!, plan.filename, "0644", timeoutMs, compare);
      } catch (e) {
        if (state.failure === undefined) throw e;
        throw new ProxmoxError("unexpected-response", `The upload of ${plan.filename} stopped, because the file could not be read to the end: ${state.failure}.`);
      }
      return { plan, changed: true, volume: plan.volume };
    }
    if (hash) for await (const chunk of source.stream()) hash.update(chunk);
    compare();
    await copyOnNode(transport, plan.file, plan.folder!, plan.filename, "0644", timeoutMs);
    return { plan, changed: true, volume: plan.volume };
  }));
}

/* ---------------------------------------------------------------- Template */

export interface ImageTemplateRequest {
  connection: string;
  /** Disk image, `storage:import/file`. */
  volume: string;
  vmid?: number;
  name?: string;
  /** The one of the image when omitted. */
  node?: string;
  /** Storage of the disk and of the cloud-init drive. */
  storage?: string;
  /** MiB. */
  memory?: string;
  cores?: string;
  bridge?: string;
  /** Whole GiB; the disk only grows. */
  diskSize?: string;
  /** True when omitted. */
  agent?: boolean;
  /** Convert it at the end; true when omitted. */
  template?: boolean;
}

export type TemplateStepId = "create" | "resize" | "template";

export interface TemplateStep {
  id: TemplateStepId;
  description: string;
}

export interface ImageTemplatePlan {
  connection: string;
  node: string;
  vmid: number;
  name: string;
  volume: string;
  storage: string;
  memoryMiB: number;
  cores: number;
  bridge: string;
  /** Size of the disk inside the image; null when Proxmox does not tell. */
  imageDiskBytes: number | null;
  /** Null keeps the size of the image. */
  diskGiB: number | null;
  agent: boolean;
  template: boolean;
  /** In the order of `runs`. */
  steps: TemplateStep[];
  warning: string | null;
  runs: InstantRequest[];
}

export interface TemplateStepResult extends TemplateStep, FollowedTask {
  state: "done" | "failed" | "not-run";
}

export interface ImageTemplateResult extends FollowedTask {
  plan: ImageTemplatePlan;
  changed: true;
  vmid: number;
  /** Whether it ended as a template. */
  template: boolean;
  steps: TemplateStepResult[];
  /** What stopped it after the VM was created, the commands that finish it and the one that deletes it; null when all went well. `finishNode` is the node where the `qm` commands of `finish` run, null without one. */
  failure: { step: TemplateStepId; message: string; finish: string[]; finishNode: string | null; remove: string } | null;
}

const infoSchema = z.object({ size: num });

/** What the new template would be, step by step. Never writes. */
export async function planImageTemplate(transport: ProxmoxTransport, request: ImageTemplateRequest): Promise<ImageTemplatePlan> {
  const { connection, volume, agent = true, template = true } = request;
  const asked = request.node?.trim() || undefined;
  const name = request.name?.trim();
  const storage = request.storage?.trim();
  const bridge = request.bridge?.trim() || "vmbr0";
  const [, source] = volume.match(/^([A-Za-z][\w.-]*):import\/[\w.+=-]+$/) ?? [];
  if (!source || !DISK_IMAGE_FILE.test(volume)) throw error.usage(`"${volume}" is not a disk image: use storage:import/file.qcow2, .raw or .vmdk, as shown by proxmox image list --kind disk.`, { argument: "volume" });
  if (!name) throw error.usage("Give the name of the template with --name.", { option: "--name" });
  if (!storage) throw error.usage("Give the storage of the disk with --storage.", { option: "--storage" });
  checkGuestName(name, "--name");
  const memoryMiB = request.memory === undefined ? 2048 : wholeNumber(request.memory, "--memory", 16, "MiB");
  const cores = request.cores === undefined ? 2 : wholeNumber(request.cores, "--cores", 1);
  const diskGiB = request.diskSize === undefined ? null : wholeNumber(request.diskSize, "--disk-size", 1, "GiB");

  return guarded("the privileges VM.Allocate and VM.Config.* on the VM, Datastore.AllocateSpace on both storages and SDN.Use on the bridge", async () => {
    const images = await listImages(transport, { kind: "disk", storage: source, node: asked });
    const found = images.filter((i) => i.volume === volume);
    const [image] = found;
    if (!image) throw new ProxmoxError("not-found", `There is no disk image "${volume}"${asked === undefined ? "" : ` on node ${asked}`}. Existing: ${images.map((i) => i.volume).join(", ") || "none"}.`, { volume });
    if (found.length > 1) throw error.usage(`The image "${volume}" exists on more than one node (${found.map((i) => i.node).join(", ")}): choose one with --node.`, { option: "--node" });
    const { node } = image;
    requireContent(await listStorage(transport, { node }), node, storage, "images");
    await checkId(transport, { connection, vmid: request.vmid });
    await checkBridge(transport, node, bridge);
    // Proxmox itself refuses to make a disk smaller, but only after the VM is created.
    const imageDiskBytes = await read(transport, infoSchema, `/nodes/${node}/storage/${source}/content/${volume}`).then((i) => i.size, (e) => {
      if (e instanceof ProxmoxError) return null;
      throw e;
    });
    const wanted = diskGiB === null ? null : diskGiB * 1024 ** 3;
    if (wanted !== null && imageDiskBytes !== null && wanted < imageDiskBytes) {
      throw error.usage(`Invalid --disk-size "${diskGiB}": the disk of the image already has ${Math.ceil((imageDiskBytes / 1024 ** 3) * 100) / 100} GiB, and it only grows.`, { option: "--disk-size" });
    }
    const vmid = await chooseId(transport, request.vmid);
    const path = `/nodes/${node}/qemu`;
    const steps: Array<TemplateStep & { run: InstantRequest }> = [{
      id: "create", description: `Create VM ${vmid} (${name}) with the disk of ${volume}`,
      run: {
        method: "POST", path,
        params: {
          vmid, name, memory: memoryMiB, cores, ostype: "l26", scsihw: "virtio-scsi-single", scsi0: `${storage}:0,import-from=${volume}`, ide2: `${storage}:cloudinit`,
          // The cloud images write to the serial port, and some do not start without one.
          serial0: "socket", vga: "serial0", boot: "order=scsi0", net0: `virtio,bridge=${bridge}`, ...(agent ? { agent: 1 } : {}), ...(template ? { description: templateMark(volume) } : {}),
        },
      },
    }];
    if (diskGiB !== null && wanted !== imageDiskBytes) steps.push({ id: "resize", description: `Grow the disk scsi0 to ${diskGiB} GiB`, run: { method: "PUT", path: `${path}/${vmid}/resize`, params: { disk: "scsi0", size: `${diskGiB}G` } } });
    if (template) steps.push({ id: "template", description: `Convert VM ${vmid} into a template`, run: { method: "POST", path: `${path}/${vmid}/template`, params: {} } });
    return {
      connection, node, vmid, name, volume, storage, memoryMiB, cores, bridge, imageDiskBytes, diskGiB, agent, template,
      steps: steps.map(({ id, description }) => ({ id, description })), runs: steps.map((s) => s.run),
      warning: template ? "A template does not start and cannot go back to being a VM: clone it to use it." : null,
    };
  });
}

/** Runs the steps in order and stops at the one that fails. Nothing is deleted. */
export async function runImageTemplate(transport: ProxmoxTransport, request: ImageTemplateRequest, options: GuestActionOptions = {}): Promise<ImageTemplateResult> {
  const { timeoutMs = CREATE_TIMEOUT_MS } = options;
  return withConnectionLock(request.connection, () => guarded("the privileges VM.Allocate and VM.Config.* on the VM, Datastore.AllocateSpace on both storages and SDN.Use on the bridge", async () => {
    const plan = await planImageTemplate(transport, request);
    const { vmid, connection, node } = plan;
    const steps = plan.steps.map((s): TemplateStepResult => ({ ...s, state: "not-run" }));
    let last: FollowedTask = {};
    for (const [i, step] of steps.entries()) {
      const { method, path, params } = plan.runs[i]!;
      try {
        last = await followAnswer(transport, await transport.request(method, path, params), { ...options, timeoutMs });
        Object.assign(step, last, { state: "done" });
      } catch (e) {
        if (!(e instanceof ProxmoxError)) throw e;
        if (step.id === "create") {
          const unsure = e.kind === "timeout" || e.kind === "task-failed" ? ` See whether VM ${vmid} was created before repeating it.` : "";
          throw new ProxmoxError(e.kind, `${e.message}${unsure}`, { ...e.details, vmid });
        }
        step.state = "failed";
        const command = (rest: string) => `${manifest.bin} ${manifest.edition} proxmox guest ${rest} --connection ${connection}`;
        const missing = steps.slice(i);
        const finish = missing.map((s) => (s.id === "resize" ? command(`resize ${vmid} --disk scsi0 --size ${plan.diskGiB}G --yes`) : `qm template ${vmid}`));
        const finishNode = missing.some((s) => s.id === "template") ? node : null;
        return { plan, changed: true, vmid, template: false, steps, ...last, failure: { step: step.id, message: clean(e.message), finish, finishNode, remove: command(`remove ${vmid} --confirm ${vmid}`) } };
      }
    }
    return { plan, changed: true, vmid, template: plan.template, steps, ...last, failure: null };
  }));
}

/* ---------------------------------------------------------------- Snippets */

export interface SnippetUse {
  vmid: number;
  name: string;
  node: string;
  /** Parts of `cicustom` that have it. */
  parts: CloudInitCustomPart[];
}

export interface ProxmoxSnippet extends SnippetFile {
  usedBy: SnippetUse[];
}

export interface SnippetList {
  snippets: ProxmoxSnippet[];
  /** False when no storage is set to take snippets. */
  configured: boolean;
  offlineNodes: string[];
  /** VMs whose configuration could not be read, so they may use one too. */
  unchecked: number[];
}

/** Adds to each snippet the VMs that have it in `cicustom`. */
async function withUsers(transport: ProxmoxTransport, files: SnippetFile[]): Promise<{ snippets: ProxmoxSnippet[]; unchecked: number[] }> {
  if (!files.length) return { snippets: [], unchecked: [] };
  const [guests, storages] = await Promise.all([listGuests(transport, { type: "vm" }), listStorage(transport)]);
  const read_ = await Promise.all(guests.map(async (guest) => ({ guest, config: await read(transport, configSchema, `${guestPath(guest)}/config`).catch(() => null) })));
  const snippets = files.map((file): ProxmoxSnippet => {
    // A storage that is not shared may have the same name on another node, with other files.
    const shared = storages.some((s) => s.name === file.storage && s.shared);
    return {
      ...file,
      usedBy: read_.flatMap(({ guest, config }) => {
        if (!config || (!shared && guest.node !== file.node)) return [];
        const parts = customPartsOf(config.cicustom).filter((p) => p.volume === file.volume).map((p) => p.part);
        return parts.length ? [{ vmid: guest.vmid, name: guest.name, node: guest.node, parts }] : [];
      }),
    };
  });
  return { snippets, unchecked: read_.filter((r) => !r.config).map((r) => r.guest.vmid) };
}

/** Snippets with the machines that use each one. */
export async function listSnippets(transport: ProxmoxTransport, filter: { storage?: string; node?: string } = {}): Promise<SnippetList> {
  return guarded("the privilege Datastore.Audit on the storage, and Datastore.Allocate to see its snippets", async () => {
    const { files, configured, offlineNodes } = await listSnippetFiles(transport, filter);
    return { ...(await withUsers(transport, files)), configured, offlineNodes };
  });
}

/** Command that turns the snippets on in a storage of files; null when there is none or it cannot be read. */
export async function snippetsHint(transport: ProxmoxTransport): Promise<string | null> {
  const storages = await listStorages(transport).then((l) => l.storages, () => []);
  const folder = storages.find((s) => s.editable && s.enabled && FOLDER_TYPES.includes(s.rawType));
  return folder ? `${manifest.bin} ${manifest.edition} proxmox storage set ${folder.name} --content ${[...folder.content.filter((c) => c !== "none"), "snippets"].join(",")}` : null;
}

/** Storage and name of the volume of a snippet. */
function snippetOf(volume: string): { storage: string; name: string } {
  const [, storage, name] = volume.match(/^([A-Za-z][\w.-]*):snippets\/([^/\s,]+)$/) ?? [];
  if (!storage || !name || name === "." || name === "..") throw error.usage(`"${volume}" is not a snippet: use storage:snippets/file, as shown by proxmox snippet list.`, { argument: "volume" });
  return { storage, name };
}

/** Where a snippet is on the node, as far as it is known without a request. */
export const pathHint = (storage: string, name: string) => (storage === "local" ? `${SYSTEM_PATH}/${FOLDERS.snippets}/${name}` : `<path of ${storage}>/${FOLDERS.snippets}/${name}`);

/** The named snippet of one node, or the ones that exist. */
async function requireSnippet(transport: ProxmoxTransport, volume: string, storage: string, node: string | undefined): Promise<SnippetFile> {
  const { files } = await listSnippetFiles(transport, { storage, node });
  const found = files.filter((f) => f.volume === volume);
  const [file] = found;
  if (!file) {
    const hidden = !files.length && !isLocal(transport) ? ` ${HIDDEN_SNIPPETS}` : "";
    throw new ProxmoxError("not-found", `There is no snippet "${volume}"${node === undefined ? "" : ` on node ${node}`}. Existing: ${files.map((f) => f.volume).join(", ") || "none"}.${hidden}`, { volume });
  }
  if (found.length > 1) throw error.usage(`The snippet "${volume}" exists on more than one node (${found.map((f) => f.node).join(", ")}): choose one with --node.`, { option: "--node" });
  return file;
}

export interface SnippetContent extends SnippetFile {
  /** Path on the node. */
  path: string;
  content: string;
  /** The passwords and private keys were taken out of the content. */
  masked: boolean;
}

const PRIVATE_KEY = /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY)-----[\s\S]*?(?:-----END \1-----|$)/g;

const HIDDEN_KEY = "(chave privada oculta)";
/** What the masked read leaves in the place of a password or of a private key. */
const MASK_LEFT = [HIDDEN_KEY, maskSecrets("password: x").split(": ")[1]!].map((text) => new RegExp(`:\\s*["']?${text.replace(/[()]/g, "\\$&")}`));
/** Only the blanks of the line: `\s` would cross the empty ones and take minutes in a file full of them. */
const KEY_LEFT = new RegExp(`^[ \\t]*(?:-[ \\t]*)?${HIDDEN_KEY.replace(/[()]/g, "\\$&")}`, "m");

/** A content that came from the masked read would put the mask in the place of the secret. */
function requireUnmasked(content: string, where: { argument: string } | { option: string }) {
  if (KEY_LEFT.test(content) || MASK_LEFT.some((mask) => mask.test(content))) throw error.usage("The content still has a hidden secret, as the masked read shows it. Write the true value in its place.", { ...where, reason: "masked" });
}

/** Content of a snippet, only on the node; `reveal` leaves the secrets in it. */
export async function readSnippet(transport: ProxmoxTransport, volume: string, { node, reveal = false }: { node?: string; reveal?: boolean } = {}): Promise<SnippetContent> {
  const { storage, name } = snippetOf(volume);
  if (!isLocal(transport)) {
    const path = pathHint(storage, name);
    throw error.usage(`The API of Proxmox does not give the content of a snippet. Read it on the node, in ${path}, or run SetupVibe there with a local connection.`, { argument: "volume", volume, path });
  }
  return guarded("the privilege Datastore.Allocate on the storage", async () => {
    const file = await requireSnippet(transport, volume, storage, await requireHere(transport, node?.trim() || undefined));
    if ((file.sizeBytes ?? 0) > SNIPPET_MAX_BYTES) throw error.usage(`The snippet "${volume}" has more than 1 MiB, which Proxmox does not read either.`, { argument: "volume", reason: "too-large" });
    const path = `${await folderOf(transport, storage, "snippets")}/${name}`;
    const content = await transport.nodeCommand!(["cat", "--", path]);
    return { ...file, path, content: reveal ? content : maskSecrets(content.replace(PRIVATE_KEY, HIDDEN_KEY)), masked: !reveal };
  });
}

export interface SnippetWriteRequest {
  connection: string;
  /** Name of the file on the storage. */
  name: string;
  storage?: string;
  node?: string;
  /** Path of the file with the content, on this machine. */
  from?: string;
  /** The content itself, instead of `from`. No plan, result, message or argument has it. */
  content?: string;
  overwrite?: boolean;
}

/** Everything about the write except the content. */
export interface SnippetWritePlan {
  connection: string;
  node: string;
  storage: string;
  name: string;
  volume: string;
  /** Path on the node. */
  path: string;
  /** Path of the file with the content; null when the content came with the request. */
  from: string | null;
  sizeBytes: number;
  exists: boolean;
  overwrite: boolean;
  usedBy: SnippetUse[];
  unchecked: number[];
  warning: string | null;
  /** Always empty: the file is copied on the node, without a request. */
  runs: InstantRequest[];
}

export interface SnippetWriteResult {
  plan: SnippetWritePlan;
  changed: true;
  volume: string;
}

export const usersText = (users: SnippetUse[]) => users.map((u) => `VM ${u.vmid} (${u.name}, ${u.parts.join(" and ")})`).join(", ");
const uncheckedText = (ids: number[]) => (ids.length ? [`SetupVibe could not read the configuration of VM ${ids.join(", ")}, which may use it too.`] : []);

/** Where the snippet would go and who uses it. Never writes, and never has the content. */
export async function planSnippetWrite(transport: ProxmoxTransport, request: SnippetWriteRequest): Promise<SnippetWritePlan> {
  const { connection, name, overwrite = false } = request;
  const storage = request.storage?.trim();
  if (!/^\w[\w.+=-]{0,254}$/.test(name)) throw error.usage(`Invalid name "${name}". Use a file name with letters, digits, dots, hyphens and underscores, without a folder.`, { argument: "name" });
  if (!/.\.(?:ya?ml|json)$/.test(name)) throw error.usage(`Invalid name "${name}": a snippet ends in .yaml, .yml or .json.`, { argument: "name" });
  if (!storage) throw error.usage("Give the storage of the snippet with --storage.", { option: "--storage" });
  if (!isLocal(transport)) {
    const path = pathHint(storage, name);
    throw error.usage(`The API of Proxmox does not take snippets. Write it on the node, in ${path}, or run SetupVibe there with a local connection.`, { argument: "name", path });
  }
  const { content } = request;
  if (content === "") throw error.usage("The content is empty.", { argument: "content" });
  if (content === undefined && !request.from?.trim()) throw error.usage("Give the file with the content in --from.", { option: "--from" });
  const file = content === undefined ? await openFile(request.from, { option: "--from" }) : null;
  const from = file?.path ?? null;
  const sizeBytes = file?.source.size ?? Buffer.byteLength(content!);
  if (sizeBytes > SNIPPET_MAX_BYTES) throw error.usage(`The ${file ? "file" : "content"} has ${mebibytes(sizeBytes)}: Proxmox reads a snippet of up to 1 MiB.`, { ...(file ? { option: "--from" } : { argument: "content" }), reason: "too-large" });
  requireUnmasked(content ?? await Bun.file(from!).text(), file ? { option: "--from" } : { argument: "content" });

  return guarded("the privilege Datastore.Allocate on the storage", async () => {
    const node = await requireHere(transport, request.node?.trim() || undefined);
    const place = requireContent(await listStorage(transport, { node }), node, storage, "snippets");
    if (!FOLDER_TYPES.includes(place.type)) throw notFolder(storage, place.type);
    const volume = `${storage}:snippets/${name}`;
    const present = (await listSnippetFiles(transport, { storage, node })).files.filter((f) => f.volume === volume);
    const { snippets, unchecked } = await withUsers(transport, present);
    const usedBy = snippets[0]?.usedBy ?? [];
    const exists = present.length > 0;
    return {
      connection, node, storage, name, volume, path: `${await folderOf(transport, storage, "snippets")}/${name}`, from, sizeBytes, exists, overwrite, usedBy, unchecked,
      warning: [
        ...(exists ? [`${volume} already exists${overwrite ? " and is replaced" : ": the write needs --overwrite"}.`] : []),
        ...(usedBy.length ? [`In use by ${usersText(usedBy)}: the new content goes to a machine when its cloud-init image is made again.`] : []),
        ...uncheckedText(unchecked),
      ].join(" ") || null,
      runs: [],
    };
  });
}

/** Copies the content into the folder of the snippets, readable only by root. */
export async function runSnippetWrite(transport: ProxmoxTransport, request: SnippetWriteRequest, { timeoutMs = 60_000 }: GuestActionOptions = {}): Promise<SnippetWriteResult> {
  return withConnectionLock(request.connection, () => guarded("the privilege Datastore.Allocate on the storage", async () => {
    const plan = await planSnippetWrite(transport, request);
    requireOverwrite(plan);
    const folder = plan.path.slice(0, -plan.name.length - 1);
    if (plan.from === null) await writeOnNode(transport, request.content!, folder, plan.name, "0600", timeoutMs);
    else await copyOnNode(transport, plan.from, folder, plan.name, "0600", timeoutMs);
    return { plan, changed: true, volume: plan.volume };
  }));
}

export interface SnippetRemovalRequest {
  connection: string;
  volume: string;
  /** Needed when the same volume exists on more than one node. */
  node?: string;
  /** Delete it even with a machine that uses it. */
  force?: boolean;
}

export interface SnippetRemovalPlan extends InstantRequest {
  connection: string;
  node: string;
  storage: string;
  volume: string;
  sizeBytes: number | null;
  usedBy: SnippetUse[];
  unchecked: number[];
  force: boolean;
  warning: string;
}

export interface SnippetRemovalResult extends FollowedTask {
  plan: SnippetRemovalPlan;
  changed: true;
  volume: string;
}

/** What the removal would delete. Never writes. Proxmox deletes a snippet by the API too. */
export async function planSnippetRemoval(transport: ProxmoxTransport, request: SnippetRemovalRequest): Promise<SnippetRemovalPlan> {
  const { connection, volume, force = false } = request;
  const { storage } = snippetOf(volume);
  return guarded("the privilege Datastore.Allocate on the storage", async () => {
    const file = await requireSnippet(transport, volume, storage, request.node?.trim() || undefined);
    const { snippets, unchecked } = await withUsers(transport, [file]);
    const { usedBy } = snippets[0]!;
    return {
      connection, node: file.node, storage, volume, sizeBytes: file.sizeBytes, usedBy, unchecked, force,
      warning: ["The snippet is deleted. This cannot be undone.", ...(usedBy.length ? [`In use by ${usersText(usedBy)}: without the file, Proxmox does not make their cloud-init image.`] : []), ...uncheckedText(unchecked)].join(" "),
      method: "DELETE", path: `/nodes/${file.node}/storage/${storage}/content/${volume}`, params: {},
    };
  });
}

/** Refuses to delete a snippet that a machine uses. */
export function requireSnippetForce({ volume, usedBy, force }: SnippetRemovalPlan): void {
  if (usedBy.length && !force) throw error.usage(`"${volume}" is in use by ${usersText(usedBy)}. Take it out of the machine first, or pass --force to delete it anyway.`, { option: "--force", usedBy: usedBy.map((u) => u.vmid) });
}

/** Deletes a snippet. */
export async function runSnippetRemoval(transport: ProxmoxTransport, request: SnippetRemovalRequest, options: GuestActionOptions = {}): Promise<SnippetRemovalResult> {
  return withConnectionLock(request.connection, () => guarded("the privilege Datastore.Allocate on the storage", async () => {
    const plan = await planSnippetRemoval(transport, request);
    requireSnippetForce(plan);
    return { plan, changed: true, volume: plan.volume, ...(await sendFollowed(transport, plan, options)) };
  }));
}
