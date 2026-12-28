/**
 * Migration 0008 of service.db (spec 0109, DEC-003): Ansible projects.
 *
 * One row per registered folder. Machines, variables and secrets stay in the
 * files of the project, and the key of each environment in the encrypted
 * vault: the table holds neither. `key_exports` is a JSON object with the
 * date of the last export of the key of each environment.
 */
import type { ServiceMigration } from "./index.ts";

export const ansibleProjectsMigration: ServiceMigration = {
  version: 8,
  name: "ansible_projects",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS ansible_projects (
        name TEXT PRIMARY KEY,
        path TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        read_at TEXT,
        key_exports TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(key_exports))
      );
    `);
  },
};
