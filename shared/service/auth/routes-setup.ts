/**
 * First run (spec 0030, FR-001): `GET /api/v1/setup` (auth `none`) says
 * whether the account is missing; `POST /api/v1/setup` (auth `first-run`)
 * takes the setup code shown on the terminal, the username, the password and
 * the two permissions, creates the only account in one transaction, deletes
 * the code and opens the session.
 *
 * A missing or wrong code is 403 `invalid_setup_code` and counts in the
 * attempt limit; the code is compared in constant time and never appears in
 * a response or in the log.
 */
import type { Router } from "../router.ts";
import { HttpError, jsonOk } from "../router.ts";
import { audit, checkMutation, FieldsError, guarded, openSession, readFields, seconds, type AuthRuntime } from "./guard.ts";
import { hashPassword, validatePassword, validateUsername } from "./passwords.ts";
import { clientIp, failure, retryAfter, tooManyAttempts } from "./rate-limit.ts";
import { AccountExists, accountExists, createAccount, getSetting } from "./store.ts";
import { normalizeSetupCode, safeEqualText } from "./tokens.ts";
import type { FieldCode } from "./types.ts";
import { settingsView } from "./routes-settings.ts";

const SETUP_FIELDS = ["setupCode", "username", "password", "apiEnabled", "dockerEnabled"] as const;

const invalidCode = () => new HttpError(403, "invalid_setup_code", "The setup code is wrong. Copy it from the terminal where the service runs.");
const configured = () => new HttpError(409, "already_configured", "The account already exists. Sign in instead.");

/** True when the typed code matches the stored one, in constant time. */
function codeMatches(stored: string | undefined, typed: unknown): boolean {
  const wanted = normalizeSetupCode(typed);
  return safeEqualText(stored ?? "\u0000no-code", wanted) && Boolean(stored) && wanted.length > 0;
}

/** Registers the setup routes. */
export function registerSetupRoutes(router: Router, runtime: AuthRuntime): void {
  router.registerRoute({
    method: "GET",
    path: "/api/v1/setup",
    auth: "none",
    handler: () => jsonOk({ required: !accountExists(runtime.db) }),
  });

  router.registerRoute({
    method: "POST",
    path: "/api/v1/setup",
    auth: "first-run",
    handler: guarded(async (ctx) => {
      checkMutation(ctx);
      const ip = clientIp(ctx.request, ctx.ip);
      const wait = retryAfter(runtime.db, ip, seconds(runtime));
      if (wait) throw tooManyAttempts(wait);
      const body = await readFields(ctx.request, SETUP_FIELDS);
      if (accountExists(runtime.db)) throw configured();
      if (!codeMatches(getSetting(runtime.db, "setup.code"), body.setupCode)) {
        failure(runtime.db, ip, "setup_code", seconds(runtime));
        throw invalidCode();
      }
      const fields: Record<string, FieldCode> = {};
      const username = validateUsername(body.username);
      if (username) fields.username = username;
      const password = validatePassword(body.password);
      if (password) fields.password = password;
      for (const key of ["apiEnabled", "dockerEnabled"] as const) {
        if (body[key] === undefined) fields[key] = "required";
        else if (typeof body[key] !== "boolean") fields[key] = "invalid_type";
      }
      if (Object.keys(fields).length) throw new FieldsError(fields);
      const passwordHash = await hashPassword(body.password as string, runtime.passwordParams);
      try {
        createAccount(runtime.db, {
          username: body.username as string,
          passwordHash,
          settings: { apiEnabled: body.apiEnabled as boolean, dockerEnabled: body.dockerEnabled as boolean },
          // The code may have been used by a request that finished while this one hashed.
          precondition: () => {
            if (!codeMatches(getSetting(runtime.db, "setup.code"), body.setupCode)) throw new AccountExists();
          },
        }, new Date(runtime.now()));
      } catch (error) {
        if (error instanceof AccountExists) throw configured();
        throw error;
      }
      audit(runtime, "setup_completed", ip, { username: body.username, apiEnabled: body.apiEnabled, dockerEnabled: body.dockerEnabled });
      const session = openSession(runtime, ctx);
      const view = await settingsView(runtime, false);
      return jsonOk(view, 201, { "Set-Cookie": session.cookie });
    }),
  });
}
