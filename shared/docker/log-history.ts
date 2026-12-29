/**
 * Local Docker container and Swarm service log history (spec 0115).
 *
 * Stores per-source configuration, incremental collection cursors, daily JSONL
 * file metadata and Engine rotation gaps in `service.db` (migration 0010),
 * while writing the raw JSONL lines under `~/.setupvibe/docker-logs/` with
 * 0700 directories and 0600 files. Symlinks at any managed path are refused.
 *
 * Crash safety: lines are appended to the daily JSONL file before updating the
 * database cursor. At the start of each pass, `reconcileLogHistorySource` scans
 * any bytes appended past the recorded `size_bytes` and advances the cursor in
 * SQLite so a crash between disk write and DB commit neither duplicates nor
 * drops lines.
 */
import type { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  existsSync,
  fchmodSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  renameSync,
  rmSync,
  statSync,
  truncateSync,
  unlinkSync,
  writeSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { getPath, readSettings } from "../core/config/settings.ts";
import { statePath } from "../state/store.ts";
import { maskSecrets } from "../state/log.ts";
import type { ServiceLog } from "../service/log.ts";
import { DockerClient, DockerUnavailable } from "../service/sources/docker.ts";
import {
  DockerLogsError,
  parseLogLine,
  type LogLine,
  type LogStreamKind,
  type LogTargetKind,
} from "./logs.ts";

/** Default retention window in days when enabling a source. */
export const DEFAULT_RETENTION_DAYS = 7;

/** Minimum allowed retention window in days. */
export const MIN_RETENTION_DAYS = 1;

/** Maximum allowed retention window in days. */
export const MAX_RETENTION_DAYS = 90;

/** Default global disk cap in megabytes (`service.docker_logs_max_mb`). */
export const DEFAULT_DOCKER_LOGS_MAX_MB = 500;

/** Default page size for history reads. */
export const DEFAULT_HISTORY_READ_LIMIT = 200;

/** Maximum page size for CLI and HTTP API history reads. */
export const MAX_HISTORY_READ_LIMIT = 5000;

/** Maximum page size for MCP history reads. */
export const MAX_MCP_HISTORY_READ_LIMIT = 1000;

/** Maximum lines collected per source in a single collector pass. */
export const DEFAULT_MAX_LINES_PER_PASS = 2000;

/** Maximum bytes collected per source in a single collector pass (2 MiB). */
export const DEFAULT_MAX_BYTES_PER_PASS = 2 * 1024 * 1024;

/** Timeout per source collection pass in milliseconds. */
export const DEFAULT_SOURCE_TIMEOUT_MS = 15_000;

/** Chunk size for streaming reads from daily JSONL files (64 KiB). */
const READ_CHUNK_BYTES = 64 * 1024;

/** Batch size before flushing to disk and DB during a collection pass. */
const COLLECT_FLUSH_BATCH = 100;

/** Standard warning surfaced on CLI, API, web and TUI about sensitive data in logs. */
export const SENSITIVE_DATA_WARNING =
  "Saved container and service logs may contain sensitive data (tokens, passwords, personal data). Files are stored locally with 0600 permissions.";

export type DockerLogHistoryErrorCode =
  | "not_found"
  | "invalid_argument"
  | "invalid_path"
  | "docker_disabled"
  | "swarm_inactive"
  | "engine_error";

/** Typed error for Docker log history operations. */
export class DockerLogHistoryError extends Error {
  readonly status: 400 | 403 | 404 | 409 | 502;
  constructor(
    readonly code: DockerLogHistoryErrorCode,
    message: string,
    status?: 400 | 403 | 404 | 409 | 502,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DockerLogHistoryError";
    this.status =
      status ??
      (code === "not_found"
        ? 404
        : code === "docker_disabled"
          ? 403
          : code === "swarm_inactive"
            ? 409
            : code === "engine_error"
              ? 502
              : 400);
  }
}

/** One persisted log line read back from a daily JSONL file. */
export interface LogHistoryEntry {
  ts: string;
  stream: LogStreamKind;
  line: string;
  truncated?: boolean;
  task?: string;
  task_id?: string;
  node?: string;
}

/** Row summary of a configured log history source. */
export interface LogHistorySourceSummary {
  id: number;
  kind: LogTargetKind;
  source_key: string;
  target_id: string | null;
  enabled: boolean;
  retention_days: number;
  cursor_ts: string | null;
  last_collected_at: string | null;
  last_error: string | null;
  total_lines: number;
  total_bytes: number;
  days_count: number;
  created_at: string;
  updated_at: string;
}

/** Daily file metadata for a source. */
export interface LogHistoryDaySummary {
  day: string;
  file_rel: string;
  line_count: number;
  size_bytes: number;
  first_ts: string | null;
  last_ts: string | null;
  updated_at: string;
}

/** Recorded gap where the Engine discarded lines before collection resumed. */
export interface LogHistoryGap {
  id: number;
  from_ts: string;
  to_ts: string;
  reason: string;
  recorded_at: string;
}

/** Result of listing all configured sources. */
export interface LogHistorySourcesResult {
  sources: LogHistorySourceSummary[];
  total_bytes: number;
  max_bytes: number;
  max_mb: number;
  sensitive_data_warning: string;
}

/** Detailed view of a single source with its days and gaps. */
export interface LogHistoryShowResult {
  source: LogHistorySourceSummary;
  days: LogHistoryDaySummary[];
  gaps: LogHistoryGap[];
  max_bytes: number;
  max_mb: number;
  sensitive_data_warning: string;
}

/** Filter and pagination options for reading saved log history. */
export interface ReadLogHistoryOptions {
  from?: string;
  to?: string;
  day?: string;
  query?: string;
  stream?: LogStreamKind;
  limit?: number;
  maxLimit?: number;
  cursor?: string;
  now?: () => number;
  baseDir?: string;
}

/** Paginated result of reading saved log history. */
export interface ReadLogHistoryResult {
  kind: LogTargetKind;
  source_key: string;
  entries: LogHistoryEntry[];
  next_cursor: string | null;
  gaps: LogHistoryGap[];
  corrupt_lines: number;
  sensitive_data_warning: string;
}

/** Options for one collection pass of a source. */
export interface CollectSourceOptions {
  now?: () => number;
  signal?: AbortSignal;
  maxLinesPerPass?: number;
  maxBytesPerPass?: number;
  timeoutMs?: number;
  log?: ServiceLog;
  baseDir?: string;
}

/** Result of collecting one source. */
export interface CollectSourceResult {
  sourceId: number;
  writtenLines: number;
  writtenBytes: number;
  hitLimit: boolean;
  gapRecorded: boolean;
  skipped?: boolean;
  error?: string;
}

/** Options for retention and global size pruning. */
export interface PruneOptions {
  nowMs?: number;
  maxBytes?: number;
  baseDir?: string;
  activeSourceIds?: ReadonlySet<number>;
}

/** Result of a pruning run. */
export interface PruneResult {
  removedDays: number;
  removedBytes: number;
  trimmedDays: number;
  totalBytes: number;
}

/** Result of clearing a source's history. */
export interface ClearHistoryResult {
  kind: LogTargetKind;
  source_key: string;
  removed_days: number;
  removed_lines: number;
  removed_bytes: number;
  size_bytes: number;
}

/* ---------------------------------------------------------- Paths & safety */

/** Root directory for local Docker log history files (`~/.setupvibe/docker-logs`). */
export function dockerLogsDir(): string {
  return statePath("docker-logs");
}

/** Configured global disk cap in megabytes from `service.docker_logs_max_mb`. */
export function dockerLogsMaxMb(): number {
  try {
    const raw = getPath(readSettings(), "service.docker_logs_max_mb");
    if (typeof raw === "number" && Number.isInteger(raw) && raw >= 1) return raw;
  } catch {
    // Fall back to default when settings.json is unreadable.
  }
  return DEFAULT_DOCKER_LOGS_MAX_MB;
}

/** Configured global disk cap in bytes. */
export function dockerLogsMaxBytes(maxMb = dockerLogsMaxMb()): number {
  return maxMb * 1024 * 1024;
}

/**
 * Deterministic, traversal-proof, collision-free folder name for a source.
 * Combines a sanitized prefix (max 40 chars) with 16 hex chars of SHA-256 over
 * `(kind, sourceKey)` so names like `a/b` and `a_b` never collide.
 */
export function sourceDirName(kind: LogTargetKind, sourceKey: string): string {
  const hash = createHash("sha256").update(`${kind}\0${sourceKey}`).digest("hex").slice(0, 16);
  const cleaned = sourceKey
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/\.{2,}/g, "_")
    .replace(/^[._-]+/, "")
    .slice(0, 40);
  const label = cleaned || "source";
  return `${kind}-${label}-${hash}`;
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates that a day string is a strict `YYYY-MM-DD` UTC calendar date. */
export function validateDay(day: string): string {
  const trimmed = day.trim();
  if (!DAY_RE.test(trimmed)) {
    throw new DockerLogHistoryError("invalid_argument", `Invalid day "${day}". Expected YYYY-MM-DD.`);
  }
  const parsed = Date.parse(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed) || new Date(parsed).toISOString().slice(0, 10) !== trimmed) {
    throw new DockerLogHistoryError("invalid_argument", `Invalid calendar day "${day}".`);
  }
  return trimmed;
}

/** Validates retention days in [1, 90]. */
export function validateRetentionDays(days: number): number {
  if (!Number.isInteger(days) || days < MIN_RETENTION_DAYS || days > MAX_RETENTION_DAYS) {
    throw new DockerLogHistoryError(
      "invalid_argument",
      `Retention days must be a whole number between ${MIN_RETENTION_DAYS} and ${MAX_RETENTION_DAYS} (got ${String(days)}).`,
    );
  }
  return days;
}

/** Validates target kind (`container` or `service`). */
export function validateKind(kind: string): LogTargetKind {
  if (kind !== "container" && kind !== "service") {
    throw new DockerLogHistoryError("invalid_argument", `Invalid target kind "${kind}". Expected "container" or "service".`);
  }
  return kind;
}

/** Validates stream filter (`stdout`, `stderr`, `tty`). */
export function validateStream(stream: string): LogStreamKind {
  if (stream !== "stdout" && stream !== "stderr" && stream !== "tty") {
    throw new DockerLogHistoryError("invalid_argument", `Invalid stream "${stream}". Expected stdout, stderr or tty.`);
  }
  return stream;
}

/** Refuses any symbolic link at `targetPath`. */
function assertNotSymlink(targetPath: string): void {
  let st: ReturnType<typeof lstatSync>;
  try {
    st = lstatSync(targetPath);
  } catch (e) {
    if ((e as { code?: string }).code === "ENOENT") return;
    throw e;
  }
  if (st.isSymbolicLink()) {
    throw new DockerLogHistoryError("invalid_path", `Refusing symbolic link at ${targetPath}.`);
  }
}

/** Resolves `relPath` inside `baseDir`, refusing traversal or paths outside `baseDir`. */
function resolveSafeLogPath(baseDir: string, relPath: string): string {
  if (!relPath || isAbsolute(relPath) || relPath.includes("\0")) {
    throw new DockerLogHistoryError("invalid_path", `Invalid relative log path "${relPath}".`);
  }
  const absBase = resolve(baseDir);
  const absTarget = resolve(absBase, relPath);
  if (absTarget !== absBase && !absTarget.startsWith(`${absBase}${sep}`)) {
    throw new DockerLogHistoryError("invalid_path", `Path "${relPath}" escapes the log history directory.`);
  }
  return absTarget;
}

/** Ensures a directory exists, is not a symlink, and has mode 0700. */
function ensureSecureDir(dirPath: string): void {
  assertNotSymlink(dirPath);
  if (existsSync(dirPath)) {
    const st = lstatSync(dirPath);
    if (!st.isDirectory()) {
      throw new DockerLogHistoryError("invalid_path", `Expected a directory at ${dirPath}.`);
    }
    if ((st.mode & 0o777) !== 0o700) chmodSync(dirPath, 0o700);
    return;
  }
  mkdirSync(dirPath, { recursive: true, mode: 0o700 });
  chmodSync(dirPath, 0o700);
}

/** Ensures both the root `docker-logs` directory and a source subdirectory are 0700 and symlink-free. */
function ensureSecureLogDirs(baseDir: string, srcDir: string): void {
  ensureSecureDir(baseDir);
  ensureSecureDir(srcDir);
}

const NOFOLLOW_FLAG = typeof fsConstants.O_NOFOLLOW === "number" ? fsConstants.O_NOFOLLOW : 0;

interface AppendFileResult {
  fileAbs: string;
  sizeBytes: number;
  prevSize: number;
  existedBefore: boolean;
}

/**
 * Appends UTF-8 data to a day file, refusing symlinks and enforcing mode 0600.
 * If the existing file does not end with `\n` (e.g. truncated line after crash),
 * a separating `\n` is written first so the next valid line is never glued to it.
 */
function appendJsonlSecure(filePath: string, content: string): AppendFileResult {
  assertNotSymlink(dirname(filePath));
  assertNotSymlink(filePath);
  const existedBefore = existsSync(filePath);
  let fd: number;
  try {
    fd = openSync(filePath, fsConstants.O_RDWR | fsConstants.O_APPEND | fsConstants.O_CREAT | NOFOLLOW_FLAG, 0o600);
  } catch (e) {
    if ((e as { code?: string }).code === "ELOOP") {
      throw new DockerLogHistoryError("invalid_path", `Refusing symbolic link at ${filePath}.`);
    }
    throw e;
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) {
      throw new DockerLogHistoryError("invalid_path", `Expected a regular file at ${filePath}.`);
    }
    if ((st.mode & 0o777) !== 0o600) fchmodSync(fd, 0o600);
    const prevSize = st.size;
    let payload = content;
    if (prevSize > 0) {
      const lastByte = Buffer.allocUnsafe(1);
      const n = readSync(fd, lastByte, 0, 1, prevSize - 1);
      if (n === 1 && lastByte[0] !== 0x0a) {
        payload = `\n${content}`;
      }
    }
    const buf = Buffer.from(payload, "utf8");
    let written = 0;
    while (written < buf.byteLength) {
      written += writeSync(fd, buf, written, buf.byteLength - written);
    }
    return { fileAbs: filePath, sizeBytes: fstatSync(fd).size, prevSize, existedBefore };
  } finally {
    closeSync(fd);
  }
}

/** Discards bytes appended to a day file if a concurrent clear bumped the source generation. */
function rollbackAppendedFile(res: AppendFileResult): void {
  if (!existsSync(res.fileAbs)) return;
  try {
    assertNotSymlink(res.fileAbs);
    if (!res.existedBefore || res.prevSize === 0) {
      unlinkSync(res.fileAbs);
    } else {
      truncateSync(res.fileAbs, res.prevSize);
    }
  } catch {
    // Best-effort rollback if the file was concurrently removed.
  }
}

/** Safely deletes a single regular file inside `baseDir`, refusing symlinks or outside paths. */
function safeUnlinkInside(baseDir: string, relPath: string): boolean {
  assertNotSymlink(baseDir);
  const abs = resolveSafeLogPath(baseDir, relPath);
  const parent = dirname(abs);
  if (parent !== resolve(baseDir)) assertNotSymlink(parent);
  assertNotSymlink(abs);
  if (!existsSync(abs)) return false;
  const st = lstatSync(abs);
  if (!st.isFile()) {
    throw new DockerLogHistoryError("invalid_path", `Refusing to remove non-file at ${abs}.`);
  }
  unlinkSync(abs);
  return true;
}

/* ----------------------------------------------------------- Timestamps */

const RFC3339_RE = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/;
const DURATION_UNITS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400 };

/**
 * Normalizes an ISO 8601 / RFC3339Nano timestamp to canonical 30-char UTC
 * (`YYYY-MM-DDTHH:MM:SS.nnnnnnnnnZ`) so lexicographical comparison is exact
 * down to the nanosecond.
 */
export function normalizeUtcTimestamp(raw: string): string {
  const trimmed = raw.trim();
  const match = RFC3339_RE.exec(trimmed);
  if (match) {
    const baseMs = Date.parse(`${match[1]}Z`);
    if (Number.isNaN(baseMs)) throw new DockerLogHistoryError("invalid_argument", `Invalid timestamp "${raw}".`);
    let offsetMs = 0;
    const tz = match[3]!;
    if (tz !== "Z") {
      const sign = tz[0] === "+" ? 1 : -1;
      const hh = Number(tz.slice(1, 3));
      const mm = Number(tz.slice(4, 6));
      offsetMs = sign * (hh * 60 + mm) * 60_000;
    }
    const utcSecMs = baseMs - offsetMs;
    const secIso = new Date(utcSecMs).toISOString().slice(0, 19);
    const nanos = (match[2] ?? "").slice(0, 9).padEnd(9, "0");
    return `${secIso}.${nanos}Z`;
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) {
    throw new DockerLogHistoryError("invalid_argument", `Invalid timestamp "${raw}".`);
  }
  const iso = new Date(ms).toISOString();
  return `${iso.slice(0, 19)}.${iso.slice(20, 23)}000000Z`;
}

/** Parses a user-supplied `--from`/`--to` bound (relative duration, Unix seconds or ISO 8601). */
export function parseTimeBound(raw: string, now: () => number = Date.now): string {
  const trimmed = raw.trim();
  if (!trimmed) throw new DockerLogHistoryError("invalid_argument", "Invalid time value: empty.");
  const rel = /^(\d+)([smhd])$/i.exec(trimmed);
  if (rel) {
    const amount = Number(rel[1]);
    const unit = DURATION_UNITS[rel[2]!.toLowerCase()]!;
    const ms = Math.max(0, now() - amount * unit * 1000);
    return normalizeUtcTimestamp(new Date(ms).toISOString());
  }
  if (/^\d+$/.test(trimmed)) {
    const sec = Number(trimmed);
    return normalizeUtcTimestamp(new Date(sec * 1000).toISOString());
  }
  return normalizeUtcTimestamp(trimmed);
}

function utcDayOf(canonicalTs: string): string {
  return canonicalTs.slice(0, 10);
}

function epochSecOf(canonicalTs: string): number {
  return Math.floor(Date.parse(canonicalTs.slice(0, 19) + "Z") / 1000);
}

/** Deterministic SHA-256 fingerprint of one log entry for cursor boundary deduplication. */
export function entryHash(entry: LogHistoryEntry): string {
  return createHash("sha256")
    .update(`${entry.ts}\0${entry.stream}\0${entry.task ?? ""}\0${entry.task_id ?? ""}\0${entry.node ?? ""}\0${entry.line}`)
    .digest("hex");
}

/* ----------------------------------------------------------- DB helpers */

interface SourceRow {
  id: number;
  kind: LogTargetKind;
  source_key: string;
  target_id: string | null;
  enabled: number;
  retention_days: number;
  cursor_ts: string | null;
  cursor_hash: string | null;
  cursor_count: number;
  cleared_at: string | null;
  generation: number;
  last_collected_at: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

interface CursorRow {
  source_id: number;
  cursor_key: string;
  cursor_ts: string;
  cursor_hash: string | null;
  cursor_count: number;
  updated_at: string;
}

interface DayRow {
  source_id: number;
  day: string;
  file_rel: string;
  line_count: number;
  size_bytes: number;
  first_ts: string | null;
  last_ts: string | null;
  updated_at: string;
}

function findSourceRow(db: Database, kind: LogTargetKind, ref: string): SourceRow | undefined {
  const row = db
    .query("SELECT * FROM docker_log_sources WHERE kind = ? AND (source_key = ? OR target_id = ?) LIMIT 1")
    .get(kind, ref, ref) as SourceRow | null;
  return row ?? undefined;
}

function toSourceSummary(db: Database, row: SourceRow): LogHistorySourceSummary {
  const agg = db
    .query(
      "SELECT COUNT(*) AS days_count, COALESCE(SUM(line_count), 0) AS total_lines, COALESCE(SUM(size_bytes), 0) AS total_bytes FROM docker_log_days WHERE source_id = ?",
    )
    .get(row.id) as { days_count: number; total_lines: number; total_bytes: number };
  return {
    id: row.id,
    kind: row.kind,
    source_key: row.source_key,
    target_id: row.target_id,
    enabled: row.enabled === 1,
    retention_days: row.retention_days,
    cursor_ts: row.cursor_ts,
    last_collected_at: row.last_collected_at,
    last_error: row.last_error,
    total_lines: agg.total_lines,
    total_bytes: agg.total_bytes,
    days_count: agg.days_count,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** Lists all configured log history sources with totals and global cap. */
export function listLogHistorySources(db: Database, maxMb = dockerLogsMaxMb()): LogHistorySourcesResult {
  const rows = db
    .query("SELECT * FROM docker_log_sources ORDER BY kind ASC, source_key ASC")
    .all() as SourceRow[];
  const sources = rows.map((r) => toSourceSummary(db, r));
  const total_bytes = sources.reduce((sum, s) => sum + s.total_bytes, 0);
  return {
    sources,
    total_bytes,
    max_bytes: dockerLogsMaxBytes(maxMb),
    max_mb: maxMb,
    sensitive_data_warning: SENSITIVE_DATA_WARNING,
  };
}

/** Returns detailed info, daily breakdown and recorded gaps for one source. */
export function showLogHistorySource(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  maxMb = dockerLogsMaxMb(),
): LogHistoryShowResult {
  const row = findSourceRow(db, kind, ref);
  if (!row) {
    throw new DockerLogHistoryError("not_found", `No log history configured for ${kind} "${ref}".`);
  }
  const days = db
    .query(
      "SELECT day, file_rel, line_count, size_bytes, first_ts, last_ts, updated_at FROM docker_log_days WHERE source_id = ? ORDER BY day ASC",
    )
    .all(row.id) as LogHistoryDaySummary[];
  const gaps = db
    .query("SELECT id, from_ts, to_ts, reason, recorded_at FROM docker_log_gaps WHERE source_id = ? ORDER BY from_ts ASC, id ASC")
    .all(row.id) as LogHistoryGap[];
  return {
    source: toSourceSummary(db, row),
    days,
    gaps,
    max_bytes: dockerLogsMaxBytes(maxMb),
    max_mb: maxMb,
    sensitive_data_warning: SENSITIVE_DATA_WARNING,
  };
}

/** Resolved Docker target metadata returned when inspecting before enabling or collecting. */
export interface ResolvedDockerTarget {
  kind: LogTargetKind;
  id: string;
  name: string;
  tty: boolean;
}

function engineMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.trim() : `Docker answered ${status}.`;
}

/** Inspects a container or Swarm service on the Docker Engine to resolve its stable name, ID and TTY flag. */
export async function resolveHistoryTarget(
  client: DockerClient,
  kind: LogTargetKind,
  ref: string,
): Promise<ResolvedDockerTarget> {
  if (kind === "service") {
    const info = await client.send("GET", "/info", 5000);
    if (info.status >= 400) {
      throw new DockerLogHistoryError("engine_error", engineMessage(info.body, info.status), 502);
    }
    const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
    if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
      throw new DockerLogHistoryError("swarm_inactive", "Docker Swarm is not active on this machine.", 409);
    }
    const answer = await client.send("GET", `/services/${encodeURIComponent(ref)}`, 5000);
    if (answer.status === 404) {
      throw new DockerLogHistoryError("not_found", `No service "${ref}" on this Docker.`, 404);
    }
    if (answer.status >= 400) {
      throw new DockerLogHistoryError("engine_error", engineMessage(answer.body, answer.status), 502);
    }
    const body = (answer.body ?? {}) as {
      ID?: string;
      Spec?: { Name?: string; TaskTemplate?: { ContainerSpec?: { TTY?: boolean } } };
    };
    const id = body.ID ?? ref;
    const name = body.Spec?.Name?.trim() || ref;
    return { kind: "service", id, name, tty: body.Spec?.TaskTemplate?.ContainerSpec?.TTY === true };
  }

  const answer = await client.send("GET", `/containers/${encodeURIComponent(ref)}/json`, 5000);
  if (answer.status === 404) {
    throw new DockerLogHistoryError("not_found", `No container "${ref}" on this Docker.`, 404);
  }
  if (answer.status >= 400) {
    throw new DockerLogHistoryError("engine_error", engineMessage(answer.body, answer.status), 502);
  }
  const body = (answer.body ?? {}) as { Id?: string; Name?: string; Config?: { Tty?: boolean } };
  const id = body.Id ?? ref;
  const name = (body.Name ?? ref).replace(/^\//, "").trim() || ref;
  return { kind: "container", id, name, tty: body.Config?.Tty === true };
}

/** Enables (or updates retention of) a log history source in `service.db`. */
export function enableLogHistorySource(
  db: Database,
  target: { kind: LogTargetKind; sourceKey: string; targetId: string | null },
  retentionDays = DEFAULT_RETENTION_DAYS,
  now: () => number = Date.now,
): LogHistorySourceSummary {
  const days = validateRetentionDays(retentionDays);
  const nowIso = new Date(now()).toISOString();
  const existing = db
    .query("SELECT * FROM docker_log_sources WHERE kind = ? AND source_key = ?")
    .get(target.kind, target.sourceKey) as SourceRow | null;
  if (existing) {
    db.query(
      "UPDATE docker_log_sources SET enabled = 1, retention_days = ?, target_id = COALESCE(?, target_id), last_error = NULL, updated_at = ? WHERE id = ?",
    ).run(days, target.targetId, nowIso, existing.id);
    const updated = db.query("SELECT * FROM docker_log_sources WHERE id = ?").get(existing.id) as SourceRow;
    return toSourceSummary(db, updated);
  }
  db.query(
    `INSERT INTO docker_log_sources (kind, source_key, target_id, enabled, retention_days, cursor_count, created_at, updated_at)
     VALUES (?, ?, ?, 1, ?, 0, ?, ?)`,
  ).run(target.kind, target.sourceKey, target.targetId, days, nowIso, nowIso);
  const created = db
    .query("SELECT * FROM docker_log_sources WHERE kind = ? AND source_key = ?")
    .get(target.kind, target.sourceKey) as SourceRow;
  return toSourceSummary(db, created);
}

/** Disables collection for a source while keeping existing files on disk. */
export function disableLogHistorySource(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  now: () => number = Date.now,
): LogHistorySourceSummary {
  const existing = findSourceRow(db, kind, ref);
  if (!existing) {
    throw new DockerLogHistoryError("not_found", `No log history configured for ${kind} "${ref}".`);
  }
  const nowIso = new Date(now()).toISOString();
  db.query("UPDATE docker_log_sources SET enabled = 0, updated_at = ? WHERE id = ?").run(nowIso, existing.id);
  const updated = db.query("SELECT * FROM docker_log_sources WHERE id = ?").get(existing.id) as SourceRow;
  return toSourceSummary(db, updated);
}

/**
 * Clears all saved files, daily rows, cursors and gaps for a source, bumping its
 * generation counter and recording `cleared_at` so future passes only collect
 * lines newer than the clear moment and any in-flight pass discards stale writes.
 */
export function clearLogHistorySource(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  options: { baseDir?: string; now?: () => number } = {},
): ClearHistoryResult {
  const existing = findSourceRow(db, kind, ref);
  if (!existing) {
    throw new DockerLogHistoryError("not_found", `No log history configured for ${kind} "${ref}".`);
  }
  const baseDir = options.baseDir ?? dockerLogsDir();
  const days = db
    .query("SELECT day, file_rel, line_count, size_bytes FROM docker_log_days WHERE source_id = ?")
    .all(existing.id) as Array<{ day: string; file_rel: string; line_count: number; size_bytes: number }>;

  let removedLines = 0;
  let removedBytes = 0;
  for (const d of days) {
    removedLines += d.line_count;
    removedBytes += d.size_bytes;
  }

  const nowMs = (options.now ?? Date.now)();
  const nowIso = new Date(nowMs).toISOString();
  const clearedAt = normalizeUtcTimestamp(nowIso);

  // Bump generation and clear DB rows first so any concurrent collector cannot commit stale data.
  db.transaction(() => {
    db.query("DELETE FROM docker_log_days WHERE source_id = ?").run(existing.id);
    db.query("DELETE FROM docker_log_gaps WHERE source_id = ?").run(existing.id);
    db.query("DELETE FROM docker_log_cursors WHERE source_id = ?").run(existing.id);
    db.query(
      "UPDATE docker_log_sources SET cursor_ts = NULL, cursor_hash = NULL, cursor_count = 0, cleared_at = ?, generation = generation + 1, updated_at = ? WHERE id = ?",
    ).run(clearedAt, nowIso, existing.id);
  })();

  for (const d of days) {
    if (existsSync(baseDir)) {
      safeUnlinkInside(baseDir, d.file_rel);
    }
  }
  // Remove any leftover .jsonl files in the source folder if it exists and is safe.
  const srcRel = sourceDirName(existing.kind, existing.source_key);
  if (existsSync(baseDir)) {
    assertNotSymlink(baseDir);
    const srcAbs = resolveSafeLogPath(baseDir, srcRel);
    if (existsSync(srcAbs)) {
      assertNotSymlink(srcAbs);
      for (const name of readdirSync(srcAbs)) {
        if (name.endsWith(".jsonl")) {
          safeUnlinkInside(baseDir, `${srcRel}/${name}`);
        }
      }
      try {
        if (readdirSync(srcAbs).length === 0) rmSync(srcAbs, { recursive: false });
      } catch {
        // Leave directory if non-empty or removed concurrently.
      }
    }
  }

  return {
    kind: existing.kind,
    source_key: existing.source_key,
    removed_days: days.length,
    removed_lines: removedLines,
    removed_bytes: removedBytes,
    size_bytes: 0,
  };
}

/* ------------------------------------------- Chunked JSONL file reading */

interface ParsedLineWithOffsets {
  entry: LogHistoryEntry | null;
  startOffset: number;
  nextOffset: number;
}

/**
 * Iterates lines of a daily JSONL file from `startOffset` in fixed 64 KiB chunks,
 * never loading the full day into memory. Refuses symlinks.
 */
function* iterateJsonlLines(filePath: string, startOffset = 0): Generator<ParsedLineWithOffsets> {
  assertNotSymlink(dirname(filePath));
  assertNotSymlink(filePath);
  let fd: number;
  try {
    fd = openSync(filePath, fsConstants.O_RDONLY | NOFOLLOW_FLAG);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ENOENT") return;
    if (code === "ELOOP") throw new DockerLogHistoryError("invalid_path", `Refusing symbolic link at ${filePath}.`);
    throw e;
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) {
      throw new DockerLogHistoryError("invalid_path", `Expected a regular file at ${filePath}.`);
    }
    const buf = Buffer.allocUnsafe(READ_CHUNK_BYTES);
    let filePos = Math.max(0, startOffset);
    let carry = Buffer.alloc(0);
    let lineStartOffset = filePos;

    for (;;) {
      const n = readSync(fd, buf, 0, READ_CHUNK_BYTES, filePos);
      if (n <= 0) break;
      filePos += n;
      const chunk = carry.byteLength > 0 ? Buffer.concat([carry, buf.subarray(0, n)]) : buf.subarray(0, n);
      let scan = 0;
      for (;;) {
        const nl = chunk.indexOf(0x0a, scan);
        if (nl === -1) break;
        const lineBuf = chunk.subarray(scan, nl);
        const lineByteLen = nl - scan + 1;
        const nextOffset = lineStartOffset + lineByteLen;
        if (lineBuf.byteLength > 0) {
          yield {
            entry: parseStoredEntry(lineBuf.toString("utf8")),
            startOffset: lineStartOffset,
            nextOffset,
          };
        }
        lineStartOffset = nextOffset;
        scan = nl + 1;
      }
      carry = scan < chunk.byteLength ? Buffer.from(chunk.subarray(scan)) : Buffer.alloc(0);
    }

    if (carry.byteLength > 0) {
      yield {
        entry: parseStoredEntry(carry.toString("utf8")),
        startOffset: lineStartOffset,
        nextOffset: lineStartOffset + carry.byteLength,
      };
    }
  } finally {
    closeSync(fd);
  }
}

function parseStoredEntry(raw: string): LogHistoryEntry | null {
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (!obj || typeof obj !== "object") return null;
    if (typeof obj.ts !== "string" || typeof obj.line !== "string") return null;
    const stream = obj.stream === "stderr" || obj.stream === "tty" ? obj.stream : obj.stream === "stdout" ? "stdout" : null;
    if (!stream) return null;
    return {
      ts: normalizeUtcTimestamp(obj.ts),
      stream,
      line: obj.line,
      ...(obj.truncated === true ? { truncated: true } : {}),
      ...(typeof obj.task === "string" && obj.task ? { task: obj.task } : {}),
      ...(typeof obj.task_id === "string" && obj.task_id ? { task_id: obj.task_id } : {}),
      ...(typeof obj.node === "string" && obj.node ? { node: obj.node } : {}),
    };
  } catch {
    return null;
  }
}

/* ------------------------------------------- Crash reconciliation */

interface CursorState {
  cursorTs: string;
  cursorHash: string | null;
  cursorCount: number;
}

function advanceCursor(prev: CursorState | undefined, entry: LogHistoryEntry): CursorState {
  const h = entryHash(entry);
  if (!prev || entry.ts > prev.cursorTs) {
    return { cursorTs: entry.ts, cursorHash: h, cursorCount: 1 };
  }
  if (entry.ts === prev.cursorTs) {
    if (h === prev.cursorHash) {
      return { cursorTs: prev.cursorTs, cursorHash: prev.cursorHash, cursorCount: prev.cursorCount + 1 };
    }
    return { cursorTs: prev.cursorTs, cursorHash: h, cursorCount: 1 };
  }
  return prev;
}

function loadSourceCursors(db: Database, sourceId: number): Map<string, CursorRow> {
  const rows = db
    .query("SELECT * FROM docker_log_cursors WHERE source_id = ?")
    .all(sourceId) as CursorRow[];
  return new Map(rows.map((r) => [r.cursor_key, r]));
}

/**
 * Reconciles on-disk daily JSONL files with `docker_log_days`,
 * `docker_log_cursors` and `docker_log_sources` for a source. If a previous run
 * crashed after appending to disk and before committing the DB cursor, this
 * scans only the extra bytes past `size_bytes` and advances the right per-task
 * cursor in SQLite so nothing is duplicated or lost.
 */
export function reconcileLogHistorySource(
  db: Database,
  sourceId: number,
  options: { baseDir?: string; now?: () => number } = {},
): void {
  const source = db.query("SELECT * FROM docker_log_sources WHERE id = ?").get(sourceId) as SourceRow | null;
  if (!source) return;
  const expectedGeneration = source.generation;
  const baseDir = options.baseDir ?? dockerLogsDir();
  if (!existsSync(baseDir)) return;
  assertNotSymlink(baseDir);

  const srcRel = sourceDirName(source.kind, source.source_key);
  const srcAbs = resolveSafeLogPath(baseDir, srcRel);
  if (!existsSync(srcAbs)) return;
  assertNotSymlink(srcAbs);

  const diskFiles = readdirSync(srcAbs)
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name))
    .sort();
  if (!diskFiles.length) return;

  const dayRows = new Map(
    (db.query("SELECT * FROM docker_log_days WHERE source_id = ?").all(sourceId) as DayRow[]).map((r) => [r.day, r]),
  );

  const existingCursors = loadSourceCursors(db, sourceId);
  const cursorMap = new Map<string, CursorState>();
  for (const [k, row] of existingCursors) {
    cursorMap.set(k, { cursorTs: row.cursor_ts, cursorHash: row.cursor_hash, cursorCount: row.cursor_count });
  }
  const touchedCursorKeys = new Set<string>();
  const nowIso = new Date((options.now ?? Date.now)()).toISOString();

  const updates: Array<{
    day: string;
    fileRel: string;
    lineCount: number;
    sizeBytes: number;
    firstTs: string | null;
    lastTs: string | null;
  }> = [];

  for (const fileName of diskFiles) {
    const day = fileName.slice(0, 10);
    const fileRel = `${srcRel}/${fileName}`;
    const fileAbs = resolveSafeLogPath(baseDir, fileRel);
    assertNotSymlink(fileAbs);
    const diskSize = lstatSync(fileAbs).size;
    const existing = dayRows.get(day);
    if (existing && existing.size_bytes === diskSize) continue;

    const scanFrom = existing && diskSize > existing.size_bytes ? existing.size_bytes : 0;
    let lineCount = scanFrom > 0 && existing ? existing.line_count : 0;
    let firstTs = scanFrom > 0 && existing ? existing.first_ts : null;
    let lastTs = scanFrom > 0 && existing ? existing.last_ts : null;

    for (const item of iterateJsonlLines(fileAbs, scanFrom)) {
      if (!item.entry) continue;
      lineCount += 1;
      if (!firstTs || item.entry.ts < firstTs) firstTs = item.entry.ts;
      if (!lastTs || item.entry.ts > lastTs) lastTs = item.entry.ts;
      const cursorKey = source.kind === "service" ? (item.entry.task_id ?? item.entry.task ?? "") : "";
      const next = advanceCursor(cursorMap.get(cursorKey), item.entry);
      cursorMap.set(cursorKey, next);
      touchedCursorKeys.add(cursorKey);
    }

    updates.push({ day, fileRel, lineCount, sizeBytes: diskSize, firstTs, lastTs });
  }

  if (!updates.length) return;

  db.transaction(() => {
    const genRow = db.query("SELECT generation FROM docker_log_sources WHERE id = ?").get(sourceId) as { generation: number } | null;
    if (!genRow || genRow.generation !== expectedGeneration) return;

    const upsertDay = db.query(`
      INSERT INTO docker_log_days (source_id, day, file_rel, line_count, size_bytes, first_ts, last_ts, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(source_id, day) DO UPDATE SET
        file_rel = excluded.file_rel,
        line_count = excluded.line_count,
        size_bytes = excluded.size_bytes,
        first_ts = CASE
          WHEN docker_log_days.first_ts IS NULL THEN excluded.first_ts
          WHEN excluded.first_ts IS NULL THEN docker_log_days.first_ts
          WHEN excluded.first_ts < docker_log_days.first_ts THEN excluded.first_ts
          ELSE docker_log_days.first_ts
        END,
        last_ts = CASE
          WHEN docker_log_days.last_ts IS NULL THEN excluded.last_ts
          WHEN excluded.last_ts IS NULL THEN docker_log_days.last_ts
          WHEN excluded.last_ts > docker_log_days.last_ts THEN excluded.last_ts
          ELSE docker_log_days.last_ts
        END,
        updated_at = excluded.updated_at
    `);
    for (const u of updates) {
      upsertDay.run(sourceId, u.day, u.fileRel, u.lineCount, u.sizeBytes, u.firstTs, u.lastTs, nowIso);
    }

    const upsertCursor = db.query(`
      INSERT INTO docker_log_cursors (source_id, cursor_key, cursor_ts, cursor_hash, cursor_count, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(source_id, cursor_key) DO UPDATE SET
        cursor_ts = excluded.cursor_ts,
        cursor_hash = excluded.cursor_hash,
        cursor_count = excluded.cursor_count,
        updated_at = excluded.updated_at
    `);
    for (const key of touchedCursorKeys) {
      const c = cursorMap.get(key);
      if (c) upsertCursor.run(sourceId, key, c.cursorTs, c.cursorHash, c.cursorCount, nowIso);
    }

    const maxCursor = db
      .query("SELECT cursor_ts, cursor_hash, cursor_count FROM docker_log_cursors WHERE source_id = ? ORDER BY cursor_ts DESC LIMIT 1")
      .get(sourceId) as { cursor_ts: string; cursor_hash: string | null; cursor_count: number } | null;
    if (maxCursor) {
      db.query(
        "UPDATE docker_log_sources SET cursor_ts = ?, cursor_hash = ?, cursor_count = ?, updated_at = ? WHERE id = ?",
      ).run(maxCursor.cursor_ts, maxCursor.cursor_hash, maxCursor.cursor_count, nowIso, sourceId);
    }
  })();
}

/**
 * Reads the exact ordered hashes already persisted at `cursor.cursor_ts` for a
 * given `cursorKey` from the tail of its day file (falling back to DB cursor
 * metadata if the day file was pruned).
 */
function loadSavedHashesAtCursor(
  db: Database,
  sourceId: number,
  cursorKey: string,
  cursor: { cursor_ts: string; cursor_hash: string | null; cursor_count: number } | undefined,
  baseDir: string,
): string[] {
  if (!cursor?.cursor_ts) return [];
  const day = utcDayOf(cursor.cursor_ts);
  const dayRow = db
    .query("SELECT file_rel, size_bytes FROM docker_log_days WHERE source_id = ? AND day = ?")
    .get(sourceId, day) as { file_rel: string; size_bytes: number } | null;
  if (dayRow && existsSync(baseDir)) {
    const abs = resolveSafeLogPath(baseDir, dayRow.file_rel);
    if (existsSync(abs)) {
      const tailStart = Math.max(0, dayRow.size_bytes - READ_CHUNK_BYTES);
      const hashes: string[] = [];
      for (const item of iterateJsonlLines(abs, tailStart)) {
        if (!item.entry || item.entry.ts !== cursor.cursor_ts) continue;
        if (cursorKey !== "" && item.entry.task_id !== cursorKey && !(!item.entry.task_id && item.entry.task === cursorKey)) {
          continue;
        }
        hashes.push(entryHash(item.entry));
      }
      if (hashes.length > 0) return hashes;
    }
  }
  if (cursor.cursor_hash) {
    return Array.from({ length: Math.max(1, cursor.cursor_count || 1) }, () => cursor.cursor_hash!);
  }
  return [];
}

/* ------------------------------------------- Docker stream chunk decoder */

class StreamLogDecoder {
  private buffer: Uint8Array = new Uint8Array(0);
  private readonly partials: Record<LogStreamKind, string> = { stdout: "", stderr: "", tty: "" };
  private readonly decoders: Record<LogStreamKind, TextDecoder> = {
    stdout: new TextDecoder(),
    stderr: new TextDecoder(),
    tty: new TextDecoder(),
  };

  constructor(
    private readonly tty: boolean,
    private readonly isService: boolean,
  ) {}

  private append(chunk: Uint8Array): void {
    if (!chunk.byteLength) return;
    if (!this.buffer.byteLength) {
      this.buffer = chunk;
      return;
    }
    const next = new Uint8Array(this.buffer.byteLength + chunk.byteLength);
    next.set(this.buffer, 0);
    next.set(chunk, this.buffer.byteLength);
    this.buffer = next;
  }

  private pushText(stream: LogStreamKind, text: string, out: LogLine[]): void {
    const combined = this.partials[stream] + text;
    const parts = combined.split("\n");
    this.partials[stream] = parts.pop() ?? "";
    for (const part of parts) out.push(parseLogLine(part, stream, this.isService));
  }

  push(chunk: Uint8Array): LogLine[] {
    const out: LogLine[] = [];
    if (this.tty) {
      this.pushText("tty", this.decoders.tty.decode(chunk, { stream: true }), out);
      return out;
    }
    this.append(chunk);
    let offset = 0;
    while (this.buffer.byteLength - offset >= 8) {
      const header = this.buffer.subarray(offset, offset + 8);
      const streamByte = header[0]!;
      const length = new DataView(header.buffer, header.byteOffset, 8).getUint32(4, false);
      if (this.buffer.byteLength - offset < 8 + length) break;
      const payload = this.buffer.subarray(offset + 8, offset + 8 + length);
      offset += 8 + length;
      const stream: LogStreamKind = streamByte === 2 ? "stderr" : "stdout";
      this.pushText(stream, this.decoders[stream].decode(payload, { stream: true }), out);
    }
    if (offset > 0) this.buffer = this.buffer.subarray(offset);
    return out;
  }

  flush(): LogLine[] {
    const out: LogLine[] = [];
    if (this.tty) {
      const tail = this.decoders.tty.decode();
      if (tail) this.pushText("tty", tail, out);
    } else {
      if (this.buffer.byteLength > 0) {
        this.pushText("stdout", this.decoders.stdout.decode(this.buffer, { stream: true }), out);
        this.buffer = new Uint8Array(0);
      }
      for (const stream of ["stdout", "stderr"] as const) {
        const tail = this.decoders[stream].decode();
        if (tail) this.pushText(stream, tail, out);
      }
    }
    for (const stream of ["stdout", "stderr", "tty"] as const) {
      if (this.partials[stream]) {
        out.push(parseLogLine(this.partials[stream], stream, this.isService));
        this.partials[stream] = "";
      }
    }
    return out;
  }
}

/* ------------------------------------------- Incremental collector */

function isOperationalError(err: unknown): boolean {
  if (err instanceof DockerUnavailable || err instanceof DockerLogsError || err instanceof DockerLogHistoryError) return true;
  const code = (err as { code?: string })?.code;
  return typeof code === "string" && /^(ENOENT|EACCES|EPERM|ENOSPC|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ELOOP)$/.test(code);
}

interface DockerTaskInfo {
  ID: string;
  ServiceID?: string;
  Slot?: number;
  NodeID?: string;
  Name?: string;
  Spec?: { ContainerSpec?: { TTY?: boolean } };
}

interface PendingGap {
  from_ts: string;
  to_ts: string;
  reason: string;
  recorded_at: string;
}

interface ReadStreamResult {
  entries: LogHistoryEntry[];
  gap: PendingGap | null;
  nextCursor: CursorState | undefined;
  linesCollected: number;
  bytesCollected: number;
  hitLimit: boolean;
  notFound?: boolean;
}

async function readTargetLogStream(args: {
  client: DockerClient;
  streamPath: string;
  tty: boolean;
  isService: boolean;
  taskMeta?: { id: string; fallbackName: string };
  prevCursor: CursorRow | undefined;
  savedAtCursor: string[];
  retentionCutoffTs: string;
  clearedAt: string | null;
  maxLines: number;
  maxBytes: number;
  combinedSignal: AbortSignal;
  userSignal?: AbortSignal;
  allowNotFound?: boolean;
  now: () => number;
  onEntry?: (entry: LogHistoryEntry, nextCursor: CursorState, gap: PendingGap | null) => boolean;
}): Promise<ReadStreamResult> {
  const {
    client,
    streamPath,
    tty,
    isService,
    taskMeta,
    prevCursor,
    savedAtCursor,
    retentionCutoffTs,
    clearedAt,
    maxLines,
    maxBytes,
    combinedSignal,
    userSignal,
    allowNotFound,
    now,
    onEntry,
  } = args;

  const streamController = new AbortController();
  const reqSignal = AbortSignal.any([combinedSignal, streamController.signal]);

  const response = await client.stream(streamPath, reqSignal);
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (response.status === 404) {
      if (allowNotFound) {
        return {
          entries: [],
          gap: null,
          nextCursor: prevCursor
            ? { cursorTs: prevCursor.cursor_ts, cursorHash: prevCursor.cursor_hash, cursorCount: prevCursor.cursor_count }
            : undefined,
          linesCollected: 0,
          bytesCollected: 0,
          hitLimit: false,
          notFound: true,
        };
      }
      throw new DockerLogHistoryError("not_found", engineMessage(body, response.status), 404);
    }
    throw new DockerLogHistoryError("engine_error", engineMessage(body, response.status), 502);
  }

  const decoder = new StreamLogDecoder(tty, isService);
  const prevCursorTs = prevCursor?.cursor_ts ?? null;
  const remainingAtCursor = [...savedAtCursor];
  let sawCursorLine = false;
  let gapChecked = false;
  let gap: PendingGap | null = null;
  let nextCursor: CursorState | undefined = prevCursor
    ? { cursorTs: prevCursor.cursor_ts, cursorHash: prevCursor.cursor_hash, cursorCount: prevCursor.cursor_count }
    : undefined;

  const entries: LogHistoryEntry[] = [];
  let linesCollected = 0;
  let bytesCollected = 0;
  let hitLimit = false;
  let stoppedByCallback = false;

  const handleDecoded = (decodedLines: LogLine[]): boolean => {
    for (const rawLine of decodedLines) {
      const canonicalTs = rawLine.ts ? normalizeUtcTimestamp(rawLine.ts) : normalizeUtcTimestamp(new Date(now()).toISOString());
      const entry: LogHistoryEntry = {
        ts: canonicalTs,
        stream: rawLine.stream,
        line: rawLine.line,
        ...(rawLine.truncated ? { truncated: true } : {}),
        ...(taskMeta
          ? { task: rawLine.task || taskMeta.fallbackName, task_id: taskMeta.id }
          : rawLine.task
            ? { task: rawLine.task }
            : {}),
        ...(rawLine.node ? { node: rawLine.node } : {}),
      };

      if (prevCursorTs) {
        if (canonicalTs < prevCursorTs) continue;
        if (canonicalTs === prevCursorTs) {
          const h = entryHash(entry);
          const idx = remainingAtCursor.indexOf(h);
          if (idx !== -1) {
            remainingAtCursor.splice(idx, 1);
            sawCursorLine = true;
            continue;
          }
        }
        if (canonicalTs > prevCursorTs && !gapChecked) {
          gapChecked = true;
          if (!sawCursorLine) {
            gap = {
              from_ts: prevCursorTs,
              to_ts: canonicalTs,
              reason: "engine_log_rotated",
              recorded_at: new Date(now()).toISOString(),
            };
          }
        }
      }

      if (clearedAt && canonicalTs <= clearedAt) continue;
      if (canonicalTs < retentionCutoffTs) continue;

      const approxBytes = Buffer.byteLength(JSON.stringify(entry), "utf8") + 1;
      if (linesCollected >= maxLines || (linesCollected > 0 && bytesCollected + approxBytes > maxBytes)) {
        hitLimit = true;
        return false;
      }

      nextCursor = advanceCursor(nextCursor, entry);
      linesCollected += 1;
      bytesCollected += approxBytes;

      if (onEntry) {
        const keep = onEntry(entry, nextCursor, gap);
        gap = null;
        if (!keep) {
          stoppedByCallback = true;
          return false;
        }
      } else {
        entries.push(entry);
      }
    }
    return true;
  };

  if (response.body) {
    const reader = response.body.getReader();
    let abortReject: ((err: unknown) => void) | null = null;
    const onAbort = () => {
      void reader.cancel(reqSignal.reason).catch(() => {});
      if (abortReject) {
        abortReject(reqSignal.reason ?? new Error("aborted"));
        abortReject = null;
      }
    };
    reqSignal.addEventListener("abort", onAbort, { once: true });

    const readNext = (): ReturnType<typeof reader.read> => {
      if (reqSignal.aborted) return Promise.reject(reqSignal.reason ?? new Error("aborted"));
      return new Promise((resolve, reject) => {
        abortReject = reject;
        reader.read().then(
          (res) => {
            abortReject = null;
            resolve(res);
          },
          (err) => {
            abortReject = null;
            reject(err);
          },
        );
      });
    };

    try {
      for (;;) {
        if (userSignal?.aborted) break;
        const { done, value } = await readNext();
        if (done) break;
        if (value) {
          const keepGoing = handleDecoded(decoder.push(value));
          if (!keepGoing) {
            streamController.abort();
            await reader.cancel().catch(() => {});
            break;
          }
        }
      }
      if (!hitLimit && !stoppedByCallback && !combinedSignal.aborted) {
        handleDecoded(decoder.flush());
      }
    } catch (err) {
      if (!hitLimit && !stoppedByCallback && !userSignal?.aborted) throw err;
    } finally {
      reqSignal.removeEventListener("abort", onAbort);
      reader.releaseLock();
    }
  }

  return { entries, gap, nextCursor, linesCollected, bytesCollected, hitLimit };
}

/**
 * Collects new log lines for a single configured source, respecting per-pass
 * line/byte limits, per-task cursors for Swarm services, cursor boundary
 * deduplication, gap detection, clear generation safety, retention cutoff and
 * end-to-end body read timeouts.
 */
export async function collectLogHistorySource(
  db: Database,
  client: DockerClient,
  sourceId: number,
  options: CollectSourceOptions = {},
): Promise<CollectSourceResult> {
  const now = options.now ?? Date.now;
  const baseDir = options.baseDir ?? dockerLogsDir();
  const maxLines = options.maxLinesPerPass ?? DEFAULT_MAX_LINES_PER_PASS;
  const maxBytes = options.maxBytesPerPass ?? DEFAULT_MAX_BYTES_PER_PASS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_SOURCE_TIMEOUT_MS;

  const initial = db.query("SELECT * FROM docker_log_sources WHERE id = ?").get(sourceId) as SourceRow | null;
  if (!initial || initial.enabled !== 1) {
    return { sourceId, writtenLines: 0, writtenBytes: 0, hitLimit: false, gapRecorded: false, skipped: true };
  }

  let writtenLines = 0;
  let writtenBytes = 0;
  let hitLimit = false;
  let gapRecorded = false;
  let generationChanged = false;

  let expectedGeneration = initial.generation;
  let targetId = initial.target_id;
  const pending: LogHistoryEntry[] = [];
  const pendingCursorUpdates = new Map<string, CursorState>();
  const pendingGaps: PendingGap[] = [];
  const staleCursorKeys: string[] = [];

  const srcRel = sourceDirName(initial.kind, initial.source_key);
  const srcAbs = resolveSafeLogPath(baseDir, srcRel);

  const flushPending = (): boolean => {
    if (generationChanged) return false;
    if (!pending.length && !pendingGaps.length && !pendingCursorUpdates.size && !staleCursorKeys.length) return true;

    // Fast generation check before touching disk.
    const preGen = db.query("SELECT generation FROM docker_log_sources WHERE id = ?").get(sourceId) as { generation: number } | null;
    if (!preGen || preGen.generation !== expectedGeneration) {
      generationChanged = true;
      pending.length = 0;
      pendingGaps.length = 0;
      pendingCursorUpdates.clear();
      staleCursorKeys.length = 0;
      return false;
    }

    const nowIso = new Date(now()).toISOString();
    if (pending.length) {
      ensureSecureLogDirs(baseDir, srcAbs);
    }

    // Group entries by UTC day while preserving timestamp order and tracking exact min/max timestamps.
    const byDay = new Map<string, { lines: string[]; firstTs: string; lastTs: string; count: number }>();
    for (const entry of pending) {
      const day = utcDayOf(entry.ts);
      const serialized = `${JSON.stringify(entry)}\n`;
      let bucket = byDay.get(day);
      if (!bucket) {
        bucket = { lines: [], firstTs: entry.ts, lastTs: entry.ts, count: 0 };
        byDay.set(day, bucket);
      }
      bucket.lines.push(serialized);
      if (entry.ts < bucket.firstTs) bucket.firstTs = entry.ts;
      if (entry.ts > bucket.lastTs) bucket.lastTs = entry.ts;
      bucket.count += 1;
    }

    // Step 1: Write to disk first (crash-safe order; reconciliation handles crashes before DB commit).
    const dayWrites: Array<{
      day: string;
      fileRel: string;
      appendRes: AppendFileResult;
      count: number;
      firstTs: string;
      lastTs: string;
    }> = [];
    for (const [day, bucket] of byDay) {
      const fileRel = `${srcRel}/${day}.jsonl`;
      const fileAbs = resolveSafeLogPath(baseDir, fileRel);
      const appendRes = appendJsonlSecure(fileAbs, bucket.lines.join(""));
      dayWrites.push({ day, fileRel, appendRes, count: bucket.count, firstTs: bucket.firstTs, lastTs: bucket.lastTs });
    }

    // Step 2: Commit DB day metadata, per-task cursors and gaps atomically after verifying generation.
    let committed = false;
    db.transaction(() => {
      const genRow = db.query("SELECT generation FROM docker_log_sources WHERE id = ?").get(sourceId) as { generation: number } | null;
      if (!genRow || genRow.generation !== expectedGeneration) {
        generationChanged = true;
        return;
      }

      const upsertDay = db.query(`
        INSERT INTO docker_log_days (source_id, day, file_rel, line_count, size_bytes, first_ts, last_ts, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_id, day) DO UPDATE SET
          file_rel = excluded.file_rel,
          line_count = docker_log_days.line_count + excluded.line_count,
          size_bytes = excluded.size_bytes,
          first_ts = CASE
            WHEN docker_log_days.first_ts IS NULL THEN excluded.first_ts
            WHEN excluded.first_ts IS NULL THEN docker_log_days.first_ts
            WHEN excluded.first_ts < docker_log_days.first_ts THEN excluded.first_ts
            ELSE docker_log_days.first_ts
          END,
          last_ts = CASE
            WHEN docker_log_days.last_ts IS NULL THEN excluded.last_ts
            WHEN excluded.last_ts IS NULL THEN docker_log_days.last_ts
            WHEN excluded.last_ts > docker_log_days.last_ts THEN excluded.last_ts
            ELSE docker_log_days.last_ts
          END,
          updated_at = excluded.updated_at
      `);
      for (const w of dayWrites) {
        upsertDay.run(sourceId, w.day, w.fileRel, w.count, w.appendRes.sizeBytes, w.firstTs, w.lastTs, nowIso);
      }

      if (staleCursorKeys.length) {
        const delCursor = db.query("DELETE FROM docker_log_cursors WHERE source_id = ? AND cursor_key = ?");
        for (const k of staleCursorKeys) delCursor.run(sourceId, k);
      }

      if (pendingCursorUpdates.size) {
        const upsertCursor = db.query(`
          INSERT INTO docker_log_cursors (source_id, cursor_key, cursor_ts, cursor_hash, cursor_count, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(source_id, cursor_key) DO UPDATE SET
            cursor_ts = excluded.cursor_ts,
            cursor_hash = excluded.cursor_hash,
            cursor_count = excluded.cursor_count,
            updated_at = excluded.updated_at
        `);
        for (const [key, c] of pendingCursorUpdates) {
          upsertCursor.run(sourceId, key, c.cursorTs, c.cursorHash, c.cursorCount, nowIso);
        }
      }

      if (pendingGaps.length) {
        const insGap = db.query(
          "INSERT INTO docker_log_gaps (source_id, from_ts, to_ts, reason, recorded_at) VALUES (?, ?, ?, ?, ?)",
        );
        for (const g of pendingGaps) {
          insGap.run(sourceId, g.from_ts, g.to_ts, g.reason, g.recorded_at);
        }
        gapRecorded = true;
      }

      const maxCursor = db
        .query("SELECT cursor_ts, cursor_hash, cursor_count FROM docker_log_cursors WHERE source_id = ? ORDER BY cursor_ts DESC LIMIT 1")
        .get(sourceId) as { cursor_ts: string; cursor_hash: string | null; cursor_count: number } | null;

      db.query(
        "UPDATE docker_log_sources SET target_id = ?, cursor_ts = COALESCE(?, cursor_ts), cursor_hash = COALESCE(?, cursor_hash), cursor_count = COALESCE(?, cursor_count), last_collected_at = ?, last_error = NULL, updated_at = ? WHERE id = ?",
      ).run(
        targetId,
        maxCursor?.cursor_ts ?? null,
        maxCursor?.cursor_hash ?? null,
        maxCursor?.cursor_count ?? null,
        nowIso,
        nowIso,
        sourceId,
      );
      committed = true;
    })();

    if (!committed) {
      for (const w of dayWrites) rollbackAppendedFile(w.appendRes);
    }

    pending.length = 0;
    pendingGaps.length = 0;
    pendingCursorUpdates.clear();
    staleCursorKeys.length = 0;
    return committed;
  };

  const passController = new AbortController();
  const timeoutReason = new DockerUnavailable(`Log history pass timed out after ${Math.max(1, Math.round(timeoutMs / 1000))} s.`);
  const timer = setTimeout(() => passController.abort(timeoutReason), timeoutMs);
  const combinedSignal = options.signal ? AbortSignal.any([options.signal, passController.signal]) : passController.signal;

  try {
    // Reconcile any unrecorded bytes from a previous crash before reading cursors.
    reconcileLogHistorySource(db, sourceId, { baseDir, now });
    const source = db.query("SELECT * FROM docker_log_sources WHERE id = ?").get(sourceId) as SourceRow | null;
    if (!source || source.enabled !== 1) {
      return { sourceId, writtenLines: 0, writtenBytes: 0, hitLimit: false, gapRecorded: false, skipped: true };
    }
    expectedGeneration = source.generation;
    targetId = source.target_id;

    const cutoffDay = new Date(now() - source.retention_days * 86_400_000).toISOString().slice(0, 10);
    const retentionCutoffTs = `${cutoffDay}T00:00:00.000000000Z`;
    const clearedAt = source.cleared_at;

    // Resolve by source_key so recreated Swarm services with new IDs continue seamlessly.
    const resolved = await resolveHistoryTarget(client, source.kind, source.source_key);
    targetId = resolved.id;

    const existingCursors = loadSourceCursors(db, sourceId);

    if (source.kind === "container") {
      const prevCursor = existingCursors.get("");
      const savedAtCursor = loadSavedHashesAtCursor(db, sourceId, "", prevCursor, baseDir);
      const params = new URLSearchParams({
        stdout: "1",
        stderr: "1",
        timestamps: "1",
        follow: "0",
      });
      const sinceTs = prevCursor?.cursor_ts ?? (clearedAt && clearedAt > retentionCutoffTs ? clearedAt : retentionCutoffTs);
      params.set("since", String(epochSecOf(sinceTs)));

      const streamPath = `/containers/${encodeURIComponent(resolved.id)}/logs?${params.toString()}`;
      const res = await readTargetLogStream({
        client,
        streamPath,
        tty: resolved.tty,
        isService: false,
        prevCursor,
        savedAtCursor,
        retentionCutoffTs,
        clearedAt,
        maxLines,
        maxBytes,
        combinedSignal,
        userSignal: options.signal,
        now,
        onEntry: (entry, nextCursor, gap) => {
          pending.push(entry);
          pendingCursorUpdates.set("", nextCursor);
          if (gap) pendingGaps.push(gap);
          writtenLines += 1;
          writtenBytes += Buffer.byteLength(JSON.stringify(entry), "utf8") + 1;
          if (pending.length >= COLLECT_FLUSH_BATCH) {
            return flushPending();
          }
          return true;
        },
      });
      if (res.hitLimit) hitLimit = true;
      if (res.gap) pendingGaps.push(res.gap);
      flushPending();
    } else {
      // Service: collect task-by-task with per-task cursors and fair budget sharing.
      const filters = encodeURIComponent(JSON.stringify({ service: [resolved.id] }));
      const tasksRaw = await client.get<DockerTaskInfo[]>(`/tasks?filters=${filters}`, timeoutMs, combinedSignal);
      const tasks = Array.isArray(tasksRaw) ? tasksRaw.filter((t) => typeof t?.ID === "string" && t.ID.length > 0) : [];

      const activeTaskIds = new Set(tasks.map((t) => t.ID));
      for (const existingKey of existingCursors.keys()) {
        if (!activeTaskIds.has(existingKey)) staleCursorKeys.push(existingKey);
      }

      // Prioritize tasks with no cursor or oldest cursor so tight budgets never starve slow tasks.
      const orderedTasks = [...tasks].sort((a, b) => {
        const ca = existingCursors.get(a.ID)?.cursor_ts ?? "";
        const cb = existingCursors.get(b.ID)?.cursor_ts ?? "";
        if (ca !== cb) return ca < cb ? -1 : 1;
        return a.ID < b.ID ? -1 : a.ID > b.ID ? 1 : 0;
      });

      let remainingLines = maxLines;
      let remainingBytes = maxBytes;
      const collectedEntries: LogHistoryEntry[] = [];
      const deadline = performance.now() + timeoutMs;
      let taskError: unknown;

      for (let i = 0; i < orderedTasks.length; i += 1) {
        if (combinedSignal.aborted || generationChanged) break;
        if (remainingLines <= 0 || remainingBytes <= 0) {
          hitLimit = true;
          break;
        }
        const task = orderedTasks[i]!;
        const remainingTasks = orderedTasks.length - i;
        const taskMaxLines = Math.max(1, Math.floor(remainingLines / remainingTasks));
        const taskMaxBytes = Math.max(1, Math.floor(remainingBytes / remainingTasks));

        const prevCursor = existingCursors.get(task.ID);
        const savedAtCursor = loadSavedHashesAtCursor(db, sourceId, task.ID, prevCursor, baseDir);
        const params = new URLSearchParams({
          stdout: "1",
          stderr: "1",
          timestamps: "1",
          details: "1",
          follow: "0",
        });
        const sinceTs = prevCursor?.cursor_ts ?? (clearedAt && clearedAt > retentionCutoffTs ? clearedAt : retentionCutoffTs);
        params.set("since", String(epochSecOf(sinceTs)));

        const fallbackName =
          task.Name?.trim() || (task.Slot != null ? `${source.source_key}.${task.Slot}.${task.ID}` : `${source.source_key}.${task.ID}`);
        const taskTty = task.Spec?.ContainerSpec?.TTY ?? resolved.tty;

        // One task that fails or hangs (a node that is down) never takes the turn or the lines of the others.
        const taskSignal = AbortSignal.any([combinedSignal, AbortSignal.timeout(Math.max(20, Math.floor((deadline - performance.now()) / remainingTasks)))]);
        try {
          const res = await readTargetLogStream({
            client,
            streamPath: `/tasks/${encodeURIComponent(task.ID)}/logs?${params.toString()}`,
            tty: taskTty,
            isService: true,
            taskMeta: { id: task.ID, fallbackName },
            prevCursor,
            savedAtCursor,
            retentionCutoffTs,
            clearedAt,
            maxLines: taskMaxLines,
            maxBytes: taskMaxBytes,
            combinedSignal: taskSignal,
            userSignal: options.signal,
            allowNotFound: true,
            now,
            // Lines and cursor go together, so what arrived before a failure is kept.
            onEntry: (entry, nextCursor, gap) => {
              const bytes = Buffer.byteLength(JSON.stringify(entry), "utf8") + 1;
              collectedEntries.push(entry);
              pendingCursorUpdates.set(task.ID, nextCursor);
              if (gap) pendingGaps.push(gap);
              remainingLines -= 1;
              remainingBytes -= bytes;
              writtenLines += 1;
              writtenBytes += bytes;
              return true;
            },
          });

          if (res.notFound) continue;
          if (res.hitLimit) hitLimit = true;
          if (res.gap) pendingGaps.push(res.gap);
        } catch (err) {
          if (options.signal?.aborted) break;
          if (!isOperationalError(err) && !taskSignal.aborted) {
            taskError = err;
            break;
          }
          taskError ??= taskSignal.aborted
            ? new DockerUnavailable(`Reading the log of task ${task.ID} timed out; the other tasks were collected.`)
            : err;
        }
      }

      // Write all collected lines of the pass sorted by timestamp.
      collectedEntries.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
      for (const e of collectedEntries) pending.push(e);
      flushPending();
      if (taskError !== undefined) throw taskError;
    }

    if (!generationChanged && writtenLines === 0 && !gapRecorded) {
      const nowIso = new Date(now()).toISOString();
      db.query(
        "UPDATE docker_log_sources SET target_id = ?, last_collected_at = ?, last_error = NULL, updated_at = ? WHERE id = ? AND generation = ?",
      ).run(targetId, nowIso, nowIso, sourceId, expectedGeneration);
    }

    return { sourceId, writtenLines: generationChanged ? 0 : writtenLines, writtenBytes: generationChanged ? 0 : writtenBytes, hitLimit, gapRecorded };
  } catch (err) {
    // Flush any lines already buffered before handling the error (skipped if generation changed).
    try {
      if (pending.length) {
        pending.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
      }
      flushPending();
    } catch {
      // Best-effort flush on error path.
    }

    if (options.signal?.aborted || generationChanged) {
      return { sourceId, writtenLines: generationChanged ? 0 : writtenLines, writtenBytes: generationChanged ? 0 : writtenBytes, hitLimit, gapRecorded };
    }

    const rawMessage = err instanceof Error ? err.message : String(err);
    const masked = maskSecrets(rawMessage);
    const nowIso = new Date(now()).toISOString();
    try {
      db.query("UPDATE docker_log_sources SET last_error = ?, updated_at = ? WHERE id = ? AND generation = ?").run(
        masked,
        nowIso,
        sourceId,
        expectedGeneration,
      );
    } catch {
      // Do not mask the original error if DB is unavailable.
    }

    if (!isOperationalError(err)) {
      // Programming errors must surface in the service log, never vanish silently.
      options.log?.write({
        event: "error",
        source: "docker_log_history",
        name: `${initial.kind}:${initial.source_key}`,
        message: masked,
        ...(err instanceof Error && err.stack ? { detail: maskSecrets(err.stack) } : {}),
      });
    } else if (masked !== initial.last_error) {
      // The same failure on every cycle is logged once; the source keeps it in last_error.
      options.log?.write({
        event: "source",
        source: "docker_log_history",
        name: `${initial.kind}:${initial.source_key}`,
        status: "error",
        message: masked,
      });
    }

    return { sourceId, writtenLines, writtenBytes, hitLimit, gapRecorded, error: masked };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------- Retention & global pruning */

/** Trims oldest lines from the front of a single day file so it fits within `maxBytes`. */
function trimDayFileToCap(
  db: Database,
  row: DayRow,
  baseDir: string,
  maxBytes: number,
  nowIso: string,
): { removedBytes: number; newSize: number } {
  const abs = resolveSafeLogPath(baseDir, row.file_rel);
  assertNotSymlink(dirname(abs));
  assertNotSymlink(abs);
  if (!existsSync(abs)) {
    db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(row.source_id, row.day);
    return { removedBytes: row.size_bytes, newSize: 0 };
  }

  // Keep the newest entries whose serialized lines fit within maxBytes.
  const kept: Array<{ raw: string; entry: LogHistoryEntry }> = [];
  let keptBytes = 0;
  for (const item of iterateJsonlLines(abs, 0)) {
    if (!item.entry) continue;
    const raw = `${JSON.stringify(item.entry)}\n`;
    const bytes = Buffer.byteLength(raw, "utf8");
    if (bytes > maxBytes) continue;
    kept.push({ raw, entry: item.entry });
    keptBytes += bytes;
    while (keptBytes > maxBytes && kept.length > 0) {
      const dropped = kept.shift()!;
      keptBytes -= Buffer.byteLength(dropped.raw, "utf8");
    }
  }

  if (kept.length === 0) {
    safeUnlinkInside(baseDir, row.file_rel);
    db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(row.source_id, row.day);
    return { removedBytes: row.size_bytes, newSize: 0 };
  }

  const tmpPath = join(dirname(abs), `.${basename(abs)}.prune.tmp`);
  assertNotSymlink(tmpPath);
  const fd = openSync(tmpPath, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_TRUNC | NOFOLLOW_FLAG, 0o600);
  let newSize = 0;
  try {
    fchmodSync(fd, 0o600);
    for (const item of kept) {
      const buf = Buffer.from(item.raw, "utf8");
      writeSync(fd, buf, 0, buf.byteLength);
    }
    newSize = fstatSync(fd).size;
  } finally {
    closeSync(fd);
  }
  renameSync(tmpPath, abs);
  chmodSync(abs, 0o600);

  db.query(
    "UPDATE docker_log_days SET line_count = ?, size_bytes = ?, first_ts = ?, last_ts = ?, updated_at = ? WHERE source_id = ? AND day = ?",
  ).run(kept.length, newSize, kept[0]!.entry.ts, kept[kept.length - 1]!.entry.ts, nowIso, row.source_id, row.day);

  return { removedBytes: Math.max(0, row.size_bytes - newSize), newSize };
}

/**
 * Applies per-source day retention first, then prunes oldest daily files across
 * all sources until total disk usage is at or below `maxBytes`.
 */
export function pruneLogHistory(db: Database, options: PruneOptions = {}): PruneResult {
  const nowMs = options.nowMs ?? Date.now();
  const baseDir = options.baseDir ?? dockerLogsDir();
  const maxBytes = options.maxBytes ?? dockerLogsMaxBytes();
  const active = options.activeSourceIds;
  const nowIso = new Date(nowMs).toISOString();

  if (existsSync(baseDir)) {
    assertNotSymlink(baseDir);
  }

  let removedDays = 0;
  let removedBytes = 0;
  let trimmedDays = 0;

  // 1. Per-source day retention.
  const sources = db.query("SELECT id, retention_days FROM docker_log_sources").all() as Array<{
    id: number;
    retention_days: number;
  }>;
  for (const s of sources) {
    if (active?.has(s.id)) continue;
    const cutoffDay = new Date(nowMs - s.retention_days * 86_400_000).toISOString().slice(0, 10);
    const expired = db
      .query("SELECT * FROM docker_log_days WHERE source_id = ? AND day < ? ORDER BY day ASC")
      .all(s.id, cutoffDay) as DayRow[];
    for (const row of expired) {
      if (existsSync(baseDir)) safeUnlinkInside(baseDir, row.file_rel);
      db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(row.source_id, row.day);
      removedDays += 1;
      removedBytes += row.size_bytes;
    }
  }

  // 2. Sync DB sizes with disk for remaining rows before applying global cap.
  const remaining = db
    .query("SELECT * FROM docker_log_days ORDER BY day ASC, updated_at ASC, source_id ASC")
    .all() as DayRow[];
  const liveRows: DayRow[] = [];
  for (const row of remaining) {
    if (!existsSync(baseDir)) {
      db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(row.source_id, row.day);
      continue;
    }
    const abs = resolveSafeLogPath(baseDir, row.file_rel);
    assertNotSymlink(abs);
    if (!existsSync(abs)) {
      db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(row.source_id, row.day);
      continue;
    }
    const diskSize = statSync(abs).size;
    if (diskSize !== row.size_bytes) {
      db.query("UPDATE docker_log_days SET size_bytes = ?, updated_at = ? WHERE source_id = ? AND day = ?").run(
        diskSize,
        nowIso,
        row.source_id,
        row.day,
      );
      row.size_bytes = diskSize;
    }
    liveRows.push(row);
  }

  let totalBytes = liveRows.reduce((sum, r) => sum + r.size_bytes, 0);

  // 3. Global size cap: delete oldest day files first; if one file alone exceeds cap, trim its front.
  while (totalBytes > maxBytes && liveRows.length > 0) {
    const idx = liveRows.findIndex((r) => !active?.has(r.source_id));
    if (idx === -1) break;
    const oldest = liveRows[idx]!;
    if (liveRows.length === 1 && oldest.size_bytes > maxBytes) {
      const trimmed = trimDayFileToCap(db, oldest, baseDir, maxBytes, nowIso);
      totalBytes = trimmed.newSize;
      removedBytes += trimmed.removedBytes;
      trimmedDays += 1;
      break;
    }
    if (existsSync(baseDir)) safeUnlinkInside(baseDir, oldest.file_rel);
    db.query("DELETE FROM docker_log_days WHERE source_id = ? AND day = ?").run(oldest.source_id, oldest.day);
    liveRows.splice(idx, 1);
    totalBytes -= oldest.size_bytes;
    removedDays += 1;
    removedBytes += oldest.size_bytes;
  }

  return { removedDays, removedBytes, trimmedDays, totalBytes };
}

/* ------------------------------------------- Collector coordinator */

export interface LogHistoryCollectorOptions {
  db: Database;
  now?: () => number;
  maxMb?: () => number;
  maxLinesPerPass?: number;
  maxBytesPerPass?: number;
  sourceTimeoutMs?: number;
  log?: ServiceLog;
  baseDir?: string;
}

/**
 * Coordinates periodic collection across all enabled sources without overlapping
 * passes for the same source, followed by retention and global size pruning.
 */
export class LogHistoryCollector {
  private readonly inFlight = new Set<number>();

  constructor(private readonly options: LogHistoryCollectorOptions) {}

  /** Returns the set of source IDs currently being collected. */
  activeSourceIds(): ReadonlySet<number> {
    return this.inFlight;
  }

  /** Collects all enabled sources once (skipping any already in-flight) and runs pruning. */
  async collectAll(client: DockerClient, signal?: AbortSignal): Promise<CollectSourceResult[]> {
    const enabled = this.options.db
      .query("SELECT id FROM docker_log_sources WHERE enabled = 1 ORDER BY id ASC")
      .all() as Array<{ id: number }>;

    const results: CollectSourceResult[] = [];
    for (const row of enabled) {
      if (signal?.aborted) break;
      if (this.inFlight.has(row.id)) {
        results.push({ sourceId: row.id, writtenLines: 0, writtenBytes: 0, hitLimit: false, gapRecorded: false, skipped: true });
        continue;
      }
      this.inFlight.add(row.id);
      try {
        const res = await collectLogHistorySource(this.options.db, client, row.id, {
          now: this.options.now,
          signal,
          maxLinesPerPass: this.options.maxLinesPerPass,
          maxBytesPerPass: this.options.maxBytesPerPass,
          timeoutMs: this.options.sourceTimeoutMs,
          log: this.options.log,
          baseDir: this.options.baseDir,
        });
        results.push(res);
      } finally {
        this.inFlight.delete(row.id);
      }
    }

    if (!signal?.aborted) {
      this.prune();
    }
    return results;
  }

  /** Runs retention and global size pruning without touching any in-flight source. */
  prune(): PruneResult {
    const maxMb = this.options.maxMb ? this.options.maxMb() : dockerLogsMaxMb();
    return pruneLogHistory(this.options.db, {
      nowMs: (this.options.now ?? Date.now)(),
      maxBytes: dockerLogsMaxBytes(maxMb),
      baseDir: this.options.baseDir,
      activeSourceIds: this.inFlight,
    });
  }
}

/* ------------------------------------------- Paginated read & export */

interface PageCursor {
  d: string;
  o: number;
}

function encodeCursor(cursor: PageCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

function decodeCursor(raw: string): PageCursor {
  try {
    const obj = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { d?: unknown; o?: unknown };
    if (typeof obj?.d !== "string" || !DAY_RE.test(obj.d) || typeof obj?.o !== "number" || !Number.isInteger(obj.o) || obj.o < 0) {
      throw new Error("bad cursor");
    }
    return { d: obj.d, o: obj.o };
  } catch {
    throw new DockerLogHistoryError("invalid_argument", `Invalid pagination cursor "${raw}".`);
  }
}

interface ResolvedQueryFilters {
  fromTs: string | null;
  toTs: string | null;
  fromDay: string | null;
  toDay: string | null;
  stream: LogStreamKind | null;
  queryLower: string | null;
}

function resolveFilters(options: ReadLogHistoryOptions): ResolvedQueryFilters {
  const now = options.now ?? Date.now;
  let fromTs: string | null = null;
  let toTs: string | null = null;

  if (options.day !== undefined && options.day !== "") {
    const day = validateDay(options.day);
    fromTs = `${day}T00:00:00.000000000Z`;
    toTs = `${day}T23:59:59.999999999Z`;
  }
  if (options.from !== undefined && options.from !== "") {
    fromTs = parseTimeBound(options.from, now);
  }
  if (options.to !== undefined && options.to !== "") {
    toTs = parseTimeBound(options.to, now);
  }
  if (fromTs && toTs && fromTs > toTs) {
    throw new DockerLogHistoryError("invalid_argument", `Invalid time range: --from (${fromTs}) is after --to (${toTs}).`);
  }

  const stream = options.stream ? validateStream(options.stream) : null;
  const queryLower = options.query && options.query.trim() ? options.query.trim().toLowerCase() : null;

  return {
    fromTs,
    toTs,
    fromDay: fromTs ? utcDayOf(fromTs) : null,
    toDay: toTs ? utcDayOf(toTs) : null,
    stream,
    queryLower,
  };
}

function matchesFilters(entry: LogHistoryEntry, filters: ResolvedQueryFilters): boolean {
  if (filters.fromTs && entry.ts < filters.fromTs) return false;
  if (filters.toTs && entry.ts > filters.toTs) return false;
  if (filters.stream && entry.stream !== filters.stream) return false;
  if (filters.queryLower) {
    const inLine = entry.line.toLowerCase().includes(filters.queryLower);
    const inTask = entry.task ? entry.task.toLowerCase().includes(filters.queryLower) : false;
    if (!inLine && !inTask) return false;
  }
  return true;
}

function queryDaysForRange(db: Database, sourceId: number, filters: ResolvedQueryFilters): DayRow[] {
  const clauses = ["source_id = ?"];
  const params: Array<string | number> = [sourceId];
  if (filters.fromDay) {
    clauses.push("day >= ?");
    params.push(filters.fromDay);
  }
  if (filters.toDay) {
    clauses.push("day <= ?");
    params.push(filters.toDay);
  }
  return db
    .query(`SELECT * FROM docker_log_days WHERE ${clauses.join(" AND ")} ORDER BY day ASC`)
    .all(...params) as DayRow[];
}

function queryGapsForRange(db: Database, sourceId: number, filters: ResolvedQueryFilters): LogHistoryGap[] {
  const clauses = ["source_id = ?"];
  const params: Array<string | number> = [sourceId];
  if (filters.fromTs) {
    clauses.push("to_ts >= ?");
    params.push(filters.fromTs);
  }
  if (filters.toTs) {
    clauses.push("from_ts <= ?");
    params.push(filters.toTs);
  }
  return db
    .query(`SELECT id, from_ts, to_ts, reason, recorded_at FROM docker_log_gaps WHERE ${clauses.join(" AND ")} ORDER BY from_ts ASC, id ASC`)
    .all(...params) as LogHistoryGap[];
}

/**
 * Queries saved log history for a source with filters and byte-offset cursor
 * pagination. Reads files in 64 KiB chunks and skips corrupt JSON lines.
 */
export function readLogHistory(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  options: ReadLogHistoryOptions = {},
): ReadLogHistoryResult {
  const source = findSourceRow(db, kind, ref);
  if (!source) {
    throw new DockerLogHistoryError("not_found", `No log history configured for ${kind} "${ref}".`);
  }
  const filters = resolveFilters(options);
  const maxLimit = options.maxLimit ?? MAX_HISTORY_READ_LIMIT;
  let limit = DEFAULT_HISTORY_READ_LIMIT;
  if (options.limit !== undefined) {
    if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > maxLimit) {
      throw new DockerLogHistoryError("invalid_argument", `Limit must be an integer between 1 and ${maxLimit} (got ${String(options.limit)}).`);
    }
    limit = options.limit;
  }
  const cursor = options.cursor ? decodeCursor(options.cursor) : null;
  const baseDir = options.baseDir ?? dockerLogsDir();
  if (existsSync(baseDir)) assertNotSymlink(baseDir);

  const days = queryDaysForRange(db, source.id, filters);
  const gaps = queryGapsForRange(db, source.id, filters);

  const entries: LogHistoryEntry[] = [];
  let corruptLines = 0;
  let nextCursor: string | null = null;

  for (const dayRow of days) {
    if (cursor && dayRow.day < cursor.d) continue;
    const startOffset = cursor && dayRow.day === cursor.d ? cursor.o : 0;
    const fileAbs = resolveSafeLogPath(baseDir, dayRow.file_rel);

    for (const item of iterateJsonlLines(fileAbs, startOffset)) {
      if (!item.entry) {
        corruptLines += 1;
        continue;
      }
      if (!matchesFilters(item.entry, filters)) continue;

      if (entries.length < limit) {
        entries.push(item.entry);
      } else {
        // Found the first matching line of the next page: point cursor right at it.
        nextCursor = encodeCursor({ d: dayRow.day, o: item.startOffset });
        break;
      }
    }
    if (nextCursor) break;
  }

  return {
    kind: source.kind,
    source_key: source.source_key,
    entries,
    next_cursor: nextCursor,
    gaps,
    corrupt_lines: corruptLines,
    sensitive_data_warning: SENSITIVE_DATA_WARNING,
  };
}

/** Formats a single log history entry as a plain text export line. */
export function formatLogHistoryLine(entry: LogHistoryEntry): string {
  const parts = [entry.ts, `[${entry.stream}]`];
  if (entry.task) parts.push(`[${entry.task}${entry.node ? `@${entry.node}` : ""}]`);
  parts.push(entry.line);
  return parts.join(" ");
}

/**
 * Streams matching log history lines as plain text without loading full day
 * files into memory (used by both CLI export and HTTP streaming download).
 */
export function* iterateLogHistoryExport(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  options: Omit<ReadLogHistoryOptions, "limit" | "maxLimit" | "cursor"> = {},
  stats?: { corruptLines: number },
): Generator<string> {
  const source = findSourceRow(db, kind, ref);
  if (!source) {
    throw new DockerLogHistoryError("not_found", `No log history configured for ${kind} "${ref}".`);
  }
  const filters = resolveFilters(options);
  const baseDir = options.baseDir ?? dockerLogsDir();
  if (existsSync(baseDir)) assertNotSymlink(baseDir);

  const days = queryDaysForRange(db, source.id, filters);
  for (const dayRow of days) {
    const fileAbs = resolveSafeLogPath(baseDir, dayRow.file_rel);
    for (const item of iterateJsonlLines(fileAbs, 0)) {
      if (!item.entry) {
        if (stats) stats.corruptLines += 1;
        continue;
      }
      if (!matchesFilters(item.entry, filters)) continue;
      yield formatLogHistoryLine(item.entry);
    }
  }
}

/** Exports matching log history lines joined by newlines (empty string when none match). */
export function exportLogHistoryText(
  db: Database,
  kind: LogTargetKind,
  ref: string,
  options: Omit<ReadLogHistoryOptions, "limit" | "maxLimit" | "cursor"> = {},
): string {
  const lines: string[] = [];
  for (const line of iterateLogHistoryExport(db, kind, ref, options)) {
    lines.push(line);
  }
  return lines.join("\n");
}
