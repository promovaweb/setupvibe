/**
 * The record of the detached half of `tailscale enroll --after` (spec 0117,
 * lot 2), read by the API route `GET /api/v1/tailscale/enroll` and by the MCP
 * resource `enroll` of `tailscale_network`.
 *
 * The web and the MCP enter with `--after`, because the entry may drop the
 * tailnet connection of whoever is using the panel: the operation answers at
 * once, and the result arrives later in `tailscale-enroll.json`, written
 * without the key. Only the known fields come out, cleaned of control
 * sequences and cut, and a `tskey-` value that might be in a message is
 * masked again.
 */
import { existsSync, readFileSync } from "node:fs";
import { cleanText } from "./devices.ts";
import { enrollRecordPath } from "./keys.ts";
import { redactSecrets } from "./manage.ts";

/** Longest text kept from the record. */
const MAX_TEXT = 500;

export type EnrollRecord =
  | { available: false; reason: string }
  | { available: true; ok: boolean; at: string | null; keyId: string | null; state: string | null; keyDeleted: boolean | null; message: string | null; next: string | null };

const text = (value: unknown): string | null => (typeof value === "string" && value ? redactSecrets(cleanText(value)).slice(0, MAX_TEXT) : null);

/** Reads the record of the last entry by `--after`; `available: false` when there is none or it cannot be read. */
export function readEnrollRecord(): EnrollRecord {
  const file = enrollRecordPath();
  if (!existsSync(file)) return { available: false, reason: "No background entry is recorded on this machine." };
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("not an object");
  } catch {
    return { available: false, reason: "The record of the last entry could not be read." };
  }
  return {
    available: true,
    ok: raw.ok === true,
    at: text(raw.at),
    keyId: typeof raw.keyId === "string" && /^[A-Za-z0-9]{1,64}$/.test(raw.keyId) ? raw.keyId : null,
    state: text(raw.state),
    keyDeleted: typeof raw.keyDeleted === "boolean" ? raw.keyDeleted : null,
    message: text(raw.message),
    next: text(raw.next),
  };
}
