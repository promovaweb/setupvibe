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
 *
 * The Swarm resources of spec 0114 (FR-008) read nodes, joining, networks,
 * volumes, secrets and configs through the same functions as the commands.
 * Outside a Swarm manager they answer 200 with `available: false`, the reason
 * and the managers; an Engine that fails or does not answer is 502
 * `docker_error` with `details.cause` (`engine_error` or `timeout`). The
 * value of a secret and the content of a config go only through POST
 * `/docker/secrets` and `/docker/configs`, from a signed-in session, to the
 * stdin of the registered command: they are not stored, logged or answered.
 */
import { z } from "zod";
import { lastEnvelope } from "../../../core/cli/envelope.ts";
import { latestMeasurements } from "../../db.ts";
import { readJson } from "../../router.ts";
import { DockerUnavailable } from "../../sources/docker.ts";
import { ApiError, apiError } from "../errors.ts";
import type { ApiRoute, ApiRuntime } from "../runtime.ts";
import { clampTail, DockerLogsError, MAX_LOG_TAIL, openDockerLogStream, readDockerLogs, type LogTargetKind } from "../../../docker/logs.ts";
import { DockerStackError, getStackDetail, listStacks, readStackSourceFile, validateStackName, validateStackYamlSize } from "../../../docker/stacks.ts";
import { findStackCandidates } from "../../../docker/stack-sources.ts";
import { buildStackGraph } from "../../../docker/stack-graph.ts";
import { manifest } from "../../../core/app/manifest.ts";
import { DockerSwarmError, getNodeDetail, getSwarmJoinInfo, listNodes } from "../../../docker/nodes.ts";
import { getConfigDetail, getNetworkDetail, getSecretDetail, getVolumeDetail, listConfigs, listSecrets, MAX_SWARM_OBJECT_BYTES, validateLabelsRecord, validateSwarmObjectName } from "../../../docker/swarm-objects.ts";
import { Answer, type ApiInput } from "../runtime.ts";
import type { LogStreamKind } from "../../../docker/logs.ts";
import { DockerLogHistoryError, iterateLogHistoryExport, listLogHistorySources, MAX_HISTORY_READ_LIMIT, parseTimeBound, readLogHistory, SENSITIVE_DATA_WARNING, showLogHistorySource, validateDay, validateKind, validateStream } from "../../../docker/log-history.ts";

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

/** Maximum open SSE log streams allowed at the same time per session or key. */
export const MAX_LOG_STREAMS_PER_SESSION = 4;

const activeLogStreams = new Map<string, number>();

function sessionStreamKey(principal: unknown, ip: string): string {
  const p = principal as { kind?: string; sessionId?: number; prefix?: string } | undefined;
  if (p?.kind === "session" && p.sessionId !== undefined) return `session:${p.sessionId}`;
  if (p?.kind === "key" && p.prefix) return `key:${p.prefix}`;
  return `ip:${ip}`;
}

function asLogsApiError(error: unknown): never {
  if (error instanceof DockerLogsError) {
    if (error.code === "invalid_since") throw apiError("usage", error.message, { field: "since" });
    if (error.code === "not_found") throw apiError("not_found", error.message);
    if (error.code === "swarm_inactive") throw new ApiError("swarm_inactive", error.message, undefined, {}, 409);
    throw new ApiError("docker_error", error.message, undefined, {}, 502);
  }
  if (error instanceof DockerUnavailable || (error as { name?: string })?.name === "DockerUnavailable") {
    const cause = /\b(ENOENT|EACCES)\b/.exec((error as Error).message)?.[1] ?? (/(No such file|not found|FailedToOpenSocket)/i.test((error as Error).message) ? "ENOENT" : "unavailable");
    throw apiError("docker_unavailable", "Docker is not reachable through its socket.", { cause });
  }
  throw error;
}

const logsQuery = z.object({
  kind: z.enum(["container", "service"]).describe("Target kind: container or service."),
  ref: z.string().min(1).describe("Container or service id or name."),
  tail: z.string().regex(/^\d+$/).optional().describe("Trailing lines to return (default 200, max 5000)."),
  since: z.string().min(1).optional().describe("Relative duration (10m, 1h), Unix timestamp or ISO 8601 date."),
  timestamps: z.enum(["true", "false", "1", "0"]).optional().describe("Include line timestamps; true by default."),
});

const logLineSchema = z.object({
  ts: z.string().nullable(),
  stream: z.enum(["stdout", "stderr", "tty"]),
  line: z.string(),
  truncated: z.boolean().optional(),
  task: z.string().optional(),
  node: z.string().optional(),
});

const logsDataSchema = z.object({
  lines: z.array(logLineSchema),
  truncated: z.boolean(),
});

function parseLogQueryOptions(query: Record<string, unknown>) {
  const kind = query.kind as LogTargetKind;
  const ref = String(query.ref);
  const rawTail = query.tail !== undefined ? Number(query.tail) : undefined;
  const tail = rawTail !== undefined ? clampTail(rawTail, MAX_LOG_TAIL) : undefined;
  const since = typeof query.since === "string" ? query.since : undefined;
  const timestamps = !(query.timestamps === "false" || query.timestamps === "0");
  return { kind, ref, tail, since, timestamps };
}

/** Trailing logs of a container or Swarm service (one-shot snapshot). */
export async function dockerLogsSnapshot(runtime: DockerReadRuntime, query: Record<string, unknown>) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  const { kind, ref, tail, since, timestamps } = parseLogQueryOptions(query);
  try {
    return await readDockerLogs(runtime.docker(), kind, ref, { tail, since, timestamps });
  } catch (error) {
    asLogsApiError(error);
  }
}

function asStackApiError(error: unknown): never {
  if (error instanceof DockerStackError) {
    if (
      error.code === "invalid_name" ||
      error.code === "yaml_too_large" ||
      error.code === "no_file" ||
      error.code === "unmanaged" ||
      error.code === "adopt_rejected" ||
      error.code === "permission_denied"
    ) {
      throw new ApiError(error.code, error.message, error.details, {}, error.status === 409 ? 409 : 400);
    }
    if (error.code === "not_found" || error.code === "source_missing") {
      throw new ApiError(error.code === "source_missing" ? "source_missing" : "not_found", error.message, error.details, {}, 404);
    }
    if (error.code === "swarm_inactive" || error.code === "conflict") {
      throw new ApiError(error.code, error.message, error.details, {}, 409);
    }
    if (error.code === "invalid_yaml") throw new ApiError("invalid_yaml", error.message, error.details, {}, 422);
    throw new ApiError(error.code, error.message, error.details, {}, 502);
  }
  if (error instanceof DockerUnavailable || (error as { name?: string })?.name === "DockerUnavailable") {
    const cause = /\b(ENOENT|EACCES)\b/.exec((error as Error).message)?.[1] ?? (/(No such file|not found|FailedToOpenSocket)/i.test((error as Error).message) ? "ENOENT" : "unavailable");
    throw apiError("docker_unavailable", "Docker is not reachable through its socket.", { cause });
  }
  throw error;
}

/** Swarm stacks merged with managed_stacks (spec 0089, API-001). */
export async function dockerStacks(runtime: DockerReadRuntime) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return await listStacks(runtime.docker(), { db: runtime.db() });
  } catch (error) {
    asStackApiError(error);
  }
}

/** Candidate Compose source files for Swarm stacks (spec 0089, API-002). */
export async function dockerStackCandidates(runtime: DockerReadRuntime, name?: string) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return await findStackCandidates(runtime.docker(), { ...(name ? { name } : {}), db: runtime.db() });
  } catch (error) {
    asStackApiError(error);
  }
}

/** Full detail of one Swarm stack (spec 0088 + 0089). */
export async function dockerStackDetail(runtime: DockerReadRuntime, name: string) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return await getStackDetail(runtime.docker(), name, { db: runtime.db() });
  } catch (error) {
    asStackApiError(error);
  }
}

/** Visual graph and file-vs-Swarm diff of one Swarm stack (spec 0089, API-003). */
export async function dockerStackGraph(runtime: DockerReadRuntime, name: string) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return await buildStackGraph(runtime.docker(), name, { db: runtime.db() });
  } catch (error) {
    asStackApiError(error);
  }
}

/** Source YAML file content and sha256 of one managed stack (spec 0089, API-004). */
export async function dockerStackSource(runtime: DockerReadRuntime, name: string) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return readStackSourceFile(name, { db: runtime.db() });
  } catch (error) {
    asStackApiError(error);
  }
}

const stackFilePutBody = z.object({
  yaml: z.string().describe("Compose YAML content (at most 512 KiB)."),
  baseSha256: z.string().optional().describe("Expected SHA-256 of the current source file (required for managed stacks)."),
  dryRun: z.boolean().optional().describe("When true, validate with docker stack config without saving."),
});

/** Swarm errors that are a wrong request (spec 0114, AC-021). */
const SWARM_USAGE = new Set(["invalid_value", "invalid_label", "ambiguous_ref", "payload_too_large", "payload_empty"]);

/**
 * Turns a failure of a Swarm read into the answer of the API. Outside a Swarm
 * manager the read is not an error: it answers `available: false`.
 */
function swarmRead(error: unknown): Record<string, unknown> {
  if (error instanceof DockerSwarmError) {
    if (error.code === "swarm_worker" || error.code === "swarm_inactive") {
      return { available: false, swarm_state: (error.details?.swarm_state as string | undefined) ?? (error.code === "swarm_worker" ? "worker" : "inactive"), reason: error.message, managers: (error.details?.managers as string[] | undefined) ?? [] };
    }
    if (error.code === "not_found") throw apiError("not_found", error.message);
    if (SWARM_USAGE.has(error.code)) throw apiError("usage", error.message);
    throw new ApiError("docker_error", error.message, { cause: "engine_error" }, {}, 502);
  }
  if (error instanceof DockerUnavailable || (error as { name?: string })?.name === "DockerUnavailable") {
    const message = (error as Error).message;
    // The socket answered and then did not, or answered something else: the Engine failed, not the access.
    if (/did not answer|invalid answer|answered \d+/.test(message)) throw new ApiError("docker_error", message, { cause: /did not answer/.test(message) ? "timeout" : "engine_error" }, {}, 502);
    const cause = /\b(ENOENT|EACCES)\b/.exec(message)?.[1] ?? (/(No such file|not found|FailedToOpenSocket)/i.test(message) ? "ENOENT" : "unavailable");
    throw apiError("docker_unavailable", "Docker is not reachable through its socket.", { cause });
  }
  throw error;
}

/** Runs one Swarm read with the access checked first (spec 0114, FR-008). */
async function withSwarm(runtime: DockerReadRuntime, read: (client: ReturnType<DockerReadRuntime["docker"]>) => Promise<unknown>): Promise<unknown> {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  try {
    return await read(runtime.docker());
  } catch (error) {
    return swarmRead(error);
  }
}

/** Nodes of the Swarm with quorum (`docker nodes --json`). */
export const dockerSwarmNodes = (runtime: ApiRuntime) => withSwarm(runtime, (client) => listNodes(client, manifest.bin, runtime.edition));
/** One node with labels, quorum and active tasks (`docker node show --json`). */
export const dockerSwarmNode = (runtime: ApiRuntime, ref: string) => withSwarm(runtime, (client) => getNodeDetail(client, ref, manifest.bin, runtime.edition));
/** How a machine joins the Swarm, never the token (`docker swarm join --json`). */
export function dockerSwarmJoin(runtime: ApiRuntime, role: string) {
  if (role !== "worker" && role !== "manager") throw apiError("usage", "The role is worker or manager.", { field: "role" });
  return withSwarm(runtime, (client) => getSwarmJoinInfo(client, role, manifest.bin, runtime.edition));
}
/** One network with subnets, containers and services (`docker network show --json`). */
export const dockerNetworkDetail = (runtime: ApiRuntime, ref: string) => withSwarm(runtime, (client) => getNetworkDetail(client, ref));
/** One volume with the measured size and its containers (`docker volume show --json`). */
export const dockerVolumeDetail = (runtime: ApiRuntime, name: string) => withSwarm(runtime, (client) => getVolumeDetail(client, name, runtime.db()));
/** Secrets of the Swarm, never a value (`docker secrets --json`). */
export const dockerSwarmSecrets = (runtime: ApiRuntime) => withSwarm(runtime, (client) => listSecrets(client, manifest.bin, runtime.edition));
/** One secret and the services that use it (`docker secret show --json`). */
export const dockerSwarmSecret = (runtime: ApiRuntime, ref: string) => withSwarm(runtime, (client) => getSecretDetail(client, ref));
/** Configs of the Swarm (`docker configs --json`). */
export const dockerSwarmConfigs = (runtime: ApiRuntime) => withSwarm(runtime, (client) => listConfigs(client, manifest.bin, runtime.edition));
/** One config, with its content unless `content` is false (`docker config show --json`). */
export const dockerSwarmConfig = (runtime: ApiRuntime, ref: string, content: boolean) => withSwarm(runtime, (client) => getConfigDetail(client, ref, { includeContent: content }));

const swarmLabels = z.record(z.string(), z.string()).optional().describe("Labels as key and value.");
const secretBody = z.object({
  name: z.string().describe("Secret name: 1 to 64 letters, digits, _, . or -."),
  value: z.string().describe("Value of the secret (1 byte to 500 KiB). It goes to the stdin of the command and is never stored, logged or answered."),
  labels: swarmLabels,
  dry_run: z.boolean().optional().describe("When true, check and answer the plan without creating."),
}).strict();
const configBody = z.object({
  name: z.string().describe("Config name: 1 to 64 letters, digits, _, . or -."),
  content: z.string().describe("Content of the config (1 byte to 500 KiB). It goes to the stdin of the command and is never stored or logged."),
  labels: swarmLabels,
  dry_run: z.boolean().optional().describe("When true, check and answer the plan without creating."),
}).strict();

/**
 * Creates a secret or a config through the registered command, with the value
 * on its stdin (spec 0114, AC-020 and NFR-003). Only a signed-in session; no
 * refusal repeats the value.
 */
async function createSwarmObject(kind: "secret" | "config", { ctx, runtime }: ApiInput) {
  if ((ctx.principal as { kind?: string } | undefined)?.kind !== "session") {
    throw new ApiError("session_required", `The ${kind === "secret" ? "value of a secret" : "content of a config"} is accepted only from a signed-in session, not with the API key.`, undefined, {}, 401);
  }
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  const field = kind === "secret" ? "value" : "content";
  const parsed = (kind === "secret" ? secretBody : configBody).safeParse(await readJson(ctx.request));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.code === "unrecognized_keys" ? String(issue.keys?.[0] ?? "body") : String(issue?.path[0] ?? "body");
    throw apiError("usage", issue?.code === "unrecognized_keys" ? `The body does not take ${where}.` : `Invalid request body: ${where}.`, { field: where });
  }
  const body = parsed.data as { name: string; labels?: Record<string, string>; dry_run?: boolean } & Record<string, unknown>;
  const payload = String(body[field]);
  try {
    validateSwarmObjectName(body.name, kind);
    validateLabelsRecord(body.labels ?? {});
  } catch (error) {
    throw apiError("usage", (error as Error).message, { field: error instanceof DockerSwarmError && error.code === "invalid_label" ? "labels" : "name" });
  }
  const size = Buffer.byteLength(payload, "utf8");
  if (size < 1) throw apiError("usage", `The ${field} is empty.`, { field });
  if (size > MAX_SWARM_OBJECT_BYTES) throw apiError("usage", `The ${field} has ${size} bytes, more than the 500 KiB (${MAX_SWARM_OBJECT_BYTES} bytes) of a Docker Swarm ${kind}.`, { field, size_bytes: size, max_bytes: MAX_SWARM_OBJECT_BYTES });
  const argv = [
    runtime.edition, "docker", kind, "create", body.name,
    // "-" alone reads as an option to the parser: the stdin goes as --file=-.
    "--file=-",
    ...Object.entries(body.labels ?? {}).flatMap(([key, value]) => ["--label", `${key}=${value}`]),
    "--yes",
    ...(body.dry_run ? ["--dry-run"] : []),
    "--json",
  ];
  const result = await runtime.executor(argv, () => {}, payload).done;
  const envelope = lastEnvelope(result.stdout);
  if (result.exitCode === 0 && envelope?.ok) return new Answer(body.dry_run ? 200 : 201, envelope.data);
  const errObj = (envelope?.error && typeof envelope.error === "object" ? envelope.error : undefined) as { message?: string; code?: string; details?: Record<string, unknown> } | undefined;
  const message = (errObj?.message ?? `docker ${kind} create failed with exit ${result.exitCode}.`).split(payload).join("[value]");
  const code = typeof errObj?.details?.code === "string" ? errObj.details.code : undefined;
  if (code === "already_exists") throw new ApiError("already_exists", message, undefined, {}, 409);
  if (code === "swarm_worker" || code === "swarm_inactive") throw new ApiError(code, message, undefined, {}, 409);
  if (code && SWARM_USAGE.has(code)) throw apiError("usage", message);
  if (result.exitCode === 7) throw apiError("docker_disabled", message);
  throw new ApiError("cli_error", message, code ? { code } : undefined, {}, 502);
}

/** Turns a failure of the log history into the answer of the API; no message has a line of the history. */
function asHistoryApiError(error: unknown, cursorSent: boolean): never {
  if (error instanceof DockerLogHistoryError) {
    if (error.code === "not_found") throw apiError("not_found", error.message);
    // Every other field was checked before: what the core still refuses is the cursor, said without repeating it.
    if (error.code === "invalid_argument" && cursorSent) throw apiError("invalid_argument", "The cursor is not one this API answered: start again without it.", { field: "cursor" });
    if (error.code === "invalid_argument") throw apiError("invalid_argument", error.message);
    throw new ApiError("history_unreadable", "The saved log history could not be read.", { cause: error.code }, {}, 500);
  }
  throw error;
}

/** Filters of a history read, checked one by one so a refusal names its field (spec 0115, AC-014). */
interface HistoryRequest {
  kind: LogTargetKind;
  ref: string;
  filters: { from?: string; to?: string; day?: string; query?: string; stream?: LogStreamKind };
  limit?: number;
  cursor?: string;
}

const HISTORY_QUERY_MAX = 512;

function historyRequest(runtime: DockerReadRuntime, params: Record<string, string>, query: Record<string, unknown>, paged: boolean): HistoryRequest {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  const field = <T>(name: string, check: () => T): T => {
    try {
      return check();
    } catch (error) {
      if (error instanceof DockerLogHistoryError) throw apiError("invalid_argument", error.message, { field: name });
      throw error;
    }
  };
  const text = (name: string) => (typeof query[name] === "string" && (query[name] as string).trim() ? (query[name] as string).trim() : undefined);
  const kind = field("kind", () => validateKind(params.kind ?? ""));
  const ref = params.ref ?? "";
  const filters: HistoryRequest["filters"] = {};
  const day = text("day");
  if (day) filters.day = field("day", () => validateDay(day));
  const from = text("from");
  const to = text("to");
  const fromTs = from ? field("from", () => parseTimeBound(from)) : undefined;
  const toTs = to ? field("to", () => parseTimeBound(to)) : undefined;
  if (fromTs && toTs && fromTs > toTs) throw apiError("invalid_argument", "The start of the period is after its end.", { field: "from" });
  if (from) filters.from = from;
  if (to) filters.to = to;
  const stream = text("stream");
  if (stream) filters.stream = field("stream", () => validateStream(stream));
  const search = text("query");
  if (search && search.length > HISTORY_QUERY_MAX) throw apiError("invalid_argument", `The text to find has at most ${HISTORY_QUERY_MAX} characters.`, { field: "query" });
  if (search) filters.query = search;
  const out: HistoryRequest = { kind, ref, filters };
  if (paged) {
    const limit = text("limit");
    if (limit !== undefined) {
      const n = /^\d{1,6}$/.test(limit) ? Number(limit) : Number.NaN;
      if (!(n >= 1 && n <= MAX_HISTORY_READ_LIMIT)) throw apiError("invalid_argument", `limit is a whole number from 1 to ${MAX_HISTORY_READ_LIMIT}.`, { field: "limit", max: MAX_HISTORY_READ_LIMIT });
      out.limit = n;
    }
    const cursor = text("cursor");
    if (cursor) {
      if (cursor.length > 256 || !/^[A-Za-z0-9_-]+$/.test(cursor)) throw apiError("invalid_argument", "The cursor is not one this API answered: start again without it.", { field: "cursor" });
      out.cursor = cursor;
    }
  }
  return out;
}

/** Sources with the history on or off, totals and the global cap (`docker logs history sources --json`). */
export function dockerLogHistorySources(runtime: DockerReadRuntime) {
  if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
  return listLogHistorySources(runtime.db());
}

/** One source with its days and gaps (`docker logs history show --json`). */
export function dockerLogHistorySource(runtime: DockerReadRuntime, params: Record<string, string>) {
  const { kind, ref } = historyRequest(runtime, params, {}, false);
  try {
    return showLogHistorySource(runtime.db(), kind, ref);
  } catch (error) {
    asHistoryApiError(error, false);
  }
}

/** One page of saved lines (`docker logs history read --json`). */
export function dockerLogHistoryEntries(runtime: DockerReadRuntime, params: Record<string, string>, query: Record<string, unknown>) {
  const request = historyRequest(runtime, params, query, true);
  try {
    return readLogHistory(runtime.db(), request.kind, request.ref, { ...request.filters, limit: request.limit, cursor: request.cursor });
  } catch (error) {
    asHistoryApiError(error, request.cursor !== undefined);
  }
}

/** A name for `Content-Disposition` with only letters, digits, `.`, `_` and `-`. */
export function historyFileName(kind: string, sourceKey: string, day?: string): string {
  const safe = sourceKey.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/\.{2,}/g, "_").replace(/^[._-]+/, "").slice(0, 80) || "source";
  return `setupvibe-logs-${kind}-${safe}${day ? `-${day}` : ""}.log`;
}

/** Lines handed to the client in one piece of the download. */
const DOWNLOAD_BATCH_LINES = 256;

/**
 * The cut of the history as plain text, one line at a time from the files
 * (spec 0115, FR-006 and NFR-004). The days are read from the database before
 * the first byte, so the stream holds only the file it is reading; it pulls
 * the next piece only when the client takes the last one, and closes the file
 * when the client goes away.
 */
export function dockerLogHistoryDownload(ctx: ApiInput["ctx"], runtime: DockerReadRuntime, params: Record<string, string>, query: Record<string, unknown>): Response {
  const request = historyRequest(runtime, params, query, false);
  let lines: Generator<string>;
  let first: IteratorResult<string>;
  let sourceKey: string;
  try {
    sourceKey = showLogHistorySource(runtime.db(), request.kind, request.ref).source.source_key;
    lines = iterateLogHistoryExport(runtime.db(), request.kind, request.ref, request.filters);
    first = lines.next();
  } catch (error) {
    asHistoryApiError(error, false);
  }
  ctx.server?.timeout(ctx.request, 0);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    lines.return(undefined);
  };
  ctx.request.signal.addEventListener("abort", close, { once: true });
  const encoder = new TextEncoder();
  let pending: IteratorResult<string> | undefined = first;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (closed) return;
      try {
        let piece = "";
        for (let i = 0; i < DOWNLOAD_BATCH_LINES; i++) {
          const next = pending ?? lines.next();
          pending = undefined;
          if (next.done) {
            close();
            break;
          }
          piece += `${next.value}\n`;
        }
        if (piece) controller.enqueue(encoder.encode(piece));
        if (closed) controller.close();
      } catch {
        close();
        controller.error(new Error("The saved log history could not be read."));
      }
    },
    cancel() {
      close();
    },
  }, { highWaterMark: 0 });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${historyFileName(request.kind, sourceKey, request.filters.day)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-SetupVibe-Warning": SENSITIVE_DATA_WARNING,
    },
  });
}

const historyFilters = {
  from: z.string().optional().describe("Start of the period: ISO 8601, Unix seconds or a duration back from now (10m, 2h, 1d)."),
  to: z.string().optional().describe("End of the period, in the same forms as from."),
  day: z.string().optional().describe("One UTC day, YYYY-MM-DD."),
  query: z.string().optional().describe(`Text to find in the line or in the task name, without case (at most ${HISTORY_QUERY_MAX} characters).`),
  stream: z.string().optional().describe("Output: stdout, stderr or tty."),
};
const historyPageQuery = z.object({
  ...historyFilters,
  limit: z.string().optional().describe(`Lines in the page, 1 to ${MAX_HISTORY_READ_LIMIT}; 200 by default.`),
  cursor: z.string().optional().describe("Opaque cursor of the next page, as next_cursor answered it."),
});
const historyErrors = [400, 403, 404, 500];

const swarmRead200 = z.record(z.string(), z.unknown());
const swarmErrors = [400, 403, 404, 502, 503];
const swarmCreateErrors = [400, 401, 403, 409, 502];

const stackErrors = [400, 403, 404, 409, 502, 503];
const stackSaveErrors = [400, 403, 404, 409, 422, 502, 503];

const list = z.array(z.record(z.string(), z.unknown()));
const errors = [403, 503];
const logErrors = [400, 403, 404, 409, 502, 503];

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
  {
    method: "GET",
    path: "/api/v1/docker/stacks",
    summary: "Swarm stacks with service count, replicas, source file metadata and last update.",
    tag: "docker",
    data: list,
    errors: [403, 409, 502, 503],
    handler: ({ runtime }) => dockerStacks(runtime),
  },
  {
    method: "GET",
    path: "/api/v1/docker/stacks/candidates",
    summary: "Discover candidate Compose source files on disk for Swarm stacks.",
    tag: "docker",
    query: z.object({ name: z.string().min(1).optional().describe("Optional stack name to filter.") }),
    data: z.record(z.string(), z.unknown()),
    errors: [400, 403, 409, 502, 503],
    handler: ({ runtime, query }) => dockerStackCandidates(runtime, typeof query.name === "string" ? query.name : undefined),
  },
  {
    method: "GET",
    path: "/api/v1/docker/stacks/:name",
    summary: "Detail of one Swarm stack with services, networks, configs, secrets and registered source file.",
    tag: "docker",
    data: z.record(z.string(), z.unknown()),
    errors: stackErrors,
    handler: ({ runtime, params }) => dockerStackDetail(runtime, params.name ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/docker/stacks/:name/graph",
    summary: "Visual topology graph and file-vs-Swarm diff of one Swarm stack.",
    tag: "docker",
    data: z.record(z.string(), z.unknown()),
    errors: stackErrors,
    handler: ({ runtime, params }) => dockerStackGraph(runtime, params.name ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/docker/stacks/:name/source",
    summary: "Raw Compose source file content and SHA-256 of one managed stack.",
    tag: "docker",
    data: z.record(z.string(), z.unknown()),
    errors: stackErrors,
    handler: ({ runtime, params }) => dockerStackSource(runtime, params.name ?? ""),
  },
  {
    method: "PUT",
    path: "/api/v1/docker/stacks/:name/file",
    summary: "Validate and save the YAML source file of a Swarm stack through `docker stack save`.",
    tag: "docker",
    body: stackFilePutBody,
    data: z.record(z.string(), z.unknown()),
    errors: stackSaveErrors,
    handler: async ({ ctx, runtime, params }) => {
      if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
      const name = params.name ?? "";
      try {
        validateStackName(name);
      } catch (error) {
        asStackApiError(error);
      }
      const raw = await readJson(ctx.request);
      const parsed = stackFilePutBody.safeParse(raw);
      if (!parsed.success) {
        const field = String(parsed.error.issues[0]?.path[0] ?? "yaml");
        throw apiError("usage", `Invalid request body: ${field}.`, { field });
      }
      const { yaml, baseSha256, dryRun } = parsed.data;
      try {
        validateStackYamlSize(yaml);
      } catch (error) {
        asStackApiError(error);
      }
      const argv = [
        runtime.edition, "docker", "stack", "save", name,
        "--file", "-",
        ...(baseSha256 ? ["--base-sha256", baseSha256] : []),
        ...(dryRun ? ["--dry-run"] : []),
        "--json",
      ];
      const handle = runtime.executor(argv, () => {}, yaml);
      const result = await handle.done;
      const envelope = lastEnvelope(result.stdout);
      if (result.exitCode === 0 && envelope?.ok) return envelope.data;
      const errObj = (envelope?.error && typeof envelope.error === "object" ? envelope.error : undefined) as
        | { message?: string; code?: string; details?: Record<string, unknown> }
        | undefined;
      const message = errObj?.message ?? (typeof envelope?.error === "string" ? envelope.error : `docker stack save failed with exit ${result.exitCode}.`);
      const detailCode = typeof errObj?.details?.code === "string" ? errObj.details.code : errObj?.code;
      if (detailCode === "conflict") throw new ApiError("conflict", message, errObj?.details, {}, 409);
      if (detailCode === "source_missing") throw new ApiError("source_missing", message, errObj?.details, {}, 404);
      if (detailCode === "invalid_yaml") throw new ApiError("invalid_yaml", message, errObj?.details, {}, 422);
      if (detailCode === "invalid_name" || detailCode === "yaml_too_large" || detailCode === "unmanaged" || detailCode === "permission_denied") {
        throw new ApiError(detailCode, message, errObj?.details, {}, 400);
      }
      if (detailCode === "docker_disabled" || result.exitCode === 7) throw apiError("docker_disabled", message);
      throw new ApiError("cli_error", message, errObj?.details, {}, 502);
    },
  },
  { method: "GET", path: "/api/v1/docker/nodes", summary: "Swarm nodes with role, availability, state, labels and the quorum of the managers.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime }) => dockerSwarmNodes(runtime) },
  { method: "GET", path: "/api/v1/docker/nodes/:id", summary: "One Swarm node by hostname, full id or unique short id, with labels, quorum and active tasks.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime, params }) => dockerSwarmNode(runtime, params.id ?? "") },
  { method: "GET", path: "/api/v1/docker/swarm/join/:role", summary: "How a new worker or manager joins the Swarm, with the command that shows the token in a terminal; never the token.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime, params }) => dockerSwarmJoin(runtime, params.role ?? "") },
  { method: "GET", path: "/api/v1/docker/networks/:id", summary: "One Docker network with subnets, labels, containers and the services that use it.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime, params }) => dockerNetworkDetail(runtime, params.id ?? "") },
  { method: "GET", path: "/api/v1/docker/volumes/:name", summary: "One Docker volume with the measured size and the containers that use it.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime, params }) => dockerVolumeDetail(runtime, params.name ?? "") },
  { method: "GET", path: "/api/v1/docker/secrets", summary: "Swarm secrets with labels and the count of services that use each one; never a value.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime }) => dockerSwarmSecrets(runtime) },
  { method: "GET", path: "/api/v1/docker/secrets/:id", summary: "One Swarm secret with the services that use it and where; never the value.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime, params }) => dockerSwarmSecret(runtime, params.id ?? "") },
  { method: "GET", path: "/api/v1/docker/configs", summary: "Swarm configs with labels, size and the count of services that use each one.", tag: "docker", data: swarmRead200, errors: swarmErrors, handler: ({ runtime }) => dockerSwarmConfigs(runtime) },
  {
    method: "GET",
    path: "/api/v1/docker/configs/:id",
    summary: "One Swarm config with the services that use it and its content, with the warning that it may be sensitive.",
    tag: "docker",
    query: z.object({ content: z.enum(["true", "false", "1", "0"]).optional().describe("Include the content; true by default.") }),
    data: swarmRead200,
    errors: swarmErrors,
    handler: ({ runtime, params, query }) => dockerSwarmConfig(runtime, params.id ?? "", !(query.content === "false" || query.content === "0")),
  },
  { method: "POST", path: "/api/v1/docker/secrets", summary: "Create a Swarm secret from a signed-in session; the value goes to the stdin of `docker secret create` and nowhere else.", tag: "docker", body: secretBody, success: 201, data: swarmRead200, errors: swarmCreateErrors, handler: (input) => createSwarmObject("secret", input) },
  { method: "POST", path: "/api/v1/docker/configs", summary: "Create a Swarm config from a signed-in session; the content goes to the stdin of `docker config create` and is not stored.", tag: "docker", body: configBody, success: 201, data: swarmRead200, errors: swarmCreateErrors, handler: (input) => createSwarmObject("config", input) },
  // Spec 0115: the local history of the logs. Turning it on and off and clearing it are operations of the catalog.
  { method: "GET", path: "/api/v1/docker/logs/history", summary: "Sources of the local log history with retention, lines, size, the global cap and the warning that logs may hold sensitive data.", tag: "docker", data: swarmRead200, errors: [403, 500], handler: ({ runtime }) => dockerLogHistorySources(runtime) },
  { method: "GET", path: "/api/v1/docker/logs/history/:kind/:ref", summary: "One source of the log history with its days, gaps and the warning.", tag: "docker", data: swarmRead200, errors: historyErrors, handler: ({ runtime, params }) => dockerLogHistorySource(runtime, params) },
  { method: "GET", path: "/api/v1/docker/logs/history/:kind/:ref/entries", summary: "One page of the saved lines of a source, filtered by period, text and output, with the cursor of the next page.", tag: "docker", query: historyPageQuery, data: swarmRead200, errors: historyErrors, handler: ({ runtime, params, query }) => dockerLogHistoryEntries(runtime, params, query) },
  { method: "GET", path: "/api/v1/docker/logs/history/:kind/:ref/download", summary: "The filtered cut of the saved lines as a plain text attachment, sent in pieces.", tag: "docker", query: z.object(historyFilters), raw: "text/plain", errors: historyErrors, handler: ({ ctx, runtime, params, query }) => dockerLogHistoryDownload(ctx, runtime, params, query) },
  {
    method: "GET",
    path: "/api/v1/docker/logs",
    summary: "Trailing logs of a container or Swarm service.",
    tag: "docker",
    query: logsQuery,
    data: logsDataSchema,
    errors: logErrors,
    handler: ({ runtime, query }) => dockerLogsSnapshot(runtime, query),
  },
  {
    method: "GET",
    path: "/api/v1/docker/logs/stream",
    summary: "Live log stream of a container or Swarm service as server-sent events.",
    tag: "docker",
    query: logsQuery,
    raw: "text/event-stream",
    errors: [...logErrors, 429],
    handler: async ({ ctx, runtime, query }) => {
      if (!runtime.dockerEnabled()) throw apiError("docker_disabled", "Docker access is off; turn it on in the service settings.");
      const key = sessionStreamKey(ctx.principal, ctx.ip);
      const current = activeLogStreams.get(key) ?? 0;
      if (current >= MAX_LOG_STREAMS_PER_SESSION) {
        throw new ApiError("too_many_streams", `At most ${MAX_LOG_STREAMS_PER_SESSION} log streams may stay open per session.`, { limit: MAX_LOG_STREAMS_PER_SESSION }, {}, 429);
      }
      activeLogStreams.set(key, current + 1);
      const decrement = () => {
        const count = (activeLogStreams.get(key) ?? 1) - 1;
        if (count <= 0) activeLogStreams.delete(key);
        else activeLogStreams.set(key, count);
      };
      const { kind, ref, tail, since, timestamps } = parseLogQueryOptions(query);
      let opened: Awaited<ReturnType<typeof openDockerLogStream>>;
      try {
        opened = await openDockerLogStream(runtime.docker(), kind, ref, { tail, since, timestamps, signal: ctx.request.signal });
      } catch (error) {
        decrement();
        asLogsApiError(error);
      }
      ctx.server?.timeout(ctx.request, 0);
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        opened.close();
        decrement();
      };
      ctx.request.signal.addEventListener("abort", release, { once: true });
      const encoder = new TextEncoder();
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          let endSent = false;
          const sendEnd = (reason: string) => {
            if (endSent) return;
            endSent = true;
            try {
              controller.enqueue(encoder.encode(`event: end\ndata: ${JSON.stringify({ reason })}\n\n`));
            } catch {
              // Client already disconnected.
            }
          };
          void (async () => {
            try {
              for await (const entry of opened.lines) {
                if (released) break;
                controller.enqueue(encoder.encode(`event: line\ndata: ${JSON.stringify(entry)}\n\n`));
              }
              if (!released) sendEnd("closed");
            } catch {
              if (!released) sendEnd("error");
            } finally {
              release();
              try {
                controller.close();
              } catch {
                // Already closed.
              }
            }
          })();
        },
        cancel() {
          release();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    },
  },
];
