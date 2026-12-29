/**
 * Screen state kept in `history.state` (spec 0111, DEC-001): search, filters,
 * sorting and period live on the current history entry without changing the
 * address bar or touching Web Storage. Back, forward and reload restore them;
 * a fresh navigation starts empty.
 *
 * `useUrlState` and `withParams` remain exported temporarily for the three
 * modules still migrating in batches U2 (Docker), U3 (Proxmox) and U4 (Ansible).
 */
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useLocation, useSearch } from "wouter";
import { readHistoryState, subscribeHistoryState, writeHistoryState } from "./location.ts";

const SCREEN_KEY = "__sv_screen";

/** Modules still migrating to path-only addresses in batches U2, U3 and U4 of spec 0111. */
export const DEFERRED_QUERY_PREFIXES = ["/docker", "/proxmox", "/ansible"] as const;

/** True when `path` belongs to a module that still uses query parameters until U2-U4. */
export function isDeferredQueryPath(path: string): boolean {
  return DEFERRED_QUERY_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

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

/** Address of `path` with `changes` applied over `search`; null or "" removes a parameter. */
export function withParams(path: string, search: string, changes: Record<string, string | null | undefined>): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "") params.delete(key);
    else params.set(key, value);
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export interface UrlState {
  get(name: string): string | null;
  /** Address with the changes, for a link. */
  href(changes: Record<string, string | null | undefined>): string;
  /** Goes to the address with the changes; `replace` keeps the history as it is (typing in a filter). */
  set(changes: Record<string, string | null | undefined>, options?: { replace?: boolean }): void;
}

/** Legacy query-parameter state, kept for Docker (U2), Proxmox (U3) and Ansible (U4). */
export function useUrlState(): UrlState {
  const [path, navigate] = useLocation();
  const search = useSearch();
  const href = useCallback((changes: Record<string, string | null | undefined>) => withParams(path, search, changes), [path, search]);
  const set = useCallback((changes: Record<string, string | null | undefined>, options?: { replace?: boolean }) => navigate(withParams(path, search, changes), { replace: options?.replace ?? false }), [navigate, path, search]);
  const get = useCallback((name: string) => new URLSearchParams(search).get(name), [search]);
  return { get, href, set };
}
