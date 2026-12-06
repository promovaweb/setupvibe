/**
 * Username and password rules and the argon2id hash (spec 0030, FR-001,
 * FR-003, FR-008 and NFR-001).
 *
 * The username has 3 to 32 characters in `[a-z0-9._-]`; the password has 12
 * to 256 characters and is checked before any hash, so a huge value never
 * reaches argon2id. Hashes use `Bun.password` with argon2id, 64 MiB and 3
 * iterations; tests pass smaller parameters. `verifyDummy` runs a
 * verification against a fixed hash so an unknown username costs the same
 * as a wrong password.
 */
import type { FieldCode } from "./types.ts";

/** argon2id cost: memory in KiB and iterations. */
export interface PasswordParams {
  memoryCost: number;
  timeCost: number;
}

/** Production parameters (DEC-003). */
export const PASSWORD_PARAMS: PasswordParams = Object.freeze({ memoryCost: 65536, timeCost: 3 });

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 256;

/** Field error of a username, or undefined when it is valid. */
export function validateUsername(value: unknown): FieldCode | undefined {
  if (value === undefined || value === null || value === "") return "required";
  if (typeof value !== "string") return "invalid_type";
  if (value.length < USERNAME_MIN) return "too_short";
  if (value.length > USERNAME_MAX) return "too_long";
  if (!/^[a-z0-9._-]+$/.test(value)) return "invalid_format";
  return undefined;
}

/** Field error of a new password, or undefined when it is valid. */
export function validatePassword(value: unknown): FieldCode | undefined {
  if (value === undefined || value === null || value === "") return "required";
  if (typeof value !== "string") return "invalid_type";
  if (value.length < PASSWORD_MIN) return "too_short";
  if (value.length > PASSWORD_MAX) return "too_long";
  return undefined;
}

/** argon2id hash in PHC format (`$argon2id$v=19$m=...`). */
export function hashPassword(password: string, params: PasswordParams = PASSWORD_PARAMS): Promise<string> {
  return Bun.password.hash(password, { algorithm: "argon2id", memoryCost: params.memoryCost, timeCost: params.timeCost });
}

/** True when the password matches the hash; a malformed hash counts as no match. */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(password, hash, "argon2id");
  } catch {
    return false;
  }
}

const dummies = new Map<string, Promise<string>>();

/** Verifies against a hash of a random value with the same parameters; always false. */
export async function verifyDummy(password: string, params: PasswordParams = PASSWORD_PARAMS): Promise<false> {
  const key = `${params.memoryCost}:${params.timeCost}`;
  let hash = dummies.get(key);
  if (!hash) {
    const random = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
    hash = hashPassword(random, params);
    dummies.set(key, hash);
  }
  await verifyPassword(password, await hash);
  return false;
}
