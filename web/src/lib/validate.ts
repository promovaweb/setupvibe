/**
 * Form rules checked in the browser before a request leaves. They repeat the
 * rules of the account schema of spec 0030; the service checks again.
 * Each function returns the message key of the failure, or undefined.
 */
import type { WebKey } from "../i18n/web-messages.ts";

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 256;
/** Ten characters of the Crockford alphabet in two groups, as the terminal shows. */
export const SETUP_CODE_PATTERN = /^[0-9A-HJKMNP-TV-Z]{5}-?[0-9A-HJKMNP-TV-Z]{5}$/i;

export function passwordError(value: string): WebKey | undefined {
  return value.length >= PASSWORD_MIN && value.length <= PASSWORD_MAX ? undefined : "form.passwordRule";
}

export function confirmationError(password: string, confirmation: string): WebKey | undefined {
  return password === confirmation ? undefined : "form.confirmationRule";
}

/** Exactly six decimal digits (spec 0039). */
export const PIN_PATTERN = /^\d{6}$/;
export const PIN_LENGTH = 6;

/**
 * Common PINs the service refuses, repeated from shared/service/auth/pins.ts
 * so the form says it before sending; the service checks again.
 */
export const COMMON_PINS: ReadonlySet<string> = new Set([
  "121212", "112233", "696969", "159753", "131313", "123123", "321321", "102030",
  "111222", "112211", "123321", "147258", "147852", "159357", "212121", "252525",
  "343434", "420420", "456654", "520520", "654456", "777888", "789456", "987987",
  "000123", "100200", "101010", "202020", "999000", "000999", "007007", "110110",
]);

/** Six equal digits, a run up or down (wrapping 9 to 0) or a common PIN. */
export function isWeakPin(pin: string): boolean {
  if (!PIN_PATTERN.test(pin)) return false;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((digit, index) => (digit - digits[index]! + 10) % 10);
  if (steps.every((step) => step === 1) || steps.every((step) => step === 9)) return true;
  return COMMON_PINS.has(pin);
}

/** Only the digits of what was typed or pasted, at most six. */
export function pinDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, PIN_LENGTH);
}

/** A PIN typed to sign in: format only. */
export function pinError(value: string): WebKey | undefined {
  return PIN_PATTERN.test(value) ? undefined : "form.pinRule";
}

/** A new PIN (first run): format, then strength. */
export function newPinError(value: string): WebKey | undefined {
  return pinError(value) ?? (isWeakPin(value) ? "form.pinWeak" : undefined);
}

export function pinConfirmationError(pin: string, confirmation: string): WebKey | undefined {
  return pin === confirmation ? undefined : "form.pinConfirmationRule";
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
