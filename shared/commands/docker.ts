/**
 * `docker` commands of the Remote, Server, Linux and Omarchy editions (spec
 * 0034, FR-011 to FR-013).
 *
 * Reads: `docker info`, `containers`, `services`, `networks`, `volumes` and
 * `images` return the columns of the web and TUI modules through the same
 * read functions as the API (`shared/service/api/routes/docker.ts`), over the
 * Engine client of spec 0029 (5 s per read, no `docker` CLI). Container usage
 * and volume sizes come from the service database when it exists; without
 * it they are null ("measuring").
 *
 * Actions: `docker container start|stop|restart|remove <id>`,
 * `docker image remove <ref>`, `docker volume remove <name>` and
 * `docker network remove <id>`. Each one checks that the item exists, shows
 * its plan with `--dry-run`, never forces (an item in use stays and the Engine
 * message comes back with code 5), asks for confirmation before removing
 * (`--yes` in non-interactive runs) and writes start and end events to the
 * run log, as NDJSON on stdout with `--json`, which is what the operations of
 * spec 0031 follow. Actions get 60 s and no retry.
 *
 * Access: when this home has a service account (spec 0030), the switch
 * `docker.enabled` of that account decides; with it off every command exits
 * with 7 before the socket is opened. Without a service account the commands
 * belong to the person at the terminal and only the socket permissions apply.
 * The socket is `/var/run/docker.sock`, or the path of `DOCKER_HOST` when it
 * is a `unix://` address.
 *
 * Exit codes: 5 the Engine refused or did not answer, 6 socket missing or
 * item not found, 7 access off or socket not readable, 2 removal without
 * confirmation, 130 confirmation declined.
 */
import { existsSync, readFileSync } from "node:fs";
import type { Database } from "bun:sqlite";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { EditionId } from "../core/app/edition.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import { openRunLog } from "../state/log.ts";
import { formatBytes } from "../tailscale/status.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { accountExists, getPermissions, hasAuthTables } from "../service/auth/store.ts";
import { DEFAULT_DOCKER_SOCKET, DockerClient } from "../service/sources/docker.ts";
import { dockerContainers, dockerImages, dockerInfo, dockerNetworks, dockerServices, dockerVolumes, type DockerReadRuntime } from "../service/api/routes/docker.ts";
import { DEFAULT_LOG_TAIL, DockerLogsError, MAX_LOG_TAIL, openDockerLogStream, readDockerLogs, type LogLine, type LogTargetKind } from "../docker/logs.ts";
import { deployStack, DockerStackError, getStackDetail, listStacks, planStackDeploy, planStackRemove, removeStack, saveStackFile, type DeployPlan, type RemovePlan } from "../docker/stacks.ts";
import { adoptStack, findStackCandidates, planStackAdopt, planStackRelease, releaseStack, type AdoptPlan, type ReleasePlan } from "../docker/stack-sources.ts";
import { buildStackGraph } from "../docker/stack-graph.ts";
import { dockerNetworkExtraSubcommands, dockerSwarmSubcommands, dockerVolumeExtraSubcommands } from "./docker-swarm.ts";
import { dockerLogHistoryCommand } from "./docker-log-history.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

/** Editions with the Docker commands and module: the same four as the service. */
export const DOCKER_EDITIONS: readonly EditionId[] = Object.freeze(["remote", "server", "linux", "omarchy"]);

/** True when the edition has the `docker` commands and the Docker module of the TUI. */
export function hasDocker(id: EditionId): boolean {
  return DOCKER_EDITIONS.includes(id);
}

/** The five collections, in the order of the tabs of the web and the TUI. */
export const DOCKER_COLLECTIONS = ["containers", "services", "networks", "volumes", "images"] as const;
export type DockerCollection = (typeof DOCKER_COLLECTIONS)[number];

/** Message of every refusal with the access off; the web and the TUI show the same words. */
export const DOCKER_OFF_MESSAGE = "Docker access is off; turn it on in the service settings.";

/** Socket of the Engine: `DOCKER_HOST` when it is a unix:// address, the default socket otherwise. */
export function dockerSocketPath(env: Record<string, string | undefined> = process.env): string {
  const host = env.DOCKER_HOST;
  return host?.startsWith("unix://") ? host.slice("unix://".length) : DEFAULT_DOCKER_SOCKET;
}

/**
 * True when the Docker commands may open the socket. With a service account
 * in this home, its `docker.enabled` decides; an unreadable service database
 * counts as off. Without an account the access is not managed by the service.
 */
export function dockerAccessAllowed(path = serviceDbPath()): boolean {
  if (!existsSync(path)) return true;
  let db: Database | undefined;
  try {
    db = openServiceDb({ path, readonly: true });
    if (!hasAuthTables(db) || !accountExists(db)) return true;
    return getPermissions(db).dockerEnabled;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}

/** Service database for the collector data (usage and sizes); an empty one when the service never ran here. */
function metricsDb(): Database {
  if (existsSync(serviceDbPath())) {
    try {
      return openServiceDb({ readonly: true });
    } catch {
      // Unreadable or newer schema: the reads go on without usage and sizes.
    }
  }
  return openServiceDb({ path: ":memory:" });
}

/** Turns an API refusal of the read functions into the exit code of the command. */
function asAppError(e: unknown): unknown {
  if (e instanceof DockerLogsError) {
    if (e.code === "not_found") return error.notFound(e.message);
    if (e.code === "invalid_since") return error.usage(e.message);
    return error.network(e.message, { code: e.code });
  }
  if (e instanceof DockerStackError) {
    if (e.code === "not_found" || e.code === "source_missing") return error.notFound(e.message, { code: e.code, ...(e.details ?? {}) });
    if (
      e.code === "invalid_name" ||
      e.code === "yaml_too_large" ||
      e.code === "invalid_yaml" ||
      e.code === "no_file" ||
      e.code === "unmanaged" ||
      e.code === "adopt_rejected" ||
      e.code === "conflict" ||
      e.code === "permission_denied"
    ) {
      return error.usage(e.message, { code: e.code, ...(e.details ?? {}) });
    }
    return error.network(e.message, { code: e.code, ...(e.details ?? {}) });
  }
  const code = (e as { code?: string })?.code;
  if (code === "docker_disabled") return error.permission(DOCKER_OFF_MESSAGE);
  if (code === "docker_unavailable") {
    const cause = (e as { details?: { cause?: string } }).details?.cause;
    if (cause === "ENOENT") return error.notFound(`Docker not found on this machine. Install it with ${manifest.bin} ${manifest.edition} install docker.`, { cause });
    if (cause === "EACCES") return error.permission("Cannot open the Docker socket: permission denied. Add the user to the docker group or run as root.", { cause });
    return error.network("Docker did not answer through its socket.", { cause });
  }
  if ((e as { name?: string })?.name === "DockerUnavailable") return error.network((e as Error).message);
  return e;
}

/** Refuses with 7 before anything opens the socket when the access is off. */
function requireAccess(): void {
  if (!dockerAccessAllowed()) throw error.permission(DOCKER_OFF_MESSAGE);
}

/** Runs one read with a local runtime: the access was checked, the client and database are this process's. */
async function withReads<T>(read: (runtime: DockerReadRuntime) => Promise<T>): Promise<T> {
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  let db: Database | undefined;
  const runtime: DockerReadRuntime = { dockerEnabled: () => true, docker: () => client, db: () => (db ??= metricsDb()) };
  try {
    return await read(runtime);
  } catch (e) {
    throw asAppError(e);
  } finally {
    db?.close();
  }
}

/** Rows of one collection, the same data as `docker <collection> --json`; used by the TUI module. */
export async function readDocker(collection: DockerCollection): Promise<Array<Record<string, unknown>>> {
  return (await withReads((runtime) => READERS[collection](runtime))) as Array<Record<string, unknown>>;
}

const READERS: Record<DockerCollection, (runtime: DockerReadRuntime) => Promise<unknown[]>> = {
  containers: (runtime) => dockerContainers(runtime),
  services: (runtime) => dockerServices(runtime),
  networks: (runtime) => dockerNetworks(runtime),
  volumes: (runtime) => dockerVolumes(runtime),
  images: (runtime) => dockerImages(runtime),
};

/** Ports of a container as `8080→80/tcp`. */
export function portText(ports: unknown): string {
  if (!Array.isArray(ports)) return "";
  return ports
    .map((p: { public?: number | null; private?: number | null; type?: string }) => (p.public ? `${p.public}→${p.private}/${p.type ?? "tcp"}` : p.private ? `${p.private}/${p.type ?? "tcp"}` : ""))
    .filter(Boolean)
    .join(", ");
}

/** Plain table: one header and one line per row, columns padded to the widest value. */
function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

const size = (bytes: unknown) => (typeof bytes === "number" ? formatBytes(bytes) : "measuring");
const text = (value: unknown) => (value === null || value === undefined ? "-" : String(value));

const TEXTS: Record<DockerCollection, (rows: Array<Record<string, any>>) => string> = {
  containers: (rows) => table(["ID", "NAME", "IMAGE", "STATE", "STATUS", "PORTS", "CPU", "MEMORY", "CREATED"], rows.map((c) => [c.short_id, c.name, c.image, c.state, c.status, portText(c.ports), typeof c.cpu_percent === "number" ? `${c.cpu_percent.toFixed(1)}%` : "-", typeof c.mem_bytes === "number" ? formatBytes(c.mem_bytes) : "-", text(c.created)])),
  services: (rows) => table(["NAME", "MODE", "REPLICAS", "IMAGE"], rows.map((s) => [s.name, text(s.mode), text(s.replicas), text(s.image)])),
  networks: (rows) => table(["ID", "NAME", "DRIVER", "SCOPE", "CONTAINERS"], rows.map((n) => [String(n.id).slice(0, 12), n.name, text(n.driver), text(n.scope), String(n.containers)])),
  volumes: (rows) => table(["NAME", "DRIVER", "MOUNTPOINT", "SIZE", "MEASURED"], rows.map((v) => [v.name, text(v.driver), text(v.mountpoint), size(v.size_bytes), text(v.size_measured_at)])),
  images: (rows) => table(["ID", "TAGS", "SIZE", "CREATED", "IN USE"], rows.map((i) => [String(i.id).replace(/^sha256:/, "").slice(0, 12), (i.tags as string[]).join(", ") || "<none>", formatBytes(i.size_bytes), text(i.created), String(i.in_use)])),
};

const READ_CODES = [ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

function readCommand(collection: DockerCollection, description: string): Command {
  return {
    name: collection,
    description,
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker ${collection}`, `${manifest.bin} docker ${collection} --json`],
    run: async () => {
      const rows = await readDocker(collection);
      return { data: { [collection]: rows }, text: TEXTS[collection](rows as Array<Record<string, any>>) };
    },
  };
}

/* ---------------------------------------------------------------- Actions */

type Kind = "container" | "image" | "volume" | "network";
type Verb = "start" | "stop" | "restart" | "remove";

const INSPECT: Record<Kind, (ref: string) => string> = {
  container: (ref) => `/containers/${encodeURIComponent(ref)}/json`,
  image: (ref) => `/images/${encodeURIComponent(ref)}/json`,
  volume: (ref) => `/volumes/${encodeURIComponent(ref)}`,
  network: (ref) => `/networks/${encodeURIComponent(ref)}`,
};

const PLAN_TEXT: Record<Verb, string> = { start: "Start", stop: "Stop", restart: "Restart", remove: "Remove" };

/** Message of an Engine refusal, as the Engine wrote it. */
function engineMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.trim() : `Docker answered ${status}.`;
}

/** Looks the item up; a missing item exits with 6. Returns the Engine id and the name to show. */
async function inspect(client: DockerClient, kind: Kind, ref: string): Promise<{ id: string; name: string; state?: string }> {
  const answer = await client.send("GET", INSPECT[kind](ref), 5000);
  if (answer.status === 404) throw error.notFound(`No ${kind} "${ref}" on this Docker.`, { kind, ref });
  if (answer.status >= 400) throw error.network(engineMessage(answer.body, answer.status), { kind, ref, status: answer.status });
  const body = (answer.body ?? {}) as { Id?: string; ID?: string; Name?: string; State?: { Status?: string } };
  const id = body.Id ?? body.ID ?? ref;
  const name = kind === "container" ? (body.Name ?? ref).replace(/^\//, "") : kind === "image" ? ref : (body.Name ?? ref);
  return { id, name, ...(body.State?.Status ? { state: body.State.Status } : {}) };
}

/** Engine request of an action: the path and the method; removals never pass force. */
function actionRequest(kind: Kind, verb: Verb, id: string, ref: string): { method: "POST" | "DELETE"; path: string } {
  if (verb !== "remove") return { method: "POST", path: `/containers/${encodeURIComponent(id)}/${verb}` };
  // An image is removed by the reference given (a tag only untags); the other kinds by their id or name.
  const target = kind === "image" ? ref : id;
  return { method: "DELETE", path: `/${kind}s/${encodeURIComponent(target)}` };
}

async function confirmRemoval(ctx: Context, what: string): Promise<Result | undefined> {
  if (ctx.options["dry-run"] || ctx.options.yes) return undefined;
  if (!ctx.interactive) return { code: ExitCode.USAGE, data: {}, text: "✗ Removal needs confirmation. Pass --yes in non-interactive runs." };
  return (await confirm(`Remove ${what}?`)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
}

/** Runs one action: access, item, plan or confirmation, the request and the events of the run log. */
async function runAction(ctx: Context, kind: Kind, verb: Verb): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage(`Give the ${kind} ${kind === "volume" ? "name" : "id or name"}.`);
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const item = await inspect(client, kind, ref);
    const label = `${kind} ${item.name}${kind === "container" ? ` (${item.id.slice(0, 12)})` : ""}`;
    const steps = [{ id: `docker-${kind}-${verb}`, description: `${PLAN_TEXT[verb]} ${label}${verb === "remove" ? " without force" : ""}` }];
    if (ctx.options["dry-run"]) {
      return { data: { dryRun: true, kind, action: verb, target: item.id, name: item.name, steps }, text: steps.map((s) => `• ${s.description}`).join("\n") };
    }
    if (verb === "remove") {
      const refusal = await confirmRemoval(ctx, label);
      if (refusal) return refusal;
    }
    const log = openRunLog(`docker-${kind}-${verb}`, { json: ctx.json });
    const started = Date.now();
    log.event({ item: item.name, action: `${kind} ${verb}`, status: "start" });
    const request = actionRequest(kind, verb, item.id, ref);
    const answer = await client.send(request.method, request.path);
    // 304: already in the asked state (start of a running container, stop of a stopped one).
    if (answer.status >= 400) {
      const message = engineMessage(answer.body, answer.status);
      log.event({ item: item.name, action: `${kind} ${verb}`, status: "fail", durationMs: Date.now() - started, message });
      if (answer.status === 404) throw error.notFound(message, { kind, ref, status: answer.status });
      throw error.network(message, { kind, ref, status: answer.status });
    }
    log.event({ item: item.name, action: `${kind} ${verb}`, status: "ok", durationMs: Date.now() - started });
    const after = verb === "remove" ? undefined : (await inspect(client, kind, item.id)).state;
    return {
      data: { kind, action: verb, target: item.id, name: item.name, ...(after ? { state: after } : {}), log: log.path },
      text: `✓ ${PLAN_TEXT[verb]} ${label}${after ? `: ${after}` : ""}.`,
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

const YES_OPTION = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." } as const;
const VERSION_OPTION = { name: "--service-version", description: "Expected Swarm service version index from the plan.", argument: { name: "index" } } as const;

interface EngineServiceSpec {
  Name?: string;
  Labels?: Record<string, string>;
  Mode?: { Replicated?: { Replicas?: number }; Global?: Record<string, unknown> } & Record<string, unknown>;
  TaskTemplate?: { ForceUpdate?: number; [key: string]: unknown };
  [key: string]: unknown;
}

interface InspectedService {
  id: string;
  name: string;
  version: number;
  spec: EngineServiceSpec;
  mode: "replicated" | "global" | "unknown";
  replicas: number | null;
  forceUpdate: number;
  stack?: string;
}

/** Verifies this Docker Engine is an active Swarm manager before service mutations. */
async function requireSwarmManager(client: DockerClient): Promise<void> {
  const info = await client.send("GET", "/info", 5000);
  if (info.status >= 400) throw error.network(engineMessage(info.body, info.status), { status: info.status });
  const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
  if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
    throw error.network("Docker Swarm is not active on this machine.", { code: "swarm_inactive" });
  }
}

/** Inspects one Swarm service and returns its spec, version, mode and stack label. */
async function inspectService(client: DockerClient, ref: string): Promise<InspectedService> {
  const answer = await client.send("GET", `/services/${encodeURIComponent(ref)}`, 5000);
  if (answer.status === 404) throw error.notFound(`No service "${ref}" on this Docker.`, { kind: "service", ref });
  if (answer.status >= 400) throw error.network(engineMessage(answer.body, answer.status), { kind: "service", ref, status: answer.status });
  const body = (answer.body ?? {}) as { ID?: string; Version?: { Index?: number }; Spec?: EngineServiceSpec };
  const spec = body.Spec ?? {};
  const id = body.ID ?? ref;
  const name = spec.Name ?? id;
  const version = typeof body.Version?.Index === "number" ? body.Version.Index : 0;
  const mode = spec.Mode?.Replicated ? "replicated" : spec.Mode?.Global ? "global" : "unknown";
  const replicas = typeof spec.Mode?.Replicated?.Replicas === "number" ? spec.Mode.Replicated.Replicas : null;
  const forceUpdate = typeof spec.TaskTemplate?.ForceUpdate === "number" ? spec.TaskTemplate.ForceUpdate : 0;
  const stack = spec.Labels?.["com.docker.stack.namespace"]?.trim() || undefined;
  return { id, name, version, spec, mode, replicas, forceUpdate, stack };
}

function parseVersionOption(raw: string | boolean | undefined, fallback: number): number {
  if (raw === undefined || raw === false) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) throw error.usage(`Invalid --service-version value "${String(raw)}".`);
  return parsed;
}

function serviceUpdateError(answer: { status: number; body: unknown }, ref: string): AppError {
  const message = engineMessage(answer.body, answer.status);
  if (answer.status === 404) return error.notFound(message, { kind: "service", ref, status: answer.status });
  if (answer.status === 409 || /out of sequence/i.test(message)) {
    return error.network(`${message} Read the service again and retry.`, { kind: "service", ref, status: answer.status, conflict: true });
  }
  return error.network(message, { kind: "service", ref, status: answer.status });
}

async function runServiceScale(ctx: Context): Promise<Result> {
  const [ref, rawReplicas] = ctx.args;
  if (!ref || rawReplicas === undefined) throw error.usage("Give the service id or name and the desired replicas (0-100).");
  const replicas = Number(rawReplicas);
  if (!Number.isInteger(replicas) || replicas < 0 || replicas > 100) {
    throw error.usage(`Replicas must be an integer between 0 and 100 (got "${rawReplicas}").`);
  }
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    await requireSwarmManager(client);
    const svc = await inspectService(client, ref);
    if (svc.mode !== "replicated") {
      throw error.usage(`Global service "${svc.name}" does not have replicas and cannot be scaled.`, { kind: "service", ref, mode: svc.mode });
    }
    const version = parseVersionOption(ctx.options["service-version"], svc.version);
    const steps = [{ id: "docker-service-scale", description: `Scale service ${svc.name} from ${svc.replicas ?? 0} to ${replicas} replicas (version ${version})` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "service", action: "scale", target: svc.id, name: svc.name, version, from: svc.replicas, to: replicas, steps },
        text: steps.map((s) => `• ${s.description}`).join("\n"),
      };
    }
    const log = openRunLog("docker-service-scale", { json: ctx.json });
    const started = Date.now();
    log.event({ item: svc.name, action: "service scale", status: "start" });
    const nextSpec: EngineServiceSpec = { ...svc.spec, Mode: { ...svc.spec.Mode, Replicated: { ...svc.spec.Mode?.Replicated, Replicas: replicas } } };
    const answer = await client.send("POST", `/services/${encodeURIComponent(svc.id)}/update?version=${version}`, undefined, nextSpec);
    if (answer.status >= 400) {
      const err = serviceUpdateError(answer, ref);
      log.event({ item: svc.name, action: "service scale", status: "fail", durationMs: Date.now() - started, message: err.message });
      throw err;
    }
    log.event({ item: svc.name, action: "service scale", status: "ok", durationMs: Date.now() - started });
    return {
      data: { kind: "service", action: "scale", target: svc.id, name: svc.name, replicas, version, log: log.path },
      text: `✓ Scale service ${svc.name}: ${replicas} replicas.`,
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runServiceRestart(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the service id or name.");
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    await requireSwarmManager(client);
    const svc = await inspectService(client, ref);
    const version = parseVersionOption(ctx.options["service-version"], svc.version);
    const nextForceUpdate = svc.forceUpdate + 1;
    const steps = [{ id: "docker-service-restart", description: `Restart service ${svc.name} (ForceUpdate ${nextForceUpdate}, version ${version})` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "service", action: "restart", target: svc.id, name: svc.name, version, forceUpdate: nextForceUpdate, steps },
        text: steps.map((s) => `• ${s.description}`).join("\n"),
      };
    }
    const log = openRunLog("docker-service-restart", { json: ctx.json });
    const started = Date.now();
    log.event({ item: svc.name, action: "service restart", status: "start" });
    const nextSpec: EngineServiceSpec = { ...svc.spec, TaskTemplate: { ...svc.spec.TaskTemplate, ForceUpdate: nextForceUpdate } };
    const answer = await client.send("POST", `/services/${encodeURIComponent(svc.id)}/update?version=${version}`, undefined, nextSpec);
    if (answer.status >= 400) {
      const err = serviceUpdateError(answer, ref);
      log.event({ item: svc.name, action: "service restart", status: "fail", durationMs: Date.now() - started, message: err.message });
      throw err;
    }
    log.event({ item: svc.name, action: "service restart", status: "ok", durationMs: Date.now() - started });
    return {
      data: { kind: "service", action: "restart", target: svc.id, name: svc.name, forceUpdate: nextForceUpdate, version, log: log.path },
      text: `✓ Restart service ${svc.name}.`,
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runServiceRemove(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the service id or name.");
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    await requireSwarmManager(client);
    const svc = await inspectService(client, ref);
    if (svc.stack) {
      throw error.usage(`Service "${svc.name}" belongs to stack "${svc.stack}" and cannot be removed alone.`, { kind: "service", ref, stack: svc.stack });
    }
    const label = `service ${svc.name}`;
    const steps = [{ id: "docker-service-remove", description: `Remove ${label}` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "service", action: "remove", target: svc.id, name: svc.name, steps },
        text: steps.map((s) => `• ${s.description}`).join("\n"),
      };
    }
    const refusal = await confirmRemoval(ctx, label);
    if (refusal) return refusal;
    const log = openRunLog("docker-service-remove", { json: ctx.json });
    const started = Date.now();
    log.event({ item: svc.name, action: "service remove", status: "start" });
    const answer = await client.send("DELETE", `/services/${encodeURIComponent(svc.id)}`);
    if (answer.status >= 400) {
      const message = engineMessage(answer.body, answer.status);
      log.event({ item: svc.name, action: "service remove", status: "fail", durationMs: Date.now() - started, message });
      if (answer.status === 404) throw error.notFound(message, { kind: "service", ref, status: answer.status });
      throw error.network(message, { kind: "service", ref, status: answer.status });
    }
    log.event({ item: svc.name, action: "service remove", status: "ok", durationMs: Date.now() - started });
    return {
      data: { kind: "service", action: "remove", target: svc.id, name: svc.name, log: log.path },
      text: `✓ Remove ${label}.`,
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

function formatLogLineText(entry: LogLine, timestamps: boolean): string {
  const parts: string[] = [];
  if (timestamps && entry.ts) parts.push(entry.ts);
  if (entry.task) parts.push(`[${entry.task}${entry.node ? `@${entry.node}` : ""}]`);
  if (entry.stream === "stderr") parts.push("[stderr]");
  parts.push(entry.line);
  return parts.join(" ");
}

async function runLogs(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (rawKind !== "container" && rawKind !== "service") {
    throw error.usage("Give the target kind (container or service) and its id or name.");
  }
  if (!ref) throw error.usage(`Give the ${rawKind} id or name.`);
  const kind: LogTargetKind = rawKind;
  let tail = DEFAULT_LOG_TAIL;
  if (ctx.options.tail !== undefined && ctx.options.tail !== false) {
    const parsed = Number(ctx.options.tail);
    if (!Number.isInteger(parsed) || parsed < 1) throw error.usage(`Invalid --tail value "${String(ctx.options.tail)}".`);
    tail = Math.min(parsed, MAX_LOG_TAIL);
  }
  const since = typeof ctx.options.since === "string" && ctx.options.since.trim() ? ctx.options.since.trim() : undefined;
  const timestamps = ctx.options.timestamps !== false;
  const follow = ctx.options.follow === true;
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    if (!follow) {
      const result = await readDockerLogs(client, kind, ref, { tail, since, timestamps });
      return {
        data: { kind, ref, lines: result.lines, truncated: result.truncated },
        text: result.lines.length ? result.lines.map((l) => formatLogLineText(l, timestamps)).join("\n") : "No log lines in this range.",
      };
    }
    const stream = await openDockerLogStream(client, kind, ref, { tail, since, timestamps });
    const onSigint = () => stream.close();
    process.once("SIGINT", onSigint);
    let count = 0;
    try {
      for await (const entry of stream.lines) {
        count += 1;
        ctx.stdout(ctx.json ? `${JSON.stringify(entry)}\n` : `${formatLogLineText(entry, timestamps)}\n`);
      }
    } finally {
      process.off("SIGINT", onSigint);
      stream.close();
    }
    return { data: { kind, ref, streamed: count }, text: "" };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

function formatDeployPlanText(plan: DeployPlan): string {
  const lines: string[] = [];
  for (const w of plan.warnings) lines.push(`! ${w}`);
  for (const s of plan.create) lines.push(`+ Create service ${s}`);
  for (const s of plan.update) lines.push(`~ Update service ${s}`);
  for (const s of plan.remove) lines.push(`- Remove service ${s} (--prune)`);
  if (!plan.create.length && !plan.update.length && !plan.remove.length) {
    lines.push(`• Deploy stack ${plan.name} from ${plan.file}`);
  }
  return lines.join("\n");
}

function formatRemovePlanText(plan: RemovePlan): string {
  const lines: string[] = [];
  for (const w of plan.warnings) lines.push(`! ${w}`);
  for (const s of plan.services) lines.push(`- Remove service ${s}`);
  for (const n of plan.networks) lines.push(`- Remove network ${n}`);
  for (const c of plan.configs) lines.push(`- Remove config ${c}`);
  for (const s of plan.secrets) lines.push(`- Remove secret ${s}`);
  if (plan.deleteFile) lines.push(`- Delete saved stack directory for ${plan.name}`);
  if (!lines.length) lines.push(`• Remove stack ${plan.name}`);
  return lines.join("\n");
}

async function confirmStackAction(ctx: Context, prompt: string, what: string): Promise<Result | undefined> {
  if (ctx.options["dry-run"] || ctx.options.yes) return undefined;
  if (!ctx.interactive) return { code: ExitCode.USAGE, data: {}, text: `✗ ${what} needs confirmation. Pass --yes in non-interactive runs.` };
  return (await confirm(prompt)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
}

async function runStacksList(): Promise<Result> {
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const stacks = await listStacks(client);
    const rows = stacks.map((s) => [
      s.name,
      s.status,
      String(s.services),
      `${s.runningReplicas}/${s.desiredReplicas}`,
      s.origin,
      s.source ? (s.source.missing ? `${s.source.path} (missing)` : s.source.path) : "no source file",
      text(s.updatedAt),
    ]);
    return {
      data: { stacks },
      text: table(["NAME", "STATUS", "SERVICES", "REPLICAS", "ORIGIN", "SOURCE", "UPDATED"], rows),
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackShow(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const detail = await getStackDetail(client, name);
    if (ctx.options.yaml) {
      if (!detail.file) throw error.notFound(`Stack "${name}" has no registered readable source file.`);
      return { data: detail, text: detail.file.yaml };
    }
    const sourceLine = detail.source
      ? `${detail.source.path} (${detail.source.origin}${detail.source.missing ? ", missing" : ""}${detail.source.drift ? ", changed since last deploy" : ""})`
      : "no source file";
    const parts = [
      `Stack    ${detail.name} (${detail.status}, origin: ${detail.origin})`,
      `Source   ${sourceLine}`,
      ...(detail.source?.sha256 ? [`SHA-256  ${detail.source.sha256}`] : []),
      ...(detail.source?.deployedAt ? [`Deployed ${detail.source.deployedAt} (${detail.source.deployedSha256?.slice(0, 12) ?? "-"})`] : []),
      `Services ${detail.services.length}`,
      detail.services.length
        ? table(["ID", "NAME", "MODE", "REPLICAS", "IMAGE"], detail.services.map((s) => [s.id.slice(0, 12), s.name, s.mode, s.replicas, s.image]))
        : "  (none)",
      `Networks ${detail.networks.map((n) => n.name).join(", ") || "-"}`,
      `Configs  ${detail.configs.map((c) => c.name).join(", ") || "-"}`,
      `Secrets  ${detail.secrets.map((s) => s.name).join(", ") || "-"}`,
      `File     ${detail.file ? `${detail.file.path} (${detail.file.size} bytes, ${detail.file.updatedAt})` : "none"}`,
    ];
    return { data: detail, text: parts.join("\n") };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

function formatAdoptPlanText(plan: AdoptPlan): string {
  const lines = [
    `• Adopt stack ${plan.name} with source ${plan.file}`,
    `  Common services: ${plan.common.join(", ") || "(none)"}`,
  ];
  if (plan.onlyInFile.length) lines.push(`  Only in file: ${plan.onlyInFile.join(", ")}`);
  if (plan.onlyInSwarm.length) lines.push(`  Only in Swarm: ${plan.onlyInSwarm.join(", ")}`);
  for (const w of plan.warnings) lines.push(`! ${w}`);
  return lines.join("\n");
}

function formatReleasePlanText(plan: ReleasePlan): string {
  const lines = [`• Release stack ${plan.name} (${plan.file})`];
  for (const w of plan.warnings) lines.push(`! ${w}`);
  return lines.join("\n");
}

async function runStackCandidates(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const res = await findStackCandidates(client, name ? { name } : undefined);
    const rows: string[][] = [];
    for (const s of res.stacks) {
      if (!s.candidates.length) {
        rows.push([s.name, s.managed ? "managed" : "unmanaged", "-", "-", "-"]);
        continue;
      }
      for (const c of s.candidates) {
        rows.push([s.name, s.managed ? "managed" : "unmanaged", String(c.score), c.common.join(", ") || "-", c.path]);
      }
    }
    const body = table(["STACK", "STATE", "SCORE", "COMMON", "PATH"], rows);
    const note = res.partial ? "\n! Search reached the 5 s time limit; results are partial." : "";
    return { data: res, text: `${body}${note}` };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackAdopt(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  const fileArg = ctx.options.file;
  if (typeof fileArg !== "string" || !fileArg.trim()) throw error.usage("Give the source file path with --file <path>.");
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const plan = await planStackAdopt(client, name, fileArg);
    const steps = [{ id: `adopt-${name}`, description: `Adopt stack ${name} with ${plan.file}` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "stack", action: "adopt", name, plan, steps },
        text: formatAdoptPlanText(plan),
      };
    }
    const refusal = await confirmStackAction(ctx, `Adopt stack "${name}" with "${plan.file}"?`, "Stack adopt");
    if (refusal) return refusal;

    const log = openRunLog("docker-stack-adopt", { json: ctx.json });
    const started = Date.now();
    log.event({ item: name, action: "stack adopt", status: "start" });
    try {
      const adopted = await adoptStack(client, name, fileArg);
      log.event({ item: name, action: "stack adopt", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "stack", action: "adopt", name, plan: adopted.plan, row: adopted.row, log: log.path },
        text: `✓ Adopted stack ${name} from ${adopted.plan.file}.`,
      };
    } catch (err) {
      const appErr = err instanceof AppError ? err : asAppError(err);
      log.event({ item: name, action: "stack adopt", status: "fail", durationMs: Date.now() - started, message: appErr instanceof Error ? appErr.message : String(appErr) });
      throw appErr;
    }
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackRelease(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  requireAccess();
  try {
    const plan = planStackRelease(name);
    const steps = [{ id: `release-${name}`, description: `Release stack ${name} from managed_stacks` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "stack", action: "release", name, plan, steps },
        text: formatReleasePlanText(plan),
      };
    }
    const refusal = await confirmStackAction(ctx, `Release stack "${name}" from SetupVibe management?`, "Stack release");
    if (refusal) return refusal;

    const log = openRunLog("docker-stack-release", { json: ctx.json });
    const started = Date.now();
    log.event({ item: name, action: "stack release", status: "start" });
    try {
      const res = releaseStack(name);
      log.event({ item: name, action: "stack release", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "stack", action: "release", name, plan: res.plan, released: res.released, log: log.path },
        text: `✓ Released stack ${name} (source file and Swarm services untouched).`,
      };
    } catch (err) {
      const appErr = err instanceof AppError ? err : asAppError(err);
      log.event({ item: name, action: "stack release", status: "fail", durationMs: Date.now() - started, message: appErr instanceof Error ? appErr.message : String(appErr) });
      throw appErr;
    }
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackGraph(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  requireAccess();
  const client = new DockerClient(dockerSocketPath());
  try {
    const graph = await buildStackGraph(client, name);
    const rows = graph.nodes.map((n) => [
      n.kind,
      n.label,
      n.replicas ? `${n.replicas.running}/${n.replicas.desired}` : "-",
      n.status ?? (n.external ? "external" : "local"),
      n.image ?? "-",
    ]);
    const header = `Stack ${graph.stack} (${graph.source ? graph.source.path : "no source file"})`;
    return {
      data: graph,
      text: `${header}\n${table(["KIND", "LABEL", "REPLICAS", "STATUS", "IMAGE"], rows)}`,
    };
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackSave(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  const fileArg = ctx.options.file;
  if (typeof fileArg !== "string" || !fileArg.trim()) throw error.usage("Give the YAML source with --file <path|->.");
  const baseSha256 = typeof ctx.options["base-sha256"] === "string" && ctx.options["base-sha256"].trim()
    ? ctx.options["base-sha256"].trim()
    : undefined;
  requireAccess();
  const socket = dockerSocketPath();
  let yaml: string;
  if (fileArg === "-") {
    yaml = await Bun.stdin.text();
  } else {
    if (!existsSync(fileArg)) throw error.notFound(`YAML file "${fileArg}" not found.`);
    yaml = readFileSync(fileArg, "utf8");
  }
  const dryRun = ctx.options["dry-run"] === true;
  if (dryRun) {
    try {
      const result = await saveStackFile(name, yaml, socket, { dryRun: true, baseSha256 });
      return { data: result, text: `✓ YAML for stack ${name} is valid (${result.size} bytes).` };
    } catch (e) {
      throw e instanceof AppError ? e : asAppError(e);
    }
  }
  const log = openRunLog("docker-stack-save", { json: ctx.json });
  const started = Date.now();
  log.event({ item: name, action: "stack save", status: "start" });
  try {
    const result = await saveStackFile(name, yaml, socket, { dryRun: false, baseSha256 });
    log.event({ item: name, action: "stack save", status: "ok", durationMs: Date.now() - started });
    return {
      data: { ...result, log: log.path },
      text: `✓ Saved stack ${name} to ${result.path}${result.version ? ` (previous saved as ${result.version})` : ""}.`,
    };
  } catch (e) {
    const appErr = e instanceof AppError ? e : asAppError(e);
    log.event({ item: name, action: "stack save", status: "fail", durationMs: Date.now() - started, message: appErr instanceof Error ? appErr.message : String(appErr) });
    throw appErr;
  }
}

async function runStackDeploy(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  requireAccess();
  const socket = dockerSocketPath();
  const client = new DockerClient(socket);
  const prune = ctx.options.prune === true;
  try {
    const plan = await planStackDeploy(client, name, { prune });
    const steps = [
      ...plan.create.map((s) => ({ id: `create-${s}`, description: `Create service ${s}` })),
      ...plan.update.map((s) => ({ id: `update-${s}`, description: `Update service ${s}` })),
      ...plan.remove.map((s) => ({ id: `remove-${s}`, description: `Remove service ${s} (--prune)` })),
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "stack", action: "deploy", name, plan, steps },
        text: formatDeployPlanText(plan),
      };
    }
    const refusal = await confirmStackAction(ctx, `Deploy stack "${name}"?`, "Stack deploy");
    if (refusal) return refusal;

    const log = openRunLog("docker-stack-deploy", { json: ctx.json });
    const started = Date.now();
    log.event({ item: name, action: "stack deploy", status: "start" });
    try {
      const deployed = await deployStack(client, name, socket, { prune });
      log.event({ item: name, action: "stack deploy", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "stack", action: "deploy", name, plan: deployed.plan, output: deployed.output, log: log.path },
        text: `✓ Deployed stack ${name}.`,
      };
    } catch (err) {
      const appErr = err instanceof AppError ? err : asAppError(err);
      log.event({ item: name, action: "stack deploy", status: "fail", durationMs: Date.now() - started, message: appErr instanceof Error ? appErr.message : String(appErr) });
      throw appErr;
    }
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

async function runStackRemove(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the stack name.");
  requireAccess();
  const socket = dockerSocketPath();
  const client = new DockerClient(socket);
  const deleteFile = ctx.options["delete-file"] === true;
  try {
    const plan = await planStackRemove(client, name, { deleteFile });
    const steps = [
      ...plan.services.map((s) => ({ id: `remove-service-${s}`, description: `Remove service ${s}` })),
      ...plan.networks.map((n) => ({ id: `remove-network-${n}`, description: `Remove network ${n}` })),
      ...plan.configs.map((c) => ({ id: `remove-config-${c}`, description: `Remove config ${c}` })),
      ...plan.secrets.map((s) => ({ id: `remove-secret-${s}`, description: `Remove secret ${s}` })),
      ...(deleteFile ? [{ id: `delete-file-${name}`, description: `Delete saved stack directory for ${name}` }] : []),
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "stack", action: "remove", name, plan, steps },
        text: formatRemovePlanText(plan),
      };
    }
    const refusal = await confirmRemoval(ctx, `stack ${name}${deleteFile ? " and its saved files" : ""}`);
    if (refusal) return refusal;

    const log = openRunLog("docker-stack-remove", { json: ctx.json });
    const started = Date.now();
    log.event({ item: name, action: "stack remove", status: "start" });
    try {
      const removed = await removeStack(client, name, socket, { deleteFile });
      log.event({ item: name, action: "stack remove", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "stack", action: "remove", name, plan: removed.plan, output: removed.output, fileDeleted: removed.fileDeleted, log: log.path },
        text: `✓ Removed stack ${name}${removed.fileDeleted ? " and its saved files" : ""}.`,
      };
    } catch (err) {
      const appErr = err instanceof AppError ? err : asAppError(err);
      log.event({ item: name, action: "stack remove", status: "fail", durationMs: Date.now() - started, message: appErr instanceof Error ? appErr.message : String(appErr) });
      throw appErr;
    }
  } catch (e) {
    throw e instanceof AppError ? e : asAppError(e);
  }
}

function actionCommand(kind: Kind, verb: Verb, description: string): Command {
  const argument = kind === "volume" ? "name" : kind === "image" ? "image" : kind;
  return {
    name: verb,
    description,
    arguments: [{ name: argument, description: kind === "image" ? "Image id or reference (repository:tag)." : kind === "volume" ? "Volume name." : `${kind[0]!.toUpperCase()}${kind.slice(1)} id, short id or name.`, required: true }],
    options: verb === "remove" ? [YES_OPTION, DRY_RUN_OPTION] : [DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${manifest.bin} docker ${kind} ${verb} ${kind === "image" ? "nginx:1.27" : kind === "volume" ? "pgdata" : "web-1"} --dry-run`, `${manifest.bin} docker ${kind} ${verb} ${kind === "image" ? "nginx:1.27" : kind === "volume" ? "pgdata" : "web-1"}${verb === "remove" ? " --yes" : ""} --json`],
    run: (ctx) => runAction(ctx, kind, verb),
  };
}

export const dockerCommand: Command = {
  name: "docker",
  description: "Containers, services, networks, volumes and images of the local Docker.",
  longDescription: "Reads go through the Docker Engine API on its socket, without the docker CLI. Actions never force: an item in use stays and the Engine message comes back. With a service account in this home, the Docker access of the service settings must be on.",
  subcommands: [
    {
      name: "info",
      description: "Engine version, counts and the disk use measured by the service.",
      exitCodes: READ_CODES,
      examples: [`${manifest.bin} docker info`, `${manifest.bin} docker info --json`],
      run: async () => {
        const info = (await withReads((runtime) => dockerInfo(runtime))) as Record<string, any>;
        const lines = [
          `Engine      ${text(info.engine_version)} (API ${text(info.api_version)})`,
          `System      ${text(info.os)} ${text(info.architecture)}`,
          `Containers  ${info.containers} (${info.running} running, ${info.paused} paused, ${info.stopped} stopped)`,
          `Images      ${info.images}`,
          `Swarm       ${info.swarm}`,
        ];
        return { data: info, text: lines.join("\n") };
      },
    },
    readCommand("containers", "Containers with short ID, image, state, ports, CPU, memory and creation."),
    readCommand("services", "Swarm services with mode, replicas and image (empty outside a Swarm manager)."),
    readCommand("networks", "Networks with driver, scope and attached containers."),
    readCommand("volumes", "Volumes with driver, mount point and the size of the last measurement."),
    readCommand("images", "Images with tags, size, creation and the containers that use them."),
    {
      name: "stacks",
      description: "Swarm stacks with service count, replicas, file origin and last update.",
      exitCodes: READ_CODES,
      examples: [`${manifest.bin} docker stacks`, `${manifest.bin} docker stacks --json`],
      run: () => runStacksList(),
    },
    {
      name: "stack",
      description: "Inspect, discover, adopt, release, map, save, deploy or remove a Docker Swarm stack.",
      subcommands: [
        {
          name: "show",
          description: "Show services, networks, configs, secrets and registered source file of a stack.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [{ name: "--yaml", description: "Print only the registered source YAML file." }],
          exitCodes: READ_CODES,
          examples: [`${manifest.bin} docker stack show app`, `${manifest.bin} docker stack show app --yaml`],
          run: (ctx) => runStackShow(ctx),
        },
        {
          name: "candidates",
          description: "Discover candidate Compose source files on disk for Swarm stacks.",
          arguments: [{ name: "name", description: "Optional stack name to filter.", required: false }],
          exitCodes: READ_CODES,
          examples: [`${manifest.bin} docker stack candidates`, `${manifest.bin} docker stack candidates redis --json`],
          run: (ctx) => runStackCandidates(ctx),
        },
        {
          name: "adopt",
          description: "Bind a Swarm stack to its Compose source file in managed_stacks.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [
            { name: "--file", aliases: ["-f"], description: "Path to the Compose source file.", argument: { name: "path" } },
            YES_OPTION,
            DRY_RUN_OPTION,
          ],
          exitCodes: ACTION_CODES,
          examples: [
            `${manifest.bin} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --dry-run`,
            `${manifest.bin} docker stack adopt redis --file ~/stacks-internos/redis/redis.yaml --yes --json`,
          ],
          run: (ctx) => runStackAdopt(ctx),
        },
        {
          name: "release",
          description: "Stop managing a stack in managed_stacks without touching the source file or Swarm.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [YES_OPTION, DRY_RUN_OPTION],
          exitCodes: ACTION_CODES,
          examples: [`${manifest.bin} docker stack release redis --dry-run`, `${manifest.bin} docker stack release redis --yes --json`],
          run: (ctx) => runStackRelease(ctx),
        },
        {
          name: "graph",
          description: "Build the visual topology graph and file-vs-Swarm diff of a stack.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          exitCodes: READ_CODES,
          examples: [`${manifest.bin} docker stack graph redis`, `${manifest.bin} docker stack graph redis --json`],
          run: (ctx) => runStackGraph(ctx),
        },
        {
          name: "save",
          description: "Validate and save a stack YAML source file with SHA-256 lock and version retention.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [
            { name: "--file", aliases: ["-f"], description: "Path to the YAML file, or - to read from stdin.", argument: { name: "path" } },
            { name: "--base-sha256", description: "Expected SHA-256 of the current source file (required for managed stacks).", argument: { name: "hex" } },
            DRY_RUN_OPTION,
          ],
          exitCodes: ACTION_CODES,
          examples: [`${manifest.bin} docker stack save app --file ./stack.yml --dry-run`, `${manifest.bin} docker stack save app --file ./stack.yml --base-sha256 <hex> --json`],
          run: (ctx) => runStackSave(ctx),
        },
        {
          name: "deploy",
          description: "Deploy a Swarm stack from its saved YAML file.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [
            { name: "--prune", description: "Remove services no longer defined in the stack file." },
            YES_OPTION,
            DRY_RUN_OPTION,
          ],
          exitCodes: ACTION_CODES,
          examples: [`${manifest.bin} docker stack deploy app --dry-run`, `${manifest.bin} docker stack deploy app --prune --yes --json`],
          run: (ctx) => runStackDeploy(ctx),
        },
        {
          name: "remove",
          description: "Remove a Swarm stack and optionally delete its saved files.",
          arguments: [{ name: "name", description: "Stack name.", required: true }],
          options: [
            { name: "--delete-file", description: "Also delete the saved stack directory and version history." },
            YES_OPTION,
            DRY_RUN_OPTION,
          ],
          exitCodes: ACTION_CODES,
          examples: [`${manifest.bin} docker stack remove demo --dry-run`, `${manifest.bin} docker stack remove demo --yes --json`],
          run: (ctx) => runStackRemove(ctx),
        },
      ],
    },
    {
      name: "logs",
      description: "Read or follow logs of a container or Swarm service.",
      arguments: [
        { name: "kind", description: "Target kind: container or service.", required: true, values: ["container", "service"] },
        { name: "ref", description: "Container or service id or name.", required: true },
      ],
      options: [
        { name: "--follow", aliases: ["-f"], description: "Follow new log lines until interrupted." },
        { name: "--tail", aliases: ["-n"], description: "Number of trailing lines to read (default 200, max 5000).", argument: { name: "lines" } },
        { name: "--since", description: "Show logs since a relative duration (10m, 1h), Unix timestamp or ISO 8601 date.", argument: { name: "duration" } },
        { name: "--timestamps", aliases: ["-t"], description: "Include line timestamps." },
      ],
      subcommands: [dockerLogHistoryCommand],
      exitCodes: ACTION_CODES,
      examples: [
        `${manifest.bin} docker logs container web-1 --tail 200`,
        `${manifest.bin} docker logs service app_web --since 10m --json`,
      ],
      run: (ctx) => runLogs(ctx),
    },
    {
      name: "container",
      description: "Start, stop, restart or remove a container.",
      subcommands: [
        actionCommand("container", "start", "Start a container."),
        actionCommand("container", "stop", "Stop a running container."),
        actionCommand("container", "restart", "Restart a container."),
        actionCommand("container", "remove", "Remove a stopped container, without force."),
      ],
    },
    {
      name: "service",
      description: "Scale, restart or remove a Swarm service.",
      subcommands: [
        {
          name: "scale",
          description: "Scale a replicated Swarm service to a target replica count.",
          arguments: [
            { name: "service", description: "Service id or name.", required: true },
            { name: "replicas", description: "Desired replica count (0-100).", required: true },
          ],
          options: [VERSION_OPTION, DRY_RUN_OPTION],
          exitCodes: ACTION_CODES,
          examples: [
            `${manifest.bin} docker service scale app_web 3 --dry-run`,
            `${manifest.bin} docker service scale app_web 3 --json`,
          ],
          run: (ctx) => runServiceScale(ctx),
        },
        {
          name: "restart",
          description: "Restart a Swarm service by incrementing ForceUpdate.",
          arguments: [{ name: "service", description: "Service id or name.", required: true }],
          options: [VERSION_OPTION, DRY_RUN_OPTION],
          exitCodes: ACTION_CODES,
          examples: [
            `${manifest.bin} docker service restart worker --dry-run`,
            `${manifest.bin} docker service restart worker --json`,
          ],
          run: (ctx) => runServiceRestart(ctx),
        },
        {
          name: "remove",
          description: "Remove a standalone Swarm service (refuses services belonging to a stack).",
          arguments: [{ name: "service", description: "Service id or name.", required: true }],
          options: [YES_OPTION, DRY_RUN_OPTION],
          exitCodes: ACTION_CODES,
          examples: [
            `${manifest.bin} docker service remove worker --dry-run`,
            `${manifest.bin} docker service remove worker --yes --json`,
          ],
          run: (ctx) => runServiceRemove(ctx),
        },
      ],
    },
    { name: "image", description: "Remove an image.", subcommands: [actionCommand("image", "remove", "Remove an image that no container uses, without force.")] },
    { name: "volume", description: "Inspect, create or remove a volume.", subcommands: [...dockerVolumeExtraSubcommands, actionCommand("volume", "remove", "Remove a volume that no container uses, without force.")] },
    { name: "network", description: "Inspect, create or remove a network.", subcommands: [...dockerNetworkExtraSubcommands, actionCommand("network", "remove", "Remove a network without attached containers.")] },
    ...dockerSwarmSubcommands,
  ],
};
