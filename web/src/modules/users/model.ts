/**
 * Rules and derived view models of the Users module (specs 0034 and 0060):
 * account validation before a request leaves the browser, display helpers
 * (display name, initials) and summary counts derived exclusively from the
 * accounts and checklist returned by `GET /api/v1/users`.
 */
import type { ChecklistEntry, LinuxAccount } from "../../lib/types.ts";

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
/** Shells that do not grant interactive login. */
const NOLOGIN_SHELL = /(nologin|false|sync|halt|shutdown)$/i;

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
export const sudoKey = (sudo: string | undefined): string | undefined =>
  sudo === "nopasswd" ? "accounts.nopasswd" : sudo === "password" || sudo === "sudo" ? "accounts.sudo" : sudo === "none" ? "accounts.none" : undefined;

/** Human display name extracted from the first GECOS field, falling back to the login. */
export function displayName(account: Pick<LinuxAccount, "name" | "gecos">): string {
  const first = (account.gecos ?? "").split(",")[0]?.trim();
  return first || account.name;
}

/** Two-letter uppercase initials for the user card avatar. */
export function userInitials(account: Pick<LinuxAccount, "name" | "gecos">): string {
  const label = displayName(account);
  const parts = label.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return label.slice(0, 2).toUpperCase();
}

/** Whether the account has an interactive login shell. */
export function isInteractiveShell(shell: string | undefined): boolean {
  return Boolean(shell) && !NOLOGIN_SHELL.test(shell!.trim());
}

/** Whether the account is known to have sudo privileges from the list payload. */
export function isSudoAccount(account: LinuxAccount): boolean {
  if (account.sudo === "sudo" || account.sudo === "password" || account.sudo === "nopasswd") return true;
  if (account.groups?.some((group) => group === "sudo" || group === "wheel")) return true;
  return false;
}

/** Whether the account has passwordless sudo from the list or details payload. */
export function isNopasswdAccount(account: LinuxAccount & { rules?: string[] }): boolean {
  if (account.sudo === "nopasswd") return true;
  return Boolean(account.rules?.some((rule) => /NOPASSWD/i.test(rule)));
}

export interface UsersSummary {
  total: number;
  human: number;
  sudo: number;
  nopasswd: number;
  interactive: number;
  docker: number;
  hasGroups: boolean;
  hasSudo: boolean;
  checklistTotal: number;
  checklistOk: number;
  pending: number;
}

/** Operational metrics derived exclusively from `GET /api/v1/users`. */
export function summarizeUsers(accounts: readonly LinuxAccount[], checklist: readonly ChecklistEntry[], pending: number): UsersSummary {
  const hasGroups = accounts.some((account) => Boolean(account.groups?.length));
  const hasSudo = accounts.some((account) => Boolean(account.sudo) || Boolean(account.groups?.length));
  return {
    total: accounts.length,
    human: accounts.filter((account) => account.uid >= 1000 && account.name !== "nobody").length,
    sudo: accounts.filter(isSudoAccount).length,
    nopasswd: accounts.filter((account) => account.sudo === "nopasswd").length,
    interactive: accounts.filter((account) => isInteractiveShell(account.shell)).length,
    docker: accounts.filter((account) => account.groups?.includes("docker")).length,
    hasGroups,
    hasSudo,
    checklistTotal: checklist.length,
    checklistOk: checklist.filter((entry) => entry.ok).length,
    pending,
  };
}
