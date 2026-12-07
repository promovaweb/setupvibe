/**
 * Session routes (spec 0030, FR-003 and FR-004):
 * - `POST /api/v1/auth/login` (auth `none`) takes `{ pin }` (spec 0039):
 *   423 `login_locked` while the global lock holds, 429
 *   `too_many_attempts` past the limit of the IP, 400 `invalid_pin` for a
 *   PIN out of format (not counted), and otherwise checks the PIN with
 *   argon2id (a dummy hash when there is no account, so the time is about
 *   the same); a wrong PIN is 401 `invalid_credentials`, counted in both
 *   limits, and the twentieth wrong PIN of the hour locks the entry;
 * - `POST /api/v1/auth/logout` (auth `session`) deletes the session and
 *   clears the cookie;
 * - `GET /api/v1/auth/session` (auth `none`) reports the state without
 *   changing anything.
 *
 * The PIN typed is never recorded; only the IP is.
 */
import type { Router } from "../router.ts";
import { HttpError, jsonOk } from "../router.ts";
import { audit, checkMutation, clearedCookie, FieldsError, guarded, noContent, openSession, readFields, resolveSession, seconds, type AuthRuntime } from "./guard.ts";
import { checkPin, pinFormatError } from "./pins.ts";
import { clientIp, LoginLocked, lockRemaining, pinFailure, retryAfter, tooManyAttempts, viaHttps } from "./rate-limit.ts";
import { deleteSession, getAccount, getPermissions } from "./store.ts";
import type { AuthRuntime as Runtime } from "./guard.ts";
import type { Principal, SessionState } from "./types.ts";

/** Records a wrong PIN and, when it locks the entry, the `login_locked` event. */
export function wrongPin(runtime: Runtime, ip: string, kind: "login" | "current_pin"): void {
  const lock = pinFailure(runtime.db, ip, kind, seconds(runtime));
  if (lock) audit(runtime, "login_locked", ip, { failures: lock.failures, until: new Date(lock.until * 1000).toISOString() });
}

/** Throws 423 while the global lock holds. */
export function refuseWhileLocked(runtime: Runtime): void {
  const wait = lockRemaining(runtime.db, seconds(runtime));
  if (wait) throw new LoginLocked(wait);
}

/** Registers login, logout and session state. */
export function registerSessionRoutes(router: Router, runtime: AuthRuntime): void {
  router.registerRoute({
    method: "POST",
    path: "/api/v1/auth/login",
    auth: "none",
    handler: guarded(async (ctx) => {
      checkMutation(ctx);
      const body = await readFields(ctx.request, ["pin"]);
      const account = getAccount(runtime.db);
      if (!account) {
        // The setup state is public (GET /api/v1/setup); the dummy check keeps the time of a wrong PIN.
        await checkPin(typeof body.pin === "string" ? body.pin : "", undefined, runtime.passwordParams);
        throw new HttpError(409, "setup_required", "Create the account first: the setup code is on the terminal of the machine.");
      }
      const ip = clientIp(ctx.request, ctx.ip);
      refuseWhileLocked(runtime);
      const wait = retryAfter(runtime.db, ip, seconds(runtime));
      if (wait) {
        audit(runtime, "login_rate_limited", ip);
        throw tooManyAttempts(wait);
      }
      const format = pinFormatError(body.pin);
      if (format) throw new FieldsError({ pin: format }, "The PIN must have exactly 6 digits.", "invalid_pin");
      if (!(await checkPin(body.pin as string, account.pinHash, runtime.passwordParams))) {
        audit(runtime, "login_failed", ip);
        wrongPin(runtime, ip, "login");
        throw new HttpError(401, "invalid_credentials", "Wrong PIN.");
      }
      const session = openSession(runtime, ctx);
      audit(runtime, "login_ok", ip);
      return jsonOk({ expiresAt: session.expiresAt }, 200, { "Set-Cookie": session.cookie });
    }),
  });

  router.registerRoute({
    method: "POST",
    path: "/api/v1/auth/logout",
    auth: "session",
    handler: guarded((ctx) => {
      const principal = ctx.principal as Principal;
      if (principal.kind === "session") deleteSession(runtime.db, principal.sessionId);
      audit(runtime, "logout", clientIp(ctx.request, ctx.ip));
      return noContent({ "Set-Cookie": clearedCookie(viaHttps(ctx.request, ctx.ip)) });
    }),
  });

  router.registerRoute({
    method: "GET",
    path: "/api/v1/auth/session",
    auth: "none",
    handler: (ctx) => {
      const account = getAccount(runtime.db);
      const permissions = getPermissions(runtime.db);
      const session = account ? resolveSession(runtime, ctx.request, false) : { missing: true as const };
      const state: SessionState = {
        authenticated: "principal" in session,
        setupRequired: !account,
        apiEnabled: permissions.apiEnabled,
        dockerEnabled: permissions.dockerEnabled,
      };
      return jsonOk(state);
    },
  });
}
