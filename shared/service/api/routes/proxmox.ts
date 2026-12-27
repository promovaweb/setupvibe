/**
 * Proxmox routes of the API (spec 0090, FR-012, NFR-001 and NFR-002), only in
 * the editions with the `proxmox` capability.
 *
 * `GET /api/v1/proxmox` reads every connection in parallel: one that fails
 * brings its `error` and empty lists, and the others keep their data. The
 * guest detail answers the same data as `proxmox guest show --json`, and its
 * snapshots (spec 0091, FR-007) the same as `proxmox snapshot list --json`.
 * The backups of a connection (spec 0092, FR-006) are the ones of `proxmox
 * backup list --json`, and the backup jobs (spec 0093, FR-007) the ones of
 * `proxmox backup job list`, `job show` and `backup uncovered`. The images and
 * the bridges (spec 0094, FR-007) are the ones of `proxmox image list` and
 * `proxmox bridges`, and the catalog of container templates (spec 0095, FR-007)
 * the one of `proxmox image catalog`. The configuration that cloud-init gives to
 * a VM (spec 0097, FR-005) is the one of `proxmox guest cloudinit dump`, with
 * the password masked. The network of the nodes and one interface (spec 0099,
 * FR-004) are the ones of `proxmox network list` and `network show`.
 *
 * `POST /api/v1/proxmox/connections` is not an operation because it takes the
 * token secret in the body, and the operations are stored. It runs the same
 * validation and writes the same run log as `proxmox connection add`; the
 * secret goes only to the vault and no answer, message or log carries it. The
 * test, the removal, the power actions, the snapshot, backup and job actions, the
 * creation, the resources, the disks, the network cards, the media, the boot order, the cloud-init,
 * the network of the node, with what applies and discards its changes,
 * the download and removal of images, the clone, the migration and the guest removal go through
 * `POST /api/v1/operations` (shared/parity.ts).
 */
import { z } from "zod";
import { asAppError, logged, parseVmid } from "../../../commands/proxmox.ts";
import { EDITION_CAPABILITIES, type EditionId } from "../../../core/app/edition.ts";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode, exitCodeName } from "../../../core/app/exit-codes.ts";
import { getBackupJob, KEEP_RULES, listBackupJobs, listUncoveredGuests, type KeepRule } from "../../../proxmox/backup-jobs.ts";
import { CLOUDINIT_DUMP_TYPES, dumpCloudInit, type CloudInitDump, type CloudInitDumpType } from "../../../proxmox/cloudinit.ts";
import { CONSOLE_KINDS, CONSOLE_MODES, CONSOLE_REASONS } from "../../../proxmox/console.ts";
import { listBackups, type ProxmoxBackup } from "../../../proxmox/backups.ts";
import { addConnection, getConnection, listConnections, openTransport, planConnection, requireConnection, type ProxmoxConnection, type ProxmoxDeps } from "../../../proxmox/connections.ts";
import { BOOT_KINDS, getGuest, GUEST_STATUSES, GUEST_TYPES, listGuests, listNodes, listStorage, type ProxmoxGuest, type ProxmoxNode, type ProxmoxStorage } from "../../../proxmox/resources.ts";
import { getNetworkInterface, listNetwork, NETWORK_TYPES, type NetworkInterfaceDetail, type NetworkList, type NetworkType } from "../../../proxmox/network.ts";
import { IMAGE_KINDS, listBridges, listImages } from "../../../proxmox/provision.ts";
import { listCatalog } from "../../../proxmox/images.ts";
import { listSnapshots, type ProxmoxSnapshot } from "../../../proxmox/snapshots.ts";
import { ProxmoxError, type ProxmoxTransport } from "../../../proxmox/transport.ts";
import { readJson } from "../../router.ts";
import { ApiError, apiError } from "../errors.ts";
import type { ApiInput, ApiRoute, ApiRuntime } from "../runtime.ts";

/** Way to the servers, replaceable in tests; the database is the one of the service. */
export const proxmoxDeps: ProxmoxDeps = {};

const depsOf = (runtime: ApiRuntime): ProxmoxDeps => ({ db: runtime.db(), ...proxmoxDeps });

/** Largest body of the addition of a connection. */
const CONNECTION_BODY_LIMIT = 16 * 1024;

export interface ProxmoxConnectionView extends Pick<ProxmoxConnection, "name" | "mode" | "url" | "tokenId" | "tlsVerify" | "testedAt" | "version"> {
  nodes: ProxmoxNode[];
  guests: ProxmoxGuest[];
  storage: ProxmoxStorage[];
  error: { kind: string; message: string } | null;
}

/** `kind` of a Proxmox failure, or the name of the exit code (`credentials` without the secret in the vault). */
function failure(e: unknown): { kind: string; message: string } {
  if (e instanceof ProxmoxError) return { kind: e.kind, message: e.message };
  if (e instanceof AppError) return { kind: exitCodeName(e.code).toLowerCase(), message: e.message };
  throw e;
}

async function readConnection(connection: ProxmoxConnection, deps: ProxmoxDeps): Promise<ProxmoxConnectionView> {
  const { name, mode, url, tokenId, tlsVerify, testedAt, version } = connection;
  const view = { name, mode, url, tokenId, tlsVerify, testedAt, version };
  try {
    const transport = openTransport(connection, deps);
    const [nodes, guests, storage] = await Promise.all([listNodes(transport), listGuests(transport), listStorage(transport)]);
    return { ...view, nodes, guests, storage, error: null };
  } catch (e) {
    return { ...view, nodes: [], guests: [], storage: [], error: failure(e) };
  }
}

/** Every connection with its nodes, guests and storage, or its error. */
export async function proxmoxOverview(deps: ProxmoxDeps): Promise<{ connections: ProxmoxConnectionView[] }> {
  return { connections: await Promise.all(listConnections(deps).map((connection) => readConnection(connection, deps))) };
}

/** A server that is down takes up to 10 s per request, the idle limit of the HTTP server: the route waits for it. */
const waitForServer = ({ ctx }: ApiInput) => ctx.server?.timeout(ctx.request, 0);

/* -------------------------------------------------- Snapshots and backups */

/** The failures of the snapshot and backup routes: 404 with what is missing and 502 with the `kind` when the server fails. */
function readError(e: unknown): unknown {
  if (!(e instanceof ProxmoxError)) return e;
  const details = { kind: e.kind, ...e.details };
  if (e.kind === "not-found" && "vmid" in e.details) return new ApiError("guest_not_found", e.message, details, {}, 404);
  if (e.kind === "not-found" || e.kind === "forbidden" || e.kind === "permission") return asAppError(e);
  return new ApiError(e.kind, e.message, details, {}, 502);
}

/** The connection of the address, or 404 `connection_not_found`. */
function requireNamed({ params, runtime }: ApiInput): ProxmoxConnection {
  const name = params.connection ?? "";
  const connection = getConnection(name, depsOf(runtime));
  if (!connection) throw new ApiError("connection_not_found", `No Proxmox connection "${name}".`, { connection: name }, {}, 404);
  return connection;
}

async function readSnapshots(input: ApiInput): Promise<{ connection: string; vmid: number; snapshots: ProxmoxSnapshot[] }> {
  waitForServer(input);
  const vmid = parseVmid(input.params.vmid ?? "");
  const connection = requireNamed(input);
  try {
    return { connection: connection.name, vmid, snapshots: await listSnapshots(openTransport(connection, depsOf(input.runtime)), connection.name, vmid) };
  } catch (e) {
    throw readError(e);
  }
}

const backupsQuery = z.object({
  vmid: z.string().optional().describe("Only the backups of this VM or container."),
  storage: z.string().optional().describe("Only this storage."),
});

async function readBackups(input: ApiInput): Promise<{ connection: string; backups: ProxmoxBackup[] }> {
  waitForServer(input);
  const query = input.query as z.infer<typeof backupsQuery>;
  const connection = requireNamed(input);
  const filter = { vmid: query.vmid === undefined ? undefined : vmidFilter(query.vmid), storage: query.storage };
  try {
    return { connection: connection.name, backups: await listBackups(openTransport(connection, depsOf(input.runtime)), filter) };
  } catch (e) {
    throw readError(e);
  }
}

/** A read of one connection: its name and what `read` brings from its server. */
const connectionRead = <T extends object>(read: (transport: ProxmoxTransport, input: ApiInput) => Promise<T>) => async (input: ApiInput): Promise<{ connection: string } & T> => {
  waitForServer(input);
  const connection = requireNamed(input);
  try {
    return { connection: connection.name, ...(await read(openTransport(connection, depsOf(input.runtime)), input)) };
  } catch (e) {
    throw readError(e);
  }
};

const imagesQuery = z.object({
  kind: z.enum(IMAGE_KINDS).optional().describe("Only ISOs or only container templates."),
  storage: z.string().optional().describe("Only this storage."),
  node: z.string().optional().describe("Only what this node can use."),
});
const catalogQuery = z.object({
  node: z.string().optional().describe("Node to read the catalog from; the first one online by default."),
  section: z.string().optional().describe("Only this section, such as system or turnkeylinux."),
  search: z.string().optional().describe("Only the templates with this text in the name or headline."),
});
const bridgesQuery = z.object({ node: z.string().optional().describe("Only this node.") });

function vmidFilter(raw: string): number {
  try {
    return parseVmid(raw);
  } catch (e) {
    throw e instanceof AppError ? apiError("invalid_argument", e.message, { field: "vmid" }) : e;
  }
}

/** Strict: a field that does not exist here, such as a password, is refused. The handler checks the type, to answer `invalid_argument`. */
const dumpQuery = z.strictObject({ type: z.string().optional().meta({ enum: [...CLOUDINIT_DUMP_TYPES] }).describe("Part of the configuration; user by default.") });

async function readDump(input: ApiInput): Promise<{ connection: string; vmid: number } & CloudInitDump> {
  const { type = "user" } = input.query as z.infer<typeof dumpQuery>;
  if (!(CLOUDINIT_DUMP_TYPES as readonly string[]).includes(type)) throw apiError("invalid_argument", `type takes ${CLOUDINIT_DUMP_TYPES.join(", ")}.`, { field: "type" });
  const vmid = vmidFilter(input.params.vmid ?? "");
  return connectionRead(async (transport, { params }) => {
    try {
      return { vmid, ...(await dumpCloudInit(transport, params.connection!, vmid, type as CloudInitDumpType)) };
    } catch (e) {
      // A container has no cloud-init.
      throw e instanceof AppError && e.code === ExitCode.USAGE ? apiError("invalid_argument", e.message, { field: "vmid" }) : e;
    }
  })(input);
}

/** The handler checks the type, to answer `invalid_argument`. */
const networkQuery = z.strictObject({
  node: z.string().optional().describe("Only this node; without it, every node that is online."),
  type: z.string().optional().meta({ enum: [...NETWORK_TYPES] }).describe("Only the interfaces of this type; other is what is only read, such as Open vSwitch. The pending changes and the management interface stay whole."),
});
const interfaceQuery = z.strictObject({ node: z.string().optional().describe("Node of the interface; optional when the connection has only one.") });

async function readNetwork(input: ApiInput): Promise<{ connection: string } & NetworkList> {
  const { node, type } = input.query as z.infer<typeof networkQuery>;
  if (type !== undefined && !(NETWORK_TYPES as readonly string[]).includes(type)) throw apiError("invalid_argument", `type takes ${NETWORK_TYPES.join(", ")}.`, { field: "type" });
  return connectionRead((transport) => listNetwork(transport, { node, type: type as NetworkType | undefined }))(input);
}

const readInterface = connectionRead(async (transport, { params, query }): Promise<{ interface: NetworkInterfaceDetail }> => {
  try {
    return { interface: await getNetworkInterface(transport, (query as z.infer<typeof interfaceQuery>).node, params.iface ?? "") };
  } catch (e) {
    // Several nodes and none given.
    throw e instanceof AppError && e.code === ExitCode.USAGE ? apiError("invalid_argument", e.message, { field: "node" }) : e;
  }
});

/* --------------------------------------------------------------- Addition */

const connectionBody = z.strictObject({
  name: z.string().describe("Name of the connection: up to 32 lower-case letters, digits and hyphens."),
  mode: z.enum(["api", "local"]).describe("`api` reaches the server with a token; `local` runs pvesh on this machine, which must be a Proxmox node."),
  url: z.string().optional().describe("Address of the server, https://host[:port]; the default port is 8006. Only with `api`."),
  tokenId: z.string().optional().describe("API token identifier, user@realm!id, without the secret. Only with `api`."),
  tokenSecret: z.string().optional().meta({ writeOnly: true }).describe("Secret of the API token, kept only in the encrypted vault and never returned. Leave it out when the credential proxmox.<name> is already in the vault."),
  insecure: z.boolean().optional().describe("Do not check the TLS certificate, for a self-signed one."),
});

/** Field of the body for each `field` of the validation of the command. */
const BODY_FIELD: Record<string, string> = { name: "name", url: "url", "token-id": "tokenId", secret: "tokenSecret", local: "mode" };

const invalid = (field: string, message: string) => new ApiError("invalid_field", message, { field }, {}, 422);

/** The refusals of the command as 409 for a repeated name and 422 for an invalid field. */
function additionError(e: unknown): unknown {
  if (!(e instanceof AppError)) return e;
  if (e.details?.reason === "exists") return new ApiError("conflict", e.message, { field: "name" }, {}, 409);
  if (e.code === ExitCode.USAGE) return invalid(BODY_FIELD[String(e.details?.field)] ?? "body", e.message);
  // `local` on a machine without pvesh.
  if (e.code === ExitCode.NOT_FOUND) return invalid("mode", e.message);
  return e;
}

async function createConnection({ ctx, runtime }: ApiInput): Promise<{ connection: ProxmoxConnection }> {
  const parsed = connectionBody.safeParse(await readJson(ctx.request, CONNECTION_BODY_LIMIT));
  if (!parsed.success) {
    // Only the name of a known field goes back: a pasted value or key may be the secret.
    const field = String(parsed.error.issues[0]?.path[0] ?? "body");
    throw invalid(field, field === "body" ? "The body takes name, mode, url, tokenId, tokenSecret and insecure." : `Invalid or missing field: ${field}.`);
  }
  const { name, mode, url, tokenId, tokenSecret, insecure } = parsed.data;
  // Like stdin_secret of the operations: a secret in the body needs a signed-in session.
  if (tokenSecret !== undefined && (ctx.principal as { kind?: string } | undefined)?.kind !== "session") {
    throw apiError("session_required", "tokenSecret is accepted only from a signed-in session, not with the API key. With the key, store the credential proxmox.<name> first and leave tokenSecret out.", { field: "tokenSecret" });
  }
  const deps = depsOf(runtime);
  const input = { name, local: mode === "local", url, tokenId, secret: tokenSecret, insecure };
  try {
    planConnection(input, deps);
    const { value } = await logged({ json: false }, "connection add", name, () => addConnection(input, deps));
    return { connection: value };
  } catch (e) {
    throw additionError(e);
  }
}

/* ---------------------------------------------------------------- Schemas */

const count = z.number().nullable();
const word = z.string().nullable();
const usage = { cpu: count.describe("Used fraction of the CPU, 0 to 1."), cores: count, memUsedBytes: count, memTotalBytes: count, diskUsedBytes: count, diskTotalBytes: count, uptimeSeconds: count };
const consoleUrl = word.meta({ examples: ["https://pve.example.com:8006/?console=shell&xtermjs=1&node=pve1"] }).describe("Address in the web interface of Proxmox, which asks for its login; null when a local connection does not know the address of the node.");
const nodeSchema = z.object({
  name: z.string(), status: z.enum(["online", "offline", "unknown"]), ...usage,
  console: z.object({
    url: consoleUrl,
    command: z.string().meta({ examples: ["setupvibe proxmox node console pve1"] }).describe("Command that a person runs in a terminal to open the shell."),
    online: z.boolean().describe("Whether the shell can be opened now."),
  }).describe("Shell of the node: its address and its command. The API opens no session."),
});
const guestFields = { vmid: z.number(), name: z.string(), type: z.enum(GUEST_TYPES), node: z.string(), status: z.enum(GUEST_STATUSES), ...usage, tags: z.array(z.string()), template: z.boolean() };
const storageSchema = z.object({ name: z.string(), node: z.string(), type: z.string(), content: z.array(z.string()), usedBytes: count, totalBytes: count, active: z.boolean(), shared: z.boolean() });
const connectionFields = { name: z.string(), mode: z.enum(["api", "local"]), url: word, tokenId: word, tlsVerify: z.boolean(), testedAt: word, version: word };
const overviewSchema = z.object({
  connections: z.array(z.object({
    ...connectionFields,
    nodes: z.array(nodeSchema),
    guests: z.array(z.object(guestFields)),
    storage: z.array(storageSchema),
    error: z.object({ kind: z.string().describe("unauthorized, forbidden, tls, unreachable, timeout, not-found, unexpected-response, permission or credentials."), message: z.string() }).nullable().describe("Why this connection could not be read; its lists are then empty."),
  })),
});
const detailSchema = z.object({
  connection: z.string(),
  guest: z.object({
    ...guestFields,
    os: word,
    onBoot: z.boolean(),
    description: word,
    disks: z.array(z.object({ id: z.string(), source: z.string(), storage: word, sizeBytes: count, cdrom: z.boolean(), mountPoint: word })),
    bootDisk: word.describe("Disk a VM starts from, such as scsi0, which cannot be removed; null on a container or when it starts from something else."),
    bootOrder: z.array(z.string()).nullable().describe("Boot order of a VM, such as scsi0 and ide2; empty when Proxmox uses its default, null on a container."),
    bootDevices: z.array(z.object({
      id: z.string().describe("What the boot order takes, such as scsi0, net0, usb0 or hostpci0."),
      kind: z.enum(BOOT_KINDS),
      label: z.string().describe("Volume of a disk, media of a CD drive (`empty` without one), bridge of a card, or the USB or PCI device of the node."),
    })).describe("Devices that can be in the boot order of a VM; empty on a container."),
    unusedDisks: z.array(z.object({ id: z.string(), volume: z.string() })).describe("Detached disks whose volume is kept, such as unused0."),
    networks: z.array(z.object({ id: z.string(), name: word, model: word, mac: word, bridge: word, vlan: count, firewall: z.boolean(), ip: word, gateway: word, ip6: word })),
    cloudInit: z.object({
      drive: z.object({ id: z.string(), volume: z.string(), storage: word }).nullable().describe("Cloud-init drive; null when the VM has none, and then the fields do not reach its system."),
      user: word.describe("User that receives the keys; null is the default of the image."),
      passwordSet: z.boolean().describe("Whether a password is stored; its value never comes out."),
      sshKeys: z.array(z.object({ type: z.string(), comment: word, fingerprint: word, key: word })).describe("Public keys, with the text of each one in `key`; one that cannot be read has the type `unknown`, no fingerprint and no text."),
      networks: z.array(z.object({ net: z.string(), bridge: word, configured: z.boolean(), ip: word, gateway: word, ip6: word, gateway6: word })).describe("One line per network card. `ip` is dhcp or an address with its size, and `ip6` also auto; without `configured` the system of the VM decides."),
      nameserver: word.describe("DNS servers, separated by spaces; null is the ones of the node."),
      searchdomain: word.describe("DNS search domain; null is the one of the node."),
      upgrade: z.boolean().describe("Whether the packages are upgraded at the first start."),
      type: word.describe("Format of the configuration (`citype`); null leaves it to Proxmox."),
      custom: word.describe("Files of the node that replace the generated configuration (`cicustom`)."),
      pending: z.array(z.string()).nullable().describe("Fields that changed after the last image; null when they could not be read."),
      warning: word.describe("Why `pending` is null."),
    }).nullable().describe("Cloud-init of a VM; null on a container."),
    console: z.object({
      kind: z.enum(CONSOLE_KINDS).describe("container, serial (a VM with a serial port, which also has the graphical console) or graphical."),
      mode: z.enum(CONSOLE_MODES).nullable().describe("Console mode of a container (`cmode`): tty, the default, and console ask for its login; shell opens a shell without one. Null on a VM."),
      text: z.boolean().describe("Whether a text session can be opened now, in a terminal."),
      reason: z.enum(CONSOLE_REASONS).nullable().describe("Why it cannot: stopped (it is not running), template, or no-serial (a VM without a serial port, which only has the graphical console); null when it can."),
      url: consoleUrl,
      command: word.meta({ examples: ["setupvibe proxmox guest console 100"] }).describe("Command that a person runs in a terminal to open the text session; null on a running VM without a serial port."),
    }).describe("Console of the guest: its address and its command. The API opens no session."),
  }),
});
const snapshotsSchema = z.object({
  connection: z.string(),
  vmid: z.number(),
  snapshots: z.array(z.object({
    name: z.string(),
    description: word,
    createdAt: word.describe("ISO 8601 date."),
    parent: word.describe("Snapshot this one was taken from."),
    vmstate: z.boolean().describe("Whether it keeps the memory of the VM."),
  })).describe("Newest first, without the `current` entry of Proxmox."),
});
const dumpSchema = z.object({
  connection: z.string(),
  vmid: z.number(),
  type: z.enum(CLOUDINIT_DUMP_TYPES),
  text: z.string().describe("Configuration that Proxmox generates, with every password masked."),
});
const backupsSchema = z.object({
  connection: z.string(),
  backups: z.array(z.object({
    volid: z.string().describe("Volume, storage:path: the id of the backup."),
    storage: z.string(),
    node: z.string().describe("Node it was read from; a shared storage is read from one node only."),
    vmid: count.describe("Null on a file whose name does not tell the guest."),
    type: z.enum(["qemu", "lxc"]).nullable(),
    createdAt: word.describe("ISO 8601 date."),
    size: count.describe("Bytes."),
    format: word,
    notes: word,
    protected: z.boolean().describe("Proxmox refuses to remove a protected backup."),
  })).describe("Newest first."),
});
const keepFields = Object.fromEntries(KEEP_RULES.map((rule) => [`keep${rule[0]!.toUpperCase()}${rule.slice(1)}`, count])) as Record<`keep${Capitalize<KeepRule>}`, typeof count>;
const jobFields = {
  id: z.string(),
  schedule: word.describe("Calendar event of Proxmox, such as `mon..fri 02:00`."),
  enabled: z.boolean(),
  storage: word,
  selection: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("all"), exclude: z.array(z.number()) }),
    z.object({ kind: z.literal("vmid"), vmids: z.array(z.number()) }),
    z.object({ kind: z.literal("pool"), pool: z.string() }),
  ]).describe("Which guests the job backs up."),
  node: word.describe("The only node it runs on; null is every node."),
  mode: z.string(),
  compress: word.describe("Null when the job does not say."),
  retention: z.object({ keepAll: z.boolean(), ...keepFields }).nullable().describe("Null when the retention of the storage applies; a null rule is not set."),
  notesTemplate: word,
  comment: word,
  nextRun: word.describe("ISO 8601 date; null on a job that is off, or when Proxmox does not say."),
};
const jobsSchema = z.object({ connection: z.string(), jobs: z.array(z.object(jobFields)).describe("By id.") });
const jobSchema = z.object({
  connection: z.string(),
  job: z.object({
    ...jobFields,
    guests: z.array(z.object({ vmid: z.number(), name: word, type: z.enum(GUEST_TYPES).nullable(), node: word })).describe("Guests the job covers today; only the vmid is known of one that no longer exists."),
  }),
});
const uncoveredSchema = z.object({ connection: z.string(), guests: z.array(z.object({ vmid: z.number(), name: word, type: z.enum(GUEST_TYPES) })).describe("By vmid.") });
const imagesSchema = z.object({
  connection: z.string(),
  images: z.array(z.object({
    volume: z.string().describe("Volume, storage:iso/file or storage:vztmpl/file: what a creation takes."),
    name: z.string().describe("Name of the file."),
    kind: z.enum(IMAGE_KINDS),
    storage: z.string(),
    node: z.string().describe("Node it was read from; a shared storage is read from one node only."),
    sizeBytes: count,
  })).describe("By kind and name."),
});
const catalogSchema = z.object({
  connection: z.string(),
  node: z.string().describe("Node the catalog was read from."),
  total: z.number().describe("Size of the catalog before the filters; zero when the node never ran `pveam update`."),
  templates: z.array(z.object({
    template: z.string().describe("Name of the file: what a download takes."),
    package: word,
    version: word,
    section: word,
    os: word,
    headline: word,
    volume: word.describe("Volume, when the file already is on a storage of the node."),
  })).describe("By section and name."),
});
const bridgesSchema = z.object({
  connection: z.string(),
  bridges: z.array(z.object({ name: z.string(), node: z.string(), active: z.boolean(), address: word.describe("With the mask when Proxmox sends it."), comment: word })).describe("By node and name."),
  offlineNodes: z.array(z.string()).describe("Nodes that were not read because they are not online."),
});
const interfaceFields = {
  node: z.string().describe("Node it belongs to."),
  name: z.string().describe("Name, such as vmbr0, bond0, vmbr0.20 or eno1."),
  type: z.enum(NETWORK_TYPES).describe("eth is a physical interface; other is what is only read, such as Open vSwitch and SDN."),
  rawType: word.describe("Type as Proxmox writes it, such as OVSBridge."),
  active: z.boolean().describe("Whether it is up now."),
  autostart: z.boolean().describe("Whether it starts with the node."),
  method: word.describe("How it gets its IPv4: static, dhcp or manual."),
  method6: word.describe("How it gets its IPv6: static, dhcp, auto or manual."),
  cidr: word.describe("IPv4 address with its mask."),
  gateway: word.describe("IPv4 gateway."),
  cidr6: word.describe("IPv6 address with its size."),
  gateway6: word.describe("IPv6 gateway."),
  ports: z.array(z.string()).describe("Ports of a bridge."),
  vlanAware: z.boolean().describe("Whether a bridge carries the VLANs of the guests."),
  members: z.array(z.string()).describe("Members of a bond."),
  bondMode: word.describe("Mode of a bond."),
  bondPrimary: word.describe("Member that an active-backup bond prefers."),
  vlanDevice: word.describe("Interface a VLAN is on."),
  vlanId: count.describe("Number of a VLAN."),
  mtu: count.describe("MTU; null is the default."),
  comment: word.describe("Comment of the interface."),
  management: z.boolean().describe("Whether the node is reached by it or by an interface that is on it: it is never removed, and changing it needs `allow-management`."),
  pending: z.boolean().describe("Whether it has a change that was saved and not applied; always false when `pendingKnown` of its node is false."),
  editable: z.boolean().describe("False on an interface that is only read."),
};
const networkSchema = z.object({
  connection: z.string(),
  interfaces: z.array(z.object(interfaceFields)).describe("By node and name, already with the pending changes in."),
  nodes: z.array(z.object({
    node: z.string().describe("Node that was read."),
    pending: word.describe("Difference between the network in use and the saved one, as text; null when nothing is pending or when it is not known."),
    pendingKnown: z.boolean().describe("False when this connection cannot tell what is pending on the node: then `pending` null does not mean that nothing is."),
    management: z.array(z.string()).describe("Interfaces the node is reached by; empty when they were not identified, and then every change counts as one of them."),
  })).describe("State of each node that was read."),
  offlineNodes: z.array(z.string()).describe("Nodes that were not read because they are not online."),
});
const interfaceSchema = z.object({
  connection: z.string(),
  interface: z.object({
    ...interfaceFields,
    usedBy: z.object({
      guests: z.array(z.object({ vmid: z.number(), name: z.string(), type: z.enum(GUEST_TYPES), nic: z.string().describe("Network card, such as net0.") })).describe("Guests of the node with a card in this bridge."),
      guestsNotRead: z.array(z.number()).describe("Guests whose configuration could not be read, and may use it too."),
      parent: word.describe("Bridge or bond that has it."),
      vlans: z.array(z.string()).describe("VLANs on it."),
    }).describe("What uses the interface."),
  }),
});
const createdSchema = z.object({ connection: z.object({ ...connectionFields, createdAt: z.string(), warning: z.string().optional().describe("Present when the TLS certificate is not checked.") }) });

const available = (edition: EditionId) => EDITION_CAPABILITIES[edition].includes("proxmox");

export const proxmoxRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/v1/proxmox",
    summary: "Proxmox connections with the nodes, VMs, containers and storage of each one, or its error.",
    tag: "proxmox",
    available,
    data: overviewSchema,
    handler: (input) => {
      waitForServer(input);
      return proxmoxOverview(depsOf(input.runtime));
    },
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/guests/:vmid",
    summary: "State, hardware, disks, networks and system of one VM or container.",
    tag: "proxmox",
    available,
    data: detailSchema,
    errors: [400, 404, 503],
    handler: async (input) => {
      waitForServer(input);
      const deps = depsOf(input.runtime);
      try {
        const vmid = parseVmid(input.params.vmid ?? "");
        const connection = requireConnection(input.params.connection ?? "", deps);
        return { connection: connection.name, guest: await getGuest(openTransport(connection, deps), connection.name, vmid) };
      } catch (e) {
        throw asAppError(e);
      }
    },
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/guests/:vmid/snapshots",
    summary: "Snapshots of one VM or container, newest first.",
    tag: "proxmox",
    available,
    data: snapshotsSchema,
    errors: [400, 404, 502],
    handler: readSnapshots,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump",
    summary: "Configuration that cloud-init gives to one VM, with the password masked.",
    tag: "proxmox",
    available,
    query: dumpQuery,
    data: dumpSchema,
    errors: [400, 404, 502],
    handler: readDump,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/backups",
    summary: "Backups of the VMs and containers of a connection, newest first.",
    tag: "proxmox",
    available,
    query: backupsQuery,
    data: backupsSchema,
    errors: [400, 404, 502],
    handler: readBackups,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/backup-jobs",
    summary: "Backup jobs of a connection, by id.",
    tag: "proxmox",
    available,
    data: jobsSchema,
    errors: [400, 404, 502],
    handler: connectionRead(async (transport) => ({ jobs: await listBackupJobs(transport) })),
  },
  {
    // Before the route with `:id`: the first match answers.
    method: "GET",
    path: "/api/v1/proxmox/:connection/backup-jobs/uncovered",
    summary: "VMs and containers of a connection that are in no backup job.",
    tag: "proxmox",
    available,
    data: uncoveredSchema,
    errors: [400, 404, 502],
    handler: connectionRead(async (transport) => ({ guests: await listUncoveredGuests(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/backup-jobs/:id",
    summary: "One backup job with the VMs and containers it covers.",
    tag: "proxmox",
    available,
    data: jobSchema,
    errors: [400, 404, 502],
    handler: connectionRead(async (transport, { params }) => ({ job: await getBackupJob(transport, params.id ?? "") })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/images",
    summary: "ISOs and container templates of a connection, by kind and name.",
    tag: "proxmox",
    available,
    query: imagesQuery,
    data: imagesSchema,
    errors: [400, 404, 502],
    handler: connectionRead(async (transport, { query }) => ({ images: await listImages(transport, query as z.infer<typeof imagesQuery>) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/image-catalog",
    summary: "Container templates that Proxmox offers to download, by section and name.",
    tag: "proxmox",
    available,
    query: catalogQuery,
    data: catalogSchema,
    errors: [400, 404, 502],
    handler: connectionRead((transport, { query }) => listCatalog(transport, query as z.infer<typeof catalogQuery>)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/bridges",
    summary: "Network bridges of one node, or of every node that is online.",
    tag: "proxmox",
    available,
    query: bridgesQuery,
    data: bridgesSchema,
    errors: [400, 404, 502],
    handler: connectionRead((transport, { query }) => listBridges(transport, query as z.infer<typeof bridgesQuery>)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/network",
    summary: "Network interfaces of the nodes, with the pending changes and the management interface.",
    tag: "proxmox",
    available,
    query: networkQuery,
    data: networkSchema,
    errors: [400, 403, 404, 502],
    handler: readNetwork,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/network/:iface",
    summary: "One network interface of a node, with the guests, bridges and VLANs that use it.",
    tag: "proxmox",
    available,
    query: interfaceQuery,
    data: interfaceSchema,
    errors: [400, 403, 404, 502],
    handler: readInterface,
  },
  {
    method: "POST",
    path: "/api/v1/proxmox/connections",
    summary: "Add a Proxmox connection, with the token secret in the body.",
    tag: "proxmox",
    available,
    body: connectionBody,
    data: createdSchema,
    success: 201,
    errors: [400, 403, 409, 413, 422],
    handler: createConnection,
  },
];
