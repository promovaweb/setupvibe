/**
 * Location of the web for wouter: the path and history state of the address
 * bar, read through the History API.
 *
 * The stock hook of wouter patches `history.pushState` once, when the module
 * loads. This one changes nothing global: a navigation writes the history
 * and announces itself with an event of its own, and the back button
 * arrives by `popstate`.
 */
import { useLayoutEffect, useSyncExternalStore } from "react";
import { transition, type TransitionKind } from "./motion.ts";

const CHANGE = "sv:navigate";
const SCREEN_CHANGE = "sv:screen";

const subscribe = (notify: () => void) => {
  window.addEventListener("popstate", notify);
  window.addEventListener(CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(CHANGE, notify);
  };
};

/** Subscribes to history state updates (navigation, back/forward and screen state writes). */
export function subscribeHistoryState(notify: () => void): () => void {
  window.addEventListener("popstate", notify);
  window.addEventListener(CHANGE, notify);
  window.addEventListener(SCREEN_CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(CHANGE, notify);
    window.removeEventListener(SCREEN_CHANGE, notify);
  };
}

/** Reads `history.state` when it is a plain object, or null otherwise. */
export function readHistoryState(): Record<string, unknown> | null {
  if (typeof history === "undefined") return null;
  const raw = history.state;
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
}

/** Replaces `history.state` on the current entry without altering the address bar. */
export function writeHistoryState(next: Record<string, unknown> | null): void {
  if (typeof history === "undefined") return;
  history.replaceState(next, "", `${location.pathname}${location.search}${location.hash}`);
  window.dispatchEvent(new Event(SCREEN_CHANGE));
}

/**
 * The view transition a navigation asks for (spec 0045, FR-007): a new path
 * changes the page, and the same path changes at once. A redirect replaces
 * the entry while another change is being applied, so it never starts a
 * transition of its own.
 */
function kindOf(to: string, options: NavigateOptions): TransitionKind | undefined {
  if (options.transition !== undefined) return options.transition || undefined;
  return new URL(to, location.href).pathname !== location.pathname && !options.replace ? "page" : undefined;
}

export interface NavigateOptions {
  replace?: boolean;
  /** Names the view transition, or `false` for none; without it the address decides. */
  transition?: TransitionKind | false;
  /** Initial history state for the destination page (spec 0111). */
  state?: Record<string, unknown> | null;
}

/** Goes to a path of the web; `replace` keeps the history entry. */
export function navigate(to: string, options: NavigateOptions = {}): void {
  const apply = () => {
    const nextState = options.state !== undefined ? options.state : null;
    history[options.replace ? "replaceState" : "pushState"](nextState, "", to);
    window.dispatchEvent(new Event(CHANGE));
  };
  const kind = kindOf(to, options);
  if (kind) transition(apply, kind);
  else apply();
}

/**
 * Strips any query string from the address bar (spec 0111, DEC-003), keeping
 * `history.state` intact: no page of the web has one.
 */
export function useStripQuery(path: string): void {
  const search = useSyncExternalStore(subscribe, () => location.search);
  useLayoutEffect(() => {
    if (!search) return;
    history.replaceState(history.state, "", path);
    window.dispatchEvent(new Event(CHANGE));
  }, [path, search]);
}

/** wouter location hook: `[path, navigate]`. */
export function useBrowserPath(): [string, typeof navigate] {
  return [useSyncExternalStore(subscribe, () => location.pathname), navigate];
}
