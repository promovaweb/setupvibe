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
import { existsSync } from "node:fs";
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
      name: "container",
      description: "Start, stop, restart or remove a container.",
      subcommands: [
        actionCommand("container", "start", "Start a container."),
        actionCommand("container", "stop", "Stop a running container."),
        actionCommand("container", "restart", "Restart a container."),
        actionCommand("container", "remove", "Remove a stopped container, without force."),
      ],
    },
    { name: "image", description: "Remove an image.", subcommands: [actionCommand("image", "remove", "Remove an image that no container uses, without force.")] },
    { name: "volume", description: "Remove a volume.", subcommands: [actionCommand("volume", "remove", "Remove a volume that no container uses, without force.")] },
    { name: "network", description: "Remove a network.", subcommands: [actionCommand("network", "remove", "Remove a network without attached containers.")] },
  ],
};
