/**
 * Harness of the web component tests: an in-memory service with the
 * envelopes of specs 0030 and 0031, a WebSocket double and the mount of the
 * whole application at a route.
 */
import "./dom.ts";
import { App } from "../src/app/App.tsx";
import { live } from "../src/lib/live.ts";
import { DEFAULT_PALETTE, isPaletteId, type PaletteId } from "../src/lib/theme.ts";
import { ansibleOutcome, ansiblePlan, ansibleRoute, type AnsibleSample } from "./modules/fixtures.ts";
import { proxmoxMetricsEmpty, proxmoxMetricsRead, type ProxmoxMetricsSample, PVE_METRICS_ROUTE, proxmoxNodeRead, type ProxmoxNodeSample, PVE_NODE_ROUTE, proxmoxDisksEmpty, proxmoxDisksRead, type ProxmoxDisksSample, PVE_DISKS_ROUTE, proxmoxFiles, type ProxmoxFilesSample, proxmoxFilesRoute, PVE_FILES_ROUTE, proxmoxClusterAlone, proxmoxClusterRead, type ProxmoxClusterSample, proxmoxFirewallEmpty, proxmoxFirewallRead, type ProxmoxFirewallSample, proxmoxAccessEmpty, proxmoxAccessRead, proxmoxEffective, proxmoxTokenCreated, proxmoxUserCreated, type ProxmoxAccessSample, proxmoxCloudInitDump, proxmoxInterface, proxmoxJob, proxmoxStorage, proxmoxStorageCreated } from "./modules/fixtures.ts";
import type {
  ItemInfo,
  BundlesData,
  AccountDetails,
  CliEnvelope,
  DockerContainer,
  DockerImage,
  DockerNetwork,
  DockerService,
  DockerStack,
  DockerStackCandidatesResult,
  DockerStackDetail,
  DockerStackGraph,
  DockerStackSourceFile,
  DockerVolume,
  DoctorData,
  HistoryPoint,
  InventoryData,
  LiveStats,
  LogEvent,
  MachineData,
  MachineImportPreviewData,
  MachineRunsData,
  ManagedLocalKeysData,
  ManagedMachinesListData,
  ModuleEntry,
  NetcheckResult,
  OperationStatus,
  Overview,
  PlanStep,
  ProxmoxBackupJobsData,
  ProxmoxBackupsData,
  ProxmoxBridgesData,
  ProxmoxCatalogData,
  ProxmoxCloudInitDumpType,
  ProxmoxData,
  ProxmoxGuestData,
  ProxmoxImagesData,
  ProxmoxSnapshotsData,
  ProxmoxUncoveredData,
  QemuData,
  MigrationStatus,
  RunEvent,
  SecretInfo,
  ProxmoxInterfaceData, ProxmoxNetworkData,
  ProxmoxStoragesData, ProxmoxStorageUse,
  TailscaleData, TailscalePanel, TailscalePrefs,
  TailscaleCredentialData, TailscaleCredentialConnectResult, TailscaleNetworkData, TailscaleNetworkDeviceData, TailscaleNetworkPolicyData, TailscaleNetworkKeyData, TailscaleEnrollRecordData,
  UsersData,
} from "../src/lib/types.ts";

/** How the fake service answers the operations of a test. */
export interface OpsWorld {
  /** Steps of the plan the dry run answers. */
  steps: PlanStep[];
  /** Optional extra `plan` payload merged into `plan.data.plan` (e.g. DeployPlan / RemovePlan warnings). */
  planPayload?: Record<string, unknown> | ((body: any) => Record<string, unknown>);
  /** A plan the command refused carries this envelope. */
  refuse?: CliEnvelope;
  /** argv of a command without a preview: the plan answers `preview: false` with it (spec 0042). */
  noPreview?: string[];
  /** Id of a run that holds the machine: every new operation gets 409 locked. */
  locked?: string;
  /** While true the run stays `running`; the test ends it by setting this to false. */
  hold: boolean;
  /** Events the run reported so far. */
  events: RunEvent[];
  /** How the run ends. */
  outcome: { status: OperationStatus; exit_code: number; result: CliEnvelope | null };
  /** What the plan says about sudo (spec 0036); absent in a plan of an older service. */
  sudo?: { required: boolean; passwordless: boolean };
  /** The sudo password the fake service accepts; another value answers 403 sudo_denied. */
  sudoPassword?: string;
  /** Seconds of the Retry-After of a 429 too_many_attempts, while set. */
  sudoWait?: number;
  /** Called when a run is confirmed, to change the world as the command would. */
  onRun?(body: any): void;
  count: number;
}

/*
 * Bun evaluates CommonJS dependencies before the ES modules that import them,
 * so a static import of React DOM would load it before `./dom.ts` registers
 * the DOM, and React would conclude that no browser exists (no `onChange`).
 * The testing library, which brings React DOM, is loaded here instead, and the
 * test files take `fireEvent`, `waitFor` and `within` from this module.
 */
const { act, cleanup, configure, fireEvent, render, waitFor, within } = await import("@testing-library/react");
// The default of one second fails on a loaded machine; a test that finds what it waits for does not take longer.
configure({ asyncUtilTimeout: 10_000 });
export { act, cleanup, fireEvent, render, waitFor, within };

export const PASSWORD = "senhaforte1234";
/** PIN of the account of every world (spec 0039); not weak. */
export const PIN = "482915";
export const SETUP_CODE = "K7Q2M-9XH4P";
export const API_KEY = "svk_3f9a1c7e5b2d4f6a8c0e1b3d5f7a9c2e";
export const MCP_URL = "http://127.0.0.1:7373/mcp/Zm9vYmFyYmF6cXV4MDEyMzQ1Njc4OWFiY2RlZmdoaWprbG0";

export interface Call {
  method: string;
  path: string;
  query: URLSearchParams;
  body: any;
}

export interface World {
  /** The account: the PIN signs in (spec 0039); the password stays for the Settings tests until they move to the PIN. */
  account?: { username?: string; password?: string; pin?: string };
  session: boolean;
  apiEnabled: boolean;
  dockerEnabled: boolean;
  /** Active machine color theme (`tui.palette`, spec 0055). */
  palette: PaletteId;
  apiKey: SecretInfo;
  mcpUrl: SecretInfo;
  edition: string;
  defaultEdition: string;
  hostname: string;
  tui?: { language?: string; theme?: string; palette?: PaletteId };
  stats?: LiveStats;
  history: HistoryPoint[];
  overview?: Overview;
  inventory?: InventoryData;
  /** Install bundles (spec 0051); without them the route answers 404, as on Windows and WSL. */
  bundles?: BundlesData;
  /** Sheets of GET /api/v1/inventory/:id (spec 0052); an item of `inventory` without one gets a sheet derived from its row. */
  items?: Record<string, ItemInfo>;
  users?: UsersData;
  accountDetails?: Record<string, AccountDetails>;
  doctor?: DoctorData;
  logs?: { runs: string[]; events: Record<string, LogEvent[]> };
  tailscale?: TailscaleData;
  /** Answer of GET /api/v1/tailscale/prefs (spec 0049). */
  tailscalePrefs?: TailscalePrefs;
  /** Answer of GET /api/v1/tailscale/panel (spec 0054). */
  tailscalePanel?: TailscalePanel;
  /** Answer of GET /api/v1/tailscale/credential (spec 0117). */
  tailscaleCredential?: TailscaleCredentialData | { status: number; code: string; message?: string };
  /** Answer of POST /api/v1/tailscale/credential (spec 0117). */
  onConnectTailscaleCredential?: (body: any) => { status: number; data?: TailscaleCredentialConnectResult; code?: string; message?: string; details?: Record<string, unknown> };
  /** Answer of GET /api/v1/tailscale/network (spec 0117). */
  tailscaleNetwork?: TailscaleNetworkData | { status: number; code: string; message?: string };
  /** Answer of GET /api/v1/tailscale/network/devices/:id (spec 0117). */
  tailscaleNetworkDevices?: Record<string, TailscaleNetworkDeviceData | { status: number; code: string; message?: string }>;
  /** Answer of GET /api/v1/tailscale/network/policy (spec 0117). */
  tailscaleNetworkPolicy?: TailscaleNetworkPolicyData | { status: number; code: string; message?: string };
  /** Answer of GET /api/v1/tailscale/network/key (spec 0117). */
  tailscaleNetworkKey?: TailscaleNetworkKeyData | { status: number; code: string; message?: string };
  /** Answer of GET /api/v1/tailscale/enroll (spec 0117). */
  tailscaleEnrollRecord?: TailscaleEnrollRecordData | { status: number; code: string; message?: string };
  /** Managed SSH machines list for GET /api/v1/machines (spec 0118). */
  machines?: ManagedMachinesListData | { status: number; code: string; message?: string };
  /** Local SSH keys for GET /api/v1/machines/keys (spec 0118). */
  machinesKeys?: ManagedLocalKeysData | { status: number; code: string; message?: string };
  /** Action run history for GET /api/v1/machines/runs and /:name/runs (spec 0119). */
  machinesRuns?: MachineRunsData | { status: number; code: string; message?: string };
  /** Passive import previews by source for GET /api/v1/machines/import/:source (spec 0118). */
  machinesImport?: Record<string, MachineImportPreviewData | { status: number; code: string; message?: string; details?: Record<string, unknown> }>;
  /** Explicit error override for GET /api/v1/machines/:name (spec 0118). */
  machinesDetailError?: Record<string, { status: number; code: string; message?: string }>;
  netcheck?: NetcheckResult;
  machine?: MachineData;
  qemu?: QemuData;
  /** Ansible projects (spec 0109); absent, none was added. The plans and the results come from it, unless the test gives its own. */
  ansible?: AnsibleSample;
  /** Answer of GET /api/v1/proxmox (spec 0090); absent, no connection was added. */
  proxmox?: ProxmoxData;
  /** Details of GET /api/v1/proxmox/:connection/guests/:vmid, by "connection/vmid". */
  proxmoxGuests?: Record<string, ProxmoxGuestData>;
  /** Snapshots of a guest (spec 0091), by "connection/vmid", or how the read fails; a guest without an entry has none. */
  proxmoxSnapshots?: Record<string, ProxmoxSnapshotsData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** Backups of a connection (spec 0092), by its name, or how the read fails; a connection without an entry has none. */
  proxmoxBackups?: Record<string, ProxmoxBackupsData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** Backup jobs of a connection (spec 0093), by its name, or how the read fails; a connection without an entry has none. */
  proxmoxJobs?: Record<string, ProxmoxBackupJobsData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** The answer to the read of one backup job, while the list goes on. */
  proxmoxJobError?: { status: number; code: string; details?: Record<string, unknown> };
  /** Guests outside every job (spec 0093), by connection, or how the read fails; without an entry, none. */
  proxmoxUncovered?: Record<string, ProxmoxUncoveredData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** ISOs and templates, and bridges, of GET /api/v1/proxmox/:connection/images and /bridges (spec 0094), filtered as the service does. */
  proxmoxImages?: Record<string, ProxmoxImagesData | { status: number; code: string; details?: Record<string, unknown> }>;
  proxmoxBridges?: Record<string, ProxmoxBridgesData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** Files of each connection (spec 0104); without it, no storage takes one. A read in `proxmoxFilesError` (`image-targets`, `snippets`, `snippets/content`) fails. */
  proxmoxFiles?: Record<string, ProxmoxFilesSample>;
  proxmoxFilesError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** Refuses the plan of an upload or the writing of a snippet; undefined lets it go. */
  onFile?: (call: Call) => { status: number; code: string; message: string; details?: Record<string, unknown> } | undefined;
  /** Container templates of GET /api/v1/proxmox/:connection/image-catalog (spec 0095), the same for every node. */
  proxmoxCatalog?: Record<string, ProxmoxCatalogData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** Network of the nodes of a connection (spec 0099), by its name, or how the read fails; a connection without an entry has no node. */
  proxmoxNetwork?: Record<string, ProxmoxNetworkData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** One interface with what uses it, by "node/name"; without an entry it comes from the row of `proxmoxNetwork`. */
  proxmoxInterfaces?: Record<string, ProxmoxInterfaceData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** Access of each connection (spec 0101); without it, nothing is defined. A resource in `proxmoxAccessError` fails. */
  proxmoxAccess?: Record<string, ProxmoxAccessSample>;
  proxmoxAccessError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** Firewall of each connection (spec 0102); without it, nothing is defined. A read in `proxmoxFirewallError` fails, all of them with `all`. */
  proxmoxFirewall?: Record<string, ProxmoxFirewallSample>;
  proxmoxFirewallError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** Cluster of each connection (spec 0103); without it, the server is alone. A read in `proxmoxClusterError`, such as `ha/groups`, fails, all of them with `all`. */
  proxmoxClusterState?: Record<string, ProxmoxClusterSample>;
  proxmoxClusterError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** Disks and pools of each connection (spec 0105); without it, there are none. A read in `proxmoxDisksError`, such as `disk-pools`, fails, all of them with `all`. */
  proxmoxDisksState?: Record<string, ProxmoxDisksSample>;
  proxmoxDisksError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** Each node by `connection/node` (spec 0106); without it, the node does not exist. A read in `proxmoxNodeError`, such as `log`, fails, all of them with `all`. */
  proxmoxNodes?: Record<string, ProxmoxNodeSample>;
  proxmoxNodeError?: Partial<Record<string, { status: number; code: string; details?: Record<string, unknown> }>>;
  /** History of use of each connection (spec 0107); without it, there is no data. `proxmoxMetricsError` says, from the call, which read fails. */
  proxmoxMetrics?: Record<string, ProxmoxMetricsSample>;
  proxmoxMetricsError?: (call: Call) => { status: number; code: string; details?: Record<string, unknown> } | undefined;
  /** Refuses a new user or token, by what the call carries. */
  onAccessCreate?: (call: Call) => { status: number; code: string; message: string; details?: Record<string, unknown> } | undefined;
  /** Defined storages of a connection (spec 0100), by its name, or how the read fails; a connection without an entry has none. */
  proxmoxStorages?: Record<string, ProxmoxStoragesData | { status: number; code: string; details?: Record<string, unknown> }>;
  /** What uses a storage, by its name, over the fixture, or how that read fails. */
  proxmoxStorageUse?: Record<string, Partial<ProxmoxStorageUse> | { status: number; code: string }>;
  /** Refusal of the two routes that take the password of a storage; undefined accepts the call. */
  onStorageSecret?: (call: Call) => { status: number; code: string; message: string; details?: Record<string, unknown> } | undefined;
  /** Error of GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump (spec 0097); absent, the texts of the fixture. */
  proxmoxDumpError?: { status: number; code: string; details?: Record<string, unknown> };
  /** Answer of POST /api/v1/proxmox/connections; without it every addition is refused. */
  onAddProxmox?: (body: any) => { status: number; data?: unknown; code?: string; details?: Record<string, unknown> };
  /** Answer of PATCH /api/v1/proxmox/connections/:name (spec 0120), with the name; without it every edition is refused. */
  onEditProxmox?: (name: string, body: any) => { status: number; data?: unknown; code?: string; message?: string; details?: Record<string, unknown> };
  /** Answer of GET /api/v1/migration (spec 0048); absent, nothing to migrate. */
  migration?: MigrationStatus;
  docker?: { containers: DockerContainer[]; services: DockerService[]; stacks?: DockerStack[]; networks: DockerNetwork[]; volumes: DockerVolume[]; images: DockerImage[] };
  /** Detail responses for GET /api/v1/docker/stacks/:name (spec 0088 + 0089). */
  dockerStackDetails?: Record<string, DockerStackDetail>;
  /** Candidate discovery response for GET /api/v1/docker/stacks/candidates (spec 0089). */
  dockerStackCandidates?: DockerStackCandidatesResult;
  /** Graph responses for GET /api/v1/docker/stacks/:name/graph (spec 0089). */
  dockerStackGraphs?: Record<string, DockerStackGraph>;
  /** Raw source responses for GET /api/v1/docker/stacks/:name/source (spec 0089). */
  dockerStackSources?: Record<string, DockerStackSourceFile>;
  /** Optional handler for PUT /api/v1/docker/stacks/:name/file (spec 0088 + 0089). */
  onSaveStackFile?: (name: string, body: { yaml: string; baseSha256?: string; dryRun?: boolean }) => Response | undefined;
  /** Makes stack routes answer 409 swarm_inactive (spec 0088). */
  dockerSwarmInactive?: boolean;
  /** Makes the docker routes answer 503 docker_unavailable with this cause. */
  dockerCause?: string;
  /** Whether the connection of the session is safe for a password (spec 0036). */
  connection?: { secure: boolean; reason: "https" | "loopback" | "tailnet" | "plain" };
  /** Fields merged into GET /api/v1/system, such as `version` and `update` (spec 0038). */
  system?: Record<string, unknown>;
  ops: OpsWorld;
  /** Seconds of Retry-After the login answers with 429, when set. */
  throttle?: number;
  /** Seconds of Retry-After the login answers with 423 login_locked, when set (spec 0039). */
  locked?: number;
  /** More PINs the setup refuses as weak, as a newer list of the service would. */
  weakPins?: string[];
  /** Status every call answers with, to simulate an outage or a lost session. */
  failAll?: number;
  calls: Call[];
}

const MODULES = ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about"];
/** Read route of each module, as GET /api/v1/modules of the service names it. */
const ROUTES: Record<string, string> = { user: "/api/v1/users", about: "/api/v1/system", docker: "/api/v1/docker/info" };

export function modulesOf(edition: string): ModuleEntry[] {
  const ids = edition === "omarchy" ? [...MODULES, "qemu", "docker"] : [...MODULES, "docker"];
  return ids.map((id) => ({ id, title: id, route: ROUTES[id] ?? `/api/v1/${id}` }));
}

export function stats(cpu = 37): LiveStats {
  return {
    cpu,
    mem: { used: 6 * 1024 ** 3, total: 16 * 1024 ** 3 },
    swap: { used: 512 * 1024 ** 2, total: 2 * 1024 ** 3 },
    load: [0.42, 0.37, 0.31],
    net: [{ name: "eth0", rx_per_sec: 2048, tx_per_sec: 1024, rx_total: 10 * 1024 ** 2, tx_total: 5 * 1024 ** 2 }],
    disks: [{ name: "nvme0n1", read_per_sec: 4096, write_per_sec: 8192 }],
    measured_at: "2026-12-06T12:00:00.000Z",
  };
}

export function overviewWithFailures(failed = 2): Overview {
  return {
    at: "2026-12-06T12:00:00.000Z",
    next: { key: failed ? "overview.nextFix" : "overview.nextNone", target: failed ? "doctor" : "inventory" },
    cards: [
      { module: "inventory", number: 1, title_key: "tab.inventory", state: failed ? "error" : "ok", summary: [{ label: "summary.installed", value: "12" }, { label: "status.failed", value: String(failed), tone: failed ? "error" : "ok" }] },
      { module: "doctor", number: 3, title_key: "tab.doctor", state: "warn", summary: [{ label: "doctor.problems", value: "0" }, { label: "doctor.warnings", value: "1", tone: "warn" }] },
    ],
  };
}

export function world(overrides: Partial<World> = {}): World {
  const palette: PaletteId = isPaletteId(overrides.palette)
    ? overrides.palette
    : isPaletteId(overrides.tui?.palette)
      ? overrides.tui.palette
      : DEFAULT_PALETTE;
  return {
    account: { username: "luiz", password: PASSWORD, pin: PIN },
    session: true,
    apiEnabled: true,
    dockerEnabled: false,
    palette,
    apiKey: { exists: false },
    mcpUrl: { exists: false },
    edition: "server",
    defaultEdition: "server",
    hostname: "vps-01",
    history: [],
    calls: [],
    ops: { steps: [], hold: false, events: [], outcome: { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [] } } }, count: 0 },
    ...overrides,
  };
}

/** Read of a machine without SetupVibe 1 (spec 0048). */
export const NOTHING_TO_MIGRATE: MigrationStatus = { available: false, reason: "not-found", edition: "server", target: "server", v1: { found: false, traces: [] }, files: [], moved: { zshrc: [], tmux: [] }, duplicates: [], linuxbrew: false, command: "setupvibe server migrate" };

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
const ok = (data: unknown, status = 200) => json(status, { ok: true, data });
const fail = (status: number, code: string, headers: Record<string, string> = {}, details?: Record<string, unknown>) =>
  json(status, { ok: false, error: { code, message: code, ...(details ? { details } : {}) } }, headers);

/** What each plan of a world was made for. */
const planKeys = new WeakMap<World, Map<string, string>>();

/** POST /api/v1/operations of spec 0031: a dry run answers the plan, a confirmed plan starts the run. */
function operate(w: World, body: any): Response {
  const ops = w.ops;
  // As in the service, a run takes only the plan of the same command, arguments and options.
  const key = JSON.stringify([body.command, body.args ?? [], Object.entries(body.options ?? {}).sort(([a], [b]) => a.localeCompare(b))]);
  const keys = (planKeys.get(w) ?? planKeys.set(w, new Map()).get(w))!;
  if (!body.confirm) keys.set(`plan-${ops.count + 1}`, key);
  if (ops.locked) return fail(409, "locked", {}, { running: ops.locked });
  if (!body.confirm) {
    ops.count += 1;
    if (ops.refuse) return ok({ id: `plan-${ops.count}`, status: "failed", plan: null, result: ops.refuse, expires_at: null }, 201);
    if (ops.noPreview) return ok({ id: `plan-${ops.count}`, status: "planned", plan: { preview: false, argv: ops.noPreview }, expires_at: "2026-12-06T12:10:00.000Z" }, 201);
    if (w.ansible && body.command[0] === "ansible") {
      const { preview, data } = ansiblePlan(w.ansible, body.command, body.args, body.options);
      const given = typeof ops.planPayload === "function" ? ops.planPayload(body) : ops.planPayload;
      return ok({ id: `plan-${ops.count}`, status: "planned", plan: preview ? { preview, data: { ...data, ...given } } : { preview, argv: body.command }, expires_at: "2026-12-06T12:10:00.000Z" }, 201);
    }
    return ok({ id: `plan-${ops.count}`, status: "planned", plan: { preview: true, data: { dryRun: true, steps: ops.steps, ...(ops.planPayload ? { plan: typeof ops.planPayload === "function" ? ops.planPayload(body) : ops.planPayload } : {}) }, ...(ops.sudo ? { sudo: ops.sudo } : {}) }, expires_at: "2026-12-06T12:10:00.000Z" }, 201);
  }
  // The service keeps every plan until it expires: any id it gave is good (spec 0091 reads a plan before the dialog does).
  const planned = Number(/^plan-(\d+)$/.exec(String(body.plan_id))?.[1]);
  if (!(planned >= 1 && planned <= ops.count)) return fail(409, "plan_mismatch");
  if (keys.has(String(body.plan_id)) && keys.get(String(body.plan_id)) !== key) return fail(409, "plan_mismatch");
  // Spec 0036: a refused sudo password keeps the plan, and too many of them answer 429.
  if (body.sudo_secret !== undefined && ops.sudoWait) return fail(429, "too_many_attempts", { "Retry-After": String(ops.sudoWait) });
  if (body.sudo_secret !== undefined && ops.sudoPassword !== undefined && body.sudo_secret !== ops.sudoPassword) return fail(403, "sudo_denied");
  if (w.ansible && body.command[0] === "ansible") ops.outcome = ansibleOutcome(w.ansible, body.command, body.args, body.options);
  ops.onRun?.(body);
  return ok({ id: `run-${ops.count}`, mode: "run", status: "running", command: body.command, args: body.args, options: body.options, plan_id: body.plan_id }, 202);
}

/** GET /api/v1/operations/:id: running while the test holds it, then the outcome. */
function operation(w: World, id: string): Response {
  const events = w.ops.events.map((event, index) => ({ seq: index + 1, at: "2026-12-06T12:00:01.000Z", event }));
  if (w.ops.hold) return ok({ id, mode: "run", status: "running", events });
  return ok({ id, mode: "run", status: w.ops.outcome.status, exit_code: w.ops.outcome.exit_code, result: w.ops.outcome.result, events });
}

/** The docker reads: 403 with the access off, 503 without the socket. */
function docker(w: World, collection: string): Response {
  if (!w.dockerEnabled) return fail(403, "docker_disabled");
  if (w.dockerCause) return fail(503, "docker_unavailable", {}, { cause: w.dockerCause });
  if (collection === "stacks") {
    if (w.dockerSwarmInactive) return fail(409, "swarm_inactive");
    return ok(w.docker?.stacks ?? []);
  }
  if (collection.startsWith("stacks/")) {
    if (w.dockerSwarmInactive) return fail(409, "swarm_inactive");
    const rest = collection.slice("stacks/".length);
    if (rest === "candidates" || rest.startsWith("candidates?")) {
      return ok(w.dockerStackCandidates ?? { stacks: [], partial: false, scannedFiles: 0, searchPaths: [] });
    }
    if (rest.endsWith("/graph")) {
      const name = decodeURIComponent(rest.slice(0, -"/graph".length));
      const graph = w.dockerStackGraphs?.[name];
      return graph ? ok(graph) : fail(404, "not_found");
    }
    if (rest.endsWith("/source")) {
      const name = decodeURIComponent(rest.slice(0, -"/source".length));
      const explicit = w.dockerStackSources?.[name];
      if (explicit) return ok(explicit);
      const detail = w.dockerStackDetails?.[name];
      if (detail?.source?.missing) return fail(404, "source_missing", {}, { path: detail.source.path });
      if (detail?.file) {
        return ok({
          path: detail.file.path,
          yaml: detail.file.yaml,
          sha256: detail.file.sha256,
          origin: detail.file.origin,
        });
      }
      return fail(400, "unmanaged");
    }
    const name = decodeURIComponent(rest);
    const detail = w.dockerStackDetails?.[name];
    return detail ? ok(detail) : fail(404, "not_found");
  }
  const data = (w.docker as Record<string, unknown> | undefined)?.[collection];
  return data ? ok(data) : fail(404, "not_found");
}

function settingsView(w: World) {
  return { username: w.account?.username ?? "", apiEnabled: w.apiEnabled, dockerEnabled: w.dockerEnabled, palette: w.palette, docker: { socketAccessible: true }, apiKey: w.apiKey, mcpUrl: w.mcpUrl, ...(w.connection ? { connection: w.connection } : {}) };
}

/** Sheet of one item (spec 0052): the one the test gave, or one derived from the row of the inventory; 404 otherwise. */
function itemSheet(w: World, id: string): Response {
  const given = w.items?.[id];
  if (given) return ok({ system: w.inventory?.system ?? "debian", item: given });
  for (const category of w.inventory?.categories ?? []) {
    const row = category.items.find((entry) => entry.id === id);
    if (!row) continue;
    const description = typeof row.description === "string" ? { en: row.description, "pt-BR": row.description } : row.description;
    const actions = [...(["available", "failed", "other"].includes(row.status) ? ["install"] : []), ...(row.status === "outdated" ? ["update"] : []), ...(["installed", "outdated", "failed"].includes(row.status) ? ["remove"] : [])];
    const item: ItemInfo = {
      id: row.id, name: row.name, category: category.id, categoryName: { en: category.title, "pt-BR": category.title }, description,
      details: { en: `${description.en}. More about ${row.name}.`, "pt-BR": `${description["pt-BR"]}. Mais sobre ${row.name}.` },
      homepage: row.homepage ?? "https://example.org/", status: row.status, method: row.method, version: row.version, versionPolicy: "exact",
      ...(row.installed ? { installed: row.installed } : {}), ...(row.elsewhere ? { elsewhere: row.elsewhere } : {}),
      installedAt: null, installedAtSource: null, binary: null, requires: [], requiredBy: [], bundles: [], actions,
      command: `setupvibe linux ${actions[0] ?? "show"} ${row.id}`,
    };
    return ok({ system: w.inventory?.system ?? "debian", item });
  }
  return fail(404, "not_found");
}

/** Answers one request the way the service of specs 0030 and 0031 does. */
function answer(w: World, call: Call): Response {
  const route = `${call.method} ${call.path}`;
  if (w.failAll && route !== "GET /api/v1/auth/session") return fail(w.failAll as 401, w.failAll === 401 ? "session_required" : "generic_error");
  switch (route) {
    case "GET /api/v1/auth/session":
      if (w.failAll && w.failAll !== 401) return fail(503, "generic_error");
      return ok({ authenticated: w.session && !!w.account, setupRequired: !w.account, apiEnabled: w.apiEnabled, dockerEnabled: w.dockerEnabled });
    case "POST /api/v1/setup":
      if (w.account) return fail(409, "already_configured");
      if (call.body.setupCode !== SETUP_CODE) return fail(403, "invalid_setup_code");
      if (!/^\d{6}$/.test(String(call.body.pin ?? ""))) return fail(400, "invalid_pin");
      if (/^(\d)\1{5}$/.test(call.body.pin) || "0123456789012345".includes(call.body.pin) || "9876543210987654".includes(call.body.pin) || w.weakPins?.includes(call.body.pin)) return fail(400, "weak_pin");
      w.account = { pin: call.body.pin };
      w.apiEnabled = call.body.apiEnabled;
      w.dockerEnabled = call.body.dockerEnabled;
      w.session = true;
      return ok(settingsView(w), 201);
    case "POST /api/v1/auth/login":
      if (w.locked) return fail(423, "login_locked", { "Retry-After": String(w.locked) });
      if (w.throttle) return fail(429, "too_many_attempts", { "Retry-After": String(w.throttle) });
      if (!/^\d{6}$/.test(String(call.body.pin ?? ""))) return fail(400, "invalid_pin");
      if (!w.account || call.body.pin !== w.account.pin) return fail(401, "invalid_credentials");
      w.session = true;
      return ok({ expiresAt: "2026-12-07T12:00:00.000Z" });
    case "POST /api/v1/auth/logout":
      w.session = false;
      return new Response(null, { status: 204 });
  }
  if (!w.session) return fail(401, "session_required");
  switch (route) {
    case "GET /api/v1/system":
      return ok({ version: "2.0.0-dev.50", edition: w.edition, hostname: w.hostname, default_edition: w.defaultEdition, tui: { ...w.tui, palette: w.palette }, ...w.system });
    case "GET /api/v1/modules":
      return ok(modulesOf(w.edition));
    case "GET /api/v1/settings":
      return ok(settingsView(w));
    case "PATCH /api/v1/settings":
      if (typeof call.body.apiEnabled === "boolean") w.apiEnabled = call.body.apiEnabled;
      if (typeof call.body.dockerEnabled === "boolean") w.dockerEnabled = call.body.dockerEnabled;
      if (call.body.palette !== undefined) {
        if (typeof call.body.palette !== "string") return json(400, { ok: false, error: { code: "validation", message: "validation", fields: { palette: "invalid_type" } } });
        if (!isPaletteId(call.body.palette)) return json(400, { ok: false, error: { code: "validation", message: "validation", fields: { palette: "invalid_value" } } });
        w.palette = call.body.palette;
        if (w.tui) w.tui.palette = call.body.palette;
      }
      return ok(settingsView(w));
    case "POST /api/v1/settings/password":
      if (call.body.currentPassword !== w.account!.password) return fail(403, "invalid_current_password");
      w.account!.password = call.body.newPassword;
      return ok({ sessionsRevoked: 1 });
    case "POST /api/v1/settings/api-key":
      w.apiKey = { exists: true, prefix: API_KEY.slice(0, 12), createdAt: "2026-12-06T12:00:00.000Z" };
      return ok({ key: API_KEY, prefix: API_KEY.slice(0, 12), createdAt: "2026-12-06T12:00:00.000Z" }, 201);
    case "DELETE /api/v1/settings/api-key":
      w.apiKey = { exists: false };
      return new Response(null, { status: 204 });
    case "POST /api/v1/settings/mcp-url":
      w.mcpUrl = { exists: true, prefix: "Zm9vYmFy", createdAt: "2026-12-06T12:00:00.000Z" };
      return ok({ url: MCP_URL, prefix: "Zm9vYmFy", createdAt: "2026-12-06T12:00:00.000Z" }, 201);
    case "DELETE /api/v1/settings/mcp-url":
      w.mcpUrl = { exists: false };
      return new Response(null, { status: 204 });
    case "GET /api/v1/stats/live":
      return w.stats ? ok(w.stats) : fail(503, "no_reading", { "Retry-After": "2" });
    case "GET /api/v1/disks":
      return ok({ measured_at: "2026-12-06T12:00:00.000Z", disks: [{ mount: "/", device: "/dev/nvme0n1p2", size: 100 * 1024 ** 3, used: 41 * 1024 ** 3, available: 59 * 1024 ** 3, percent: 41 }] });
    case "GET /api/v1/stats/history":
      return ok({ metric: call.query.get("metric"), step: Number(call.query.get("step") ?? 3600), points: w.history });
    case "GET /api/v1/stats/forecast": {
      const metric = call.query.get("metric") ?? "cpu";
      const custom = (w as { forecast?: unknown }).forecast;
      if (custom !== undefined) return ok(typeof custom === "function" ? (custom as (m: string) => unknown)(metric) : custom);
      return ok({ metric, status: "insufficient_data", method: "none", horizon_hours: 48, available_hours: 2, min_hours: 6, slope_per_day: 0, points: [] });
    }
    case "GET /api/v1/stats/items": {
      const custom = (w as { statsItems?: unknown }).statsItems;
      if (custom !== undefined) return ok(custom);
      return ok({
        docker_enabled: w.dockerEnabled,
        mounts: [{ mount: "/", device: "/dev/nvme0n1p2", fs_type: "ext4", size: 100 * 1024 ** 3, used: 41 * 1024 ** 3, available: 59 * 1024 ** 3, percent: 41, last_seen: "2026-12-06T12:00:00.000Z" }],
        interfaces: [{ iface: "eth0", rx_bps: 2048, tx_bps: 1024, last_seen: "2026-12-06T12:00:00.000Z" }],
        containers: [],
      });
    }
    case "GET /api/v1/overview":
      return w.overview ? ok(w.overview) : fail(503, "no_reading");
    case "GET /api/v1/inventory":
      return w.inventory ? ok(w.inventory) : fail(500, "generic_error");
    case "GET /api/v1/bundles":
      return w.bundles ? ok(w.bundles) : fail(404, "not_found");
    case "GET /api/v1/users":
      return w.users ? ok(w.users) : fail(500, "generic_error");
    case "GET /api/v1/migration":
      return ok(w.migration ?? NOTHING_TO_MIGRATE);
    case "GET /api/v1/doctor":
      return w.doctor ? ok(w.doctor) : fail(500, "generic_error");
    case "GET /api/v1/logs": {
      if (!w.logs) return fail(500, "generic_error");
      const run = call.query.get("run") ?? w.logs.runs[0] ?? null;
      if (run && !w.logs.runs.includes(run)) return fail(400, "usage");
      const events = run ? (w.logs.events[run] ?? []) : [];
      return ok({ runs: w.logs.runs, run, events, failed: events.filter((event) => event.status === "fail").length });
    }
    case "GET /api/v1/tailscale":
      return w.tailscale ? ok(w.tailscale) : fail(500, "generic_error");
    case "GET /api/v1/tailscale/prefs":
      return w.tailscalePrefs ? ok(w.tailscalePrefs) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/panel":
      return w.tailscalePanel ? ok(w.tailscalePanel) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/credential": {
      const value = w.tailscaleCredential;
      if (!value) return ok({ configured: false, next: "setupvibe server tailscale credential connect" });
      return "status" in value ? fail(value.status, value.code, {}, value.message ? { message: value.message } : undefined) : ok(value);
    }
    case "POST /api/v1/tailscale/credential": {
      const answered = w.onConnectTailscaleCredential?.(call.body) ?? { status: 503, code: "generic_error" };
      if (answered.code) return json(answered.status, { ok: false, error: { code: answered.code, message: answered.message ?? answered.code, ...(answered.details ? { details: answered.details } : {}) } });
      return ok(answered.data, answered.status);
    }
    case "GET /api/v1/tailscale/network": {
      const value = w.tailscaleNetwork;
      if (!value) return fail(503, "generic_error");
      return "status" in value ? json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } }) : ok(value);
    }
    case "GET /api/v1/tailscale/network/policy": {
      const value = w.tailscaleNetworkPolicy;
      if (!value) return fail(503, "generic_error");
      return typeof value.status === "number" ? json(value.status, { ok: false, error: { code: (value as { code: string }).code, message: (value as { message?: string }).message ?? (value as { code: string }).code } }) : ok(value);
    }
    case "GET /api/v1/tailscale/network/key": {
      const value = w.tailscaleNetworkKey;
      if (!value) return fail(503, "generic_error");
      return "status" in value ? json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } }) : ok(value);
    }
    case "GET /api/v1/tailscale/enroll": {
      const value = w.tailscaleEnrollRecord;
      if (!value) return ok({ available: false, reason: "Nenhum registro de entrada encontrado." });
      return "status" in value ? json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } }) : ok(value);
    }
    case "GET /api/v1/tailscale/netcheck":
      return w.netcheck ? ok(w.netcheck) : fail(503, "generic_error");
    case "GET /api/v1/machine":
      return w.machine ? ok(w.machine) : fail(500, "generic_error");
    case "GET /api/v1/machines": {
      const value = w.machines;
      if (!value) return ok({ machines: [] });
      if ("status" in value) return json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } });
      const tag = call.query.get("tag");
      const list = tag ? value.machines.filter((m) => m.tags.includes(tag)) : value.machines;
      return ok({ machines: list });
    }
    case "GET /api/v1/machines/keys": {
      const value = w.machinesKeys;
      if (!value) return ok({ keys: [] });
      return "status" in value ? json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } }) : ok(value);
    }
    case "GET /api/v1/machines/runs": {
      const value = w.machinesRuns;
      if (!value) return ok({ runs: [] });
      if ("status" in value) return json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } });
      const machine = call.query.get("machine");
      const action = call.query.get("action");
      const since = call.query.get("since");
      const limit = Number(call.query.get("limit") ?? 200);
      let list = value.runs;
      if (machine) list = list.filter((r) => r.machine === machine);
      if (action) list = list.filter((r) => r.action === action);
      if (since) list = list.filter((r) => r.startedAt >= since);
      return ok({ runs: list.slice(0, Number.isFinite(limit) && limit > 0 ? limit : 200) });
    }
    case "GET /api/v1/qemu":
      return w.qemu && w.edition === "omarchy" ? ok(w.qemu) : fail(404, "not_found");
    case "GET /api/v1/proxmox":
      return ok(w.proxmox ?? { connections: [] });
    case "POST /api/v1/proxmox/connections": {
      const answered = w.onAddProxmox?.(call.body) ?? { status: 500, code: "generic_error" };
      return answered.code ? fail(answered.status, answered.code, {}, answered.details) : ok(answered.data, answered.status);
    }
    case "POST /api/v1/operations":
      if (call.body.command?.[0] !== "edition") return operate(w, call.body);
      if (call.body.dry_run) return ok({ id: "op-1", status: "planned", plan: { steps: [`edition set ${call.body.args[0]}`] }, expires_at: "2026-12-06T12:05:00.000Z" }, 201);
      w.defaultEdition = call.body.args[0];
      return ok({ id: "op-1", status: "running" }, 202);
    case "GET /api/v1/operations/op-1":
      return ok({ id: "op-1", status: "succeeded", result: { edition: w.defaultEdition } });
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/machines/import/")) {
    const source = decodeURIComponent(call.path.slice("/api/v1/machines/import/".length));
    const asked = call.query.size ? `${source}?${call.query}` : source;
    const value = w.machinesImport?.[asked] ?? w.machinesImport?.[source];
    if (!value) return ok({ source, available: true, reason: null, warnings: [], candidates: [] });
    return "status" in value ? json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code, ...(value.details ? { details: value.details } : {}) } }) : ok(value);
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/machines/")) {
    const rest = call.path.slice("/api/v1/machines/".length);
    const isStatus = rest.endsWith("/status");
    const isRuns = rest.endsWith("/runs");
    const name = decodeURIComponent(
      isStatus ? rest.slice(0, -"/status".length) : isRuns ? rest.slice(0, -"/runs".length) : rest,
    );
    const err = w.machinesDetailError?.[name];
    if (err) return json(err.status, { ok: false, error: { code: err.code, message: err.message ?? err.code } });
    const list = w.machines && !("status" in w.machines) ? w.machines.machines : [];
    const found = list.find((m) => m.name === name);
    if (!found) return fail(404, "not_found");
    if (isStatus) {
      return ok({
        machine: found.name,
        lastState: found.lastState,
        lastCheckedAt: found.lastCheckedAt,
        hostFingerprint: found.hostFingerprint,
      });
    }
    if (isRuns) {
      const value = w.machinesRuns;
      if (!value) return ok({ runs: [] });
      if ("status" in value) return json(value.status, { ok: false, error: { code: value.code, message: value.message ?? value.code } });
      const action = call.query.get("action");
      const since = call.query.get("since");
      let runs = value.runs.filter((r) => r.machine === found.name);
      if (action) runs = runs.filter((r) => r.action === action);
      if (since) runs = runs.filter((r) => r.startedAt >= since);
      return ok({ runs });
    }
    return ok({ machine: found, terminal: `setupvibe ${w.edition} machines ssh ${found.name}` });
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/tailscale/network/devices/")) {
    const id = decodeURIComponent(call.path.slice("/api/v1/tailscale/network/devices/".length));
    const explicit = w.tailscaleNetworkDevices?.[id];
    if (explicit) {
      return "status" in explicit
        ? json(explicit.status, { ok: false, error: { code: explicit.code, message: explicit.message ?? explicit.code } })
        : ok(explicit);
    }
    const net = w.tailscaleNetwork;
    if (net && !("status" in net) && net.available) {
      const found = (net.devices ?? []).find((d) => d.id === id || d.name === id);
      if (found) return ok({ available: true, tailnet: net.tailnet, device: found });
      return json(404, { ok: false, error: { code: "not_found", message: `Machine ${id} not found.` } });
    }
    return fail(404, "not_found");
  }
  if (call.method === "PATCH" && call.path.startsWith("/api/v1/proxmox/connections/")) {
    const answered = w.onEditProxmox?.(decodeURIComponent(call.path.slice("/api/v1/proxmox/connections/".length)), call.body) ?? { status: 500, code: "generic_error" };
    return answered.code ? fail(answered.status, answered.code, {}, answered.details) : ok(answered.data, answered.status);
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/operations/")) return operation(w, decodeURIComponent(call.path.slice("/api/v1/operations/".length)));
  if (call.method === "GET" && call.path.startsWith("/api/v1/docker/")) return docker(w, call.path.slice("/api/v1/docker/".length));
  if (call.method === "PUT" && call.path.startsWith("/api/v1/docker/stacks/") && call.path.endsWith("/file")) {
    if (!w.dockerEnabled) return fail(403, "docker_disabled");
    const name = decodeURIComponent(call.path.slice("/api/v1/docker/stacks/".length, -"/file".length));
    const custom = w.onSaveStackFile?.(name, call.body);
    if (custom) return custom;
    return ok({
      name,
      saved: !call.body?.dryRun,
      dryRun: Boolean(call.body?.dryRun),
      origin: name === "portainer" ? "portainer" : "setupvibe",
      path: name === "portainer" ? "~/.setupvibe/portainer/stack.yml" : `~/.setupvibe/stacks/${name}/stack.yml`,
      size: String(call.body?.yaml ?? "").length,
      sha256: "fake-sha256",
    });
  }
  const backups = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/backups$/) : null;
  if (backups) {
    const connection = decodeURIComponent(backups[1]!);
    const given = w.proxmoxBackups?.[connection] ?? { connection, backups: [] };
    if ("status" in given) return fail(given.status, given.code, {}, given.details);
    const vmid = call.query.get("vmid");
    return ok({ ...given, backups: given.backups.filter((backup) => vmid === null || String(backup.vmid) === vmid) });
  }
  const files = PVE_FILES_ROUTE.exec(call.path);
  if (files) {
    const connection = decodeURIComponent(files[1]!);
    const sample = w.proxmoxFiles?.[connection] ?? proxmoxFiles({ targets: [], snippets: [] });
    const failure = call.method === "GET" ? w.proxmoxFilesError?.[files[2]!] : undefined;
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const refused = call.method === "GET" ? undefined : w.onFile?.(call);
    if (refused) return json(refused.status, { ok: false, error: { code: refused.code, message: refused.message, details: refused.details } });
    // The file itself goes by XMLHttpRequest (`FakeUpload`): only the plan comes here, with no body.
    if (files[2] === "images/upload" && call.body !== undefined) return fail(400, "invalid_argument", {}, { field: "body" });
    const { status, data, code, details } = proxmoxFilesRoute(sample, call.method, files[2]!, call.query, call.body, connection);
    return code ? fail(status, code, {}, details) : ok(data);
  }
  const creation = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/(images|bridges)$/) : null;
  if (creation) {
    const connection = decodeURIComponent(creation[1]!);
    const fits = (entry: { node: string; kind?: string }) => ["node", "kind"].every((name) => !call.query.has(name) || entry[name as "node" | "kind"] === call.query.get(name));
    if (creation[2] === "images") {
      const given = w.proxmoxImages?.[connection] ?? { connection, images: [] };
      return "status" in given ? fail(given.status, given.code, {}, given.details) : ok({ ...given, images: given.images.filter(fits) });
    }
    const given = w.proxmoxBridges?.[connection] ?? { connection, bridges: [], offlineNodes: [] };
    return "status" in given ? fail(given.status, given.code, {}, given.details) : ok({ ...given, bridges: given.bridges.filter((bridge) => fits(bridge)) });
  }
  const catalog = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/image-catalog$/) : null;
  if (catalog) {
    const connection = decodeURIComponent(catalog[1]!);
    const node = call.query.get("node") ?? "pve1";
    const given = w.proxmoxCatalog?.[connection] ?? { connection, node, total: 0, templates: [] };
    return "status" in given ? fail(given.status, given.code, {}, given.details) : ok({ ...given, node });
  }
  const jobs = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/backup-jobs(?:\/([^/]+))?$/) : null;
  if (jobs) {
    const connection = decodeURIComponent(jobs[1]!);
    if (jobs[2] === "uncovered") {
      const given = w.proxmoxUncovered?.[connection] ?? { connection, guests: [] };
      return "status" in given ? fail(given.status, given.code, {}, given.details) : ok(given);
    }
    const given = w.proxmoxJobs?.[connection] ?? { connection, jobs: [] };
    if ("status" in given) return fail(given.status, given.code, {}, given.details);
    if (jobs[2] === undefined) return ok(given);
    if (w.proxmoxJobError) return fail(w.proxmoxJobError.status, w.proxmoxJobError.code, {}, w.proxmoxJobError.details);
    const job = given.jobs.find((entry) => entry.id === decodeURIComponent(jobs[2]!));
    return job ? ok(proxmoxJob(job, w.proxmox?.connections.find((entry) => entry.name === connection)?.guests)) : fail(404, "not_found");
  }
  const network = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/network(?:\/([^/]+))?$/) : null;
  if (network) {
    const connection = decodeURIComponent(network[1]!);
    const given = w.proxmoxNetwork?.[connection] ?? { connection, interfaces: [], nodes: [], offlineNodes: [] };
    if ("status" in given) return fail(given.status, given.code, {}, given.details);
    if (network[2] === undefined) return ok(given);
    const name = decodeURIComponent(network[2]);
    const own = w.proxmoxInterfaces?.[`${call.query.get("node")}/${name}`];
    if (own) return "status" in own ? fail(own.status, own.code, {}, own.details) : ok(own);
    const row = given.interfaces.find((entry) => entry.node === call.query.get("node") && entry.name === name);
    return row ? ok(proxmoxInterface(row, {}, given.interfaces)) : fail(404, "not_found");
  }
  const access = call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/access\/([a-z]+)(?:\/([^/]+))?$/);
  if (access) {
    const [connection, resource, name] = access.slice(1).map((part) => (part === undefined ? undefined : decodeURIComponent(part))) as [string, string, string?];
    if (call.method === "POST") {
      const refused = w.onAccessCreate?.(call);
      if (refused) return json(refused.status, { ok: false, error: { code: refused.code, message: refused.message, details: refused.details } });
      return ok(resource === "users" ? proxmoxUserCreated(call.body) : proxmoxTokenCreated(call.body), call.body.dry_run ? 200 : 201);
    }
    const failure = w.proxmoxAccessError?.[resource];
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const sample = w.proxmoxAccess?.[connection] ?? proxmoxAccessEmpty();
    const found = resource === "permissions" ? proxmoxEffective(sample, call.query.get("subject") ?? "", call.query.get("path"), connection) : proxmoxAccessRead(sample, resource, name, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  const firewall = call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/firewall\/([a-z]+)(?:\/([^/]+))?$/);
  if (firewall && call.method === "GET") {
    const [connection, resource, name] = firewall.slice(1).map((part) => (part === undefined ? undefined : decodeURIComponent(part))) as [string, string, string?];
    const failure = w.proxmoxFirewallError?.[resource] ?? w.proxmoxFirewallError?.all;
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const found = proxmoxFirewallRead(w.proxmoxFirewall?.[connection] ?? proxmoxFirewallEmpty(), resource, name, call.query, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  const clustered = call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/((?:cluster|ha)\/[a-z-]+)$/);
  if (clustered && call.method === "GET") {
    const connection = decodeURIComponent(clustered[1]!);
    const failure = w.proxmoxClusterError?.[clustered[2]!] ?? w.proxmoxClusterError?.all;
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const found = proxmoxClusterRead(w.proxmoxClusterState?.[connection] ?? proxmoxClusterAlone(), clustered[2]!, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  const disks = call.method === "GET" ? call.path.match(PVE_DISKS_ROUTE) : null;
  if (disks) {
    const connection = decodeURIComponent(disks[1]!);
    const failure = w.proxmoxDisksError?.[disks[2]!] ?? w.proxmoxDisksError?.all;
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const found = proxmoxDisksRead(w.proxmoxDisksState?.[connection] ?? proxmoxDisksEmpty(), disks[2]!, call.query, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  const history = call.method === "GET" ? call.path.match(PVE_METRICS_ROUTE) : null;
  if (history) {
    const failure = w.proxmoxMetricsError?.(call);
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const connection = decodeURIComponent(history[1]!);
    const found = proxmoxMetricsRead(w.proxmoxMetrics?.[connection] ?? proxmoxMetricsEmpty(), history[2]!, call.query, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  const ofNode = call.method === "GET" ? call.path.match(PVE_NODE_ROUTE) : null;
  if (ofNode) {
    const failure = w.proxmoxNodeError?.[ofNode[3]!] ?? w.proxmoxNodeError?.all;
    if (failure) return fail(failure.status, failure.code, {}, failure.details);
    const connection = decodeURIComponent(ofNode[1]!);
    const sample = w.proxmoxNodes?.[`${connection}/${decodeURIComponent(ofNode[2]!)}`];
    const found = sample && proxmoxNodeRead(sample, ofNode[3]!, call.query, connection);
    return found ? ok(found) : fail(404, "not_found");
  }
  if (call.path.startsWith("/api/v1/ansible/")) {
    const found = ansibleRoute(w.ansible ?? { projects: [], installed: true }, call.method, call.path, call.query, call.body);
    if (!found) return fail(404, "not_found");
    return found.code ? json(found.status, { ok: false, error: { code: found.code, message: found.message, details: found.details } }) : ok(found.data, found.status);
  }
  const storages = call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/storages(?:\/([^/]+?)(\/secret)?)?$/);
  if (storages) {
    const connection = decodeURIComponent(storages[1]!);
    const name = storages[2] === undefined ? undefined : decodeURIComponent(storages[2]);
    if (call.method !== "GET") {
      const refused = w.onStorageSecret?.(call);
      if (refused) return json(refused.status, { ok: false, error: { code: refused.code, message: refused.message, details: refused.details } });
      if (call.method === "POST" && name === undefined) return ok(proxmoxStorageCreated(call.body), call.body.dry_run ? 200 : 201);
      return call.method === "PUT" && storages[3] ? ok({ connection, storage: name, changed: true, password: "changed" }) : fail(404, "not_found");
    }
    const given = w.proxmoxStorages?.[connection] ?? { connection, storages: [], offlineNodes: [], nodesNotRead: [] };
    if ("status" in given) return fail(given.status, given.code, {}, given.details);
    if (name === undefined) return ok(given);
    const use = w.proxmoxStorageUse?.[name];
    if (use && "status" in use) return fail(use.status, use.code);
    const row = given.storages.find((entry) => entry.name === name);
    return row ? ok(proxmoxStorage(row, use)) : fail(404, "not_found");
  }
  const snapshots = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/guests\/([^/]+)\/snapshots$/) : null;
  if (snapshots) {
    const id = `${decodeURIComponent(snapshots[1]!)}/${snapshots[2]}`;
    const given = w.proxmoxSnapshots?.[id];
    if (given && "status" in given) return fail(given.status, given.code, {}, given.details);
    if (given) return ok(given);
    return w.proxmoxGuests?.[id] ? ok({ connection: snapshots[1], vmid: Number(snapshots[2]), snapshots: [] }) : fail(404, "guest_not_found");
  }
  const dump = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/guests\/(\d+)\/cloudinit-dump$/) : null;
  if (dump) {
    if (w.proxmoxDumpError) return fail(w.proxmoxDumpError.status, w.proxmoxDumpError.code, {}, w.proxmoxDumpError.details);
    return ok(proxmoxCloudInitDump((call.query.get("type") ?? "user") as ProxmoxCloudInitDumpType, Number(dump[2])));
  }
  const guest = call.method === "GET" ? call.path.match(/^\/api\/v1\/proxmox\/([^/]+)\/guests\/([^/]+)$/) : null;
  if (guest) {
    const detail = w.proxmoxGuests?.[`${decodeURIComponent(guest[1]!)}/${guest[2]}`];
    return detail ? ok(detail) : fail(404, "not_found");
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/inventory/")) return itemSheet(w, decodeURIComponent(call.path.slice("/api/v1/inventory/".length)));
  if (call.method === "GET" && call.path.startsWith("/api/v1/bundles/")) {
    const id = decodeURIComponent(call.path.slice("/api/v1/bundles/".length));
    const found = w.bundles?.bundles.find((b) => b.id === id);
    return found ? ok({ system: w.bundles?.system ?? "debian", bundle: found }) : fail(404, "not_found");
  }
  if (call.method === "GET" && call.path.startsWith("/api/v1/users/")) {
    const details = w.accountDetails?.[decodeURIComponent(call.path.slice("/api/v1/users/".length))];
    return details ? ok(details) : fail(404, "not_found");
  }
  return fail(404, "not_found");
}

/** WebSocket double: records what the page sends and lets the test play the server. */
export class FakeSocket {
  static instances: FakeSocket[] = [];
  static last(): FakeSocket {
    const socket = FakeSocket.instances.at(-1);
    if (!socket) throw new Error("No WebSocket was opened.");
    return socket;
  }
  readyState = 0;
  sent: any[] = [];
  closedWith?: number;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.instances.push(this);
    queueMicrotask(() => {
      if (this.readyState !== 0) return;
      this.readyState = 1;
      this.onopen?.({});
    });
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(code = 1000): void {
    this.readyState = 3;
    this.closedWith = code;
  }
  /** The server publishes a message of a topic. */
  emit(topic: string, data: unknown): void {
    this.onmessage?.({ data: JSON.stringify({ topic, at: new Date().toISOString(), data }) });
  }
  /** The server closes the connection. */
  drop(code: number): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

/** XMLHttpRequest double: keeps what the page sends and lets the test play the service. Only the upload of an image uses it. */
export class FakeUpload {
  static instances: FakeUpload[] = [];
  static last(): FakeUpload {
    const upload = FakeUpload.instances.at(-1);
    if (!upload) throw new Error("No file was sent.");
    return upload;
  }
  method = "";
  url = new URL("http://localhost");
  headers: Record<string, string> = {};
  body: unknown;
  sent = false;
  aborted = false;
  status = 0;
  responseText = "";
  withCredentials = false;
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null; onload: (() => void) | null } = { onprogress: null, onload: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    FakeUpload.instances.push(this);
  }
  open(method: string, url: string): void {
    this.method = method;
    this.url = new URL(url, location.origin);
  }
  setRequestHeader(name: string, value: string): void {
    this.headers[name.toLowerCase()] = value;
  }
  getResponseHeader(): string | null {
    return null;
  }
  send(body: unknown): void {
    this.body = body;
    this.sent = true;
  }
  abort(): void {
    this.aborted = true;
    this.onabort?.();
  }
  /** These bytes left the page; all of them end the sending. */
  progress(loaded: number, total: number): void {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total });
    if (loaded === total) this.upload.onload?.();
  }
  /** The service answers, with `data` or with an error. */
  answer(status: number, body: { data?: unknown; error?: { code: string; message: string; details?: Record<string, unknown> } }): void {
    this.status = status;
    this.responseText = JSON.stringify({ ok: !body.error, ...body });
    this.onload?.();
  }
  /** The connection fell. */
  drop(): void {
    this.onerror?.();
  }
}

/** Installs the fake service and socket, sets the route and renders the application. */
/** Opens the application at `path`; `state` is what the entry of the history already carries. */
export function mount(path: string, w: World, state: Record<string, unknown> | null = null) {
  FakeSocket.instances = [];
  (globalThis as any).WebSocket = FakeSocket;
  FakeUpload.instances = [];
  (globalThis as any).XMLHttpRequest = FakeUpload;
  (globalThis as any).fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input), location.origin);
    const call: Call = { method: (init.method ?? "GET").toUpperCase(), path: url.pathname, query: url.searchParams, body: init.body ? JSON.parse(String(init.body)) : undefined };
    w.calls.push(call);
    // The real guard refuses a state change without a JSON body (415); only a DELETE may come without one.
    const type = new Headers(init.headers).get("content-type");
    // The upload of an image takes only the binary type.
    const wanted = call.path.endsWith("/images/upload") ? "application/octet-stream" : "application/json";
    if (call.method !== "GET" && call.method !== "HEAD" && type !== wanted && !(call.method === "DELETE" && !type && !init.body)) {
      return new Response(JSON.stringify({ ok: false, error: { code: "unsupported_media_type", message: "Send the body as application/json." } }), { status: 415, headers: { "Content-Type": "application/json" } });
    }
    return answer(w, call);
  };
  history.replaceState(state, "", path);
  render(<App />);
  return within(document.body);
}

/** Unmounts the application and clears what a test left in the browser. */
export function reset(): void {
  cleanup();
  live.disconnect();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // storage unavailable
  }
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-palette");
}

/** Calls of one route recorded by the fake service. */
export const callsTo = (w: World, method: string, path: string) => w.calls.filter((call) => call.method === method && call.path === path);

/** Everything the browser kept or printed, to look for secrets in. */
export function browserLeftovers(): string {
  const dump: string[] = [document.documentElement.outerHTML];
  for (const storage of [localStorage, sessionStorage]) for (let i = 0; i < storage.length; i++) dump.push(`${storage.key(i)}=${storage.getItem(storage.key(i)!)}`);
  return dump.join("\n");
}
