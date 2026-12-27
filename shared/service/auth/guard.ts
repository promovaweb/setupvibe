/**
 * Authentication guard of the service router (spec 0030, FR-002, FR-005,
 * FR-007 and FR-009).
 *
 * Rules:
 * - `none` never reaches the guard;
 * - `first-run` passes only while there is no account (409
 *   `already_configured` after it);
 * - `session` needs the `setupvibe_session` cookie; a request carrying
 *   `Authorization` instead gets 403 `session_required`;
 * - `session-or-key` also takes `Authorization: Bearer svk_...`; any other
 *   Authorization value, a revoked key or a wrong key gets the same 401
 *   `invalid_key`, and a valid key with the API off gets 403 `api_disabled`;
 *   five wrong keys from one IP in 15 minutes make every `Authorization`
 *   request of that IP answer 429 `too_many_attempts` with `Retry-After`,
 *   even with the right key, until the oldest failure leaves the window
 *   (FR-014). This count is its own, kept in memory: it never enters
 *   `login_attempts` (the login, setup code and current password limit) nor
 *   the limit of the MCP over HTTP, so a client with an old key does not lock
 *   the login of the same address.
 *
 * Before the account exists, API routes answer 409 `setup_required` and page
 * routes (outside `/api/` and `/mcp`) answer 303 to `/setup`; after it,
 * without a session, API routes answer 401 `session_required` and page
 * routes 303 to `/login`. Every request that changes state through a
 * session must come from the service's own origin (403 `cross_origin`
 * otherwise) and carry a JSON body (415).
 *
 * The guard also holds the runtime shared by the routes (`AuthRuntime`) and
 * `audit()`, which writes an event to `auth_events` and to the service log
 * without secrets.
 */
import type { Database } from "bun:sqlite";
import type { AuthDecision, AuthGuard, AuthRule, RouteContext } from "../router.ts";
import { HttpError, readBody } from "../router.ts";
import type { ServiceLog } from "../log.ts";
import { clientIp, LoginLocked, ownHosts, lockedResponse, viaHttps } from "./rate-limit.ts";
import { McpFailureLimiter as FailureLimiter } from "../mcp-http/limiter.ts";
import type { PasswordParams } from "./passwords.ts";
import { accountExists, createSession, deleteSession, SESSION_IDLE_SECONDS, findSessionByDigest, getCredentialDigest, getPermissions, recordAuthEvent, sessionExpired, touchCredential, touchSession } from "./store.ts";
import { API_KEY_PATTERN, digest, newSessionToken, safeEqual } from "./tokens.ts";
import type { AuthEventName, FieldCode, Principal } from "./types.ts";

/** Name of the session cookie. */
export const SESSION_COOKIE = "setupvibe_session";

/** Result of a socket check when Docker is turned on. */
export interface DockerProbeResult {
  accessible: boolean;
  hint?: string;
}

/** State shared by the guard and the routes of one service. */
export interface AuthRuntime {
  db: Database;
  /** Milliseconds since the epoch. */
  now(): number;
  passwordParams: PasswordParams;
  log?: ServiceLog;
  dockerSocket: string;
  /** Opens the socket to check access (only after the person turns Docker on). */
  dockerProbe(socket: string): Promise<DockerProbeResult>;
  /** Checks access without connecting (GET of the settings). */
  dockerAccess(socket: string): DockerProbeResult;
}

/** Unix seconds of the runtime clock. */
export const seconds = (runtime: AuthRuntime) => Math.floor(runtime.now() / 1000);

/**
 * Records an authentication event in `auth_events` and in the service log.
 * `detail` must never carry a PIN, password, hash, token, key, code or cookie.
 */
export function audit(runtime: AuthRuntime, event: AuthEventName, ip: string, detail: Record<string, unknown> = {}): void {
  recordAuthEvent(runtime.db, { ts: seconds(runtime), event, ip, detail });
  runtime.log?.write({ event: "auth", source: "auth", name: event, ip, detail: JSON.stringify(detail) });
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** True when the path is a page of the web interface (spec 0033) and not the API. */
export function isPagePath(path: string): boolean {
  return !path.startsWith("/api/") && path !== "/api" && !path.startsWith("/mcp");
}

/**
 * Refuses a state change from another origin (403 `cross_origin`) or without
 * a JSON body (415). Requests that do not change state pass.
 */
export function checkMutation(ctx: RouteContext): void {
  const { request } = ctx;
  if (!MUTATING.has(request.method)) return;
  const site = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (site === "cross-site") throw new HttpError(403, "cross_origin", "Requests from another site cannot change this service.");
  const origin = request.headers.get("origin");
  if (origin !== null) {
    let originHost = "";
    try {
      originHost = origin === "null" ? "" : new URL(origin).host.toLowerCase();
    } catch {
      originHost = "";
    }
    if (!originHost || !ownHosts(request, ctx.ip).includes(originHost)) throw new HttpError(403, "cross_origin", "Requests from another origin cannot change this service.");
  }
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  const length = Number(request.headers.get("content-length") ?? "0");
  const bodyless = request.method === "DELETE" && !type && (!Number.isFinite(length) || length === 0);
  // Neither type is one that a form of another page can send without asking this service first.
  if (ctx.binaryBody) {
    if (type !== "application/octet-stream") throw new HttpError(415, "unsupported_media_type", "Send the file as application/octet-stream.");
    return;
  }
  if (type !== "application/json" && !bodyless) throw new HttpError(415, "unsupported_media_type", "Send the body as application/json.");
}

/** Token of the session cookie; "malformed" for a repeated cookie or a token in the wrong shape. */
export function sessionToken(request: Request): string | "malformed" | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  const values = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${SESSION_COOKIE}=`))
    .map((part) => part.slice(SESSION_COOKIE.length + 1));
  if (values.length === 0) return undefined;
  if (values.length > 1 || !/^[A-Za-z0-9_-]{43}$/.test(values[0]!)) return "malformed";
  return values[0];
}

/**
 * Session of the request: valid, missing or refused. An expired session is
 * deleted. With `touch`, `last_seen_at` is renewed.
 */
export function resolveSession(runtime: AuthRuntime, request: Request, touch: boolean): { principal: Extract<Principal, { kind: "session" }> } | { missing: true } | { invalid: true } {
  const token = sessionToken(request);
  if (token === undefined) return { missing: true };
  if (token === "malformed") return { invalid: true };
  const wanted = digest(token);
  const found = findSessionByDigest(runtime.db, wanted);
  if (!found || !safeEqual(found.digest, wanted)) return { invalid: true };
  const now = seconds(runtime);
  if (sessionExpired(found.session, now)) {
    deleteSession(runtime.db, found.session.id);
    return { invalid: true };
  }
  if (!accountExists(runtime.db)) return { invalid: true };
  if (touch) touchSession(runtime.db, found.session.id, now);
  return { principal: { kind: "session", sessionId: found.session.id } };
}

/** API key of an `Authorization` value: valid, or refused with the uniform 401. */
export function resolveKey(runtime: AuthRuntime, authorization: string): boolean {
  const match = /^Bearer (\S+)$/.exec(authorization.trim());
  const key = match?.[1] ?? "";
  const stored = getCredentialDigest(runtime.db, "api_key");
  // Always hash and compare, so a malformed value costs the same as a wrong key.
  const wanted = digest(key);
  const ok = stored !== undefined && safeEqual(stored, wanted) && API_KEY_PATTERN.test(key);
  if (ok) touchCredential(runtime.db, "api_key", new Date(runtime.now()));
  return ok;
}

const refuse = (status: 303 | 401 | 403 | 409 | 415 | 429 | 503, code: string, message: string, headers?: Record<string, string>): AuthDecision => ({ ok: false, status, code, message, ...(headers ? { headers } : {}) });

/** Wrong API keys allowed per IP in the window before 429 (FR-014). */
export const MAX_KEY_FAILURES = 5;
/** Window of the wrong API keys, in milliseconds (15 minutes). */
export const KEY_FAILURE_WINDOW_MS = 15 * 60_000;

/** Builds the guard installed with `setAuthGuard`. */
export function createAuthGuard(runtime: AuthRuntime): AuthGuard {
  // The limiter of wrong keys: one per guard, separate from login_attempts and from the MCP one.
  const keyFailures = new FailureLimiter(() => runtime.now(), MAX_KEY_FAILURES, KEY_FAILURE_WINDOW_MS);
  return (rule: Exclude<AuthRule, "none">, ctx: RouteContext): AuthDecision => {
    const page = isPagePath(ctx.url.pathname);
    const configured = accountExists(runtime.db);
    if (rule === "first-run") {
      return configured ? refuse(409, "already_configured", "The account already exists. Sign in instead.") : { ok: true };
    }
    if (!configured) {
      return page ? refuse(303, "setup_required", "Create the account first.", { Location: "/setup" }) : refuse(409, "setup_required", "Create the account first: the setup code is on the terminal of the machine.");
    }
    const authorization = ctx.request.headers.get("authorization");
    if (authorization !== null && !page) {
      if (rule === "session") return refuse(403, "session_required", "This route accepts only a signed-in session, not the API key.");
      const ip = clientIp(ctx.request, ctx.ip);
      const wait = keyFailures.retryAfter(ip);
      if (wait) return refuse(429, "too_many_attempts", "Too many invalid API keys from this address. Try again later.", { "Retry-After": String(wait) });
      if (!resolveKey(runtime, authorization)) {
        keyFailures.fail(ip);
        if (keyFailures.retryAfter(ip)) audit(runtime, "api_key_rate_limited", ip, { failures: MAX_KEY_FAILURES });
        return refuse(401, "invalid_key", "Invalid API key.");
      }
      if (!getPermissions(runtime.db).apiEnabled) return refuse(403, "api_disabled", "The API is turned off in the settings.");
      return { ok: true, principal: { kind: "key", credential: "api_key" } satisfies Principal };
    }
    const session = resolveSession(runtime, ctx.request, true);
    if (!("principal" in session)) {
      return page ? refuse(303, "session_required", "Sign in first.", { Location: "/login" }) : refuse(401, "session_required", "Sign in first.");
    }
    try {
      checkMutation(ctx);
    } catch (error) {
      if (error instanceof HttpError) return refuse(error.status as 403 | 415, error.code, error.message);
      throw error;
    }
    return { ok: true, principal: session.principal };
  };
}

// Helpers of the auth routes.

/** HttpError 400 `validation` with `error.fields`. */
export class FieldsError extends HttpError {
  constructor(readonly fields: Record<string, FieldCode>, message = "Some fields are invalid.", code = "validation") {
    super(400, code, message);
    this.name = "FieldsError";
  }
}

/** The 400 answer of a FieldsError; the message never repeats a value. */
export function fieldsResponse(error: FieldsError): Response {
  return new Response(JSON.stringify({ ok: false, error: { code: error.code, message: error.message, fields: error.fields } }), {
    status: 400,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/**
 * Wraps an auth handler: field errors become 400 with `error.fields`, a
 * body that is not JSON becomes 400 `validation` without echo, and a busy
 * database becomes 503 `busy`.
 */
export function guarded(handler: (ctx: RouteContext) => Promise<Response> | Response): (ctx: RouteContext) => Promise<Response> {
  return async (ctx) => {
    try {
      return await handler(ctx);
    } catch (error) {
      if (error instanceof FieldsError) return fieldsResponse(error);
      if (error instanceof LoginLocked) return lockedResponse(error);
      if (error instanceof HttpError && error.code === "invalid_json") throw new HttpError(400, "validation", "The body is not valid JSON.");
      const code = (error as { code?: string })?.code ?? "";
      if (/SQLITE_BUSY|SQLITE_LOCKED/.test(code)) throw new HttpError(503, "busy", "The database is busy. Try again in a few seconds.");
      throw error;
    }
  };
}

/**
 * Reads a JSON object with only the allowed fields (1 MiB limit through
 * `readJson`); an unknown field or a body that is not an object is 400.
 */
export async function readFields(request: Request, allowed: readonly string[]): Promise<Record<string, unknown>> {
  const bytes = await readBody(request);
  const text = new TextDecoder().decode(bytes);
  if (text.trim() === "") return {};
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, "validation", "The body is not valid JSON.");
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) throw new FieldsError({}, "The body must be a JSON object.");
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new FieldsError(Object.fromEntries(unknown.map((key) => [key, "unknown_field" as FieldCode])), "Unknown fields in the body.");
  return body as Record<string, unknown>;
}

/** Value of the `Set-Cookie` header that opens a session. */
export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_IDLE_SECONDS}${secure ? "; Secure" : ""}`;
}

/** Value of the `Set-Cookie` header that clears the session cookie. */
export function clearedCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure ? "; Secure" : ""}`;
}

/** Opens a session for the request; returns the session and its cookie. */
export function openSession(runtime: AuthRuntime, ctx: RouteContext): { cookie: string; expiresAt: string } {
  const token = newSessionToken();
  const ip = clientIp(ctx.request, ctx.ip);
  const session = createSession(runtime.db, digest(token), seconds(runtime), ip, ctx.request.headers.get("user-agent") ?? "");
  return { cookie: sessionCookie(token, viaHttps(ctx.request, ctx.ip)), expiresAt: new Date(session.expiresAt * 1000).toISOString() };
}

/** 204 without a body. */
export function noContent(headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 204, headers });
}
