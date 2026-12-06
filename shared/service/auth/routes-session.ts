/**
 * Session routes (spec 0030, FR-003 and FR-004):
 * - `POST /api/v1/auth/login` (auth `none`) checks the password with
 *   argon2id, or a dummy hash for an unknown username, answers the same 401
 *   `invalid_credentials` for both, and opens the session cookie;
 * - `POST /api/v1/auth/logout` (auth `session`) deletes the session and
 *   clears the cookie;
 * - `GET /api/v1/auth/session` (auth `none`) reports the state without
 *   changing anything.
 *
 * The username typed in a failed login is never recorded; only the IP is.
 */
import type { Router } from "../router.ts";
import { HttpError, jsonOk } from "../router.ts";
import { audit, checkMutation, clearedCookie, FieldsError, guarded, noContent, openSession, readFields, resolveSession, seconds, type AuthRuntime } from "./guard.ts";
import { PASSWORD_MAX, verifyDummy, verifyPassword } from "./passwords.ts";
import { clientIp, failure, retryAfter, tooManyAttempts, viaHttps } from "./rate-limit.ts";
import { deleteSession, getAccount, getPermissions } from "./store.ts";
import { safeEqualText } from "./tokens.ts";
import type { FieldCode, Principal, SessionState } from "./types.ts";

/** Registers login, logout and session state. */
export function registerSessionRoutes(router: Router, runtime: AuthRuntime): void {
  router.registerRoute({
    method: "POST",
    path: "/api/v1/auth/login",
    auth: "none",
    handler: guarded(async (ctx) => {
      checkMutation(ctx);
      const account = getAccount(runtime.db);
      if (!account) throw new HttpError(409, "setup_required", "Create the account first: the setup code is on the terminal of the machine.");
      const body = await readFields(ctx.request, ["username", "password"]);
      const fields: Record<string, FieldCode> = {};
      if (typeof body.username !== "string" || body.username === "") fields.username = typeof body.username === "string" || body.username === undefined ? "required" : "invalid_type";
      if (typeof body.password !== "string" || body.password === "") fields.password = typeof body.password === "string" || body.password === undefined ? "required" : "invalid_type";
      else if (body.password.length > PASSWORD_MAX) fields.password = "too_long";
      if (Object.keys(fields).length) throw new FieldsError(fields);
      const ip = clientIp(ctx.request, ctx.ip);
      const wait = retryAfter(runtime.db, ip, seconds(runtime));
      if (wait) {
        audit(runtime, "login_rate_limited", ip);
        throw tooManyAttempts(wait);
      }
      const password = body.password as string;
      const known = safeEqualText(body.username as string, account.username);
      const ok = known ? await verifyPassword(password, account.passwordHash) : await verifyDummy(password, runtime.passwordParams);
      if (!ok) {
        failure(runtime.db, ip, "login", seconds(runtime));
        audit(runtime, "login_failed", ip);
        throw new HttpError(401, "invalid_credentials", "Wrong username or password.");
      }
      const session = openSession(runtime, ctx);
      audit(runtime, "login_ok", ip, { username: account.username });
      return jsonOk({ username: account.username, expiresAt: session.expiresAt }, 200, { "Set-Cookie": session.cookie });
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
        ...("principal" in session ? { username: session.principal.username } : {}),
        setupRequired: !account,
        apiEnabled: permissions.apiEnabled,
        dockerEnabled: permissions.dockerEnabled,
      };
      return jsonOk(state);
    },
  });
}
