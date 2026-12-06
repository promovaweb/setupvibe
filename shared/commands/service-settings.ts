/**
 * `service api-key` and `service settings` (spec 0030, FR-012): the account
 * settings of the service from the terminal, for the parity of the TUI and
 * the web.
 *
 * - `service api-key create` generates the API key `svk_...`, replacing the
 *   previous one, and prints it this one time; `--dry-run` only says what
 *   would change. `service api-key revoke` deletes it (idempotent).
 * - `service settings` shows the two permissions (API on, access to the
 *   Docker socket) and whether the socket opens; `--api on|off` and
 *   `--docker on|off` change them, with `--dry-run` to preview.
 *
 * Each change records the same events as the web (`api_key_created`,
 * `api_key_revoked`, `settings_changed`) in `auth_events` and in the
 * service log, without the key. They open service.db by themselves, so they
 * work with the service running (WAL); the running service reads the
 * permissions on each request. Exit codes: 6 without an account, 2 for a
 * value other than on or off, 7 when service.db cannot be written, 3 for a
 * schema newer than the binary.
 */
import { accessSync, constants, existsSync } from "node:fs";
import { dirname } from "node:path";
import type { Database } from "bun:sqlite";
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { blocks, color, section, table } from "../core/cli/format.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { openServiceLog } from "../service/log.ts";
import { deleteCredential, getAccount, getCredential, getPermissions, hasAuthTables, recordAuthEvent, replaceCredential, setSetting } from "../service/auth/store.ts";
import { digest, newApiKey } from "../service/auth/tokens.ts";
import { socketAccess } from "../service/auth/routes-settings.ts";
import { DEFAULT_DOCKER_SOCKET } from "../service/sources/docker.ts";
import type { AuthEventName } from "../service/auth/types.ts";

function permissionDenied(path: string): AppError {
  return new AppError(ExitCode.PERMISSION, `Cannot write ${path}. Run this command as the user that runs the service (root on the Server edition).`, { path });
}

function noAccount(): AppError {
  const id = currentEditionId();
  return new AppError(ExitCode.NOT_FOUND, `No account exists yet. Start the service (${manifest.bin} ${id} service run), open the web interface and create it with the setup code shown on the terminal.`, {
    nextAction: `${manifest.bin} ${id} service run`,
  });
}

/**
 * Opens service.db with the account, for reading or writing; access errors
 * become PERMISSION and a database without the account NOT_FOUND.
 */
function withAccount<T>(write: boolean, work: (db: Database) => T): T {
  const path = serviceDbPath();
  if (!existsSync(path)) throw noAccount();
  if (write) {
    try {
      accessSync(path, constants.R_OK | constants.W_OK);
      accessSync(dirname(path), constants.W_OK);
    } catch {
      throw permissionDenied(path);
    }
  }
  let db: Database;
  try {
    db = openServiceDb({ path, ...(write ? {} : { readonly: true }) });
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code = (error as { code?: string }).code ?? "";
    if (/SQLITE_READONLY|SQLITE_CANTOPEN|SQLITE_PERM|EACCES/.test(code)) throw permissionDenied(path);
    throw error;
  }
  try {
    if (!hasAuthTables(db) || !getAccount(db)) throw noAccount();
    return work(db);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (typeof code === "string" && /SQLITE_READONLY|SQLITE_PERM/.test(code)) throw permissionDenied(path);
    throw error;
  } finally {
    db.close();
  }
}

/** Records an event in auth_events and in the service log; `detail` never carries a secret. */
function record(db: Database, event: AuthEventName, detail: Record<string, unknown> = {}): void {
  recordAuthEvent(db, { ts: Math.floor(Date.now() / 1000), event, ip: "", detail });
  openServiceLog({ stdout: false }).write({ event: "auth", source: "auth", name: event, detail: JSON.stringify({ ...detail, via: "cli" }) });
}

const createKeyCommand: Command = {
  name: "create",
  description: "Generate the API key of the service and print it once; the previous key stops working.",
  longDescription:
    "Generates svk_ plus 32 random bytes, stores only its SHA-256 digest and its first 8 characters, and prints the key this one time: keep it like a password. The previous key stops working at once. The API accepts the key only while the API permission is on (service settings --api on). Run it as the user that runs the service (root on the Server edition).",
  options: [DRY_RUN_OPTION],
  exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
  examples: [`${manifest.bin} server service api-key create`, `${manifest.bin} linux service api-key create --json`, `${manifest.bin} server service api-key create --dry-run`],
  run: (ctx: Context) => {
    const dryRun = Boolean(ctx.options["dry-run"]);
    return withAccount(!dryRun, (db) => {
      const previous = getCredential(db, "api_key");
      if (dryRun) {
        const data = { dryRun: true, replaces: previous ? { prefix: previous.prefix } : null };
        return { data, text: previous ? `Would replace the API key ${previous.prefix}... with a new one.` : "Would generate a new API key." };
      }
      const { key, prefix } = newApiKey();
      const info = replaceCredential(db, "api_key", digest(key), prefix, new Date());
      record(db, "api_key_created", { prefix });
      const id = currentEditionId();
      return {
        data: { key, prefix, createdAt: info.createdAt, replaced: Boolean(previous) },
        text: () =>
          blocks(
            section("API key"),
            key,
            color.dim("This key is shown only now: keep it like a password. Send it as Authorization: Bearer <key>."),
            color.dim(`Revoke it with: ${manifest.bin} ${id} service api-key revoke`),
          ),
      };
    });
  },
};

const revokeKeyCommand: Command = {
  name: "revoke",
  description: "Revoke the API key of the service; requests with it get 401 at once.",
  options: [DRY_RUN_OPTION],
  exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
  examples: [`${manifest.bin} server service api-key revoke`, `${manifest.bin} linux service api-key revoke --json`],
  run: (ctx: Context) => {
    const dryRun = Boolean(ctx.options["dry-run"]);
    return withAccount(!dryRun, (db) => {
      const current = getCredential(db, "api_key");
      if (dryRun) return { data: { dryRun: true, revokes: current ? { prefix: current.prefix } : null }, text: current ? `Would revoke the API key ${current.prefix}....` : "No API key to revoke." };
      const revoked = deleteCredential(db, "api_key");
      if (revoked) record(db, "api_key_revoked");
      return { data: { revoked }, text: revoked ? "✓ API key revoked." : "No API key to revoke; nothing changed." };
    });
  },
};

/** `service api-key`: create and revoke. */
export const apiKeyCommand: Command = {
  name: "api-key",
  description: "Generate (create) or revoke (revoke) the API key of the service.",
  subcommands: [createKeyCommand, revokeKeyCommand],
  examples: [`${manifest.bin} server service api-key create`, `${manifest.bin} server service api-key revoke`],
};

/** on or off as a boolean; anything else is USAGE. */
function onOff(name: string, value: unknown): boolean | undefined {
  if (value === undefined || value === false) return undefined;
  if (value === "on" || value === "true") return true;
  if (value === "off" || value === "false") return false;
  throw new AppError(ExitCode.USAGE, `--${name} takes on or off.`);
}

/** `service settings`: read and change the two permissions. */
export const settingsCommand: Command = {
  name: "settings",
  description: "Show or change the permissions of the service: the API and the access to the Docker socket.",
  longDescription:
    "Without options it shows whether the API accepts the key, whether the service may open the Docker socket and whether the socket opens for this user. --api on|off and --docker on|off change them; the running service applies the change on the next request (the Docker statistics from the next collection). --dry-run shows the result without saving. Run it as the user that runs the service (root on the Server edition).",
  options: [
    { name: "--api", argument: { name: "state", values: ["on", "off"] }, description: "Turn the API (requests with the API key) on or off." },
    { name: "--docker", argument: { name: "state", values: ["on", "off"] }, description: "Turn the access to the Docker socket on or off." },
    DRY_RUN_OPTION,
  ],
  exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
  examples: [`${manifest.bin} server service settings`, `${manifest.bin} server service settings --api on --docker off`, `${manifest.bin} linux service settings --docker on --dry-run --json`],
  run: (ctx: Context) => {
    const api = onOff("api", ctx.options.api);
    const docker = onOff("docker", ctx.options.docker);
    const dryRun = Boolean(ctx.options["dry-run"]);
    const writes = (api !== undefined || docker !== undefined) && !dryRun;
    return withAccount(writes, (db) => {
      const before = getPermissions(db);
      const after = { apiEnabled: api ?? before.apiEnabled, dockerEnabled: docker ?? before.dockerEnabled };
      const changed = (["apiEnabled", "dockerEnabled"] as const).filter((field) => after[field] !== before[field]);
      if (writes && changed.length) {
        const now = new Date();
        db.transaction(() => {
          for (const field of changed) {
            setSetting(db, field === "apiEnabled" ? "api.enabled" : "docker.enabled", String(after[field]), now);
            record(db, "settings_changed", { field, from: before[field], to: after[field] });
          }
        }).immediate();
      }
      const socket = socketAccess(DEFAULT_DOCKER_SOCKET);
      const data = { ...after, docker: { socketAccessible: socket.accessible, ...(socket.hint ? { hint: socket.hint } : {}) }, changed, ...(dryRun ? { dryRun: true } : {}) };
      const state = (on: boolean) => (on ? color.ok("on") : "off");
      return {
        data,
        text: () =>
          blocks(
            section(dryRun ? "Service settings (dry run)" : "Service settings"),
            table([
              ["API", state(after.apiEnabled)],
              ["Docker access", state(after.dockerEnabled)],
              ["Docker socket", socket.accessible ? color.ok("opens") : `does not open  ${color.dim(socket.hint ?? "")}`],
            ]),
            changed.length ? color.dim(`${dryRun ? "Would change" : "Changed"}: ${changed.join(", ")}.`) : "",
          ),
      };
    });
  },
};
