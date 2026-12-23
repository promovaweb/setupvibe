/**
 * Migration 0006 of service.db (spec 0089, DEC-001): managed Docker Swarm stacks.
 *
 * Stores the binding between each managed stack name and its real absolute
 * Compose source file on disk, along with SHA-256 checksums for optimistic
 * concurrency control and deploy drift tracking. Lazy registration of existing
 * `~/.setupvibe/stacks/` and `~/.setupvibe/portainer/stack.yml` files happens
 * in application code on first read so the migration transaction never touches
 * the filesystem.
 */
import type { ServiceMigration } from "./index.ts";

export const managedStacksMigration: ServiceMigration = {
  version: 6,
  name: "managed_stacks",
  up(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS managed_stacks (
        name TEXT PRIMARY KEY,
        source_path TEXT NOT NULL UNIQUE,
        source_sha256 TEXT,
        origin TEXT NOT NULL CHECK (origin IN ('adopted', 'setupvibe', 'portainer')),
        adopted_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deployed_at TEXT,
        deployed_sha256 TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS managed_stacks_source_path_uidx ON managed_stacks (source_path);
    `);
  },
};
