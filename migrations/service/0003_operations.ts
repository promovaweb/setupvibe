/**
 * Migration 0003 of service.db (spec 0031): operations asked through the API
 * and their events.
 *
 * `operations` keeps plans (`mode = 'plan'`) and runs (`mode = 'run'`) with
 * the actor (`session`, `key:<public prefix>` or `mcp`), the validated
 * command, arguments and options, the plan, the final envelope and the exit
 * code. `operation_events` keeps the NDJSON events of a run in order. Dates
 * are ISO 8601 text. Rows older than 7 days are deleted by the service.
 * No credential is ever stored here.
 */
import type { ServiceMigration } from "./index.ts";

export const operationsMigration: ServiceMigration = {
  version: 3,
  name: "operations",
  up(db) {
    db.exec(`
      CREATE TABLE operations (
        id TEXT PRIMARY KEY,
        edition TEXT NOT NULL,
        command TEXT NOT NULL,
        args TEXT NOT NULL DEFAULT '[]',
        options TEXT NOT NULL DEFAULT '{}',
        mode TEXT NOT NULL CHECK (mode IN ('plan', 'run')),
        plan_id TEXT REFERENCES operations (id) ON DELETE SET NULL,
        status TEXT NOT NULL CHECK (status IN ('planned', 'consumed', 'expired', 'running', 'succeeded', 'failed', 'cancelled', 'interrupted')),
        actor TEXT NOT NULL,
        plan TEXT,
        result TEXT,
        exit_code INTEGER,
        created_at TEXT NOT NULL,
        started_at TEXT,
        finished_at TEXT,
        expires_at TEXT
      );
      CREATE INDEX operations_created ON operations (created_at);
      CREATE TABLE operation_events (
        operation_id TEXT NOT NULL REFERENCES operations (id) ON DELETE CASCADE,
        seq INTEGER NOT NULL CHECK (seq >= 1),
        at TEXT NOT NULL,
        event TEXT NOT NULL,
        PRIMARY KEY (operation_id, seq)
      ) WITHOUT ROWID;
    `);
  },
};
