/**
 * Migration 0010 of service.db (spec 0115, DEC-003): local Docker log history.
 *
 * Stores enabled/disabled sources, incremental collection cursors, daily JSONL
 * file metadata and detected Engine rotation gaps. The raw log lines live in
 * per-source daily JSONL files under `~/.setupvibe/docker-logs/`.
 */
import type { ServiceMigration } from "./index.ts";

export const dockerLogHistoryMigration: ServiceMigration = {
  version: 10,
  name: "docker_log_history",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS docker_log_sources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kind TEXT NOT NULL CHECK (kind IN ('container', 'service')),
        source_key TEXT NOT NULL,
        target_id TEXT,
        enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
        retention_days INTEGER NOT NULL DEFAULT 7 CHECK (retention_days BETWEEN 1 AND 90),
        cursor_ts TEXT,
        cursor_hash TEXT,
        cursor_count INTEGER NOT NULL DEFAULT 0,
        cleared_at TEXT,
        generation INTEGER NOT NULL DEFAULT 0,
        last_collected_at TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (kind, source_key)
      );

      CREATE TABLE IF NOT EXISTS docker_log_cursors (
        source_id INTEGER NOT NULL REFERENCES docker_log_sources(id) ON DELETE CASCADE,
        cursor_key TEXT NOT NULL,
        cursor_ts TEXT NOT NULL,
        cursor_hash TEXT,
        cursor_count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (source_id, cursor_key)
      );

      CREATE TABLE IF NOT EXISTS docker_log_days (
        source_id INTEGER NOT NULL REFERENCES docker_log_sources(id) ON DELETE CASCADE,
        day TEXT NOT NULL,
        file_rel TEXT NOT NULL,
        line_count INTEGER NOT NULL DEFAULT 0,
        size_bytes INTEGER NOT NULL DEFAULT 0,
        first_ts TEXT,
        last_ts TEXT,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (source_id, day)
      );

      CREATE TABLE IF NOT EXISTS docker_log_gaps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_id INTEGER NOT NULL REFERENCES docker_log_sources(id) ON DELETE CASCADE,
        from_ts TEXT NOT NULL,
        to_ts TEXT NOT NULL,
        reason TEXT NOT NULL,
        recorded_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_docker_log_sources_enabled
        ON docker_log_sources (enabled, kind, source_key);

      CREATE INDEX IF NOT EXISTS idx_docker_log_days_day
        ON docker_log_days (day, source_id);

      CREATE INDEX IF NOT EXISTS idx_docker_log_gaps_source_ts
        ON docker_log_gaps (source_id, from_ts, to_ts);
    `);
  },
};
