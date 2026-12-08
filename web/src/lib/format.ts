/** Number, size, rate and time formatting in the language of the web. */
import type { Language } from "./i18n.ts";

const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/** Bytes as a short size: 1536 → "1.5 KB". */
export function bytes(value: number, language: Language): string {
  let size = Math.max(0, value);
  let unit = 0;
  while (size >= 1024 && unit < UNITS.length - 1) {
    size /= 1024;
    unit += 1;
  }
  const digits = unit === 0 || size >= 100 ? 0 : 1;
  return `${size.toLocaleString(language, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${UNITS[unit]}`;
}

/** Bytes per second as a rate. */
export function rate(value: number, language: Language): string {
  return `${bytes(value, language)}/s`;
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Date and time in the time zone of the browser. */
export function dateTime(iso: string | undefined, language: Language): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(language, { dateStyle: "medium", timeStyle: "short" });
}

/** The day alone, in ten characters: for a table column, where the hour goes to the tooltip. */
export function shortDate(iso: string | undefined, language: Language): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(language, { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Hour and minute in the time zone of the browser. */
export function clock(iso: string | number, language: Language): string {
  return new Date(iso).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
}

/** Day and month in the time zone of the browser. */
export function dayMonth(iso: string | number, language: Language): string {
  return new Date(iso).toLocaleDateString(language, { day: "2-digit", month: "2-digit" });
}
