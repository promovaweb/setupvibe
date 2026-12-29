/**
 * Ansible execution history in service.db (spec 0110, FR-006, DEC-002).
 *
 * Each playbook run, simulation and ad-hoc command is stored in `ansible_runs`
 * (migration 0009). At most 200 runs are kept per project, and both the event
 * list and individual text fields are capped with an explicit truncation flag.
 * On read, any `running` row whose process no longer exists — checked by both
 * PID and process start stamp to avoid PID-reuse confusion — transitions to
 * `interrupted`.
 */
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import type { AnsibleDiff, AnsibleEvent, AnsibleHostStatus } from "./callback.ts";
import type { AnsibleDeps } from "./run.ts";

/** Maximum number of runs retained per project. */
export const MAX_RUNS_PER_PROJECT = 200;
/** Maximum number of callback events kept per run. */
export const MAX_RUN_EVENTS = 1000;
/** Maximum length in characters for each text field inside an event. */
export const MAX_EVENT_TEXT_LENGTH = 4096;
/** Default limit for `listRuns`. */
export const DEFAULT_LIST_LIMIT = 50;

const TRUNCATION_SUFFIX = "\n... (truncated)";

export type AnsibleRunKind = "run" | "simulate" | "adhoc";
export type AnsibleRunStatus = "running" | "succeeded" | "failed" | "cancelled" | "timed_out" | "interrupted";
export type AnsibleTerminalStatus = Exclude<AnsibleRunStatus, "running">;

/** Per-host summary stored in `hosts_json`. */
export interface AnsibleHostSummary {
  ok: number;
  changed: number;
  failed: number;
  unreachable: number;
  skipped: number;
  rescued?: number;
  ignored?: number;
  status: AnsibleHostStatus;
  failedTask?: string | null;
  message?: string | null;
}

/** One persisted Ansible execution (list view, without full events). */
export interface AnsibleRunSummary {
  id: string;
  project: string;
  environment: string;
  kind: AnsibleRunKind;
  target: string;
  playbookHash: string | null;
  options: Record<string, unknown>;
  actor: string;
  pid: number | null;
  processStartedAt: string | null;
  status: AnsibleRunStatus;
  startedAt: string;
  finishedAt: string | null;
  exitCode: number | null;
  hosts: Record<string, AnsibleHostSummary>;
  eventsTruncated: boolean;
  parentRunId: string | null;
}

/** One persisted Ansible execution with its masked events. */
export interface AnsibleRunRecord extends AnsibleRunSummary {
  events: AnsibleEvent[];
}

export interface HistoryDeps extends Pick<AnsibleDeps, "db" | "now"> {
  /** Overrides liveness check for running records in tests. */
  processAlive?: (pid: number, expectedStartedAt: string | null) => boolean;
  /** Overrides OS process signaling in cancel tests. */
  signalProcess?: (pid: number, signal: NodeJS.Signals) => void;
  /** Max wait in ms when cancelling a run (default 5000 ms). */
  cancelWaitMs?: number;
}

export interface CreateRunInput {
  id?: string;
  project: string;
  environment: string;
  kind: AnsibleRunKind;
  target: string;
  playbookHash?: string | null;
  options: Record<string, unknown>;
  actor: string;
  pid?: number | null;
  processStartedAt?: string | null;
  parentRunId?: string | null;
}

export interface UpdateRunInput {
  pid?: number | null;
  processStartedAt?: string | null;
  hosts?: Record<string, AnsibleHostSummary>;
  /** Replaces the stored event list (capped). */
  events?: AnsibleEvent[];
  /** Appends to the stored event list (capped). */
  appendEvents?: AnsibleEvent[];
}

export interface FinishRunInput {
  status: AnsibleTerminalStatus;
  exitCode: number | null;
  hosts?: Record<string, AnsibleHostSummary>;
  events?: AnsibleEvent[];
  appendEvents?: AnsibleEvent[];
}

export interface ListRunsFilter {
  project?: string;
  status?: AnsibleRunStatus;
  limit?: number;
}

interface RunRow {
  id: string;
  project: string;
  environment: string;
  kind: AnsibleRunKind;
  target: string;
  playbook_hash: string | null;
  options_json: string;
  actor: string;
  pid: number | null;
  process_started_at: string | null;
  status: AnsibleRunStatus;
  started_at: string;
  finished_at: string | null;
  exit_code: number | null;
  hosts_json: string;
  events_json: string;
  events_truncated: number;
  parent_run_id: string | null;
}

/* ----------------------------------------------------- Process start stamp */

/**
 * Returns a stable start-time stamp for a live process, or null when the
 * process does not exist (or is a zombie). Comparing both PID and this stamp
 * prevents mistaking a reused PID for an active Ansible run.
 */
export function processStartStamp(pid: number): string | null {
  if (!Number.isInteger(pid) || pid <= 0) return null;
  try {
    process.kill(pid, 0);
  } catch (err: unknown) {
    const code = (err as { code?: string } | null)?.code;
    if (code === "ESRCH") return null;
  }
  if (process.platform === "linux") {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      const close = stat.lastIndexOf(")");
      if (close < 0) return null;
      const fields = stat.slice(close + 2).trim().split(/\s+/);
      // Field 3 is state (index 0); field 22 is starttime in clock ticks (index 19).
      if (fields[0] === "Z" || !fields[19]) return null;
      return `linux-ticks:${fields[19]}`;
    } catch {
      return null;
    }
  }
  try {
    const res = Bun.spawnSync(["ps", "-o", "lstart=", "-p", String(pid)], { stdout: "pipe", stderr: "ignore" });
    if (res.exitCode !== 0) return null;
    const text = res.stdout.toString("utf8").trim();
    return text ? `ps:${text}` : null;
  } catch {
    return null;
  }
}

/** True when `pid` is still running and matches `expectedStartedAt` when recorded. */
export function isRunProcessAlive(pid: number, expectedStartedAt: string | null): boolean {
  const current = processStartStamp(pid);
  if (current === null) return false;
  if (expectedStartedAt !== null && current !== expectedStartedAt) return false;
  return true;
}

/* ----------------------------------------------------------- Event capping */

function capText(value: string | null | undefined, maxLength: number, state: { truncated: boolean }): string | null {
  if (value === null || value === undefined) return null;
  if (value.length <= maxLength) return value;
  state.truncated = true;
  return value.slice(0, maxLength) + TRUNCATION_SUFFIX;
}

function capDiff(diff: AnsibleDiff[] | null, maxLength: number, state: { truncated: boolean }): AnsibleDiff[] | null {
  if (!diff) return null;
  return diff.map((entry) => {
    const next: AnsibleDiff = {};
    if (entry.before_header !== undefined) next.before_header = entry.before_header;
    if (entry.after_header !== undefined) next.after_header = entry.after_header;
    if (entry.before !== undefined) next.before = capText(entry.before, maxLength, state) ?? "";
    if (entry.after !== undefined) next.after = capText(entry.after, maxLength, state) ?? "";
    if (entry.prepared !== undefined) next.prepared = capText(entry.prepared, maxLength, state) ?? "";
    return next;
  });
}

function capEvent(event: AnsibleEvent, maxLength: number, state: { truncated: boolean }): AnsibleEvent {
  if (event.type !== "host_result") return event;
  return {
    ...event,
    message: capText(event.message, maxLength, state),
    stdout: capText(event.stdout, maxLength, state),
    stderr: capText(event.stderr, maxLength, state),
    diff: capDiff(event.diff, maxLength, state),
  };
}

/** What went wrong and the recap: the last to go when a run has too many events. */
const matters = (event: AnsibleEvent) => event.type === "recap" || (event.type === "host_result" && (event.status === "failed" || event.status === "unreachable"));

/** The first events in order, with room kept for failures and the recap, which often come at the end. */
function keepEvents(events: readonly AnsibleEvent[], max: number): AnsibleEvent[] {
  if (events.length <= max) return [...events];
  let common = Math.max(0, max - events.filter(matters).length);
  return events.filter((event) => matters(event) || common-- > 0).slice(-max);
}

/** Caps the number of events and the length of each text field inside them. */
export function capEvents(
  events: readonly AnsibleEvent[],
  maxEvents = MAX_RUN_EVENTS,
  maxTextLength = MAX_EVENT_TEXT_LENGTH,
): { events: AnsibleEvent[]; truncated: boolean } {
  const state = { truncated: events.length > maxEvents };
  const kept = keepEvents(events, maxEvents).map((event) => capEvent(event, maxTextLength, state));
  return { events: kept, truncated: state.truncated };
}

/* -------------------------------------------------------------- DB helpers */

const hasTable = (db: Database) =>
  Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'ansible_runs'").get());

const nowText = (deps: HistoryDeps) => (deps.now?.() ?? new Date()).toISOString();

function reading<T>(deps: HistoryDeps, empty: T, read: (db: Database) => T): T {
  if (deps.db) return hasTable(deps.db) ? read(deps.db) : empty;
  if (!existsSync(serviceDbPath())) return empty;
  const db = openServiceDb({ readonly: true });
  try {
    return hasTable(db) ? read(db) : empty;
  } finally {
    db.close();
  }
}

function writing<T>(deps: HistoryDeps, write: (db: Database) => T): T {
  if (deps.db) return write(deps.db);
  const db = openServiceDb();
  try {
    return write(db);
  } finally {
    db.close();
  }
}

function toSummary(row: RunRow): AnsibleRunSummary {
  return {
    id: row.id,
    project: row.project,
    environment: row.environment,
    kind: row.kind,
    target: row.target,
    playbookHash: row.playbook_hash,
    options: JSON.parse(row.options_json) as Record<string, unknown>,
    actor: row.actor,
    pid: row.pid,
    processStartedAt: row.process_started_at,
    status: row.status,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    exitCode: row.exit_code,
    hosts: JSON.parse(row.hosts_json) as Record<string, AnsibleHostSummary>,
    eventsTruncated: row.events_truncated === 1,
    parentRunId: row.parent_run_id,
  };
}

function toRecord(row: RunRow): AnsibleRunRecord {
  return {
    ...toSummary(row),
    events: JSON.parse(row.events_json) as AnsibleEvent[],
  };
}

/** Reconciles any `running` row whose process has died or whose PID was reused. */
function reconcileRows(rows: RunRow[], deps: HistoryDeps): RunRow[] {
  const alive = deps.processAlive ?? isRunProcessAlive;
  const staleIds: string[] = [];
  for (const row of rows) {
    if (row.status === "running" && row.pid !== null && !alive(row.pid, row.process_started_at)) {
      staleIds.push(row.id);
    }
  }
  if (!staleIds.length) return rows;
  const finishedAt = nowText(deps);
  writing(deps, (db) => {
    const stmt = db.query("UPDATE ansible_runs SET status = 'interrupted', finished_at = ? WHERE id = ? AND status = 'running'");
    for (const id of staleIds) stmt.run(finishedAt, id);
  });
  const staleSet = new Set(staleIds);
  return rows.map((row) => (staleSet.has(row.id) ? { ...row, status: "interrupted", finished_at: finishedAt } : row));
}

function pruneProject(db: Database, project: string): void {
  db.query(
    `DELETE FROM ansible_runs
     WHERE project = ?
       AND id NOT IN (
         SELECT id FROM ansible_runs
         WHERE project = ?
         ORDER BY started_at DESC, id DESC
         LIMIT ?
       )`,
  ).run(project, project, MAX_RUNS_PER_PROJECT);
}

/* --------------------------------------------------------------- Operations */

/** Records a new run in `running` state and enforces the 200-run retention cap for its project. */
export function createRun(input: CreateRunInput, deps: HistoryDeps = {}): AnsibleRunRecord {
  const id = input.id ?? Bun.randomUUIDv7();
  const startedAt = nowText(deps);
  return writing(deps, (db) => {
    db.query(
      `INSERT INTO ansible_runs (
        id, project, environment, kind, target, playbook_hash, options_json,
        actor, pid, process_started_at, status, started_at, parent_run_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running', ?, ?)`,
    ).run(
      id,
      input.project,
      input.environment,
      input.kind,
      input.target,
      input.playbookHash ?? null,
      JSON.stringify(input.options),
      input.actor,
      input.pid ?? null,
      input.processStartedAt ?? null,
      startedAt,
      input.parentRunId ?? null,
    );
    pruneProject(db, input.project);
    const row = db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow;
    return toRecord(row);
  });
}

function resolveUpdatedEvents(existing: RunRow, patch: { events?: AnsibleEvent[]; appendEvents?: AnsibleEvent[] }): { eventsJson: string; truncated: number } | null {
  if (patch.events === undefined && patch.appendEvents === undefined) return null;
  let combined: AnsibleEvent[];
  let priorTruncated = false;
  if (patch.events !== undefined) {
    combined = patch.events;
  } else {
    const current = JSON.parse(existing.events_json) as AnsibleEvent[];
    priorTruncated = existing.events_truncated === 1;
    combined = [...current, ...patch.appendEvents!];
  }
  const capped = capEvents(combined);
  return {
    eventsJson: JSON.stringify(capped.events),
    truncated: priorTruncated || capped.truncated ? 1 : 0,
  };
}

/** Updates a `running` execution (PID, hosts summary and/or masked events). No-op if already finished. */
export function updateRun(id: string, patch: UpdateRunInput, deps: HistoryDeps = {}): AnsibleRunRecord | undefined {
  return writing(deps, (db) => {
    const existing = db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow | null;
    if (!existing) return undefined;
    if (existing.status !== "running") return toRecord(existing);

    const pid = patch.pid !== undefined ? patch.pid : existing.pid;
    const processStartedAt = patch.processStartedAt !== undefined ? patch.processStartedAt : existing.process_started_at;
    const hostsJson = patch.hosts !== undefined ? JSON.stringify(patch.hosts) : existing.hosts_json;
    const ev = resolveUpdatedEvents(existing, patch);
    const eventsJson = ev ? ev.eventsJson : existing.events_json;
    const eventsTruncated = ev ? ev.truncated : existing.events_truncated;

    db.query(
      `UPDATE ansible_runs
       SET pid = ?, process_started_at = ?, hosts_json = ?, events_json = ?, events_truncated = ?
       WHERE id = ? AND status = 'running'`,
    ).run(pid, processStartedAt, hostsJson, eventsJson, eventsTruncated, id);

    const updated = db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow;
    return toRecord(updated);
  });
}

/** Transitions a `running` execution to its terminal state. Already-finished runs are left untouched. */
export function finishRun(id: string, end: FinishRunInput, deps: HistoryDeps = {}): AnsibleRunRecord | undefined {
  const finishedAt = nowText(deps);
  return writing(deps, (db) => {
    const existing = db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow | null;
    if (!existing) return undefined;
    if (existing.status !== "running") return toRecord(existing);

    const hostsJson = end.hosts !== undefined ? JSON.stringify(end.hosts) : existing.hosts_json;
    const ev = resolveUpdatedEvents(existing, end);
    const eventsJson = ev ? ev.eventsJson : existing.events_json;
    const eventsTruncated = ev ? ev.truncated : existing.events_truncated;

    db.query(
      `UPDATE ansible_runs
       SET status = ?, finished_at = ?, exit_code = ?, hosts_json = ?, events_json = ?, events_truncated = ?
       WHERE id = ? AND status = 'running'`,
    ).run(end.status, finishedAt, end.exitCode, hostsJson, eventsJson, eventsTruncated, id);

    const updated = db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow;
    return toRecord(updated);
  });
}

/** Reads one execution with its events, reconciling a dead or reused process to `interrupted`. */
export function getRun(id: string, deps: HistoryDeps = {}): AnsibleRunRecord | undefined {
  const row = reading<RunRow | null>(deps, null, (db) => db.query("SELECT * FROM ansible_runs WHERE id = ?").get(id) as RunRow | null);
  if (!row) return undefined;
  const [reconciled] = reconcileRows([row], deps);
  return toRecord(reconciled!);
}

/** Lists executions newest first, optionally filtered by project, status and limit. */
export function listRuns(filter: ListRunsFilter = {}, deps: HistoryDeps = {}): AnsibleRunSummary[] {
  const limit = Math.max(1, Math.min(filter.limit ?? DEFAULT_LIST_LIMIT, MAX_RUNS_PER_PROJECT));
  const rows = reading<RunRow[]>(deps, [], (db) => {
    const where: string[] = [];
    const params: Array<string | number> = [];
    if (filter.project !== undefined) {
      where.push("project = ?");
      params.push(filter.project);
    }
    if (filter.status !== undefined && filter.status !== "interrupted") {
      where.push("status = ?");
      params.push(filter.status);
    }
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    // When filtering for `interrupted`, include `running` rows so stale ones can be reconciled first.
    if (filter.status === "interrupted") {
      where.push("status IN ('interrupted', 'running')");
      const sql = `SELECT * FROM ansible_runs WHERE ${where.join(" AND ")} ORDER BY started_at DESC, id DESC LIMIT ?`;
      return db.query(sql).all(...params, limit) as RunRow[];
    }
    const sql = `SELECT * FROM ansible_runs ${clause} ORDER BY started_at DESC, id DESC LIMIT ?`;
    return db.query(sql).all(...params, limit) as RunRow[];
  });

  const reconciled = reconcileRows(rows, deps);
  const filtered = filter.status !== undefined ? reconciled.filter((r) => r.status === filter.status) : reconciled;
  return filtered.slice(0, limit).map(toSummary);
}

/** Counts the stored runs of a project. */
export function countProjectRuns(project: string, deps: HistoryDeps = {}): number {
  return reading(deps, 0, (db) => {
    const row = db.query("SELECT COUNT(*) AS n FROM ansible_runs WHERE project = ?").get(project) as { n: number };
    return row.n;
  });
}

/** Deletes every stored run of a project and returns how many rows were removed. */
export function deleteProjectRuns(project: string, deps: HistoryDeps = {}): number {
  if (!deps.db && !existsSync(serviceDbPath())) return 0;
  return writing(deps, (db) => {
    if (!hasTable(db)) return 0;
    return db.query("DELETE FROM ansible_runs WHERE project = ?").run(project).changes;
  });
}
