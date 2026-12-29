/**
 * Shared world builder for SetupVibe mockup data modules (spec 0082, T008).
 *
 * Composes deterministic sample data from `web/tests/modules/fixtures.ts` and
 * `@faker-js/faker` seeded with the kit seed. Contains no network calls.
 */
import { faker } from "@faker-js/faker";
import * as sample from "../../web/tests/modules/fixtures.ts";
import type {
  AccountDetails,
  BundlesData,
  DisksData,
  DockerContainer,
  DockerImage,
  DockerNetwork,
  DockerService,
  DockerStack,
  DockerVolume,
  DoctorData,
  ForecastSeries,
  HistoryPoint,
  InventoryData,
  ItemInfo,
  LiveStats,
  LogEvent,
  MachineData,
  MachineImportPreviewData,
  MachineInstallPlanData,
  MachineInventoryPlanData,
  MachineRebootPlanData,
  MachineRemoteInitPlanData,
  MachineRunsData,
  MachineTrustPlanData,
  MachineUpdatePlanData,
  ManagedLocalKeysData,
  ManagedMachinesListData,
  MigrationStatus,
  ModuleEntry,
  NetcheckResult,
  Overview,
  QemuData,
  SessionState,
  SettingsView,
  StatsItems,
  SystemInfo,
  TailscaleCredentialData,
  TailscaleData,
  TailscaleEnrollRecordData,
  TailscaleNetworkData,
  TailscaleNetworkKeyData,
  TailscaleNetworkPolicyData,
  TailscalePanel,
  TailscalePrefs,
  UsersData,
} from "../../web/src/lib/types.ts";

export type MockupVariant = "default" | "empty" | "error";

export interface MockupDataContext {
  params?: Record<string, string>;
  query?: Record<string, string>;
  seed?: number;
  variant?: string;
}

export interface ApiEndpointPreview {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  summary: string;
  tag: string;
}

export interface MockupWorldData {
  screen: string;
  route: string;
  variant: MockupVariant;
  authenticated: boolean;
  edition: string;
  hostname: string;
  session: SessionState;
  system: SystemInfo;
  modules: ModuleEntry[];
  settings: SettingsView;
  stats: LiveStats | null;
  disks: DisksData | null;
  history: HistoryPoint[];
  forecast: ForecastSeries | null;
  statsItems: StatsItems | null;
  overview: Overview | null;
  inventory: InventoryData | null;
  bundles: BundlesData | null;
  items: Record<string, ItemInfo>;
  users: UsersData | null;
  accountDetails: Record<string, AccountDetails>;
  doctor: DoctorData | null;
  logs: { runs: string[]; events: Record<string, LogEvent[]> } | null;
  tailscale: TailscaleData | null;
  tailscalePrefs: TailscalePrefs | null;
  tailscalePanel: TailscalePanel | null;
  tailscaleCredential?: TailscaleCredentialData | null;
  tailscaleNetwork?: TailscaleNetworkData | null;
  tailscaleNetworkPolicy?: TailscaleNetworkPolicyData | null;
  tailscaleNetworkKey?: TailscaleNetworkKeyData | null;
  tailscaleEnrollRecord?: TailscaleEnrollRecordData | null;
  machines?: ManagedMachinesListData | null;
  machinesKeys?: ManagedLocalKeysData | null;
  machinesImport?: Record<string, MachineImportPreviewData> | null;
  machinesTrustPlan?: MachineTrustPlanData | null;
  machinesInstallPlan?: MachineInstallPlanData | null;
  machinesRuns?: MachineRunsData | null;
  machinesUpdatePlan?: MachineUpdatePlanData | null;
  machinesRebootPlan?: MachineRebootPlanData | null;
  machinesRemoteInitPlan?: MachineRemoteInitPlanData | null;
  machinesInventoryPlan?: MachineInventoryPlanData | null;
  netcheck: NetcheckResult | null;
  machine: MachineData | null;
  qemu: QemuData | null;
  migration: MigrationStatus | null;
  docker: {
    containers: DockerContainer[];
    services: DockerService[];
    stacks?: DockerStack[];
    networks: DockerNetwork[];
    volumes: DockerVolume[];
    images: DockerImage[];
  } | null;
  dockerCause?: string;
  errorEndpoints: string[];
  noticeKey?: string;
  setupErrorKey?: string;
  apiEndpoints?: ApiEndpointPreview[];
}

export const DEFAULT_SEED = 20261206;

const BASE_MODULES = ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about"] as const;
const MODULE_API_ROUTES: Record<string, string> = {
  user: "/api/v1/users",
  about: "/api/v1/system",
  docker: "/api/v1/docker/info",
};

export function normalizeVariant(value: string | undefined): MockupVariant {
  if (value === "empty" || value === "error") return value;
  return "default";
}

export function seededFaker(seed = DEFAULT_SEED): typeof faker {
  faker.seed(seed);
  return faker;
}

export function modulesForEdition(edition: string): ModuleEntry[] {
  const ids: string[] = edition === "omarchy" ? [...BASE_MODULES, "qemu", "docker"] : [...BASE_MODULES, "docker"];
  return ids.map((id) => ({
    id,
    title: id,
    route: MODULE_API_ROUTES[id] ?? `/api/v1/${id}`,
  }));
}

export function sampleLiveStats(seed = DEFAULT_SEED): LiveStats {
  const f = seededFaker(seed);
  const cpu = f.number.int({ min: 22, max: 48 });
  return {
    cpu,
    mem: { used: 6 * 1024 ** 3, total: 16 * 1024 ** 3 },
    swap: { used: 512 * 1024 ** 2, total: 2 * 1024 ** 3 },
    load: [0.42, 0.37, 0.31],
    net: [
      {
        name: "eth0",
        rx_per_sec: f.number.int({ min: 1800, max: 6400 }),
        tx_per_sec: f.number.int({ min: 900, max: 3200 }),
        rx_total: 10 * 1024 ** 2,
        tx_total: 5 * 1024 ** 2,
      },
    ],
    disks: [{ name: "nvme0n1", read_per_sec: 4096, write_per_sec: 8192 }],
    measured_at: "2026-12-18T12:00:00.000Z",
  };
}

export function sampleDisks(): DisksData {
  return {
    measured_at: "2026-12-18T12:00:00.000Z",
    disks: [
      {
        mount: "/",
        device: "/dev/nvme0n1p2",
        size: 100 * 1024 ** 3,
        used: 41 * 1024 ** 3,
        available: 59 * 1024 ** 3,
        percent: 41,
      },
    ],
  };
}

export function sampleHistory(seed = DEFAULT_SEED, count = 24): HistoryPoint[] {
  const f = seededFaker(seed + 11);
  const baseMs = Date.parse("2026-12-18T00:00:00.000Z");
  return Array.from({ length: count }, (_, index) => {
    const avg = f.number.float({ min: 18, max: 56, fractionDigits: 1 });
    return {
      at: new Date(baseMs + index * 1800_000).toISOString(),
      avg,
      min: Math.max(4, Number((avg - 4.5).toFixed(1))),
      max: Math.min(95, Number((avg + 5.2).toFixed(1))),
    };
  });
}

export function sampleForecast(metric = "cpu"): ForecastSeries {
  const baseMs = Date.parse("2026-12-18T12:00:00.000Z");
  const points = Array.from({ length: 12 }, (_, index) => {
    const value = 32 + index * 0.8;
    return {
      at: new Date(baseMs + (index + 1) * 4 * 3600_000).toISOString(),
      value: Number(value.toFixed(1)),
      low: Number((value - 4).toFixed(1)),
      high: Number((value + 4).toFixed(1)),
    };
  });
  return {
    metric,
    status: "ok",
    method: "theil_sen_linear",
    horizon_hours: 48,
    available_hours: 168,
    min_hours: 6,
    slope_per_day: 2.1,
    points,
  };
}

export function sampleStatsItems(empty = false): StatsItems {
  const nowIso = "2026-12-18T12:00:00.000Z";
  return {
    docker_enabled: true,
    mounts: empty
      ? []
      : [
          {
            mount: "/",
            device: "/dev/nvme0n1p2",
            fs_type: "ext4",
            size: 100 * 1024 ** 3,
            used: 41 * 1024 ** 3,
            available: 59 * 1024 ** 3,
            percent: 41,
            last_seen: nowIso,
          },
        ],
    interfaces: empty ? [] : [{ iface: "eth0", rx_bps: 2048, tx_bps: 1024, last_seen: nowIso }],
    containers: empty
      ? []
      : [
          {
            name: "postgres",
            image: "postgres:17",
            state: "running",
            cpu_pct: 14.2,
            mem_used: 840_000_000,
            mem_limit: 4_000_000_000,
            last_seen: nowIso,
          },
          {
            name: "redis",
            image: "redis:7",
            state: "running",
            cpu_pct: 4.8,
            mem_used: 224_000_000,
            mem_limit: 1_000_000_000,
            last_seen: nowIso,
          },
        ],
  };
}

export function sampleOverview(): Overview {
  return {
    at: "2026-12-18T12:00:00.000Z",
    next: { key: "overview.nextFix", target: "doctor" },
    cards: [
      {
        module: "inventory",
        number: 1,
        title_key: "tab.inventory",
        state: "error",
        summary: [
          { label: "summary.installed", value: "3" },
          { label: "summary.outdated", value: "1", tone: "warn" },
          { label: "status.failed", value: "1", tone: "error" },
        ],
      },
      {
        module: "doctor",
        number: 3,
        title_key: "tab.doctor",
        state: "warn",
        summary: [
          { label: "doctor.problems", value: "1", tone: "error" },
          { label: "doctor.warnings", value: "2", tone: "warn" },
        ],
      },
      {
        module: "user",
        number: 2,
        title_key: "tab.user",
        state: "ok",
        summary: [
          { label: "users.accounts", value: "2" },
          { label: "users.pending", value: "2", tone: "warn" },
        ],
      },
      {
        module: "tailscale",
        number: 5,
        title_key: "tab.tailscale",
        state: "ok",
        summary: [
          { label: "ts.state", value: "Running", tone: "ok" },
          { label: "ts.peers", value: "3" },
        ],
      },
    ],
  };
}

export const NOTHING_TO_MIGRATE: MigrationStatus = {
  available: false,
  reason: "not-found",
  edition: "server",
  target: "server",
  v1: { found: false, traces: [] },
  files: [],
  moved: { zshrc: [], tmux: [] },
  duplicates: [],
  linuxbrew: false,
  command: "setupvibe server migrate",
};

export function sampleMigration(): MigrationStatus {
  return {
    available: true,
    reason: "available",
    edition: "server",
    target: "server",
    v1: {
      found: true,
      traces: ["~/.zshrc (bloco SetupVibe v1)", "~/.tmux.conf (configuração v1)"],
    },
    files: [
      { id: "zshrc", path: "~/.zshrc", action: "replace", local: "~/.zshrc.local", moved: 2 },
      { id: "tmux", path: "~/.tmux.conf", action: "replace", local: "~/.tmux.conf.local", moved: 1 },
    ],
    moved: {
      zshrc: ["alias k=kubectl", "export GOPATH=$HOME/go"],
      tmux: ["set -g mouse on"],
    },
    duplicates: [
      { id: "node", path: "/usr/local/bin/node", removable: true },
      { id: "go", path: "/usr/local/go/bin/go", removable: false },
    ],
    linuxbrew: false,
    command: "setupvibe server migrate",
  };
}

export function sampleTailscalePanel(): TailscalePanel {
  return {
    enabled: false,
    host: "vps-01.tail1234.ts.net",
    target: "127.0.0.1:7373",
    port: 7373,
    aligned: true,
    impediments: [],
  };
}

export function buildWorld(
  screen: string,
  route: string,
  rawVariant: string | undefined,
  seed = DEFAULT_SEED,
  overrides: Partial<MockupWorldData> = {},
): MockupWorldData {
  const variant = normalizeVariant(rawVariant);
  const edition = overrides.edition ?? "server";
  const f = seededFaker(seed);
  const hostname = overrides.hostname ?? `vps-${f.string.alphanumeric({ length: 2, casing: "lower" })}`;
  const authenticated = overrides.authenticated ?? true;
  const setupRequired = !authenticated && screen === "setup";

  const base: MockupWorldData = {
    screen,
    route,
    variant,
    authenticated,
    edition,
    hostname,
    session: {
      authenticated,
      setupRequired,
      apiEnabled: true,
      dockerEnabled: true,
    },
    system: {
      version: "2.0.0-dev.95",
      edition,
      os: "Debian 13",
      hostname,
      default_edition: edition,
      tui: { theme: "night", language: "pt-BR", palette: "marinho" },
      binary: {
        executable: "/usr/local/bin/setupvibe",
        runtime: "Bun 1.4.5",
        platform: "linux x64",
        data_dir: "/home/luiz/.setupvibe",
      },
      update: {
        current: "2.0.0-dev.95",
        latest: "2.0.0-dev.95",
        updateAvailable: false,
        source: "cache",
      },
    },
    modules: modulesForEdition(edition),
    settings: {
      apiEnabled: true,
      dockerEnabled: true,
      palette: "marinho",
      docker: { socketAccessible: true },
      apiKey: { exists: true, prefix: "svk_3f9a1c7e", createdAt: "2026-12-10T10:00:00.000Z" },
      mcpUrl: { exists: false },
      connection: { secure: true, reason: "loopback" },
    },
    stats: sampleLiveStats(seed),
    disks: sampleDisks(),
    history: sampleHistory(seed),
    forecast: sampleForecast("cpu"),
    statsItems: sampleStatsItems(false),
    overview: sampleOverview(),
    inventory: sample.inventory(),
    bundles: sample.bundles(),
    items: {
      bat: sample.itemInfo("bat"),
      "build-deps": sample.itemInfo("build-deps"),
      php: sample.itemInfo("php"),
      composer: sample.itemInfo("composer"),
    },
    users: sample.users(),
    accountDetails: sample.accountDetails(),
    doctor: sample.doctor(),
    logs: sample.logs(),
    tailscale: sample.tailscale(),
    tailscalePrefs: sample.tailscalePrefs(),
    tailscalePanel: sampleTailscalePanel(),
    netcheck: sample.netcheck(),
    machine: { ...sample.machine(), live: sample.machineLive() },
    qemu: sample.qemu(),
    migration: NOTHING_TO_MIGRATE,
    docker: sample.docker(),
    errorEndpoints: [],
  };

  return { ...base, ...overrides };
}
