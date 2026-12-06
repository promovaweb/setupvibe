/**
 * The `credentials` row of the MCP over HTTP (spec 0032, FR-002).
 *
 * The table comes from migration 0002 of spec 0030, which keeps
 * `kind = 'mcp_url'` for this spec: at most one row (the primary key is the
 * kind), holding the SHA-256 digest of the hash, its first 8 characters and
 * the dates. The hash itself is never written. No row means the MCP over
 * HTTP is off. This module never creates or changes the table and never
 * touches the other rows (the API key).
 */
import type { Database } from "bun:sqlite";
import { serviceDb } from "../db.ts";

export const MCP_URL_KIND = "mcp_url";

/** The row of the MCP URL. */
export interface McpUrlCredential {
  digest: Uint8Array;
  prefix: string;
  created_at: string;
  last_used_at: string | null;
}

/** Reads the row; undefined when no URL was generated. */
export function readMcpCredential(db: Database = serviceDb()): McpUrlCredential | undefined {
  const row = db.query("SELECT digest, prefix, created_at, last_used_at FROM credentials WHERE kind = ?").get(MCP_URL_KIND) as McpUrlCredential | null;
  return row ? { ...row, digest: new Uint8Array(row.digest) } : undefined;
}

/** Writes the row, replacing the previous URL. */
export function writeMcpCredential(db: Database, row: { digest: Uint8Array; prefix: string; created_at: string }): void {
  db.query("INSERT OR REPLACE INTO credentials (kind, digest, prefix, created_at, last_used_at) VALUES (?, ?, ?, ?, NULL)").run(MCP_URL_KIND, row.digest, row.prefix, row.created_at);
}

/** Deletes the row; true when there was one. */
export function deleteMcpCredential(db: Database = serviceDb()): boolean {
  return db.query("DELETE FROM credentials WHERE kind = ?").run(MCP_URL_KIND).changes > 0;
}

/** Records the last use, only on the row whose digest is still this one. */
export function touchMcpCredential(db: Database, digest: Uint8Array, at: string): void {
  db.query("UPDATE credentials SET last_used_at = ? WHERE kind = ? AND digest = ?").run(at, MCP_URL_KIND, digest);
}
