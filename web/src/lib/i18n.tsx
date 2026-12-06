/**
 * Language of the web: Portuguese or English. The texts shared with the TUI
 * come from messages.gen.json (the keys of shared/tui/i18n.ts, written by
 * scripts/build-web.ts) and the texts only the web has from
 * i18n/web-messages.ts. The choice lives in this browser (`sv.lang`);
 * without it the TUI language of the machine decides. Changing it re-renders
 * the page without a reload.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import generated from "../i18n/messages.gen.json";
import { webMessages, type WebKey } from "../i18n/web-messages.ts";
import { readStored, writeStored } from "./theme.ts";

export const LANGUAGES = ["pt-BR", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_KEY = "sv.lang";

const tuiMessages = generated as Record<Language, Record<string, string>>;
const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

/** Text of a key in a language, with `{name}` placeholders filled in. */
/**
 * Resolves the optional plural the TUI texts write as `{n} passo(s)` or
 * `{n} item(ns)`: the ending belongs to the nearest `{name}` before it and
 * stays only when that number is not 1 (`item(ns)` becomes `itens`).
 */
export function plural(text: string, values: Record<string, string | number>): string {
  let last: string | number | undefined;
  return text.replace(/\{(\w+)\}|(\p{L})\((s|ns)\)/gu, (whole, name: string | undefined, letter: string | undefined, ending: string | undefined) => {
    if (name !== undefined) {
      last = values[name];
      return whole;
    }
    if (last === undefined) return whole;
    if (Number(last) === 1) return letter!;
    return ending === "ns" ? "ns" : `${letter}s`;
  });
}

export function translate(language: Language, key: string, values: Record<string, string | number> = {}): string {
  const text = (webMessages[language] as Record<string, string>)[key] ?? tuiMessages[language]?.[key] ?? tuiMessages.en?.[key] ?? key;
  return plural(text, values).replace(/\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `{${name}}`));
}

/** Saved choice, or the language of the machine, or Portuguese. */
export function initialLanguage(tuiLanguage?: string): Language {
  const stored = readStored(LANGUAGE_KEY);
  if (isLanguage(stored)) return stored;
  return isLanguage(tuiLanguage) ? tuiLanguage : "pt-BR";
}

export type Translate = (key: WebKey | (string & {}), values?: Record<string, string | number>) => string;

interface I18n {
  language: Language;
  setLanguage(language: Language): void;
  /** Sets the language of the machine when this browser has no saved choice. */
  setMachineDefault(tuiLanguage: string | undefined): void;
  t: Translate;
}

const Context = createContext<I18n | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState<Language>(() => initialLanguage());
  const setLanguage = useCallback((next: Language) => {
    writeStored(LANGUAGE_KEY, next);
    setState(next);
  }, []);
  const setMachineDefault = useCallback((tuiLanguage: string | undefined) => setState(initialLanguage(tuiLanguage)), []);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  const value = useMemo<I18n>(
    () => ({ language, setLanguage, setMachineDefault, t: (key, values) => translate(language, key, values) }),
    [language, setLanguage, setMachineDefault],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n needs the I18nProvider.");
  return value;
}
