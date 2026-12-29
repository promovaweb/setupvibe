/**
 * Machine action run history and retention (spec 0119, FR-007, DEC-011,
 * AC-020, AC-021).
 *
 * Persists one sanitized row per machine execution in `service.db`
 * (`machine_runs`, migration 0012) with at most 4 KiB of summary text,
 * never full output or secrets. Enforces 90-day and 5,000-row retention
 * on every write; deleting a machine cascades to its runs.
 */
import type { Database } from "bun:sqlite";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { cleanRemote, type Clock } from "./status.ts";
import type { MachinesStoreDeps } from "./store.ts";

export const RUN_ORIGINS = ["cli", "tui", "web", "mcp"] as const;
export type RunOrigin = (typeof RUN_ORIGINS)[number];

export const RUN_FINAL_STATES = ["ok", "failed", "timeout", "refused", "skipped", "cancelled"] as const;
export type RunFinalState = (typeof RUN_FINAL_STATES)[number];

export const RUN_LIVE_STATES = ["queued", "running", ...RUN_FINAL_STATES] as const;
export type RunLiveState = (typeof RUN_LIVE_STATES)[number];

/** Maximum UTF-8 byte size of the persisted summary (DEC-011). */
export const RUN_SUMMARY_MAX_BYTES = 4096;
/** Maximum age in days before rows are pruned on the next write (AC-021). */
export const RUN_RETENTION_DAYS = 90;
/** Maximum total rows kept in `machine_runs` (AC-021). */
export const RUN_MAX_ROWS = 5000;

export interface MachineRun {
  id: string;
  machine: string;
  action: string;
  origin: RunOrigin;
  startedAt: string;
  finishedAt: string;
  code: number;
  state: RunFinalState;
  summary: string;
}

export interface RecordMachineRunInput {
  id?: string;
  machine: string;
  action: string;
  origin: RunOrigin;
  startedAt: string;
  finishedAt: string;
  code: number;
  state: RunFinalState;
  summary: string;
  secrets?: readonly string[];
  /** When true, DB write errors return a warning instead of failing the action. */
  bestEffort?: boolean;
}

export interface ListMachineRunsOptions {
  machine?: string;
  action?: string;
  since?: string;
  limit?: number;
}

export interface RunsDeps extends MachinesStoreDeps {
  clock?: Clock;
}

interface MachineRunRow {
  id: string;
  machine: string;
  action: string;
  origin: RunOrigin;
  started_at: string;
  finished_at: string;
  code: number;
  state: RunFinalState;
  summary: string;
}

const hasTable = (db: Database) => Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'machine_runs'").get());

function truncateUtf8(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const buf = Buffer.from(text, "utf8").subarray(0, maxBytes);
  // Decode and drop any trailing incomplete multibyte sequence
  let out = buf.toString("utf8");
  while (out.length > 0 && Buffer.byteLength(out, "utf8") > maxBytes) {
    out = out.slice(0, -1);
  }
  return out;
}

/** Strips control sequences, masks secrets and caps summary at 4 KiB UTF-8. */
export function cleanRunSummary(text: string, secrets: readonly string[] = []): string {
  const cleaned = cleanRemote(text, { maxLength: RUN_SUMMARY_MAX_BYTES * 2, secrets });
  return truncateUtf8(cleaned, RUN_SUMMARY_MAX_BYTES);
}

function fromRow(row: MachineRunRow): MachineRun {
  return {
    id: row.id,
    machine: row.machine,
    action: row.action,
    origin: row.origin,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    code: row.code,
    state: row.state,
    summary: row.summary,
  };
}

function nowDate(deps: RunsDeps): Date {
  return deps.clock?.now() ?? deps.now?.() ?? new Date();
}

function pruneInDb(db: Database, now: Date): number {
  const cutoff = new Date(now.getTime() - RUN_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const byAge = db.query("DELETE FROM machine_runs WHERE started_at < ?").run(cutoff).changes;
  const byCount = db
    .query(
      `DELETE FROM machine_runs
       WHERE rowid NOT IN (
         SELECT rowid FROM machine_runs ORDER BY started_at DESC, rowid DESC LIMIT ?
       )`,
    )
    .run(RUN_MAX_ROWS).changes;
  return byAge + byCount;
}

/** Prunes expired and excess rows from `machine_runs`. */
export function pruneMachineRuns(deps: RunsDeps = {}): number {
  const now = nowDate(deps);
  if (deps.db) return hasTable(deps.db) ? pruneInDb(deps.db, now) : 0;
  if (!existsSync(serviceDbPath())) return 0;
  const db = openServiceDb();
  try {
    return hasTable(db) ? pruneInDb(db, now) : 0;
  } finally {
    db.close();
  }
}

/** Records one machine action run and enforces retention in the same transaction. */
export function recordMachineRun(
  input: RecordMachineRunInput,
  deps: RunsDeps = {},
): { run: MachineRun; warning?: string } {
  const run: MachineRun = {
    id: input.id ?? randomUUID(),
    machine: input.machine,
    action: input.action,
    origin: input.origin,
    startedAt: input.startedAt,
    finishedAt: input.finishedAt,
    code: input.code,
    state: input.state,
    summary: cleanRunSummary(input.summary, input.secrets),
  };

  const write = (db: Database) => {
    db.transaction(() => {
      db.query(
        `INSERT INTO machine_runs (id, machine, action, origin, started_at, finished_at, code, state, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(run.id, run.machine, run.action, run.origin, run.startedAt, run.finishedAt, run.code, run.state, run.summary);
      pruneInDb(db, nowDate(deps));
    })();
  };

  try {
    if (deps.db) {
      write(deps.db);
    } else {
      const db = openServiceDb();
      try {
        write(db);
      } finally {
        db.close();
      }
    }
    return { run };
  } catch (e) {
    if (!input.bestEffort) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    return { run, warning: `Could not record run history: ${msg}` };
  }
}

/** Lists machine runs from newest to oldest with optional filters. */
export function listMachineRuns(options: ListMachineRunsOptions = {}, deps: RunsDeps = {}): MachineRun[] {
  const read = (db: Database): MachineRun[] => {
    if (!hasTable(db)) return [];
    const clauses: string[] = [];
    const params: Array<string | number> = [];
    if (options.machine) {
      clauses.push("machine = ?");
      params.push(options.machine);
    }
    if (options.action) {
      clauses.push("action = ?");
      params.push(options.action);
    }
    if (options.since) {
      clauses.push("started_at >= ?");
      params.push(options.since);
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const limit = options.limit && options.limit > 0 ? Math.min(options.limit, RUN_MAX_ROWS) : 200;
    params.push(limit);
    const rows = db
      .query(`SELECT * FROM machine_runs ${where} ORDER BY started_at DESC, rowid DESC LIMIT ?`)
      .all(...params) as MachineRunRow[];
    return rows.map(fromRow);
  };

  if (deps.db) return read(deps.db);
  if (!existsSync(serviceDbPath())) return [];
  const db = openServiceDb({ readonly: true });
  try {
    return read(db);
  } finally {
    db.close();
  }
}
