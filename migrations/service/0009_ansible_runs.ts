/**
 * Migration 0009 of service.db (spec 0110, DEC-002): Ansible run history.
 *
 * Stores playbook runs, simulations and ad-hoc commands independently from
 * `operations`, which expire after 7 days and do not cover direct CLI or TUI
 * runs. Every JSON column is guarded by `json_valid`. Only masked events and
 * summaries are written here.
 */
import type { ServiceMigration } from "./index.ts";

export const ansibleRunsMigration: ServiceMigration = {
  version: 9,
  name: "ansible_runs",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ansible_runs (
        id TEXT PRIMARY KEY,
        project TEXT NOT NULL,
        environment TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('run', 'simulate', 'adhoc')),
        target TEXT NOT NULL,
        playbook_hash TEXT,
        options_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(options_json)),
        actor TEXT NOT NULL,
        pid INTEGER,
        process_started_at TEXT,
        status TEXT NOT NULL CHECK (status IN ('running', 'succeeded', 'failed', 'cancelled', 'timed_out', 'interrupted')),
        started_at TEXT NOT NULL,
        finished_at TEXT,
        exit_code INTEGER,
        hosts_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hosts_json)),
        events_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(events_json)),
        events_truncated INTEGER NOT NULL DEFAULT 0 CHECK (events_truncated IN (0, 1)),
        parent_run_id TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_ansible_runs_project_started
        ON ansible_runs (project, started_at DESC, id DESC);
    `);
  },
};
