/**
 * Row types of the service database (spec 0029, section 9).
 *
 * Series rows carry `ts` in Unix seconds aligned to the minute. Rates are
 * per second and sizes are in bytes. No table stores a password, key, hash or
 * token.
 */

/** One row of `samples`: CPU, load, memory, swap and uptime of the machine. */
export interface SystemSample {
  ts: number;
  /** CPU use from 0 to 100. */
  cpu_pct: number;
  load1: number;
  load5: number;
  load15: number;
  mem_used: number;
  mem_total: number;
  swap_used: number;
  swap_total: number;
  uptime_sec: number;
}

/** One row of `disk_samples`: one real mount point. */
export interface DiskSample {
  ts: number;
  mount: string;
  device: string;
  fs_type: string;
  size_bytes: number;
  used_bytes: number;
  avail_bytes: number;
  /** Bytes read per second on the device that holds the mount. */
  read_bps: number;
  write_bps: number;
}

/** One row of `net_samples`: one interface, without loopback and container interfaces. */
export interface NetSample {
  ts: number;
  iface: string;
  rx_bps: number;
  tx_bps: number;
  rx_total: number;
  tx_total: number;
}

/** One row of `docker_samples`: totals of the Engine. */
export interface DockerSample {
  ts: number;
  containers: number;
  running: number;
  paused: number;
  stopped: number;
  images: number;
  volumes: number;
  networks: number;
  services: number;
}

/** One row of `container_samples`: one running container. */
export interface ContainerSample {
  ts: number;
  container_id: string;
  name: string;
  image: string;
  state: string;
  cpu_pct: number;
  mem_used: number;
  mem_limit: number;
  net_rx_bps: number;
  net_tx_bps: number;
  blk_read_bps: number;
  blk_write_bps: number;
}

/** Kinds of `size_measurements`. */
export const MEASUREMENT_KINDS = ["docker_volume", "docker_image", "docker_build_cache", "directory"] as const;
export type MeasurementKind = (typeof MEASUREMENT_KINDS)[number];

/** One row of `size_measurements`: an expensive size read every 10 minutes. */
export interface SizeMeasurement {
  id?: number;
  measured_at: number;
  kind: MeasurementKind;
  name: string;
  path: string | null;
  size_bytes: number;
  duration_ms: number;
}

/** Sources of the collector. */
export const SOURCES = ["system", "docker", "sizes", "database"] as const;
export type SourceName = (typeof SOURCES)[number];

/** States of a source. */
export const SOURCE_STATUSES = ["ok", "unavailable", "disabled", "error"] as const;
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

/** One row of `collector_events`: a state transition of a source. */
export interface CollectorEvent {
  id?: number;
  ts: number;
  source: SourceName;
  status: SourceStatus;
  /** Already filtered by maskSecrets. */
  message: string;
}

/** Current state of one source, as `sourceStates()` and `service status` report it. */
export interface SourceState {
  status: SourceStatus | "unknown";
  message?: string;
  /** Unix seconds of the last transition. */
  since?: number;
}

/** Everything one 60-second cycle writes, as `insertCycle` takes it and `onCycle` hands it out. */
export interface CycleData {
  ts: number;
  system: Omit<SystemSample, "ts">;
  disks: Array<Omit<DiskSample, "ts">>;
  net: Array<Omit<NetSample, "ts">>;
  docker?: Omit<DockerSample, "ts">;
  containers?: Array<Omit<ContainerSample, "ts">>;
}
