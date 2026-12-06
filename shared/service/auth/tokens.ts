/**
 * Random secrets of the service (spec 0030, FR-001, FR-004, FR-009 and
 * NFR-001): the session token, the API key and the setup code.
 *
 * Every secret comes from `crypto.getRandomValues`. Tokens and keys are 32
 * bytes in base64url; the database keeps only their SHA-256 digest
 * (DEC-002), and comparisons use `timingSafeEqual`. The setup code has 10
 * characters of the Crockford base32 alphabet, shown as two groups of five.
 */
import { createHash, timingSafeEqual } from "node:crypto";

/** Crockford base32: no I, L, O or U. */
export const SETUP_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const SETUP_CODE_LENGTH = 10;

/** `svk_` followed by 32 random bytes in base64url (43 characters). */
export const API_KEY_PATTERN = /^svk_[A-Za-z0-9_-]{43}$/;
export const API_KEY_PREFIX_LENGTH = 8;

/** 32 random bytes in base64url. */
export function randomToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
}

/** New session token. */
export function newSessionToken(): string {
  return randomToken();
}

/** New API key and its visible prefix (`svk_` plus 4 characters). */
export function newApiKey(): { key: string; prefix: string } {
  const key = `svk_${randomToken()}`;
  return { key, prefix: key.slice(0, API_KEY_PREFIX_LENGTH) };
}

/** New setup code, 10 characters without the group hyphen. */
export function newSetupCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SETUP_CODE_LENGTH));
  // 256 is a multiple of 32, so the modulo keeps the distribution uniform.
  return Array.from(bytes, (b) => SETUP_CODE_ALPHABET[b % SETUP_CODE_ALPHABET.length]).join("");
}

/** Shows a setup code as `XXXXX-XXXXX`. */
export function formatSetupCode(code: string): string {
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

/** Normalizes a typed code: uppercase, without hyphens or spaces, Crockford aliases (I/L→1, O→0). */
export function normalizeSetupCode(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.toUpperCase().replace(/[\s-]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
}

/** SHA-256 digest of a secret. */
export function digest(secret: string): Uint8Array {
  return new Uint8Array(createHash("sha256").update(secret).digest());
}

/** Constant-time comparison; different lengths are a mismatch. */
export function safeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  return timingSafeEqual(a, b);
}

/** Constant-time comparison of two strings through their digests. */
export function safeEqualText(a: string, b: string): boolean {
  return safeEqual(digest(a), digest(b));
}
