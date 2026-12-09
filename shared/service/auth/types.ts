/**
 * Types of the service authentication (spec 0030, section 9; PIN of spec 0039).
 *
 * Row types mirror the tables of migration 0002. Response types
 * (`SettingsView`, `SessionView`, `SessionState`) carry no secret field:
 * no PIN hash, token digest or key digest ever reaches a response. Since
 * spec 0039 the account has no username: it is unlocked by a 6-digit PIN.
 */

import type { PaletteId } from "../../palettes.ts";

/** The only account of the installation (row `id = 1`). */
export interface Account {
  pinHash: string;
  createdAt: string;
  pinChangedAt: string;
}

/** One session row; times are Unix seconds. */
export interface Session {
  id: number;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  ip: string;
  userAgent: string;
}

/** Keys of `service_settings`. */
export type SettingKey = "api.enabled" | "docker.enabled" | "setup.code" | "login.locked_until";

/** Permissions the account controls. */
export interface ServiceSettings {
  apiEnabled: boolean;
  dockerEnabled: boolean;
}

/** Kinds of `credentials`; `mcp_url` is reserved for spec 0032. */
export type CredentialKind = "api_key" | "mcp_url";

/** Credential metadata without the digest. */
export interface CredentialInfo {
  kind: CredentialKind;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
}

/** Kinds of failed attempts counted by the limit. */
export type AttemptKind = "login" | "setup_code" | "current_pin";

/**
 * Events of FR-011 (plus `setup_pending`, written to the log only), the MCP
 * URL of FR-013, the key limit of FR-014 and the PIN of spec 0039
 * (`pin_changed`, `pin_reset_cli`, `login_locked`, `pin_migration`).
 */
export const AUTH_EVENTS = [
  "setup_completed",
  "login_ok",
  "login_failed",
  "login_rate_limited",
  "logout",
  "settings_changed",
  "pin_changed",
  "pin_reset_cli",
  "login_locked",
  "pin_migration",
  "api_key_created",
  "api_key_revoked",
  "api_key_rate_limited",
  "mcp_url_created",
  "mcp_url_revoked",
] as const;
export type AuthEventName = (typeof AUTH_EVENTS)[number];

/** One authentication event; `detail` never holds a secret. */
export interface AuthEvent {
  ts: number;
  event: AuthEventName;
  ip: string;
  detail: Record<string, unknown>;
}

/** Who made a request: a browser session or the API key. */
export type Principal =
  | { kind: "session"; sessionId: number }
  | { kind: "key"; credential: "api_key" };

/** `GET /api/v1/settings` and the answers that change settings. */
export interface SettingsView {
  apiEnabled: boolean;
  dockerEnabled: boolean;
  /** Machine color theme (`tui.palette` in settings.json, spec 0055). */
  palette: PaletteId;
  docker: { socketAccessible: boolean; hint?: string };
  apiKey: { exists: false } | { exists: true; prefix: string; createdAt: string; lastUsedAt: string | null };
  /** URL of the MCP over HTTP (spec 0032): only the first 8 characters of the hash. */
  mcpUrl: { enabled: boolean; prefix: string | null; createdAt: string | null; lastUsedAt: string | null };
}

/** Answer of the login. */
export interface SessionView {
  expiresAt: string;
}

/** `GET /api/v1/auth/session`. */
export interface SessionState {
  authenticated: boolean;
  setupRequired: boolean;
  apiEnabled: boolean;
  dockerEnabled: boolean;
}

/** Field error codes of `error.fields`. */
export type FieldCode = "required" | "too_short" | "too_long" | "invalid_format" | "invalid_type" | "invalid_value" | "unknown_field" | "same_as_current" | "invalid_pin" | "weak_pin";
