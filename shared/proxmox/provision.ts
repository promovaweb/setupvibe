/**
 * Images, bridges and the creation of Proxmox VMs and containers (spec 0094,
 * FR-001 to FR-004).
 *
 * `listImages` and `listBridges` read what a new guest needs. As in the other
 * writes, the plan checks the node, the storage, the id, the image and the
 * bridge without writing, and the run plans again inside the lock of the
 * connection before it sends anything.
 *
 * There is no password here, of a container or of a VM: it would go through an
 * argument, an operation and the context of an agent (DEC-002). Numbers come
 * as text, the way the options are typed, and are checked in one place.
 */
import { isIPv4 } from "node:net";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { withConnectionLock, type GuestActionOptions } from "./actions.ts";
import { requireStorage, sendCopyTask } from "./backups.ts";
import { checkTarget, GUEST_NAME_PATTERN, MAX_VMID, MIN_VMID, nextId } from "./lifecycle.ts";
import { currentStatus, flag, listGuests, listNodes, listStorage, num, read, text, type GuestStatus, type GuestType, type ProxmoxGuest, type ProxmoxNode, type ProxmoxStorage } from "./resources.ts";
import type { TaskRequest } from "./snapshots.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

/** Default time limit of a creation, which may unpack a template: 600 s. */
export const CREATE_TIMEOUT_MS = 600_000;

/* ------------------------------------------------------------------ Images */

export const IMAGE_KINDS = ["iso", "template"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

/**
 * With the disk images of spec 0104, the content `import`. Whoever reads the
 * images without naming the kinds gets only the first two, which are the ones
 * its schemas and texts know.
 */
export const ALL_IMAGE_KINDS = [...IMAGE_KINDS, "disk"] as const;
export type AnyImageKind = (typeof ALL_IMAGE_KINDS)[number];

/** Content type of each kind in Proxmox, and its name in the messages. */
export const IMAGE_CONTENT: Record<AnyImageKind, { content: "iso" | "vztmpl" | "import"; one: string; many: string }> = {
  iso: { content: "iso", one: "ISO", many: "ISOs" },
  template: { content: "vztmpl", one: "template", many: "container templates" },
  disk: { content: "import", one: "disk image", many: "disk images" },
};

/** Disk images that become the disk of a VM, with the case Proxmox asks for. An OVA has a whole VM in it and stays out. */
export const DISK_IMAGE_FILE = /.\.(qcow2|raw|vmdk)$/;

export interface ProxmoxImage<K extends AnyImageKind = ImageKind> {
  /** `storage:iso/file`, `storage:vztmpl/file` or `storage:import/file`: what a creation takes. */
  volume: string;
  /** File name. */
  name: string;
  kind: K;
  /** Only on a disk image: `qcow2`, `raw` or `vmdk`. */
  format?: string;
  storage: string;
  /** Node it was read from; a shared storage is read from one node only. */
  node: string;
  sizeBytes: number | null;
}

export interface ImageFilter<K extends AnyImageKind = ImageKind> {
  kind?: K;
  /** Kinds to read when `kind` is omitted; ISOs and container templates by default. */
  kinds?: readonly K[];
  storage?: string;
  node?: string;
}

const contentSchema = z.array(z.object({ volid: z.string(), size: num, format: text }));

export const offlineError = (node: string) => new ProxmoxError("unreachable", `Node ${node} is offline.`, { node });
export const unknownNode = (node: string, nodes: ProxmoxNode[]) => new ProxmoxError("not-found", `No node "${node}". Existing: ${nodes.map((n) => n.name).join(", ")}.`, { node });

/** Active storages of the online nodes that take one of the contents, a shared one only once. */
async function placesOf(transport: ProxmoxTransport, { storage: name, node }: { storage?: string; node?: string }, contents: readonly string[], what: string) {
  const [all, nodes] = await Promise.all([
    listStorage(transport),
    // Only names the nodes and leaves the offline ones out: without the list, the state of each storage decides.
    listNodes(transport).catch((): ProxmoxNode[] => []),
  ]);
  const offline = new Set(nodes.filter((n) => n.status === "offline").map((n) => n.name));
  if (node !== undefined && nodes.length && !nodes.some((n) => n.name === node)) throw unknownNode(node, nodes);
  if (node !== undefined && offline.has(node)) throw offlineError(node);

  const takes = (content: string[]) => contents.some((c) => content.includes(c));
  const here = all.filter((s) => node === undefined || s.node === node);
  const named = here.filter((s) => name === undefined || s.name === name);
  const taking = named.filter((s) => takes(s.content));
  const active = taking.filter((s) => s.active && !offline.has(s.node));
  if (name !== undefined) {
    const where = node === undefined ? "" : ` on node ${node}`;
    const usable = [...new Set(here.filter((s) => takes(s.content)).map((s) => s.name))].sort().join(", ") || "none";
    if (!named.length) throw new ProxmoxError("not-found", `No storage "${name}"${where}. For ${what}: ${usable}.`, { storage: name });
    if (!taking.length) throw error.usage(`Storage "${name}" does not take ${what}. The ones that do${where}: ${usable}.`, { option: "--storage" });
    if (!active.length) throw new ProxmoxError("unreachable", `Storage "${name}" is not active${where || " on any online node"}.`, { storage: name });
  }
  return {
    places: active.filter((s, i) => !s.shared || active.findIndex((o) => o.shared && o.name === s.name) === i),
    /** Whether any storage is configured for it, also one that is not active. */
    configured: taking.length > 0, offlineNodes: node === undefined ? [...offline].sort() : [],
  };
}

/** Images of the active storage, by kind and name: ISOs and container templates, unless other kinds are asked for. */
export async function listImages<K extends AnyImageKind = ImageKind>(transport: ProxmoxTransport, filter: ImageFilter<K> = {}): Promise<Array<ProxmoxImage<K>>> {
  const kinds: readonly K[] = filter.kind ? [filter.kind] : (filter.kinds ?? (IMAGE_KINDS as readonly AnyImageKind[] as readonly K[]));
  const { places } = await placesOf(transport, filter, kinds.map((k) => IMAGE_CONTENT[k].content), kinds.map((k) => IMAGE_CONTENT[k].many).join(" or "));
  const found = await Promise.all(places.flatMap((s) => kinds.filter((k) => s.content.includes(IMAGE_CONTENT[k].content)).map(async (kind) => {
    const rows = await read(transport, contentSchema, `/nodes/${s.node}/storage/${s.name}/content`, { content: IMAGE_CONTENT[kind].content });
    return rows.flatMap((r): Array<ProxmoxImage<K>> => {
      const image = { volume: r.volid, name: r.volid.replace(/^[^:]*:(?:iso|vztmpl|import)\//, ""), kind, storage: s.name, node: s.node, sizeBytes: r.size };
      if (kind !== "disk") return [image];
      const format = image.name.match(DISK_IMAGE_FILE)?.[1];
      return format ? [{ ...image, format }] : [];
    });
  })));
  return found.flat().sort((a, b) => a.kind.localeCompare(b.kind, "en") || a.name.localeCompare(b.name, "en", { numeric: true }) || a.node.localeCompare(b.node, "en", { numeric: true }));
}

/** Contents that `requireStorage` does not know. */
const FILE_CONTENT_TEXT = { import: "disk images", snippets: "snippets" } as const;

/** `requireStorage` for any content of files. */
export function requireContent(storages: ProxmoxStorage[], node: string, name: string, content: "iso" | "vztmpl" | "images" | keyof typeof FILE_CONTENT_TEXT): ProxmoxStorage {
  if (content !== "import" && content !== "snippets") return requireStorage(storages, node, name, content);
  const here = storages.filter((s) => s.node === node);
  const found = here.find((s) => s.name === name);
  const what = FILE_CONTENT_TEXT[content];
  const usable = here.filter((s) => s.content.includes(content)).map((s) => s.name).join(", ") || "none";
  if (!found) throw new ProxmoxError("not-found", `No storage "${name}" on node ${node}. For ${what}: ${usable}.`, { storage: name, node });
  if (!found.content.includes(content)) throw error.usage(`Storage "${name}" does not take ${what}. On node ${node}: ${usable}. Turn it on in a storage of files with the content ${content}: proxmox storage set <storage> --content <contents>`, { option: "--storage" });
  if (!found.active) throw new ProxmoxError("unreachable", `Storage "${name}" is not active on node ${node}.`, { storage: name, node });
  return found;
}

/* ---------------------------------------------------------------- Snippets */

/** A file of the content `snippets` (spec 0104). */
export interface SnippetFile {
  /** `storage:snippets/file`. */
  volume: string;
  name: string;
  storage: string;
  /** Node it was read from; a shared storage is read from one node only. */
  node: string;
  sizeBytes: number | null;
}

export interface SnippetFiles {
  files: SnippetFile[];
  /** False when no storage is set to take snippets. */
  configured: boolean;
  offlineNodes: string[];
}

/** Snippets of the active storage, by name. Proxmox leaves out, without a refusal, the ones a token may not see. */
export async function listSnippetFiles(transport: ProxmoxTransport, filter: { storage?: string; node?: string } = {}): Promise<SnippetFiles> {
  const { places, ...rest } = await placesOf(transport, filter, ["snippets"], "snippets");
  const found = await Promise.all(places.map(async (s) => {
    const rows = await read(transport, contentSchema, `/nodes/${s.node}/storage/${s.name}/content`, { content: "snippets" });
    return rows.map((r): SnippetFile => ({ volume: r.volid, name: r.volid.replace(/^[^:]*:snippets\//, ""), storage: s.name, node: s.node, sizeBytes: r.size }));
  }));
  return { ...rest, files: found.flat().sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }) || a.node.localeCompare(b.node, "en", { numeric: true })) };
}

/** What Proxmox does with the snippets of a token without the privilege, for an empty list. */
export const HIDDEN_SNIPPETS = "An API token only sees snippets with the privilege Datastore.Allocate on the storage.";

/* ----------------------------------------------------------------- Bridges */

export interface ProxmoxBridge {
  name: string;
  node: string;
  active: boolean;
  /** With the mask when Proxmox sends it. */
  address: string | null;
  comment: string | null;
}

export interface BridgeList {
  bridges: ProxmoxBridge[];
  /** Nodes that were not read because they are not online. */
  offlineNodes: string[];
}

const bridgesSchema = z.array(z.object({ iface: z.string(), active: flag, cidr: text, address: text, comments: text }));

async function bridgesOf(transport: ProxmoxTransport, node: string): Promise<ProxmoxBridge[]> {
  const rows = await read(transport, bridgesSchema, `/nodes/${node}/network`, { type: "any_bridge" });
  return rows
    .map((b): ProxmoxBridge => ({ name: b.iface, node, active: b.active, address: b.cidr || b.address || null, comment: b.comments?.trim() || null }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** Bridges of one node, or of every node that is online. */
export async function listBridges(transport: ProxmoxTransport, { node }: { node?: string } = {}): Promise<BridgeList> {
  if (node !== undefined) {
    try {
      return { bridges: await bridgesOf(transport, node), offlineNodes: [] };
    } catch (e) {
      // Proxmox answers an unknown node with a failed name lookup: the list of nodes gives the cause.
      const nodes = await listNodes(transport).catch((): ProxmoxNode[] => []);
      const known = nodes.find((n) => n.name === node);
      if (nodes.length && !known) throw unknownNode(node, nodes);
      if (known?.status === "offline") throw offlineError(node);
      throw e;
    }
  }
  const nodes = await listNodes(transport);
  const online = nodes.filter((n) => n.status === "online");
  const found = await Promise.all(online.map((n) => bridgesOf(transport, n.name)));
  return { bridges: found.flat(), offlineNodes: nodes.filter((n) => n.status !== "online").map((n) => n.name) };
}

/* -------------------------------------------------------------- Validation */

/** A whole number given as text in an option. */
export function wholeNumber(value: string, option: string, min: number, unit = ""): number {
  if (!/^(?:0|[1-9]\d{0,8})$/.test(value) || Number(value) < min) throw error.usage(`Invalid ${option} "${value}". Use a whole number${unit && ` of ${unit}`}, ${min} or more.`, { option });
  return Number(value);
}

/** Refuses a name that Proxmox or the guest system would not take. */
export function checkGuestName(name: string, option: string): void {
  if (name.length > 63 || !GUEST_NAME_PATTERN.test(name)) {
    throw error.usage(`Invalid ${option} "${name}". Use letters, digits, hyphens and dots, starting and ending with a letter or digit, up to 63 characters.`, { option });
  }
}

function required(value: string | undefined, option: string, what: string): string {
  if (!value?.trim()) throw error.usage(`Give ${what} with ${option}.`, { option });
  return value.trim();
}

/** Refuses an ISO or a template that the node cannot read. */
async function checkImage(transport: ProxmoxTransport, node: string, kind: ImageKind, volume: string): Promise<void> {
  const { content, one } = IMAGE_CONTENT[kind];
  const storage = volume.match(/^([^:/\s]+):./)?.[1];
  if (!storage) throw error.usage(`Invalid --${kind} "${volume}". Use a volume of the image list, storage:${content}/file.`, { option: `--${kind}` });
  if ((await listImages(transport, { kind, storage, node })).some((i) => i.volume === volume)) return;
  throw new ProxmoxError("not-found", `There is no ${one} "${volume}" on storage "${storage}" of node ${node}. See the ones that exist with the image list.`, { volume, storage, node });
}

export async function checkBridge(transport: ProxmoxTransport, node: string, bridge: string): Promise<void> {
  const { bridges } = await listBridges(transport, { node });
  if (!bridges.some((b) => b.name === bridge)) throw new ProxmoxError("not-found", `No bridge "${bridge}" on node ${node}. Existing: ${bridges.map((b) => b.name).join(", ") || "none"}.`, { bridge, node });
}

/* ---------------------------------------------------------------- Creation */

/** What a new VM and a new container have in common. */
export interface CreateOptions {
  connection: string;
  node?: string;
  name?: string;
  storage?: string;
  /** Whole GiB. */
  disk?: string;
  /** The next free id of the cluster when omitted. */
  vmid?: number;
  cores?: string;
  /** MiB. */
  memory?: string;
  /** `vmbr0` when omitted. */
  bridge?: string;
  onboot?: boolean;
  start?: boolean;
}

export interface GuestCreatePlan extends TaskRequest {
  connection: string;
  type: GuestType;
  vmid: number;
  name: string;
  cores: number;
  memoryMiB: number;
  storage: string;
  diskGiB: number;
  bridge: string;
  onBoot: boolean;
  start: boolean;
  warning: string | null;
}

export interface GuestCreateResult<P extends GuestCreatePlan> {
  plan: P;
  changed: true;
  upid: string;
  exitStatus: string;
  guest: { vmid: number; name: string; type: GuestType; node: string; status: GuestStatus };
}

interface CreateRules {
  type: GuestType;
  nameOption: string;
  image?: { kind: ImageKind; volume: string };
  cores: number;
  memoryMiB: number;
}

/** The common part of both plans, checked against the server; the id is chosen by `chooseId`, at the end. */
async function checkCreation(transport: ProxmoxTransport, request: CreateOptions, rules: CreateRules) {
  const { nameOption, image } = rules;
  const node = required(request.node, "--node", "the node of the new guest");
  const name = required(request.name, nameOption, "the name of the new guest");
  const storage = required(request.storage, "--storage", "the storage of the disk");
  const disk = required(request.disk, "--disk", "the size of the disk in GiB");
  const bridge = request.bridge?.trim() || "vmbr0";
  checkGuestName(name, nameOption);
  await checkTarget(transport, node);
  requireStorage(await listStorage(transport, { node }), node, storage, rules.type === "vm" ? "images" : "rootdir");
  const diskGiB = wholeNumber(disk, "--disk", 1, "GiB");
  await checkId(transport, request);
  if (image) await checkImage(transport, node, image.kind, image.volume);
  await checkBridge(transport, node, bridge);
  return {
    connection: request.connection, type: rules.type, node, name, storage, diskGiB, bridge,
    memoryMiB: request.memory === undefined ? rules.memoryMiB : wholeNumber(request.memory, "--memory", 16, "MiB"),
    cores: request.cores === undefined ? rules.cores : wholeNumber(request.cores, "--cores", 1),
    onBoot: request.onboot === true, start: request.start === true,
  };
}

export async function checkId(transport: ProxmoxTransport, { connection, vmid }: Pick<CreateOptions, "connection" | "vmid">): Promise<void> {
  if (vmid === undefined) return;
  if (!(Number.isInteger(vmid) && vmid >= MIN_VMID && vmid <= MAX_VMID)) throw error.usage(`Invalid --vmid "${vmid}". Use a number from ${MIN_VMID} to ${MAX_VMID}.`, { option: "--vmid" });
  if ((await listGuests(transport)).some((g) => g.vmid === vmid)) {
    throw error.usage(`The id ${vmid} is already in use on connection "${connection}". Choose another one, or leave --vmid out for the next free id.`, { option: "--vmid" });
  }
}

export const chooseId = async (transport: ProxmoxTransport, vmid: number | undefined): Promise<number> => vmid ?? (await nextId(transport).catch((e) => {
  // The message of the clone names its own option.
  throw e instanceof ProxmoxError ? new ProxmoxError(e.kind, e.message.replace("--newid", "--vmid"), e.details) : e;
}));

/** Plans inside the lock, creates the guest and reads its state. */
async function runCreation<P extends GuestCreatePlan>(transport: ProxmoxTransport, connection: string, makePlan: () => Promise<P>, options: GuestActionOptions): Promise<GuestCreateResult<P>> {
  const { timeoutMs = CREATE_TIMEOUT_MS } = options;
  return withConnectionLock(connection, async () => {
    const plan = await makePlan();
    const task = await sendCopyTask(transport, plan, "creation", { ...options, timeoutMs });
    const guest = { vmid: plan.vmid, name: plan.name, type: plan.type, node: plan.node };
    // The guest is created: a failure to read its state does not turn it into an error.
    const status = await currentStatus(transport, guest as ProxmoxGuest).catch((): GuestStatus => "unknown");
    return { plan, changed: true, ...task, guest: { ...guest, status } };
  });
}

/* ---------------------------------------------------------------------- VM */

export const VM_FIRMWARES = ["seabios", "ovmf"] as const;
export type VmFirmware = (typeof VM_FIRMWARES)[number];
export const OS_TYPES = ["other", "l24", "l26", "win7", "win8", "win10", "win11", "solaris"] as const;
export type OsType = (typeof OS_TYPES)[number];

export interface VmCreateRequest extends CreateOptions {
  /** Volume of the installation ISO. */
  iso?: string;
  ostype?: OsType;
  bios?: VmFirmware;
  /** Turn on the QEMU guest agent. */
  agent?: boolean;
  description?: string;
}

export interface VmCreatePlan extends GuestCreatePlan {
  iso: string | null;
  ostype: OsType;
  bios: VmFirmware;
  agent: boolean;
  description: string | null;
}

/** What the new VM would be. Never writes. */
export async function planVmCreate(transport: ProxmoxTransport, request: VmCreateRequest): Promise<VmCreatePlan> {
  const { ostype = "l26", bios = "seabios", agent = false } = request;
  const iso = request.iso?.trim() || null;
  const description = request.description?.trim() || null;
  const common = await checkCreation(transport, request, { type: "vm", nameOption: "--name", image: iso === null ? undefined : { kind: "iso", volume: iso }, cores: 2, memoryMiB: 2048 });
  const { node, name, storage, diskGiB, bridge, cores, memoryMiB, onBoot, start } = common;
  const vmid = await chooseId(transport, request.vmid);
  return {
    ...common, vmid, iso, ostype, bios, agent, description,
    warning: iso === null ? "The VM is created without installation media: choose an ISO with --iso to install a system." : null,
    method: "POST", path: `/nodes/${node}/qemu`,
    params: {
      vmid, name, cores, memory: memoryMiB, ostype, scsihw: "virtio-scsi-single", scsi0: `${storage}:${diskGiB}`,
      ...(iso === null ? {} : { ide2: `${iso},media=cdrom` }),
      net0: `virtio,bridge=${bridge}`, boot: iso === null ? "order=scsi0;net0" : "order=scsi0;ide2;net0",
      ...(bios === "ovmf" ? { bios, machine: "q35", efidisk0: `${storage}:1,efitype=4m,pre-enrolled-keys=1` } : {}),
      ...(agent ? { agent: 1 } : {}), ...(onBoot ? { onboot: 1 } : {}), ...(start ? { start: 1 } : {}),
      ...(description === null ? {} : { description }),
    },
  };
}

/** Creates a VM and returns it. */
export async function runVmCreate(transport: ProxmoxTransport, request: VmCreateRequest, options: GuestActionOptions = {}): Promise<GuestCreateResult<VmCreatePlan>> {
  return runCreation(transport, request.connection, () => planVmCreate(transport, request), options);
}

/* --------------------------------------------------------------- Container */

export interface CtCreateRequest extends CreateOptions {
  /** Volume of the container template. */
  template?: string;
  /** MiB. */
  swap?: string;
  /** `dhcp`, the default, or an IPv4 with its mask. */
  ip?: string;
  gateway?: string;
  /** One public key of root, in the OpenSSH format. */
  sshPublicKey?: string;
  privileged?: boolean;
  nesting?: boolean;
}

export interface CtCreatePlan extends GuestCreatePlan {
  template: string;
  swapMiB: number;
  ip: string;
  gateway: string | null;
  sshPublicKey: string | null;
  unprivileged: boolean;
  nesting: boolean;
}

export function checkAddress(ip: string, gateway: string | null): void {
  const [address = "", mask, ...rest] = ip.split("/");
  const cidr = isIPv4(address) && /^(?:[1-9]|[12]\d|3[0-2])$/.test(mask ?? "") && !rest.length;
  if (ip !== "dhcp" && !cidr) throw error.usage(`Invalid --ip "${ip}". Use dhcp or an IPv4 address with its mask, such as 192.168.1.50/24.`, { option: "--ip" });
  if (gateway === null) return;
  if (ip === "dhcp") throw error.usage("--gateway only goes with a fixed address in --ip: with dhcp, the network gives the gateway.", { option: "--gateway" });
  if (!isIPv4(gateway)) throw error.usage(`Invalid --gateway "${gateway}". Use an IPv4 address, such as 192.168.1.1.`, { option: "--gateway" });
}

/** Type and base64 body, which always starts with the length of the type, and an optional comment, in one line. */
export const PUBLIC_KEY_PATTERN = /^(?:ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9]+|sk-[a-z0-9-]+@openssh\.com) AAAA[A-Za-z0-9+/]+={0,3}(?:[ \t].*)?$/;

/** What the new container would be. Never writes. */
export async function planCtCreate(transport: ProxmoxTransport, request: CtCreateRequest): Promise<CtCreatePlan> {
  const template = required(request.template, "--template", "the container template");
  const common = await checkCreation(transport, request, { type: "lxc", nameOption: "--hostname", image: { kind: "template", volume: template }, cores: 1, memoryMiB: 512 });
  const { node, name, storage, diskGiB, bridge, cores, memoryMiB, onBoot, start } = common;
  const swapMiB = request.swap === undefined ? 512 : wholeNumber(request.swap, "--swap", 0, "MiB");
  const ip = request.ip?.trim() || "dhcp";
  const gateway = request.gateway?.trim() || null;
  checkAddress(ip, gateway);
  const sshPublicKey = request.sshPublicKey?.trim() || null;
  // The value is not repeated: someone may paste the private key here.
  if (sshPublicKey !== null && !PUBLIC_KEY_PATTERN.test(sshPublicKey)) throw error.usage("The value of --ssh-public-key is not a public key in the OpenSSH format, such as the line of ~/.ssh/id_ed25519.pub.", { option: "--ssh-public-key" });
  const unprivileged = request.privileged !== true;
  const nesting = request.nesting === true;
  const vmid = await chooseId(transport, request.vmid);
  return {
    ...common, vmid, template, swapMiB, ip, gateway, sshPublicKey, unprivileged, nesting,
    warning: [
      sshPublicKey === null ? "SetupVibe sets no password and there is no public key: the way in is the console of the node." : null,
      // Checked by Proxmox, not here: the local transport runs as root@pam and may do both.
      !unprivileged && nesting ? "Proxmox only lets root@pam itself create a privileged container with nesting: an API token is refused." : null,
      !unprivileged && !nesting ? "A privileged container asks for the privilege Sys.Modify on / in the API token." : null,
    ].filter((w) => w !== null).join(" ") || null,
    method: "POST", path: `/nodes/${node}/lxc`,
    params: {
      vmid, hostname: name, ostemplate: template, cores, memory: memoryMiB, swap: swapMiB, rootfs: `${storage}:${diskGiB}`,
      net0: `name=eth0,bridge=${bridge},ip=${ip}${gateway === null ? "" : `,gw=${gateway}`}`,
      unprivileged: unprivileged ? 1 : 0,
      ...(sshPublicKey === null ? {} : { "ssh-public-keys": sshPublicKey }),
      ...(nesting ? { features: "nesting=1" } : {}), ...(onBoot ? { onboot: 1 } : {}), ...(start ? { start: 1 } : {}),
    },
  };
}

/** Creates a container and returns it. */
export async function runCtCreate(transport: ProxmoxTransport, request: CtCreateRequest, options: GuestActionOptions = {}): Promise<GuestCreateResult<CtCreatePlan>> {
  return runCreation(transport, request.connection, () => planCtCreate(transport, request), options);
}
