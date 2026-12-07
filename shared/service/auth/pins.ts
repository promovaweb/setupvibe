/**
 * Rules of the account PIN (spec 0039, FR-001 to FR-004).
 *
 * The PIN has exactly 6 decimal digits. A weak PIN is refused when it is
 * created or changed: six equal digits, an ascending or descending run
 * (wrapping 9→0 counts, so 012345, 123456, 654321 and 890123 are weak) and a
 * short list of common PINs. The PIN is hashed with argon2id (`passwords.ts`)
 * and only compared through `Bun.password.verify`; it never reaches a log,
 * an event, a response or the database in clear text.
 */
import { hashPassword, verifyDummy, verifyPassword, type PasswordParams } from "./passwords.ts";
import type { FieldCode } from "./types.ts";

/** Exactly six decimal digits. */
export const PIN_PATTERN = /^\d{6}$/;
export const PIN_LENGTH = 6;

/** Common PINs refused even though they are not runs or repeats. */
export const COMMON_PINS: ReadonlySet<string> = new Set([
  "121212", "112233", "696969", "159753", "131313", "123123", "321321", "102030",
  "111222", "112211", "123321", "147258", "147852", "159357", "212121", "252525",
  "343434", "420420", "456654", "520520", "654456", "777888", "789456", "987987",
  "000123", "100200", "101010", "202020", "999000", "000999", "007007", "110110",
]);

/** True for six equal digits, a run up or down (wrapping) or a common PIN. */
export function isWeakPin(pin: string): boolean {
  if (!PIN_PATTERN.test(pin)) return false;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((d, i) => (d - digits[i]! + 10) % 10);
  if (steps.every((s) => s === 1) || steps.every((s) => s === 9)) return true;
  return COMMON_PINS.has(pin);
}

/** Field error of a typed PIN (login or current PIN): format only. */
export function pinFormatError(value: unknown): FieldCode | undefined {
  if (value === undefined || value === null || value === "") return "required";
  if (typeof value !== "string") return "invalid_type";
  if (!PIN_PATTERN.test(value)) return "invalid_pin";
  return undefined;
}

/** Field error of a new PIN (setup, change, reset): format, then strength. */
export function validateNewPin(value: unknown): FieldCode | undefined {
  const format = pinFormatError(value);
  if (format) return format;
  return isWeakPin(value as string) ? "weak_pin" : undefined;
}

/** Error code of the answer for a set of field errors: `weak_pin`, `invalid_pin` or `validation`. */
export function pinErrorCode(fields: Record<string, FieldCode>, pinFields: readonly string[]): "weak_pin" | "invalid_pin" | "validation" {
  const codes = pinFields.map((name) => fields[name]).filter(Boolean);
  if (codes.some((code) => code !== "weak_pin")) return "invalid_pin";
  if (codes.includes("weak_pin")) return "weak_pin";
  return "validation";
}

/** argon2id hash of a PIN. */
export function hashPin(pin: string, params?: PasswordParams): Promise<string> {
  return hashPassword(pin, params);
}

/**
 * Checks a PIN against the account hash. Without a hash (no account) it
 * still runs one argon2id verification of a dummy hash, so both cases take
 * about the same time and answer the same `false`.
 */
export function checkPin(pin: string, hash: string | undefined, params?: PasswordParams): Promise<boolean> {
  return hash ? verifyPassword(pin, hash) : verifyDummy(pin, params);
}
