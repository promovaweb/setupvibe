/**
 * Migration 0012 of service.db (spec 0119, FR-007, DEC-011): action run
 * history per managed SSH machine.
 *
 * Stores only metadata and a sanitized summary of up to 4 KiB. Never stores
 * full command output, passwords, private keys or Tailscale auth keys.
 * Deleting a machine cascades to its run history.
 */
import type { ServiceMigration } from "./index.ts";

export const machineRunsMigration: ServiceMigration = {
  version: 12,
  name: "machine_runs",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS machine_runs (
        id TEXT PRIMARY KEY,
        machine TEXT NOT NULL REFERENCES machines(name) ON DELETE CASCADE,
        action TEXT NOT NULL,
        origin TEXT NOT NULL CHECK (origin IN ('cli', 'tui', 'web', 'mcp')),
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        code INTEGER NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('ok', 'failed', 'timeout', 'refused', 'skipped', 'cancelled')),
        summary TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_machine_runs_machine_started
        ON machine_runs (machine, started_at DESC);

      CREATE INDEX IF NOT EXISTS idx_machine_runs_started
        ON machine_runs (started_at DESC);
    `);
  },
};
