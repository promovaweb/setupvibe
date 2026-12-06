/**
 * State kept in the address (spec 0034, NFR-004): filters, the open tab and
 * the open item are query parameters of the current path, so the back
 * button, a reload and a shared link restore the screen.
 */
import { useCallback } from "react";
import { useLocation, useSearch } from "wouter";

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

export function useUrlState(): UrlState {
  const [path, navigate] = useLocation();
  const search = useSearch();
  const href = useCallback((changes: Record<string, string | null | undefined>) => withParams(path, search, changes), [path, search]);
  const set = useCallback((changes: Record<string, string | null | undefined>, options?: { replace?: boolean }) => navigate(withParams(path, search, changes), { replace: options?.replace ?? false }), [navigate, path, search]);
  const get = useCallback((name: string) => new URLSearchParams(search).get(name), [search]);
  return { get, href, set };
}
