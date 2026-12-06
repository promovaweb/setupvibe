/**
 * `service reset-password` (spec 0030, FR-010): new password for the account
 * of the service, from the terminal of the machine.
 *
 * On a terminal it asks the new password twice without echo; with
 * `--password-stdin` it reads the first stdin line. It applies the 12 to 256
 * character rule, writes the argon2id hash, deletes every session and
 * records `password_reset_cli` in `auth_events` and in the service log.
 * Statistics, settings and the API key stay. It works with the service
 * running (WAL): the next request of any session gets 401.
 *
 * Exit codes: 6 without an account, 2 without a terminal and without
 * `--password-stdin` or when the two passwords differ or break the rule, 7
 * when service.db cannot be written, 3 for a schema newer than the binary.
 * The password is never printed.
 */
import { accessSync, constants, existsSync } from "node:fs";
import { dirname } from "node:path";
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { readSecret, readStdin } from "../core/cli/input.ts";
import type { Command } from "../core/cli/registry.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { openServiceLog } from "../service/log.ts";
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, PASSWORD_PARAMS, validatePassword, type PasswordParams } from "../service/auth/passwords.ts";
import { getAccount, hasAuthTables, recordAuthEvent, revokeSessions, updatePassword } from "../service/auth/store.ts";

/** Dependencies replaced in tests. */
export const resetPasswordDeps = {
  isTTY: (): boolean => Boolean(process.stdin.isTTY),
  readStdin,
  readSecret,
  passwordParams: PASSWORD_PARAMS as PasswordParams,
};

const usage = (message: string) => new AppError(ExitCode.USAGE, message);

function permissionDenied(path: string): AppError {
  return new AppError(ExitCode.PERMISSION, `Cannot write ${path}. Run this command as the user that runs the service (root on the Server edition).`, { path });
}

/** Reads the new password from stdin or from the terminal, twice. */
async function newPassword(fromStdin: boolean): Promise<string> {
  let password: string;
  if (fromStdin) {
    password = ((await resetPasswordDeps.readStdin()).split(/\r?\n/)[0] ?? "");
  } else {
    if (!resetPasswordDeps.isTTY()) throw usage("No terminal to type the password. Pass --password-stdin and send the password as one line on stdin.");
    password = await resetPasswordDeps.readSecret("New password");
    const again = await resetPasswordDeps.readSecret("Repeat the new password");
    if (password !== again) throw usage("The two passwords are different. Nothing changed.");
  }
  const problem = validatePassword(password);
  if (problem === "required") throw usage("The password is empty. Nothing changed.");
  if (problem) throw usage(`The password must have ${PASSWORD_MIN} to ${PASSWORD_MAX} characters. Nothing changed.`);
  return password;
}

export const resetPasswordCommand: Command = {
  name: "reset-password",
  description: "Set a new password for the service account from the terminal of the machine; every session ends.",
  longDescription:
    "Asks the new password twice without echo, or reads one line from stdin with --password-stdin, and keeps the rule of 12 to 256 characters. Writes the new argon2id hash in service.db, deletes every session and records password_reset_cli. Statistics, settings and the API key stay. Works with the service running. Run it as the user that runs the service (root on the Server edition).",
  options: [{ name: "--password-stdin", description: "Read the new password from the first line of stdin instead of asking on the terminal." }],
  exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
  examples: [
    `${manifest.bin} server service reset-password`,
    `printf '%s\\n' "$NEW_PASSWORD" | ${manifest.bin} linux service reset-password --password-stdin --json`,
  ],
  run: async (ctx) => {
    const id = currentEditionId();
    const path = serviceDbPath();
    const noAccount = () =>
      new AppError(ExitCode.NOT_FOUND, `No account exists yet. Start the service (${manifest.bin} ${id} service run), open the web interface and create it with the setup code shown on the terminal.`, {
        nextAction: `${manifest.bin} ${id} service run`,
      });
    if (!existsSync(path)) throw noAccount();
    try {
      accessSync(path, constants.R_OK | constants.W_OK);
      accessSync(dirname(path), constants.W_OK);
    } catch {
      throw permissionDenied(path);
    }
    let db;
    try {
      db = openServiceDb({ path });
    } catch (error) {
      if (error instanceof AppError) throw error;
      const code = (error as { code?: string }).code ?? "";
      if (/SQLITE_READONLY|SQLITE_CANTOPEN|SQLITE_PERM|EACCES/.test(code)) throw permissionDenied(path);
      throw error;
    }
    try {
      if (!hasAuthTables(db) || !getAccount(db)) throw noAccount();
      const password = await newPassword(Boolean(ctx.options["password-stdin"]));
      const hash = await hashPassword(password, resetPasswordDeps.passwordParams);
      let sessionsRevoked = 0;
      const now = new Date();
      db.transaction(() => {
        updatePassword(db, hash, now);
        sessionsRevoked = revokeSessions(db);
        recordAuthEvent(db, { ts: Math.floor(now.getTime() / 1000), event: "password_reset_cli", ip: "", detail: { sessionsRevoked } });
      }).immediate();
      openServiceLog({ stdout: false }).write({ event: "auth", source: "auth", name: "password_reset_cli", detail: JSON.stringify({ sessionsRevoked }) });
      return {
        data: { sessionsRevoked },
        text: `✓ New password saved. ${sessionsRevoked} session${sessionsRevoked === 1 ? "" : "s"} ended; sign in again in the web interface.`,
      };
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (typeof code === "string" && /SQLITE_READONLY|SQLITE_PERM/.test(code)) throw permissionDenied(path);
      throw error;
    } finally {
      db.close();
    }
  },
};
