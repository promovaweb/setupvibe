/**
 * URL of the MCP over HTTP (spec 0032, FR-002, FR-003 and NFR-001).
 *
 * The hash is 32 bytes from `crypto.getRandomValues` in base64url (43
 * characters). Only its SHA-256 digest and its first 8 characters reach the
 * database (`store.ts`); the URL with the hash is returned once, by
 * `rotateMcpUrl`, and never again. A rotation replaces the row, so the old
 * URL stops working on the next request; a revocation deletes it and turns
 * the MCP over HTTP off.
 *
 * `verifyMcpHash` refuses a value that is not 43 base64url characters
 * before reading the database, then compares digests in constant time. The
 * row is read on every request (one primary-key lookup), so a rotation or
 * revocation made by `service mcp-url` in another process counts at once.
 * `last_used_at` is written at most once a minute.
 */
import type { Database } from "bun:sqlite";
import { createHash, timingSafeEqual } from "node:crypto";
import { serviceDb } from "../db.ts";
import { deleteMcpCredential, readMcpCredential, touchMcpCredential, writeMcpCredential, type McpUrlCredential } from "./store.ts";

/** Shape of a hash: 43 base64url characters (32 bytes). */
export const MCP_HASH_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Bytes of a hash. */
export const MCP_HASH_BYTES = 32;

/** Characters of the hash kept to name the active URL. */
export const MCP_PREFIX_LENGTH = 8;

/** Minimum time between two writes of last_used_at. */
export const LAST_USED_INTERVAL_MS = 60_000;

/** State shown by `service mcp-url` and the web settings; never the hash or the digest. */
export interface McpUrlStatus {
  enabled: boolean;
  prefix: string | null;
  created_at: string | null;
  last_used_at: string | null;
}

/** SHA-256 of a hash. */
export function mcpDigest(hash: string): Uint8Array {
  return new Uint8Array(createHash("sha256").update(hash).digest());
}

/** A new random hash. */
export function newMcpHash(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(MCP_HASH_BYTES))).toString("base64url");
}

/** Current state of the MCP URL. */
export function mcpUrlStatus(db: Database = serviceDb()): McpUrlStatus {
  const row = readMcpCredential(db);
  return row
    ? { enabled: true, prefix: row.prefix, created_at: row.created_at, last_used_at: row.last_used_at }
    : { enabled: false, prefix: null, created_at: null, last_used_at: null };
}

/**
 * Generates a URL, replacing the previous one. `base` is the address of the
 * service, such as http://192.0.2.10:7373.
 *
 * @returns the URL with the hash (shown once) and the public state
 */
export function rotateMcpUrl(base: string, db: Database = serviceDb(), now = Date.now()): McpUrlStatus & { url: string } {
  const hash = newMcpHash();
  const created_at = new Date(now).toISOString();
  const prefix = hash.slice(0, MCP_PREFIX_LENGTH);
  writeMcpCredential(db, { digest: mcpDigest(hash), prefix, created_at });
  return { url: `${base.replace(/\/+$/, "")}/mcp/${hash}`, enabled: true, prefix, created_at, last_used_at: null };
}

/** Deletes the URL; the MCP over HTTP is off until a new one is generated. */
export function revokeMcpUrl(db: Database = serviceDb()): { revoked: boolean } {
  return { revoked: deleteMcpCredential(db) };
}

/**
 * Checks a hash from a request path.
 *
 * @returns the row when the hash is the active one, otherwise undefined
 */
export function verifyMcpHash(hash: string, db: Database = serviceDb()): McpUrlCredential | undefined {
  if (!MCP_HASH_PATTERN.test(hash)) return undefined;
  const row = readMcpCredential(db);
  if (!row || row.digest.byteLength !== 32) return undefined;
  return timingSafeEqual(mcpDigest(hash), row.digest) ? row : undefined;
}

/** Writes last_used_at when the last write is older than a minute. */
export function touchLastUsed(db: Database, row: McpUrlCredential, now = Date.now()): void {
  const last = row.last_used_at ? Date.parse(row.last_used_at) : Number.NaN;
  if (Number.isFinite(last) && now - last < LAST_USED_INTERVAL_MS) return;
  touchMcpCredential(db, row.digest, new Date(now).toISOString());
}
