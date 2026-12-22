/**
 * Docker source of the service collector (spec 0029, FR-008 and FR-009).
 *
 * Talks to the Docker Engine API through the Unix socket with `fetch` and
 * its `unix` option, without the `docker` CLI. The API version is negotiated
 * once with `GET /version` (minimum 1.43) and every call has a 10-second
 * limit (300 s for `/system/df`). The collector creates the client only when
 * the access returned by `setDockerAccess` is on, so with the access off no
 * part of the process opens the socket.
 *
 * CPU, network and disk rates come from the counters of the previous cycle
 * of each container; the first cycle uses `precpu_stats` when the Engine
 * fills it, and zero otherwise.
 */
import type { ContainerSample, DockerSample, SizeMeasurement } from "../types.ts";

/** Socket of the local Engine. */
export const DEFAULT_DOCKER_SOCKET = "/var/run/docker.sock";

/** Oldest Engine API version the source accepts. */
export const MIN_DOCKER_API = "1.43";

/** Time limit of each Engine call, in milliseconds. */
export const DOCKER_TIMEOUT_MS = 10_000;

/** Time limit of `/system/df`, in milliseconds. */
export const DOCKER_DF_TIMEOUT_MS = 300_000;

/** Time limit of an action (start, stop, restart, remove), in milliseconds; actions are never retried. */
export const DOCKER_ACTION_TIMEOUT_MS = 60_000;

/** Answer of the Engine to an action, whatever its status (spec 0034). */
export interface DockerAnswer {
  status: number;
  /** Parsed JSON body, or null when the body is empty or not JSON. */
  body: unknown;
}

/** The Engine could not be reached or answered something unusable. */
export class DockerUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DockerUnavailable";
  }
}

const versionNumber = (v: string) => v.split(".").map(Number).reduce((acc, n, i) => acc + n / 1000 ** i, 0);

interface Stats {
  cpu_stats?: { cpu_usage?: { total_usage?: number; percpu_usage?: number[] }; system_cpu_usage?: number; online_cpus?: number };
  precpu_stats?: { cpu_usage?: { total_usage?: number }; system_cpu_usage?: number };
  memory_stats?: { usage?: number; limit?: number; stats?: { inactive_file?: number; total_inactive_file?: number; cache?: number } };
  networks?: Record<string, { rx_bytes?: number; tx_bytes?: number }>;
  blkio_stats?: { io_service_bytes_recursive?: Array<{ op?: string; value?: number }> | null };
}

interface Previous {
  at: number;
  cpu: number;
  system: number;
  rx: number;
  tx: number;
  read: number;
  write: number;
}

/** Client of the Engine API on a Unix socket. */
export class DockerClient {
  private version?: string;
  private readonly previous = new Map<string, Previous>();

  constructor(readonly socketPath: string = DEFAULT_DOCKER_SOCKET, private readonly now: () => number = Date.now) {}

  /** One request on the socket; a connection failure or a timeout becomes DockerUnavailable. */
  private async fetchOn(path: string, timeoutMs: number | undefined, init: { method?: string; signal?: AbortSignal; body?: string; headers?: Record<string, string> } = {}): Promise<Response> {
    const timeout = timeoutMs !== undefined ? AbortSignal.timeout(timeoutMs) : undefined;
    const signal = init.signal;
    const combined = signal && timeout ? AbortSignal.any([signal, timeout]) : (signal ?? timeout);
    try {
      return await fetch(`http://docker${path}`, {
        unix: this.socketPath,
        method: init.method ?? "GET",
        ...(init.body !== undefined ? { body: init.body } : {}),
        ...(init.headers ? { headers: init.headers } : {}),
        ...(combined ? { signal: combined } : {}),
      });
    } catch (error) {
      if (timeout?.aborted) throw new DockerUnavailable(`Docker did not answer ${path.split("?")[0]} within ${Math.round((timeoutMs ?? 0) / 1000)} s.`);
      if (signal?.aborted) throw signal.reason instanceof Error ? signal.reason : new Error("aborted");
      const code = (error as { code?: string }).code;
      throw new DockerUnavailable(`Cannot connect to the Docker socket ${this.socketPath}${code ? ` (${code})` : ""}.`);
    }
  }

  private async raw(path: string, timeoutMs: number, signal?: AbortSignal): Promise<unknown> {
    const response = await this.fetchOn(path, timeoutMs, { signal });
    if (!response.ok) throw new DockerUnavailable(`Docker answered ${response.status} to ${path.split("?")[0]}.`);
    try {
      return await response.json();
    } catch {
      throw new DockerUnavailable(`Docker sent an invalid answer to ${path.split("?")[0]}.`);
    }
  }

  /** Negotiates the API version once; refuses an Engine older than 1.43. */
  async negotiate(): Promise<string> {
    if (this.version) return this.version;
    const info = (await this.raw("/version", DOCKER_TIMEOUT_MS)) as { ApiVersion?: string };
    const api = info.ApiVersion;
    if (!api || !/^\d+\.\d+$/.test(api)) throw new DockerUnavailable("Docker did not report its API version.");
    if (versionNumber(api) < versionNumber(MIN_DOCKER_API)) throw new DockerUnavailable(`Docker API too old (${api}; SetupVibe needs ${MIN_DOCKER_API} or later).`);
    this.version = versionNumber(api) > versionNumber("1.47") ? "1.47" : api;
    return this.version;
  }

  /** GET on the negotiated API version. */
  async get<T>(path: string, timeoutMs = DOCKER_TIMEOUT_MS, signal?: AbortSignal): Promise<T> {
    const version = await this.negotiate();
    return (await this.raw(`/v${version}${path}`, timeoutMs, signal)) as T;
  }

  /**
   * Any method on the negotiated API version, returning the status and body
   * instead of throwing on an Engine error, so the caller can pass the
   * Engine message on (spec 0034: actions, 60 s, no retry).
   */
  async send(method: "GET" | "POST" | "DELETE", path: string, timeoutMs = DOCKER_ACTION_TIMEOUT_MS, body?: unknown): Promise<DockerAnswer> {
    const version = await this.negotiate();
    const init = body !== undefined
      ? { method, body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }
      : { method };
    const response = await this.fetchOn(`/v${version}${path}`, timeoutMs, init);
    const text = await response.text().catch(() => "");
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    return { status: response.status, body: parsed };
  }

  /**
   * Opens a streaming GET on the negotiated API version without a short
   * timeout, aborted when `signal` aborts (spec 0087: live container and
   * service logs).
   */
  async stream(path: string, signal?: AbortSignal): Promise<Response> {
    const version = await this.negotiate();
    return this.fetchOn(`/v${version}${path}`, undefined, { method: "GET", signal });
  }

  /** Totals and usage of each running container, for one cycle. */
  async collect(): Promise<{ docker: Omit<DockerSample, "ts">; containers: Array<Omit<ContainerSample, "ts">> }> {
    const info = await this.get<{ Containers?: number; ContainersRunning?: number; ContainersPaused?: number; ContainersStopped?: number; Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } }>("/info");
    const [list, networks, volumes, images] = await Promise.all([
      this.get<Array<{ Id: string; Names?: string[]; Image?: string; State?: string }>>("/containers/json?all=1"),
      this.get<unknown[]>("/networks"),
      this.get<{ Volumes?: unknown[] | null }>("/volumes"),
      this.get<unknown[]>("/images/json"),
    ]);
    const swarmManager = info.Swarm?.LocalNodeState === "active" && info.Swarm.ControlAvailable === true;
    const services = swarmManager ? (await this.get<unknown[]>("/services")).length : 0;
    const running = list.filter((c) => c.State === "running");
    const containers = await Promise.all(running.map(async (c) => this.usage(c.Id, (c.Names?.[0] ?? c.Id.slice(0, 12)).replace(/^\//, ""), c.Image ?? "", c.State ?? "running")));
    const alive = new Set(running.map((c) => c.Id));
    for (const id of this.previous.keys()) if (!alive.has(id)) this.previous.delete(id);
    return {
      docker: {
        containers: info.Containers ?? list.length,
        running: info.ContainersRunning ?? running.length,
        paused: info.ContainersPaused ?? 0,
        stopped: info.ContainersStopped ?? 0,
        images: Array.isArray(images) ? images.length : 0,
        volumes: volumes.Volumes?.length ?? 0,
        networks: Array.isArray(networks) ? networks.length : 0,
        services,
      },
      containers,
    };
  }

  private async usage(id: string, name: string, image: string, state: string): Promise<Omit<ContainerSample, "ts">> {
    const stats = await this.get<Stats>(`/containers/${encodeURIComponent(id)}/stats?stream=false&one-shot=true`);
    const at = this.now();
    const cpu = stats.cpu_stats?.cpu_usage?.total_usage ?? 0;
    const system = stats.cpu_stats?.system_cpu_usage ?? 0;
    const online = stats.cpu_stats?.online_cpus || stats.cpu_stats?.cpu_usage?.percpu_usage?.length || 1;
    let rx = 0;
    let tx = 0;
    for (const n of Object.values(stats.networks ?? {})) {
      rx += n.rx_bytes ?? 0;
      tx += n.tx_bytes ?? 0;
    }
    let read = 0;
    let write = 0;
    for (const entry of stats.blkio_stats?.io_service_bytes_recursive ?? []) {
      if (entry.op?.toLowerCase() === "read") read += entry.value ?? 0;
      if (entry.op?.toLowerCase() === "write") write += entry.value ?? 0;
    }
    const pre = stats.precpu_stats;
    const prev = this.previous.get(id) ?? (pre?.system_cpu_usage ? { at: 0, cpu: pre.cpu_usage?.total_usage ?? 0, system: pre.system_cpu_usage, rx, tx, read, write } : undefined);
    this.previous.set(id, { at, cpu, system, rx, tx, read, write });
    const seconds = prev && prev.at ? Math.max(0.001, (at - prev.at) / 1000) : 0;
    const rate = (now: number, then: number | undefined) => (seconds && then !== undefined && now >= then ? (now - then) / seconds : 0);
    const cpuDelta = prev ? cpu - prev.cpu : 0;
    const systemDelta = prev ? system - prev.system : 0;
    const memory = stats.memory_stats ?? {};
    const inactive = memory.stats?.inactive_file ?? memory.stats?.total_inactive_file ?? memory.stats?.cache ?? 0;
    return {
      container_id: id,
      name,
      image,
      state,
      cpu_pct: cpuDelta > 0 && systemDelta > 0 ? (cpuDelta / systemDelta) * online * 100 : 0,
      mem_used: Math.max(0, (memory.usage ?? 0) - inactive),
      mem_limit: memory.limit ?? 0,
      net_rx_bps: rate(rx, prev?.rx),
      net_tx_bps: rate(tx, prev?.tx),
      blk_read_bps: rate(read, prev?.read),
      blk_write_bps: rate(write, prev?.write),
    };
  }

  /** Sizes of volumes, images and build cache from `/system/df`, for the 10-minute round. */
  async diskUsage(measuredAt: number, signal?: AbortSignal): Promise<SizeMeasurement[]> {
    const started = this.now();
    const df = await this.get<{
      Volumes?: Array<{ Name: string; Mountpoint?: string; UsageData?: { Size?: number } | null }> | null;
      Images?: Array<{ Id: string; RepoTags?: string[] | null; Size?: number }> | null;
      BuildCache?: Array<{ Size?: number }> | null;
    }>("/system/df", DOCKER_DF_TIMEOUT_MS, signal);
    const duration = Math.max(0, this.now() - started);
    const rows: SizeMeasurement[] = [];
    for (const v of df.Volumes ?? []) {
      const size = v.UsageData?.Size ?? -1;
      if (size >= 0) rows.push({ measured_at: measuredAt, kind: "docker_volume", name: v.Name, path: v.Mountpoint ?? null, size_bytes: size, duration_ms: duration });
    }
    for (const i of df.Images ?? []) {
      const tag = i.RepoTags?.find((t) => t !== "<none>:<none>") ?? i.Id;
      rows.push({ measured_at: measuredAt, kind: "docker_image", name: tag, path: null, size_bytes: i.Size ?? 0, duration_ms: duration });
    }
    const cache = (df.BuildCache ?? []).reduce((sum, c) => sum + (c.Size ?? 0), 0);
    rows.push({ measured_at: measuredAt, kind: "docker_build_cache", name: "build-cache", path: null, size_bytes: cache, duration_ms: duration });
    return rows;
  }
}
