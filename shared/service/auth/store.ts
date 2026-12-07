/**
 * Repository of the authentication tables of service.db (spec 0030,
 * migration 0002, and spec 0039, migration 0004): account, sessions, service
 * settings, credentials, failed attempts and events.
 *
 * Since spec 0039 the account keeps only the argon2id hash of the 6-digit
 * PIN (`pin_hash`), failed attempts live in `auth_attempts` (kinds
 * `login`, `setup_code` and `current_pin`) and the global lock of the
 * entry is the setting `login.locked_until` (Unix seconds).
 *
 * The account is the single row `id = 1`, created inside `BEGIN IMMEDIATE`
 * so two concurrent setups produce one account and one conflict. Sessions
 * expire 7 days after the last use or 30 days after creation, at most 20
 * live at once (the oldest leaves). `pruneAuth` removes expired sessions,
 * attempts older than 1 day and events older than 30 days; the service runs
 * it on each collector cycle. No function here returns a digest or a hash to
 * a response type.
 */
import type { Database } from "bun:sqlite";
import type { Account, AttemptKind, AuthEvent, CredentialInfo, CredentialKind, ServiceSettings, Session, SettingKey } from "./types.ts";

/** Idle limit of a session, in seconds (7 days). */
export const SESSION_IDLE_SECONDS = 7 * 86_400;
/** Absolute lifetime of a session, in seconds (30 days). */
export const SESSION_LIFETIME_SECONDS = 30 * 86_400;
/** Live sessions kept; creating one more removes the oldest. */
export const MAX_SESSIONS = 20;
/** Retention of failed attempts and of events, in seconds. */
export const ATTEMPT_RETENTION_SECONDS = 86_400;
export const EVENT_RETENTION_SECONDS = 30 * 86_400;

/** True when the database already has the tables of migration 0002. */
export function hasAuthTables(db: Database): boolean {
  return Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'account'").get());
}

/** The account, or undefined before the setup. */
export function getAccount(db: Database): Account | undefined {
  const row = db.query("SELECT pin_hash, created_at, pin_changed_at FROM account WHERE id = 1").get() as { pin_hash: string; created_at: string; pin_changed_at: string } | null;
  return row ? { pinHash: row.pin_hash, createdAt: row.created_at, pinChangedAt: row.pin_changed_at } : undefined;
}

/** True when the account exists. */
export function accountExists(db: Database): boolean {
  return Boolean(db.query("SELECT 1 FROM account WHERE id = 1").get());
}

/** Thrown by `createAccount` when the account already exists. */
export class AccountExists extends Error {
  constructor() {
    super("The account already exists.");
    this.name = "AccountExists";
  }
}

export interface CreateAccountInput {
  pinHash: string;
  settings: ServiceSettings;
  /** Called inside the transaction before the insert; throw to abort (the setup code check). */
  precondition?: () => void;
}

/**
 * Creates the account, writes the permissions and deletes the setup code in
 * one `BEGIN IMMEDIATE` transaction.
 *
 * @throws AccountExists when the account was created first by another request
 */
export function createAccount(db: Database, input: CreateAccountInput, now = new Date()): void {
  db.transaction(() => {
    if (accountExists(db)) throw new AccountExists();
    input.precondition?.();
    const iso = now.toISOString();
    db.query("INSERT INTO account (id, pin_hash, created_at, pin_changed_at) VALUES (1, ?, ?, ?)").run(input.pinHash, iso, iso);
    setSetting(db, "api.enabled", String(input.settings.apiEnabled), now);
    setSetting(db, "docker.enabled", String(input.settings.dockerEnabled), now);
    deleteSetting(db, "setup.code");
  }).immediate();
}

/** Replaces the PIN hash and `pin_changed_at`. */
export function updatePin(db: Database, pinHash: string, now = new Date()): void {
  db.query("UPDATE account SET pin_hash = ?, pin_changed_at = ? WHERE id = 1").run(pinHash, now.toISOString());
}

// Settings

/** Raw value of a setting. */
export function getSetting(db: Database, key: SettingKey): string | undefined {
  const row = db.query("SELECT value FROM service_settings WHERE key = ?").get(key) as { value: string } | null;
  return row?.value;
}

export function setSetting(db: Database, key: SettingKey, value: string, now = new Date()): void {
  db.query("INSERT INTO service_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").run(key, value, now.toISOString());
}

export function deleteSetting(db: Database, key: SettingKey): void {
  db.query("DELETE FROM service_settings WHERE key = ?").run(key);
}

/** Both permissions; false before the account exists (FR-007). */
export function getPermissions(db: Database): ServiceSettings {
  if (!accountExists(db)) return { apiEnabled: false, dockerEnabled: false };
  return { apiEnabled: getSetting(db, "api.enabled") === "true", dockerEnabled: getSetting(db, "docker.enabled") === "true" };
}

/** Setup state read by `service status`, on a read-only handle too. */
export function readSetupState(db: Database): { setupRequired: boolean; setupCode?: string } {
  if (!hasAuthTables(db)) return { setupRequired: true };
  if (accountExists(db)) return { setupRequired: false };
  const code = getSetting(db, "setup.code");
  return code ? { setupRequired: true, setupCode: code } : { setupRequired: true };
}

// Sessions

interface SessionRow {
  id: number;
  token_digest: Uint8Array;
  created_at: number;
  last_seen_at: number;
  expires_at: number;
  ip: string;
  user_agent: string;
}

const toSession = (r: SessionRow): Session => ({ id: r.id, createdAt: r.created_at, lastSeenAt: r.last_seen_at, expiresAt: r.expires_at, ip: r.ip, userAgent: r.user_agent });

/** Creates a session and keeps at most 20; returns its id and expiry. */
export function createSession(db: Database, tokenDigest: Uint8Array, nowSeconds: number, ip: string, userAgent: string): Session {
  return db.transaction(() => {
    const expires = nowSeconds + SESSION_LIFETIME_SECONDS;
    const result = db.query("INSERT INTO sessions (token_digest, created_at, last_seen_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)").run(tokenDigest, nowSeconds, nowSeconds, expires, ip, userAgent.slice(0, 200));
    db.query(`DELETE FROM sessions WHERE id NOT IN (SELECT id FROM sessions ORDER BY created_at DESC, id DESC LIMIT ${MAX_SESSIONS})`).run();
    return { id: Number(result.lastInsertRowid), createdAt: nowSeconds, lastSeenAt: nowSeconds, expiresAt: expires, ip, userAgent: userAgent.slice(0, 200) };
  }).immediate();
}

/** True when the session is past its idle limit or its lifetime. */
export function sessionExpired(session: Session, nowSeconds: number): boolean {
  return nowSeconds >= session.expiresAt || nowSeconds - session.lastSeenAt > SESSION_IDLE_SECONDS;
}

/** Session with this digest, with the stored digest for the constant-time check. */
export function findSessionByDigest(db: Database, tokenDigest: Uint8Array): { session: Session; digest: Uint8Array } | undefined {
  const row = db.query("SELECT * FROM sessions WHERE token_digest = ?").get(tokenDigest) as SessionRow | null;
  return row ? { session: toSession(row), digest: new Uint8Array(row.token_digest) } : undefined;
}

/** Renews `last_seen_at`; a value in the future (clock went back) stays until the clock passes it. */
export function touchSession(db: Database, id: number, nowSeconds: number): void {
  db.query("UPDATE sessions SET last_seen_at = ?1 WHERE id = ?2 AND last_seen_at < ?1").run(nowSeconds, id);
}

export function deleteSession(db: Database, id: number): void {
  db.query("DELETE FROM sessions WHERE id = ?").run(id);
}

/** Deletes every session, or every one except `except`; returns how many. */
export function revokeSessions(db: Database, options: { except?: number } = {}): number {
  const result = options.except === undefined ? db.query("DELETE FROM sessions").run() : db.query("DELETE FROM sessions WHERE id != ?").run(options.except);
  return result.changes;
}

/** Deletes expired sessions. */
export function pruneSessions(db: Database, nowSeconds: number): number {
  return db.query("DELETE FROM sessions WHERE expires_at <= ?1 OR last_seen_at < ?1 - ?2").run(nowSeconds, SESSION_IDLE_SECONDS).changes;
}

// Credentials

interface CredentialRow {
  kind: CredentialKind;
  digest: Uint8Array;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
}

/** Metadata of a credential, without its digest. */
export function getCredential(db: Database, kind: CredentialKind): CredentialInfo | undefined {
  const row = db.query("SELECT kind, prefix, created_at, last_used_at FROM credentials WHERE kind = ?").get(kind) as Omit<CredentialRow, "digest"> | null;
  return row ? { kind: row.kind, prefix: row.prefix, createdAt: row.created_at, lastUsedAt: row.last_used_at } : undefined;
}

/** Stored digest of a credential, for the constant-time check only. */
export function getCredentialDigest(db: Database, kind: CredentialKind): Uint8Array | undefined {
  const row = db.query("SELECT digest FROM credentials WHERE kind = ?").get(kind) as { digest: Uint8Array } | null;
  return row ? new Uint8Array(row.digest) : undefined;
}

/** Writes a new credential of this kind; the previous one stops working. */
export function replaceCredential(db: Database, kind: CredentialKind, credentialDigest: Uint8Array, prefix: string, now = new Date()): CredentialInfo {
  const createdAt = now.toISOString();
  db.query("INSERT OR REPLACE INTO credentials (kind, digest, prefix, created_at, last_used_at) VALUES (?, ?, ?, ?, NULL)").run(kind, credentialDigest, prefix, createdAt);
  return { kind, prefix, createdAt, lastUsedAt: null };
}

/** Deletes a credential; returns true when one existed. */
export function deleteCredential(db: Database, kind: CredentialKind): boolean {
  return db.query("DELETE FROM credentials WHERE kind = ?").run(kind).changes > 0;
}

/** Sets `last_used_at` at most once per minute. */
export function touchCredential(db: Database, kind: CredentialKind, now = new Date()): void {
  const minuteAgo = new Date(now.getTime() - 60_000).toISOString();
  db.query("UPDATE credentials SET last_used_at = ?1 WHERE kind = ?2 AND (last_used_at IS NULL OR last_used_at <= ?3)").run(now.toISOString(), kind, minuteAgo);
}

// Attempts

/** Failures of this IP since `sinceSeconds`, and the oldest of them. */
export function countFailures(db: Database, ip: string, sinceSeconds: number): { count: number; oldest?: number } {
  const row = db.query("SELECT COUNT(*) AS n, MIN(ts) AS oldest FROM auth_attempts WHERE ip = ? AND ts > ?").get(ip, sinceSeconds) as { n: number; oldest: number | null };
  return { count: row.n, ...(row.oldest !== null ? { oldest: row.oldest } : {}) };
}

/** Wrong PINs (login and current PIN) of every IP since `sinceSeconds` (spec 0039, global limit). */
export function countPinFailures(db: Database, sinceSeconds: number): number {
  return (db.query("SELECT COUNT(*) AS n FROM auth_attempts WHERE kind IN ('login', 'current_pin') AND ts > ?").get(sinceSeconds) as { n: number }).n;
}

export function recordFailure(db: Database, ip: string, kind: AttemptKind, nowSeconds: number): void {
  db.query("INSERT INTO auth_attempts (ip, ts, kind) VALUES (?, ?, ?)").run(ip, nowSeconds, kind);
}

/** Deletes the wrong PINs of every IP (the reset from the terminal); returns how many. */
export function clearPinFailures(db: Database): number {
  return db.query("DELETE FROM auth_attempts WHERE kind IN ('login', 'current_pin')").run().changes;
}

export function pruneAttempts(db: Database, nowSeconds: number): number {
  return db.query("DELETE FROM auth_attempts WHERE ts < ?").run(nowSeconds - ATTEMPT_RETENTION_SECONDS).changes;
}

// Global lock (spec 0039)

/** Unix second when the global lock ends, or undefined when none was set. */
export function getLockedUntil(db: Database): number | undefined {
  const value = Number(getSetting(db, "login.locked_until"));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** State of the global lock read by `service status`, on a read-only handle too. */
export function readLoginLock(db: Database, nowSeconds: number): { locked: false } | { locked: true; until: string; retryAfter: number } {
  if (!hasAuthTables(db)) return { locked: false };
  const until = getLockedUntil(db);
  if (until === undefined || until <= nowSeconds) return { locked: false };
  return { locked: true, until: new Date(until * 1000).toISOString(), retryAfter: until - nowSeconds };
}

// Events

export function recordAuthEvent(db: Database, event: AuthEvent): void {
  db.query("INSERT INTO auth_events (ts, event, ip, detail) VALUES (?, ?, ?, ?)").run(event.ts, event.event, event.ip, JSON.stringify(event.detail));
}

export function pruneAuthEvents(db: Database, nowSeconds: number): number {
  return db.query("DELETE FROM auth_events WHERE ts < ?").run(nowSeconds - EVENT_RETENTION_SECONDS).changes;
}

/** Runs the three clean-ups in one transaction. */
export function pruneAuth(db: Database, nowSeconds: number): void {
  db.transaction(() => {
    pruneSessions(db, nowSeconds);
    pruneAttempts(db, nowSeconds);
    pruneAuthEvents(db, nowSeconds);
  })();
}
