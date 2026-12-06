/**
 * Operations and their events in service.db (spec 0031, FR-007 and FR-010).
 *
 * States (section 9): a plan starts `planned` (or `failed` when its
 * `--dry-run` failed), becomes `consumed` by the one run it confirms, or
 * `expired` after 10 minutes. A run starts `running` and ends `succeeded`,
 * `failed`, `cancelled` (exit 130) or `interrupted` when the service
 * restarted under it. A run asked through the API always carries the id of
 * a consumed plan; a run of the MCP over HTTP (spec 0032, actor `mcp`)
 * carries none. At most 5,000 events are kept per operation and rows older
 * than 7 days are deleted at each collector cycle.
 */
import type { Database } from "bun:sqlite";

/** Life of a plan. */
export const PLAN_TTL_MS = 10 * 60_000;
/** Events kept per operation. */
export const MAX_EVENTS = 5000;
/** Days the operations are kept. */
export const OPERATION_RETENTION_MS = 7 * 86_400_000;

export type OperationStatus = "planned" | "consumed" | "expired" | "running" | "succeeded" | "failed" | "cancelled" | "interrupted";

export interface OperationEvent {
  seq: number;
  at: string;
  event: unknown;
}

export interface Operation {
  id: string;
  edition: string;
  command: string[];
  args: string[];
  options: Record<string, string | true>;
  mode: "plan" | "run";
  plan_id: string | null;
  status: OperationStatus;
  actor: string;
  plan: unknown;
  result: unknown;
  exit_code: number | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  expires_at: string | null;
  events?: OperationEvent[];
}

interface Row {
  id: string;
  edition: string;
  command: string;
  args: string;
  options: string;
  mode: "plan" | "run";
  plan_id: string | null;
  status: OperationStatus;
  actor: string;
  plan: string | null;
  result: string | null;
  exit_code: number | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  expires_at: string | null;
}

const parse = (text: string | null): unknown => (text === null ? null : JSON.parse(text));
const iso = (ms: number) => new Date(ms).toISOString();

function shape(row: Row): Operation {
  return { ...row, command: JSON.parse(row.command), args: JSON.parse(row.args), options: JSON.parse(row.options), plan: parse(row.plan), result: parse(row.result) };
}

export interface NewOperation {
  edition: string;
  command: string[];
  args: string[];
  options: Record<string, string | true>;
  actor: string;
}

/** Records a plan; `failed` when its preview failed. */
export function createPlan(db: Database, input: NewOperation & { plan: unknown; status: "planned" | "failed"; result?: unknown; exitCode?: number }, now = Date.now()): Operation {
  const id = Bun.randomUUIDv7();
  db.query(`INSERT INTO operations (id, edition, command, args, options, mode, status, actor, plan, result, exit_code, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, 'plan', ?, ?, ?, ?, ?, ?, ?)`).run(
    id, input.edition, JSON.stringify(input.command), JSON.stringify(input.args), JSON.stringify(input.options), input.status, input.actor,
    JSON.stringify(input.plan ?? null), input.result === undefined ? null : JSON.stringify(input.result), input.exitCode ?? null, iso(now), iso(now + PLAN_TTL_MS),
  );
  return getOperation(db, id, false)!;
}

/** One operation, with its events unless `events` is false. */
export function getOperation(db: Database, id: string, events = true): Operation | undefined {
  const row = db.query("SELECT * FROM operations WHERE id = ?").get(id) as Row | null;
  if (!row) return undefined;
  const op = shape(row);
  if (events) {
    op.events = (db.query("SELECT seq, at, event FROM operation_events WHERE operation_id = ? ORDER BY seq").all(id) as Array<{ seq: number; at: string; event: string }>).map((e) => ({ seq: e.seq, at: e.at, event: JSON.parse(e.event) }));
  }
  return op;
}

/** The newest operations, without events. */
export function listOperations(db: Database, limit = 50): Operation[] {
  return (db.query("SELECT * FROM operations ORDER BY created_at DESC, id DESC LIMIT ?").all(limit) as Row[]).map(shape);
}

/** Moves a plan from `planned` to `consumed` or `expired`; false when it was not `planned`. */
export function closePlan(db: Database, id: string, status: "consumed" | "expired"): boolean {
  return db.query("UPDATE operations SET status = ? WHERE id = ? AND mode = 'plan' AND status = 'planned'").run(status, id).changes === 1;
}

/** Records a run that starts now. */
export function startRun(db: Database, input: NewOperation & { planId: string | null }, now = Date.now()): Operation {
  const id = Bun.randomUUIDv7();
  db.query(`INSERT INTO operations (id, edition, command, args, options, mode, plan_id, status, actor, created_at, started_at)
    VALUES (?, ?, ?, ?, ?, 'run', ?, 'running', ?, ?, ?)`).run(
    id, input.edition, JSON.stringify(input.command), JSON.stringify(input.args), JSON.stringify(input.options), input.planId, input.actor, iso(now), iso(now),
  );
  return getOperation(db, id, false)!;
}

/** Adds one event; past MAX_EVENTS it is dropped. Returns whether it was kept. */
export function appendEvent(db: Database, id: string, seq: number, event: unknown, now = Date.now()): boolean {
  if (seq > MAX_EVENTS) return false;
  db.query("INSERT OR IGNORE INTO operation_events (operation_id, seq, at, event) VALUES (?, ?, ?, ?)").run(id, seq, iso(now), JSON.stringify(event));
  return true;
}

/** Ends a run. */
export function finishRun(db: Database, id: string, end: { status: "succeeded" | "failed" | "cancelled"; exitCode: number; result: unknown }, now = Date.now()): Operation | undefined {
  db.query("UPDATE operations SET status = ?, exit_code = ?, result = ?, finished_at = ? WHERE id = ? AND status = 'running'").run(end.status, end.exitCode, JSON.stringify(end.result ?? null), iso(now), id);
  return getOperation(db, id, false);
}

/** At service start: runs left `running` by a previous process become `interrupted`. */
export function markInterrupted(db: Database, startedAt = Date.now()): number {
  return db.query("UPDATE operations SET status = 'interrupted', finished_at = ? WHERE status = 'running'").run(iso(startedAt)).changes;
}

/** Deletes operations (and, by cascade, their events) older than 7 days. */
export function pruneOperations(db: Database, now = Date.now()): number {
  return db.query("DELETE FROM operations WHERE created_at < ?").run(iso(now - OPERATION_RETENTION_MS)).changes;
}
