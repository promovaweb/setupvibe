/**
 * Client of the service API (specs 0030 and 0031).
 *
 * Every call goes to the same origin with the session cookie, which the
 * browser sends by itself; the service protects the cookie with
 * `SameSite=Strict` and checks `Origin` and `Sec-Fetch-Site`, so there is no
 * token for the page to keep. Answers use the envelope `{ ok, data }` or
 * `{ ok: false, error: { code, message, fields? } }`.
 *
 * A 401 outside the sign-in calls tells the listeners of `onUnauthorized`,
 * which send the person to the login. Nothing here logs or stores a request
 * or an answer.
 */
import type { PaletteId } from "./theme.ts";
import type {
  MigrationStatus,
  AccountDetails,
  CreatedApiKey,
  DockerContainer,
  DockerConfigDetail,
  DockerConfigsList,
  DockerImage,
  DockerLogHistoryEntriesData,
  DockerLogHistoryKind,
  DockerLogHistoryReadParams,
  DockerLogHistorySourceDetail,
  DockerLogHistorySourcesData,
  DockerNetwork,
  DockerNetworkDetail,
  DockerNodeDetail,
  DockerNodeRole,
  DockerNodesList,
  DockerSecretDetail,
  DockerSecretsList,
  DockerService,
  DockerStack,
  DockerStackCandidatesResult,
  DockerStackDetail,
  DockerStackGraph,
  DockerStackSaveResult,
  DockerStackSourceFile,
  DockerSwarmCreatePlan,
  DockerSwarmCreateResult,
  DockerSwarmJoinInfo,
  DockerVolume,
  DockerVolumeDetail,
  DoctorData,
  InventoryData,
  ItemSheetData,
  LanguageVersionsData,
  BundlesData,
  BundleDetailData,
  LogsData,
  MachineData,
  MachineImportPreviewData,
  MachineImportSource,
  MachineRunsData,
  ManagedLocalKeysData,
  ManagedMachineDetailData,
  ManagedMachinesListData,
  ManagedMachineStatusData,
  NetcheckResult,
  TailscaleCredentialConnectRequest,
  TailscaleCredentialConnectResult,
  TailscaleCredentialData,
  TailscaleEnrollRecordData,
  TailscaleNetworkData,
  TailscaleNetworkDeviceData,
  TailscaleNetworkKeyData,
  TailscaleNetworkPolicyData,
  TailscalePanel, TailscalePrefs,
  OperationRequest,
  RepeatableRequest,
  OperationView,
  ProxmoxBackupJobData,
  ProxmoxBackupJobsData,
  ProxmoxBackupsData,
  ProxmoxBridgesData,
  ProxmoxCatalogData,
  ProxmoxCloudInitDump,
  ProxmoxCloudInitDumpType,
  ProxmoxConnection,
  ProxmoxData,
  ProxmoxGuestData,
  ProxmoxImagesData, ProxmoxImageTargetsData, ProxmoxNewSnippet, ProxmoxSnippetContentData, ProxmoxSnippetSaved, ProxmoxSnippetsData, ProxmoxUpload, ProxmoxUploadPlan, ProxmoxInterfaceData, ProxmoxNetworkData,
  ProxmoxNewStorage, ProxmoxStorageCreated, ProxmoxStorageData, ProxmoxStoragesData,
  ProxmoxAccessReads, ProxmoxAccessRoleData, ProxmoxAccessUserData, ProxmoxEffectiveData, ProxmoxNewToken, ProxmoxNewUser, ProxmoxTokenCreated, ProxmoxUserCreated,
  ProxmoxClusterReads, ProxmoxGroupsReads, ProxmoxDiskData, ProxmoxDiskPool, ProxmoxDiskPoolData, ProxmoxDiskPoolsData, ProxmoxDisksData, ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxFirewallQuery, ProxmoxFirewallReads,
  ProxmoxConnectionEdit, ProxmoxNewConnection,
  ProxmoxMetricReads, ProxmoxNodeReads,
  ProxmoxSnapshotsData,
  ProxmoxUncoveredData,
  QemuData,
  TailscaleData,
  UsersData,
  CreatedMcpUrl,
  ForecastSeries,
  HistoryMetric,
  HistorySeries,
  LiveStats,
  MachinePeriod,
  ModuleEntry,
  Operation,
  Overview,
  SessionState,
  SettingsView,
  StatsItems,
  SystemInfo, DisksData } from "./types.ts";

export const API_PREFIX = "/api/v1";
const BINARY = "application/octet-stream";

/** Failure of an API call, with the status and the code of the envelope. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** Seconds to wait, from `Retry-After`, on 429 and 503. */
    readonly retryAfter?: number,
    readonly fields?: Record<string, string>,
    /** Extra facts of the error, such as the id of the operation that is running. */
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Listener = () => void;
const unauthorized = new Set<Listener>();

/** Registers a listener for a lost session; returns the function that removes it. */
export function onUnauthorized(listener: Listener): () => void {
  unauthorized.add(listener);
  return () => unauthorized.delete(listener);
}

/** Tells every listener the session ended (401 or WebSocket close 4401). */
export function notifyUnauthorized(): void {
  for (const listener of [...unauthorized]) listener();
}

interface RequestOptions {
  body?: unknown;
  /** True on the calls where a 401 is an answer, not a lost session. */
  quiet401?: boolean;
  signal?: AbortSignal;
  /** The route takes a file, and this call only asks about it: the binary type goes with no body. */
  binary?: boolean;
}

interface Envelope<T> {
  ok?: boolean;
  data?: T;
  error?: { code?: string; message?: string; fields?: Record<string, string>; details?: Record<string, unknown> };
}

/** The failure an answer tells. */
function failure(status: number, { error }: Envelope<unknown>, retryAfter: string | null): ApiError {
  const retry = Number(retryAfter ?? "");
  return new ApiError(status, error?.code ?? `http_${status}`, error?.message ?? `HTTP ${status}`, Number.isFinite(retry) && retry > 0 ? retry : undefined, error?.fields, error?.details);
}

/** Runs one call and returns `data`; throws `ApiError` on any failure. */
export async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  // The service refuses a state change without a JSON body (415): a POST, PUT or PATCH with nothing to say sends an empty object.
  const body = options.binary ? undefined : options.body ?? (method === "POST" || method === "PUT" || method === "PATCH" ? {} : undefined);
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      method,
      credentials: "same-origin",
      headers: options.binary ? { Accept: "application/json", "Content-Type": BINARY } : body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
    });
  } catch {
    throw new ApiError(0, "network", "The service did not answer.");
  }
  if (response.status === 204) return undefined as T;
  let envelope: Envelope<T> = {};
  try {
    envelope = (await response.json()) as Envelope<T>;
  } catch {
    envelope = {};
  }
  if (response.ok && envelope.ok !== false) return envelope.data as T;
  if (response.status === 401 && !options.quiet401) notifyUnauthorized();
  throw failure(response.status, envelope, response.headers.get("Retry-After"));
}

/** What a sending tells while the file leaves the page. */
export interface SendOptions {
  signal: AbortSignal;
  /** Bytes that left, of all of them. */
  onProgress(sent: number, total: number): void;
}

/**
 * Sends a file as the body of a POST (spec 0104). The browser reads it from
 * the disk piece by piece: the page hands over the `File` and never its
 * content. It is an XMLHttpRequest because `fetch` does not tell what left.
 * An aborted sending throws an `ApiError` with the code `aborted`.
 */
export function sendFile<T>(path: string, file: File, { signal, onProgress }: SendOptions): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const call = new XMLHttpRequest();
    const abort = () => call.abort();
    const end = (settle: () => void) => {
      signal.removeEventListener("abort", abort);
      settle();
    };
    call.open("POST", `${API_PREFIX}${path}`);
    call.setRequestHeader("Accept", "application/json");
    call.setRequestHeader("Content-Type", BINARY);
    call.upload.onprogress = (event) => onProgress(event.loaded, event.lengthComputable ? event.total : file.size);
    call.upload.onload = () => onProgress(file.size, file.size);
    call.onerror = () => end(() => reject(new ApiError(0, "network", "The service did not answer.")));
    call.onabort = () => end(() => reject(new ApiError(0, "aborted", "The upload was cancelled.")));
    call.onload = () =>
      end(() => {
        let envelope: Envelope<T> = {};
        try {
          envelope = JSON.parse(call.responseText) as Envelope<T>;
        } catch {
          // An answer that is not the envelope is told by its status.
        }
        if (call.status >= 200 && call.status < 300 && envelope.ok !== false) return resolve(envelope.data as T);
        if (call.status === 401) notifyUnauthorized();
        reject(failure(call.status, envelope, call.getResponseHeader("Retry-After")));
      });
    if (signal.aborted) return reject(new ApiError(0, "aborted", "The upload was cancelled."));
    signal.addEventListener("abort", abort);
    call.send(file);
  });
}

const query = (params: Record<string, string | number>) =>
  Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");

/** The calls the web makes, one function per route. */
export const api = {
  session: () => request<SessionState>("GET", "/auth/session", { quiet401: true }),
  setup: (body: { setupCode: string; pin: string; apiEnabled: boolean; dockerEnabled: boolean }) =>
    request<SettingsView>("POST", "/setup", { body, quiet401: true }),
  login: (body: { pin: string }) => request<{ expiresAt: string }>("POST", "/auth/login", { body, quiet401: true }),
  logout: () => request<void>("POST", "/auth/logout", { quiet401: true }),
  system: () => request<SystemInfo>("GET", "/system"),
  modules: () => request<ModuleEntry[]>("GET", "/modules"),
  settings: () => request<SettingsView>("GET", "/settings"),
  patchSettings: (body: { apiEnabled?: boolean; dockerEnabled?: boolean; palette?: PaletteId }) => request<SettingsView>("PATCH", "/settings", { body }),
  changePin: (body: { currentPin: string; newPin: string }) => request<{ sessionsRevoked: number }>("POST", "/settings/pin", { body }),
  createApiKey: () => request<CreatedApiKey>("POST", "/settings/api-key"),
  revokeApiKey: () => request<void>("DELETE", "/settings/api-key"),
  createMcpUrl: () => request<CreatedMcpUrl>("POST", "/settings/mcp-url"),
  revokeMcpUrl: () => request<void>("DELETE", "/settings/mcp-url"),
  liveStats: () => request<LiveStats>("GET", "/stats/live"),
  disks: () => request<DisksData>("GET", "/disks"),
  /** `metric` is a name the service accepts: `cpu`, `mem_used`, `disk_used:<mount>`, `net_rx:<interface>`. */
  history: (metric: string, from: Date, to: Date, step: number) =>
    request<HistorySeries>("GET", `/stats/history?${query({ metric, from: from.toISOString(), to: to.toISOString(), step })}`),
  /** History by shorthand period (`24h`, `48h`, `72h`, `7d`, spec 0059). */
  historyPeriod: (metric: string, period: MachinePeriod) =>
    request<HistorySeries>("GET", `/stats/history?${query({ metric, period })}`),
  /** 48-hour forecast of one metric (spec 0059). */
  forecast: (metric: string, horizon = 48) =>
    request<ForecastSeries>("GET", `/stats/forecast?${query({ metric, horizon })}`),
  /** Tracked mounts, network interfaces and Docker containers in the 7-day history (spec 0059). */
  statsItems: () => request<StatsItems>("GET", "/stats/items"),
  overview: () => request<Overview>("GET", "/overview"),
  /** Read of the Migration screen (spec 0048). */
  migration: () => request<MigrationStatus>("GET", "/migration"),
  planOperation: (command: string[], args: string[]) => request<Operation>("POST", "/operations", { body: { command, args, dry_run: true } }),
  runOperation: (command: string[], args: string[], planId: string) => request<Operation>("POST", "/operations", { body: { command, args, confirm: true, plan_id: planId } }),
  operation: (id: string) => request<Operation>("GET", `/operations/${encodeURIComponent(id)}`),

  /* Modules (spec 0034): one read per screen of the TUI. */
  inventory: () => request<InventoryData>("GET", "/inventory"),
  /** Sheet of one item (spec 0052); 404 for an id the inventory does not have. */
  item: (id: string) => request<ItemSheetData>("GET", `/inventory/${encodeURIComponent(id)}`),
  /** Stable lines mise knows for one language (spec 0077); asks mise, so it needs the network. */
  languageVersions: (id: string) => request<LanguageVersionsData>("GET", `/languages/${encodeURIComponent(id)}`),
  /** Install bundles (spec 0051); 404 where the edition offers none (Windows, WSL). */
  bundles: () => request<BundlesData>("GET", "/bundles"),
  /** One install bundle with its items (spec 0058); 404 for an unknown id. */
  bundle: (id: string) => request<BundleDetailData>("GET", `/bundles/${encodeURIComponent(id)}`),
  users: () => request<UsersData>("GET", "/users"),
  user: (name: string) => request<AccountDetails | { account: AccountDetails }>("GET", `/users/${encodeURIComponent(name)}`),
  doctor: () => request<DoctorData>("GET", "/doctor"),
  logs: (run?: string) => request<LogsData>("GET", run ? `/logs?${query({ run })}` : "/logs"),
  tailscale: () => request<TailscaleData>("GET", "/tailscale"),
  netcheck: () => request<NetcheckResult>("GET", "/tailscale/netcheck"),
  /** Node settings of `tailscale set` and the exit nodes of the tailnet (spec 0049). */
  tailscalePrefs: () => request<TailscalePrefs>("GET", "/tailscale/prefs"),
  /** The Panel in the tailnet (spec 0054). */
  tailscalePanel: () => request<TailscalePanel>("GET", "/tailscale/panel"),
  /** Stored Tailscale credential metadata without its value (spec 0117). */
  tailscaleCredential: () => request<TailscaleCredentialData>("GET", "/tailscale/credential"),
  /** Tests and saves a Tailscale credential; the value goes only in this POST body (spec 0117). */
  connectTailscaleCredential: (body: TailscaleCredentialConnectRequest) =>
    request<TailscaleCredentialConnectResult>("POST", "/tailscale/credential", { body }),
  /** Machines of the tailnet read through the Tailscale API (spec 0117). */
  tailscaleNetwork: () => request<TailscaleNetworkData>("GET", "/tailscale/network"),
  /** One machine of the tailnet read through the Tailscale API (spec 0117). */
  tailscaleNetworkDevice: (id: string) =>
    request<TailscaleNetworkDeviceData>("GET", `/tailscale/network/devices/${encodeURIComponent(id)}`),
  /** Plan and HuJSON diff of `tailscale network prepare` (spec 0117). */
  tailscaleNetworkPolicy: () => request<TailscaleNetworkPolicyData>("GET", "/tailscale/network/policy"),
  /** Plan and CLI command of an entry key for a new server; no key is returned (spec 0117). */
  tailscaleNetworkKey: () => request<TailscaleNetworkKeyData>("GET", "/tailscale/network/key"),
  /** Result of the background `tailscale enroll --after` run, without the key (spec 0117). */
  tailscaleEnrollRecord: () => request<TailscaleEnrollRecordData>("GET", "/tailscale/enroll"),
  /** Managed SSH machines list (spec 0118). */
  machines: () => request<ManagedMachinesListData>("GET", "/machines"),
  /** One managed SSH machine with host fingerprint, origins, links and warnings (spec 0118). */
  machineDetail: (name: string) => request<ManagedMachineDetailData>("GET", `/machines/${encodeURIComponent(name)}`),
  /** Last saved status of one managed SSH machine without opening SSH (spec 0118). */
  machineStatus: (name: string) => request<ManagedMachineStatusData>("GET", `/machines/${encodeURIComponent(name)}/status`),
  /** Local SSH keys in ~/.ssh without private key bytes (spec 0118). */
  machineKeys: () => request<ManagedLocalKeysData>("GET", "/machines/keys"),
  /** History of machine actions across all machines, newest first (spec 0119). */
  machineRuns: (params?: { machine?: string; action?: string; since?: string; limit?: number }) => {
    const clean = params
      ? (Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== "")) as Record<string, string | number>)
      : {};
    const qs = query(clean);
    return request<MachineRunsData>("GET", `/machines/runs${qs ? `?${qs}` : ""}`);
  },
  /** History of machine actions for one machine, newest first (spec 0119). */
  machineRunsOf: (name: string, params?: { action?: string; since?: string; limit?: number }) => {
    const clean = params
      ? (Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== "")) as Record<string, string | number>)
      : {};
    const qs = query(clean);
    return request<MachineRunsData>("GET", `/machines/${encodeURIComponent(name)}/runs${qs ? `?${qs}` : ""}`);
  },
  /** Passive import preview from ssh-config, tailscale, swarm, ansible or proxmox (spec 0118). */
  machineImportPreview: (source: MachineImportSource, params?: { project?: string; environment?: string; connection?: string }) => {
    const clean = params
      ? (Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== "")) as Record<string, string>)
      : {};
    const qs = query(clean);
    return request<MachineImportPreviewData>("GET", `/machines/import/${encodeURIComponent(source)}${qs ? `?${qs}` : ""}`);
  },
  machine: () => request<MachineData>("GET", "/machine"),
  qemu: () => request<QemuData>("GET", "/qemu"),
  /** Every Proxmox connection with its nodes, guests and storage (spec 0090); one that fails carries its own error. */
  proxmox: () => request<ProxmoxData>("GET", "/proxmox"),
  proxmoxGuest: (connection: string, vmid: string) =>
    request<ProxmoxGuestData>("GET", `/proxmox/${encodeURIComponent(connection)}/guests/${encodeURIComponent(vmid)}`),
  /** Snapshots of a guest, newest first (spec 0091). */
  proxmoxSnapshots: (connection: string, vmid: string) =>
    request<ProxmoxSnapshotsData>("GET", `/proxmox/${encodeURIComponent(connection)}/guests/${encodeURIComponent(vmid)}/snapshots`),
  /** The configuration Proxmox generates for the cloud-init of a VM (spec 0097); the service masks every password. */
  proxmoxCloudInitDump: (connection: string, vmid: number, type: ProxmoxCloudInitDumpType) =>
    request<ProxmoxCloudInitDump>("GET", `/proxmox/${encodeURIComponent(connection)}/guests/${vmid}/cloudinit-dump?${query({ type })}`),
  /** Backups of a connection, newest first, or only the ones of a guest (spec 0092). */
  proxmoxBackups: (connection: string, vmid?: number) =>
    request<ProxmoxBackupsData>("GET", `/proxmox/${encodeURIComponent(connection)}/backups${vmid === undefined ? "" : `?${query({ vmid })}`}`),
  /** Backup jobs of a server (spec 0093), one of them with the guests it covers, and the guests in none. */
  proxmoxBackupJobs: (connection: string) => request<ProxmoxBackupJobsData>("GET", `/proxmox/${encodeURIComponent(connection)}/backup-jobs`),
  proxmoxBackupJob: (connection: string, id: string) => request<ProxmoxBackupJobData>("GET", `/proxmox/${encodeURIComponent(connection)}/backup-jobs/${encodeURIComponent(id)}`),
  /** What a new guest needs (spec 0094): the ISOs or the container templates a node can use, and its bridges. */
  proxmoxImages: (connection: string, filter?: { kind: "iso" | "template"; node: string }) => request<ProxmoxImagesData>("GET", `/proxmox/${encodeURIComponent(connection)}/images${filter ? `?${query(filter)}` : ""}`),
  /** The container templates a node offers to download (spec 0095). */
  proxmoxImageCatalog: (connection: string, node: string) => request<ProxmoxCatalogData>("GET", `/proxmox/${encodeURIComponent(connection)}/image-catalog?${query({ node })}`),
  /** Where a file may go, and the plan and the sending of an image (spec 0104): the plan takes only the size. */
  proxmoxImageTargets: (connection: string) => request<ProxmoxImageTargetsData>("GET", `/proxmox/${encodeURIComponent(connection)}/image-targets`),
  planProxmoxUpload: (connection: string, upload: ProxmoxUpload, size: number) =>
    request<{ connection: string; plan: ProxmoxUploadPlan }>("POST", `/proxmox/${encodeURIComponent(connection)}/images/upload?${query({ ...upload, dry_run: "true", size })}`, { binary: true }),
  uploadProxmoxImage: (connection: string, upload: ProxmoxUpload, file: File, options: SendOptions) =>
    sendFile<OperationView>(`/proxmox/${encodeURIComponent(connection)}/images/upload?${query({ ...upload })}`, file, options),
  /** The files of cloud-init, the content of one, always masked, and the only route that takes a content. */
  proxmoxSnippets: (connection: string, node?: string) => request<ProxmoxSnippetsData>("GET", `/proxmox/${encodeURIComponent(connection)}/snippets${node ? `?${query({ node })}` : ""}`),
  proxmoxSnippetContent: (connection: string, volume: string, node: string) => request<ProxmoxSnippetContentData>("GET", `/proxmox/${encodeURIComponent(connection)}/snippets/content?${query({ volume, node })}`),
  saveProxmoxSnippet: (connection: string, body: ProxmoxNewSnippet) => request<ProxmoxSnippetSaved>("PUT", `/proxmox/${encodeURIComponent(connection)}/snippets/content`, { body }),
  proxmoxBridges: (connection: string, node: string) => request<ProxmoxBridgesData>("GET", `/proxmox/${encodeURIComponent(connection)}/bridges?${query({ node })}`),
  /** Network of the nodes, with what waits to be applied (spec 0099). */
  proxmoxNetwork: (connection: string) => request<ProxmoxNetworkData>("GET", `/proxmox/${encodeURIComponent(connection)}/network`),
  proxmoxInterface: (connection: string, node: string, name: string) =>
    request<ProxmoxInterfaceData>("GET", `/proxmox/${encodeURIComponent(connection)}/network/${encodeURIComponent(name)}?${query({ node })}`),
  /** The storages Proxmox has defined, and one with what uses it (spec 0100). */
  proxmoxStorages: (connection: string) => request<ProxmoxStoragesData>("GET", `/proxmox/${encodeURIComponent(connection)}/storages`),
  proxmoxStorage: (connection: string, name: string) => request<ProxmoxStorageData>("GET", `/proxmox/${encodeURIComponent(connection)}/storages/${encodeURIComponent(name)}`),
  /** A new storage, or its plan with `dry_run`. A password leaves the page only here and in the next call, never in an operation. */
  createProxmoxStorage: (connection: string, body: ProxmoxNewStorage) => request<ProxmoxStorageCreated>("POST", `/proxmox/${encodeURIComponent(connection)}/storages`, { body }),
  setProxmoxStorageSecret: (connection: string, name: string, password: string) =>
    request<{ connection: string; storage: string; changed: boolean }>("PUT", `/proxmox/${encodeURIComponent(connection)}/storages/${encodeURIComponent(name)}/secret`, { body: { password } }),
  /** Users, groups, roles, API tokens, permissions and realms of Proxmox, and one user or role with what it has (spec 0101). */
  proxmoxAccess: <K extends keyof ProxmoxAccessReads>(connection: string, resource: K) => request<ProxmoxAccessReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/access/${resource}`),
  proxmoxAccessUser: (connection: string, userid: string) => request<ProxmoxAccessUserData>("GET", `/proxmox/${encodeURIComponent(connection)}/access/users/${encodeURIComponent(userid)}`),
  proxmoxAccessRole: (connection: string, roleid: string) => request<ProxmoxAccessRoleData>("GET", `/proxmox/${encodeURIComponent(connection)}/access/roles/${encodeURIComponent(roleid)}`),
  /** What a user or a token can do, on one path or on every path with a permission. */
  proxmoxEffective: (connection: string, subject: string, path?: string) => request<ProxmoxEffectiveData>("GET", `/proxmox/${encodeURIComponent(connection)}/access/permissions?${query({ subject, ...(path ? { path } : {}) })}`),
  /** A new user, or its plan with `dry_run`: the only call that takes its password. */
  createProxmoxUser: (connection: string, body: ProxmoxNewUser) => request<ProxmoxUserCreated>("POST", `/proxmox/${encodeURIComponent(connection)}/access/users`, { body }),
  /** A new API token, or its plan with `dry_run`: the only answer that has its secret. */
  createProxmoxToken: (connection: string, body: ProxmoxNewToken) => request<ProxmoxTokenCreated>("POST", `/proxmox/${encodeURIComponent(connection)}/access/tokens`, { body }),
  /** The firewall of a level (spec 0102): what it has, its rules, the names they use, the macros and the log. */
  proxmoxFirewall: <K extends keyof ProxmoxFirewallReads>(connection: string, resource: K, level: ProxmoxFirewallQuery = {}) => request<ProxmoxFirewallReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/firewall/${resource}?${query(level)}`),
  proxmoxFirewallGroup: (connection: string, group: string) => request<ProxmoxFirewallGroupData>("GET", `/proxmox/${encodeURIComponent(connection)}/firewall/groups/${encodeURIComponent(group)}`),
  proxmoxFirewallIpset: (connection: string, name: string, level: ProxmoxFirewallQuery = {}) => request<ProxmoxFirewallIpsetData>("GET", `/proxmox/${encodeURIComponent(connection)}/firewall/ipsets/${encodeURIComponent(name)}?${query(level)}`),
  /** The cluster, the options of the datacenter and the high availability (spec 0103). */
  proxmoxClusterRead: <K extends keyof ProxmoxClusterReads>(connection: string, resource: K) => request<ProxmoxClusterReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/${resource}`),
  /** The resource pools, the tags in use and the guests a group reaches (spec 0108); a list goes with commas. */
  proxmoxGroupsRead: <K extends keyof ProxmoxGroupsReads>(connection: string, resource: K, params: Record<string, string | number> = {}) => {
    const search = query(params);
    return request<ProxmoxGroupsReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/${resource}${search ? `?${search}` : ""}`);
  },
  /** Disks of the nodes, with their health, and the pools over them (spec 0105). */
  proxmoxDisks: (connection: string) => request<ProxmoxDisksData>("GET", `/proxmox/${encodeURIComponent(connection)}/disks`),
  proxmoxDisk: (connection: string, node: string, disk: string) => request<ProxmoxDiskData>("GET", `/proxmox/${encodeURIComponent(connection)}/disks/detail?${query({ node, disk })}`),
  proxmoxDiskPools: (connection: string) => request<ProxmoxDiskPoolsData>("GET", `/proxmox/${encodeURIComponent(connection)}/disk-pools`),
  /** `volumeGroup` tells apart the LVM-thin pools of the same name. */
  proxmoxDiskPool: (connection: string, { node, kind, name, volumeGroup }: Pick<ProxmoxDiskPool, "node" | "kind" | "name" | "volumeGroup">) =>
    request<ProxmoxDiskPoolData>("GET", `/proxmox/${encodeURIComponent(connection)}/disk-pools/detail?${query({ node, kind, name, ...(volumeGroup ? { volume_group: volumeGroup } : {}) })}`),
  /** One read of a node (spec 0106): its state, services, updates, DNS, time, certificates, log and tasks. */
  proxmoxNodeRead: <K extends keyof ProxmoxNodeReads>(connection: string, node: string, resource: K, params: Record<string, string | number> = {}) =>
    request<ProxmoxNodeReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/nodes/${encodeURIComponent(node)}/${resource}?${query(params)}`),
  /** One read of the history of use (spec 0107): of a node, a guest or a storage, the top consumers and the forecast of the storages. */
  proxmoxMetrics: <K extends keyof ProxmoxMetricReads>(connection: string, resource: K, params: Record<string, string | number> = {}) =>
    request<ProxmoxMetricReads[K]>("GET", `/proxmox/${encodeURIComponent(connection)}/metrics/${resource}?${query(params)}`),
  proxmoxUncovered: (connection: string) => request<ProxmoxUncoveredData>("GET", `/proxmox/${encodeURIComponent(connection)}/backup-jobs/uncovered`),
  /** The secret of the token leaves the page only in this call; the service keeps it in the vault. */
  addProxmoxConnection: (body: ProxmoxNewConnection) =>
    request<{ connection: Omit<ProxmoxConnection, "nodes" | "guests" | "storage" | "error"> }>("POST", "/proxmox/connections", { body }),
  /** Edits a server (spec 0120): the service tests the new data before it saves, and answers 502 when the test fails. */
  editProxmoxConnection: (name: string, body: ProxmoxConnectionEdit) =>
    request<{ changed: boolean; connection: Omit<ProxmoxConnection, "nodes" | "guests" | "storage" | "error">; tested: { version: string; nodes: number } | null }>("PATCH", `/proxmox/connections/${encodeURIComponent(name)}`, { body }),
  dockerContainers: () => request<DockerContainer[]>("GET", "/docker/containers"),
  dockerServices: () => request<DockerService[]>("GET", "/docker/services"),
  dockerNetworks: () => request<DockerNetwork[]>("GET", "/docker/networks"),
  dockerVolumes: () => request<DockerVolume[]>("GET", "/docker/volumes"),
  dockerImages: () => request<DockerImage[]>("GET", "/docker/images"),
  dockerStacks: () => request<DockerStack[]>("GET", "/docker/stacks"),
  dockerStackCandidates: (name?: string) =>
    request<DockerStackCandidatesResult>("GET", name ? `/docker/stacks/candidates?${query({ name })}` : "/docker/stacks/candidates"),
  dockerStack: (name: string) => request<DockerStackDetail>("GET", `/docker/stacks/${encodeURIComponent(name)}`),
  dockerStackGraph: (name: string) => request<DockerStackGraph>("GET", `/docker/stacks/${encodeURIComponent(name)}/graph`),
  dockerStackSource: (name: string) => request<DockerStackSourceFile>("GET", `/docker/stacks/${encodeURIComponent(name)}/source`),
  dockerStackSaveFile: (name: string, body: { yaml: string; baseSha256?: string; dryRun?: boolean }) =>
    request<DockerStackSaveResult>("PUT", `/docker/stacks/${encodeURIComponent(name)}/file`, { body }),
  dockerNodes: () => request<DockerNodesList>("GET", "/docker/nodes"),
  dockerNode: (id: string) => request<DockerNodeDetail>("GET", `/docker/nodes/${encodeURIComponent(id)}`),
  dockerSwarmJoin: (role: DockerNodeRole) => request<DockerSwarmJoinInfo>("GET", `/docker/swarm/join/${role}`),
  dockerNetworkDetail: (id: string) => request<DockerNetworkDetail>("GET", `/docker/networks/${encodeURIComponent(id)}`),
  dockerVolumeDetail: (name: string) => request<DockerVolumeDetail>("GET", `/docker/volumes/${encodeURIComponent(name)}`),
  dockerSecrets: () => request<DockerSecretsList>("GET", "/docker/secrets"),
  dockerSecret: (id: string) => request<DockerSecretDetail>("GET", `/docker/secrets/${encodeURIComponent(id)}`),
  dockerConfigs: () => request<DockerConfigsList>("GET", "/docker/configs"),
  dockerConfig: (id: string, content = false) =>
    request<DockerConfigDetail>("GET", `/docker/configs/${encodeURIComponent(id)}?${query({ content: content ? "true" : "false" })}`),
  dockerCreateSecret: (body: { name: string; value: string; labels?: Record<string, string>; dry_run?: boolean }) =>
    request<DockerSwarmCreatePlan | DockerSwarmCreateResult>("POST", "/docker/secrets", { body }),
  dockerCreateConfig: (body: { name: string; content: string; labels?: Record<string, string>; dry_run?: boolean }) =>
    request<DockerSwarmCreatePlan | DockerSwarmCreateResult>("POST", "/docker/configs", { body }),
  dockerLogHistorySources: () => request<DockerLogHistorySourcesData>("GET", "/docker/logs/history"),
  dockerLogHistorySource: (kind: DockerLogHistoryKind, ref: string) =>
    request<DockerLogHistorySourceDetail>("GET", `/docker/logs/history/${kind}/${encodeURIComponent(ref)}`),
  dockerLogHistoryEntries: (kind: DockerLogHistoryKind, ref: string, params: DockerLogHistoryReadParams = {}, signal?: AbortSignal) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== "")) as Record<string, string | number>;
    const qs = query(clean);
    return request<DockerLogHistoryEntriesData>("GET", `/docker/logs/history/${kind}/${encodeURIComponent(ref)}/entries${qs ? `?${qs}` : ""}`, { signal });
  },
  dockerLogHistoryDownload: async (
    kind: DockerLogHistoryKind,
    ref: string,
    params: Omit<DockerLogHistoryReadParams, "limit" | "cursor"> = {},
    signal?: AbortSignal,
  ): Promise<{ blob: Blob; filename: string; warning: string | null }> => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== "")) as Record<string, string | number>;
    const qs = query(clean);
    let response: Response;
    try {
      response = await fetch(`${API_PREFIX}/docker/logs/history/${kind}/${encodeURIComponent(ref)}/download${qs ? `?${qs}` : ""}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "text/plain, application/json" },
        signal,
      });
    } catch {
      throw new ApiError(0, "network", "The service did not answer.");
    }
    if (!response.ok) {
      let envelope: Envelope<unknown> = {};
      try {
        envelope = (await response.json()) as Envelope<unknown>;
      } catch {
        envelope = {};
      }
      if (response.status === 401) notifyUnauthorized();
      throw failure(response.status, envelope, response.headers.get("Retry-After"));
    }
    const disposition = response.headers.get("Content-Disposition") ?? "";
    const matched = /filename="([^"]+)"/.exec(disposition);
    const fallback = `setupvibe-logs-${kind}-${ref.replace(/[^A-Za-z0-9._-]+/g, "_")}${params.day ? `-${params.day}` : ""}.log`;
    return {
      blob: await response.blob(),
      filename: matched?.[1] ?? fallback,
      warning: response.headers.get("X-SetupVibe-Warning"),
    };
  },

  /* Operations: the plan of a command and the run of a confirmed plan. */
  plan: (ask: OperationRequest | RepeatableRequest) => request<OperationView>("POST", "/operations", { body: { command: ask.command, args: ask.args ?? [], options: ask.options ?? {}, dry_run: true } }),
  /** `secret` goes to the stdin of the command and `sudoSecret` to sudo (spec 0036); both leave the page only in this call. */
  run: (ask: OperationRequest | RepeatableRequest, planId: string, secret?: string, sudoSecret?: string) =>
    request<OperationView>("POST", "/operations", {
      body: {
        command: ask.command,
        args: ask.args ?? [],
        options: ask.options ?? {},
        confirm: true,
        plan_id: planId,
        ...(secret === undefined ? {} : { stdin_secret: secret }),
        ...(sudoSecret === undefined ? {} : { sudo_secret: sudoSecret }),
      },
    }),
  follow: (id: string) => request<OperationView>("GET", `/operations/${encodeURIComponent(id)}`),
  /** The newest operations, without their events. */
  operations: () => request<OperationView[]>("GET", "/operations"),
  /** Asks a run to stop: the answer still says `running` while the command is stopping. */
  cancel: (id: string) => request<OperationView>("DELETE", `/operations/${encodeURIComponent(id)}`),
};
