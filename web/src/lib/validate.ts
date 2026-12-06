/**
 * Form rules checked in the browser before a request leaves. They repeat the
 * rules of the account schema of spec 0030; the service checks again.
 * Each function returns the message key of the failure, or undefined.
 */
import type { WebKey } from "../i18n/web-messages.ts";

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 256;
/** Ten characters of the Crockford alphabet in two groups, as the terminal shows. */
export const SETUP_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{5}-?[0-9A-HJKMNP-TV-Z]{5}$/i;

export function usernameError(value: string): WebKey | undefined {
  return USERNAME_PATTERN.test(value) ? undefined : "form.usernameRule";
}

export function passwordError(value: string): WebKey | undefined {
  return value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX ? undefined : "form.passwordRule";
}

export function confirmationError(password: string, confirmation: string): WebKey | undefined {
  return password === confirmation ? undefined : "form.confirmationRule";
}

export function setupCodeError(value: string): WebKey | undefined {
  return SETUP_CODE_PATTERN.test(value.trim()) ? undefined : "form.setupCodeRule";
}

/**
 * Where to go after the sign-in: `next` when it is a path of the web, the
 * dashboard otherwise. Another origin, a protocol-relative URL and the API
 * and MCP paths are refused.
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/";
  if (/^\/(api|mcp|assets)(\/|$)/.test(next) || /^\/(login|setup)(\/|\?|$)/.test(next)) return "/";
  return next;
}

/**
 * True when the page came over plain HTTP from somewhere other than this
 * machine or the Tailscale range 100.64.0.0/10, where the sign-in travels in
 * clear text.
 */
export function insecureOrigin(protocol: string, hostname: string): boolean {
  if (protocol !== "http:") return false;
  if (hostname === "localhost" || hostname === "::1" || hostname === "[::1]" || hostname.startsWith("127.")) return false;
  const parts = hostname.split(".").map(Number);
  if (parts.length === 4 && parts[0] === 100 && parts[1]! >= 64 && parts[1]! <= 127) return false;
  if (hostname.endsWith(".ts.net")) return false;
  return true;
}
