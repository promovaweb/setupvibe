/**
 * Texts of the PIN change of the Settings (spec 0039), in Portuguese and
 * English. They live next to the form because the shared message file of
 * the web is being rewritten by spec 0037 at the same time; they can move to
 * `i18n/web-messages.ts` later without changing a word.
 */
import type { Language } from "../../lib/i18n.tsx";

const pt = {
  title: "PIN",
  current: "PIN atual",
  next: "Novo PIN",
  confirmation: "Confirmação do PIN",
  help: "Exatamente 6 dígitos, sem sequências como 123456 nem dígitos repetidos.",
  format: "O PIN tem exatamente 6 dígitos.",
  weak: "Esse PIN é fácil de adivinhar: evite sequências, repetições e PINs comuns.",
  mismatch: "A confirmação não confere com o novo PIN.",
  same: "O novo PIN precisa ser diferente do atual.",
  wrongCurrent: "O PIN atual não confere.",
  change: "Trocar PIN",
  sending: "Enviando",
  changed: "PIN alterado.",
  changedOthers: "PIN alterado. {n} outra(s) sessão(ões) encerrada(s).",
  throttled: "Muitas tentativas erradas deste endereço. Tente de novo em {seconds} s.",
  locked: "A entrada está travada por excesso de PINs errados. Tente de novo em {minutes} min ou rode setupvibe service reset-pin na máquina.",
  error: "Não foi possível trocar o PIN. Tente de novo.",
};

const en: typeof pt = {
  title: "PIN",
  current: "Current PIN",
  next: "New PIN",
  confirmation: "PIN confirmation",
  help: "Exactly 6 digits, without runs like 123456 or repeated digits.",
  format: "The PIN has exactly 6 digits.",
  weak: "This PIN is easy to guess: avoid runs, repeats and common PINs.",
  mismatch: "The confirmation does not match the new PIN.",
  same: "The new PIN must be different from the current one.",
  wrongCurrent: "The current PIN is wrong.",
  change: "Change PIN",
  sending: "Sending",
  changed: "PIN changed.",
  changedOthers: "PIN changed. {n} other session(s) ended.",
  throttled: "Too many wrong attempts from this address. Try again in {seconds} s.",
  locked: "The entry is locked after too many wrong PINs. Try again in {minutes} min or run setupvibe service reset-pin on the machine.",
  error: "The PIN could not be changed. Try again.",
};

export type PinKey = keyof typeof pt;

/** Text of a key in a language, with `{name}` placeholders filled in. */
export function pinText(language: Language, key: PinKey, values: Record<string, string | number> = {}): string {
  const text = (language === "en" ? en : pt)[key];
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
}

/** Exactly six digits. */
export const PIN_PATTERN = /^\d{6}$/;

/**
 * Weak PIN, the same rule as the service (shared/service/auth/pins.ts):
 * six equal digits, a run up or down (wrapping) or a common PIN. The
 * service decides; this only answers earlier in the form.
 */
const COMMON = new Set(["121212", "112233", "696969", "159753", "131313", "123123", "321321", "102030", "111222", "112211", "123321", "147258", "147852", "159357", "212121", "252525", "343434", "420420", "456654", "520520", "654456", "777888", "789456", "987987", "000123", "100200", "101010", "202020", "999000", "000999", "007007", "110110"]);

export function isWeakPin(pin: string): boolean {
  if (!PIN_PATTERN.test(pin)) return false;
  if (/^(\d)\1{5}$/.test(pin)) return true;
  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((d, i) => (d - digits[i]! + 10) % 10);
  if (steps.every((s) => s === 1) || steps.every((s) => s === 9)) return true;
  return COMMON.has(pin);
}
