/**
 * Actor of an API request (spec 0031, FR-010).
 *
 * The guard of spec 0030 authenticates and hands the router a principal,
 * which reaches the handler in `ctx.principal`: `{ kind: "session" }` or
 * `{ kind: "key", credential: "api_key" }`; the public prefix of the key is
 * read from the credentials table by `keyPrefix`. This module only names it for the operation
 * record and the log: `session`, `key:<public prefix>` or `mcp` (spec 0032).
 * It never authenticates and never sees the key itself; a prefix that does
 * not look like a public prefix is left out.
 */

/** Public prefix of an API key: short, in the base64url alphabet of the key (letters, digits, `_` and `-`). */
const PREFIX = /^[A-Za-z0-9_-]{1,32}$/;

/** The actor recorded for a principal. */
export function actorOf(principal: unknown, keyPrefix?: () => string | undefined): string {
  const p = (principal ?? {}) as { kind?: unknown; prefix?: unknown; keyPrefix?: unknown };
  if (p.kind === "mcp") return "mcp";
  if (p.kind === "key") {
    let prefix = typeof p.prefix === "string" ? p.prefix : typeof p.keyPrefix === "string" ? p.keyPrefix : undefined;
    if (prefix === undefined) {
      try {
        prefix = keyPrefix?.();
      } catch {
        prefix = undefined;
      }
    }
    return prefix && PREFIX.test(prefix) ? `key:${prefix}` : "key";
  }
  return "session";
}
