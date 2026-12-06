/**
 * Migration 0002 of service.db (spec 0030): account, sessions, service
 * settings, credentials, login attempts and authentication events.
 *
 * Secrets never live here in clear text: the password is an argon2id hash,
 * session tokens and API keys are stored as SHA-256 digests. The only clear
 * value is `setup.code`, kept while there is no account so the terminal of
 * the machine can show it (`service status`), and deleted when the account
 * is created. `api.enabled` and `docker.enabled` start as "false".
 */
import type { ServiceMigration } from "./index.ts";

export const authMigration: ServiceMigration = {
  version: 2,
  name: "auth",
  up(db) {
    db.exec(`
      CREATE TABLE account (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        username TEXT NOT NULL CHECK (length(username) BETWEEN 3 AND 32),
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        password_changed_at TEXT NOT NULL
      );
      CREATE TABLE sessions (
        id INTEGER PRIMARY KEY,
        account_id INTEGER NOT NULL DEFAULT 1 REFERENCES account(id) ON DELETE CASCADE,
        token_digest BLOB NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        last_seen_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        ip TEXT NOT NULL DEFAULT '',
        user_agent TEXT NOT NULL DEFAULT '' CHECK (length(user_agent) <= 200)
      );
      CREATE INDEX sessions_expires ON sessions (expires_at);
      CREATE TABLE service_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE credentials (
        kind TEXT PRIMARY KEY CHECK (kind IN ('api_key', 'mcp_url')),
        digest BLOB NOT NULL,
        prefix TEXT NOT NULL CHECK (length(prefix) = 8),
        created_at TEXT NOT NULL,
        last_used_at TEXT
      );
      CREATE TABLE login_attempts (
        id INTEGER PRIMARY KEY,
        ip TEXT NOT NULL,
        ts INTEGER NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('login', 'setup_code', 'current_password'))
      );
      CREATE INDEX login_attempts_ip_ts ON login_attempts (ip, ts);
      CREATE TABLE auth_events (
        id INTEGER PRIMARY KEY,
        ts INTEGER NOT NULL,
        event TEXT NOT NULL,
        ip TEXT NOT NULL DEFAULT '',
        detail TEXT NOT NULL DEFAULT '{}'
      );
      CREATE INDEX auth_events_ts ON auth_events (ts);
    `);
    const now = new Date().toISOString();
    const insert = db.query("INSERT INTO service_settings (key, value, updated_at) VALUES (?, 'false', ?)");
    insert.run("api.enabled", now);
    insert.run("docker.enabled", now);
  },
};
