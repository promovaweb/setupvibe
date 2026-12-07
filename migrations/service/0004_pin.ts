/**
 * Migration 0004 of service.db (spec 0039): the account is unlocked by a
 * 6-digit PIN instead of a username and a password.
 *
 * What it does, in the migration transaction:
 * - deletes the account row, so the password hash leaves the database, and
 *   every session (the browsers must sign in again);
 * - drops the `username` column and renames `password_hash` and
 *   `password_changed_at` to `pin_hash` and `pin_changed_at`;
 * - creates `auth_attempts`, the failed attempts with the kinds `login`,
 *   `setup_code` and `current_pin`, and empties `login_attempts`, whose
 *   CHECK still names `current_password` (the table stays, empty and
 *   unused, because migrations here never drop a table);
 * - writes a new setup code, so the service goes back to the first run and
 *   `service status` shows the code at once, and records `pin_migration`
 *   in `auth_events` when an account existed.
 *
 * The API key, the MCP URL, the permissions and every metric stay.
 */
import { newSetupCode } from "../../shared/service/auth/tokens.ts";
import type { ServiceMigration } from "./index.ts";

export const pinMigration: ServiceMigration = {
  version: 4,
  name: "pin",
  up(db) {
    const now = new Date();
    const hadAccount = Boolean(db.query("SELECT 1 FROM account WHERE id = 1").get());
    const sessions = db.query("DELETE FROM sessions").run().changes;
    db.query("DELETE FROM account").run();
    db.exec(`
      ALTER TABLE account DROP COLUMN username;
      ALTER TABLE account RENAME COLUMN password_hash TO pin_hash;
      ALTER TABLE account RENAME COLUMN password_changed_at TO pin_changed_at;
      CREATE TABLE auth_attempts (
        id INTEGER PRIMARY KEY,
        ip TEXT NOT NULL,
        ts INTEGER NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('login', 'setup_code', 'current_pin'))
      );
      CREATE INDEX auth_attempts_ip_ts ON auth_attempts (ip, ts);
      CREATE INDEX auth_attempts_kind_ts ON auth_attempts (kind, ts);
      DELETE FROM login_attempts;
      DELETE FROM service_settings WHERE key IN ('setup.code', 'login.locked_until');
    `);
    db.query("INSERT INTO service_settings (key, value, updated_at) VALUES ('setup.code', ?, ?)").run(newSetupCode(), now.toISOString());
    if (hadAccount) {
      db.query("INSERT INTO auth_events (ts, event, ip, detail) VALUES (?, 'pin_migration', '', ?)").run(Math.floor(now.getTime() / 1000), JSON.stringify({ sessionsRevoked: sessions }));
    }
  },
};
