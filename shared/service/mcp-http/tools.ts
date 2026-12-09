/**
 * Tools that only the MCP over HTTP has (spec 0032, FR-005 and FR-006).
 *
 * | Tool | Same data as |
 * | --- | --- |
 * | `stats_live` | `GET /api/v1/stats/live` |
 * | `stats_history` | `GET /api/v1/stats/history` (`metric`, `from`, `to`, `step`) |
 * | `disks` | `GET /api/v1/disks` |
 * | `directories` | `GET /api/v1/directories`, as `{ directories }` |
 * | `docker_info` | `GET /api/v1/docker/info` |
 * | `docker_containers` | `GET /api/v1/docker/containers` (`all`), as `{ containers }` |
 * | `docker_services` | `GET /api/v1/docker/services`, as `{ services }` |
 * | `docker_networks` | `GET /api/v1/docker/networks`, as `{ networks }` |
 * | `docker_volumes` | `GET /api/v1/docker/volumes`, as `{ volumes }` |
 * | `docker_images` | `GET /api/v1/docker/images`, as `{ images }` |
 *
 * Each tool calls the data function the API route exports (spec 0031), so
 * both answer the same. A list goes inside an object because MCP structured
 * content is an object. The Docker tools are registered only when the
 * caller says the access is on: the HTTP route checks
 * `dockerAccessEnabled()` (spec 0030) on every request, so with the access
 * off the tools do not exist and nothing opens the socket. Errors keep the
 * shape of the stdio tools (`ok: false`, `exitCode`), plus `field` for a
 * bad parameter and `reason` for an unreachable Docker.
 */
import type { Database } from "bun:sqlite";
import { z } from "zod";
import { ExitCode } from "../../core/app/exit-codes.ts";
import type { Registrar } from "../../core/mcp/server.ts";
import { ApiError } from "../api/errors.ts";
import type { ApiRuntime, LiveSource } from "../api/runtime.ts";
import { dockerContainers, dockerImages, dockerInfo, dockerNetworks, dockerServices, dockerVolumes } from "../api/routes/docker.ts";
import { directoriesData, disksData, liveData, METRICS, statsForecast, statsHistory, statsItems } from "../api/routes/stats.ts";
import type { DockerClient } from "../sources/docker.ts";

/** What the tools read; the same pieces as the API runtime. */
export interface ServiceToolDeps {
  db(): Database;
  /** Current time in ms. */
  now(): number;
  live: LiveSource;
  docker(): DockerClient;
}

/** Seconds a client waits for the first live reading (the sampler reads every 2 s). */
export const LIVE_RETRY_SECONDS = 2;

const DOCKER_REQUIRES = "docker";

type Result = { content: Array<{ type: "text"; text: string }>; structuredContent: Record<string, unknown>; isError: boolean };

function result(data: Record<string, unknown>, isError = false): Result {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data, isError };
}

/** Exit code of an API refusal, as the stdio tools report it. */
function exitCodeOf(code: string): number {
  if (code === "usage") return ExitCode.USAGE;
  if (code === "docker_unavailable" || code === "no_reading") return ExitCode.NETWORK_OR_API;
  if (code === "docker_disabled" || code === "permission") return ExitCode.PERMISSION;
  return ExitCode.GENERIC_ERROR;
}

/** Runs a read and turns an API refusal into an error result. */
async function answer(read: () => unknown | Promise<unknown>, wrap?: string): Promise<Result> {
  try {
    const data = await read();
    return result(wrap ? { [wrap]: data } : (data as Record<string, unknown>));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const field = error.details?.field;
    return result({
      ok: false,
      exitCode: exitCodeOf(error.code),
      error: error.message,
      ...(typeof field === "string" ? { field } : {}),
      ...(error.code === "docker_unavailable" ? { reason: "docker_unavailable" } : {}),
    }, true);
  }
}

/**
 * Registers the statistics tools and, with `docker`, the six Docker tools.
 * `docker` comes from `dockerAccessEnabled()` at each request; `mcp --list
 * --http` passes true to describe them, marked with `requires: "docker"`.
 */
export function registerServiceTools({ server, catalog }: Registrar, deps: ServiceToolDeps, options: { docker: boolean }): void {
  const add = (name: string, description: string, requires?: string) => catalog.tools.push({ name, description, ...(requires ? { requires } : {}) });
  const read = { readOnlyHint: true };

  add("stats_live", "Last live reading of the service: CPU, cores, memory, swap, load, network, disks, temperatures and processes.");
  server.registerTool("stats_live", {
    title: "Live statistics",
    description: `The last reading of the service sampler (every ${LIVE_RETRY_SECONDS} s). Before the first one, returns an error with retry_after_sec.`,
    inputSchema: {},
    annotations: read,
  }, async () => {
    const reading = deps.live.latest();
    if (!reading) {
      // The sampler starts with the first request that needs it.
      deps.live.start();
      return result({ ok: false, exitCode: ExitCode.NETWORK_OR_API, error: `The service has no live reading yet; try again in ${LIVE_RETRY_SECONDS} seconds.`, retry_after_sec: LIVE_RETRY_SECONDS }, true);
    }
    return result(liveData(reading) as Record<string, unknown>);
  });

  add("stats_history", "History of one metric (7 days kept), grouped by step into avg, min and max.");
  server.registerTool("stats_history", {
    title: "Statistics history",
    description: "Points of one metric between from and to (ISO 8601 or ms, at most 7 days back), or by period (24h, 48h, 72h, 7d), one per step seconds (at least 60), with avg, min and max.",
    inputSchema: {
      metric: z.string().describe(`Metric: ${METRICS.join(", ")}.`),
      period: z.string().optional().describe("Shorthand window: 24h, 48h, 72h or 7d."),
      from: z.string().optional().describe("Start, ISO 8601 or ms; one hour before to by default."),
      to: z.string().optional().describe("End (exclusive), ISO 8601 or ms; now by default."),
      step: z.number().int().optional().describe("Seconds per point, at least 60; 60 by default."),
    },
    annotations: read,
  }, async ({ metric, period, from, to, step }) => answer(() => statsHistory(deps.db(), { metric, period, from, to, step: step === undefined ? undefined : String(step) }, deps.now())));

  add("stats_forecast", "48-hour forecast of one metric with uncertainty band and disk full ETA when applicable.");
  server.registerTool("stats_forecast", {
    title: "Statistics forecast",
    description: "Forecast of one metric over the next horizon hours (1 to 72, default 48) from the 7-day SQLite history, with low/high uncertainty band and estimated disk full date.",
    inputSchema: {
      metric: z.string().describe(`Metric: ${METRICS.join(", ")}.`),
      horizon: z.number().int().optional().describe("Forecast horizon in whole hours (1 to 72; 48 by default)."),
    },
    annotations: read,
  }, async ({ metric, horizon }) => answer(() => statsForecast(deps.db(), { metric, horizon: horizon === undefined ? undefined : String(horizon) }, deps.now())));

  add("stats_items", "Distinct mounts, network interfaces and Docker containers observed in the 7-day history.");
  server.registerTool("stats_items", {
    title: "Tracked statistics items",
    description: "Lists the mount points, network interfaces and Docker containers by name present in the 7-day SQLite history.",
    inputSchema: {},
    annotations: read,
  }, async () => answer(() => statsItems(deps.db(), options.docker, deps.now())));

  add("disks", "Mount points with size, use and read and write rates of the last collector cycle.");
  server.registerTool("disks", { title: "Disks", description: "Mount points of the last collector cycle, with size, use and rates.", inputSchema: {}, annotations: read }, async () => answer(() => disksData(deps.db())));

  add("directories", "Last measured size of each directory of service.directories.");
  server.registerTool("directories", { title: "Directories", description: "Last size measured by the collector for each directory of service.directories, as { directories }.", inputSchema: {}, annotations: read }, async () => answer(() => directoriesData(deps.db()), "directories"));

  if (!options.docker) return;
  // The data functions of the API check the access again before the socket.
  const runtime = { db: () => deps.db(), now: () => deps.now(), live: deps.live, docker: () => deps.docker(), dockerEnabled: () => true } as unknown as ApiRuntime;
  const docker = (name: string, title: string, description: string, load: () => Promise<unknown>, wrap?: string, input: Record<string, z.ZodType> = {}, call?: (args: Record<string, unknown>) => Promise<unknown>) => {
    add(name, description, DOCKER_REQUIRES);
    server.registerTool(name, { title, description: wrap ? `${description} Returned as { ${wrap} }.` : description, inputSchema: input, annotations: read }, (async (args: Record<string, unknown>) => answer(() => (call ? call(args) : load()), wrap)) as never);
  };
  docker("docker_info", "Docker Engine", "Docker Engine version, container and image counts and the disk use measured by the collector.", () => dockerInfo(runtime));
  docker("docker_containers", "Docker containers", "Containers with state, ports and the last CPU and memory use.", () => dockerContainers(runtime, true), "containers",
    { all: z.boolean().default(true).describe("Include stopped containers.") },
    (args) => dockerContainers(runtime, args.all !== false));
  docker("docker_services", "Docker services", "Swarm services; empty outside a Swarm manager.", () => dockerServices(runtime), "services");
  docker("docker_networks", "Docker networks", "Networks with driver, scope and the number of attached containers.", () => dockerNetworks(runtime), "networks");
  docker("docker_volumes", "Docker volumes", "Volumes with driver and the last measured size.", () => dockerVolumes(runtime), "volumes");
  docker("docker_images", "Docker images", "Images with tags and size.", () => dockerImages(runtime), "images");
}
