/**
 * Screen state kept in `history.state` (spec 0111, DEC-001): search, filters,
 * sorting and period live on the current history entry without changing the
 * address bar or touching Web Storage. Back, forward and reload restore them;
 * a fresh navigation starts empty.
 */
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { readHistoryState, subscribeHistoryState, writeHistoryState } from "./location.ts";

const SCREEN_KEY = "__sv_screen";
/** Controls of the list a detail was opened from, so its way back opens the list as it was. */
const LIST_KEY = "__sv_list";

/** Decodes a URL path segment safely, returning the raw text when a stray `%` would throw. */
export function decodeSegment(raw: string | undefined): string {
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function readScreenMap(): Record<string, string> {
  const raw = readHistoryState()?.[SCREEN_KEY];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" && value !== "") out[key] = value;
  }
  return out;
}

function readScreenSnapshot(): string {
  return JSON.stringify(readScreenMap());
}

export interface ScreenState {
  get(name: string): string | null;
  /** Writes changes into `history.state` of the current entry without changing the URL. */
  set(changes: Record<string, string | null | undefined>, options?: { replace?: boolean }): void;
}

/** Screen-local controls (search, filter, period) stored in `history.state` (spec 0111). */
export function useScreenState(): ScreenState {
  const snapshot = useSyncExternalStore(subscribeHistoryState, readScreenSnapshot);
  const values = useMemo<Record<string, string>>(() => JSON.parse(snapshot) as Record<string, string>, [snapshot]);
  const get = useCallback((name: string) => values[name] ?? null, [values]);
  const set = useCallback((changes: Record<string, string | null | undefined>) => {
    const current = readHistoryState() ?? {};
    const next = { ...readScreenMap() };
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === "") delete next[key];
      else next[key] = value;
    }
    writeHistoryState({ ...current, [SCREEN_KEY]: next });
  }, []);
  return { get, set };
}

/** History state for the link that opens a detail: it carries the controls of the list. */
export function detailState(): Record<string, unknown> | undefined {
  const list = readScreenMap();
  return Object.keys(list).length ? { [LIST_KEY]: list } : undefined;
}

/** History state for the way back of a detail: the controls the list had when the detail was opened. */
export function listState(): Record<string, unknown> | undefined {
  const list = readHistoryState()?.[LIST_KEY];
  return list && typeof list === "object" ? { [SCREEN_KEY]: list } : undefined;
}
