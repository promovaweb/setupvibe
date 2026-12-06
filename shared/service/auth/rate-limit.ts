/**
 * Limit of failed attempts (spec 0030, FR-003 and NFR-002): 5 failures of
 * one IP in 15 minutes, counted together across the login, the setup code
 * and the current password, lead to 429 with `Retry-After` until the oldest
 * failure leaves the window. The count lives in `login_attempts`, so it
 * survives a restart. This limit belongs to these three forms only; the MCP
 * over HTTP (spec 0032) has its own.
 *
 * The client IP is the address of the connection. `X-Forwarded-For` and
 * `X-Forwarded-Proto` are read only when the connection comes from loopback
 * (a local proxy).
 */
import type { Database } from "bun:sqlite";
import { HttpError } from "../router.ts";
import { countFailures, recordFailure } from "./store.ts";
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

/** Seconds until this IP may try again, or 0 when it is below the limit. */
export function retryAfter(db: Database, ip: string, nowSeconds: number): number {
  const { count, oldest } = countFailures(db, ip, nowSeconds - FAILURE_WINDOW_SECONDS);
  if (count < MAX_FAILURES || oldest === undefined) return 0;
  return Math.max(1, oldest + FAILURE_WINDOW_SECONDS - nowSeconds + 1);
}

/** HttpError 429 with `Retry-After`. */
export function tooManyAttempts(seconds: number): HttpError {
  return new HttpError(429, "too_many_attempts", "Too many failed attempts from this address. Try again later.", { "Retry-After": String(seconds) });
}

/** Records one failure of this kind for the IP. */
export function failure(db: Database, ip: string, kind: AttemptKind, nowSeconds: number): void {
  recordFailure(db, ip, kind, nowSeconds);
}
