/**
 * The service database, `service.db` in the SetupVibe data directory (spec 0029).
 *
 * `openServiceDb()` checks the schema version read-only first, so a database
 * newer than the binary is refused with CONFIG (3) and its file stays byte
 * for byte the same. Then it sets the pragmas (WAL, incremental auto-vacuum,
 * foreign keys, 5 s busy timeout), applies the missing migrations of
 * `migrations/service/` one transaction each and keeps the file at 0600.
 *
 * The queries used by the collector, `service status` and the API of spec
 * 0031 live here too: `insertCycle` writes one cycle and applies the 7-day
 * retention in the same transaction, `seriesBetween` reads a range by the
 * `ts` index and `latestMeasurements` returns the last size of each item.
 * `serviceDb()` returns the database opened by the running service.
 */
import { Database } from "bun:sqlite";
import { chmodSync, existsSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { statePath } from "../state/store.ts";
import { latestServiceSchema, SERVICE_MIGRATIONS, type ServiceMigration } from "../../migrations/service/index.ts";
import type { CollectorEvent, CycleData, SizeMeasurement } from "./types.ts";

/** Retention of series rows and events: 7 days. */
export const RETENTION_SECONDS = 7 * 86_400;

/** Series tables, all indexed by `ts`; the retention runs on each of them. */
export const SERIES_TABLES = ["samples", "disk_samples", "net_samples", "docker_samples", "container_samples", "collector_events"] as const;
export type SeriesTable = (typeof SERIES_TABLES)[number];

/** Every table of the metrics schema, as `serviceDbStats` counts them. */
export const SERVICE_TABLES = [...SERIES_TABLES, "size_measurements", "schema_migrations"] as const;

/** Path of service.db. */
export function serviceDbPath(): string {
  return statePath("service.db");
}

export interface OpenServiceDbOptions {
  path?: string;
  migrations?: readonly ServiceMigration[];
  /** Opens without creating, migrating or changing the file; for `service status`. */
  readonly?: boolean;
}

function corrupt(path: string, error: unknown): AppError {
  const message = error instanceof Error ? error.message : String(error);
  return new AppError(ExitCode.CONFIG, `${path} is not a readable SQLite database (${message}). Move the file away and start the service again; SetupVibe never deletes it.`, { path });
}

function isCorruption(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? "";
  return /SQLITE_(CORRUPT|NOTADB)/.test(code) || /file is not a database|malformed/i.test(error instanceof Error ? error.message : "");
}

/** Highest version in `schema_migrations`, 0 when the table does not exist. */
export function schemaVersion(db: Database): number {
  const table = db.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'").get();
  if (!table) return 0;
  const row = db.query("SELECT MAX(version) AS v FROM schema_migrations").get() as { v: number | null };
  return row.v ?? 0;
}

function tooNew(path: string, found: number, known: number): AppError {
  return new AppError(
    ExitCode.CONFIG,
    `${path} uses schema version ${found}, newer than this SetupVibe knows (${known}). Run: ${manifest.bin} ${currentEditionId()} upgrade`,
    { path, schemaVersion: found, known },
  );
}

/**
 * Opens service.db, creating it and applying the migrations.
 *
 * @throws AppError CONFIG for a newer schema or a corrupted file
 */
export function openServiceDb(options: OpenServiceDbOptions = {}): Database {
  const path = options.path ?? serviceDbPath();
  const migrations = options.migrations ?? SERVICE_MIGRATIONS;
  const known = latestServiceSchema(migrations);
  if (options.readonly) {
    try {
      const db = new Database(path, { readonly: true });
      db.exec("PRAGMA busy_timeout = 5000");
      schemaVersion(db);
      return db;
    } catch (error) {
      throw isCorruption(error) ? corrupt(path, error) : error;
    }
  }
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  if (existsSync(path)) {
    // Read-only look first: a newer schema must leave the file untouched.
    let found = 0;
    try {
      const probe = new Database(path, { readonly: true });
      try {
        found = schemaVersion(probe);
      } finally {
        probe.close();
      }
    } catch (error) {
      throw isCorruption(error) ? corrupt(path, error) : error;
    }
    if (found > known) throw tooNew(path, found, known);
  }
  let db: Database;
  try {
    db = new Database(path, { create: true, strict: true });
    // auto_vacuum only takes effect before the first table exists.
    db.exec("PRAGMA auto_vacuum = INCREMENTAL");
    db.exec("PRAGMA journal_mode = WAL");
    db.exec("PRAGMA synchronous = NORMAL");
    db.exec("PRAGMA foreign_keys = ON");
    db.exec("PRAGMA busy_timeout = 5000");
    migrate(db, migrations, path);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw isCorruption(error) ? corrupt(path, error) : error;
  }
  for (const file of [path, `${path}-wal`, `${path}-shm`]) {
    try {
      chmodSync(file, 0o600);
    } catch {
      // The WAL files appear on the first write.
    }
  }
  return db;
}

/** Applies the migrations above the current version, one transaction each. */
function migrate(db: Database, migrations: readonly ServiceMigration[], path: string): void {
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)");
  const current = schemaVersion(db);
  const known = latestServiceSchema(migrations);
  if (current > known) {
    db.close();
    throw tooNew(path, current, known);
  }
  const record = db.query("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)");
  for (const migration of migrations) {
    if (migration.version <= current) continue;
    db.transaction(() => {
      migration.up(db);
      record.run(migration.version, migration.name, new Date().toISOString());
    })();
  }
}

export interface ServiceDbStats {
  path: string;
  exists: boolean;
  sizeBytes: number;
  schemaVersion: number;
  tables: Record<string, number>;
}

/** Path, size (database plus WAL), schema version and row count per table. */
export function serviceDbStats(db?: Database, path = serviceDbPath()): ServiceDbStats {
  const size = (file: string) => {
    try {
      return statSync(file).size;
    } catch {
      return 0;
    }
  };
  const tables: Record<string, number> = {};
  if (db) {
    const present = new Set((db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((r) => r.name));
    for (const table of SERVICE_TABLES) {
      if (present.has(table)) tables[table] = (db.query(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    }
  }
  return { path, exists: existsSync(path), sizeBytes: size(path) + size(`${path}-wal`), schemaVersion: db ? schemaVersion(db) : 0, tables };
}

/** Deletes series rows and events older than 7 days, keeping the last size of each item. */
export function applyRetention(db: Database, now: number): void {
  const cutoff = now - RETENTION_SECONDS;
  for (const table of SERIES_TABLES) db.query(`DELETE FROM ${table} WHERE ts < ?`).run(cutoff);
  db.query(`
    DELETE FROM size_measurements
    WHERE measured_at < ?1
      AND measured_at < (SELECT MAX(m.measured_at) FROM size_measurements m WHERE m.kind = size_measurements.kind AND m.name = size_measurements.name)
  `).run(cutoff);
}

const insertSql = {
  samples: "INSERT OR REPLACE INTO samples (ts, cpu_pct, load1, load5, load15, mem_used, mem_total, swap_used, swap_total, uptime_sec) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  disk: "INSERT OR REPLACE INTO disk_samples (ts, mount, device, fs_type, size_bytes, used_bytes, avail_bytes, read_bps, write_bps) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  net: "INSERT OR REPLACE INTO net_samples (ts, iface, rx_bps, tx_bps, rx_total, tx_total) VALUES (?, ?, ?, ?, ?, ?)",
  docker: "INSERT OR REPLACE INTO docker_samples (ts, containers, running, paused, stopped, images, volumes, networks, services) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  container: "INSERT OR REPLACE INTO container_samples (ts, container_id, name, image, state, cpu_pct, mem_used, mem_limit, net_rx_bps, net_tx_bps, blk_read_bps, blk_write_bps) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  event: "INSERT INTO collector_events (ts, source, status, message) VALUES (?, ?, ?, ?)",
  measurement: "INSERT INTO size_measurements (measured_at, kind, name, path, size_bytes, duration_ms) VALUES (?, ?, ?, ?, ?, ?)",
};

/** A cycle to write; `system` is absent when the system read failed. */
export type CycleWrite = Omit<CycleData, "system"> & { system?: CycleData["system"] };

const int = (n: number) => Math.max(0, Math.round(n));
const real = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Writes one cycle and its events, then applies the retention, in one
 * transaction. The primary key keeps one row per minute and item.
 */
export function insertCycle(db: Database, cycle: CycleWrite, now: number, events: readonly CollectorEvent[] = []): void {
  db.transaction(() => {
    const s = cycle.system;
    if (s) db.query(insertSql.samples).run(cycle.ts, Math.min(100, real(s.cpu_pct)), real(s.load1), real(s.load5), real(s.load15), int(s.mem_used), int(s.mem_total), int(s.swap_used), int(s.swap_total), int(s.uptime_sec));
    const disk = db.query(insertSql.disk);
    for (const d of cycle.disks) disk.run(cycle.ts, d.mount, d.device, d.fs_type, int(d.size_bytes), int(d.used_bytes), int(d.avail_bytes), real(d.read_bps), real(d.write_bps));
    const net = db.query(insertSql.net);
    for (const n of cycle.net) net.run(cycle.ts, n.iface, real(n.rx_bps), real(n.tx_bps), int(n.rx_total), int(n.tx_total));
    if (cycle.docker) {
      const k = cycle.docker;
      db.query(insertSql.docker).run(cycle.ts, int(k.containers), int(k.running), int(k.paused), int(k.stopped), int(k.images), int(k.volumes), int(k.networks), int(k.services));
    }
    const container = db.query(insertSql.container);
    for (const c of cycle.containers ?? []) {
      container.run(cycle.ts, c.container_id, c.name, c.image, c.state, real(c.cpu_pct), int(c.mem_used), int(c.mem_limit), real(c.net_rx_bps), real(c.net_tx_bps), real(c.blk_read_bps), real(c.blk_write_bps));
    }
    insertEventsIn(db, events);
    applyRetention(db, now);
  })();
}

function insertEventsIn(db: Database, events: readonly CollectorEvent[]): void {
  const event = db.query(insertSql.event);
  for (const e of events) event.run(e.ts, e.source, e.status, e.message);
}

/** Writes events in their own transaction (size rounds and database failures). */
export function insertEvents(db: Database, events: readonly CollectorEvent[]): void {
  if (events.length) db.transaction(() => insertEventsIn(db, events))();
}

/** Writes the measurements of one size round in one transaction. */
export function insertMeasurements(db: Database, rows: readonly SizeMeasurement[], events: readonly CollectorEvent[] = []): void {
  db.transaction(() => {
    const insert = db.query(insertSql.measurement);
    for (const m of rows) insert.run(m.measured_at, m.kind, m.name, m.path, int(m.size_bytes), int(m.duration_ms));
    insertEventsIn(db, events);
  })();
}

let current: Database | undefined;

/** Database opened by the running service; spec 0030 and 0031 read it here. */
export function serviceDb(): Database {
  if (!current) throw new AppError(ExitCode.CONFIG, "The service database is not open. Start it with service run.");
  return current;
}

/** Sets (or clears) the database returned by `serviceDb()`; called by `startService`. */
export function setServiceDb(db: Database | undefined): void {
  current = db;
}

/** Rows of a series table with `ts` between `from` and `to`, inclusive, in time order. */
export function seriesBetween(table: SeriesTable, from: number, to: number, db: Database = serviceDb()): Array<Record<string, unknown>> {
  if (!SERIES_TABLES.includes(table)) throw new AppError(ExitCode.USAGE, `Unknown series table: ${table}.`);
  return db.query(`SELECT * FROM ${table} WHERE ts BETWEEN ? AND ? ORDER BY ts`).all(from, to) as Array<Record<string, unknown>>;
}

/** The last measurement of each `(kind, name)`. */
export function latestMeasurements(db: Database = serviceDb()): SizeMeasurement[] {
  return db.query(`
    SELECT m.* FROM size_measurements m
    WHERE m.measured_at = (SELECT MAX(x.measured_at) FROM size_measurements x WHERE x.kind = m.kind AND x.name = m.name)
    GROUP BY m.kind, m.name
    ORDER BY m.kind, m.name
  `).all() as SizeMeasurement[];
}

/** Last state of each source, from `collector_events`, for `service status` in another process. */
export function storedSourceStates(db: Database): Record<string, { status: string; message: string; since: number }> {
  const rows = db.query(`
    SELECT e.source, e.status, e.message, e.ts FROM collector_events e
    WHERE e.id = (SELECT MAX(x.id) FROM collector_events x WHERE x.source = e.source)
  `).all() as Array<{ source: string; status: string; message: string; ts: number }>;
  return Object.fromEntries(rows.map((r) => [r.source, { status: r.status, message: r.message, since: r.ts }]));
}

/** `ts` of the newest sample, or undefined. */
export function lastCollection(db: Database): number | undefined {
  const row = db.query("SELECT MAX(ts) AS ts FROM samples").get() as { ts: number | null };
  return row.ts ?? undefined;
}
