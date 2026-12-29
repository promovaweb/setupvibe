/**
 * Migration 0011 of service.db (spec 0118, FR-002, DEC-005): managed SSH
 * machines and their origins/links.
 *
 * Stores only connection metadata, key paths (never private key content),
 * confirmed host fingerprints and the latest read state. No password,
 * passphrase, token or entry key is ever stored here.
 */
import type { ServiceMigration } from "./index.ts";

export const machinesMigration: ServiceMigration = {
  version: 11,
  name: "machines",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS machines (
        name TEXT PRIMARY KEY,
        address TEXT NOT NULL,
        user TEXT NOT NULL,
        port INTEGER NOT NULL DEFAULT 22 CHECK (port BETWEEN 1 AND 65535),
        key_path TEXT,
        ssh_alias TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        host_fingerprint TEXT,
        previous_address TEXT,
        last_state TEXT,
        last_checked_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS machine_origins (
        machine TEXT NOT NULL REFERENCES machines(name) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('manual', 'ssh-config', 'tailscale', 'swarm', 'ansible', 'proxmox')),
        ref TEXT NOT NULL,
        imported_at TEXT NOT NULL,
        PRIMARY KEY (machine, kind, ref)
      );

      CREATE INDEX IF NOT EXISTS idx_machines_address_port
        ON machines (lower(address), port);
    `);
  },
};
