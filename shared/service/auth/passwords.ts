/**
 * argon2id hash of the account secret (spec 0030, NFR-001; since spec 0039
 * the secret is the 6-digit PIN of `pins.ts`).
 *
 * Hashes use `Bun.password` with argon2id, 64 MiB and 3 iterations; tests
 * pass smaller parameters. `verifyDummy` runs a verification against a hash
 * of a random value so a missing account costs the same as a wrong PIN.
 */

/** argon2id cost: memory in KiB and iterations. */
export interface PasswordParams {
  memoryCost: number;
  timeCost: number;
}

/** Production parameters (DEC-003 of spec 0030). */
export const PASSWORD_PARAMS: PasswordParams = Object.freeze({ memoryCost: 65536, timeCost: 3 });

/** argon2id hash in PHC format (`$argon2id$v=19$m=...`). */
export function hashPassword(secret: string, params: PasswordParams = PASSWORD_PARAMS): Promise<string> {
  return Bun.password.hash(secret, { algorithm: "argon2id", memoryCost: params.memoryCost, timeCost: params.timeCost });
}

/** True when the secret matches the hash; a malformed hash counts as no match. */
export async function verifyPassword(secret: string, hash: string): Promise<boolean> {
  try {
    return await Bun.password.verify(secret, hash, "argon2id");
  } catch {
    return false;
  }
}

const dummies = new Map<string, Promise<string>>();

/** Verifies against a hash of a random value with the same parameters; always false. */
export async function verifyDummy(secret: string, params: PasswordParams = PASSWORD_PARAMS): Promise<false> {
  const key = `${params.memoryCost}:${params.timeCost}`;
  let hash = dummies.get(key);
  if (!hash) {
    const random = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");
    hash = hashPassword(random, params);
    dummies.set(key, hash);
  }
  await verifyPassword(secret, await hash);
  return false;
}

