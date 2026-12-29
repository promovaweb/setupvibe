/**
 * `docker logs history` CLI subcommands (spec 0115, FR-001, FR-004, FR-005).
 *
 * Subcommands: `sources`, `show`, `enable`, `disable`, `read`, `export`,
 * `clear`. Keeps `shared/commands/docker.ts` small by defining the entire
 * `history` command tree here and exporting `dockerLogHistoryCommand`.
 */
import type { Database } from "bun:sqlite";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import { openRunLog } from "../state/log.ts";
import { formatBytes } from "../tailscale/status.ts";
import { openServiceDb } from "../service/db.ts";
import { DockerClient } from "../service/sources/docker.ts";
import {
  clearLogHistorySource,
  DEFAULT_HISTORY_READ_LIMIT,
  DEFAULT_RETENTION_DAYS,
  disableLogHistorySource,
  DockerLogHistoryError,
  dockerLogsMaxBytes,
  dockerLogsMaxMb,
  enableLogHistorySource,
  formatLogHistoryLine,
  iterateLogHistoryExport,
  listLogHistorySources,
  MAX_HISTORY_READ_LIMIT,
  MAX_RETENTION_DAYS,
  MIN_RETENTION_DAYS,
  readLogHistory,
  resolveHistoryTarget,
  SENSITIVE_DATA_WARNING,
  showLogHistorySource,
  validateKind,
  validateRetentionDays,
  validateStream,
} from "../docker/log-history.ts";
import { dockerAccessAllowed, DOCKER_OFF_MESSAGE, dockerSocketPath } from "./docker.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

const READ_CODES = [ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];
const YES_OPTION = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." } as const;

function mapHistoryError(e: unknown): unknown {
  if (e instanceof AppError) return e;
  if (e instanceof DockerLogHistoryError) {
    if (e.code === "not_found") return error.notFound(e.message, { code: e.code, ...(e.details ?? {}) });
    if (e.code === "docker_disabled") return error.permission(e.message, { code: e.code });
    if (e.code === "invalid_argument" || e.code === "invalid_path") {
      return error.usage(e.message, { code: e.code, ...(e.details ?? {}) });
    }
    return error.network(e.message, { code: e.code, ...(e.details ?? {}) });
  }
  if ((e as { name?: string })?.name === "DockerUnavailable") return error.network((e as Error).message);
  return e;
}

function requireDockerAccess(): void {
  if (!dockerAccessAllowed()) throw error.permission(DOCKER_OFF_MESSAGE);
}

function withHistoryDb<T>(fn: (db: Database) => T): T {
  const db = openServiceDb();
  try {
    return fn(db);
  } catch (e) {
    throw mapHistoryError(e);
  } finally {
    db.close();
  }
}

function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!)))
      .join("  ")
      .trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

function parseRetentionOption(raw: string | boolean | undefined): number {
  if (raw === undefined || raw === false) return DEFAULT_RETENTION_DAYS;
  const parsed = Number(raw);
  return validateRetentionDays(parsed);
}

function parseLimitOption(raw: string | boolean | undefined): number | undefined {
  if (raw === undefined || raw === false) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_HISTORY_READ_LIMIT) {
    throw error.usage(`Invalid --limit value "${String(raw)}". Expected an integer between 1 and ${MAX_HISTORY_READ_LIMIT}.`);
  }
  return parsed;
}

function parseStringOption(raw: string | boolean | undefined): string | undefined {
  return typeof raw === "string" && raw.trim() ? raw.trim() : undefined;
}

async function confirmYes(ctx: Context, prompt: string, what: string): Promise<Result | undefined> {
  if (ctx.options["dry-run"] || ctx.options.yes) return undefined;
  if (!ctx.interactive) {
    return { code: ExitCode.USAGE, data: {}, text: `✗ ${what} needs confirmation. Pass --yes in non-interactive runs.` };
  }
  return (await confirm(prompt)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
}

async function runSources(): Promise<Result> {
  // The saved lines need the same access as the live logs (spec 0115, NFR-001).
  requireDockerAccess();
  return withHistoryDb((db) => {
    const data = listLogHistorySources(db);
    const rows = data.sources.map((s) => [
      s.kind,
      s.source_key,
      s.enabled ? "enabled" : "disabled",
      `${s.retention_days}d`,
      String(s.total_lines),
      formatBytes(s.total_bytes),
      s.last_collected_at ?? "-",
      s.last_error ? "error" : "ok",
    ]);
    const header = `Total: ${formatBytes(data.total_bytes)} / ${formatBytes(data.max_bytes)} (${data.max_mb} MB)\n! ${data.sensitive_data_warning}`;
    return {
      data,
      text: `${header}\n${table(["KIND", "SOURCE", "STATE", "RETENTION", "LINES", "SIZE", "LAST COLLECTED", "STATUS"], rows)}`,
    };
  });
}

async function runShow(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  requireDockerAccess();
  try {
    const kind = validateKind(rawKind);
    return withHistoryDb((db) => {
      const data = showLogHistorySource(db, kind, ref);
      const s = data.source;
      const lines = [
        `Source      ${s.kind} ${s.source_key} (${s.enabled ? "enabled" : "disabled"})`,
        `Retention   ${s.retention_days} days (global cap: ${data.max_mb} MB)`,
        `Size        ${formatBytes(s.total_bytes)} (${s.total_lines} lines across ${s.days_count} days)`,
        `Cursor      ${s.cursor_ts ?? "-"}`,
        ...(s.last_error ? [`Last error  ${s.last_error}`] : []),
        `! ${data.sensitive_data_warning}`,
        "",
        table(
          ["DAY", "LINES", "SIZE", "FIRST", "LAST"],
          data.days.map((d) => [d.day, String(d.line_count), formatBytes(d.size_bytes), d.first_ts ?? "-", d.last_ts ?? "-"]),
        ),
      ];
      if (data.gaps.length) {
        lines.push("", "Gaps:");
        for (const g of data.gaps) {
          lines.push(`  ! ${g.from_ts} -> ${g.to_ts} (${g.reason})`);
        }
      }
      return { data, text: lines.join("\n") };
    });
  } catch (e) {
    throw mapHistoryError(e);
  }
}

async function runEnable(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  try {
    const kind = validateKind(rawKind);
    const retentionDays = parseRetentionOption(ctx.options["retention-days"]);
    requireDockerAccess();

    const client = new DockerClient(dockerSocketPath());
    const resolved = await resolveHistoryTarget(client, kind, ref);
    const maxMb = dockerLogsMaxMb();
    const maxBytes = dockerLogsMaxBytes(maxMb);
    const steps = [
      {
        id: "docker-log-history-enable",
        description: `Enable local log history for ${resolved.kind} ${resolved.name} (retention: ${retentionDays} days, global cap: ${maxMb} MB)`,
      },
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: {
          dryRun: true,
          kind: resolved.kind,
          ref,
          source_key: resolved.name,
          target_id: resolved.id,
          retention_days: retentionDays,
          max_mb: maxMb,
          max_bytes: maxBytes,
          sensitive_data_warning: SENSITIVE_DATA_WARNING,
          steps,
        },
        text: [`! ${SENSITIVE_DATA_WARNING}`, ...steps.map((s) => `• ${s.description}`)].join("\n"),
      };
    }

    const refusal = await confirmYes(
      ctx,
      `Enable local log history for ${resolved.kind} "${resolved.name}" (${retentionDays} days)?`,
      "Enabling log history",
    );
    if (refusal) return refusal;

    const log = openRunLog("docker-log-history-enable", { json: ctx.json });
    const started = Date.now();
    log.event({ item: resolved.name, action: "log history enable", status: "start" });
    try {
      const source = withHistoryDb((db) =>
        enableLogHistorySource(db, { kind: resolved.kind, sourceKey: resolved.name, targetId: resolved.id }, retentionDays),
      );
      log.event({ item: resolved.name, action: "log history enable", status: "ok", durationMs: Date.now() - started });
      return {
        data: {
          source,
          max_mb: maxMb,
          max_bytes: maxBytes,
          sensitive_data_warning: SENSITIVE_DATA_WARNING,
          log: log.path,
        },
        text: `✓ Enabled log history for ${source.kind} ${source.source_key} (${source.retention_days} days, global cap ${maxMb} MB).\n! ${SENSITIVE_DATA_WARNING}`,
      };
    } catch (err) {
      const appErr = mapHistoryError(err);
      log.event({
        item: resolved.name,
        action: "log history enable",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw mapHistoryError(e);
  }
}

async function runDisable(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  try {
    const kind = validateKind(rawKind);
    const current = withHistoryDb((db) => showLogHistorySource(db, kind, ref));
    const steps = [
      {
        id: "docker-log-history-disable",
        description: `Disable log collection for ${current.source.kind} ${current.source.source_key} (existing files kept until expired or cleared)`,
      },
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: {
          dryRun: true,
          kind: current.source.kind,
          source_key: current.source.source_key,
          files_kept: true,
          steps,
        },
        text: steps.map((s) => `• ${s.description}`).join("\n"),
      };
    }

    const refusal = await confirmYes(
      ctx,
      `Disable log history collection for ${current.source.kind} "${current.source.source_key}"? Existing files will be kept.`,
      "Disabling log history",
    );
    if (refusal) return refusal;

    const log = openRunLog("docker-log-history-disable", { json: ctx.json });
    const started = Date.now();
    log.event({ item: current.source.source_key, action: "log history disable", status: "start" });
    try {
      const source = withHistoryDb((db) => disableLogHistorySource(db, kind, ref));
      log.event({ item: source.source_key, action: "log history disable", status: "ok", durationMs: Date.now() - started });
      return {
        data: { source, files_kept: true, log: log.path },
        text: `✓ Disabled log history collection for ${source.kind} ${source.source_key} (existing files kept).`,
      };
    } catch (err) {
      const appErr = mapHistoryError(err);
      log.event({
        item: current.source.source_key,
        action: "log history disable",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw mapHistoryError(e);
  }
}

async function runRead(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  requireDockerAccess();
  try {
    const kind = validateKind(rawKind);
    const streamRaw = parseStringOption(ctx.options.stream);
    const stream = streamRaw ? validateStream(streamRaw) : undefined;
    const limit = parseLimitOption(ctx.options.limit);
    const from = parseStringOption(ctx.options.from);
    const to = parseStringOption(ctx.options.to);
    const day = parseStringOption(ctx.options.day);
    const query = parseStringOption(ctx.options.query);
    const cursor = parseStringOption(ctx.options.cursor);

    return withHistoryDb((db) => {
      const data = readLogHistory(db, kind, ref, { from, to, day, query, stream, limit, cursor });
      const textLines = data.entries.map((entry) => formatLogHistoryLine(entry));
      if (data.gaps.length) {
        for (const g of data.gaps) {
          textLines.unshift(`! Gap recorded: ${g.from_ts} -> ${g.to_ts} (${g.reason})`);
        }
      }
      if (data.next_cursor) {
        textLines.push(`Next page: --cursor ${data.next_cursor}`);
      }
      return {
        data,
        text: textLines.length ? textLines.join("\n") : "No saved log lines match this filter.",
      };
    });
  } catch (e) {
    throw mapHistoryError(e);
  }
}

async function runExport(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  requireDockerAccess();
  try {
    const kind = validateKind(rawKind);
    const streamRaw = parseStringOption(ctx.options.stream);
    const stream = streamRaw ? validateStream(streamRaw) : undefined;
    const from = parseStringOption(ctx.options.from);
    const to = parseStringOption(ctx.options.to);
    const day = parseStringOption(ctx.options.day);
    const query = parseStringOption(ctx.options.query);

    return withHistoryDb((db) => {
      const stats = { corruptLines: 0 };
      const lines: string[] = [];
      for (const line of iterateLogHistoryExport(db, kind, ref, { from, to, day, query, stream }, stats)) {
        lines.push(line);
      }
      const source = showLogHistorySource(db, kind, ref).source;
      return {
        data: {
          kind: source.kind,
          source_key: source.source_key,
          lines,
          count: lines.length,
          corrupt_lines: stats.corruptLines,
        },
        text: lines.join("\n"),
      };
    });
  } catch (e) {
    throw mapHistoryError(e);
  }
}

async function runClear(ctx: Context): Promise<Result> {
  const [rawKind, ref] = ctx.args;
  if (!rawKind || !ref) throw error.usage("Give the target kind (container or service) and its id or name.");
  try {
    const kind = validateKind(rawKind);
    const detail = withHistoryDb((db) => showLogHistorySource(db, kind, ref));
    const s = detail.source;
    const steps = [
      {
        id: "docker-log-history-clear",
        description: `Delete saved log history for ${s.kind} ${s.source_key} (${s.days_count} days, ${s.total_lines} lines, ${formatBytes(s.total_bytes)})`,
      },
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: {
          dryRun: true,
          kind: s.kind,
          source_key: s.source_key,
          days_count: s.days_count,
          line_count: s.total_lines,
          size_bytes: s.total_bytes,
          steps,
        },
        text: steps.map((step) => `• ${step.description}`).join("\n"),
      };
    }

    const confirmName = parseStringOption(ctx.options["confirm-name"]);
    if (!confirmName) {
      throw error.usage(`Clearing log history requires --confirm-name ${s.source_key}.`);
    }
    if (confirmName !== s.source_key) {
      throw error.usage(`Confirmation name "${confirmName}" does not match source "${s.source_key}".`);
    }

    const log = openRunLog("docker-log-history-clear", { json: ctx.json });
    const started = Date.now();
    log.event({ item: s.source_key, action: "log history clear", status: "start" });
    try {
      const cleared = withHistoryDb((db) => clearLogHistorySource(db, kind, ref));
      log.event({ item: s.source_key, action: "log history clear", status: "ok", durationMs: Date.now() - started });
      return {
        data: { ...cleared, log: log.path },
        text: `✓ Cleared log history for ${cleared.kind} ${cleared.source_key} (${cleared.removed_days} days, ${formatBytes(cleared.removed_bytes)} removed).`,
      };
    } catch (err) {
      const appErr = mapHistoryError(err);
      log.event({
        item: s.source_key,
        action: "log history clear",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw mapHistoryError(e);
  }
}

const TARGET_ARGS = [
  { name: "kind", description: "Target kind: container or service.", required: true, values: ["container", "service"] },
  { name: "ref", description: "Container or service id or name.", required: true },
] as const;

const FILTER_OPTIONS = [
  { name: "--from", description: "Start of time range (ISO 8601, Unix seconds or relative duration like 1h).", argument: { name: "time" } },
  { name: "--to", description: "End of time range (ISO 8601, Unix seconds or relative duration).", argument: { name: "time" } },
  { name: "--day", description: "Filter a single UTC day (YYYY-MM-DD).", argument: { name: "YYYY-MM-DD" } },
  { name: "--query", aliases: ["-q"], description: "Case-insensitive substring filter on line text or task name.", argument: { name: "text" } },
  { name: "--stream", description: "Filter by output stream.", argument: { name: "stream", values: ["stdout", "stderr", "tty"] } },
] as const;

/** Subcommand group mounted at `docker logs history`. */
export const dockerLogHistoryCommand: Command = {
  name: "history",
  description: "Manage and query local Docker log history saved by the SetupVibe service.",
  longDescription: `Opt-in local log retention per container or Swarm service, stored under ~/.setupvibe/docker-logs/ (0700 dirs, 0600 files). ${SENSITIVE_DATA_WARNING}`,
  subcommands: [
    {
      name: "sources",
      description: "List configured log history sources, retention, disk usage and global cap.",
      exitCodes: READ_CODES,
      examples: [
        `${manifest.bin} docker logs history sources`,
        `${manifest.bin} docker logs history sources --json`,
      ],
      run: () => runSources(),
    },
    {
      name: "show",
      description: "Show saved days, line counts, bytes, cursor and recorded gaps for a source.",
      arguments: TARGET_ARGS,
      exitCodes: READ_CODES,
      examples: [
        `${manifest.bin} docker logs history show service app_web`,
        `${manifest.bin} docker logs history show container web-1 --json`,
      ],
      run: (ctx) => runShow(ctx),
    },
    {
      name: "enable",
      description: `Enable or update local log history for a container or Swarm service (${MIN_RETENTION_DAYS}-${MAX_RETENTION_DAYS} days, default ${DEFAULT_RETENTION_DAYS}).`,
      arguments: TARGET_ARGS,
      options: [
        {
          name: "--retention-days",
          description: `Days to keep saved logs (${MIN_RETENTION_DAYS}-${MAX_RETENTION_DAYS}, default ${DEFAULT_RETENTION_DAYS}).`,
          argument: { name: "days" },
        },
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [
        `${manifest.bin} docker logs history enable service app_web --retention-days 14 --dry-run`,
        `${manifest.bin} docker logs history enable container web-1 --yes --json`,
      ],
      run: (ctx) => runEnable(ctx),
    },
    {
      name: "disable",
      description: "Stop collecting new logs for a source while keeping existing saved files.",
      arguments: TARGET_ARGS,
      options: [YES_OPTION, DRY_RUN_OPTION],
      exitCodes: ACTION_CODES,
      examples: [
        `${manifest.bin} docker logs history disable container web-1 --dry-run`,
        `${manifest.bin} docker logs history disable container web-1 --yes --json`,
      ],
      run: (ctx) => runDisable(ctx),
    },
    {
      name: "read",
      description: "Query saved log history with period, text and stream filters and cursor pagination.",
      arguments: TARGET_ARGS,
      options: [
        ...FILTER_OPTIONS,
        {
          name: "--limit",
          aliases: ["-n"],
          description: `Maximum lines per page (default ${DEFAULT_HISTORY_READ_LIMIT}, max ${MAX_HISTORY_READ_LIMIT}).`,
          argument: { name: "lines" },
        },
        { name: "--cursor", description: "Opaque cursor returned by the previous page.", argument: { name: "cursor" } },
      ],
      exitCodes: READ_CODES,
      examples: [
        `${manifest.bin} docker logs history read service app_web --day 2026-12-28 --stream stderr`,
        `${manifest.bin} docker logs history read service app_web --query timeout --limit 50 --json`,
      ],
      run: (ctx) => runRead(ctx),
    },
    {
      name: "export",
      description: "Export filtered log history lines as plain text.",
      arguments: TARGET_ARGS,
      options: [...FILTER_OPTIONS],
      exitCodes: READ_CODES,
      examples: [
        `${manifest.bin} docker logs history export service app_web --day 2026-12-28`,
        `${manifest.bin} docker logs history export service app_web --stream stderr --query timeout`,
      ],
      run: (ctx) => runExport(ctx),
    },
    {
      name: "clear",
      description: "Delete all saved log history files and metadata for a source (requires --confirm-name).",
      arguments: TARGET_ARGS,
      options: [
        { name: "--confirm-name", description: "Must match the exact source name to confirm deletion.", argument: { name: "name" } },
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [
        `${manifest.bin} docker logs history clear service app_web --dry-run`,
        `${manifest.bin} docker logs history clear service app_web --confirm-name app_web --json`,
      ],
      run: (ctx) => runClear(ctx),
    },
  ],
};
