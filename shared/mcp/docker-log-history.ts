/**
 * The three MCP tools of the Docker log history (spec 0115, FR-007).
 *
 * `docker_log_history_sources` lists the sources, and with `kind` and `ref`
 * gives one with its days and gaps; `docker_log_history_read` reads one page of
 * the saved lines with a time filter and the line cap of the MCP;
 * `docker_log_history_enable` turns the history of a container or a Swarm
 * service on, with the plan by default (`dry_run` true) and the change only
 * with `dry_run: false` and `confirm: true`. Each one runs the registered
 * `docker logs history` command. Turning it off and clearing it have no tool
 * (DEC-006): a request for them is refused with the reason, which names the
 * CLI, the TUI and the web interface.
 */
import { z } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { Registrar } from "../core/mcp/server.ts";
import { EDITIONS, type EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { DEFAULT_HISTORY_READ_LIMIT, MAX_MCP_HISTORY_READ_LIMIT, MAX_RETENTION_DAYS, MIN_RETENTION_DAYS } from "../docker/log-history.ts";
import { LOG_HISTORY_SURFACES, PARITY_EDITIONS } from "../parity.ts";
import type { CliRun, DockerToolMode } from "./tools.ts";

/** The reason the MCP leaves turning the history off and clearing it to a person, from the parity table. */
const PERSON = LOG_HISTORY_SURFACES.find((s) => s.command === "disable")!.mcpReason!;

function answer(body: Record<string, unknown>, isError = false): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, ...(isError ? { isError: true } : {}) };
}
const refuse = (error: string, extra: Record<string, unknown> = {}) => answer({ ok: false, exitCode: ExitCode.USAGE, error, ...extra }, true);

/** The answer of one CLI run, as the other tools give it. */
function fromRun(run: CliRun, edition: EditionId): CallToolResult {
  if (!run.envelope?.ok || run.exitCode !== 0) {
    const message = (run.envelope as { error?: { message?: string } | string } | undefined)?.error;
    return answer({ ok: false, exitCode: run.exitCode || ExitCode.GENERIC_ERROR, error: typeof message === "string" ? message : message?.message ?? "The docker logs history command failed.", edition }, true);
  }
  return answer({ ok: true, exitCode: 0, edition, data: run.envelope.data });
}

const kind = z.enum(["container", "service"]).describe("container or service.");
const ref = z.string().min(1).max(256).describe("Name or id of the container, or name of the Swarm service.");

/**
 * Registers the three tools in the four editions with the service, in the
 * modes `all` (stdio) and `actions` (MCP over HTTP).
 */
export function registerDockerLogHistoryTools(
  { server, catalog, defaultEdition }: Registrar,
  runCli: (args: string[]) => Promise<CliRun>,
  resolveEdition: (requested: EditionId | undefined, fallback: EditionId | undefined) => EditionId,
  mode: DockerToolMode,
): void {
  if (mode === "none" || (defaultEdition && !PARITY_EDITIONS.includes(defaultEdition))) return;
  const edition = z.enum(EDITIONS).optional().describe("Edition for this request: remote, server, linux or omarchy.");
  const editionOf = (tool: string, requested: unknown): EditionId | CallToolResult => {
    const id = resolveEdition(requested as EditionId | undefined, defaultEdition);
    if (!PARITY_EDITIONS.includes(id)) return refuse(`${tool} runs only in the remote, server, linux and omarchy editions; the current one is ${id}.`, { edition: id });
    return id;
  };
  const strict = (hint: string) => ({ error: (issue: { code?: string; keys?: unknown }) => (issue.code === "unrecognized_keys" ? `This tool does not take ${(issue.keys as string[]).join(", ")}. ${hint}` : undefined) });
  const guarded = (handler: (raw: Record<string, unknown>) => Promise<CallToolResult>) => (async (raw: Record<string, unknown>) => {
    try {
      return await handler(raw);
    } catch (error) {
      return answer({ ok: false, exitCode: ExitCode.GENERIC_ERROR, error: error instanceof Error ? error.message : String(error) }, true);
    }
  }) as never;

  const sourcesDescription = "Lists the containers and Swarm services whose logs are saved locally, with retention, lines, size, the last collection and the global cap; with kind and ref, one source with its days and the gaps where the Engine had already dropped lines. Saved logs may hold sensitive data.";
  catalog.tools.push({ name: "docker_log_history_sources", description: sourcesDescription });
  server.registerTool("docker_log_history_sources", {
    title: "Docker log history sources",
    description: sourcesDescription,
    inputSchema: z.strictObject({ edition, kind: kind.optional(), ref: ref.optional() }, strict(`Turning the history off and clearing it are not in the MCP. ${PERSON}`)),
    annotations: { readOnlyHint: true },
  }, guarded(async (raw) => {
    const id = editionOf("docker_log_history_sources", raw.edition);
    if (typeof id !== "string") return id;
    if ((raw.kind === undefined) !== (raw.ref === undefined)) return refuse("Send kind and ref together, or neither to list every source.", { edition: id });
    const args = raw.kind === undefined ? ["docker", "logs", "history", "sources"] : ["docker", "logs", "history", "show", String(raw.kind), String(raw.ref)];
    return fromRun(await runCli([id, ...args]), id);
  }));

  const readDescription = `Reads saved log lines of one source, oldest first: filter by period (from, to or day), text and output, at most ${MAX_MCP_HISTORY_READ_LIMIT} lines per call (${DEFAULT_HISTORY_READ_LIMIT} by default), with next_cursor for the next page and the gaps of the period. Saved logs may hold sensitive data: show only what the user asked for.`;
  catalog.tools.push({ name: "docker_log_history_read", description: readDescription });
  server.registerTool("docker_log_history_read", {
    title: "Read the Docker log history",
    description: readDescription,
    inputSchema: z.strictObject({
      edition,
      kind,
      ref,
      from: z.string().min(1).max(64).optional().describe("Start: ISO 8601, Unix seconds or a duration back from now (10m, 2h, 1d)."),
      to: z.string().min(1).max(64).optional().describe("End, in the same forms as from."),
      day: z.string().min(1).max(16).optional().describe("One UTC day, YYYY-MM-DD."),
      query: z.string().min(1).max(512).optional().describe("Text to find in the line or in the task name, without case."),
      stream: z.enum(["stdout", "stderr", "tty"]).optional().describe("Only this output."),
      limit: z.number().int().optional().describe(`Lines in the page, 1 to ${MAX_MCP_HISTORY_READ_LIMIT}; ${DEFAULT_HISTORY_READ_LIMIT} by default.`),
      cursor: z.string().min(1).max(256).optional().describe("next_cursor of the previous page."),
    }, strict("The MCP reads the history; it does not change it.")),
    annotations: { readOnlyHint: true },
  }, guarded(async (raw) => {
    const id = editionOf("docker_log_history_read", raw.edition);
    if (typeof id !== "string") return id;
    const limit = raw.limit === undefined ? DEFAULT_HISTORY_READ_LIMIT : Number(raw.limit);
    if (!(Number.isInteger(limit) && limit >= 1 && limit <= MAX_MCP_HISTORY_READ_LIMIT)) {
      return refuse(`limit goes from 1 to ${MAX_MCP_HISTORY_READ_LIMIT} lines in the MCP; read the next page with next_cursor.`, { field: "limit", edition: id });
    }
    // As one word, so a text that starts with - is not read as an option.
    const option = (name: string) => (raw[name] === undefined ? [] : [`--${name}=${String(raw[name])}`]);
    const args = ["docker", "logs", "history", "read", String(raw.kind), String(raw.ref), ...option("from"), ...option("to"), ...option("day"), ...option("query"), ...option("stream"), "--limit", String(limit), ...option("cursor")];
    return fromRun(await runCli([id, ...args]), id);
  }));

  const enableDescription = `Turns on the local log history of a container or a Swarm service, or changes its retention (${MIN_RETENTION_DAYS} to ${MAX_RETENTION_DAYS} days, 7 by default). Returns the plan by default, with the retention, the global cap and the warning that saved logs may hold sensitive data; the change needs dry_run: false and confirm: true. Turning it off and clearing it are not in the MCP. ${PERSON}`;
  catalog.tools.push({ name: "docker_log_history_enable", description: enableDescription });
  server.registerTool("docker_log_history_enable", {
    title: "Turn on the Docker log history",
    description: enableDescription,
    inputSchema: z.strictObject({
      edition,
      kind,
      ref,
      retention_days: z.number().int().optional().describe(`Days kept, ${MIN_RETENTION_DAYS} to ${MAX_RETENTION_DAYS}; 7 by default.`),
      dry_run: z.boolean().default(true).describe("Plan only (default). Show the plan to the user first."),
      confirm: z.boolean().default(false).describe("With dry_run false: the user saw the plan and agrees."),
    }, strict(`This tool only turns the history on. ${PERSON}`)),
    annotations: { destructiveHint: false, idempotentHint: true },
  }, guarded(async (raw) => {
    const id = editionOf("docker_log_history_enable", raw.edition);
    if (typeof id !== "string") return id;
    const dryRun = raw.dry_run !== false;
    if (!dryRun && raw.confirm !== true) return refuse("Turning the log history on needs confirm: true. Show the dry-run plan to the user and ask first.", { missing: "confirm", edition: id });
    const args = ["docker", "logs", "history", "enable", String(raw.kind), String(raw.ref), ...(raw.retention_days === undefined ? [] : ["--retention-days", String(raw.retention_days)]), dryRun ? "--dry-run" : "--yes"];
    return fromRun(await runCli([id, ...args]), id);
  }));
}
