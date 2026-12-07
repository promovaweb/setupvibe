/**
 * `service reset-pin` (spec 0039, FR-008; it replaces `service
 * reset-password` of spec 0030): new 6-digit PIN for the account of the
 * service, from the terminal of the machine.
 *
 * On a terminal it asks the new PIN twice without echo; with `--pin-stdin`
 * it reads the first stdin line. It refuses a PIN out of format or weak,
 * writes the argon2id hash, deletes every session, ends the global lock of
 * the entry, clears the wrong PINs counted and records `pin_reset_cli` in
 * `auth_events` and in the service log. Statistics, settings, the API key
 * and the MCP URL stay. It works with the service running (WAL): the next
 * request of any session gets 401.
 *
 * Exit codes: 6 without an account, 2 without a terminal and without
 * `--pin-stdin` or when the two PINs differ, are out of format or weak, 7
 * when service.db cannot be written, 3 for a schema newer than the binary.
 * The PIN is never printed.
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
import { PASSWORD_PARAMS, type PasswordParams } from "../service/auth/passwords.ts";
import { hashPin, validateNewPin } from "../service/auth/pins.ts";
import { clearPinFailures, deleteSetting, getAccount, getLockedUntil, hasAuthTables, recordAuthEvent, revokeSessions, updatePin } from "../service/auth/store.ts";

/** Dependencies replaced in tests. */
export const resetPinDeps = {
  isTTY: (): boolean => Boolean(process.stdin.isTTY),
  readStdin,
  readSecret,
  passwordParams: PASSWORD_PARAMS as PasswordParams,
};

const usage = (message: string) => new AppError(ExitCode.USAGE, message);

function permissionDenied(path: string): AppError {
  return new AppError(ExitCode.PERMISSION, `Cannot write ${path}. Run this command as the user that runs the service (root on the Server edition).`, { path });
}

/** Reads the new PIN from stdin or from the terminal, twice, and applies the rules. */
async function newPin(fromStdin: boolean): Promise<string> {
  let pin: string;
  if (fromStdin) {
    pin = ((await resetPinDeps.readStdin()).split(/\r?\n/)[0] ?? "").trim();
  } else {
    if (!resetPinDeps.isTTY()) throw usage("No terminal to type the PIN. Pass --pin-stdin and send the PIN as one line on stdin.");
    pin = (await resetPinDeps.readSecret("New PIN (6 digits)")).trim();
    const again = (await resetPinDeps.readSecret("Repeat the new PIN")).trim();
    if (pin !== again) throw usage("The two PINs are different. Nothing changed.");
  }
  const problem = validateNewPin(pin);
  if (problem === "required") throw usage("The PIN is empty. Nothing changed.");
  if (problem === "weak_pin") throw usage("This PIN is too easy to guess: avoid six equal digits, runs like 123456 or 654321 and common PINs. Nothing changed.");
  if (problem) throw usage("The PIN must have exactly 6 digits. Nothing changed.");
  return pin;
}

export const resetPinCommand: Command = {
  name: "reset-pin",
  description: "Set a new 6-digit PIN for the service account from the terminal of the machine; every session ends and the entry unlocks.",
  longDescription:
    "Asks the new PIN twice without echo, or reads one line from stdin with --pin-stdin. The PIN has exactly 6 digits and cannot be weak (six equal digits, runs like 123456 or 654321, common PINs). Writes the new argon2id hash in service.db, deletes every session, ends the global lock of the entry, clears the wrong PINs counted and records pin_reset_cli. Statistics, settings, the API key and the MCP URL stay. Works with the service running. Run it as the user that runs the service (root on the Server edition).",
  options: [{ name: "--pin-stdin", description: "Read the new PIN from the first line of stdin instead of asking on the terminal." }],
  exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
  examples: [`${manifest.bin} server service reset-pin`, `printf '%s\\n' "$NEW_PIN" | ${manifest.bin} linux service reset-pin --pin-stdin --json`],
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
      const pin = await newPin(Boolean(ctx.options["pin-stdin"]));
      const hash = await hashPin(pin, resetPinDeps.passwordParams);
      let sessionsRevoked = 0;
      let unlocked = false;
      const now = new Date();
      const nowSeconds = Math.floor(now.getTime() / 1000);
      db.transaction(() => {
        updatePin(db, hash, now);
        sessionsRevoked = revokeSessions(db);
        const until = getLockedUntil(db);
        unlocked = until !== undefined && until > nowSeconds;
        deleteSetting(db, "login.locked_until");
        clearPinFailures(db);
        recordAuthEvent(db, { ts: nowSeconds, event: "pin_reset_cli", ip: "", detail: { sessionsRevoked, unlocked } });
      }).immediate();
      openServiceLog({ stdout: false }).write({ event: "auth", source: "auth", name: "pin_reset_cli", detail: JSON.stringify({ sessionsRevoked, unlocked }) });
      return {
        data: { sessionsRevoked, unlocked },
        text: `✓ New PIN saved. ${sessionsRevoked} session${sessionsRevoked === 1 ? "" : "s"} ended${unlocked ? "; the entry is unlocked" : ""}. Sign in again in the web interface.`,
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
