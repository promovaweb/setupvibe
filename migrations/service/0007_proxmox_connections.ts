/**
 * Migration 0007 of service.db (spec 0090, DEC-003): Proxmox VE connections.
 *
 * One row per server or cluster, reached through the REST API with a token or
 * through `pvesh` on the node itself. The table keeps only the token
 * identifier: the secret stays in the encrypted vault as `proxmox.<name>`.
 */
import type { ServiceMigration } from "./index.ts";

export const proxmoxConnectionsMigration: ServiceMigration = {
  version: 7,
  name: "proxmox_connections",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS proxmox_connections (
        name TEXT PRIMARY KEY,
        mode TEXT NOT NULL CHECK (mode IN ('api', 'local')),
        url TEXT,
        token_id TEXT,
        tls_verify INTEGER NOT NULL DEFAULT 1 CHECK (tls_verify IN (0, 1)),
        created_at TEXT NOT NULL,
        tested_at TEXT,
        version TEXT,
        CHECK ((mode = 'api' AND url IS NOT NULL AND token_id IS NOT NULL) OR (mode = 'local' AND url IS NULL AND token_id IS NULL))
      );
    `);
  },
};
