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
 * FR-004) are the ones of `proxmox network list` and `network show`. The defined
 * storages and one of them (spec 0100, FR-003) are the ones of `proxmox storage
 * list` and `storage show`, without any password. The access control (spec 0101,
 * FR-005) has the reads of `proxmox access`, and the realms, which no command
 * lists. The firewall (spec 0102, FR-004) has the reads of `proxmox firewall`,
 * with the level in `node`, `guest` or `group`. The cluster and the high
 * availability (spec 0103, FR-004) have the reads of `proxmox cluster` and
 * `proxmox ha`, without any password. The physical disks and the pools over
 * them (spec 0105, FR-005) have the reads of `proxmox disk`, with the disk and
 * the pool of the detail in the query, because a path has slashes. One node
 * (spec 0106, FR-005) has the reads of `proxmox node`: `updates` also brings
 * the guide of `update plan` with `plan`, and `log` and `tasks/detail` only the
 * last lines, masked, in the limit of the command. The history of use (spec
 * 0107, FR-005) has the reads of `proxmox metrics`, with what to read in the
 * query, and no operation.
 *
 * `PATCH /api/v1/proxmox/connections/:name` (spec 0120) edits a connection as
 * `proxmox connection edit` does, testing the new data first; for the same
 * reason it is not an operation either. With the API key it changes only the
 * token id and turns the certificate check back on: a new address, the check
 * turned off or a secret in the body need a signed-in session, so the stored
 * token goes to another server only by the person.
 *
 * `POST /api/v1/proxmox/connections` is not an operation because it takes the
 * token secret in the body, and the operations are stored. It runs the same
 * validation and writes the same run log as `proxmox connection add`; the
 * secret goes only to the vault and no answer, message or log carries it. For
 * the same reason, `POST .../storages` creates a storage with its password and
 * `PUT .../storages/:storage/secret` changes it: they plan and run what the
 * commands do, with the same run log, and the password goes only to Proxmox. And
 * `POST .../access/users` creates a user with its password, and `POST
 * .../access/tokens` a token, whose secret is only in that answer, or in the
 * vault. The files (spec 0104, FR-005) have two routes: `POST .../images/upload`
 * passes the body on to Proxmox piece by piece, neither kept in memory nor
 * written to the disk, as an operation of this process; and `PUT
 * .../snippets/content` saves a snippet, whose content is in no record. The
 * test, the removal, the power actions, the snapshot, backup and job actions, the
 * creation, the resources, the disks, the network cards, the media, the boot order, the cloud-init,
 * the network of the node, with what applies and discards its changes,
 * the storages without a password, the changes of the access control without a
 * secret, the changes of the firewall, the ones of the cluster and of the high
 * availability, with the plan of the entry in a cluster, the GPT and the wipe
 * of a disk, the creation and the removal of a pool, the services, the list of
 * packages, the DNS, the time zone and the power of a node,
 * the download and removal of images, the template made from one, the removal of a snippet, the clone, the migration and the guest removal go through
 * `POST /api/v1/operations` (shared/parity.ts).
 */
import { z } from "zod";
import { asAppError, logged, parseVmid } from "../../../commands/proxmox.ts";
import { EDITION_CAPABILITIES, type EditionId } from "../../../core/app/edition.ts";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode, exitCodeName } from "../../../core/app/exit-codes.ts";
import { connectionSaver, effectivePermissions, getRole, getUser, listAcl, listGroups, listRealms, listRoles, listTokens, listUsers, planTokenCreate, planUserCreate, runTokenCreate, runUserCreate, type TokenCreatePlan, type TokenCreateRequest, type TokenCreateResult, type UserCreatePlan, type UserCreateRequest } from "../../../proxmox/access.ts";
import { getBackupJob, KEEP_RULES, listBackupJobs, listUncoveredGuests, type KeepRule } from "../../../proxmox/backup-jobs.ts";
import { CLOUDINIT_DUMP_TYPES, customFilesOf, dumpCloudInit, type CloudInitDump, type CloudInitDumpType } from "../../../proxmox/cloudinit.ts";
import { CLUSTER_OPTION_NAMES, getClusterOptions, getClusterStatus, getHaGroup, getHaResource, getHaStatus, getJoinInfo, HA_STATES, listHaGroups, listHaResources, type HaResource } from "../../../proxmox/cluster.ts";
import { DISK_POOL_KINDS, listDiskPools, listDisks, readDisk, readDiskPool, type DiskDetail, type DiskList, type DiskPoolDetail, type DiskPoolList } from "../../../proxmox/disks.ts";
import { CONSOLE_KINDS, CONSOLE_MODES, CONSOLE_REASONS } from "../../../proxmox/console.ts";
import { LOG_LINES, LOG_LINES_MAX, listNodeCertificates, listNodeServices, listNodeTasks, listNodeUpdates, readNode, readNodeDns, readNodeLog, readNodeTask, readNodeTime, readPackageChangelog, readUpdateGuide, TASK_LIMIT, TASK_LIMIT_MAX } from "../../../proxmox/node.ts";
import { BULK_ACTIONS, BULK_PARALLEL_DEFAULT, BULK_PARALLEL_MAX, getPool, getTag, hasSelector, listPools, listTags, validatePoolName, validateTagName, type GroupSelector } from "../../../proxmox/groups.ts";
import { planBulkAction, type BulkActionPlan } from "../../../proxmox/groups-write.ts";
import { FORECAST_THRESHOLD, forecastStorage, GUEST_METRICS, METRIC_CONSOLIDATIONS, METRIC_POINTS, METRIC_POINTS_MAX, METRIC_TIMEFRAMES, NODE_METRICS, readGuestMetrics, readNodeMetrics, readStorageMetrics, STORAGE_METRICS, TOP_LIMIT, TOP_LIMIT_MAX, TOP_METRICS, topConsumers, type HistoryRequest, type MetricHistory, type MetricName } from "../../../proxmox/metrics.ts";
import { listBackups, type ProxmoxBackup } from "../../../proxmox/backups.ts";
import { addConnection, editConnection, getConnection, listConnections, normalizeUrl, openTransport, planConnection, requireConnection, type ConnectionEditResult, type ProxmoxConnection, type ProxmoxDeps } from "../../../proxmox/connections.ts";
import { getGroup, getIpset, getSummary, GUEST_FILTERS, listAliases, listGroups as listFirewallGroups, listIpsets, listMacros, listRules, readLog, type FirewallScope, type RuleScope } from "../../../proxmox/firewall.ts";
import { BOOT_KINDS, getGuest, GUEST_STATUSES, GUEST_TYPES, listGuests, listNodes, listStorage, read, type ProxmoxGuest, type ProxmoxNode, type ProxmoxStorage } from "../../../proxmox/resources.ts";
import { getNetworkInterface, listNetwork, NETWORK_TYPES, type NetworkInterfaceDetail, type NetworkList, type NetworkType } from "../../../proxmox/network.ts";
import { ALL_IMAGE_KINDS, listBridges, listImages, type AnyImageKind } from "../../../proxmox/provision.ts";
import { CHECKSUM_ALGORITHMS, listCatalog, type ChecksumAlgorithm } from "../../../proxmox/images.ts";
import { FILE_CONTENTS, listSnippets, listUploadTargets, planImageUpload, planSnippetWrite, readSnippet, requireOverwrite, runImageUpload, runSnippetWrite, SNIPPET_MAX_BYTES, type ImageUploadPlan, type ImageUploadRequest, type SnippetContent, type SnippetWritePlan, type SnippetWriteRequest } from "../../../proxmox/files.ts";
import { listSnapshots, type ProxmoxSnapshot } from "../../../proxmox/snapshots.ts";
import { EDITABLE_STORAGE_TYPES, getStorage, listStorages, PASSWORD_WAYS, planStorageCreate, planStorageSet, runStorageCreate, runStorageSet, SMB_VERSIONS, STORAGE_CONTENTS, STORAGE_TYPES, type StorageCreatePlan, type StorageCreateRequest, type StorageList, type StorageType } from "../../../proxmox/storage.ts";
import { ProxmoxError, type ProxmoxTransport } from "../../../proxmox/transport.ts";
import { accessOf, readTokenAccess, SERVER_STATES, stateOf, type ServerState, type TokenAccess } from "../../../proxmox/permission-state.ts";
import { markThisMachine, matchOf } from "../../../proxmox/this-machine.ts";
import { clientIp } from "../../auth/rate-limit.ts";
import { HttpError, readJson } from "../../router.ts";
import { ApiError, apiError } from "../errors.ts";
import { actorFor, runInService } from "../operations/index.ts";
import { operationSchema } from "../operations/schema.ts";
import { Answer, type ApiInput, type ApiRoute, type ApiRuntime } from "../runtime.ts";

/** Way to the servers, replaceable in tests; the database is the one of the service. */
export const proxmoxDeps: ProxmoxDeps = {};

const depsOf = (runtime: ApiRuntime): ProxmoxDeps => ({ db: runtime.db(), ...proxmoxDeps });

/** Largest body of the addition of a connection and of the routes of a storage and of the access. */
const CONNECTION_BODY_LIMIT = 16 * 1024;

export interface ProxmoxConnectionView extends Pick<ProxmoxConnection, "name" | "mode" | "url" | "tokenId" | "tlsVerify" | "testedAt" | "version"> {
  /** The one state of spec 0121, from the permissions of the token itself. */
  state: ServerState;
  /** What the token may see and do; null when the server did not answer. */
  access: TokenAccess | null;
  /** The check of the certificate and, when it is off, whether the certificate would pass it: null when unknown. */
  tls: { verify: boolean; validCertificate: boolean | null };
  nodes: ProxmoxNode[];
  guests: Array<ProxmoxGuest & { thisMachine: boolean; mac: string | null }>;
  storage: ProxmoxStorage[];
  error: { kind: string; message: string; reason?: string } | null;
}

/** A local connection runs pvesh as root on the node: it sees everything. */
const LOCAL_ACCESS = accessOf([{ path: "/", privs: ["VM.Audit", "Sys.Audit", "Datastore.Audit", "VM.Allocate", "VM.PowerMgmt"] }], { tokenId: null, privsep: null });

/** How long a check of the certificate holds, so the overview does not repeat it on every read. */
const CERTIFICATE_TTL_MS = 10 * 60_000;
const certificates = new Map<string, { at: number; valid: boolean | null }>();

/**
 * Whether the certificate of a server whose check is off would pass the check
 * (spec 0121, FR-007): one read of `/version` with the check on. A TLS
 * failure is "not valid", any other failure is "unknown"; only a real success
 * lets the screen say that the certificate is already valid.
 */
async function certificateOf(connection: ProxmoxConnection, deps: ProxmoxDeps): Promise<boolean | null> {
  if (connection.mode !== "api" || connection.tlsVerify) return null;
  const key = `${connection.name} ${connection.url}`;
  const now = Date.now();
  const cached = certificates.get(key);
  if (cached && now - cached.at < CERTIFICATE_TTL_MS) return cached.valid;
  const valid = await read(openTransport({ ...connection, tlsVerify: true }, deps), z.unknown(), "/version").then(() => true, (e: unknown) => (e instanceof ProxmoxError && e.kind === "tls" ? false : null));
  certificates.set(key, { at: now, valid });
  return valid;
}

/** `kind` of a Proxmox failure, or the name of the exit code (`credentials` without the secret in the vault). */
function failure(e: unknown): { kind: string; message: string; reason?: string } {
  // `reason` tells an expired certificate apart from one that is not trusted (spec 0120).
  if (e instanceof ProxmoxError) return { kind: e.kind, message: e.message, ...(typeof e.details.reason === "string" ? { reason: e.details.reason } : {}) };
  if (e instanceof AppError) return { kind: exitCodeName(e.code).toLowerCase(), message: e.message };
  throw e;
}

async function readConnection(connection: ProxmoxConnection, deps: ProxmoxDeps): Promise<ProxmoxConnectionView> {
  const { name, mode, url, tokenId, tlsVerify, testedAt, version } = connection;
  const view = { name, mode, url, tokenId, tlsVerify, testedAt, version };
  try {
    const transport = openTransport(connection, deps);
    const [nodes, listed, storage, access, validCertificate] = await Promise.all([
      listNodes(transport), listGuests(transport), listStorage(transport),
      mode === "local" ? LOCAL_ACCESS : readTokenAccess(transport),
      certificateOf(connection, deps),
    ]);
    const guests = await markThisMachine(transport, listed);
    return { ...view, state: stateOf(null, access), access, tls: { verify: tlsVerify, validCertificate }, nodes, guests, storage, error: null };
  } catch (e) {
    const failed = failure(e);
    return { ...view, state: "unreachable", access: null, tls: { verify: tlsVerify, validCertificate: null }, nodes: [], guests: [], storage: [], error: failed };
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
  kind: z.enum(ALL_IMAGE_KINDS).optional().describe("Only ISOs, only container templates or only disk images."),
  storage: z.string().optional().describe("Only this storage."),
  node: z.string().optional().describe("Only what this node can use."),
});
const catalogQuery = z.object({
  node: z.string().optional().describe("Node to read the catalog from; the first one online by default."),
  section: z.string().optional().describe("Only this section, such as system or turnkeylinux."),
  search: z.string().optional().describe("Only the templates with this text in the name or headline."),
});
const bridgesQuery = z.object({ node: z.string().optional().describe("Only this node.") });

function vmidFilter(raw: string, field = "vmid"): number {
  try {
    return parseVmid(raw);
  } catch (e) {
    throw e instanceof AppError ? apiError("invalid_argument", e.message, { field }) : e;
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

/** The handler checks the type and the content, to answer `invalid_argument`. */
const storagesQuery = z.strictObject({
  type: z.string().optional().meta({ enum: [...STORAGE_TYPES] }).describe("Only the storages of this type; other is what is only read, such as Ceph."),
  content: z.string().optional().meta({ enum: [...STORAGE_CONTENTS] }).describe("Only the storages that take this content."),
  node: z.string().optional().describe("Only the storages of this node, with its use; without it, every node that is online."),
});

async function readStorages(input: ApiInput): Promise<{ connection: string } & StorageList> {
  const query = input.query as z.infer<typeof storagesQuery>;
  for (const [field, accepted] of [["type", STORAGE_TYPES], ["content", STORAGE_CONTENTS]] as const) {
    if (query[field] !== undefined && !(accepted as readonly string[]).includes(query[field])) throw apiError("invalid_argument", `${field} takes ${accepted.join(", ")}.`, { field });
  }
  return connectionRead((transport) => listStorages(transport, { ...query, type: query.type as StorageType | undefined }))(input);
}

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

const signedIn = (ctx: ApiInput["ctx"]) => (ctx.principal as { kind?: string } | undefined)?.kind === "session";

async function createConnection({ ctx, runtime }: ApiInput): Promise<{ connection: ProxmoxConnection }> {
  const parsed = connectionBody.safeParse(await readJson(ctx.request, CONNECTION_BODY_LIMIT));
  if (!parsed.success) {
    // Only the name of a known field goes back: a pasted value or key may be the secret.
    const field = String(parsed.error.issues[0]?.path[0] ?? "body");
    throw invalid(field, field === "body" ? "The body takes name, mode, url, tokenId, tokenSecret and insecure." : `Invalid or missing field: ${field}.`);
  }
  const { name, mode, url, tokenId, tokenSecret, insecure } = parsed.data;
  // Like stdin_secret of the operations: a secret in the body needs a signed-in session.
  if (tokenSecret !== undefined && !signedIn(ctx)) {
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

/* ---------------------------------------------------------------- Edition */

const editBody = z.strictObject({
  url: z.string().optional().describe("New address of the server, https://host[:port]; the default port is 8006. Needs a signed-in session when it changes the address."),
  tokenId: z.string().optional().describe("New API token identifier, user@realm!id, without the secret."),
  tokenSecret: z.string().optional().meta({ writeOnly: true }).describe("New secret of the API token, kept only in the encrypted vault and never returned. Leave it out to keep the one saved. Needs a signed-in session."),
  insecure: z.boolean().optional().describe("true stops checking the TLS certificate (needs a signed-in session), false checks it again."),
  test: z.boolean().optional().describe("Test the new data before saving, reading the version and the nodes; true by default. false saves anyway and clears the last test."),
});

const EDIT_FIELD: Record<string, string> = { url: "url", "token-id": "tokenId", secret: "tokenSecret" };

async function editConnectionRoute({ ctx, params, runtime }: ApiInput): Promise<ConnectionEditResult> {
  const parsed = editBody.safeParse(await readJson(ctx.request, CONNECTION_BODY_LIMIT));
  if (!parsed.success) {
    const field = String(parsed.error.issues[0]?.path[0] ?? "body");
    const known = ["url", "tokenId", "tokenSecret", "insecure", "test"].includes(field);
    throw invalid(known ? field : "body", known ? `Invalid field: ${field}.` : "The body takes url, tokenId, tokenSecret, insecure and test.");
  }
  const { url, tokenId, tokenSecret, insecure, test } = parsed.data;
  const deps = depsOf(runtime);
  const name = params.name ?? "";
  try {
    const current = requireConnection(name, deps);
    if (!signedIn(ctx)) {
      // Only the person sends the stored token to another server or turns the check off (spec 0120, DEC-003).
      const moves = url !== undefined && current.mode === "api" && (() => { try { return normalizeUrl(url) !== current.url; } catch { return false; } })();
      if (moves) throw apiError("session_required", "A new address takes the stored token to another server: it is accepted only from a signed-in session, not with the API key.", { field: "url" });
      if (insecure === true && current.tlsVerify) throw apiError("session_required", "Turning the certificate check off is accepted only from a signed-in session, not with the API key.", { field: "insecure" });
      if (tokenSecret !== undefined) throw apiError("session_required", "tokenSecret is accepted only from a signed-in session, not with the API key. With the key, store the credential proxmox.<name> first and leave tokenSecret out.", { field: "tokenSecret" });
    }
    const input = { name, url, tokenId, secret: tokenSecret, insecure };
    const { value } = await logged({ json: false }, "connection edit", name, () => editConnection(input, { test: test !== false }, deps));
    return value;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof ProxmoxError) {
      // The test of the new data failed: nothing was saved, and the body may come again with test false.
      throw new ApiError(exitCodeName(ExitCode.NETWORK_OR_API).toLowerCase(), e.message, { kind: e.kind, ...e.details }, {}, 502);
    }
    if (e instanceof AppError && e.details?.reason === "local") throw new ApiError("usage", e.message, { field: "mode", reason: "local" }, {}, 400);
    if (e instanceof AppError && e.code === ExitCode.USAGE) throw invalid(EDIT_FIELD[String(e.details?.field)] ?? "body", e.message);
    throw e;
  }
}

/* ------------------------------------------------- Storage with a password */

const names = (what: string) => z.union([z.string(), z.array(z.string().regex(/^[^,\r\n]+$/))]).optional().describe(`${what}, a text with commas or a list.`);
const storagePassword = z.string().meta({ writeOnly: true });

const storageBody = z.strictObject({
  name: z.string().describe("Name of the new storage: starts with a letter; letters, digits, hyphens, underscores and dots."),
  type: z.enum(EDITABLE_STORAGE_TYPES).describe("Type of the storage. A dir needs path; an nfs, server and export; a cifs, server and share; a pbs, server, datastore, username and password; an lvm, vgname; an lvmthin, vgname and thinpool; a zfspool, pool."),
  content: names(`What it takes (${STORAGE_CONTENTS.join(", ")}); each type has its default`),
  nodes: names("Only these nodes; all of them by default"),
  enabled: z.boolean().optional().describe("False creates it off."),
  path: z.string().optional().describe("Absolute path of the folder of a dir."),
  server: z.string().optional().describe("Address or name of the server of an nfs, cifs or pbs."),
  export: z.string().optional().describe("Path that the NFS server exports."),
  mountOptions: z.string().optional().describe("Mount options of an nfs or cifs, separated by commas, without a password."),
  share: z.string().optional().describe("Share of the CIFS server."),
  username: z.string().optional().describe("User of a cifs, which then needs a password, or user@realm of a pbs."),
  domain: z.string().optional().describe("Domain of the user of a cifs."),
  smbVersion: z.enum(SMB_VERSIONS).optional().describe("Version of the SMB protocol of a cifs."),
  datastore: z.string().optional().describe("Datastore of the Proxmox Backup Server."),
  namespace: z.string().optional().describe("Namespace of the datastore, such as lab/web."),
  fingerprint: z.string().optional().describe("SHA-256 fingerprint of the certificate of a pbs, when it is not a trusted one."),
  vgname: z.string().optional().describe("Volume group of an lvm or lvmthin; it must already exist."),
  thinpool: z.string().optional().describe("Thin pool of an lvmthin; it must already exist."),
  pool: z.string().optional().describe("Pool or dataset of a zfspool; it must already exist."),
  pruneBackups: z.string().optional().describe("Backups to keep, such as keep-last=3,keep-daily=7, or keep-all=1."),
  password: storagePassword.optional().describe("Password of the user of a cifs or pbs, or the secret of the token of a pbs. It goes only to Proxmox, is never stored or returned, and needs a signed-in session."),
  dry_run: z.boolean().optional().describe("Answer the plan without creating anything."),
});
const secretBody = z.strictObject({ password: storagePassword.describe("New password of the user, or secret of the token. It goes only to Proxmox and is never stored or returned.") });

/** Reads and checks a body that may have a password: a refusal only names a known field, because a pasted value or key may be the password. */
async function readSecretBody<T extends z.ZodType>(schema: T, { ctx }: ApiInput): Promise<z.output<T>> {
  const parsed = schema.safeParse(await readJson(ctx.request, CONNECTION_BODY_LIMIT));
  if (parsed.success) return parsed.data;
  const field = String(parsed.error.issues[0]?.path[0] ?? "body");
  throw invalid(field, field === "body" ? "The body is an object with only the fields of this route." : `Invalid or missing field: ${field}.${field === "type" ? ` Use ${EDITABLE_STORAGE_TYPES.join(", ")}.` : ""}`);
}

function requireSignedIn({ ctx }: ApiInput): void {
  if (!signedIn(ctx)) throw apiError("session_required", "password is accepted only from a signed-in session, not with the API key.", { field: "password" });
}

/** A text with commas of a list that came in either form. */
const commas = (list: string | string[] | undefined) => (Array.isArray(list) ? list.join(",") : list);

/** The refusals of the storage commands as 409 for a repeated name and 422 for an invalid field; `argument` is the field of the storage name. */
function storageError(e: unknown, argument: "name" | "storage"): unknown {
  if (!(e instanceof AppError) || e.code !== ExitCode.USAGE) return readError(e);
  if (e.details?.reason === "exists") return new ApiError("conflict", `${e.message.split(":")[0]}: use another name.`, { field: argument }, {}, 409);
  const option = String(e.details?.option ?? "");
  const field = option === "--password-stdin" ? "password" : option ? option.slice(2).replace(/-(\w)/g, (_match, letter: string) => letter.toUpperCase()) : argument;
  return invalid(field, e.message.replace(PASSWORD_WAYS, "Send it in the field password."));
}

async function createStorage(input: ApiInput): Promise<Answer> {
  waitForServer(input);
  const { dry_run = false, enabled, content, nodes, ...values } = await readSecretBody(storageBody, input);
  if (values.password !== undefined) requireSignedIn(input);
  const connection = requireNamed(input);
  const request: StorageCreateRequest = { ...values, connection: connection.name, content: commas(content), nodes: commas(nodes), disabled: enabled === false };
  const answer = (plan: StorageCreatePlan) => ({ connection: connection.name, dryRun: dry_run, changed: !dry_run, plan });
  try {
    const transport = openTransport(connection, depsOf(input.runtime));
    const plan = await planStorageCreate(transport, request);
    if (dry_run) return new Answer(200, answer(plan));
    const { value } = await logged({ json: false }, "storage create", `${connection.name}/${plan.name}`, () => runStorageCreate(transport, request));
    return new Answer(201, answer(value.plan));
  } catch (e) {
    throw storageError(e, "name");
  }
}

async function changeStorageSecret(input: ApiInput): Promise<{ connection: string; storage: string; changed: boolean; password: "changed" }> {
  waitForServer(input);
  requireSignedIn(input);
  const { password } = await readSecretBody(secretBody, input);
  const connection = requireNamed(input);
  const request = { connection: connection.name, name: input.params.storage ?? "", password };
  try {
    const transport = openTransport(connection, depsOf(input.runtime));
    const { name } = await planStorageSet(transport, request);
    const { value } = await logged({ json: false }, "storage set", `${connection.name}/${name}`, () => runStorageSet(transport, request));
    return { connection: connection.name, storage: name, changed: value.changed, password: "changed" };
  } catch (e) {
    // Of a CIFS without a user it is the storage that has no password.
    throw storageError(e instanceof AppError && e.details?.option === "--username" ? new AppError(e.code, `${request.name} has no user, so it has no password.`, { argument: "storage" }) : e, "storage");
  }
}

/* ------------------------------------------------------------------- Files */

/** Limit of the whole upload: the file may be large and the way of the client slow. */
const UPLOAD_TIMEOUT_MS = 6 * 60 * 60 * 1000;

/** Largest JSON of a snippet: the escapes take up to six bytes for each one of the content. */
const SNIPPET_BODY_LIMIT = SNIPPET_MAX_BYTES * 6 + 16 * 1024;

const targetsQuery = z.object({ node: z.string().optional().describe("Only this node.") });
const snippetsQuery = z.object({ storage: z.string().optional().describe("Only this storage."), node: z.string().optional().describe("Only what this node can use.") });
/** Strict: there is no way to ask for the passwords here. The handler checks the values, to answer `invalid_argument`. */
const contentQuery = z.strictObject({
  volume: z.string().optional().describe("Needed: volume of the snippet, storage:snippets/file."),
  node: z.string().optional().describe("Node of the snippet, the one that SetupVibe runs on."),
});
const uploadQuery = z.strictObject({
  node: z.string().optional().describe("Needed: node of the storage."),
  storage: z.string().optional().describe("Needed: storage that receives the file, a folder of the node, as listed by `image-targets`."),
  filename: z.string().optional().describe("Needed: name of the file on the storage, with its extension: letters, digits, dots, hyphens and underscores."),
  kind: z.string().optional().meta({ enum: [...ALL_IMAGE_KINDS] }).describe("Kind of image; the extension tells it by default. A disk image ends in .qcow2, .raw or .vmdk."),
  checksum: z.string().optional().describe("Checksum that the file must have; goes with checksum_algorithm."),
  checksum_algorithm: z.string().optional().meta({ enum: [...CHECKSUM_ALGORITHMS] }).describe("Algorithm of the checksum."),
  overwrite: z.string().optional().meta({ enum: ["true", "false"] }).describe("true replaces the file with the same name."),
  dry_run: z.string().optional().meta({ enum: ["true", "false"] }).describe("true answers the plan, by `size` or the Content-Length, without reading the body."),
  size: z.string().optional().describe("Size of the file in bytes, only with dry_run: the plan then needs no body."),
});
const snippetBody = z.strictObject({
  name: z.string().describe("Name of the snippet, ending in .yaml, .yml or .json."),
  storage: z.string().describe("Storage that receives it, one that takes snippets."),
  node: z.string().optional().describe("Node of the snippet, the one that SetupVibe runs on."),
  content: z.string().meta({ writeOnly: true }).describe("Content, up to 1 MiB. It goes only to the file on the node, readable by root, and is never stored or returned."),
  overwrite: z.boolean().optional().describe("True replaces the snippet with the same name."),
  dry_run: z.boolean().optional().describe("Answer the plan without saving anything."),
});

/** The refusals of the commands of files: 409 for what exists and for the content by a token, 413 for the size and 400 with the field for the rest. */
function filesError(e: unknown): unknown {
  if (!(e instanceof AppError) || e.code !== ExitCode.USAGE) return readError(e);
  const { option, argument, volume, path, reason } = e.details ?? {};
  const field = String(option ?? argument ?? "query").replace(/^--/, "").replaceAll("-", "_");
  const message = e.message.replace(/--([a-z][a-z-]*)/g, (_match, name: string) => name.replaceAll("-", "_"));
  if (option === "--overwrite" || path !== undefined) {
    return new ApiError("conflict", message, { field, ...(volume === undefined ? {} : { volume }), ...(path === undefined ? {} : { path }) }, {}, 409);
  }
  return apiError(reason === "too-large" ? "too_large" : "invalid_argument", message, { field });
}

const filesRead = <T extends object>(read: (transport: ProxmoxTransport, input: ApiInput) => Promise<T>) => connectionRead(async (transport, input) => {
  try {
    return await read(transport, input);
  } catch (e) {
    throw filesError(e);
  }
});

function requireSessionFor({ ctx }: ApiInput): void {
  if (!signedIn(ctx)) throw apiError("session_required", "A snippet may have a password in it: its content is only for a signed-in session, not for the API key.");
}

async function readSnippetContent(input: ApiInput): Promise<{ connection: string; snippet: SnippetContent }> {
  requireSessionFor(input);
  const { volume = "", node } = input.query as z.infer<typeof contentQuery>;
  return filesRead(async (transport) => ({ snippet: await readSnippet(transport, volume, { node }) }))(input);
}

async function writeSnippet(input: ApiInput): Promise<{ connection: string; dryRun: boolean; changed: boolean; plan: SnippetWritePlan }> {
  waitForServer(input);
  requireSessionFor(input);
  const connection = requireNamed(input);
  let raw: unknown;
  try {
    raw = await readJson(input.ctx.request, SNIPPET_BODY_LIMIT);
  } catch (e) {
    if (!(e instanceof HttpError)) throw e;
    throw e.status === 413 ? apiError("too_large", "The content is too large: Proxmox reads a snippet of up to 1 MiB.", { field: "content" }) : apiError("invalid_argument", "Send a JSON object.", { field: "body" });
  }
  const parsed = snippetBody.safeParse(raw);
  if (!parsed.success) {
    // Only the name of a known field goes back: a pasted value or key may be the content.
    const field = String(parsed.error.issues[0]?.path[0] ?? "body");
    throw apiError("invalid_argument", field === "body" ? "The body is an object with name, storage, node, content, overwrite and dry_run." : `Invalid or missing field: ${field}.`, { field });
  }
  const { dry_run: dryRun = false, ...fields } = parsed.data;
  const request: SnippetWriteRequest = { ...fields, connection: connection.name };
  try {
    const transport = openTransport(connection, depsOf(input.runtime));
    const plan = await planSnippetWrite(transport, request);
    if (dryRun) return { connection: connection.name, dryRun, changed: false, plan };
    requireOverwrite(plan);
    const { value } = await logged({ json: false }, "snippet write", `${connection.name}/${plan.volume}`, () => runSnippetWrite(transport, request));
    return { connection: connection.name, dryRun, changed: true, plan: value.plan };
  } catch (e) {
    throw filesError(e);
  }
}

/** The body of a request, piece by piece, until `signal` cuts it; `onWhole` is called with the last byte. */
function bodyStream(body: ReadableStream<Uint8Array>, size: number, signal: AbortSignal, onWhole: () => void): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  const cut = new Promise<never>((_, reject) => {
    const stop = () => reject(new Error("the upload was cancelled"));
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop, { once: true });
  });
  cut.catch(() => undefined);
  let received = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await Promise.race([reader.read(), cut]);
        if (done) return controller.close();
        received += value.length;
        if (received >= size) onWhole();
        controller.enqueue(value);
      } catch (e) {
        void reader.cancel().catch(() => undefined);
        controller.error(e);
      }
    },
    cancel: () => void reader.cancel().catch(() => undefined),
  }, { highWaterMark: 0 });
}

/** One of the values of a field of the query. */
function oneOf<T extends string>(query: Record<string, unknown>, field: string, values: readonly T[]): T | undefined {
  const value = query[field];
  if (value === undefined || (values as readonly unknown[]).includes(value)) return value as T | undefined;
  throw apiError("invalid_argument", `${field} takes ${values.join(", ")}.`, { field });
}

async function uploadImage(input: ApiInput): Promise<Answer> {
  waitForServer(input);
  const { ctx, runtime, query } = input;
  const { node, storage, filename, checksum } = query as z.infer<typeof uploadQuery>;
  const connection = requireNamed(input);
  const kind = oneOf<AnyImageKind>(query, "kind", ALL_IMAGE_KINDS);
  const checksumAlgorithm = oneOf<ChecksumAlgorithm>(query, "checksum_algorithm", CHECKSUM_ALGORITHMS);
  const overwrite = oneOf(query, "overwrite", ["true", "false"]) === "true";
  const dryRun = oneOf(query, "dry_run", ["true", "false"]) === "true";
  const told = (query as z.infer<typeof uploadQuery>).size;
  if (told !== undefined && !dryRun) throw apiError("invalid_argument", "size goes only with dry_run: the size of an upload is its Content-Length.", { field: "size" });
  if (told !== undefined && !(/^\d+$/.test(told) && Number(told) > 0 && Number.isSafeInteger(Number(told)))) throw apiError("invalid_argument", "size is the size of the file, in bytes.", { field: "size" });
  const length = told ?? ctx.request.headers.get("content-length");
  if (length === null || !/^\d+$/.test(length)) throw apiError("length_required", "Send the size of the file in Content-Length: Proxmox takes no upload without it.", { field: "content-length" });
  const size = Number(length);
  const { body } = ctx.request;
  if (!size || (!body && told === undefined)) throw apiError("invalid_argument", "Send the file as the body of the request.", { field: "body" });
  const request: ImageUploadRequest = { connection: connection.name, node, storage, filename, kind, checksum, checksumAlgorithm, overwrite, source: { size, stream: () => body! } };
  const deps = depsOf(runtime);
  let plan: ImageUploadPlan;
  try {
    plan = await planImageUpload(openTransport(connection, deps), request);
    if (dryRun) return new Answer(200, { connection: connection.name, dryRun, changed: false, plan });
    requireOverwrite(plan);
  } catch (e) {
    throw filesError(e);
  }
  const options: Record<string, string | true> = {
    ...(checksum && checksumAlgorithm ? { "--checksum": checksum, "--checksum-algorithm": checksumAlgorithm } : {}),
    "--connection": connection.name, "--kind": plan.kind, "--node": plan.node, ...(overwrite ? { "--overwrite": true as const } : {}), "--storage": plan.storage,
  };
  if (!body) throw apiError("invalid_argument", "Send the file as the body of the request.", { field: "body" });
  return runInService(runtime, { command: ["proxmox", "image", "upload"], args: [plan.filename], options }, { actor: actorFor(ctx, runtime), ip: clientIp(ctx.request, ctx.ip) }, async ({ signal, cancel, event }) => {
    const item = plan.volume;
    let whole = false;
    // Without the client there are no more bytes; with all of them here, the upload goes on without it.
    const left = () => {
      if (!whole) cancel();
    };
    ctx.request.signal.addEventListener("abort", left, { once: true });
    if (ctx.request.signal.aborted) left();
    let shown = -1;
    const pause = deps.sleep ?? ((ms: number) => Bun.sleep(ms));
    try {
      const { value } = await logged({ json: false }, "image upload", `${connection.name}/${item}`, (info) => runImageUpload(
        openTransport(connection, deps, { writeTimeoutMs: UPLOAD_TIMEOUT_MS }),
        { ...request, source: { size, stream: () => bodyStream(body, size, signal, () => (whole = true)) } },
        {
          timeoutMs: UPLOAD_TIMEOUT_MS, signal, now: deps.clock,
          sleep: async (ms) => {
            await pause(ms);
            signal.throwIfAborted();
          },
          onProgress(sentBytes, totalBytes) {
            const percent = Math.floor((sentBytes / totalBytes) * 100);
            if (percent <= shown) return;
            shown = percent;
            event({ id: "proxmox-image-upload", item, status: "progress", percent, sentBytes, totalBytes });
          },
          onTask(upid) {
            const message = `Proxmox task ${upid}`;
            info(message);
            event({ id: "proxmox-image-upload", item, status: "info", message });
          },
        },
      ));
      return value;
    } catch (e) {
      throw asAppError(e);
    } finally {
      ctx.request.signal.removeEventListener("abort", left);
    }
  });
}

/* ---------------------------------------------------------- Access control */

/** Field of the address or of the body for each `argument` of the refusals of the commands. */
const ACCESS_FIELD: Record<string, string> = { user: "userid", token: "name", "password-stdin": "password", "save-connection": "save_connection" };
const accessField = (e: AppError) => {
  const name = String(e.details?.option ?? e.details?.argument ?? "body").replace(/^--/, "");
  return ACCESS_FIELD[name] ?? name;
};

/** A read of the access: a value that the command would refuse is `invalid_argument`, with its field. */
const accessRead = <T extends object>(read: (transport: ProxmoxTransport, input: ApiInput) => Promise<T>) => connectionRead(async (transport, input) => {
  try {
    return await read(transport, input);
  } catch (e) {
    throw e instanceof AppError && e.code === ExitCode.USAGE ? apiError("invalid_argument", e.message, { field: accessField(e) }) : e;
  }
});

const aclQuery = z.strictObject({
  path: z.string().optional().describe("Only the ones given on this path, such as /vms/100."),
  subject: z.string().optional().describe("Only the ones of this user@realm, @group or user@realm!token."),
});
const permissionsQuery = z.strictObject({
  subject: z.string().optional().describe("Who to tell about: user@realm or user@realm!token; without it, the access of the connection."),
  path: z.string().optional().describe("Only this path; without it, every path with a permission."),
});

const expireDate = z.string().optional().describe("Date it stops working, in UTC, as YYYY-MM-DD, or never, the default.");
const dryRun = z.boolean().optional().describe("Answer the plan without creating anything.");
const userBody = z.strictObject({
  userid: z.string().describe("Name of the new user with its realm, user@realm, such as ana@pve."),
  email: z.string().optional().describe("E-mail address."),
  firstname: z.string().optional().describe("First name."),
  lastname: z.string().optional().describe("Last name."),
  comment: z.string().optional().describe("Comment, which everyone who reads the access sees."),
  groups: names("Groups of the user, which must exist"),
  expire: expireDate,
  enabled: z.boolean().optional().describe("False creates it turned off."),
  password: z.string().meta({ writeOnly: true }).optional().describe("Password of the user, 8 to 64 characters, only in the realm pve. It goes only to Proxmox, is never stored or returned, and needs a signed-in session."),
  dry_run: dryRun,
});
const tokenBody = z.strictObject({
  userid: z.string().describe("User of the token, user@realm."),
  name: z.string().describe("Name of the new token, the part after the ! in user@realm!token."),
  comment: z.string().optional().describe("Comment, which everyone who reads the access sees."),
  expire: expireDate,
  privsep: z.boolean().optional().describe("True, the default, gives the token only what is given to it; false, every privilege of its user."),
  save_connection: z.string().optional().describe("Keep the secret in the vault as a new connection with this name, to the same server, and do not answer it."),
  dry_run: dryRun,
});

/** The refusals of the commands as 409 for a repeated name and 422 for an invalid field. */
function accessError(e: unknown): unknown {
  if (!(e instanceof AppError) || e.code !== ExitCode.USAGE) return readError(e);
  // A refusal of the new connection has `field`, and what it names is `save_connection`.
  const saving = e.details?.field !== undefined;
  const field = saving ? "save_connection" : accessField(e);
  if (e.details?.reason === "exists") return new ApiError("conflict", saving ? e.message : `${e.message.split(":")[0]}: use another name.`, { field }, {}, 409);
  return invalid(field, e.message.replace(PASSWORD_WAYS, "Send it in the field password.").replace("--save-connection", "save_connection"));
}

async function createUser(input: ApiInput): Promise<Answer> {
  waitForServer(input);
  const { dry_run = false, enabled, groups, ...values } = await readSecretBody(userBody, input);
  if (values.password !== undefined) requireSignedIn(input);
  const connection = requireNamed(input);
  const request: UserCreateRequest = { ...values, connection: connection.name, groups: commas(groups), disabled: enabled === false };
  const answer = (plan: UserCreatePlan) => ({ connection: connection.name, dryRun: dry_run, changed: !dry_run, plan });
  try {
    const transport = openTransport(connection, depsOf(input.runtime));
    const plan = await planUserCreate(transport, request);
    if (dry_run) return new Answer(200, answer(plan));
    const { value } = await logged({ json: false }, "access user create", `${connection.name}/${plan.userid}`, () => runUserCreate(transport, request));
    return new Answer(201, answer(value.plan));
  } catch (e) {
    throw accessError(e);
  }
}

/** The only place of the API with the secret of a token: this answer, once. */
async function createToken(input: ApiInput): Promise<Answer> {
  waitForServer(input);
  if (!signedIn(input.ctx)) throw apiError("session_required", "A token is created only from a signed-in session, not with the API key, because the answer has its secret.");
  const { dry_run = false, save_connection, ...values } = await readSecretBody(tokenBody, input);
  const connection = requireNamed(input);
  const deps = depsOf(input.runtime);
  const answer = (plan: TokenCreatePlan, result?: TokenCreateResult) => ({
    connection: connection.name, dryRun: dry_run, changed: !dry_run, plan, tokenid: plan.tokenid,
    secret: result?.secret ?? null, savedConnection: result?.savedConnection ?? null, hint: result?.hint ?? null,
  });
  try {
    const request: TokenCreateRequest = { ...values, connection: connection.name, saver: save_connection === undefined ? undefined : connectionSaver(connection, save_connection, deps) };
    const transport = openTransport(connection, deps);
    const plan = await planTokenCreate(transport, request);
    if (dry_run) return new Answer(200, answer(plan));
    const { value } = await logged({ json: false }, "access token create", `${connection.name}/${plan.tokenid}`, () => runTokenCreate(transport, request));
    return new Answer(201, answer(value.plan, value));
  } catch (e) {
    throw accessError(e);
  }
}

/* ---------------------------------------------------------------- Firewall */

const levelNode = z.string().optional().describe("The firewall of this node, instead of the one of the datacenter.");
const levelGuest = z.string().optional().describe("The firewall of the VM or container with this vmid, instead of the one of the datacenter.");
/** Strict, as the others: a level that the read does not have is refused, not left out. The handler checks the values, to answer `invalid_argument`. */
const hostQuery = z.strictObject({ node: levelNode, guest: levelGuest });
const rulesQuery = z.strictObject({ node: levelNode, guest: levelGuest, group: z.string().optional().describe("The rules of this security group. Only one of node, guest and group.") });
const guestQuery = z.strictObject({ guest: levelGuest });
const logQuery = z.strictObject({ node: levelNode, guest: levelGuest, lines: z.string().optional().describe("How many of the last lines, a whole number from 1; 50 by default. The log needs node or guest.") });
const noQuery = z.strictObject({});

/** The one level of the address; the datacenter without any. */
function scopeOf(query: Record<string, unknown>): RuleScope {
  const { node, guest, group } = query as { node?: string; guest?: string; group?: string };
  const sent = Object.entries({ node, guest, group }).filter(([, value]) => value !== undefined).map(([name]) => name);
  if (sent.length > 1) throw apiError("invalid_argument", "Use only one of node, guest and group.", { field: sent[0] });
  if (node !== undefined) return { kind: "node", node };
  if (guest !== undefined) return { kind: "guest", vmid: vmidFilter(guest, "guest") };
  return group === undefined ? { kind: "cluster" } : { kind: "group", group };
}

/** A read of the firewall in its level: a value that the command would refuse is `invalid_argument`, with its field. */
const firewallRead = <T extends object, S extends RuleScope = FirewallScope>(read: (transport: ProxmoxTransport, connection: string, scope: S, input: ApiInput) => Promise<T>) => connectionRead(async (transport, input) => {
  try {
    // Only the query of the rules has `group`.
    return await read(transport, input.params.connection!, scopeOf(input.query) as S, input);
  } catch (e) {
    if (!(e instanceof AppError) || e.code !== ExitCode.USAGE) throw e;
    throw apiError("invalid_argument", e.message.replace(/--(?=[a-z])/g, ""), { field: String(e.details?.option ?? e.details?.argument ?? "query").replace(/^--/, "") });
  }
});

const readFirewallLog = firewallRead((transport, connection, scope, { query }) => {
  const { lines = "50" } = query as z.infer<typeof logQuery>;
  if (!/^\d{1,6}$/.test(lines) || Number(lines) < 1) throw apiError("invalid_argument", `Invalid lines "${lines}". Use a whole number, 1 or higher.`, { field: "lines" });
  return readLog(transport, connection, scope, { lines: Number(lines) });
});

/* ---------------------------------------------------------------- Cluster */

async function readHaResource(input: ApiInput): Promise<{ connection: string; resource: HaResource }> {
  const vmid = vmidFilter(input.params.vmid ?? "");
  return connectionRead(async (transport) => {
    try {
      return { resource: await getHaResource(transport, vmid) };
    } catch (e) {
      // What is missing is the resource: the machine may exist, out of the high availability.
      throw e instanceof ProxmoxError && e.kind === "not-found" ? new ApiError("not_found", e.message, { kind: e.kind, ...e.details }, {}, 404) : e;
    }
  })(input);
}

/* ------------------------------------------------------------------ Disks */

/** Strict, as the others. The handler checks the values, to answer `invalid_argument`. */
const poolKind = z.string().optional().meta({ enum: [...DISK_POOL_KINDS] });
const disksQuery = z.strictObject({
  node: z.string().optional().describe("Only this node; without it, every node that is online."),
  unused: z.string().optional().meta({ enum: ["true", "false"] }).describe("true answers only the disks without any use, the ones a new pool takes."),
});
const diskQuery = z.strictObject({
  node: z.string().optional().describe("Node of the disk; optional when the connection has only one."),
  disk: z.string().optional().describe("Needed: path of the whole disk, such as /dev/sda."),
});
const poolsQuery = z.strictObject({
  node: z.string().optional().describe("Only this node; without it, every node that is online."),
  kind: poolKind.describe("Only the pools of this kind."),
});
const poolQuery = z.strictObject({
  node: z.string().optional().describe("Node of the pool; needed when more than one has a pool with the name."),
  kind: poolKind.describe("Kind of the pool; needed when more than one has the name."),
  name: z.string().optional().describe("Needed: name of the pool."),
  volume_group: z.string().optional().describe("Volume group of an LVM-thin pool; needed when two groups have one with the name."),
});

/** A value that the command would refuse is `invalid_argument`, with its field. */
function usageError(e: unknown): unknown {
  if (!(e instanceof AppError) || e.code !== ExitCode.USAGE) return e;
  const field = String(e.details?.option ?? e.details?.argument ?? "query").replace(/^--/, "");
  if (field === "volume-group") return apiError("invalid_argument", e.message.replace(/--volume-group/g, "volume_group").replace(/--(?=[a-z])/g, ""), { field: "volume_group" });
  return apiError("invalid_argument", e.message.replace(/--(?=[a-z])/g, ""), { field });
}

const disksRead = <T extends object>(needed: string | undefined, read: (transport: ProxmoxTransport, query: Record<string, string | undefined>) => Promise<T>) => (input: ApiInput) => {
  const query = input.query as Record<string, string | undefined>;
  if (needed !== undefined && !query[needed]) throw apiError("invalid_argument", `Send ${needed}.`, { field: needed });
  oneOf(query, "kind", DISK_POOL_KINDS);
  oneOf(query, "unused", ["true", "false"]);
  return connectionRead(async (transport) => {
    try {
      return await read(transport, query);
    } catch (e) {
      throw usageError(e);
    }
  })(input);
};

const readDisks = disksRead(undefined, (transport, { node, unused }): Promise<DiskList> => listDisks(transport, { node, unused: unused === "true" }));
const readDiskDetail = disksRead("disk", async (transport, { node, disk }): Promise<{ disk: DiskDetail }> => ({ disk: await readDisk(transport, { node, path: disk! }) }));
const readPools = disksRead(undefined, (transport, query): Promise<DiskPoolList> => listDiskPools(transport, { node: query.node, kind: oneOf(query, "kind", DISK_POOL_KINDS) }));
const readPoolDetail = disksRead("name", (transport, query): Promise<{ pool: DiskPoolDetail; notes: string[] }> => readDiskPool(transport, { node: query.node, name: query.name!, kind: oneOf(query, "kind", DISK_POOL_KINDS), volumeGroup: query.volume_group }));

/* ------------------------------------------------------------------- Node */

/** Strict, as the others. The handler and the core check the values, to answer `invalid_argument`. */
const nodeLines = z.string().optional().describe(`How many of the last lines, 1 to ${LOG_LINES_MAX}; ${LOG_LINES} by default.`);
const nodeSince = z.string().optional().describe("Only what is newer than this, such as 15m, 2h or 1d.");
const updatesQuery = z.strictObject({ plan: z.string().optional().meta({ enum: ["true", "false"] }).describe("true also answers guide, which tells a person how to install the updates. It only reads.") });
const changelogQuery = z.strictObject({ package: z.string().optional().describe("Needed: name of a package with an update.") });
const nodeLogQuery = z.strictObject({ lines: nodeLines, since: nodeSince, service: z.string().optional().describe("Only the lines of this service. Without since, only the last 5000 lines of the node are searched.") });
const tasksQuery = z.strictObject({
  errors: z.string().optional().meta({ enum: ["true", "false"] }).describe("true answers only the ones that failed or were cut."),
  type: z.string().optional().describe("Only this type, such as vzdump or qmstart."),
  user: z.string().optional().describe("Only the ones of the users whose name has this text."),
  since: nodeSince,
  limit: z.string().optional().describe(`How many to answer, 1 to ${TASK_LIMIT_MAX}; ${TASK_LIMIT} by default.`),
  vmid: z.string().optional().describe("Only the ones of this VM or container."),
});
const taskQuery = z.strictObject({ upid: z.string().optional().describe("Needed: identifier of the task, which starts with UPID: and has the node in it."), lines: nodeLines });

type NodeQuery = Record<string, string | undefined>;

/** A read of the node of the address. `check` refuses what is missing or invalid before the server is called. */
const nodeRead = <T extends object>(read: (transport: ProxmoxTransport, node: string, query: NodeQuery, now?: Date) => Promise<T>, check?: (query: NodeQuery, node: string) => void) => (input: ApiInput) => {
  const query = input.query as NodeQuery;
  const node = input.params.node ?? "";
  check?.(query, node);
  return connectionRead(async (transport) => {
    try {
      return await read(transport, node, query, proxmoxDeps.now?.());
    } catch (e) {
      throw usageError(e);
    }
  })(input);
};
const needs = (query: NodeQuery, field: string) => {
  if (!query[field]) throw apiError("invalid_argument", `Send ${field}.`, { field });
};

/** With `plan`, one read brings both: the guide has the list and its date. */
const readUpdates = nodeRead(async (transport, node, { plan }) => {
  if (plan !== "true") return { node, ...(await listNodeUpdates(transport, node)) };
  const guide = await readUpdateGuide(transport, node);
  return { node, updates: guide.updates, refreshedAt: guide.refreshedAt, guide };
}, (query) => void oneOf(query, "plan", ["true", "false"]));

const readTasks = nodeRead(async (transport, node, { errors, vmid, ...filter }, now) => ({ node, tasks: await listNodeTasks(transport, node, { ...filter, errors: errors === "true", vmid: vmid === undefined ? undefined : vmidFilter(vmid) }, now) }), (query) => {
  oneOf(query, "errors", ["true", "false"]);
  if (query.vmid !== undefined) vmidFilter(query.vmid);
});

const readTask = nodeRead(async (transport, _node, { upid, lines }) => ({ task: await readNodeTask(transport, upid!, { lines }) }), (query, node) => {
  needs(query, "upid");
  const own = query.upid!.match(/^UPID:([^:]+):/)?.[1];
  if (own !== undefined && own !== node) throw apiError("invalid_argument", `This task is of the node ${own}, not of ${node}.`, { field: "upid" });
});

/* ----------------------------------------------------------------- History */

/** Strict, as the others. The core checks the values, to answer `invalid_argument`. */
const timeframe = (fallback: string) => z.string().optional().meta({ enum: [...METRIC_TIMEFRAMES] }).describe(`Period of the history; ${fallback} by default.`);
const historyFields = (metrics: MetricName[]) => ({
  timeframe: timeframe("day"),
  cf: z.string().optional().meta({ enum: [...METRIC_CONSOLIDATIONS] }).describe("Whether each point is the average or the maximum of its time; average by default."),
  metric: z.string().optional().describe(`Only these metrics, with commas or repeated: ${metrics.join(", ")}.`),
  points: z.string().optional().describe(`Points of each metric at most, 1 to ${METRIC_POINTS_MAX}; ${METRIC_POINTS} by default.`),
});
const nodeMetricsQuery = z.strictObject({ node: z.string().optional().describe("Needed: name of the node."), ...historyFields(NODE_METRICS) });
const guestMetricsQuery = z.strictObject({ vmid: z.string().optional().describe("Needed: id of the VM or container."), ...historyFields(GUEST_METRICS) });
const storageMetricsQuery = z.strictObject({
  storage: z.string().optional().describe("Needed: name of the storage."),
  node: z.string().optional().describe("Node to read it from; needed when each node has its own storage with this name."),
  ...historyFields(STORAGE_METRICS),
});
const topQuery = z.strictObject({
  metric: z.string().optional().meta({ enum: [...TOP_METRICS] }).describe("What to compare; cpu by default."),
  by: z.string().optional().meta({ enum: [...METRIC_CONSOLIDATIONS] }).describe("Order by the average or by the highest point of the period; average by default."),
  node: z.string().optional().describe("Only the guests of this node."),
  limit: z.string().optional().describe(`How many to answer, 1 to ${TOP_LIMIT_MAX}; ${TOP_LIMIT} by default.`),
  timeframe: timeframe("day"),
});
const forecastQuery = z.strictObject({
  storage: z.string().optional().describe("Only this storage."),
  node: z.string().optional().describe("Only the storages of this node."),
  threshold: z.string().optional().describe(`Percentage of the size that counts as full, 1 to 100; ${FORECAST_THRESHOLD} by default.`),
  timeframe: timeframe("month"),
});

/** A read of the history. What is needed is asked for before the server is called. */
const metricsRead = <T extends object>(needed: string | undefined, read: (transport: ProxmoxTransport, query: NodeQuery, input: ApiInput) => Promise<T>) => (input: ApiInput) => {
  const query = input.query as NodeQuery;
  if (needed !== undefined) needs(query, needed);
  if (query.vmid !== undefined) vmidFilter(query.vmid);
  return connectionRead(async (transport) => {
    try {
      return await read(transport, query, input);
    } catch (e) {
      throw usageError(e);
    }
  })(input);
};

/** The query keeps only the last of a repeated parameter, so the metrics come from the address. */
const historyOf = ({ timeframe, cf, points }: NodeQuery, { ctx }: ApiInput): HistoryRequest => ({ timeframe, cf, points, metrics: ctx.url.searchParams.getAll("metric").flatMap((list) => list.split(",")) });

const readNodeHistory = metricsRead("node", async (transport, query, input): Promise<{ metrics: MetricHistory }> => ({ metrics: await readNodeMetrics(transport, query.node!, historyOf(query, input)) }));
const readGuestHistory = metricsRead("vmid", async (transport, query, input): Promise<{ metrics: MetricHistory }> => ({ metrics: await readGuestMetrics(transport, input.params.connection!, vmidFilter(query.vmid!), historyOf(query, input)) }));
const readStorageHistory = metricsRead("storage", async (transport, query, input): Promise<{ metrics: MetricHistory }> => ({ metrics: await readStorageMetrics(transport, query.storage!, { node: query.node, ...historyOf(query, input) }) }));
const readTop = metricsRead(undefined, async (transport, query) => ({ top: await topConsumers(transport, query) }));
const readForecast = metricsRead(undefined, async (transport, query) => ({ forecast: await forecastStorage(transport, query, proxmoxDeps.now?.()) }));

/* ---------------------------------------------------------------- Schemas */

const count = z.number().nullable();
const word = z.string().nullable();
const customFile = z.object({ volume: z.string(), exists: z.boolean().nullable().describe("Null when the token cannot tell.") }).nullable();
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
const accessSchema = z.object({
  checked: z.boolean().describe("False when the permissions of the token could not be read: then nothing is claimed."),
  tokenId: word, user: word, privsep: z.boolean().nullable(),
  canSeeGuests: z.boolean(), canSeeNodes: z.boolean(), canSeeStorage: z.boolean(), canCreate: z.boolean(), canPower: z.boolean(),
  missing: z.array(z.string()).describe("Privileges to see that the token holds on no path."),
  userMissing: z.boolean().describe("The fix also gives the role to the user of the token."),
});
const connectionFields = {
  name: z.string(), mode: z.enum(["api", "local"]), url: word, tokenId: word, tlsVerify: z.boolean(), testedAt: word, version: word,
};
const overviewFields = {
  state: z.enum(SERVER_STATES).describe("connected, no-permission (signs in but the token sees nothing) or unreachable."),
  access: accessSchema.nullable(),
  tls: z.object({ verify: z.boolean(), validCertificate: z.boolean().nullable().describe("With the check off: whether the certificate passed a real check; null when unknown.") }),
};
const overviewSchema = z.object({
  connections: z.array(z.object({
    ...connectionFields,
    ...overviewFields,
    nodes: z.array(nodeSchema),
    guests: z.array(z.object({ ...guestFields, thisMachine: z.boolean().describe("The VM where SetupVibe runs, recognised by the MAC of its cards."), mac: word })),
    storage: z.array(storageSchema),
    error: z.object({ kind: z.string().describe("unauthorized, forbidden, tls, unreachable, timeout, not-found, unexpected-response, permission or credentials."), reason: z.string().optional().describe("`expired` when kind is tls because the certificate expired."), message: z.string() }).nullable().describe("Why this connection could not be read; its lists are then empty."),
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
    thisMachine: z.boolean().describe("The VM where SetupVibe runs, recognised by the MAC of its cards."),
    mac: word,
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
      customFiles: z.object({ user: customFile, network: customFile, meta: customFile, vendor: customFile }).optional().describe("Only with files in `custom`: the same ones by part, each one with whether it exists."),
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
    volume: z.string().describe("Volume, storage:iso/file, storage:vztmpl/file or storage:import/file: what a creation takes."),
    name: z.string().describe("Name of the file."),
    kind: z.enum(ALL_IMAGE_KINDS).describe("iso, template (of a container) or disk, a disk image that becomes a template of a VM."),
    format: z.string().optional().describe("Only in a disk image: qcow2, raw or vmdk."),
    storage: z.string(),
    node: z.string().describe("Node it was read from; a shared storage is read from one node only."),
    sizeBytes: count,
  })).describe("By kind and name."),
});
const targetsSchema = z.object({
  connection: z.string(),
  targets: z.array(z.object({
    node: z.string().describe("Node of the storage; a shared one has a line per node."),
    storage: z.string().describe("Name of the storage."),
    type: z.string().describe("Type of the storage, as Proxmox writes it."),
    contents: z.array(z.enum(FILE_CONTENTS)).describe("What it takes: iso, vztmpl (container templates), import (disk images) and snippets."),
    folderBased: z.boolean().describe("Whether it is a folder of the node; only these receive a file."),
    active: z.boolean().describe("Whether the node reaches it now."),
    availableBytes: count.describe("Free space."),
    totalBytes: count.describe("Size of the storage."),
  })).describe("By node and storage."),
  offlineNodes: z.array(z.string()).describe("Nodes that are off, not read."),
  nodesNotRead: z.array(z.string()).describe("Nodes that are on and did not answer."),
});
const snippetUsers = z.array(z.object({
  vmid: z.number().describe("Id of the VM."),
  name: z.string().describe("Name of the VM."),
  node: z.string().describe("Node of the VM."),
  parts: z.array(z.string()).describe("Parts of the cloud-init that come from it: user, network, meta or vendor."),
}));
const snippetFields = {
  volume: z.string().describe("Volume, storage:snippets/file."),
  name: z.string().describe("Name of the file."),
  storage: z.string().describe("Storage of the file."),
  node: z.string().describe("Node it was read from; a shared storage is read from one node only."),
  sizeBytes: count.describe("Size of the file."),
};
const snippetsSchema = z.object({
  connection: z.string(),
  snippets: z.array(z.object({ ...snippetFields, usedBy: snippetUsers.describe("VMs that have it in their cloud-init.") })).describe("By volume. An API token only sees them with the privilege Datastore.Allocate on the storage."),
  offlineNodes: z.array(z.string()).describe("Nodes that are off, not read."),
  unchecked: z.array(z.number()).describe("VMs whose configuration could not be read, so they may use one too."),
});
const snippetContentSchema = z.object({
  connection: z.string(),
  snippet: z.object({
    ...snippetFields,
    path: z.string().describe("Path of the file on the node."),
    content: z.string().describe("Content, with the passwords and the private keys masked."),
    masked: z.boolean().describe("Always true here."),
  }).describe("The snippet and its content."),
});
const planned = { connection: z.string(), dryRun: z.boolean().describe("Whether it is only the plan."), changed: z.boolean().describe("Whether the file was saved.") };
const snippetSavedSchema = z.object({
  ...planned,
  plan: z.object({
    connection: z.string(), node: z.string(), storage: z.string(), name: z.string(), volume: z.string(),
    path: z.string().describe("Path of the file on the node."),
    from: word.describe("Always null here: the content came with the request."),
    sizeBytes: z.number().describe("Size of the content."),
    exists: z.boolean().describe("The snippet is there already: saving it needs `overwrite`."),
    overwrite: z.boolean(),
    usedBy: snippetUsers.describe("VMs that have it in their cloud-init."),
    unchecked: z.array(z.number()).describe("VMs whose configuration could not be read, so they may use it too."),
    warning: word,
    runs: z.array(z.unknown()).describe("Always empty: the file is saved on the node, without a request."),
  }).describe("Everything about the file, except its content."),
});
const uploadPlanSchema = z.object({
  ...planned,
  plan: z.object({
    connection: z.string(), node: z.string(), storage: z.string(), kind: z.enum(ALL_IMAGE_KINDS),
    file: word.describe("Always null here: the file comes in the body."),
    filename: z.string(),
    volume: z.string().describe("Volume that the file will have."),
    sizeBytes: z.number().describe("Size of the file, by the Content-Length."),
    availableBytes: count.describe("Free space of the storage."),
    exists: z.boolean().describe("The volume is there already: the upload needs `overwrite`."),
    overwrite: z.boolean(),
    checksum: word,
    checksumAlgorithm: z.enum(CHECKSUM_ALGORITHMS).nullable(),
    folder: word.describe("Folder of the node, on a local connection."),
    warning: word,
    runs: z.array(z.unknown()).describe("Request that takes the file to Proxmox; empty on a local connection."),
  }),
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
const storageFieldsSchema = (of: string) => z.object({
  path: word.optional().describe("Folder of a dir."),
  server: word.optional().describe("Server of an nfs, cifs or pbs."),
  export: word.optional().describe("Path that the NFS server exports."),
  share: word.optional().describe("Share of the CIFS server."),
  datastore: word.optional().describe("Datastore of the Proxmox Backup Server."),
  namespace: word.optional().describe("Namespace of the datastore."),
  username: word.optional().describe("User of a cifs or pbs."),
  domain: word.optional().describe("Domain of the user of a cifs."),
  smbVersion: word.optional().describe("Version of the SMB protocol of a cifs."),
  fingerprint: word.optional().describe("SHA-256 fingerprint of the certificate of a pbs."),
  mountOptions: word.optional().describe("Mount options, with any password masked."),
  vgname: word.optional().describe("Volume group of an lvm or lvmthin."),
  thinpool: word.optional().describe("Thin pool of an lvmthin."),
  pool: word.optional().describe("Pool or dataset of a zfspool."),
  pruneBackups: word.optional().describe("Backups to keep, such as keep-last=3."),
}).describe(of);
const definitionFields = {
  name: z.string().describe("Name of the storage."),
  type: z.enum(STORAGE_TYPES).describe("Type; other is what is only read, such as Ceph and iSCSI."),
  rawType: z.string().describe("Type as Proxmox writes it, such as rbd."),
  content: z.array(z.string()).describe("What it takes, such as images, iso and backup."),
  nodes: z.array(z.string()).nullable().describe("Nodes it is for; null is every node."),
  shared: z.boolean().describe("Whether every node sees the same content."),
  enabled: z.boolean().describe("Whether it is on."),
  editable: z.boolean().describe("False on a type that is only read."),
  system: z.boolean().describe("True on local, which is neither removed nor turned off."),
  hasPassword: z.boolean().describe("Whether it has a password, deduced from the type and the user because Proxmox does not tell; its value never comes out."),
  hasEncryptionKey: z.boolean().describe("Whether it has an encryption key; its value never comes out."),
  fields: storageFieldsSchema("Fields of its type; null is not set."),
  usage: z.array(z.object({
    node: z.string().describe("Node that was read."),
    active: z.boolean().describe("Whether the node reaches it."),
    total: count.describe("Bytes; null while it is not active."),
    used: count.describe("Bytes in use."),
    available: count.describe("Bytes free."),
  })).describe("Use on each node that is online, of the ones it is for."),
};
const storagesSchema = z.object({
  connection: z.string(),
  storages: z.array(z.object(definitionFields)).describe("By name."),
  offlineNodes: z.array(z.string()).describe("Nodes that were not read because they are not online."),
  nodesNotRead: z.array(z.string()).describe("Nodes that are online and did not answer."),
});
const storageDetailSchema = z.object({
  connection: z.string(),
  storage: z.object({
    ...definitionFields,
    usedBy: z.object({
      nodes: z.array(z.object({ node: z.string(), disks: z.number(), images: z.number(), backups: z.number(), snippets: z.number() })).describe("Volumes on each node; a shared storage is read from one node only."),
      nodesNotRead: z.array(z.string()).describe("Nodes whose volumes could not be read."),
      guests: z.array(z.object({ vmid: z.number(), name: z.string(), type: z.enum(GUEST_TYPES), node: z.string(), status: z.enum(GUEST_STATUSES), running: z.boolean() })).describe("Machines with a disk in it, also a detached one: with any, it is not removed."),
      guestsNotRead: z.array(z.number()).describe("Machines whose configuration could not be read, and may use it too."),
      jobs: z.array(z.object({ id: z.string(), schedule: word, enabled: z.boolean() })).nullable().describe("Backup jobs that save to it; null when they could not be read."),
    }).describe("What uses the storage."),
  }),
});
const storageCreatedSchema = z.object({
  connection: z.string(),
  dryRun: z.boolean().describe("True when it is only the plan."),
  changed: z.boolean().describe("Whether the storage was created."),
  plan: z.object({
    connection: z.string(), name: z.string(), type: z.enum(EDITABLE_STORAGE_TYPES), content: z.array(z.string()),
    contentDefault: z.boolean().describe("Whether the content is the default of the type."),
    nodes: z.array(z.string()).nullable().describe("Null is every node."),
    enabled: z.boolean(),
    fields: storageFieldsSchema("Fields that were sent."),
    password: z.literal("set").nullable().describe("`set` when a password goes along; its value never comes out."),
    note: word.describe("What has to be ready on the node."),
    warning: word,
    method: z.string(), path: z.string(),
    params: z.record(z.string(), z.unknown()).describe("What goes to Proxmox, without the password."),
  }),
});
const storageSecretSchema = z.object({ connection: z.string(), storage: z.string(), changed: z.boolean(), password: z.literal("changed").describe("Only says that it was changed.") });
const complete = z.boolean().describe("False when Proxmox may have left out what this token cannot see.");
const expireField = word.describe("Date it stops working, YYYY-MM-DD in UTC; null does not expire.");
const accessTokenSchema = z.object({
  tokenid: z.string().describe("Identifier, user@realm!name."),
  userid: z.string().describe("User of the token."),
  name: z.string().describe("Name, the part after the !."),
  comment: word.describe("Comment."),
  expire: expireField,
  privsep: z.boolean().describe("Whether it has only what is given to it; false is every privilege of its user."),
  self: z.boolean().describe("Whether it is the token of this connection, which is never removed."),
});
const aclEntrySchema = z.object({
  path: z.string().describe("Path of the permission, such as /vms/100."),
  type: z.enum(["user", "group", "token"]).describe("Who has it."),
  subject: z.string().describe("Name of the user, of the group or of the token."),
  roleid: z.string().describe("Role that was given."),
  propagate: z.boolean().describe("Whether it also goes to what is below the path."),
  self: z.boolean().describe("Whether it reaches the access of this connection: taking it needs `allow-self`."),
});
const accessUserFields = {
  userid: z.string().describe("Name with the realm, user@realm."),
  user: z.string().describe("Name without the realm."),
  realm: z.string().describe("Realm, such as pam or pve."),
  email: word.describe("E-mail address."),
  firstname: word.describe("First name."),
  lastname: word.describe("Last name."),
  comment: word.describe("Comment, with any password masked."),
  groups: z.array(z.string()).describe("Groups it is in."),
  enabled: z.boolean().describe("Whether it is on."),
  expire: expireField,
  self: z.boolean().describe("Whether it is the user of the token of this connection."),
  protected: z.boolean().describe("True on root@pam and on the user of this connection, which are neither removed nor turned off."),
};
const accessRoleFields = {
  roleid: z.string().describe("Name of the role."),
  privs: z.array(z.string()).describe("Its privileges, such as VM.Audit."),
  builtin: z.boolean().describe("Whether it comes with Proxmox, and is neither changed nor removed."),
};
const accessUsersSchema = z.object({ connection: z.string(), users: z.array(z.object({ ...accessUserFields, tokens: z.number().describe("How many API tokens it has.") })).describe("By name."), complete });
const accessUserSchema = z.object({
  connection: z.string(),
  user: z.object({ ...accessUserFields, tokens: z.array(accessTokenSchema).describe("Its API tokens, without their secrets."), permissions: z.array(aclEntrySchema).describe("Given to it and to its groups."), complete }).describe("The user."),
});
const accessGroupsSchema = z.object({
  connection: z.string(),
  groups: z.array(z.object({ groupid: z.string().describe("Name of the group."), comment: word.describe("Comment."), users: z.array(z.string()).describe("Its members.") })).describe("By name."),
  complete,
});
const accessRolesSchema = z.object({ connection: z.string(), roles: z.array(z.object(accessRoleFields)).describe("By name."), privileges: z.array(z.string()).describe("Every privilege that a role can have in this version of Proxmox.") });
const accessRoleSchema = z.object({ connection: z.string(), role: z.object({ ...accessRoleFields, usedBy: z.array(aclEntrySchema).describe("Permissions with this role: with any, it is not removed."), complete }).describe("The role.") });
const accessTokensSchema = z.object({ connection: z.string(), tokens: z.array(accessTokenSchema).describe("By user and name, without their secrets, which Proxmox does not give."), complete });
const accessAclSchema = z.object({ connection: z.string(), acl: z.array(aclEntrySchema).describe("Permissions as they were given, by path."), complete });
const accessPermissionsSchema = z.object({
  connection: z.string(),
  subject: z.string().describe("Who it tells about."),
  paths: z.array(z.object({
    path: z.string().describe("Path."),
    privs: z.array(z.string()).describe("Privileges in effect on it."),
    notPropagated: z.array(z.string()).describe("The ones of them that do not go to what is below it."),
  })).describe("Paths where something is allowed, as Proxmox adds up groups, roles and paths."),
});
const accessRealmsSchema = z.object({
  connection: z.string(),
  realms: z.array(z.object({
    realm: z.string().describe("Name of the realm."),
    type: z.string().describe("Type, such as pam, pve, ldap or openid."),
    comment: word.describe("Comment."),
    storesPassword: z.boolean().describe("Whether Proxmox keeps the password of its users: only then a new user takes one."),
  })).describe("By name."),
});
const creationPlanFields = {
  comment: word.describe("Comment."),
  expire: expireField,
  warning: word.describe("What to know before creating it."),
  method: z.string().describe("Method of the request to Proxmox."),
  path: z.string().describe("Path of the request to Proxmox."),
  params: z.record(z.string(), z.unknown()).describe("What goes to Proxmox, without a password."),
};
const creationFields = { connection: z.string(), dryRun: z.boolean().describe("True when it is only the plan."), changed: z.boolean().describe("Whether it was created.") };
const userCreatedSchema = z.object({
  ...creationFields,
  plan: z.object({
    connection: z.string(), userid: accessUserFields.userid, realm: accessUserFields.realm, email: accessUserFields.email, firstname: accessUserFields.firstname, lastname: accessUserFields.lastname,
    groups: accessUserFields.groups, enabled: accessUserFields.enabled, ...creationPlanFields,
    password: z.literal("set").nullable().describe("`set` when a password goes along; its value never comes out."),
    note: word.describe("What is still missing for it to enter."),
  }).describe("What was sent, or would be."),
});
const tokenCreatedSchema = z.object({
  ...creationFields,
  plan: z.object({
    connection: z.string(), tokenid: accessTokenSchema.shape.tokenid, userid: accessTokenSchema.shape.userid, name: accessTokenSchema.shape.name, privsep: accessTokenSchema.shape.privsep, ...creationPlanFields,
    saveConnection: word.describe("Connection its secret is saved as."),
  }).describe("What was sent, or would be, without the secret."),
  tokenid: accessTokenSchema.shape.tokenid,
  secret: word.describe("Secret of the token, shown once, in this answer, and written nowhere; null in a plan and with `save_connection`."),
  savedConnection: word.describe("Connection the secret was saved as, in the vault."),
  hint: word.describe("What is still missing for the token to be of use."),
});
const levelKind = <K extends string>(kind: K, what: string) => z.literal(kind).describe(what);
const levelSchema = z.union([
  z.object({ kind: levelKind("cluster", "The firewall of the datacenter.") }),
  z.object({ kind: levelKind("node", "The firewall of a node."), node: z.string().describe("Name of the node.") }),
  z.object({
    kind: levelKind("guest", "The firewall of a VM or container."), vmid: z.number().describe("Id of the VM or container."), node: z.string().describe("Node it is on."), type: z.enum(GUEST_TYPES).describe("VM or container."), name: z.string().describe("Its name."),
  }),
  z.object({ kind: levelKind("group", "The rules of a security group."), group: z.string().describe("Name of the group.") }),
]).describe("Whose firewall it is.");
const firewallRuleSchema = z.object({
  pos: z.number().describe("Position in the list, from 0: it identifies the rule in the operations, and the first one that matches decides."),
  direction: z.string().describe("`in`, `out` or, in a rule that uses a security group, `group`; `forward` is only read."),
  action: word.describe("ACCEPT, DROP or REJECT; null in a rule that uses a group."),
  group: word.describe("Security group that the rule uses."),
  macro: word.describe("Service that Proxmox knows, such as SSH."),
  proto: word.describe("Protocol, such as tcp."),
  source: word.describe("Where it comes from: address, network, range, list, +name of an IP set or name of an alias; null is anywhere."),
  dest: word.describe("Where it goes to, with the same forms; null is anywhere."),
  sport: word.describe("Source port, range or list."),
  dport: word.describe("Destination port, range or list."),
  iface: word.describe("Interface of the node, or card of the machine; null is any."),
  log: word.describe("Log level."),
  enabled: z.boolean().describe("Whether it is on."),
  comment: word.describe("Comment."),
  coversManagement: z.boolean().describe("Whether it accepts port 8006 from where SetupVibe connects."),
});
const usedBySchema = z.array(z.object({ place: z.string().describe("Such as `datacenter rule 3` or `guest 100 rule 1`.") })).describe("Rules that use it: with any, it is not removed.");
const notReadSchema = z.array(z.string()).describe("What did not answer, such as `node pve2`, and may use a group too.");
const ipsetEntrySchema = z.object({ cidr: z.string().describe("Address, network or name of an alias."), nomatch: z.boolean().describe("Whether it is left out of the set."), comment: word.describe("Comment.") });
const portExposure = (port: number) => z.object({
  covered: z.boolean().describe("Whether a rule surely accepts it from where SetupVibe connects."),
  by: z.object({ place: z.string().describe("Such as `datacenter rule 0`."), source: word.describe("Where that rule accepts it from; null is anywhere.") }).nullable().describe("The rule that accepts it."),
  reason: word.describe("Why it is not covered."),
}).describe(`Whether the rules of the datacenter and of the node of the connection let SetupVibe reach port ${port}.`);
const firewallSummarySchema = z.object({
  connection: z.string(),
  firewall: z.object({
    level: levelSchema,
    enabled: z.boolean().describe("Whether this firewall is on."),
    effective: z.boolean().nullable().describe("Whether its rules are in effect: with the firewall of the datacenter off, no level has any. Null when the datacenter could not be read."),
    policyIn: word.describe("What is done with what comes in and no rule decides; null on a node, which has no policies."),
    policyOut: word.describe("What is done with what goes out and no rule decides; null on a node."),
    filters: z.object({
      dhcp: z.boolean().describe("The machine gets its address by DHCP."), ipfilter: z.boolean().describe("The machine only uses its own addresses."), macfilter: z.boolean().describe("The machine only uses its own MAC address."),
      ndp: z.boolean().describe("The machine finds its neighbors by IPv6."), radv: z.boolean().describe("The machine announces itself as an IPv6 router."),
    } satisfies Record<(typeof GUEST_FILTERS)[number], z.ZodType>).nullable().describe("Options of a VM or container; null on the other levels."),
    other: z.record(z.string(), z.string()).describe("The other options that are set, as Proxmox has them."),
    counts: z.object({ rules: z.number().describe("Rules."), groups: count.describe("Security groups; only of the datacenter."), aliases: count.describe("Aliases; null on a node."), ipsets: count.describe("IP sets; null on a node.") }).describe("How many of each it has."),
    management: portExposure(8006),
    ssh: portExposure(22),
    builtin: z.object({ exists: z.boolean().describe("Whether it was created."), entries: z.array(ipsetEntrySchema).describe("What it has.") }).nullable().describe("The IP set `management` of the datacenter, which Proxmox accepts by itself; null when it could not be read."),
    cardsWithout: z.array(z.string()).describe("Network cards of the machine without the option firewall, which the rules do not reach."),
  }).describe("The firewall of the level."),
});
const firewallRulesSchema = z.object({
  connection: z.string(),
  level: levelSchema,
  rules: z.array(firewallRuleSchema).describe("In the order they are checked."),
  digest: word.describe("Digest of the list, to send in `expect` when a rule is changed, moved or removed; null on an empty list."),
});
const groupFields = { group: z.string().describe("Name of the group."), comment: word.describe("Comment.") };
const firewallGroupsSchema = z.object({
  connection: z.string(),
  groups: z.array(z.object({ ...groupFields, rules: z.number().describe("How many rules it has."), usedBy: usedBySchema })).describe("By name."),
  notRead: notReadSchema,
});
const firewallGroupSchema = z.object({
  connection: z.string(),
  group: z.object({ ...groupFields, rules: z.array(firewallRuleSchema).describe("In the order they are checked."), digest: firewallRulesSchema.shape.digest, usedBy: usedBySchema }).describe("The group."),
  notRead: notReadSchema,
});
const firewallAliasesSchema = z.object({ connection: z.string(), aliases: z.array(z.object({ name: z.string().describe("Name of the alias."), cidr: z.string().describe("Address or network."), comment: word.describe("Comment.") })).describe("By name.") });
const firewallIpsetsSchema = z.object({ connection: z.string(), ipsets: z.array(z.object({ name: z.string().describe("Name of the IP set."), comment: word.describe("Comment."), entries: z.number().describe("How many entries it has.") })).describe("By name.") });
const firewallIpsetSchema = z.object({ connection: z.string(), ipset: z.object({ name: z.string().describe("Name of the IP set."), comment: word.describe("Comment."), entries: z.array(ipsetEntrySchema).describe("Its entries.") }).describe("The IP set.") });
const firewallMacrosSchema = z.object({ connection: z.string(), macros: z.array(z.object({ macro: z.string().describe("Name, to use in a rule."), description: word.describe("What it is.") })).describe("Services that Proxmox knows.") });
const firewallLogSchema = z.object({ connection: z.string(), level: levelSchema, lines: z.array(z.object({ n: z.number().describe("Number of the line."), text: z.string().describe("The line, as Proxmox wrote it.") })).describe("The last lines, in their order.") });
const clusterStatusSchema = z.object({
  connection: z.string(),
  cluster: z.object({
    clustered: z.boolean().describe("Whether the server is in a cluster."),
    name: word.describe("Name of the cluster; null on a server alone."),
    quorate: z.boolean().nullable().describe("Whether the cluster has quorum; null on a server alone."),
    votes: z.object({ expected: z.number().describe("Votes of every node."), total: z.number().describe("Votes of the nodes that are online."), needed: z.number().describe("Votes the quorum needs.") }).nullable().describe("Votes of the cluster; null on a server alone."),
    nodes: z.array(z.object({
      name: z.string().describe("Name of the node."),
      id: count.describe("Number of the node in the cluster."),
      address: word.describe("Its address."),
      online: z.boolean().describe("Whether it is online."),
      votes: count.describe("Its votes; null on a server alone."),
      local: z.boolean().describe("Whether it is the node that answers this connection, which is never removed through it."),
      links: z.array(z.object({ link: z.number().describe("Number of the link of corosync, from 0."), address: z.string().describe("Address of the node on it.") })).describe("Its links of corosync."),
    })).describe("By name; a server alone has only its own."),
    warning: word.describe("Present when the cluster has no quorum."),
  }).describe("The cluster of the server."),
});
const clusterOptionsSchema = z.object({
  connection: z.string(),
  options: z.array(z.object({
    name: z.enum(CLUSTER_OPTION_NAMES).describe("Name of the option."),
    value: word.describe("Value, with the credential of a proxy masked; null when it is not set."),
    default: z.string().describe("What Proxmox does without it."),
    isDefault: z.boolean().describe("Whether it is as the default."),
  })).describe("The options SetupVibe changes."),
  other: z.array(z.object({ name: z.string().describe("Name, as Proxmox has it."), value: z.string().describe("Value, with secrets masked.") })).describe("The other ones that are set, which SetupVibe only reads."),
  complete: z.boolean().describe("False when Proxmox left some out, for lack of Sys.Audit: the ones shown as default may be set."),
  warning: word.describe("Present when it is not complete."),
});
const joinInfoSchema = z.object({
  connection: z.string(),
  join: z.object({
    cluster: word.describe("Name of the cluster."),
    node: z.string().describe("Node that Proxmox suggests to join through."),
    address: word.describe("Address of that node, for `hostname`."),
    fingerprint: word.describe("SHA-256 fingerprint of its certificate, for `fingerprint`."),
    nodes: z.array(z.object({ name: z.string().describe("Name of the node."), id: count.describe("Number of the node in the cluster."), address: word.describe("Its address."), fingerprint: word.describe("Fingerprint of its certificate."), votes: count.describe("Its votes.") })).describe("Nodes of the cluster, by name."),
  }).describe("What another node needs to join this cluster, without the password."),
});
const haStatusSchema = z.object({
  connection: z.string(),
  ha: z.object({
    quorate: z.boolean().describe("Whether there is quorum."),
    master: word.describe("Node whose manager decides; null when there is none, as before the first resource."),
    masterState: word.describe("State of that manager, such as active."),
    nodes: z.array(z.object({ node: z.string().describe("Name of the node."), state: z.string().describe("State of its manager, such as active or idle.") })).describe("Manager of each node."),
    warning: word.describe("Present when there is no quorum."),
  }).describe("The manager of the high availability."),
});
const haResourceShape = z.object({
  sid: z.string().describe("`vm:<vmid>` or `ct:<vmid>`."),
  vmid: z.number().describe("Id of the VM or container."),
  type: z.enum(["vm", "ct"]).describe("VM or container."),
  name: z.string().describe("Its name; empty when the machine is gone."),
  state: z.string().describe(`What was asked for: ${HA_STATES.join(", ")}.`),
  status: word.describe("How it is now; null before the manager sees it."),
  node: word.describe("Node it is on."),
  group: word.describe("Group it runs in."),
  maxRestart: z.number().describe("Times it is started again on the same node."),
  maxRelocate: z.number().describe("Times it is taken to another node when it does not start."),
  comment: word.describe("Comment."),
});
const haResourcesSchema = z.object({ connection: z.string(), resources: z.array(haResourceShape).describe("By id."), warning: word.describe("Present when there is no quorum.") });
const haResourceSchema = z.object({ connection: z.string(), resource: haResourceShape.describe("The machine in the high availability.") });
const haGroupShape = z.object({
  group: z.string().describe("Name of the group."),
  nodes: z.array(z.object({ node: z.string().describe("Name of the node."), priority: z.number().describe("Priority; the highest is preferred.") })).describe("Its nodes, the preferred ones first."),
  restricted: z.boolean().describe("Whether its machines run on no other node."),
  nofailback: z.boolean().describe("Whether they stay where they are when a preferred node returns."),
  comment: word.describe("Comment."),
  usedBy: z.array(z.string()).describe("`sid` of the machines in it: with any, it is not removed."),
});
const haSupported = z.boolean().describe("False on a server that changed the groups for rules, from Proxmox VE 9 on: no operation of groups works there.");
const haGroupsSchema = z.object({ connection: z.string(), supported: haSupported, groups: z.array(haGroupShape).describe("By name.") });
const haGroupSchema = z.object({ connection: z.string(), supported: haSupported, group: haGroupShape.nullable().describe("The group; null when the server has none.") });
const diskIdentity = {
  path: z.string().describe("Path of the disk, such as /dev/sda; it may be of another disk after a restart."),
  model: word.describe("Model; null when it is not known."),
  serial: word.describe("Serial number, which tells one disk from another."),
  wwn: word.describe("World Wide Name."),
  sizeBytes: count.describe("Size."),
};
const poolKindField = z.enum(DISK_POOL_KINDS).describe("Kind of the pool.");
const diskHealth = word.describe("Health, as Proxmox writes it, such as PASSED; null when the disk does not report it.");
const healthyField = z.boolean().nullable().describe("Whether the health is good; null when it is not reported.");
const diskFields = {
  ...diskIdentity,
  node: z.string().describe("Node of the disk."),
  vendor: word.describe("Vendor."),
  type: z.enum(["hdd", "ssd", "nvme", "usb", "unknown"]).describe("Kind of disk."),
  byId: word.describe("Path by which the disk is the same after a restart."),
  used: word.describe("What Proxmox says of the disk and of its partitions, such as LVM; null without any use."),
  unused: z.boolean().describe("Without use, partitions, mount or owner: what a GPT and a new pool take."),
  system: z.boolean().describe("Of the system of the node: no operation writes to it."),
  gpt: z.boolean().describe("Whether it has a GPT."),
  mounted: z.boolean().describe("Whether the disk or one of its partitions is mounted."),
  pool: z.object({ kind: poolKindField, name: z.string().describe("Name of the pool.") }).nullable().describe("Pool of LVM or ZFS it is part of; null when there is none."),
  partitions: z.array(z.object({
    path: z.string().describe("Path of the partition."),
    sizeBytes: count.describe("Size."),
    used: word.describe("As Proxmox tells it, such as EFI, LVM or ext4; null when it tells none."),
    mounted: z.boolean().describe("Whether it is mounted."),
  })).describe("Its partitions."),
  health: diskHealth,
  healthy: healthyField,
  wearoutUsedPercent: count.describe("Percent of its life already used, from 0 on a new one; null when it does not report it."),
  attention: z.array(z.enum(["health", "wearout"])).describe("What asks for attention: a bad health, or 90 percent or more of wear."),
};
const nodesRead = {
  offlineNodes: z.array(z.string()).describe("Nodes that are offline, left out."),
  nodesNotRead: z.array(z.string()).describe("Nodes that are online and did not answer."),
};
const disksSchema = z.object({
  connection: z.string(),
  disks: z.array(z.object(diskFields)).describe("By node and path."),
  ...nodesRead,
  healthNotRead: z.array(z.string()).describe("Nodes where SMART took too long: their disks come without health and wear."),
});
const diskSchema = z.object({
  connection: z.string(),
  disk: z.object({
    ...diskFields,
    smart: z.object({
      available: z.boolean().describe("False on a disk that reports nothing."),
      health: diskHealth,
      healthy: healthyField,
      type: word.describe("ata brings attributes, and text, of NVMe and SAS, the text."),
      attributes: z.array(z.object({
        id: count.describe("Number of the attribute."),
        name: z.string().describe("Name of the attribute."),
        value: count.describe("Present value."),
        worst: count.describe("Worst value so far."),
        threshold: count.describe("Value from which it fails."),
        failed: word.describe("When it failed, as SMART tells it; null when it did not."),
        raw: word.describe("Raw value."),
        flags: word.describe("Flags."),
      })).describe("Attributes of a SATA disk."),
      text: word.describe("Report of an NVMe or SAS disk."),
      reason: word.describe("Why it could not be read."),
    }).describe("SMART of the disk."),
  }).describe("The disk."),
});
const poolFields = {
  node: z.string().describe("Node of the pool."),
  kind: poolKindField,
  name: z.string().describe("Name of the pool."),
  volumeGroup: word.describe("Volume group of an LVM-thin pool; null on the other kinds."),
  sizeBytes: count.describe("Size."),
  freeBytes: count.describe("Free space."),
  disks: z.array(z.object(diskIdentity)).describe("Disks it is on."),
  disksInferred: z.boolean().describe("True on a directory whose disk is the only one that can be, because Proxmox does not tell it."),
  health: word.describe("Health of a ZFS pool, such as ONLINE; null on the other kinds."),
  healthy: healthyField,
  mountPoint: word.describe("Where a directory is mounted."),
  filesystem: word.describe("File system of a directory."),
  logicalVolumes: count.describe("Logical volumes of an LVM group; null on the other kinds."),
  system: z.boolean().describe("Of the system of the node, or on one of its disks: it is never removed."),
  storages: z.array(z.object({ name: z.string().describe("Name of the storage."), type: z.string().describe("Type, as Proxmox has it."), enabled: z.boolean().describe("Whether it is on.") })).nullable().describe("Storages of Proxmox over the pool; null when they could not be read."),
};
const poolNotes = z.array(z.string()).describe("What could not be read, in sentences.");
const diskPoolsSchema = z.object({ connection: z.string(), pools: z.array(z.object(poolFields)).describe("By node, kind and name."), ...nodesRead, notes: poolNotes });
/** The tree of a ZFS pool, written out: a reference to itself would point outside the document. ZFS nests four levels at most. */
const zfsDevice = (levels: number): z.ZodType => z.object({
  name: z.string().describe("Name of the pool, of the group or of the device."),
  state: word.describe("State, such as ONLINE or DEGRADED."),
  read: count.describe("Read errors."),
  write: count.describe("Write errors."),
  checksum: count.describe("Checksum errors."),
  message: word.describe("What ZFS says of it."),
  children: z.array(levels > 1 ? zfsDevice(levels - 1) : z.record(z.string(), z.unknown())).describe("What it is made of, with the same fields."),
});
const diskPoolSchema = z.object({
  connection: z.string(),
  pool: z.object({
    ...poolFields,
    zfs: z.object({
      state: word.describe("State of the pool."),
      status: word.describe("What is wrong, when something is."),
      action: word.describe("What ZFS says to do."),
      scan: word.describe("Last check or repair."),
      errors: word.describe("Data errors."),
      devices: z.array(zfsDevice(4)).describe("Tree of the devices."),
    }).nullable().describe("State of a ZFS pool; null on the other kinds."),
  }).describe("The pool."),
  notes: poolNotes,
});
const nodeName = z.string().describe("Name of the node.");
const usedOf = (what: string) => z.object({ usedBytes: count.describe("In use."), totalBytes: count.describe("Total.") }).describe(what);
const nodeNotes = z.array(z.string()).describe("What could not be read, in sentences.");
const nodeStatusSchema = z.object({
  connection: z.string(),
  node: z.object({
    name: nodeName,
    status: z.string().describe("online, or unknown when Proxmox does not tell it."),
    version: word.describe("Version of Proxmox VE."),
    kernel: word.describe("Kernel that runs."),
    newestKernel: word.describe("Newest kernel that is installed."),
    rebootPending: z.boolean().nullable().describe("Whether a newer kernel waits for a restart; null when it cannot be known."),
    cpu: z.object({
      model: word.describe("Model."),
      sockets: count.describe("Sockets."),
      cores: count.describe("Cores."),
      threads: count.describe("Threads."),
      used: count.describe("Used fraction, 0 to 1."),
    }).describe("Processor."),
    load: z.array(z.number()).describe("Load of 1, 5 and 15 minutes."),
    memory: usedOf("Memory."),
    swap: usedOf("Swap."),
    rootDisk: usedOf("Disk of the system."),
    uptimeSeconds: count.describe("Time since it started."),
    bootMode: z.enum(["efi", "legacy-bios"]).nullable().describe("How it started."),
    secureBoot: z.boolean().nullable().describe("Whether secure boot is on; null when it did not start by EFI."),
    subscription: z.object({
      status: z.string().describe("Such as active, notfound or expired."),
      level: word.describe("Level."),
      product: word.describe("Product."),
      nextDue: word.describe("Date it ends."),
      message: word.describe("What Proxmox says of it."),
    }).nullable().describe("Subscription, without its key; null when it could not be read."),
    repositories: z.array(z.object({
      file: z.string().describe("File it is in."),
      enabled: z.boolean().describe("Whether it is on."),
      types: z.array(z.string()).describe("Types, such as deb."),
      uris: z.array(z.string()).describe("Addresses, without user and password."),
      suites: z.array(z.string()).describe("Suites."),
      components: z.array(z.string()).describe("Components."),
      comment: word.describe("Comment."),
      enterprise: z.boolean().describe("Whether it only answers a node with a subscription."),
    })).nullable().describe("Repositories of packages; null when they could not be read."),
    warning: word.describe("Present when an enterprise repository is on without a subscription."),
    notes: nodeNotes,
  }).describe("The node."),
});
const nodeServicesSchema = z.object({
  connection: z.string(),
  node: nodeName,
  services: z.array(z.object({
    name: z.string().describe("Name of the service, its id."),
    description: z.string().describe("Description."),
    state: z.enum(["running", "stopped", "failed", "changing", "unknown"]).describe("State."),
    detail: word.describe("State as systemd tells it, such as dead."),
    enabled: z.boolean().nullable().describe("Whether it starts with the node; null when systemd decides it another way."),
    unitState: word.describe("As systemd tells it, such as enabled, static or masked."),
    essential: z.boolean().describe("The connection or the cluster depends on it: it is never stopped here."),
  })).describe("By name."),
});
const nodeUpdateList = z.array(z.object({
  package: z.string().describe("Name of the package."),
  title: word.describe("Title."),
  installed: word.describe("Installed version; null on a package that comes new."),
  version: z.string().describe("New version."),
  origin: word.describe("Where it comes from."),
  reboot: z.boolean().describe("Whether it only works after a restart, as a kernel."),
})).describe("Packages with an update, by name.");
const refreshedField = word.describe("When the list was last read from the repositories, in UTC; null when it is not known.");
const nodeUpdatesSchema = z.object({
  connection: z.string(),
  node: nodeName,
  updates: nodeUpdateList,
  refreshedAt: refreshedField,
  guide: z.object({
    node: nodeName,
    updates: nodeUpdateList,
    refreshedAt: refreshedField,
    kernel: word.describe("Version of the kernel that comes; null without one."),
    reboot: z.boolean().describe("Whether the node needs a restart after it."),
    guests: z.array(z.object({ vmid: z.number().describe("Id."), name: z.string().describe("Name."), type: z.enum(GUEST_TYPES).describe("VM or container.") })).describe("Machines that are on in the node."),
    command: z.string().describe("Command that a person runs on the node."),
    console: z.string().describe("Command of SetupVibe that opens the shell of the node."),
    warning: word.describe("What to know before it."),
    notes: nodeNotes,
  }).optional().describe("Only with plan: how a person installs the updates."),
});
const nodeChangelogSchema = z.object({ connection: z.string(), node: nodeName, package: z.string().describe("Name of the package."), version: z.string().describe("New version."), changelog: z.string().describe("Notes, as text.") });
const nodeDnsSchema = z.object({ connection: z.string(), node: nodeName, dns: z.object({ servers: z.array(z.string()).describe("Up to three addresses, in the order they are asked."), search: word.describe("Search domain.") }).describe("DNS of the node.") });
const nodeTimeSchema = z.object({ connection: z.string(), node: nodeName, time: z.object({ timezone: word.describe("Time zone."), utc: word.describe("Time in UTC."), local: word.describe("Time on the clock of the node, without a zone.") }).describe("Time of the node.") });
const nodeCertificatesSchema = z.object({
  connection: z.string(),
  node: nodeName,
  certificates: z.array(z.object({
    file: z.string().describe("File of the certificate."),
    issuer: word.describe("Who issued it."),
    subject: word.describe("Whose it is."),
    names: z.array(z.string()).describe("Names and addresses it is valid for."),
    notBefore: word.describe("Start, in UTC."),
    notAfter: word.describe("End, in UTC."),
    daysLeft: count.describe("Whole days left; negative after it expired."),
    fingerprint: word.describe("Fingerprint."),
    state: z.enum(["ok", "expiring", "expired", "unknown"]).describe("expiring has less than 30 days left."),
  })).describe("Certificates of the node, never a private key."),
});
const nodeLogSchema = z.object({
  connection: z.string(),
  node: nodeName,
  log: z.object({
    lines: z.array(z.string()).describe("The last lines, the oldest first, with the secrets masked."),
    truncated: z.boolean().describe("Whether the limit left older lines out."),
    note: word.describe("What to know when the search did not see the whole log."),
  }).describe("Log of the system."),
});
const nodeTaskFields = {
  upid: z.string().describe("Identifier of the task."),
  node: nodeName,
  type: z.string().describe("Type, such as vzdump, qmstart or aptupdate."),
  target: word.describe("What it was about, usually a vmid."),
  user: word.describe("Who asked for it."),
  startedAt: word.describe("Start, in UTC."),
  endedAt: word.describe("End, in UTC."),
  durationSeconds: count.describe("How long it took."),
  state: z.enum(["running", "ok", "warning", "failed", "unknown"]).describe("unknown was cut before it could tell its end."),
  status: word.describe("End, as Proxmox tells it, with the secrets masked."),
};
const nodeTasksSchema = z.object({ connection: z.string(), node: nodeName, tasks: z.array(z.object(nodeTaskFields)).describe("The newest first.") });
const nodeTaskSchema = z.object({
  connection: z.string(),
  task: z.object({
    ...nodeTaskFields,
    log: z.object({ lines: z.array(z.string()).describe("The last lines, with the secrets masked."), total: z.number().describe("Lines of the whole log.") }).describe("Log of the task."),
  }).describe("The task."),
});
const metricUnit = z.enum(["ratio", "bytes", "bytes-per-second", "count"]).describe("Unit of the values. ratio is a fraction, 0 to 1, of all the cores of the target.");
const metricWarnings = z.array(z.string()).describe("What was left out or could not be read, in sentences.");
const metricTimeframe = z.enum(METRIC_TIMEFRAMES).describe("Period that was read.");
const guestStatus = z.enum(GUEST_STATUSES).describe("State now.");
const metricHistorySchema = (target: z.ZodObject) => z.object({
  connection: z.string(),
  metrics: z.object({
    target: target.describe("What the history is of."),
    timeframe: metricTimeframe,
    cf: z.enum(METRIC_CONSOLIDATIONS).describe("Whether each point is the average or the maximum of its time."),
    stepSeconds: count.describe("Usual time between two points; null with less than two."),
    times: z.array(z.string()).describe("Start of each point, in UTC."),
    epochs: z.array(z.number()).describe("The same, in seconds since 1970."),
    series: z.array(z.object({
      metric: z.enum([...new Set([...NODE_METRICS, ...GUEST_METRICS, ...STORAGE_METRICS])]).describe("Metric."),
      unit: metricUnit,
      total: count.describe("Latest total, such as the size of the memory; null on a metric without one."),
      totals: z.array(count).nullable().describe("Total at each point, when it changed in the period; null when total holds for all."),
      values: z.array(count).describe("One for each time; null where there is no data."),
      summary: z.object({
        min: z.number().describe("Lowest value."),
        average: z.number().describe("Average, by time."),
        max: z.number().describe("Highest value."),
        last: z.number().describe("Last value with data."),
        maxAt: z.string().describe("When the highest was, in UTC."),
        maxEpoch: z.number().describe("The same, in seconds since 1970."),
        lastAt: z.string().describe("When the last was, in UTC."),
        lastEpoch: z.number().describe("The same, in seconds since 1970."),
        coveragePercent: z.number().describe("Part of the period that has data."),
        percent: z.object({ min: z.number().describe("Lowest."), average: z.number().describe("Average."), max: z.number().describe("Highest."), last: z.number().describe("Last.") }).nullable().describe("The same values as a percentage of the total; null without one."),
        transferredBytes: count.describe("What went through in the period; null when it is not a rate or the points are maximums."),
      }).nullable().describe("Numbers of the whole period, from before the points were reduced; null without data."),
      reason: word.describe("Why there is no summary."),
      trend: z.object({
        direction: z.enum(["rising", "falling", "stable", "unknown"]).describe("unknown has too few points."),
        perDay: count.describe("Change in a day, in the unit of the metric; null when unknown."),
      }).describe("Where it is going."),
    })).describe("One for each metric."),
    warnings: metricWarnings,
  }).describe("The history."),
});
const nodeMetricsSchema = metricHistorySchema(z.object({ kind: z.literal("node").describe("A node."), name: nodeName }));
const guestMetricsSchema = metricHistorySchema(z.object({ kind: z.literal("guest").describe("A VM or container."), vmid: z.number().describe("Id."), name: z.string().describe("Name."), type: z.enum(GUEST_TYPES).describe("VM or container."), node: z.string().describe("Node where it is now."), status: guestStatus }));
const storageMetricsSchema = metricHistorySchema(z.object({ kind: z.literal("storage").describe("A storage."), name: z.string().describe("Name."), node: z.string().describe("Node it was read from."), type: z.string().describe("Type, such as lvmthin."), shared: z.boolean().describe("Whether it is the same on every node.") }));
const topSchema = z.object({
  connection: z.string(),
  top: z.object({
    metric: z.enum(TOP_METRICS).describe("What was compared. network is what came in and went out, and disk-io what was read and written."),
    unit: metricUnit,
    by: z.enum(METRIC_CONSOLIDATIONS).describe("What orders the list."),
    timeframe: metricTimeframe,
    node: word.describe("Node of the guests; null is every node."),
    limit: z.number().describe("How many at most."),
    consumers: z.array(z.object({
      vmid: z.number().describe("Id."),
      name: z.string().describe("Name."),
      type: z.enum(GUEST_TYPES).describe("VM or container."),
      node: z.string().describe("Node where it is now."),
      status: guestStatus,
      cores: count.describe("Its cores; its processor is a fraction of them."),
      average: z.number().describe("Average of the period."),
      max: z.number().describe("Highest point, itself the average of some minutes or hours."),
      maxAt: z.string().describe("When the highest was, in UTC."),
      total: count.describe("Size of its memory; null on the other metrics."),
      percent: z.object({ average: z.number().describe("Average."), max: z.number().describe("Highest.") }).nullable().describe("Percentage of the total; null without one."),
      coveragePercent: z.number().describe("Part of the period that has data."),
    })).describe("The one that used the most first."),
    guestsRead: z.number().describe("Guests whose history was read."),
    guestsWithoutData: z.number().describe("The ones without data in the period, left out."),
    warnings: metricWarnings,
  }).describe("Guests that used the most."),
});
const forecastSchema = z.object({
  connection: z.string(),
  forecast: z.object({
    timeframe: metricTimeframe,
    threshold: z.number().describe("Percentage of the size that counts as full."),
    estimate: z.literal(true).describe("Always true: the numbers are not a promise."),
    note: z.string().describe("The same, in a sentence."),
    storages: z.array(z.object({
      storage: z.string().describe("Name of the storage."),
      node: z.string().describe("Node it was read from; a shared one comes only once."),
      type: z.string().describe("Type, such as lvmthin."),
      shared: z.boolean().describe("Whether it is the same on every node."),
      usedBytes: z.number().describe("In use now."),
      totalBytes: z.number().describe("Size."),
      usedPercent: z.number().describe("Percentage in use now."),
      state: z.enum(["filling", "stable", "shrinking", "insufficient"]).describe("insufficient has less than a week of data."),
      perDayBytes: count.describe("Growth in a day, negative when it shrinks; null without enough history."),
      daysLeft: count.describe("Days to the threshold; null when it does not grow, cannot be told or takes more than ten years."),
      reachesAt: word.describe("About when it gets there, in UTC; null as in daysLeft."),
      overTenYears: z.boolean().describe("Whether it grows but takes more than ten years."),
      reached: z.boolean().describe("Whether the use is already at the threshold."),
      historyDays: z.number().describe("Days with data."),
    })).describe("The first one to fill first."),
    warnings: metricWarnings,
  }).describe("When each storage fills, by a straight line over its history."),
});
const editedSchema = z.object({
  connection: z.object({ ...connectionFields, createdAt: z.string(), warning: z.string().optional().describe("Present when the TLS certificate is not checked.") }),
  changed: z.boolean().describe("Whether anything changed; false writes nothing."),
  tested: z.object({ connection: z.string(), version: z.string(), release: word, nodes: z.number(), testedAt: z.string() }).nullable().describe("Test of the new data; null when it was skipped or nothing changed."),
  changes: z.array(z.object({ field: z.enum(["url", "tokenId", "tlsVerify", "secret"]), from: z.union([z.string(), z.boolean()]).nullable(), to: z.union([z.string(), z.boolean()]).nullable() })).describe("What changed; the secret is only kept or replaced."),
  tokenGoesTo: z.string().optional().describe("New address the stored token is sent to, when the address changed."),
});
const createdSchema = z.object({ connection: z.object({ ...connectionFields, createdAt: z.string(), warning: z.string().optional().describe("Present when the TLS certificate is not checked.") }) });

/* ------------------------------------------------------------------ Groups */

/** Strict, as the others. The handler and the core check the values, to answer `invalid_argument` (spec 0108). */
const poolDetailQuery = z.strictObject({ pool: z.string().optional().describe("Needed: name of the resource pool.") });
const tagDetailQuery = z.strictObject({ tag: z.string().optional().describe("Needed: the tag, as listed by tags.") });
const selectionQuery = z.strictObject({
  action: z.string().optional().meta({ enum: [...BULK_ACTIONS] }).describe("Action to plan for the group; start by default. It only reads."),
  tag: z.string().optional().describe("Only the guests with this tag; repeat it, or send several with commas, for the guests that have all of them."),
  pool: z.string().optional().describe("Only the guests of this resource pool."),
  node: z.string().optional().describe("Only the guests of this node."),
  type: z.string().optional().meta({ enum: [...GUEST_TYPES] }).describe("Only VMs or only containers."),
  vmid: z.string().optional().describe("Only these guests: repeat it, or send several with commas. A vmid that does not exist is refused."),
  parallel: z.string().optional().describe(`How many at a time the run would take, 1 to ${BULK_PARALLEL_MAX}; ${BULK_PARALLEL_DEFAULT} by default.`),
});

/** A read of the groups: a value the command would refuse is `invalid_argument`, with its field. */
const groupRead = <T extends object>(needed: string | undefined, read: (transport: ProxmoxTransport, query: NodeQuery, input: ApiInput) => Promise<T>) => (input: ApiInput) => {
  const query = input.query as NodeQuery;
  if (needed !== undefined) needs(query, needed);
  return connectionRead(async (transport) => {
    try {
      return await read(transport, query, input);
    } catch (e) {
      throw usageError(e);
    }
  })(input);
};

/** The query keeps only the last of a repeated parameter, so the lists come from the address. */
const listOf = ({ ctx }: ApiInput, field: string) => ctx.url.searchParams.getAll(field).flatMap((list) => list.split(",")).map((item) => item.trim()).filter(Boolean);

/** The selection of `proxmox bulk plan`, from the query; the checks are the ones of the command. */
function selectorOf(query: NodeQuery, input: ApiInput): GroupSelector {
  const type = oneOf(query, "type", GUEST_TYPES);
  const tags = listOf(input, "tag");
  const vmids = listOf(input, "vmid").map((raw) => vmidFilter(raw));
  return { ...(tags.length ? { tags } : {}), ...(query.pool ? { pool: query.pool } : {}), ...(query.node ? { node: query.node } : {}), ...(type ? { type } : {}), ...(vmids.length ? { vmids } : {}) };
}

const readSelection = (input: ApiInput) => {
  const query = input.query as NodeQuery;
  const action = oneOf(query, "action", BULK_ACTIONS) ?? "start";
  if (query.parallel !== undefined && !/^\d+$/.test(query.parallel)) throw apiError("invalid_argument", "parallel takes a whole number.", { field: "parallel" });
  const selector = selectorOf(query, input);
  if (!hasSelector(selector)) throw apiError("invalid_argument", "Send at least one of tag, pool, node, type and vmid.", { field: "tag" });
  return groupRead(undefined, async (transport, { parallel }): Promise<{ plan: BulkActionPlan }> => ({
    plan: await planBulkAction(transport, { connection: input.params.connection!, action, selector, parallel: parallel === undefined ? undefined : Number(parallel) }),
  }))(input);
};

const tagColor = z.object({ background: z.string().describe("Background, as hexadecimal."), text: word.describe("Text color, as hexadecimal; null when Proxmox chooses it.") }).nullable().describe("Color of the datacenter for the tag; null without one.");
const poolsSchema = z.object({
  connection: z.string(),
  pools: z.array(z.object({
    poolid: z.string().describe("Name of the pool."),
    comment: word.describe("Comment of the pool; null without one."),
    vms: z.number().describe("How many VMs it has."),
    containers: z.number().describe("How many containers it has."),
    storages: z.number().describe("How many storages it has."),
  })).describe("Resource pools, by name."),
});
const poolDetailSchema = z.object({
  connection: z.string(),
  pool: z.object({
    poolid: z.string().describe("Name of the pool."),
    comment: word.describe("Comment of the pool; null without one."),
    guests: z.array(z.object({
      vmid: z.number().describe("Id of the VM or container."), name: z.string().describe("Name of the guest."), type: z.enum(GUEST_TYPES).describe("vm or lxc."), node: z.string().describe("Node where it is."),
      status: z.enum(GUEST_STATUSES).describe("State of the guest."), template: z.boolean().describe("A template, which never enters an action on a group."),
      cpu: count.describe("Used fraction of the CPU, 0 to 1."), cores: count.describe("Cores of the guest."), memUsedBytes: count.describe("Memory in use, in bytes."), memTotalBytes: count.describe("Memory of the guest, in bytes."),
      diskUsedBytes: count.describe("Disk in use, in bytes."), diskTotalBytes: count.describe("Size of the disk, in bytes."), tags: z.array(z.string()).describe("Tags of the guest."),
    })).describe("VMs and containers of the pool."),
    storages: z.array(z.object({
      storage: z.string().describe("Name of the storage."), node: z.string().describe("Node it is read on."), type: word.describe("Type of the storage."), status: word.describe("State of the storage."),
      usedBytes: count.describe("Space in use, in bytes."), totalBytes: count.describe("Size, in bytes."),
    })).describe("Storages of the pool. A storage may be in several pools."),
    usage: z.object({
      cpuUsed: count.describe("Sum of the cores in use, of the guests that run."), cores: z.number().describe("Sum of the cores of the guests."),
      memUsedBytes: z.number().describe("Sum of the memory in use, in bytes."), memTotalBytes: z.number().describe("Sum of the memory of the guests, in bytes."),
      diskUsedBytes: z.number().describe("Sum of the disk in use, in bytes."), diskTotalBytes: z.number().describe("Sum of the size of the disks, in bytes."),
    }).describe("Use of the pool, summed over its guests."),
  }).describe("The pool with its members and its use."),
});
const tagsSchema = z.object({
  connection: z.string(),
  tags: z.array(z.object({
    tag: z.string().describe("The tag."), count: z.number().describe("How many guests have it."), color: tagColor, registered: z.boolean().describe("Registered in the datacenter."),
  })).describe("Tags in use, by name."),
  rules: z.object({
    registeredTags: z.array(z.string()).describe("Tags registered in the datacenter."),
    userAllow: z.enum(["free", "list", "existing", "none"]).describe("Which tags a user without Sys.Modify may use: any (free), the list (list), the ones in use (existing) or none."),
    userAllowList: z.array(z.string()).describe("Tags of the list, with list."),
    ordering: z.enum(["alphabetical", "config"]).describe("Order Proxmox shows the tags in."),
    caseSensitive: z.boolean().describe("Whether Web and web are two tags."),
    shape: word.describe("Shape of the tag in the web interface of Proxmox."),
    allowedTags: z.array(z.string()).nullable().describe("Tags this token may put; null when it may put any."),
  }).describe("Rules of the datacenter for the tags."),
  warning: word.describe("What the token could not read, such as the registered tags without Sys.Audit; null when it read everything."),
});
/** A guest as the reads of the groups bring it, each field described. */
const groupGuest = {
  vmid: z.number().describe("Id of the VM or container."), name: z.string().describe("Name of the guest."), type: z.enum(GUEST_TYPES).describe("vm or lxc."), node: z.string().describe("Node where it is."),
  status: z.enum(GUEST_STATUSES).describe("State of the guest."), template: z.boolean().describe("A template, which never enters an action on a group."),
  cpu: count.describe("Used fraction of the CPU, 0 to 1."), cores: count.describe("Cores of the guest."), memUsedBytes: count.describe("Memory in use, in bytes."), memTotalBytes: count.describe("Memory of the guest, in bytes."),
  diskUsedBytes: count.describe("Disk in use, in bytes."), diskTotalBytes: count.describe("Size of the disk, in bytes."), uptimeSeconds: count.describe("Seconds since it started; null when it is off."), tags: z.array(z.string()).describe("Tags of the guest."),
};
const tagDetailSchema = z.object({
  connection: z.string(),
  tag: z.string().describe("The tag."),
  color: tagColor,
  registered: z.boolean().describe("Registered in the datacenter."),
  guests: z.array(z.object(groupGuest).partial({ uptimeSeconds: true })).describe("Guests with the tag, also the templates."),
});
const placeOf = { vmid: z.number().describe("Id of the VM or container."), name: z.string().describe("Name of the guest."), type: z.enum(GUEST_TYPES).describe("vm or lxc."), node: z.string().describe("Node where it is."), status: z.enum(GUEST_STATUSES).describe("State of the guest.") };
const selectionSchema = z.object({
  connection: z.string(),
  plan: z.object({
    connection: z.string().describe("Name of the connection."),
    action: z.enum(BULK_ACTIONS).describe("Action planned."),
    selector: z.object({
      tags: z.array(z.string()).optional().describe("Tags, all of them."), pool: z.string().optional().describe("Resource pool."), node: z.string().optional().describe("Node."),
      type: z.enum(GUEST_TYPES).optional().describe("vm or lxc."), vmids: z.array(z.number()).optional().describe("Ids of the guests."),
    }).describe("The criteria, which combine: a guest enters only when it meets all of them."),
    parallel: z.number().describe("How many at a time the run takes."),
    stopOnError: z.boolean().describe("Whether the run stops at the first failure."),
    timeoutSeconds: count.describe("Seconds to wait for each task; null for the default."),
    requiresConfirmCount: z.boolean().describe("Whether the run needs the count of targets typed, in confirm-count: every action but start."),
    targets: z.array(z.object({
      ...placeOf,
      protection: z.boolean().describe("Protection is on: Proxmox does not remove it, and the power actions work."),
      ha: z.boolean().describe("Watched by the high availability: the request goes through its manager."),
      startupOrder: count.describe("Order of boot of the guest; null without one."),
      path: z.string().describe("Request that the run sends for this guest."),
      warnings: z.array(z.string()).describe("What to know about this guest before the run."),
    })).describe("Guests the run acts on, in the order of boot and then of vmid."),
    excluded: z.array(z.object({
      ...placeOf,
      reason: z.enum(["template", "already-in-state", "locked", "unsupported-type", "unreachable"]).describe("Why it is out."),
      detail: z.string().describe("The reason, in words."),
    })).describe("Guests of the criteria that the run leaves out, with the reason."),
    warning: word.describe("What the token may not see; null when it sees every guest."),
  }).describe("Plan of proxmox bulk plan: what the action would do. Nothing is sent."),
});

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
        const transport = openTransport(connection, deps);
        const found = await getGuest(transport, connection.name, vmid);
        // Spec 0121: the VM where SetupVibe runs, by the MAC of its cards; it has to be running to be this machine.
        const mac = connection.mode === "api" && found.status === "running" ? matchOf(Object.fromEntries(found.networks.map((n) => [n.id, `virtio=${n.mac ?? ""}`]))) : null;
        const guest = { ...found, thisMachine: Boolean(mac), mac };
        const { cloudInit } = guest;
        return { connection: connection.name, guest: cloudInit?.custom ? { ...guest, cloudInit: { ...cloudInit, customFiles: await customFilesOf(transport, guest.node, cloudInit.custom) } } : guest };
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
    summary: "ISOs, container templates and disk images of a connection, by kind and name.",
    tag: "proxmox",
    available,
    query: imagesQuery,
    data: imagesSchema,
    errors: [400, 404, 502],
    handler: connectionRead(async (transport, { query }) => ({ images: await listImages(transport, { ...(query as z.infer<typeof imagesQuery>), kinds: ALL_IMAGE_KINDS }) })),
  },
  {
    method: "POST",
    path: "/api/v1/proxmox/:connection/images/upload",
    summary: "Send an image, in the body of the request, to a storage.",
    tag: "proxmox",
    available,
    query: uploadQuery,
    binaryBody: true,
    // The limit is the free space of the storage, which the plan compares.
    maxBody: Number.MAX_SAFE_INTEGER,
    data: z.union([uploadPlanSchema, operationSchema]),
    success: 201,
    errors: [400, 403, 404, 409, 411, 415, 502],
    handler: uploadImage,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/image-targets",
    summary: "Storages of each node that take files, with the free space.",
    tag: "proxmox",
    available,
    query: targetsQuery,
    data: targetsSchema,
    errors: [400, 404, 502],
    handler: filesRead((transport, { query }) => listUploadTargets(transport, query as z.infer<typeof targetsQuery>)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/snippets",
    summary: "Snippets of cloud-init, with the VMs that use each one.",
    tag: "proxmox",
    available,
    query: snippetsQuery,
    data: snippetsSchema,
    errors: [400, 404, 502],
    handler: filesRead(async (transport, { query }) => {
      const { snippets, offlineNodes, unchecked } = await listSnippets(transport, query as z.infer<typeof snippetsQuery>);
      return { snippets, offlineNodes, unchecked };
    }),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/snippets/content",
    summary: "Content of one snippet, with the passwords masked.",
    tag: "proxmox",
    available,
    query: contentQuery,
    data: snippetContentSchema,
    errors: [400, 403, 404, 409, 413, 502],
    handler: readSnippetContent,
  },
  {
    method: "PUT",
    path: "/api/v1/proxmox/:connection/snippets/content",
    summary: "Save the content of a snippet.",
    tag: "proxmox",
    available,
    body: snippetBody,
    // The handler has the limit, to answer `too_large`.
    maxBody: Number.MAX_SAFE_INTEGER,
    data: snippetSavedSchema,
    errors: [400, 403, 404, 409, 413, 502],
    handler: writeSnippet,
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
    method: "GET",
    path: "/api/v1/proxmox/:connection/storages",
    summary: "Defined storages of a connection, with the use on each node.",
    tag: "proxmox",
    available,
    query: storagesQuery,
    data: storagesSchema,
    errors: [400, 403, 404, 502],
    handler: readStorages,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/storages/:storage",
    summary: "One defined storage, with the fields of its type and what uses it.",
    tag: "proxmox",
    available,
    data: storageDetailSchema,
    errors: [403, 404, 502],
    handler: connectionRead(async (transport, { params }) => ({ storage: await getStorage(transport, params.storage ?? "") })),
  },
  {
    method: "POST",
    path: "/api/v1/proxmox/:connection/storages",
    summary: "Create a storage, with the password in the body when it has one.",
    tag: "proxmox",
    available,
    body: storageBody,
    data: storageCreatedSchema,
    success: 201,
    errors: [400, 403, 404, 409, 413, 422, 502],
    handler: createStorage,
  },
  {
    method: "PUT",
    path: "/api/v1/proxmox/:connection/storages/:storage/secret",
    summary: "Change the password of a storage.",
    tag: "proxmox",
    available,
    body: secretBody,
    data: storageSecretSchema,
    errors: [400, 403, 404, 413, 422, 502],
    handler: changeStorageSecret,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/users",
    summary: "Users of Proxmox with groups, state, expiration and number of tokens.",
    tag: "proxmox",
    available,
    data: accessUsersSchema,
    errors: [403, 404, 502],
    handler: accessRead(listUsers),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/users/:userid",
    summary: "One user of Proxmox, with its tokens and the permissions given to it and to its groups.",
    tag: "proxmox",
    available,
    data: accessUserSchema,
    errors: [400, 403, 404, 502],
    handler: accessRead(async (transport, { params }) => ({ user: await getUser(transport, params.userid ?? "") })),
  },
  {
    method: "POST",
    path: "/api/v1/proxmox/:connection/access/users",
    summary: "Create a user of Proxmox, with the password in the body when it has one.",
    tag: "proxmox",
    available,
    body: userBody,
    data: userCreatedSchema,
    success: 201,
    errors: [400, 403, 404, 409, 413, 422, 502],
    handler: createUser,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/groups",
    summary: "Groups of users of Proxmox, with their members.",
    tag: "proxmox",
    available,
    data: accessGroupsSchema,
    errors: [403, 404, 502],
    handler: accessRead(listGroups),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/roles",
    summary: "Roles of Proxmox with their privileges, and every privilege a role can have.",
    tag: "proxmox",
    available,
    data: accessRolesSchema,
    errors: [403, 404, 502],
    handler: accessRead(listRoles),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/roles/:roleid",
    summary: "One role of Proxmox, with the paths and who has it there.",
    tag: "proxmox",
    available,
    data: accessRoleSchema,
    errors: [403, 404, 502],
    handler: accessRead(async (transport, { params }) => ({ role: await getRole(transport, params.roleid ?? "") })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/tokens",
    summary: "API tokens of every user of Proxmox, without their secrets.",
    tag: "proxmox",
    available,
    data: accessTokensSchema,
    errors: [403, 404, 502],
    handler: accessRead(listTokens),
  },
  {
    method: "POST",
    path: "/api/v1/proxmox/:connection/access/tokens",
    summary: "Create an API token of Proxmox, whose secret is only in this answer.",
    tag: "proxmox",
    available,
    body: tokenBody,
    data: tokenCreatedSchema,
    success: 201,
    errors: [400, 403, 404, 409, 413, 422, 502],
    handler: createToken,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/acl",
    summary: "Permissions of Proxmox as they were given, by path.",
    tag: "proxmox",
    available,
    query: aclQuery,
    data: accessAclSchema,
    errors: [400, 403, 404, 502],
    handler: accessRead((transport, { query }) => listAcl(transport, query as z.infer<typeof aclQuery>)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/permissions",
    summary: "Privileges in effect for a user or a token of Proxmox, by path.",
    tag: "proxmox",
    available,
    query: permissionsQuery,
    data: accessPermissionsSchema,
    errors: [400, 403, 404, 502],
    handler: accessRead((transport, { query }) => effectivePermissions(transport, query as z.infer<typeof permissionsQuery>)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/access/realms",
    summary: "Realms of the users of Proxmox, and whether each one keeps the password.",
    tag: "proxmox",
    available,
    data: accessRealmsSchema,
    errors: [403, 404, 502],
    handler: accessRead(async (transport) => ({ realms: await listRealms(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/summary",
    summary: "State, policies and options of a firewall of Proxmox, and whether ports 8006 and 22 are accepted.",
    tag: "proxmox",
    available,
    query: hostQuery,
    data: firewallSummarySchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead(async (transport, connection, scope) => ({ firewall: await getSummary(transport, connection, scope) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/rules",
    summary: "Rules of a firewall of Proxmox or of a security group, in their order, with the digest of the list.",
    tag: "proxmox",
    available,
    query: rulesQuery,
    data: firewallRulesSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead((transport, connection, scope: RuleScope) => listRules(transport, connection, scope)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/groups",
    summary: "Security groups of Proxmox, with how many rules each one has and where it is used.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: firewallGroupsSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead((transport) => listFirewallGroups(transport)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/groups/:group",
    summary: "A security group of Proxmox with its rules and where it is used.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: firewallGroupSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead((transport, _connection, _scope, { params }) => getGroup(transport, params.group ?? "")),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/aliases",
    summary: "Aliases of the firewall of the datacenter or of a machine.",
    tag: "proxmox",
    available,
    query: guestQuery,
    data: firewallAliasesSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead(async (transport, connection, scope) => ({ aliases: await listAliases(transport, connection, scope) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/ipsets",
    summary: "IP sets of the firewall of the datacenter or of a machine.",
    tag: "proxmox",
    available,
    query: guestQuery,
    data: firewallIpsetsSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead(async (transport, connection, scope) => ({ ipsets: await listIpsets(transport, connection, scope) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/ipsets/:name",
    summary: "An IP set of the firewall with its entries.",
    tag: "proxmox",
    available,
    query: guestQuery,
    data: firewallIpsetSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead(async (transport, connection, scope, { params }) => ({ ipset: await getIpset(transport, connection, scope, params.name ?? "") })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/macros",
    summary: "Services that the firewall of Proxmox knows, to use in a rule.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: firewallMacrosSchema,
    errors: [400, 403, 404, 502],
    handler: firewallRead(async (transport) => ({ macros: await listMacros(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/firewall/log",
    summary: "Last lines of the firewall log of a node or of a machine.",
    tag: "proxmox",
    available,
    query: logQuery,
    data: firewallLogSchema,
    errors: [400, 403, 404, 502],
    handler: readFirewallLog,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/cluster/status",
    summary: "Cluster of the server with quorum, votes, nodes and links.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: clusterStatusSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(async (transport) => ({ cluster: await getClusterStatus(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/cluster/options",
    summary: "Options of the datacenter with their value or the default of Proxmox.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: clusterOptionsSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(getClusterOptions),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/cluster/join-info",
    summary: "What another node needs to join the cluster: address and fingerprint, without the password.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: joinInfoSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(async (transport) => ({ join: await getJoinInfo(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/ha/status",
    summary: "Manager of the high availability: its master, the state on each node and the quorum.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: haStatusSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(async (transport) => ({ ha: await getHaStatus(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/ha/resources",
    summary: "Machines the high availability watches, with the state asked for and the present one.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: haResourcesSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(listHaResources),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/ha/resources/:vmid",
    summary: "One machine of the high availability.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: haResourceSchema,
    errors: [400, 403, 404, 502],
    handler: readHaResource,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/ha/groups",
    summary: "Groups of nodes of the high availability, and the machines in each one.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: haGroupsSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead(listHaGroups),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/ha/groups/:group",
    summary: "One group of nodes of the high availability.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: haGroupSchema,
    errors: [400, 403, 404, 502],
    handler: connectionRead((transport, { params }) => getHaGroup(transport, params.group ?? "")),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/disks",
    summary: "Physical disks of the nodes with model, serial, size, use, health and wear.",
    tag: "proxmox",
    available,
    query: disksQuery,
    data: disksSchema,
    errors: [400, 403, 404, 502],
    handler: readDisks,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/disks/detail",
    summary: "One physical disk with its partitions and its SMART.",
    tag: "proxmox",
    available,
    query: diskQuery,
    data: diskSchema,
    errors: [400, 403, 404, 502],
    handler: readDiskDetail,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/disk-pools",
    summary: "LVM groups, LVM-thin pools, ZFS pools and directories over the disks.",
    tag: "proxmox",
    available,
    query: poolsQuery,
    data: diskPoolsSchema,
    errors: [400, 403, 404, 502],
    handler: readPools,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/disk-pools/detail",
    summary: "One pool with its disks and storages and, of ZFS, its state and devices.",
    tag: "proxmox",
    available,
    query: poolQuery,
    data: diskPoolSchema,
    errors: [400, 403, 404, 502],
    handler: readPoolDetail,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/status",
    summary: "State of one node: version, kernel, use, subscription and repositories.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: nodeStatusSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node) => ({ node: await readNode(transport, node) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/services",
    summary: "Services of one node, with the ones the connection depends on.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: nodeServicesSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node) => ({ node, services: await listNodeServices(transport, node) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/updates",
    summary: "Packages of one node with an update and the guide to install them.",
    tag: "proxmox",
    available,
    query: updatesQuery,
    data: nodeUpdatesSchema,
    errors: [400, 403, 404, 502],
    handler: readUpdates,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/updates/changelog",
    summary: "Notes of the new version of a package of one node.",
    tag: "proxmox",
    available,
    query: changelogQuery,
    data: nodeChangelogSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead((transport, node, query) => readPackageChangelog(transport, { node, package: query.package! }), (query) => needs(query, "package")),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/dns",
    summary: "DNS servers and search domain of one node.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: nodeDnsSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node) => ({ node, dns: await readNodeDns(transport, node) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/time",
    summary: "Time zone and time of one node.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: nodeTimeSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node) => ({ node, time: await readNodeTime(transport, node) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/certificates",
    summary: "TLS certificates of one node, with the days left.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: nodeCertificatesSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node, _query, now) => ({ node, certificates: await listNodeCertificates(transport, node, now) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/log",
    summary: "Last lines of the system log of one node, with the secrets masked.",
    tag: "proxmox",
    available,
    query: nodeLogQuery,
    data: nodeLogSchema,
    errors: [400, 403, 404, 502],
    handler: nodeRead(async (transport, node, query, now) => ({ node, log: await readNodeLog(transport, node, query, now) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/tasks",
    summary: "Tasks of one node, the newest first.",
    tag: "proxmox",
    available,
    query: tasksQuery,
    data: nodeTasksSchema,
    errors: [400, 403, 404, 502],
    handler: readTasks,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/nodes/:node/tasks/detail",
    summary: "One task of a node with the last lines of its log.",
    tag: "proxmox",
    available,
    query: taskQuery,
    data: nodeTaskSchema,
    errors: [400, 403, 404, 502],
    handler: readTask,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/metrics/node",
    summary: "History of use of one node, with the summary and the trend of each metric.",
    tag: "proxmox",
    available,
    query: nodeMetricsQuery,
    data: nodeMetricsSchema,
    errors: [400, 403, 404, 502],
    handler: readNodeHistory,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/metrics/guest",
    summary: "History of use of one VM or container, with the summary and the trend of each metric.",
    tag: "proxmox",
    available,
    query: guestMetricsQuery,
    data: guestMetricsSchema,
    errors: [400, 403, 404, 502],
    handler: readGuestHistory,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/metrics/storage",
    summary: "History of the used space of one storage, with its summary and trend.",
    tag: "proxmox",
    available,
    query: storageMetricsQuery,
    data: storageMetricsSchema,
    errors: [400, 403, 404, 502],
    handler: readStorageHistory,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/metrics/top",
    summary: "VMs and containers that used the most processor, memory, network or disk.",
    tag: "proxmox",
    available,
    query: topQuery,
    data: topSchema,
    errors: [400, 403, 404, 502],
    handler: readTop,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/metrics/forecast",
    summary: "Estimate of the days until each storage fills.",
    tag: "proxmox",
    available,
    query: forecastQuery,
    data: forecastSchema,
    errors: [400, 403, 404, 502],
    handler: readForecast,
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/pools",
    summary: "Resource pools with their comment and how many members each has.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: poolsSchema,
    errors: [400, 403, 404, 502],
    handler: groupRead(undefined, async (transport) => ({ pools: await listPools(transport) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/pools/detail",
    summary: "One resource pool with its guests, its storages and the use summed.",
    tag: "proxmox",
    available,
    query: poolDetailQuery,
    data: poolDetailSchema,
    errors: [400, 403, 404, 502],
    handler: groupRead("pool", async (transport, { pool }) => (validatePoolName(pool!), { pool: await getPool(transport, pool!) })),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/tags",
    summary: "Tags in use with how many guests have each, and the rules of the datacenter.",
    tag: "proxmox",
    available,
    query: noQuery,
    data: tagsSchema,
    errors: [400, 403, 404, 502],
    handler: groupRead(undefined, (transport) => listTags(transport)),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/tags/detail",
    summary: "The guests that have one tag.",
    tag: "proxmox",
    available,
    query: tagDetailQuery,
    data: tagDetailSchema,
    errors: [400, 403, 404, 502],
    handler: groupRead("tag", (transport, { tag }) => (validateTagName(tag!), getTag(transport, tag!))),
  },
  {
    method: "GET",
    path: "/api/v1/proxmox/:connection/bulk/selection",
    summary: "The guests that a group of criteria reaches, as an action would take them.",
    tag: "proxmox",
    available,
    query: selectionQuery,
    data: selectionSchema,
    errors: [400, 403, 404, 502],
    handler: readSelection,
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
  {
    method: "PATCH",
    path: "/api/v1/proxmox/connections/:name",
    summary: "Edit a Proxmox connection: address, token or certificate check, tested before it is saved.",
    tag: "proxmox",
    available,
    body: editBody,
    data: editedSchema,
    errors: [400, 403, 404, 413, 422, 502],
    handler: editConnectionRoute,
  },
];
