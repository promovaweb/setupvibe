/**
 * Data the web reads from the service API. The shapes mirror the contracts of
 * spec 0030 (account, session, settings; since spec 0039 the account has a
 * 6-digit PIN and no username) and spec 0031 (system, modules,
 * stats, operations, live topics). Fields are only added by the API, so every
 * optional field here is one a contract leaves open.
 */

import type { PaletteId } from "./theme.ts";
import type { NextStep as CoreNextStep } from "../../../shared/machines/next-step.ts";

/** `GET /api/v1/auth/session`. */
export interface SessionState {
  authenticated: boolean;
  setupRequired: boolean;
  apiEnabled: boolean;
  dockerEnabled: boolean;
}

/** Public facts of a generated secret: never the value nor a digest. */
export interface SecretInfo {
  exists: boolean;
  prefix?: string;
  createdAt?: string;
  lastUsedAt?: string;
}

/** `GET` and `PATCH /api/v1/settings`. */
export interface SettingsView {
  apiEnabled: boolean;
  dockerEnabled: boolean;
  /** Machine color theme saved in `settings.json` (`tui.palette`, spec 0055). */
  palette?: PaletteId;
  docker?: { socketAccessible: boolean; hint?: string };
  apiKey: SecretInfo;
  /** Present when the service manages the MCP URL over HTTP. */
  mcpUrl?: SecretInfo;
  /** Whether a password typed in this session travels protected (spec 0036). */
  connection?: { secure: boolean; reason: "https" | "loopback" | "tailnet" | "plain" };
}

/** Answer of `POST /api/v1/settings/api-key`: the only place the key exists. */
export interface CreatedApiKey {
  key: string;
  prefix: string;
  createdAt: string;
}

/** Answer of `POST /api/v1/settings/mcp-url`: the only place the URL exists. */
export interface CreatedMcpUrl {
  url: string;
  prefix: string;
  createdAt: string;
}

/** `GET /api/v1/system`. */
export interface SystemInfo {
  version: string;
  edition: string;
  hostname: string;
  os?: string;
  os_version?: string;
  kernel?: string;
  arch?: string;
  uptime_sec?: number;
  variant?: string;
  /** Edition saved by `edition set`, when the service reports it. */
  default_edition?: string;
  /** TUI preferences, the first-visit default of the web. */
  tui?: { language?: string; theme?: string; palette?: PaletteId };
  /** The binary, as the About screen shows it. */
  binary?: { executable: string; runtime: string; platform: string; data_dir: string };
  /** Update state from the cache of the update check, and the executable on disk (spec 0038). */
  update?: {
    current: string;
    latest: string | null;
    updateAvailable: boolean;
    source: "network" | "cache" | "offline" | "unknown";
    /** Release notes of the published version. */
    changelog?: string | null;
    /** One-line installer that updates the binary. */
    installCommand?: string;
    /** Version of the executable on disk and the restart it asks for; null when unknown. */
    installed?: { version: string; restartRequired: boolean; restartCommand: string; restartMode: "systemd" | "manual" } | null;
  };
}

/** One entry of `GET /api/v1/modules`, in the order of the TUI. */
export interface ModuleEntry {
  id: string;
  title: string;
  route: string;
  /** Who reads the route (spec 0043): the API key too, or only the session; an older service leaves it out. */
  access?: "session-or-key" | "session";
}

/**
 * Live reading: `GET /api/v1/stats/live` and the `stats` topic, in the
 * field names of `liveData()` (shared/service/api/routes/stats.ts). Its
 * `disks` are the activity of each device; the use of each mount point
 * comes from `GET /api/v1/disks`.
 */
export type LiveStats = MachineLive;

/** One mount point of `GET /api/v1/disks`. */
export interface DiskUsage {
  mount: string;
  device: string;
  size: number;
  used: number;
  available: number;
  percent: number;
}

export interface DisksData {
  measured_at: string | null;
  disks: DiskUsage[];
}

export type HistoryMetric = "cpu" | "mem" | "disk" | "net";
export type HistoryPeriod = "6h" | "7d";
export type MachinePeriod = "24h" | "48h" | "72h" | "7d";

export interface HistoryPoint {
  at: string;
  avg: number;
  min?: number;
  max?: number;
}

/** `GET /api/v1/stats/history`. */
export interface HistorySeries {
  metric: string;
  step: number;
  from?: string;
  to?: string;
  points: HistoryPoint[];
}

export interface ForecastPoint {
  at: string;
  value: number;
  low: number;
  high: number;
}

/** `GET /api/v1/stats/forecast` (spec 0059). */
export interface ForecastSeries {
  metric: string;
  status: "ok" | "insufficient_data";
  method: "theil_sen_seasonal" | "theil_sen_linear" | "none";
  horizon_hours: number;
  available_hours: number;
  min_hours: number;
  slope_per_day: number;
  capacity?: number;
  full_at?: string | null;
  days_to_full?: number | null;
  growth_per_day?: number | null;
  points: ForecastPoint[];
}

export interface StatsMountItem {
  mount: string;
  device: string;
  fs_type: string;
  size: number;
  used: number;
  available: number;
  percent: number;
  last_seen: string;
}

export interface StatsInterfaceItem {
  iface: string;
  rx_bps: number;
  tx_bps: number;
  last_seen: string;
}

export interface StatsContainerItem {
  name: string;
  image: string;
  state: string;
  cpu_pct: number;
  mem_used: number;
  mem_limit: number;
  last_seen: string;
}

/** `GET /api/v1/stats/items` (spec 0059). */
export interface StatsItems {
  docker_enabled: boolean;
  mounts: StatsMountItem[];
  interfaces: StatsInterfaceItem[];
  containers: StatsContainerItem[];
}

export type CardState = "ok" | "warn" | "error" | "off";

/** One line of a module card: a label key of the TUI texts and its value. */
export interface CardFact {
  label: string;
  value: string;
  /** Text key of the value, when the value is a word to translate. */
  value_key?: string;
  tone?: CardState;
}

/** Summary of one module, computed by shared/overview.ts. */
export interface ModuleCard {
  module: string;
  number: number;
  title_key: string;
  state: CardState;
  summary: CardFact[];
}

export interface NextStep {
  key: string;
  target: string;
}

/** `GET /api/v1/overview` and the `overview` topic. */
export interface Overview {
  at: string;
  cards: ModuleCard[];
  next: NextStep;
}

/** `POST /api/v1/operations` and `GET /api/v1/operations/:id`. */
export interface Operation {
  id: string;
  status: "planned" | "running" | "succeeded" | "failed" | "cancelled";
  plan?: unknown;
  expires_at?: string;
  result?: unknown;
  error?: { code?: string; message?: string };
}

/** One message of the WebSocket `/api/v1/live`. */
export interface LiveMessage {
  topic: string;
  at: string;
  data: unknown;
}

export type ConnectionStatus = "idle" | "connecting" | "connected" | "reconnecting" | "disconnected";

/* ───────────── Modules (spec 0034): the reads of spec 0031, field by field ───────────── */

export type ItemStatus = "installed" | "outdated" | "failed" | "available" | "gui" | "system" | "init" | "unavailable" | "other";

/** One item of `GET /api/v1/inventory`. */
export interface InventoryItem {
  id: string;
  name: string;
  description: { en: string; "pt-BR": string } | string;
  /** Pinned version. */
  version: string;
  status: ItemStatus | (string & {});
  method: string;
  /** Version recorded when it was installed. */
  installed?: string;
  /** Path of a copy another manager installed. */
  elsewhere?: string;
  /** Site of the item, when the API reports it. */
  homepage?: string;
  /** Long description (spec 0052). */
  details?: { en: string; "pt-BR": string };
  /** Official documentation (spec 0052). */
  docs?: string;
}

/** Quick-start step of an embedded tool guide (spec 0072). */
export interface ItemGuideQuickStart {
  title: string;
  command: string;
  explain: string;
}

/** Localized content of an embedded tool guide (spec 0072). */
export interface ItemGuideLocale {
  purpose: string;
  whatItDoes: string;
  howToUse: string[];
  quickStart: ItemGuideQuickStart[];
  tips: string[];
}

/** External link of an embedded tool guide (spec 0072). */
export interface ItemGuideLink {
  label: { en: string; "pt-BR": string };
  url: string;
}

/** Embedded bilingual usage guide for an inventory item (spec 0072). */
export interface ItemGuide {
  id: string;
  "pt-BR": ItemGuideLocale;
  en: ItemGuideLocale;
  links: ItemGuideLink[];
}

/** Sheet of one item (spec 0052 / spec 0072), as GET /api/v1/inventory/:id answers it; the same shape as shared/item-info.ts. */
/** Version choice of a language installed by mise (spec 0077), as languages list answers it. */
export interface LanguageRow {
  id: string;
  name: string;
  tool: string;
  choice: string;
  policy: "recommended" | "latest" | "line" | "exact";
  value?: string;
  recommended: string;
  effective: string;
  installed?: string;
  pinned: boolean;
}

/** Answer of GET /api/v1/languages/:id: the row and the stable lines mise knows, newest first. */
export interface LanguageVersionsData {
  system: string | null;
  language?: LanguageRow;
  tool: string;
  lines: Array<{ line: string; latest: string }>;
}

export interface ItemInfo {
  id: string;
  /** Spec 0077: version choice, only for a language installed by mise. */
  language?: LanguageRow;
  name: string;
  category: string;
  categoryName: { en: string; "pt-BR": string };
  description: { en: string; "pt-BR": string };
  details: { en: string; "pt-BR": string };
  homepage: string;
  docs?: string;
  status: ItemStatus | (string & {});
  method: string;
  version: string;
  versionPolicy: string;
  installed?: string;
  elsewhere?: string;
  /** When SetupVibe installed or updated it, ISO 8601; null when nothing recorded it. */
  installedAt: string | null;
  installedAtSource: "selection" | "log" | null;
  /** Path of its program in PATH; null when there is none. */
  binary: string | null;
  /** Command used to verify the item installation (spec 0072). */
  verify?: string;
  /** Embedded bilingual usage guide, when available (spec 0072). */
  guide?: ItemGuide;
  requires: Array<{ id: string; name: string; status: string }>;
  requiredBy: Array<{ id: string; name: string; status: string }>;
  bundles: Array<{ id: string; name: { en: string; "pt-BR": string } }>;
  actions: string[];
  /** Terminal command of the main action. */
  command: string;
}

/** Answer of GET /api/v1/inventory/:id (spec 0052). */
export interface ItemSheetData {
  system: string | null;
  item: ItemInfo;
}

export interface InventoryCategory {
  id: string;
  title: string;
  counts: { installed: number; outdated: number; failed: number; available: number; other: number; markable: number };
  items: InventoryItem[];
}

export interface InventoryData {
  system: string | null;
  categories: InventoryCategory[];
}

/** State of an install bundle (spec 0051). */
export type BundleState = "complete" | "partial" | "missing" | "attention" | "unavailable";

/** One item of a bundle, with the status the Inventory shows. */
export interface BundleItem {
  id: string;
  name: string;
  /** Short description of the tool from the edition inventory. */
  description?: { en: string; "pt-BR": string } | string;
  status: ItemStatus | (string & {});
  version: string;
  /** Stable version offered by mise, when exposed by the API. */
  stableVersion?: string;
  method?: string;
  installed?: string;
  /** Whether the item counts in installed/total (init, gui and unavailable do not). */
  counted: boolean;
}

/** Bilingual long-form guide for a bundle (spec 0067). */
export interface BundleDetails {
  purpose: { en: string; "pt-BR": string };
  whatItDoes: { en: string; "pt-BR": string };
  audience: { en: string; "pt-BR": string };
  included: { en: string; "pt-BR": string };
  configures: { en: string; "pt-BR": string };
  firstSteps: { en: string; "pt-BR": string };
}

/** One bundle of `GET /api/v1/bundles`. */
export interface Bundle {
  id: string;
  name: { en: string; "pt-BR": string };
  description: { en: string; "pt-BR": string };
  details?: BundleDetails;
  icon: string;
  items: BundleItem[];
  total: number;
  done: number;
  missing: string[];
  outdated: string[];
  failed: string[];
  state: BundleState;
}

export interface BundlesData {
  system: string | null;
  bundles: Bundle[];
}

/** Answer of `GET /api/v1/bundles/:id`. */
export interface BundleDetailData {
  system: string | null;
  bundle: Bundle;
}

export interface LinuxAccount {
  name: string;
  uid: number;
  gid: number;
  gecos: string;
  home: string;
  shell: string;
  /** Group names and the sudo answer, when the list reports them. */
  groups?: string[];
  sudo?: "none" | "password" | "nopasswd" | (string & {});
}

/** `GET /api/v1/users/<name>`: the account and what `id`, `sudo -l` and `chage` answer. */
export interface AccountDetails extends LinuxAccount {
  primary?: string;
  /** Sudo rules; an empty list means sudo is denied, absent means unknown. */
  rules?: string[];
  passwordStatus?: string;
  changed?: string;
  expires?: string;
  inactive?: string;
  accountExpires?: string;
  minDays?: string;
  maxDays?: string;
  warnDays?: string;
}

export interface ChecklistEntry {
  label: string;
  ok: boolean;
  detail: string;
  group?: "permissions" | "folders" | "setupvibe";
}

export interface UsersData {
  accounts: LinuxAccount[];
  checklist: ChecklistEntry[];
  pending: number;
}

export interface Finding {
  id: string;
  level: "ok" | "warn" | "fail";
  text: string;
  fix?: string;
  safe?: boolean;
  params?: Record<string, string>;
}

export interface DoctorData {
  ok: boolean;
  findings: Finding[];
}

export interface LogEvent {
  time: string;
  item: string;
  action: string;
  status: "start" | "ok" | "skip" | "fail" | "info" | (string & {});
  message?: string;
}

export interface LogsData {
  runs: string[];
  run: string | null;
  events: LogEvent[];
  failed: number;
}

export interface TailscalePeer {
  id: string;
  name: string;
  dnsName: string;
  ips: string[];
  os: string;
  user?: string;
  online: boolean;
  active: boolean;
  lastSeen?: string;
  relay: string;
  /** Direct address; empty when the traffic goes through a relay. */
  curAddr: string;
  rxBytes: number;
  txBytes: number;
  exitNode: boolean;
  exitNodeOption: boolean;
  keyExpiry?: string;
  tags: string[];
}

export interface TailscaleData {
  installed: boolean;
  state: string;
  version: string;
  tailnet?: { name: string; magicDNSSuffix: string; magicDNSEnabled: boolean };
  self?: TailscalePeer & { routes: string[]; capabilities: string[]; certDomains: string[] };
  health: string[];
  peers: TailscalePeer[];
  exitNodeInUse?: string;
  serve: string[];
  /** Services published by Serve (spec 0049). */
  services?: TailscaleService[];
  /** Public exposure by Funnel (spec 0049). */
  funnel?: TailscaleFunnel;
  error?: string;
}

/** One service published by Serve (spec 0049). */
export interface TailscaleService {
  host: string;
  port: number;
  scheme: "https" | "http" | "tcp";
  path: string;
  target: string;
  funnel: boolean;
  url: string;
  service?: string;
}

/** Whether the tailnet allows Funnel and which addresses are open (spec 0049). */
export interface TailscaleFunnel {
  available: boolean;
  ports: number[];
  listeners: Array<{ host: string; port: number; url: string; enabled: boolean; paths: string[] }>;
}

/** Node settings of tailscale set, without secrets (spec 0049). */
export interface TailscaleSettings {
  acceptRoutes: boolean;
  acceptDns: boolean;
  advertiseExitNode: boolean;
  exitNode: string;
  exitNodeAllowLan: boolean;
  ssh: boolean;
  shieldsUp: boolean;
  hostname: string;
  advertiseRoutes: string[];
  autoUpdate: boolean;
}

/** Answer of GET /api/v1/tailscale/prefs (spec 0049). */
/** Something that keeps the Panel from turning on (spec 0054), with the next step. */
export interface TailscalePanelImpediment {
  code: "not_installed" | "not_connected" | "https_off" | "service_down" | "funnel_open" | "conflict";
  message: string;
  next: string;
}

/** Answer of GET /api/v1/tailscale/panel (spec 0054): the SetupVibe by the machine name in the tailnet. */
export interface TailscalePanel {
  enabled: boolean;
  url?: string;
  host?: string;
  target: string;
  port: number;
  aligned: boolean;
  misaligned?: { current: string; wanted: string };
  conflict?: { target: string };
  entry?: { listen: number; path: string; target: string };
  impediments: TailscalePanelImpediment[];
}

export interface TailscalePrefs {
  settings: TailscaleSettings;
  sudoRequired: boolean;
  exitNodes: Array<{ name: string; ip: string; online: boolean }>;
  operator?: string;
}

/** Permission state of the stored Tailscale credential (spec 0117, FR-002). */
export type TailscaleScopeStatus = "granted" | "missing" | "unchecked";

export interface TailscaleScope {
  name: string;
  status: TailscaleScopeStatus;
  enables: string;
}

export type TailscaleCredentialKind = "oauth" | "api-token";

/** Answer of `GET /api/v1/tailscale/credential` (spec 0117, FR-010). */
export interface TailscaleCredentialData {
  configured: boolean;
  kind?: TailscaleCredentialKind;
  tailnet?: string;
  scopes?: TailscaleScope[];
  savedAt?: string;
  checkedAt?: string;
  expiresAt?: string;
  expiresSoon?: boolean;
  expired?: boolean;
  page?: string;
  next?: string;
}

/** Body of `POST /api/v1/tailscale/credential` (spec 0117, FR-010). */
export interface TailscaleCredentialConnectRequest {
  kind: TailscaleCredentialKind;
  clientId?: string;
  secret: string;
  expires?: string;
  replace?: boolean;
  dryRun?: boolean;
}

/** Answer of `POST /api/v1/tailscale/credential` (spec 0117, FR-010). */
export interface TailscaleCredentialConnectResult {
  kind: TailscaleCredentialKind;
  tailnet: string;
  tailnetKnown: boolean;
  scopes: TailscaleScope[];
  devices: number;
  expiresAt?: string;
  warnings: string[];
  saved: boolean;
  dryRun: boolean;
}

/** One machine of the tailnet read through the Tailscale API (spec 0117, FR-008). */
export interface TailscaleNetworkDevice {
  id: string;
  name: string;
  tags: string[];
  user: string;
  lastSeen: string | null;
  connected: boolean;
  keyExpiry: string | null;
  keyExpiryDisabled: boolean;
  updateAvailable: boolean;
  authorized: boolean;
  addresses: string[];
  os: string;
  clientVersion: string;
  self: boolean;
}

export interface TailscaleNetworkSummary {
  total: number;
  approved: number;
  waiting: number;
  expiringSoon: number;
}

/** Answer of `GET /api/v1/tailscale/network` (spec 0117, FR-010). */
export interface TailscaleNetworkData {
  available: boolean;
  reason?: string;
  scope?: string;
  tailnet?: string;
  devices?: TailscaleNetworkDevice[];
  summary?: TailscaleNetworkSummary;
}

/** Answer of `GET /api/v1/tailscale/network/devices/:id` (spec 0117, FR-010). */
export interface TailscaleNetworkDeviceData {
  available: boolean;
  reason?: string;
  scope?: string;
  tailnet?: string;
  device?: TailscaleNetworkDevice;
}

/** Answer of `GET /api/v1/tailscale/network/policy` (spec 0117, FR-010). */
export interface TailscaleNetworkPolicyData {
  tailnet: string;
  tag: string;
  status: string;
  changed: boolean;
  diff?: string;
  snippet: string;
  reason?: string;
  validation?: { ok: boolean; message?: string };
  written: boolean;
  dryRun?: boolean;
  steps?: PlanStep[];
}

/** Answer of `GET /api/v1/tailscale/network/key` (spec 0117, FR-010). */
export interface TailscaleNetworkKeyData {
  dryRun: boolean;
  key: { reusable: boolean; preauthorized: boolean; ephemeral: boolean; tags: string[] };
  expirySeconds: number;
  command: string;
  steps: PlanStep[];
}

/** Answer of `GET /api/v1/tailscale/enroll` (spec 0117, FR-010). */
export interface TailscaleEnrollRecordData {
  available: boolean;
  reason?: string;
  ok?: boolean;
  at?: string | null;
  keyId?: string | null;
  state?: string | null;
  keyDeleted?: boolean | null;
  message?: string | null;
  next?: string | null;
}

export interface NetcheckResult {
  udp: boolean;
  ipv4: boolean;
  ipv6: boolean;
  upnp: boolean;
  pmp: boolean;
  pcp: boolean;
  captivePortal: boolean;
  hardNat: boolean;
  preferred?: string;
  latencies: Array<{ region: string; ms: number }>;
}

export interface MachineInfo {
  hostname: string;
  kernel: string;
  arch: string;
  platform: string;
  cpuModel: string;
  cores: number;
  memTotal: number;
  swapTotal: number;
  uptimeSec: number;
  disks: Array<{ mount: string; filesystem: string; sizeKb: number; usedKb: number; availKb: number; percent: number }>;
  interfaces: Array<{ name: string; addresses: string[] }>;
  virtualization: string;
  user: string;
  shell: string;
  timezone: string;
  locale: string;
}

/** The full live reading of the `stats` topic, as the Machine module uses it. */
export interface MachineLive {
  cpu: number;
  per_core?: number[];
  mem: { used: number; total: number };
  swap: { used: number; total: number };
  load: [number, number, number];
  net: Array<{ name: string; rx_per_sec: number; tx_per_sec: number; rx_total?: number; tx_total?: number }>;
  disks: Array<{ name: string; read_per_sec: number; write_per_sec: number }>;
  temps?: Array<{ name: string; celsius: number }>;
  processes?: Array<{ pid: number; name: string; cpu: number; mem: number; rssKb: number }>;
  process_count?: number;
  uptime_sec?: number;
  measured_at: string;
}

export interface MachineData {
  info: MachineInfo;
  live: MachineLive | null;
}

export interface QemuVm {
  name: string;
  iso: string;
  attached: boolean;
  cpus: number;
  memoryMiB: number;
  diskGiB: number;
  /** Loopback port of the SSH of the guest. */
  port: number;
  pid: number | null;
  state: "running" | "stopped" | (string & {});
  phase: "disk-preserved" | "installer" | "provisioned" | "disk-boot" | (string & {});
  disk: string;
  remote?: { user: string; version: string; arch: string; provisionedAt: string };
}

type QemuPart<T> = { ok: true; data: T } | { ok: false; error: string };

export interface QemuHost {
  kvm: boolean;
  cpus: number;
  memoryMiB: number;
  diskGiB: number;
  missing: string[];
  ready: boolean;
}

export interface QemuData {
  vms: QemuPart<{ items: QemuVm[] }>;
  isos: QemuPart<{ items: Array<{ name: string; bytes: number }> }>;
  doctor: QemuPart<QemuHost>;
}

/* Proxmox VE (spec 0090): the shapes of GET /api/v1/proxmox and of the detail of a guest. */

/** Why a connection, or a guest of it, could not be read: the name of the exit code of the command. */
export interface ProxmoxFailure {
  kind: "unauthorized" | "forbidden" | "tls" | "unreachable" | "timeout" | "not-found" | "unexpected-response" | "permission" | "credentials" | (string & {});
  /** `expired` when kind is tls because the certificate expired (spec 0120). */
  reason?: string;
  message: string;
}

export interface ProxmoxNode {
  name: string;
  status: "online" | "offline" | "unknown" | (string & {});
  /** Share of the processors in use, from 0 to 1; null while the node is not online, as every reading below. */
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  uptimeSeconds: number | null;
  /** Absent in a service older than spec 0098. */
  console?: ProxmoxNodeConsole;
}

/** Way to the shell of a node (spec 0098). */
export interface ProxmoxNodeConsole {
  /** Address in the web interface of Proxmox; null when the node has none. */
  url: string | null;
  command: string;
  online: boolean;
}

/** Way to the console of a guest (spec 0098). */
export interface ProxmoxGuestConsole {
  /** `serial` is a VM with a serial port, which has the graphical console too. */
  kind: "container" | "serial" | "graphical";
  /** Console mode of a container: `shell` has no login; null on a VM. */
  mode: "tty" | "console" | "shell" | null;
  /** Whether a text session can be opened now. */
  text: boolean;
  /** Why it cannot; null when it can. */
  reason: "stopped" | "template" | "no-serial" | null;
  /** Address in the web interface of Proxmox, which asks for its login; null when the node has none. */
  url: string | null;
  /** Command that opens the text session; null on a running VM without a serial port. */
  command: string | null;
}

export interface ProxmoxGuest {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: "running" | "stopped" | "paused" | "suspended" | "unknown" | (string & {});
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  /** Null for a VM: Proxmox does not measure the use inside its disk. */
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  uptimeSeconds: number | null;
  tags: string[];
  template: boolean;
  /** The VM where SetupVibe runs, recognised by the MAC of its cards (spec 0121). */
  thisMachine?: boolean;
  /** The MAC that matched this machine. */
  mac?: string | null;
}

export interface ProxmoxStorage {
  name: string;
  node: string;
  type: string;
  content: string[];
  usedBytes: number | null;
  totalBytes: number | null;
  active: boolean;
  shared: boolean;
}

export interface ProxmoxConnection {
  name: string;
  mode: "api" | "local";
  url: string | null;
  tokenId: string | null;
  tlsVerify: boolean;
  testedAt: string | null;
  version: string | null;
  nodes: ProxmoxNode[];
  guests: ProxmoxGuest[];
  storage: ProxmoxStorage[];
  error: ProxmoxFailure | null;
  /** The one state of spec 0121, from the permissions of the token itself; absent on an older service. */
  state?: "connected" | "no-permission" | "unreachable";
  /** What the token may see and do; null when the server did not answer. */
  access?: ProxmoxTokenAccess | null;
  /** The check of the certificate and, when it is off, whether the certificate passed a real check (null: unknown). */
  tls?: { verify: boolean; validCertificate: boolean | null };
}

/** Permissions of the token of a server (GET /api/v1/proxmox, spec 0121). The ID is not a secret; the value never comes. */
export interface ProxmoxTokenAccess {
  checked: boolean;
  tokenId: string | null;
  user: string | null;
  privsep: boolean | null;
  canSeeGuests: boolean;
  canSeeNodes: boolean;
  canSeeStorage: boolean;
  canCreate: boolean;
  canPower: boolean;
  missing: string[];
  userMissing: boolean;
}

export interface ProxmoxData {
  connections: ProxmoxConnection[];
}

/** A device that can be in the boot order of a VM (spec 0096). */
export interface ProxmoxBootDevice {
  /** Position, such as `scsi0`, `net0`, `usb0` or `hostpci0`. */
  id: string;
  kind: "disk" | "cdrom" | "net" | "usb" | "pci";
  /** Volume of a disk, media of a CD drive (`empty` without one), bridge of a card, or the device of the node on USB and PCI. */
  label: string;
}

/** Cloud-init of a VM (spec 0097). The password never comes: only whether there is one. */
export interface ProxmoxCloudInit {
  /** Null when the VM has none: the fields are kept, but do not reach its system. */
  drive: { id: string; volume: string; storage: string | null } | null;
  user: string | null;
  passwordSet: boolean;
  /** `key` is the public text, null on a stored key that could not be read. */
  sshKeys: Array<{ type: string; comment: string | null; fingerprint: string | null; key: string | null }>;
  /** One per network card; `ip` and `ip6` are `dhcp`, `auto` (only `ip6`) or an address with its size. */
  networks: Array<{ net: string; bridge: string | null; configured: boolean; ip: string | null; gateway: string | null; ip6: string | null; gateway6: string | null }>;
  nameserver: string | null;
  searchdomain: string | null;
  /** Whether the packages are upgraded at the first start. */
  upgrade: boolean;
  type: string | null;
  /** Files of the node that replace the generated ones. */
  custom: string | null;
  /** Only with files in `custom` (spec 0104): each one by part; `exists` is null when it cannot be known. */
  customFiles?: Record<ProxmoxCloudInitPart, { volume: string; exists: boolean | null } | null>;
  /** Fields that are not in the image yet; null when Proxmox does not tell. It may miss a change of an address. */
  pending: string[] | null;
  warning: string | null;
}

export type ProxmoxCloudInitDumpType = "user" | "network" | "meta";

/** GET /api/v1/proxmox/:connection/guests/:vmid/cloudinit-dump (spec 0097), with every password masked by the service. */
export interface ProxmoxCloudInitDump {
  connection: string;
  vmid: number;
  type: ProxmoxCloudInitDumpType;
  text: string;
}

export interface ProxmoxGuestDetail extends ProxmoxGuest {
  os: string | null;
  onBoot: boolean;
  description: string | null;
  disks: Array<{ id: string; source: string; storage: string | null; sizeBytes: number | null; cdrom: boolean; mountPoint: string | null }>;
  networks: Array<{ id: string; name: string | null; model: string | null; mac: string | null; bridge: string | null; vlan: number | null; firewall: boolean; ip: string | null; gateway: string | null; ip6: string | null }>;
  /** Volumes kept after their disk was taken out (spec 0095); they can only be deleted. */
  unusedDisks: Array<{ id: string; volume: string }>;
  /** The disk a VM starts from, by its boot order; null in a container. Absent in a service older than spec 0095. */
  bootDisk?: string | null;
  /** Boot order of a VM, empty when Proxmox uses its default; null in a container. Absent, with the devices, in a service older than spec 0096. */
  bootOrder?: string[] | null;
  /** What can be in the boot order; empty in a container. */
  bootDevices?: ProxmoxBootDevice[];
  /** Null in a container. Absent in a service older than spec 0097. */
  cloudInit?: ProxmoxCloudInit | null;
  /** Absent in a service older than spec 0098. */
  console?: ProxmoxGuestConsole;
}

export interface ProxmoxGuestData {
  connection: string;
  guest: ProxmoxGuestDetail;
}

/** A snapshot of GET /api/v1/proxmox/:connection/guests/:vmid/snapshots (spec 0091). */
export interface ProxmoxSnapshot {
  name: string;
  description: string | null;
  /** ISO date. */
  createdAt: string | null;
  /** Snapshot this one was taken from. */
  parent: string | null;
  /** Whether it keeps the memory of the VM. */
  vmstate: boolean;
}

export interface ProxmoxSnapshotsData {
  connection: string;
  vmid: number;
  /** Newest first, without the `current` entry of Proxmox. */
  snapshots: ProxmoxSnapshot[];
}

/** A backup of GET /api/v1/proxmox/:connection/backups (spec 0092). */
export interface ProxmoxBackup {
  /** Volume, `storage:path`: the id of the backup. */
  volid: string;
  storage: string;
  /** Node it was read from; a shared storage is read from one node only. */
  node: string;
  /** Null on a file whose name does not tell the guest. */
  vmid: number | null;
  type: "qemu" | "lxc" | null;
  /** ISO date. */
  createdAt: string | null;
  /** Bytes. */
  size: number | null;
  format: string | null;
  notes: string | null;
  protected: boolean;
}

export interface ProxmoxBackupsData {
  connection: string;
  /** Newest first. */
  backups: ProxmoxBackup[];
}

/** Which guests a backup job takes (spec 0093). */
export type ProxmoxJobSelection = { kind: "all"; exclude: number[] } | { kind: "vmid"; vmids: number[] } | { kind: "pool"; pool: string };

/** How many backups a job keeps; a null rule is not set. */
export interface ProxmoxRetention {
  keepAll: boolean;
  keepLast: number | null;
  keepHourly: number | null;
  keepDaily: number | null;
  keepWeekly: number | null;
  keepMonthly: number | null;
  keepYearly: number | null;
}

/** A job of GET /api/v1/proxmox/:connection/backup-jobs (spec 0093). */
export interface ProxmoxBackupJob {
  id: string;
  /** Calendar event of Proxmox, such as `mon..fri 02:00`. */
  schedule: string | null;
  enabled: boolean;
  storage: string | null;
  selection: ProxmoxJobSelection;
  /** The only node it runs on; null is every node. */
  node: string | null;
  mode: string;
  compress: string | null;
  /** Null when the retention of the storage applies. */
  retention: ProxmoxRetention | null;
  notesTemplate: string | null;
  comment: string | null;
  /** ISO date; null on a job that is off, or when Proxmox does not say. */
  nextRun: string | null;
}

export interface ProxmoxBackupJobsData {
  connection: string;
  jobs: ProxmoxBackupJob[];
}

/** A guest a job covers today; only the id is known of one that no longer exists. */
export interface ProxmoxJobGuest {
  vmid: number;
  name: string | null;
  type: "vm" | "lxc" | null;
  node: string | null;
}

export interface ProxmoxBackupJobData {
  connection: string;
  job: ProxmoxBackupJob & { guests: ProxmoxJobGuest[] };
}

/** What `proxmox backup job run` would do (spec 0096), in the fields the web reads: one backup per node, in the order they run. */
export interface ProxmoxJobRunPlan {
  id: string;
  job: Pick<ProxmoxBackupJob, "enabled">;
  storage: string | null;
  mode: string;
  compress: string | null;
  retention: ProxmoxRetention | null;
  notesTemplate: string | null;
  /** The other options of the job, as Proxmox names them, such as `protected`. */
  options: Record<string, string | number | string[]>;
  runs: Array<{ node: string; vmids: number[]; guests: ProxmoxJobGuest[] }>;
  warning: string | null;
  /** The job is off. Absent in a service older than the fields below. */
  disabled?: boolean;
  /** Nodes left out for being offline. */
  offlineNodes?: string[];
  /** The retention of the job deletes old backups in this run. */
  prunes?: boolean;
}

/** How the backup of one node ended. */
export interface ProxmoxJobNodeResult {
  node: string;
  vmids: number[];
  /** Null when Proxmox did not accept the backup. */
  upid: string | null;
  ok: boolean;
  /** End of the task, or why it failed. */
  message: string;
}

/** Guests that are in no backup job (spec 0093). */
export interface ProxmoxUncoveredData {
  connection: string;
  guests: Array<{ vmid: number; name: string | null; type: "vm" | "lxc" }>;
}

/** An ISO or a container template of GET /api/v1/proxmox/:connection/images (spec 0094). */
export interface ProxmoxImage {
  /** Volume, `storage:iso/file`, `storage:vztmpl/file` or `storage:import/file`: what a creation takes. */
  volume: string;
  name: string;
  /** `disk` is a disk image (spec 0104), which becomes a template of a VM. */
  kind: "iso" | "template" | "disk";
  /** Only in a disk image: qcow2, raw or vmdk. */
  format?: string;
  storage: string;
  /** Node it was read from; a shared storage is read from one node only. */
  node: string;
  sizeBytes: number | null;
}

export interface ProxmoxImagesData {
  connection: string;
  images: ProxmoxImage[];
}

export type ProxmoxFileContent = "iso" | "vztmpl" | "import" | "snippets";

/** A storage of a node that takes files (spec 0104); a shared one has a line per node. */
export interface ProxmoxImageTarget {
  node: string;
  storage: string;
  type: string;
  contents: ProxmoxFileContent[];
  /** Only a folder of the node receives a file. */
  folderBased: boolean;
  active: boolean;
  availableBytes: number | null;
  totalBytes: number | null;
}

export interface ProxmoxImageTargetsData {
  connection: string;
  targets: ProxmoxImageTarget[];
  offlineNodes: string[];
  nodesNotRead: string[];
}

/** Where an image goes: the query of POST /api/v1/proxmox/:connection/images/upload, whose body is the file. */
export interface ProxmoxUpload {
  node: string;
  storage: string;
  filename: string;
  kind: ProxmoxImage["kind"];
  checksum?: string;
  checksum_algorithm?: string;
  overwrite?: "true";
}

export interface ProxmoxUploadPlan {
  node: string;
  storage: string;
  kind: ProxmoxImage["kind"];
  filename: string;
  volume: string;
  sizeBytes: number;
  availableBytes: number | null;
  /** The volume is there already: the upload needs `overwrite`. */
  exists: boolean;
  overwrite: boolean;
}

export type ProxmoxCloudInitPart = "user" | "network" | "meta" | "vendor";

/** A VM that has the file in its cloud-init. */
export interface ProxmoxSnippetUse {
  vmid: number;
  name: string;
  node: string;
  parts: ProxmoxCloudInitPart[];
}

/** A file of cloud-init on a storage (spec 0104). */
export interface ProxmoxSnippet {
  volume: string;
  name: string;
  storage: string;
  node: string;
  sizeBytes: number | null;
  usedBy: ProxmoxSnippetUse[];
}

export interface ProxmoxSnippetsData {
  connection: string;
  /** A token only sees them with the privilege Datastore.Allocate on the storage. */
  snippets: ProxmoxSnippet[];
  offlineNodes: string[];
  /** VMs whose configuration could not be read, so they may use one too. */
  unchecked: number[];
}

/** GET /api/v1/proxmox/:connection/snippets/content: always masked by the service. */
export interface ProxmoxSnippetContentData {
  connection: string;
  snippet: Omit<ProxmoxSnippet, "usedBy"> & { path: string; content: string; masked: boolean };
}

/** Body of PUT /api/v1/proxmox/:connection/snippets/content, the only way out of the page for the content. */
export interface ProxmoxNewSnippet {
  name: string;
  storage: string;
  node: string;
  content: string;
  overwrite?: boolean;
  dry_run?: boolean;
}

export interface ProxmoxSnippetPlan {
  node: string;
  storage: string;
  name: string;
  volume: string;
  path: string;
  sizeBytes: number;
  exists: boolean;
  overwrite: boolean;
  usedBy: ProxmoxSnippetUse[];
  unchecked: number[];
}

export interface ProxmoxSnippetSaved {
  connection: string;
  dryRun: boolean;
  changed: boolean;
  plan: ProxmoxSnippetPlan;
}

/** A template of GET /api/v1/proxmox/:connection/image-catalog (spec 0095). */
export interface ProxmoxCatalogTemplate {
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

export interface ProxmoxCatalogData {
  connection: string;
  /** Node the catalog was read from. */
  node: string;
  /** Size before the filters; zero when the node never loaded its catalog. */
  total: number;
  templates: ProxmoxCatalogTemplate[];
}

/** A network bridge of GET /api/v1/proxmox/:connection/bridges (spec 0094). */
export interface ProxmoxBridge {
  name: string;
  node: string;
  active: boolean;
  /** With the mask when Proxmox sends it. */
  address: string | null;
  comment: string | null;
}

export interface ProxmoxBridgesData {
  connection: string;
  bridges: ProxmoxBridge[];
  /** Nodes that were not read because they are not online. */
  offlineNodes: string[];
}

/** A network interface of a node (spec 0099), already with the pending changes in. */
export interface ProxmoxInterface {
  node: string;
  name: string;
  /** `other` is what is only read, such as Open vSwitch. */
  type: "eth" | "bridge" | "bond" | "vlan" | "other";
  /** As Proxmox writes it. */
  rawType: string | null;
  active: boolean;
  autostart: boolean;
  /** `static`, `dhcp` or `manual`. */
  method: string | null;
  /** The same for IPv6, also `auto`. */
  method6: string | null;
  cidr: string | null;
  gateway: string | null;
  cidr6: string | null;
  gateway6: string | null;
  ports: string[];
  vlanAware: boolean;
  members: string[];
  bondMode: string | null;
  bondPrimary: string | null;
  vlanDevice: string | null;
  vlanId: number | null;
  /** Null is the default. */
  mtu: number | null;
  comment: string | null;
  /** The node is reached by it, or by an interface that is on it. */
  management: boolean;
  /** Always false when `pendingKnown` of its node is false. */
  pending: boolean;
  editable: boolean;
}

/** What waits to be applied on a node (spec 0099). */
export interface ProxmoxNodeNetwork {
  node: string;
  /** Difference between the network in use and the saved one; null also when it is not known. */
  pending: string | null;
  pendingKnown: boolean;
  /** Interfaces the node is reached by; empty when they were not identified. */
  management: string[];
}

/** GET /api/v1/proxmox/:connection/network (spec 0099). */
export interface ProxmoxNetworkData {
  connection: string;
  interfaces: ProxmoxInterface[];
  nodes: ProxmoxNodeNetwork[];
  offlineNodes: string[];
}

/** GET /api/v1/proxmox/:connection/network/:iface (spec 0099). */
export interface ProxmoxInterfaceData {
  connection: string;
  interface: ProxmoxInterface & {
    usedBy: {
      guests: { vmid: number; name: string; type: "vm" | "lxc"; nic: string }[];
      /** Guests whose configuration could not be read. */
      guestsNotRead: number[];
      /** Bridge or bond that has it. */
      parent: string | null;
      vlans: string[];
    };
  };
}

/** Fields of a defined storage that belong to its type (spec 0100); null is not set. */
export type ProxmoxStorageField = "path" | "server" | "export" | "share" | "datastore" | "namespace" | "username" | "domain" | "smbVersion" | "fingerprint" | "mountOptions" | "vgname" | "thinpool" | "pool" | "pruneBackups";

/** A storage as Proxmox has it defined (spec 0100). */
export interface ProxmoxStorageDefinition {
  name: string;
  /** `other` is only read. */
  type: "dir" | "nfs" | "cifs" | "pbs" | "lvm" | "lvmthin" | "zfspool" | "other";
  /** Type as Proxmox writes it, such as `rbd`. */
  rawType: string;
  content: string[];
  /** Null is every node. */
  nodes: string[] | null;
  shared: boolean;
  enabled: boolean;
  editable: boolean;
  /** `local`, which is neither removed nor turned off. */
  system: boolean;
  /** Only that there is one: the value is never answered. */
  hasPassword: boolean;
  hasEncryptionKey: boolean;
  fields: Partial<Record<ProxmoxStorageField, string | null>>;
  /** One per online node it is for; the bytes are null while it is not active there. */
  usage: { node: string; active: boolean; total: number | null; used: number | null; available: number | null }[];
}

/** GET /api/v1/proxmox/:connection/storages (spec 0100). */
export interface ProxmoxStoragesData {
  connection: string;
  storages: ProxmoxStorageDefinition[];
  offlineNodes: string[];
  /** Online nodes that did not answer. */
  nodesNotRead: string[];
}

export interface ProxmoxStorageUse {
  nodes: { node: string; disks: number; images: number; backups: number; snippets: number }[];
  nodesNotRead: string[];
  guests: { vmid: number; name: string; type: "vm" | "lxc"; node: string; status: string; running: boolean }[];
  guestsNotRead: number[];
  /** Null when the jobs could not be read. */
  jobs: { id: string; schedule: string | null; enabled: boolean }[] | null;
}

export type ProxmoxStorageDetail = ProxmoxStorageDefinition & { usedBy: ProxmoxStorageUse };

/** GET /api/v1/proxmox/:connection/storages/:storage (spec 0100). */
export interface ProxmoxStorageData {
  connection: string;
  storage: ProxmoxStorageDetail;
}

/** Body of POST /api/v1/proxmox/:connection/storages; with `dry_run` it only answers the plan. */
export type ProxmoxNewStorage = Partial<Record<ProxmoxStorageField, string>> & {
  name: string;
  type: string;
  content?: string[];
  nodes?: string[];
  enabled?: boolean;
  password?: string;
  dry_run?: boolean;
};

/** Plan of a new storage; it says that a password goes along, never which. */
export interface ProxmoxStorageCreated {
  connection: string;
  dryRun: boolean;
  changed: boolean;
  plan: Pick<ProxmoxStorageDefinition, "name" | "content" | "nodes" | "enabled" | "fields"> & { type: string; password: "set" | null; note: string | null; warning: string | null };
}

/** A user of Proxmox (spec 0101). */
export interface ProxmoxAccessUser {
  /** `user@realm`. */
  userid: string;
  user: string;
  realm: string;
  email: string | null;
  firstname: string | null;
  lastname: string | null;
  comment: string | null;
  groups: string[];
  enabled: boolean;
  /** `YYYY-MM-DD`, in UTC; null does not expire. */
  expire: string | null;
  /** How many API tokens it has. */
  tokens: number;
  /** The user of the token of this connection. */
  self: boolean;
  /** Neither removed nor turned off. */
  protected: boolean;
}

/** An API token; its secret is never read. */
export interface ProxmoxAccessToken {
  /** `user@realm!name`. */
  tokenid: string;
  userid: string;
  name: string;
  comment: string | null;
  expire: string | null;
  /** Without it, the token can do everything its user can. */
  privsep: boolean;
  self: boolean;
}

export type ProxmoxSubjectType = "user" | "group" | "token";

export interface ProxmoxAclEntry {
  path: string;
  type: ProxmoxSubjectType;
  subject: string;
  roleid: string;
  propagate: boolean;
  /** It reaches the access of this connection. */
  self: boolean;
}

export interface ProxmoxAccessGroup {
  groupid: string;
  comment: string | null;
  users: string[];
}

export interface ProxmoxAccessRole {
  roleid: string;
  privs: string[];
  /** It comes with Proxmox, and is neither changed nor removed. */
  builtin: boolean;
}

export interface ProxmoxRealm {
  realm: string;
  type: string;
  comment: string | null;
  storesPassword: boolean;
}

/** GET /api/v1/proxmox/:connection/access/<key> (spec 0101); `complete` is false when the token may not see everything. */
export interface ProxmoxAccessReads {
  users: { connection: string; users: ProxmoxAccessUser[]; complete: boolean };
  groups: { connection: string; groups: ProxmoxAccessGroup[]; complete: boolean };
  /** `privileges` are all the known ones. */
  roles: { connection: string; roles: ProxmoxAccessRole[]; privileges: string[] };
  tokens: { connection: string; tokens: ProxmoxAccessToken[]; complete: boolean };
  acl: { connection: string; acl: ProxmoxAclEntry[]; complete: boolean };
  realms: { connection: string; realms: ProxmoxRealm[] };
}

/** GET /api/v1/proxmox/:connection/access/users/:userid, with what is given to the user and to its groups. */
export interface ProxmoxAccessUserData {
  connection: string;
  user: Omit<ProxmoxAccessUser, "tokens"> & { tokens: ProxmoxAccessToken[]; permissions: ProxmoxAclEntry[]; complete: boolean };
}

/** GET /api/v1/proxmox/:connection/access/roles/:roleid. */
export interface ProxmoxAccessRoleData {
  connection: string;
  role: ProxmoxAccessRole & { usedBy: ProxmoxAclEntry[]; complete: boolean };
}

/** GET /api/v1/proxmox/:connection/access/permissions: what a user or a token can do, without the paths where it can do nothing. */
export interface ProxmoxEffectiveData {
  connection: string;
  subject: string;
  /** `notPropagated` are the ones that do not go to what is below the path. */
  paths: Array<{ path: string; privs: string[]; notPropagated: string[] }>;
}

/** Body of POST /api/v1/proxmox/:connection/access/users; with `dry_run` it only answers the plan. */
export interface ProxmoxNewUser {
  userid: string;
  email?: string;
  firstname?: string;
  lastname?: string;
  comment?: string;
  groups?: string[];
  expire?: string;
  enabled?: boolean;
  password?: string;
  dry_run?: boolean;
}

/** Plan of a new user; it says that a password goes along, never which. */
export interface ProxmoxUserCreated {
  connection: string;
  dryRun: boolean;
  changed: boolean;
  plan: Pick<ProxmoxAccessUser, "userid" | "realm" | "email" | "firstname" | "lastname" | "comment" | "groups" | "enabled" | "expire"> & { password: "set" | null; note: string | null; warning: string | null };
}

/** Body of POST /api/v1/proxmox/:connection/access/tokens. */
export interface ProxmoxNewToken {
  userid: string;
  name: string;
  comment?: string;
  expire?: string;
  privsep?: boolean;
  /** The secret goes to the vault, as a new connection with this name. */
  save_connection?: string;
  dry_run?: boolean;
}

export interface ProxmoxTokenCreated {
  connection: string;
  dryRun: boolean;
  changed: boolean;
  plan: Pick<ProxmoxAccessToken, "tokenid" | "userid" | "name" | "comment" | "expire" | "privsep"> & { saveConnection: string | null; warning: string | null };
  tokenid: string;
  /** Only in the answer that creates it, and only when it was not saved. */
  secret: string | null;
  savedConnection: string | null;
  hint: string | null;
}

/** Whose firewall it is (spec 0102); a guest comes with its node, its type and its name. */
export type ProxmoxFirewallLevel =
  | { kind: "cluster" }
  | { kind: "node"; node: string }
  | { kind: "guest"; vmid: number; node: string; type: "vm" | "lxc"; name: string }
  | { kind: "group"; group: string };

export interface ProxmoxFirewallRule {
  /** Its place in the list, which is what identifies it. */
  pos: number;
  /** `in`, `out`, `group` or `forward`, which is only read. */
  direction: string;
  /** Null on a rule that uses a group. */
  action: string | null;
  group: string | null;
  macro: string | null;
  proto: string | null;
  source: string | null;
  dest: string | null;
  sport: string | null;
  dport: string | null;
  iface: string | null;
  log: string | null;
  enabled: boolean;
  comment: string | null;
  /** It lets SetupVibe reach the management port. */
  coversManagement: boolean;
}

/** Whether the rules let SetupVibe reach a port. */
export interface ProxmoxPortExposure {
  covered: boolean;
  by: { place: string; source: string | null } | null;
  /** Why it is not covered. */
  reason: string | null;
}

export type ProxmoxFirewallFilter = "dhcp" | "ipfilter" | "macfilter" | "ndp" | "radv";

export interface ProxmoxIpsetEntry {
  /** Address, network or alias. */
  cidr: string;
  /** It is left out of the set. */
  nomatch: boolean;
  comment: string | null;
}

export interface ProxmoxFirewallSummary {
  level: ProxmoxFirewallLevel;
  enabled: boolean;
  /** Whether the rules are in effect; null when the datacenter could not be read. */
  effective: boolean | null;
  /** Null on a node, which has no policies. */
  policyIn: string | null;
  policyOut: string | null;
  /** Only on a guest. */
  filters: Record<ProxmoxFirewallFilter, boolean> | null;
  other: Record<string, string>;
  counts: { rules: number; groups: number | null; aliases: number | null; ipsets: number | null };
  management: ProxmoxPortExposure;
  ssh: ProxmoxPortExposure;
  /** The IP set `management`, which Proxmox accepts by itself; null when it could not be read. */
  builtin: { exists: boolean; entries: ProxmoxIpsetEntry[] } | null;
  /** Cards of the guest that its firewall does not reach. */
  cardsWithout: string[];
}

export interface ProxmoxFirewallUse {
  /** Such as `datacenter rule 3`. */
  place: string;
}
export interface ProxmoxFirewallGroup {
  group: string;
  comment: string | null;
  rules: number;
  usedBy: ProxmoxFirewallUse[];
}
export interface ProxmoxFirewallAlias {
  name: string;
  cidr: string;
  comment: string | null;
}
export interface ProxmoxFirewallIpset {
  name: string;
  comment: string | null;
  entries: number;
}
export interface ProxmoxFirewallMacro {
  macro: string;
  description: string | null;
}

/** GET /api/v1/proxmox/:connection/firewall/<key> (spec 0102). */
export interface ProxmoxFirewallReads {
  summary: { connection: string; firewall: ProxmoxFirewallSummary };
  /** `digest` identifies the list that was read; null on an empty one. */
  rules: { connection: string; level: ProxmoxFirewallLevel; rules: ProxmoxFirewallRule[]; digest: string | null };
  /** `notRead` are the places that could not be read, and may use a group. */
  groups: { connection: string; groups: ProxmoxFirewallGroup[]; notRead: string[] };
  aliases: { connection: string; aliases: ProxmoxFirewallAlias[] };
  ipsets: { connection: string; ipsets: ProxmoxFirewallIpset[] };
  macros: { connection: string; macros: ProxmoxFirewallMacro[] };
  log: { connection: string; level: ProxmoxFirewallLevel; lines: Array<{ n: number; text: string }> };
}
/** GET /api/v1/proxmox/:connection/firewall/groups/:group. */
export interface ProxmoxFirewallGroupData {
  connection: string;
  group: Omit<ProxmoxFirewallGroup, "rules"> & { rules: ProxmoxFirewallRule[]; digest: string | null };
  notRead: string[];
}
/** GET /api/v1/proxmox/:connection/firewall/ipsets/:name. */
export interface ProxmoxFirewallIpsetData {
  connection: string;
  ipset: Omit<ProxmoxFirewallIpset, "entries"> & { entries: ProxmoxIpsetEntry[] };
}
/** Level of a read, as its query; without any, the datacenter. */
export type ProxmoxFirewallQuery = { node?: string; guest?: number; lines?: number };

/** A node of the cluster (spec 0103); on a server alone, its only one. */
export interface ProxmoxClusterNode {
  name: string;
  id: number | null;
  address: string | null;
  online: boolean;
  /** Null on a server alone. */
  votes: number | null;
  /** The node that answers this connection. */
  local: boolean;
  links: Array<{ link: number; address: string }>;
}
export interface ProxmoxClusterStatus {
  clustered: boolean;
  name: string | null;
  /** Null on a server alone, as the votes. */
  quorate: boolean | null;
  votes: { expected: number; total: number; needed: number } | null;
  nodes: ProxmoxClusterNode[];
  warning: string | null;
}
export type ProxmoxClusterOptionName = "keyboard" | "language" | "console" | "migrationType" | "migrationNetwork" | "bwlimit" | "macPrefix" | "emailFrom" | "httpProxy" | "haShutdownPolicy" | "description" | "maxWorkers";
export interface ProxmoxClusterOption {
  name: ProxmoxClusterOptionName;
  /** As it is set; null when it is not. */
  value: string | null;
  /** What Proxmox does without it. */
  default: string;
  isDefault: boolean;
}
export interface ProxmoxJoinInfo {
  cluster: string | null;
  /** The node Proxmox suggests to join through. */
  node: string;
  address: string | null;
  fingerprint: string | null;
  nodes: Array<{ name: string; id: number | null; address: string | null; fingerprint: string | null; votes: number | null }>;
}
export interface ProxmoxHaStatus {
  quorate: boolean;
  /** Node whose manager decides; null when there is none yet. */
  master: string | null;
  masterState: string | null;
  nodes: Array<{ node: string; state: string }>;
  warning: string | null;
}
export interface ProxmoxHaResource {
  sid: string;
  vmid: number;
  type: "vm" | "ct";
  name: string;
  /** What was asked for. */
  state: string;
  /** How it is now; null before the manager sees it. */
  status: string | null;
  node: string | null;
  group: string | null;
  maxRestart: number;
  maxRelocate: number;
  comment: string | null;
}
export interface ProxmoxHaGroup {
  group: string;
  /** The highest priority is preferred. */
  nodes: Array<{ node: string; priority: number }>;
  restricted: boolean;
  nofailback: boolean;
  comment: string | null;
  /** `sid` of the resources in it. */
  usedBy: string[];
}
/** GET /api/v1/proxmox/:connection/<key> (spec 0103). */
export interface ProxmoxClusterReads {
  "cluster/status": { connection: string; cluster: ProxmoxClusterStatus };
  /** `other` are the ones SetupVibe only reads; `complete` is false when the token does not see them all. */
  "cluster/options": { connection: string; options: ProxmoxClusterOption[]; other: Array<{ name: string; value: string }>; complete: boolean; warning: string | null };
  "cluster/join-info": { connection: string; join: ProxmoxJoinInfo };
  "ha/status": { connection: string; ha: ProxmoxHaStatus };
  "ha/resources": { connection: string; resources: ProxmoxHaResource[]; warning: string | null };
  /** `supported` is false on a server that changed the groups for rules. */
  "ha/groups": { connection: string; supported: boolean; groups: ProxmoxHaGroup[] };
}

/** Disks of the nodes and the pools over them (spec 0105). The path of a disk may change after a restart; the serial number does not. */
export type ProxmoxDiskPoolKind = "lvm" | "lvmthin" | "zfs" | "directory";
export interface ProxmoxDiskIdentity {
  path: string;
  model: string | null;
  serial: string | null;
  wwn: string | null;
  sizeBytes: number | null;
}
export interface ProxmoxDisk extends ProxmoxDiskIdentity {
  node: string;
  vendor: string | null;
  type: "hdd" | "ssd" | "nvme" | "usb" | "unknown";
  /** Path by which the disk is the same after a restart. */
  byId: string | null;
  /** What Proxmox says of it and of its partitions; null without any use. */
  used: string | null;
  /** Without use, partitions, mount or owner: what a new pool takes. */
  unused: boolean;
  /** Of the system of the node: nothing writes to it. */
  system: boolean;
  gpt: boolean;
  mounted: boolean;
  pool: { kind: ProxmoxDiskPoolKind; name: string } | null;
  partitions: Array<{ path: string; sizeBytes: number | null; used: string | null; mounted: boolean }>;
  health: string | null;
  /** Null when the disk does not report it. */
  healthy: boolean | null;
  /** Percent of its life already used, from 0 on a new one. */
  wearoutUsedPercent: number | null;
  attention: Array<"health" | "wearout">;
}
export interface ProxmoxSmartAttribute {
  id: number | null;
  name: string;
  value: number | null;
  worst: number | null;
  threshold: number | null;
  /** When it failed, as SMART tells it. */
  failed: string | null;
  raw: string | null;
  flags: string | null;
}
export interface ProxmoxDiskDetail extends ProxmoxDisk {
  smart: {
    /** False on a disk that reports nothing. */
    available: boolean;
    health: string | null;
    healthy: boolean | null;
    type: string | null;
    /** Of ATA; NVMe and SAS bring `text`. */
    attributes: ProxmoxSmartAttribute[];
    text: string | null;
    /** Why it could not be read. */
    reason: string | null;
  };
}
export interface ProxmoxZfsDevice {
  name: string;
  state: string | null;
  read: number | null;
  write: number | null;
  checksum: number | null;
  message: string | null;
  children: ProxmoxZfsDevice[];
}
export interface ProxmoxDiskPool {
  node: string;
  kind: ProxmoxDiskPoolKind;
  name: string;
  /** Group of an LVM-thin pool. */
  volumeGroup: string | null;
  sizeBytes: number | null;
  freeBytes: number | null;
  disks: ProxmoxDiskIdentity[];
  /** Proxmox does not tell the disk of a directory: this one is the only that can be. */
  disksInferred: boolean;
  /** Only ZFS has it. */
  health: string | null;
  healthy: boolean | null;
  mountPoint: string | null;
  filesystem: string | null;
  logicalVolumes: number | null;
  system: boolean;
  /** Null when they could not be read. */
  storages: Array<{ name: string; type: string; enabled: boolean }> | null;
}
export interface ProxmoxDiskPoolDetail extends ProxmoxDiskPool {
  zfs: { state: string | null; status: string | null; action: string | null; scan: string | null; errors: string | null; devices: ProxmoxZfsDevice[] } | null;
}
/** GET /api/v1/proxmox/:connection/disks */
export interface ProxmoxDisksData {
  connection: string;
  disks: ProxmoxDisk[];
  offlineNodes: string[];
  /** Nodes that are online and did not answer. */
  nodesNotRead: string[];
  /** Nodes where SMART took too long: their disks come without health and wear. */
  healthNotRead: string[];
}
/** GET /api/v1/proxmox/:connection/disk-pools */
export interface ProxmoxDiskPoolsData {
  connection: string;
  pools: ProxmoxDiskPool[];
  offlineNodes: string[];
  nodesNotRead: string[];
  notes: string[];
}
export interface ProxmoxDiskData {
  connection: string;
  disk: ProxmoxDiskDetail;
}
export interface ProxmoxDiskPoolData {
  connection: string;
  pool: ProxmoxDiskPoolDetail;
  notes: string[];
}

/** One node of Proxmox (spec 0106): its state, services, updates, network, certificates, log and tasks. */
export interface ProxmoxNodeUsage {
  usedBytes: number | null;
  totalBytes: number | null;
}
export interface ProxmoxNodeDetail {
  name: string;
  status: string;
  version: string | null;
  kernel: string | null;
  newestKernel: string | null;
  /** Null when it cannot be known, as with a kernel that is not of Proxmox. */
  rebootPending: boolean | null;
  cpu: { model: string | null; sockets: number | null; cores: number | null; threads: number | null; /** Fraction, 0 to 1. */ used: number | null };
  load: number[];
  memory: ProxmoxNodeUsage;
  swap: ProxmoxNodeUsage;
  rootDisk: ProxmoxNodeUsage;
  uptimeSeconds: number | null;
  bootMode: "efi" | "legacy-bios" | null;
  /** Null when it did not start by EFI. */
  secureBoot: boolean | null;
  /** Null when it could not be read. */
  subscription: { status: string; level: string | null; product: string | null; nextDue: string | null; message: string | null } | null;
  repositories: Array<{ file: string; enabled: boolean; types: string[]; uris: string[]; suites: string[]; components: string[]; comment: string | null; enterprise: boolean }> | null;
  /** An enterprise repository is on without a subscription. */
  warning: string | null;
  notes: string[];
}
export interface ProxmoxNodeService {
  name: string;
  description: string;
  state: "running" | "stopped" | "failed" | "changing" | "unknown";
  detail: string | null;
  /** Null when systemd decides it another way, as for a static unit. */
  enabled: boolean | null;
  unitState: string | null;
  /** The connection or the cluster depends on it: it never stops from here. */
  essential: boolean;
}
export interface ProxmoxNodeUpdate {
  package: string;
  title: string | null;
  /** Null on a package that comes new. */
  installed: string | null;
  version: string;
  origin: string | null;
  /** It only works after a restart, as a kernel. */
  reboot: boolean;
}
export interface ProxmoxNodeGuest {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
}
/** How a person installs the updates on the node; nothing here installs them. */
export interface ProxmoxUpdateGuide {
  node: string;
  updates: ProxmoxNodeUpdate[];
  refreshedAt: string | null;
  kernel: string | null;
  reboot: boolean;
  guests: ProxmoxNodeGuest[];
  command: string;
  console: string;
  warning: string | null;
  notes: string[];
}
export interface ProxmoxNodeCertificate {
  file: string;
  issuer: string | null;
  subject: string | null;
  names: string[];
  notBefore: string | null;
  notAfter: string | null;
  /** Negative after it expired. */
  daysLeft: number | null;
  fingerprint: string | null;
  state: "ok" | "expiring" | "expired" | "unknown";
}
export interface ProxmoxNodeTask {
  upid: string;
  node: string;
  type: string;
  target: string | null;
  user: string | null;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  state: "running" | "ok" | "warning" | "failed" | "unknown";
  status: string | null;
}
export interface ProxmoxNodeTaskDetail extends ProxmoxNodeTask {
  log: { lines: string[]; total: number };
}
/** GET /api/v1/proxmox/:connection/nodes/:node/<resource>, by resource. */
export interface ProxmoxNodeReads {
  status: { connection: string; node: ProxmoxNodeDetail };
  services: { connection: string; node: string; services: ProxmoxNodeService[] };
  /** `guide` only comes with `plan=true`. */
  updates: { connection: string; node: string; updates: ProxmoxNodeUpdate[]; refreshedAt: string | null; guide?: ProxmoxUpdateGuide };
  "updates/changelog": { connection: string; node: string; package: string; version: string; changelog: string };
  dns: { connection: string; node: string; dns: { servers: string[]; search: string | null } };
  /** `local` is the clock of the node, without a zone. */
  time: { connection: string; node: string; time: { timezone: string | null; utc: string | null; local: string | null } };
  certificates: { connection: string; node: string; certificates: ProxmoxNodeCertificate[] };
  log: { connection: string; node: string; log: { lines: string[]; truncated: boolean; note: string | null } };
  tasks: { connection: string; node: string; tasks: ProxmoxNodeTask[] };
  "tasks/detail": { connection: string; task: ProxmoxNodeTaskDetail };
}

/* --------------------------------------- History of use of Proxmox (spec 0107) */

export type ProxmoxTimeframe = "hour" | "day" | "week" | "month" | "year";
export type ProxmoxConsolidation = "average" | "max";
/** The processor is a fraction of the cores of the target. */
export type ProxmoxMetricUnit = "ratio" | "bytes" | "bytes-per-second" | "count";
export type ProxmoxMetricName = "cpu" | "iowait" | "load" | "memory" | "swap" | "rootfs" | "net-in" | "net-out" | "disk-read" | "disk-write" | "usage";
export type ProxmoxTopMetric = "cpu" | "memory" | "network" | "disk-io";
/** Of every point of the period, not only of the ones that came. */
export interface ProxmoxMetricSummary {
  min: number;
  average: number;
  max: number;
  last: number;
  maxAt: string;
  lastAt: string;
  /** Part of the period that has data. */
  coveragePercent: number;
}
export interface ProxmoxMetricSeries {
  metric: ProxmoxMetricName;
  unit: ProxmoxMetricUnit;
  /** Size of the memory or of the disk; null on the other metrics. */
  total: number | null;
  /** The size at each point, only when it changed in the period. */
  totals: Array<number | null> | null;
  /** Null is a stretch without data, never zero. */
  values: Array<number | null>;
  /** Null when the period has no data; `reason` says why. */
  summary: ProxmoxMetricSummary | null;
  reason: string | null;
  trend: { direction: "rising" | "falling" | "stable" | "unknown"; perDay: number | null };
}
export interface ProxmoxMetricHistory {
  timeframe: ProxmoxTimeframe;
  cf: ProxmoxConsolidation;
  stepSeconds: number | null;
  /** Start of each point, in seconds, in the order of `values`. */
  epochs: number[];
  series: ProxmoxMetricSeries[];
  warnings: string[];
}
export interface ProxmoxTopConsumer {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: ProxmoxGuest["status"];
  cores: number | null;
  average: number;
  max: number;
  maxAt: string;
  total: number | null;
  percent: { average: number; max: number } | null;
  coveragePercent: number;
}
export interface ProxmoxTopConsumers {
  metric: ProxmoxTopMetric;
  unit: ProxmoxMetricUnit;
  by: ProxmoxConsolidation;
  timeframe: ProxmoxTimeframe;
  node: string | null;
  limit: number;
  consumers: ProxmoxTopConsumer[];
  guestsRead: number;
  guestsWithoutData: number;
  warnings: string[];
}
export interface ProxmoxStorageForecast {
  storage: string;
  /** Node it was read from; a shared one comes once. */
  node: string;
  type: string;
  shared: boolean;
  usedBytes: number;
  totalBytes: number;
  usedPercent: number;
  state: "filling" | "stable" | "shrinking" | "insufficient";
  perDayBytes: number | null;
  /** Null when it does not grow, cannot be told or takes more than ten years. */
  daysLeft: number | null;
  reachesAt: string | null;
  overTenYears: boolean;
  reached: boolean;
  historyDays: number;
}
/** What each read of the history answers, by its path under `/metrics`. */
export interface ProxmoxMetricReads {
  node: { connection: string; metrics: ProxmoxMetricHistory };
  guest: { connection: string; metrics: ProxmoxMetricHistory };
  storage: { connection: string; metrics: ProxmoxMetricHistory };
  top: { connection: string; top: ProxmoxTopConsumers };
  forecast: { connection: string; forecast: { timeframe: ProxmoxTimeframe; threshold: number; estimate: true; note: string; storages: ProxmoxStorageForecast[]; warnings: string[] } };
}

/** The configuration that `proxmox guest set` changes, as its plan brings it (spec 0094). */
export interface ProxmoxGuestSettings {
  /** Per socket in a VM; null in a container without a limit. */
  cores: number | null;
  memoryMiB: number;
  /** Null in a VM. */
  swapMiB: number | null;
  name: string;
  description: string | null;
  onBoot: boolean;
}

/** Body of POST /api/v1/proxmox/connections; the local mode sends only the name and the mode. */
export interface ProxmoxNewConnection {
  name: string;
  mode: "api" | "local";
  url?: string;
  tokenId?: string;
  tokenSecret?: string;
  insecure?: boolean;
}

/** Body of the edition of a Proxmox server (spec 0120): only the fields that change. */
export interface ProxmoxConnectionEdit {
  url?: string;
  tokenId?: string;
  tokenSecret?: string;
  insecure?: boolean;
  /** false saves without testing the new data first. */
  test?: boolean;
}

export interface DockerContainer {
  id: string;
  short_id: string;
  name: string;
  image: string;
  state: string;
  status: string;
  ports: Array<{ ip: string | null; private: number | null; public: number | null; type: string }>;
  cpu_percent: number | null;
  mem_bytes: number | null;
  created: string | null;
}

export interface DockerService {
  id: string;
  name: string;
  mode: string | null;
  replicas: number | null;
  image: string | null;
}

export interface DockerNetwork {
  id: string;
  name: string;
  driver: string | null;
  scope: string | null;
  containers: number;
}

export interface DockerVolume {
  name: string;
  driver: string | null;
  mountpoint: string | null;
  size_bytes: number | null;
  size_measured_at: string | null;
}

export interface DockerImage {
  id: string;
  tags: string[];
  size_bytes: number;
  created: string | null;
  in_use: number;
}

/** One line emitted by `GET /api/v1/docker/logs` or SSE `GET /api/v1/docker/logs/stream` (spec 0087). */
export interface DockerLogLine {
  ts: string | null;
  stream: "stdout" | "stderr" | "tty";
  line: string;
  truncated?: boolean;
  task?: string;
  node?: string;
}

/** Origin of a managed Swarm stack source file (spec 0089). */
export type DockerStackManagedOrigin = "adopted" | "setupvibe" | "portainer";

/** Origin of a Swarm stack YAML file (spec 0088 + 0089). */
export type DockerStackOrigin = DockerStackManagedOrigin | "none";

/** Registered source metadata stored in `managed_stacks` (spec 0089). */
export interface DockerStackSourceSummary {
  path: string;
  sha256: string | null;
  origin: DockerStackManagedOrigin;
  missing: boolean;
  adoptedAt: string;
  updatedAt: string;
  deployedAt: string | null;
  deployedSha256: string | null;
  drift: boolean;
}

/** Summary row returned by `GET /api/v1/docker/stacks` (spec 0088 + 0089). */
export interface DockerStack {
  name: string;
  services: number;
  runningReplicas: number;
  desiredReplicas: number;
  origin: DockerStackOrigin;
  status: "running" | "stopped";
  updatedAt: string | null;
  source?: DockerStackSourceSummary | null;
}

/** Service row inside `DockerStackDetail` (spec 0088). */
export interface DockerStackService {
  id: string;
  name: string;
  mode: "replicated" | "global" | "unknown";
  runningReplicas: number;
  desiredReplicas: number;
  replicas: string;
  image: string;
  ports: Array<{ published: number | null; target: number; protocol: string; mode?: string }>;
}

/** Saved YAML metadata inside `DockerStackDetail` (spec 0088 + 0089). */
export interface DockerStackFile {
  origin: DockerStackManagedOrigin;
  path: string;
  yaml: string;
  size: number;
  sha256: string;
  updatedAt: string;
  versions: Array<{ name: string; size: number; updatedAt: string }>;
}

/** Full detail returned by `GET /api/v1/docker/stacks/:name` (spec 0088 + 0089). */
export interface DockerStackDetail {
  name: string;
  status: "running" | "stopped";
  origin: DockerStackOrigin;
  source?: DockerStackSourceSummary | null;
  services: DockerStackService[];
  networks: Array<{ id: string; name: string; driver: string | null; scope: string | null }>;
  configs: Array<{ id: string; name: string }>;
  secrets: Array<{ id: string; name: string }>;
  file: DockerStackFile | null;
}

/** Raw Compose source file returned by `GET /api/v1/docker/stacks/:name/source` (spec 0089). */
export interface DockerStackSourceFile {
  path: string;
  yaml: string;
  sha256: string;
  origin: DockerStackManagedOrigin;
}

/** Candidate Compose file returned by `GET /api/v1/docker/stacks/candidates` (spec 0089). */
export interface DockerStackCandidate {
  path: string;
  score: number;
  common: string[];
  missing: string[];
  onlyInFile: string[];
  imageMatches: number;
  imageDiffs: Array<{ service: string; fileImage: string; swarmImage: string }>;
}

/** Candidate discovery entry for one stack (spec 0089). */
export interface DockerStackCandidatesEntry {
  name: string;
  managed: boolean;
  sourcePath: string | null;
  candidates: DockerStackCandidate[];
}

/** Response returned by `GET /api/v1/docker/stacks/candidates` (spec 0089). */
export interface DockerStackCandidatesResult {
  stacks: DockerStackCandidatesEntry[];
  partial: boolean;
  scannedFiles: number;
  searchPaths: string[];
}

export type DockerStackGraphNodeKind = "service" | "network" | "volume" | "secret" | "config" | "port";
export type DockerStackGraphServiceStatus = "ok" | "so-no-arquivo" | "so-no-swarm" | "diferente";

/** Node inside `DockerStackGraph` (spec 0089). */
export interface DockerStackGraphNode {
  id: string;
  kind: DockerStackGraphNodeKind;
  label: string;
  external?: boolean;
  image?: string;
  mode?: "replicated" | "global" | "unknown";
  replicas?: { running: number; desired: number };
  state?: "running" | "degraded" | "stopped";
  status?: DockerStackGraphServiceStatus;
  diff?: {
    fileImage?: string;
    swarmImage?: string;
    fileReplicas?: number;
    swarmReplicas?: number;
  };
}

/** Edge inside `DockerStackGraph` (spec 0089). */
export interface DockerStackGraphEdge {
  from: string;
  to: string;
  kind: "network" | "volume" | "secret" | "config" | "port";
  target?: string;
  readOnly?: boolean;
}

/** Difference entry inside `DockerStackGraph` (spec 0089). */
export interface DockerStackGraphDiff {
  service: string;
  status: Exclude<DockerStackGraphServiceStatus, "ok">;
  fileImage?: string;
  swarmImage?: string;
  fileReplicas?: number;
  swarmReplicas?: number;
}

/** Visual topology graph returned by `GET /api/v1/docker/stacks/:name/graph` (spec 0089). */
export interface DockerStackGraph {
  stack: string;
  source: DockerStackSourceSummary | null;
  nodes: DockerStackGraphNode[];
  edges: DockerStackGraphEdge[];
  diff: DockerStackGraphDiff[];
}

/** Validation or save result returned by `PUT /api/v1/docker/stacks/:name/file` (spec 0088 + 0089). */
export interface DockerStackSaveResult {
  name: string;
  saved: boolean;
  dryRun: boolean;
  origin: DockerStackManagedOrigin;
  path: string;
  size: number;
  sha256: string;
  version?: string;
}

/** Swarm state reported by manager-only reads (spec 0114). */
export type DockerSwarmAvailability = "manager" | "worker" | "inactive";
export type DockerNodeRole = "worker" | "manager";
export type DockerNodeAvailability = "active" | "pause" | "drain";

export interface DockerSwarmNode {
  id: string;
  short_id: string;
  hostname: string;
  role: DockerNodeRole;
  availability: DockerNodeAvailability;
  state: string;
  engine_version: string | null;
  addr: string | null;
  leader: boolean;
  reachability: string | null;
  local: boolean;
  version: number;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
}

export interface DockerNodeQuorum {
  total_nodes: number;
  active_nodes: number;
  managers: number;
  reachable_managers: number;
  quorum_needed: number;
  has_quorum: boolean;
}

export interface DockerNodesList {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason: string | null;
  managers: string[];
  nodes: DockerSwarmNode[];
  summary: DockerNodeQuorum;
}

export interface DockerNodeTask {
  id: string;
  short_id: string;
  service_id: string;
  service: string;
  slot: number | null;
  replica: string;
  state: string;
  desired_state: string;
  image: string | null;
  updated_at: string | null;
}

export interface DockerNodeDetail {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason?: string | null;
  managers?: string[];
  node?: DockerSwarmNode;
  quorum?: DockerNodeQuorum;
  tasks?: DockerNodeTask[];
}

export interface DockerSwarmJoinInfo {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason: string | null;
  managers: string[];
  role: DockerNodeRole;
  manager_addr: string | null;
  port: number;
  steps: string[];
  reveal_command: string | null;
  warnings: string[];
}

export interface DockerNetworkDetail {
  id: string;
  short_id: string;
  name: string;
  driver: string | null;
  scope: string | null;
  attachable: boolean;
  internal: boolean;
  system: boolean;
  subnets: string[];
  labels: Record<string, string>;
  containers: Array<{ id: string; short_id: string; name: string; ipv4: string | null; ipv6: string | null }>;
  services: Array<{ id: string; name: string; stack: string | null }>;
}

export interface DockerVolumeDetail {
  name: string;
  driver: string | null;
  mountpoint: string | null;
  scope: string | null;
  labels: Record<string, string>;
  created_at: string | null;
  size_bytes: number | null;
  size_measured_at: string | null;
  containers: Array<{ id: string; short_id: string; name: string; state: string; destination: string | null }>;
}

export interface DockerSwarmObjectServiceRef {
  id: string;
  name: string;
  stack: string | null;
  target: string;
}

export interface DockerSecretSummary {
  id: string;
  short_id: string;
  name: string;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
  version: number;
  services_count: number;
}

export interface DockerSecretsList {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason: string | null;
  managers: string[];
  secrets: DockerSecretSummary[];
  notice: string;
}

export interface DockerSecretDetail {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason?: string | null;
  managers?: string[];
  secret?: Omit<DockerSecretSummary, "services_count">;
  services?: DockerSwarmObjectServiceRef[];
  notice?: string;
}

export interface DockerConfigSummary {
  id: string;
  short_id: string;
  name: string;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
  version: number;
  size_bytes: number;
  services_count: number;
}

export interface DockerConfigsList {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason: string | null;
  managers: string[];
  configs: DockerConfigSummary[];
}

export interface DockerConfigDetail {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason?: string | null;
  managers?: string[];
  config?: Omit<DockerConfigSummary, "services_count">;
  services?: DockerSwarmObjectServiceRef[];
  is_binary?: boolean;
  content?: string | null;
  content_omitted?: boolean;
  binary_label?: string | null;
  warning?: string;
}

export interface DockerSwarmCreatePlan {
  dryRun: true;
  kind: "secret" | "config";
  action: "create";
  name: string;
  size_bytes: number;
  labels: Record<string, string>;
  warnings: string[];
  steps: string[];
}

export interface DockerSwarmCreateResult {
  kind: "secret" | "config";
  action: "create";
  id?: string;
  name: string;
  size_bytes: number;
  labels?: Record<string, string>;
}

/* ───────────── Operations (spec 0031): plan, confirmation, progress and result ───────────── */

/** A request with an option that repeats: its list goes one value each. */
export type RepeatableRequest = OperationRequest<string | true | string[]>;

/** What a module asks the service to run: the command path, its arguments and its options. */
export interface OperationRequest<Value = string | true> {
  command: string[];
  args?: string[];
  options?: Record<string, Value>;
  /**
   * Hands over, once, the secret for the standard input of the command (the
   * password of a new account). The confirmed run calls it; a second call
   * answers undefined, so the page holds no copy after the secret was sent.
   */
  secret?: () => string | undefined;
  /** Options the service always adds (`--yes` on a removal), shown in the equivalent command. */
  fixed?: string[];
}

export interface PlanStep {
  id: string;
  description?: string;
  commands?: string[];
  action?: string;
}

/** Envelope the command printed: the plan of a dry run or the result of a run. */
export interface CliEnvelope {
  ok: boolean;
  command?: string;
  data?: { steps?: PlanStep[]; results?: Array<{ id: string; status: "ok" | "skip" | "fail"; message?: string }>; [key: string]: unknown } | null;
  error?: { code?: number; name?: string; message?: string };
}

/** One line a running command reported. */
export interface RunEvent {
  time?: string;
  item?: string;
  action?: string;
  status?: "start" | "ok" | "skip" | "fail" | "info" | (string & {});
  message?: string;
  /** Of an Ansible run (spec 0110): the play, the task and what it did on one machine. */
  play?: string;
  task?: string;
  host?: string;
  hostStatus?: AnsibleHostStatus;
  changed?: boolean;
  durationMs?: number;
  diff?: AnsibleDiff[];
}

export type OperationStatus = "planned" | "consumed" | "expired" | "running" | "succeeded" | "failed" | "cancelled" | "interrupted";

/** `POST /api/v1/operations` and `GET /api/v1/operations/:id`. */
/** What a plan says about sudo (spec 0036): whether the command needs root and whether sudo runs without a password. */
export interface PlanSudo {
  required: boolean;
  passwordless: boolean;
}

export interface OperationView {
  id: string;
  mode?: "plan" | "run";
  status: OperationStatus;
  command?: string[];
  args?: string[];
  options?: Record<string, string | true | string[]>;
  plan?: null | { argv?: string[]; preview?: boolean; data?: CliEnvelope["data"]; sudo?: PlanSudo };
  /** Notes of the service about the run, such as `sudo_secret_ignored`. */
  notices?: string[];
  result?: null | CliEnvelope;
  exit_code?: number | null;
  started_at?: string | null;
  finished_at?: string | null;
  expires_at?: string | null;
  events?: Array<{ seq: number; at: string; event: RunEvent }>;
}

/** One message of the `operations` topic. */
export interface OperationMessage {
  id: string;
  seq: number;
  status: OperationStatus;
  event?: RunEvent;
  exit_code?: number | null;
  result?: CliEnvelope | null;
}

/** GET /api/v1/migration (spec 0048): what SetupVibe 1 left and whether the migration is possible. */
export interface MigrationStatus {
  available: boolean;
  reason: "available" | "no-capability" | "migrated" | "not-found";
  edition: string;
  target: string;
  v1: { found: boolean; edition?: string; traces: string[] };
  files: Array<{ id: string; path: string; action: string; local?: string; moved: number }>;
  moved: { zshrc: string[]; tmux: string[] };
  duplicates: Array<{ id: string; path: string; removable: boolean }>;
  linuxbrew: boolean;
  migrated?: { at: string; edition: string | null };
  command: string;
}

/* ------------------------------------------------------- Ansible (spec 0109) */

/** Whether the key in the vault opens the encrypted files of an environment. */
export type AnsibleKeyState = "ok" | "missing" | "wrong" | "not-needed" | "external";
/** Group or machine a variable or a secret belongs to; the whole environment is the group `all`. */
export interface AnsibleScope {
  kind: "group" | "host";
  name: string;
}
/** One project of GET /api/v1/ansible/projects. */
export interface AnsibleProject {
  name: string;
  path: string;
  /** False when the folder is gone. */
  exists: boolean;
  createdAt: string;
  readAt: string | null;
  environments: string[];
  /** Date of the last copy of the key of each environment. */
  keyExports: Record<string, string>;
}
export interface AnsibleProjectsData {
  projects: AnsibleProject[];
}
export type AnsibleProjectDetail = Omit<AnsibleProject, "environments"> & {
  config: string | null;
  environments: Array<{ name: string; sources: string[] }>;
  playbooks: string[];
  roles: string[];
  collections: Array<{ name: string; version: string | null }>;
  warnings: string[];
};
export interface AnsibleGroup {
  name: string;
  /** Machines written directly in the group. */
  hosts: string[];
  children: AnsibleGroup[];
}
export interface AnsibleHost {
  name: string;
  address: unknown;
  user: unknown;
  port: unknown;
  groups: string[];
  /** It comes from a script or a plugin, so there is no line to edit. */
  readOnly: boolean;
}
export interface AnsibleVariable {
  name: string;
  /** `(secret)` in the place of a secret. */
  value: unknown;
  secret: boolean;
  file: string | null;
  line: number | null;
}
export interface AnsibleInventoryData {
  project: string;
  environment: string;
  key: AnsibleKeyState;
  /** False when the answer comes only from the files, without Ansible. */
  complete: boolean;
  groups: AnsibleGroup[];
  hosts: AnsibleHost[];
  secrets: Array<{ name: string; file: string | null; kind: string }>;
  sources: Array<{ path: string; format: string }>;
  warnings: string[];
}
export interface AnsibleHostData {
  project: string;
  environment: string;
  key: AnsibleKeyState;
  host: AnsibleHost & { variables: AnsibleVariable[] };
}
/** A secret without its value. */
export interface AnsibleSecret {
  name: string;
  variable: string;
  scope: AnsibleScope | null;
  file: string | null;
  kind: "file" | "inline" | "reference";
  opened: boolean;
  usedIn: Array<{ file: string; line: number }>;
  missingIn: string[];
  unknownIn: string[];
}
export interface AnsibleSecretsData {
  project: string;
  environment: string;
  key: AnsibleKeyState;
  secrets: AnsibleSecret[];
}
/** An open value found in the files; `value` is always the mask. */
export interface AnsibleFinding {
  file: string;
  line: number;
  name: string | null;
  reason: "name" | "private-key" | "token" | "url" | "copy";
  value: string;
  environment: string | null;
  inGit: boolean | null;
  /** Command that moves it to the vault; null when it is done by hand. */
  fix: string | null;
}
export interface AnsibleScanData {
  project: string;
  findings: AnsibleFinding[];
  warnings: string[];
}
export interface AnsibleKey {
  environment: string;
  state: Exclude<AnsibleKeyState, "external">;
  stored: boolean;
  encryptedFiles: number;
  /** Files the key should open and does not. */
  locked: string[];
  exportedAt: string | null;
  rotationPending: boolean;
}
export interface AnsibleKeysData {
  project: string;
  keys: AnsibleKey[];
}
export interface AnsibleCheck {
  id: string;
  status: "ok" | "warn" | "fail";
  message: string;
  solution: string | null;
}
export interface AnsibleDoctorData {
  project: string;
  checks: AnsibleCheck[];
}
/** Difference of one file, with the secrets masked. */
export interface AnsibleFileChange {
  path: string;
  action: "create" | "update" | "delete";
  diff: string;
  encrypted?: boolean;
}
/** Answer of PUT /api/v1/ansible/projects/:project/secrets/:name, the plan included. */
export interface AnsibleSecretChange {
  dryRun?: boolean;
  project: string;
  environment: string;
  name: string;
  description: string;
  digest: string;
  files: AnsibleFileChange[];
  notes: string[];
  changed?: boolean;
  warning?: string | null;
}
export interface AnsibleNewSecret {
  value?: string;
  env: string;
  group?: string;
  host?: string;
  expect?: string;
  dry_run?: boolean;
}
export interface AnsibleKeyAccepted {
  dryRun?: boolean;
  changed: boolean;
  encryptedFiles: number;
  from?: { project: string; environment: string };
  notes?: string[];
}
export interface AnsibleKeyExported {
  dryRun?: boolean;
  path: string;
  exportedAt?: string;
}
/** Result of `ansible ping` for one machine. */
export interface AnsibleHostCheck {
  host: string;
  status: "reached" | "refused" | "down" | "failed";
  reason: "access" | "sudo" | "identity-changed" | "identity-unknown" | "unreachable" | "no-python" | "remote-folder" | "module" | null;
  durationMs: number | null;
  message: string | null;
  solution: string | null;
}
export interface AnsibleHostFacts {
  host: string;
  hostname: string | null;
  system: string | null;
  version: string | null;
  kernel: string | null;
  architecture: string | null;
  processor: string | null;
  cores: number | null;
  memoryBytes: number | null;
  memoryFreeBytes: number | null;
  disks: Array<{ mount: string; device: string; type: string; sizeBytes: number; freeBytes: number }>;
  addresses: string[];
  python: string | null;
}

/* ----------------------------------------------- Ansible runs (spec 0110) */

/** A playbook of the project, read from its file only. */
export interface AnsiblePlaybook {
  file: string;
  plays: Array<{ name: string | null; hosts: string | null; importPlaybook?: string }>;
  /** Why the file could not be read. */
  error: string | null;
}
export interface AnsiblePlaybooksData {
  project: string;
  playbooks: AnsiblePlaybook[];
}
export interface AnsibleTask {
  play: string;
  name: string;
  tags: string[];
}
/** What a playbook does and which machines of an environment it reaches. */
export interface AnsiblePlaybookData {
  project: string;
  environment: string;
  file: string;
  hosts: string[];
  tasks: AnsibleTask[];
  tags: string[];
  warnings: string[];
}
export type AnsibleRunKind = "run" | "simulate" | "adhoc";
export type AnsibleRunStatus = "running" | "succeeded" | "failed" | "cancelled" | "timed_out" | "interrupted";
export type AnsibleHostStatus = "ok" | "changed" | "failed" | "unreachable" | "skipped";
export interface AnsibleHostSummary {
  ok: number;
  changed: number;
  failed: number;
  unreachable: number;
  skipped: number;
  rescued?: number;
  ignored?: number;
  status: AnsibleHostStatus;
  failedTask?: string | null;
  message?: string | null;
}
/** What one task changes on a machine, with the secrets masked. */
export interface AnsibleDiff {
  before_header?: string;
  after_header?: string;
  before?: string;
  after?: string;
  /** Text of a module that writes its own difference. */
  prepared?: string;
}
export interface AnsibleHostResult {
  type: "host_result";
  host: string;
  task: string;
  action?: string;
  status: AnsibleHostStatus;
  changed: boolean;
  ignored?: boolean;
  message?: string | null;
  stdout?: string | null;
  stderr?: string | null;
  rc?: number | null;
  diff?: AnsibleDiff[] | null;
  durationMs?: number | null;
  noLog?: boolean;
}
export type AnsibleEvent =
  | { type: "play_start"; play: string; hosts?: string[]; checkMode?: boolean }
  | { type: "task_start"; task: string; action?: string }
  | AnsibleHostResult
  | { type: "recap"; hosts: Record<string, Partial<AnsibleHostSummary>> };
/** One execution in the history: a playbook, a simulation or a single command. */
export interface AnsibleRunSummary {
  id: string;
  project: string;
  environment: string;
  kind: AnsibleRunKind;
  /** The playbook; the module, for a single command. */
  target: string;
  options: Record<string, unknown>;
  actor: string;
  status: AnsibleRunStatus;
  startedAt: string;
  finishedAt: string | null;
  exitCode: number | null;
  hosts: Record<string, AnsibleHostSummary>;
  eventsTruncated: boolean;
  parentRunId: string | null;
}
export type AnsibleRun = AnsibleRunSummary & { events: AnsibleEvent[] };
/* Ansible tools (spec 0113): Galaxy, the modules, the check and the templates. */

/** A text the service gives in the two languages of the product. */
export interface AnsibleText {
  en: string;
  "pt-BR": string;
}
export type AnsibleGalaxyKind = "role" | "collection";
export interface AnsibleGalaxyItem {
  kind: AnsibleGalaxyKind;
  name: string;
  version: string | null;
  /** Where it is or, for what is missing, where it would go. */
  folder: string;
  path: string | null;
  origin: { kind: "galaxy" | "git" | "url" | "file" | "own" | "system" | "unknown"; address: string | null };
  requested: boolean;
  requestedVersion: string | null;
  /** Null when it was asked only by an address, whose name comes with the download. */
  missing: boolean | null;
  /** The one Ansible uses, when the same name is in more than one folder. */
  used: boolean;
  /** Why it cannot be removed. */
  locked: "system" | "link" | "own-code" | null;
}
export interface AnsibleGalaxyData {
  project: string;
  roles: AnsibleGalaxyItem[];
  collections: AnsibleGalaxyItem[];
  warnings: string[];
}
export interface AnsibleModuleSummary {
  name: string;
  collection: string;
  summary: string;
}
export interface AnsibleModulesData {
  project: string;
  items: AnsibleModuleSummary[];
  total: number;
  page: number;
  perPage: number;
  /** Other collections are still being read: the same search later has more. */
  loading: boolean;
  collections: { read: number; total: number | null };
  warnings: Array<{ collection: string | null; message: string }>;
}
/** One piece of a text of the documentation. */
export type AnsibleDocPart =
  | { type: "text" | "code" | "bold" | "italic" | "option" | "value" | "env" | "return" | "module" | "plugin" | "rule"; text: string }
  | { type: "link"; text: string; url: string };
export interface AnsibleModuleOption {
  name: string;
  description: AnsibleDocPart[][];
  type: string;
  elements: string | null;
  required: boolean;
  default: string | null;
  choices: Array<{ value: string; description: AnsibleDocPart[] }>;
  aliases: string[];
  suboptions: AnsibleModuleOption[];
}
export interface AnsibleModuleReturn {
  name: string;
  description: AnsibleDocPart[][];
  type: string | null;
  elements: string | null;
  returned: AnsibleDocPart[];
  sample: string | null;
  contains: AnsibleModuleReturn[];
}
export interface AnsibleModuleData extends AnsibleModuleSummary {
  project: string;
  description: AnsibleDocPart[][];
  notes: AnsibleDocPart[][];
  requirements: AnsibleDocPart[][];
  deprecated: AnsibleDocPart[][] | null;
  options: AnsibleModuleOption[];
  returns: AnsibleModuleReturn[];
  examples: string;
}
export type AnsibleLintSeverity = "error" | "warning" | "note";
export interface AnsibleLintFinding {
  line: number | null;
  column: number | null;
  rule: string;
  severity: AnsibleLintSeverity;
  text: string;
  url: string | null;
  fixable: boolean;
  missingCollection: string | null;
}
/** What the check found, or what stays after a correction. */
export interface AnsibleLintReport {
  files: Array<{ file: string; findings: AnsibleLintFinding[] }>;
  totals: Record<AnsibleLintSeverity | "total" | "fixable", number>;
  missingCollections: string[];
}
export interface AnsibleLintResult extends AnsibleLintReport {
  project: string;
  profile: { name: string | null; source: "default" | "project" | "repository"; file: string | null };
  ok: boolean;
  warnings: string[];
}
export interface AnsibleTemplateSummary {
  id: string;
  title: AnsibleText;
  summary: AnsibleText;
  collections: Array<{ name: string; version: string }>;
  /** It changes who can enter the server. */
  changesAccess: boolean;
  systems: string[];
  warnings: AnsibleText[];
}
export interface AnsibleTemplateVariable {
  name: string;
  type: "text" | "integer" | "boolean" | "texts" | "integers" | "public-key" | "file" | "people";
  default: unknown;
  required: boolean;
  description: AnsibleText;
  rule: AnsibleText | null;
}
export interface AnsibleTemplateSecret {
  name: string;
  description: AnsibleText;
  optional: boolean;
}
export interface AnsibleTemplate extends AnsibleTemplateSummary {
  variables: AnsibleTemplateVariable[];
  secrets: AnsibleTemplateSecret[];
  tasks: Array<{ play: string; name: string; when: "always" | "on-failure" | "on-change" }>;
}
/** The reads of one project, by the last part of the address; `project` is the address itself. */
export interface AnsibleReads {
  galaxy: AnsibleGalaxyData;
  modules: AnsibleModulesData;
  module: AnsibleModuleData;
  templates: { templates: AnsibleTemplateSummary[] };
  template: { template: AnsibleTemplate };
  project: { project: AnsibleProjectDetail };
  inventory: AnsibleInventoryData;
  host: AnsibleHostData;
  secrets: AnsibleSecretsData;
  "secrets/scan": AnsibleScanData;
  keys: AnsibleKeysData;
  doctor: AnsibleDoctorData;
  playbooks: AnsiblePlaybooksData;
  playbook: AnsiblePlaybookData;
  runs: { runs: AnsibleRunSummary[] };
}

/* ------------------------------------------------- Proxmox groups (spec 0108) */

/** One resource pool in the list of `GET /api/v1/proxmox/:connection/pools`. */
export interface ProxmoxPoolSummary {
  poolid: string;
  comment: string | null;
  vms: number;
  containers: number;
  storages: number;
}
/** A guest that is a member of a pool, with what it uses. */
export interface ProxmoxPoolGuest {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: ProxmoxGuest["status"];
  template: boolean;
  cpu: number | null;
  cores: number | null;
  memUsedBytes: number | null;
  memTotalBytes: number | null;
  diskUsedBytes: number | null;
  diskTotalBytes: number | null;
  tags: string[];
}
export interface ProxmoxPoolStorage {
  storage: string;
  node: string;
  type: string | null;
  status: string | null;
  usedBytes: number | null;
  totalBytes: number | null;
}
/** What the members of a pool use together. */
export interface ProxmoxPoolUsage {
  cpuUsed: number | null;
  cores: number;
  memUsedBytes: number;
  memTotalBytes: number;
  diskUsedBytes: number;
  diskTotalBytes: number;
}
export interface ProxmoxPoolDetail {
  poolid: string;
  comment: string | null;
  guests: ProxmoxPoolGuest[];
  storages: ProxmoxPoolStorage[];
  usage: ProxmoxPoolUsage;
}
export interface ProxmoxTagColor {
  /** Hex digits without `#`, as Proxmox keeps them. */
  background: string;
  text: string | null;
}
export interface ProxmoxTagSummary {
  tag: string;
  count: number;
  color: ProxmoxTagColor | null;
  registered: boolean;
}
/** The tag rules of the datacenter, only read. */
export interface ProxmoxTagRules {
  registeredTags: string[];
  userAllow: "free" | "list" | "existing" | "none";
  userAllowList: string[];
  ordering: "alphabetical" | "config";
  caseSensitive: boolean;
  shape: string | null;
  allowedTags: string[] | null;
}
export type ProxmoxBulkAction = "start" | "shutdown" | "stop" | "reboot" | "suspend";
export type ProxmoxNodeGuestsAction = "start" | "stop" | "migrate";
/** The criteria of a group: they combine by intersection. */
export interface ProxmoxGroupSelector {
  tags?: string[];
  pool?: string;
  node?: string;
  type?: "vm" | "lxc";
  vmids?: number[];
}
export type ProxmoxExcludedReason = "template" | "already-in-state" | "locked" | "unsupported-type" | "unreachable";
export interface ProxmoxBulkTarget {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: ProxmoxGuest["status"];
  protection: boolean;
  ha: boolean;
  startupOrder: number | null;
  path: string;
  warnings: string[];
}
export interface ProxmoxBulkExcluded {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: ProxmoxGuest["status"];
  reason: ProxmoxExcludedReason;
  detail: string;
}
/** Plan of an action on a group: who gets the request and who stays out, and why. */
export interface ProxmoxBulkPlan {
  connection: string;
  action: ProxmoxBulkAction;
  selector: ProxmoxGroupSelector;
  parallel: number;
  stopOnError: boolean;
  timeoutSeconds: number | null;
  requiresConfirmCount: boolean;
  targets: ProxmoxBulkTarget[];
  excluded: ProxmoxBulkExcluded[];
  warning: string | null;
}
/** One guest of the result of an action on a group. */
export interface ProxmoxBulkResult {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: "ok" | "failed" | "skipped";
  upid: string | null;
  exitStatus: string | null;
  error: string | null;
}
export interface ProxmoxTagChange {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: ProxmoxGuest["status"];
  before: string[];
  after: string[];
  path: string;
}
export interface ProxmoxTagPlan {
  connection: string;
  action: "add" | "remove";
  tag: string;
  changes: ProxmoxTagChange[];
  skipped: Array<{ vmid: number; name: string; type: "vm" | "lxc"; node: string; reason: string }>;
  warning: string | null;
}
/** Plan of `proxmox pool add`, with the guests that come from another pool. */
export interface ProxmoxPoolAddPlan {
  connection: string;
  poolid: string;
  addVmids: number[];
  addStorages: string[];
  alreadyInPool: string[];
  movingFrom: Array<{ vmid: number; name: string; fromPool: string }>;
  move: boolean;
  noop: boolean;
  refusal: string | null;
  warning: string | null;
}
export interface ProxmoxPoolDropPlan {
  connection: string;
  poolid: string;
  dropVmids: number[];
  dropStorages: string[];
  notInPool: string[];
  noop: boolean;
  warning: string | null;
}
/** Plan of starting, stopping or migrating every guest of a node. */
export interface ProxmoxNodeGuestsPlan {
  connection: string;
  node: string;
  action: ProxmoxNodeGuestsAction;
  target: string | null;
  maxWorkers: number | null;
  withLocalDisks: boolean;
  requiresConfirmName: boolean;
  guests: Array<{ vmid: number; name: string; type: "vm" | "lxc"; status: ProxmoxGuest["status"]; mode: "online" | "restart" | "offline"; canMigrate: boolean; reason: string | null }>;
  warning: string | null;
}
/** GET /api/v1/proxmox/:connection/<key> of the groups (spec 0108). */
export interface ProxmoxGroupsReads {
  pools: { connection: string; pools: ProxmoxPoolSummary[] };
  "pools/detail": { connection: string; pool: ProxmoxPoolDetail };
  tags: { connection: string; tags: ProxmoxTagSummary[]; rules: ProxmoxTagRules; warning: string | null };
  "tags/detail": { connection: string; tag: string; color: ProxmoxTagColor | null; registered: boolean; guests: ProxmoxGuest[] };
  "bulk/selection": { connection: string; plan: ProxmoxBulkPlan };
}

/* ---------------------------------------- Docker log history (spec 0115) */

export type DockerLogHistoryKind = "container" | "service";

export interface DockerLogHistorySource {
  id: number;
  kind: DockerLogHistoryKind;
  source_key: string;
  target_id: string | null;
  enabled: boolean;
  retention_days: number;
  cursor_ts: string | null;
  last_collected_at: string | null;
  last_error: string | null;
  total_lines: number;
  total_bytes: number;
  days_count: number;
  created_at: string;
  updated_at: string;
}

export interface DockerLogHistorySourcesData {
  sources: DockerLogHistorySource[];
  total_bytes: number;
  max_bytes: number;
  max_mb: number;
  sensitive_data_warning: string;
}

export interface DockerLogHistoryDay {
  day: string;
  file_rel: string;
  line_count: number;
  size_bytes: number;
  first_ts: string | null;
  last_ts: string | null;
  updated_at: string;
}

export interface DockerLogHistoryGap {
  id: number;
  from_ts: string;
  to_ts: string;
  reason: string;
  recorded_at: string;
}

export interface DockerLogHistorySourceDetail {
  source: DockerLogHistorySource;
  days: DockerLogHistoryDay[];
  gaps: DockerLogHistoryGap[];
  max_bytes: number;
  max_mb: number;
  sensitive_data_warning: string;
}

export interface DockerLogHistoryEntry {
  ts: string | null;
  stream: "stdout" | "stderr" | "tty";
  line: string;
  truncated?: boolean;
  task?: string | null;
  task_id?: string | null;
  node?: string | null;
}

export interface DockerLogHistoryEntriesData {
  kind: DockerLogHistoryKind;
  source_key: string;
  entries: DockerLogHistoryEntry[];
  next_cursor: string | null;
  gaps: DockerLogHistoryGap[];
  corrupt_lines: number;
  sensitive_data_warning: string;
}

export interface DockerLogHistoryReadParams {
  from?: string;
  to?: string;
  day?: string;
  query?: string;
  stream?: "stdout" | "stderr" | "tty";
  limit?: number;
  cursor?: string;
}

/* Managed SSH machines (spec 0118): exact shapes of GET /api/v1/machines* and operations. */

export type ManagedMachineOriginKind = "manual" | "ssh-config" | "tailscale" | "swarm" | "ansible" | "proxmox";
export type MachineImportSource = "ssh-config" | "tailscale" | "swarm" | "ansible" | "proxmox";

export interface ManagedMachineOrigin {
  machine: string;
  kind: ManagedMachineOriginKind;
  ref: string;
  importedAt: string;
}

export type ManagedMachineLink =
  | { kind: "swarm"; ref: string; nodeId?: string; webPath: string }
  | { kind: "ansible"; ref: string; project?: string; environment?: string; host?: string; webPath: string }
  | { kind: "proxmox"; ref: string; connection?: string; node?: string; vmid?: number; webPath: string }
  | { kind: "tailscale"; ref: string; nodeId?: string; webPath: string };

export interface ManagedMachineTailscaleState {
  installed: boolean;
  state: string | null;
  nodeId: string | null;
  version: string | null;
  ips: string[];
  dnsName: string | null;
  tailnet: string | null;
}

export interface ManagedMachineStatus {
  machine?: string;
  status?: "up" | "down" | "refused" | "failed" | "cancelled" | (string & {});
  reason?: string | null;
  message?: string | null;
  hint?: string | null;
  checkedAt?: string;
  system?: { id: string | null; version: string | null; name: string | null; codename: string | null } | null;
  kernel?: string | null;
  uptimeSeconds?: number | null;
  cpu?: { cores: number | null; load: number[] | null } | null;
  memory?: { totalKb: number; availableKb: number } | null;
  disk?: { totalKb: number; usedKb: number; availableKb: number } | null;
  updates?: number | null;
  docker?: { installed: boolean; version: string | null } | null;
  swarm?: string | null;
  tailscale?: ManagedMachineTailscaleState | null;
  missing?: Record<string, string>;
}

export interface ManagedMachine {
  name: string;
  address: string;
  user: string;
  port: number;
  keyPath: string | null;
  sshAlias: string | null;
  tags: string[];
  hostFingerprint: string | null;
  previousAddress: string | null;
  lastState: ManagedMachineStatus | null;
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
  origins: ManagedMachineOrigin[];
  links: ManagedMachineLink[];
  warnings?: string[];
  /** Next step computed by the core (spec 0122, FR-002); absent in the answer of an older service. */
  nextStep?: MachineNextStep;
}

/** What to do next with a machine, as `machines list` answers it; the web only translates the id. */
export type MachineNextStep = CoreNextStep;

export interface ManagedMachinesListData {
  machines: ManagedMachine[];
}

export interface ManagedMachineDetailData {
  machine: ManagedMachine;
  terminal?: string;
}

export interface ManagedMachineStatusData {
  machine: string;
  lastState: ManagedMachineStatus | null;
  lastCheckedAt: string | null;
  hostFingerprint: string | null;
}

export interface ManagedLocalKey {
  name: string;
  privatePath: string | null;
  publicPath: string;
  type: string;
  fingerprint: string;
  comment: string | null;
  hasPassphrase: boolean | null;
  inAgent: boolean;
  publicOnly: boolean;
  machines: string[];
}

export interface ManagedLocalKeysData {
  keys: ManagedLocalKey[];
}

export interface MachineImportCandidate {
  name: string;
  originalName: string;
  address: string | null;
  addressSource?: string;
  user: string | null;
  port: number;
  keyPath: string | null;
  sshAlias: string | null;
  originKind: ManagedMachineOriginKind;
  originRef: string;
  tailscaleNodeId?: string | null;
  tailscaleAddresses?: string[];
  tailscaleDnsName?: string | null;
  role?: string;
  vmid?: number;
  node?: string;
  jumpHost?: boolean;
  warnings: string[];
  status: "new" | "existing" | "no-address" | "name-conflict";
  matchedMachine?: string;
}

export interface MachineImportPreviewData {
  source: MachineImportSource;
  available: boolean;
  reason?: string | null;
  warnings?: string[];
  candidates?: MachineImportCandidate[];
  applied?: boolean;
}

export interface MachineHostKeyEntry {
  type: string;
  fingerprint: string;
  line: string;
}

export interface MachineTrustPlanData {
  alreadyTrusted?: boolean;
  fingerprint?: string | null;
  keys?: MachineHostKeyEntry[];
}

export interface MachineInstallPlanEntry {
  machine: string;
  address: string;
  action: "install" | "enter" | "skip" | "refuse";
  reason: string | null;
  message: string;
  hint: string | null;
  system: { id: string; codename: string; name: string } | null;
  method: string | null;
  sudo: "root" | "nopasswd" | "password" | "none" | null;
  tag: string;
  keyExpiry: string;
  nodeId: string | null;
  steps: string[];
}

export interface MachineInstallPlanData {
  credential: { available: boolean; tailnet: string | null; reason: string | null; next: string | null };
  machines: MachineInstallPlanEntry[];
  untouched: string[];
}

export interface MachineInstallResultEntry {
  machine: string;
  address: string;
  status: "connected" | "skipped" | "refused" | "failed" | "cancelled";
  reason: string | null;
  message: string;
  hint: string | null;
  nodeId: string | null;
  ips: string[];
  dnsName: string | null;
}

/* Managed SSH machine daily actions (spec 0119): exact shapes of runs API and operations. */

export type MachineRunAction = "ssh" | "run" | "update" | "reboot" | "remote-init" | "ansible-inventory";
export type MachineRunOrigin = "cli" | "tui" | "web" | "mcp";
export type MachineRunFinalState = "ok" | "failed" | "timeout" | "refused" | "skipped" | "cancelled";

export interface MachineRun {
  id: string;
  machine: string;
  action: MachineRunAction | (string & {});
  origin: MachineRunOrigin;
  startedAt: string;
  finishedAt: string;
  code: number;
  state: MachineRunFinalState;
  summary: string;
}

export interface MachineRunsData {
  runs: MachineRun[];
}

export interface MachineUpdatePlanEntry {
  machine: string;
  address: string;
  user: string;
  system: { id: string | null; version: string | null; name: string | null } | null;
  pendingUpdates: number | null;
  sudo: "root" | "nopasswd" | "password" | "none";
  action: "update" | "refuse";
  reason: string | null;
  message: string;
  hint: string | null;
}

export interface MachineUpdatePlanData {
  machines: MachineUpdatePlanEntry[];
}

export interface MachineUpdateResultEntry {
  machine: string;
  state: MachineRunFinalState;
  code: number;
  upgraded: number | null;
  rebootRequired: boolean;
  reason: string | null;
  message: string;
  hint: string | null;
  runWarning?: string;
}

export interface MachineRebootPlanEntry {
  machine: string;
  address: string;
  user: string;
  sudo: "root" | "nopasswd" | "password" | "none";
  isSwarmManager: boolean;
  action: "reboot" | "refuse";
  reason: string | null;
  message: string;
  hint: string | null;
}

export interface MachineRebootPlanData {
  swarmReadable: boolean;
  machines: MachineRebootPlanEntry[];
}

export interface MachineRebootResultEntry {
  machine: string;
  state: MachineRunFinalState;
  rebootState: "reboot-requested" | "back" | "not-back" | "refused" | "failed" | "cancelled";
  code: number;
  reason: string | null;
  message: string;
  hint: string | null;
  runWarning?: string;
}

export interface MachineRemoteInitPlanData {
  machine: string;
  address: string;
  sshUser: string;
  user: string;
  sshKeyPath: string | null;
  publicKey: string | null;
  nopasswd: boolean;
  passwordStdin: boolean;
  reinstall: boolean;
  system: { id: string | null; version: string | null; name: string | null } | null;
  sudo: "root" | "nopasswd" | "password" | "none";
  installedVersion: string | null;
  action: "install" | "refuse";
  reason: string | null;
  message: string;
  hint: string | null;
  steps: string[];
}

export interface MachineRemoteInitResultData {
  machine: string;
  state: MachineRunFinalState;
  code: number;
  remoteData: Record<string, unknown> | null;
  reason: string | null;
  message: string;
  hint: string | null;
  next: string;
  runWarning?: string;
}

export interface MachineInventoryPlanEntry {
  machine: string;
  address: string;
  user: string;
  port: number;
  keyPath: string | null;
  status: "add" | "update" | "unchanged" | "conflict" | "existing-address";
  linkedHost: string;
  message: string;
}

export interface MachineInventoryPlanData {
  project: string;
  environment: string;
  group: string;
  groupMissing: boolean;
  createGroup: boolean;
  updateExisting: boolean;
  withKeyPath: boolean;
  entries: MachineInventoryPlanEntry[];
  changes: unknown[];
  diff: string;
  warnings: string[];
}

export interface MachineInventoryResultData {
  project: string;
  environment: string;
  group: string;
  applied: boolean;
  linked: number;
  warning: string | null;
  entries: MachineInventoryPlanEntry[];
}
