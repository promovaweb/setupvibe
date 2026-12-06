/**
 * Security headers of every answer of the embedded web (spec 0033, FR-015).
 *
 * The policy allows only the origin of the service: no inline script or
 * style, no frame, no outside font, image or connection. The web is written
 * for it: stylesheets come from a file and React writes styles through the
 * CSSOM, which `style-src 'self'` allows.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "font-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join("; ");

export const WEB_SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
});

export const CACHE_NEVER = "no-store";
export const CACHE_IMMUTABLE = "public, max-age=31536000, immutable";

/** Headers of one answer: the security set, the cache rule and the content type. */
export function webHeaders(cache: string, type: string): Headers {
  const headers = new Headers(WEB_SECURITY_HEADERS);
  headers.set("Cache-Control", cache);
  headers.set("Content-Type", type);
  return headers;
}
