/**
 * Whether the current connection protects a password (spec 0036, FR-008).
 *
 * The binary has no TLS (DEC-007 of spec 0031). Before the web asks for the
 * sudo password it reads `connection` from `GET /api/v1/settings` and warns
 * when the connection is plain HTTP on a network:
 *
 * - `https`: the request came over HTTPS, directly or from a local proxy
 *   (`X-Forwarded-Proto: https`, trusted only from loopback);
 * - `loopback`: the browser runs on this machine (127.0.0.0/8, ::1);
 * - `tailnet`: the client is inside the tailnet, whose traffic WireGuard
 *   encrypts (100.64.0.0/10, fd7a:115c:a1e0::/48);
 * - `plain`: anything else, not secure.
 *
 * Behind a local proxy the client is the first `X-Forwarded-For` address,
 * the same rule as `clientIp`.
 */
import { clientIp, isLoopback, viaHttps } from "./rate-limit.ts";

export type ConnectionReason = "https" | "loopback" | "tailnet" | "plain";

export interface ConnectionSecurity {
  secure: boolean;
  reason: ConnectionReason;
}

/** True for the Tailscale ranges: 100.64.0.0/10 and fd7a:115c:a1e0::/48. */
export function isTailnet(ip: string): boolean {
  const plain = ip.replace(/^::ffff:/i, "").toLowerCase();
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(plain);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 100 && b >= 64 && b <= 127;
  }
  return /^fd7a:115c:a1e0(?::|$)/.test(plain);
}

/** Security of the connection of this request. */
export function connectionSecurity(request: Request, connectionIp: string): ConnectionSecurity {
  if (viaHttps(request, connectionIp)) return { secure: true, reason: "https" };
  const client = clientIp(request, connectionIp);
  if (isLoopback(client)) return { secure: true, reason: "loopback" };
  if (isTailnet(client)) return { secure: true, reason: "tailnet" };
  return { secure: false, reason: "plain" };
}
