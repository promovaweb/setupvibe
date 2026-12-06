/**
 * Docker reads of the API (spec 0031, FR-005, NFR-001 and NFR-003).
 *
 * The access switch of spec 0030 (`dockerAccessEnabled`) is checked before
 * anything else: with it off every route answers 403 `docker_disabled` and
 * no part of the request opens the socket. With it on, the routes ask the
 * Engine through the client of spec 0029 (5-second limit per call, no
 * retry) and join what the collector already keeps: usage of each running
 * container from the last `container_samples` row and the size of each
 * volume from `size_measurements`. A missing or forbidden socket answers 503
 * `docker_unavailable` with `details.cause` (`ENOENT`, `EACCES` or
 * `unavailable`) and never touches the other routes. The data functions are
 * exported for the MCP tools of spec 0032 and, through `DockerReadRuntime`,
 * for the `docker` commands of spec 0034, which add the short ID, the
 * replicas of each service and the containers that use each image.
 */
import { z } from "zod";
import { latestMeasurements } from "../../db.ts";
import { DockerUnavailable } from "../../sources/docker.ts";
import { apiError } from "../errors.ts";
import type { ApiRoute, ApiRuntime } from "../runtime.ts";

/** What the reads need from the runtime: the API passes its own, the docker commands a local one. */
export type DockerReadRuntime = Pick<ApiRuntime, "db" | "docker" | "dockerEnabled">;

/** Time limit of each Engine call made by the API. */
export const API_DOCKER_TIMEOUT_MS = 5000;

const iso = (seconds: number | undefined | null) => (typeof seconds === "number" && seconds > 0 ? new Date(seconds * 1000).toISOString() : null);

/** Runs `read` with the access checked first and Engine failures turned into 503. */
async function withDocker<T>(runtime: DockerReadRuntime, read: (get: <R>(path: string) => Promise<R>) => Promise<T>): Promise<T> {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  const client = runtime.docker();
  try {
    return await read((path) => client.get(path, API_DOCKER_TIMEOUT_MS));
  } catch (error) {
    if (error instanceof DockerUnavailable || (error as { name?: string })?.name === "DockerUnavailable") {
      const cause = /\b(ENOENT|EACCES)\b/.exec((error as Error).message)?.[1] ?? (/(No such file|not found|FailedToOpenSocket)/i.test((error as Error).message) ? "ENOENT" : "unavailable");
      throw apiError("docker_unavailable", "Docker is not reachable through its socket.", { cause });
    }
    throw error;
  }
}

/** Last usage of each running container, from the collector. */
function containerUsage(runtime: DockerReadRuntime): Map<string, { cpu: number; mem: number }> {
  const db = runtime.db();
  const last = db.query("SELECT MAX(ts) AS ts FROM container_samples").get() as { ts: number | null };
  const out = new Map<string, { cpu: number; mem: number }>();
  if (last.ts === null) return out;
  for (const row of db.query("SELECT container_id, cpu_pct, mem_used FROM container_samples WHERE ts = ?").all(last.ts) as Array<{ container_id: string; cpu_pct: number; mem_used: number }>) {
    out.set(row.container_id, { cpu: row.cpu_pct, mem: row.mem_used });
  }
  return out;
}

interface EngineInfo {
  Containers?: number;
  ContainersRunning?: number;
  ContainersPaused?: number;
  ContainersStopped?: number;
  Images?: number;
  OperatingSystem?: string;
  Architecture?: string;
  ServerVersion?: string;
  Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean };
}

/** Engine version, counts and the disk use measured by the collector. */
export function dockerInfo(runtime: DockerReadRuntime) {
  return withDocker(runtime, async (get) => {
    const [version, info] = await Promise.all([get<{ Version?: string; ApiVersion?: string }>("/version"), get<EngineInfo>("/info")]);
    const sizes = latestMeasurements(runtime.db()).filter((m) => m.kind.startsWith("docker_"));
    const total = (kind: string) => sizes.filter((m) => m.kind === kind).reduce((sum, m) => sum + m.size_bytes, 0);
    const measured = sizes.reduce((max, m) => Math.max(max, m.measured_at), 0);
    return {
      engine_version: version.Version ?? info.ServerVersion ?? null,
      api_version: version.ApiVersion ?? null,
      os: info.OperatingSystem ?? null,
      architecture: info.Architecture ?? null,
      containers: info.Containers ?? 0,
      running: info.ContainersRunning ?? 0,
      paused: info.ContainersPaused ?? 0,
      stopped: info.ContainersStopped ?? 0,
      images: info.Images ?? 0,
      swarm: info.Swarm?.LocalNodeState ?? "inactive",
      disk: { images_bytes: total("docker_image"), volumes_bytes: total("docker_volume"), build_cache_bytes: total("docker_build_cache"), measured_at: iso(measured) },
    };
  });
}

/** Containers (running only unless `all`), with usage from the collector. */
export function dockerContainers(runtime: DockerReadRuntime, all = true) {
  return withDocker(runtime, async (get) => {
    const list = await get<Array<{ Id: string; Names?: string[]; Image?: string; State?: string; Status?: string; Created?: number; Ports?: Array<{ IP?: string; PrivatePort?: number; PublicPort?: number; Type?: string }> }>>(`/containers/json?all=${all ? 1 : 0}`);
    const usage = containerUsage(runtime);
    return list.map((c) => ({
      id: c.Id,
      short_id: c.Id.slice(0, 12),
      name: (c.Names?.[0] ?? c.Id.slice(0, 12)).replace(/^\//, ""),
      image: c.Image ?? "",
      state: c.State ?? "",
      status: c.Status ?? c.State ?? "",
      ports: (c.Ports ?? []).map((p) => ({ ip: p.IP ?? null, private: p.PrivatePort ?? null, public: p.PublicPort ?? null, type: p.Type ?? "tcp" })),
      cpu_percent: usage.get(c.Id)?.cpu ?? null,
      mem_bytes: usage.get(c.Id)?.mem ?? null,
      created: iso(c.Created),
    }));
  });
}

/** Swarm services; empty outside a Swarm manager. */
export function dockerServices(runtime: DockerReadRuntime) {
  return withDocker(runtime, async (get) => {
    const info = await get<EngineInfo>("/info");
    if (!(info.Swarm?.LocalNodeState === "active" && info.Swarm.ControlAvailable === true)) return [];
    const services = await get<Array<{ ID: string; Spec?: { Name?: string; Mode?: { Replicated?: { Replicas?: number } } & Record<string, unknown>; TaskTemplate?: { ContainerSpec?: { Image?: string } } } }>>("/services");
    // Desired replicas of a replicated service; a global service runs one task per node (null).
    return services.map((s) => ({ id: s.ID, name: s.Spec?.Name ?? s.ID, mode: Object.keys(s.Spec?.Mode ?? {})[0]?.toLowerCase() ?? null, replicas: s.Spec?.Mode?.Replicated?.Replicas ?? null, image: s.Spec?.TaskTemplate?.ContainerSpec?.Image ?? null }));
  });
}

/** Networks with driver, scope and the number of attached containers. */
export function dockerNetworks(runtime: DockerReadRuntime) {
  return withDocker(runtime, async (get) => {
    const networks = await get<Array<{ Id: string; Name?: string; Driver?: string; Scope?: string; Containers?: Record<string, unknown> }>>("/networks");
    return networks.map((n) => ({ id: n.Id, name: n.Name ?? n.Id, driver: n.Driver ?? null, scope: n.Scope ?? null, containers: Object.keys(n.Containers ?? {}).length }));
  });
}

/** Volumes with the last measured size. */
export function dockerVolumes(runtime: DockerReadRuntime) {
  return withDocker(runtime, async (get) => {
    const answer = await get<{ Volumes?: Array<{ Name: string; Driver?: string; Mountpoint?: string }> | null }>("/volumes");
    const sizes = new Map(latestMeasurements(runtime.db()).filter((m) => m.kind === "docker_volume").map((m) => [m.name, m]));
    return (answer.Volumes ?? []).map((v) => {
      const size = sizes.get(v.Name);
      return { name: v.Name, driver: v.Driver ?? null, mountpoint: v.Mountpoint ?? null, size_bytes: size?.size_bytes ?? null, size_measured_at: iso(size?.measured_at) };
    });
  });
}

/** Images with tags and size. */
export function dockerImages(runtime: DockerReadRuntime) {
  return withDocker(runtime, async (get) => {
    const [images, containers] = await Promise.all([
      get<Array<{ Id: string; RepoTags?: string[] | null; Size?: number; Created?: number }>>("/images/json"),
      get<Array<{ ImageID?: string }>>("/containers/json?all=1"),
    ]);
    // Containers (running or not) created from each image: an image in use cannot be removed without force.
    const users = new Map<string, number>();
    for (const c of containers) if (c.ImageID) users.set(c.ImageID, (users.get(c.ImageID) ?? 0) + 1);
    return images.map((i) => ({ id: i.Id, tags: (i.RepoTags ?? []).filter((t) => t !== "<none>:<none>"), size_bytes: i.Size ?? 0, created: iso(i.Created), in_use: users.get(i.Id) ?? 0 }));
  });
}

const list = z.array(z.record(z.string(), z.unknown()));
const errors = [403, 503];

export const dockerRoutes: ApiRoute[] = [
  { method: "GET", path: "/api/v1/docker/info", summary: "Docker Engine version, counts and disk use.", tag: "docker", data: z.record(z.string(), z.unknown()), errors, handler: ({ runtime }) => dockerInfo(runtime) },
  {
    method: "GET",
    path: "/api/v1/docker/containers",
    summary: "Containers with state, ports and the last CPU and memory use.",
    tag: "docker",
    query: z.object({ all: z.enum(["true", "false", "1", "0"]).optional().describe("Include stopped containers; true by default.") }),
    data: list,
    errors,
    handler: ({ runtime, query }) => dockerContainers(runtime, !(query.all === "false" || query.all === "0")),
  },
  { method: "GET", path: "/api/v1/docker/services", summary: "Swarm services (empty outside a Swarm manager).", tag: "docker", data: list, errors, handler: ({ runtime }) => dockerServices(runtime) },
  { method: "GET", path: "/api/v1/docker/networks", summary: "Networks with driver, scope and attached containers.", tag: "docker", data: list, errors, handler: ({ runtime }) => dockerNetworks(runtime) },
  { method: "GET", path: "/api/v1/docker/volumes", summary: "Volumes with the last measured size.", tag: "docker", data: list, errors, handler: ({ runtime }) => dockerVolumes(runtime) },
  { method: "GET", path: "/api/v1/docker/images", summary: "Images with tags and size.", tag: "docker", data: list, errors, handler: ({ runtime }) => dockerImages(runtime) },
];
