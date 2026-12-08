/**
 * Limits of failed attempts.
 *
 * Per IP (spec 0030, FR-003 and NFR-002): 5 failures of one IP in 15
 * minutes, counted together across the login, the setup code and the current
 * PIN, lead to 429 `too_many_attempts` with `Retry-After` until the oldest
 * failure leaves the window.
 *
 * Global (spec 0039, FR-006): 20 wrong PINs in one hour, adding every IP
 * (login and current PIN), lock the entry for everybody for 15 minutes: the
 * login and the PIN change answer 423 `login_locked` with `Retry-After`
 * and `error.retry_after`, without checking the PIN. While the hour still
 * holds 20 failures, each new wrong PIN after a lock ends locks again. So an
 * attacker spread over many addresses gets at most about 24 tries an hour:
 * the 1,000,000 PINs take about 4.7 years to cover, 2.4 years on average.
 * `service reset-pin` ends the lock and clears the wrong PINs.
 *
 * Both counts live in `auth_attempts`, so they survive a restart. These
 * limits belong to these three forms only; the MCP over HTTP (spec 0032)
 * and the API key have their own.
 *
 * The client IP is the address of the connection. `X-Forwarded-For` and
 * `X-Forwarded-Proto` are read only when the connection comes from loopback
 * (a local proxy).
 */
import type { Database } from "bun:sqlite";
import { HttpError } from "../router.ts";
import { countFailures, countPinFailures, getLockedUntil, recordFailure, setSetting } from "./store.ts";
import type { AttemptKind } from "./types.ts";

export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_SECONDS = 15 * 60;

/** True for 127.0.0.0/8, ::1 and their IPv4-mapped forms. */
export function isLoopback(ip: string): boolean {
  const plain = ip.replace(/^::ffff:/i, "");
  return plain === "::1" || /^127\./.test(plain);
}

/** Client address: the connection, or the first `X-Forwarded-For` entry behind a local proxy. */
export function clientIp(request: Request, connectionIp: string): string {
  const plain = connectionIp.replace(/^::ffff:/i, "");
  if (isLoopback(connectionIp)) {
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwarded && /^[0-9a-fA-F.:]{2,45}$/.test(forwarded)) return forwarded.replace(/^::ffff:/i, "");
  }
  return plain;
}

/** True when the request arrived over HTTPS (directly or through a local proxy). */
export function viaHttps(request: Request, connectionIp: string): boolean {
  if (new URL(request.url).protocol === "https:") return true;
  return isLoopback(connectionIp) && request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase() === "https";
}

/**
 * Hosts this service answers as for one request: the Host header, the host
 * of the URL and, behind a local proxy such as Tailscale Serve (spec 0054),
 * the first `X-Forwarded-Host`, trusted only from loopback. The origin check
 * of state changes, of the live channel and of the MCP over HTTP use it.
 */
export function ownHosts(request: Request, connectionIp: string): string[] {
  const forwarded = isLoopback(connectionIp) ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() : undefined;
  return [request.headers.get("host"), new URL(request.url).host, forwarded].filter((h): h is string => Boolean(h)).map((h) => h.toLowerCase());
}

/** Seconds until this IP may try again, or 0 when it is below the limit. */
export function retryAfter(db: Database, ip: string, nowSeconds: number): number {
  const { count, oldest } = countFailures(db, ip, nowSeconds - FAILURE_WINDOW_SECONDS);
  if (count < MAX_FAILURES || oldest === undefined) return 0;
  return Math.max(1, oldest + FAILURE_WINDOW_SECONDS - nowSeconds + 1);
}

/** Wrong PINs of every IP in the window that lock the entry (spec 0039). */
export const GLOBAL_MAX_FAILURES = 20;
export const GLOBAL_WINDOW_SECONDS = 60 * 60;
/** Length of the global lock, in seconds. */
export const LOCK_SECONDS = 15 * 60;

/** Seconds until the global lock ends, or 0 when the entry is open. */
export function lockRemaining(db: Database, nowSeconds: number): number {
  const until = getLockedUntil(db);
  return until !== undefined && until > nowSeconds ? until - nowSeconds : 0;
}

/**
 * Records a wrong PIN (login or current PIN) and, when the hour holds 20 or
 * more of them, locks the entry for 15 minutes. Returns the new lock, if any.
 */
export function pinFailure(db: Database, ip: string, kind: "login" | "current_pin", nowSeconds: number): { until: number; failures: number } | undefined {
  recordFailure(db, ip, kind, nowSeconds);
  const failures = countPinFailures(db, nowSeconds - GLOBAL_WINDOW_SECONDS);
  if (failures < GLOBAL_MAX_FAILURES || lockRemaining(db, nowSeconds)) return undefined;
  const until = nowSeconds + LOCK_SECONDS;
  setSetting(db, "login.locked_until", String(until), new Date(nowSeconds * 1000));
  return { until, failures };
}

/** 423 `login_locked` with `Retry-After` and `error.retry_after` (spec 0039). */
export class LoginLocked extends Error {
  readonly code = "login_locked";
  constructor(readonly retryAfter: number) {
    super("Too many wrong PINs on this service: the entry is locked for everybody. Wait, or run service reset-pin on the machine.");
    this.name = "LoginLocked";
  }
}

/** The 423 answer of a LoginLocked; the router has no 423, so `guarded` builds it. */
export function lockedResponse(error: LoginLocked): Response {
  return new Response(JSON.stringify({ ok: false, error: { code: error.code, message: error.message, retry_after: error.retryAfter } }), {
    status: 423,
    headers: { "Content-Type": "application/json; charset=utf-8", "Retry-After": String(error.retryAfter) },
  });
}

/** HttpError 429 with `Retry-After`. */
export function tooManyAttempts(seconds: number): HttpError {
  return new HttpError(429, "too_many_attempts", "Too many failed attempts from this address. Try again later.", { "Retry-After": String(seconds) });
}

/** Records one failure of this kind for the IP. */
export function failure(db: Database, ip: string, kind: AttemptKind, nowSeconds: number): void {
  recordFailure(db, ip, kind, nowSeconds);
}
