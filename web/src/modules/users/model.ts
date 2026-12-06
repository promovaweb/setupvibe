/**
 * Rules of the Users module (spec 0034, FR-004): what a valid new account
 * is, checked in the browser before any request leaves it. The command
 * checks again; these rules only save a round trip and a plan that fails.
 */
export type Permission = "none" | "sudo" | "nopasswd";

export interface NewAccount {
  name: string;
  permission: Permission;
  password: string;
  repeat: string;
  sshKey: string;
}

/** Linux account name: lower case, starts with a letter or `_`, up to 32 characters, not root. */
const NAME = /^[a-z_][a-z0-9_-]{0,31}$/;
/** One public key line: type, base64 body and an optional comment. */
const SSH_KEY = /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-[a-z0-9-]+) [A-Za-z0-9+/]+=* ?[^\r\n]*$/;

/** Message key of each invalid field; empty when the account may go to the plan. */
export function validateAccount(account: NewAccount): Partial<Record<"name" | "password" | "repeat" | "sshKey", string>> {
  const errors: Partial<Record<"name" | "password" | "repeat" | "sshKey", string>> = {};
  if (!NAME.test(account.name) || account.name === "root") errors.name = "users.e.name";
  if (!account.password) errors.password = "users.e.password";
  else if (/[\r\n]/.test(account.password)) errors.password = "users.e.passwordLine";
  if (account.repeat !== account.password) errors.repeat = "users.e.repeat";
  const key = account.sshKey.trim();
  if (key && !SSH_KEY.test(key)) errors.sshKey = "users.e.sshKey";
  return errors;
}

/** Text key of the sudo answer of an account. */
export const sudoKey = (sudo: string | undefined): string | undefined => (sudo === "nopasswd" ? "accounts.nopasswd" : sudo === "password" || sudo === "sudo" ? "accounts.sudo" : sudo === "none" ? "accounts.none" : undefined);
