/**
 * Location of the web for wouter: the path and the query string of the
 * address bar, read through the History API.
 *
 * The stock hook of wouter patches `history.pushState` once, when the module
 * loads. This one changes nothing global: a navigation writes the history
 * and announces itself with an event of its own, and the back button
 * arrives by `popstate`.
 */
import { useSyncExternalStore } from "react";
import { transition, type TransitionKind } from "./motion.ts";

const CHANGE = "sv:navigate";

const subscribe = (notify: () => void) => {
  window.addEventListener("popstate", notify);
  window.addEventListener(CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(CHANGE, notify);
  };
};

/** Query parameters that open the side detail of a list; `row` is the detail of a row of any table (spec 0046, FR-009). */
const DETAIL = ["item", "peer", "vm", "row"];

/**
 * The view transition a navigation asks for (spec 0045, FR-007): a new path
 * changes the page, a detail parameter slides the side detail, and anything
 * else in the query (a filter, a tab, a search) changes at once. A redirect
 * replaces the entry while another change is being applied, so it never
 * starts a transition of its own.
 */
function kindOf(to: string, options: NavigateOptions): TransitionKind | undefined {
  if (options.transition !== undefined) return options.transition || undefined;
  const target = new URL(to, location.href);
  if (target.pathname !== location.pathname) return options.replace ? undefined : "page";
  const current = new URLSearchParams(location.search);
  return DETAIL.some((name) => target.searchParams.get(name) !== current.get(name)) ? "detail" : undefined;
}

interface NavigateOptions {
  replace?: boolean;
  /** Names the view transition, or `false` for none; without it the address decides. */
  transition?: TransitionKind | false;
}

/** Goes to a path of the web; `replace` keeps the history entry. */
export function navigate(to: string, options: NavigateOptions = {}): void {
  const apply = () => {
    history[options.replace ? "replaceState" : "pushState"](null, "", to);
    window.dispatchEvent(new Event(CHANGE));
  };
  const kind = kindOf(to, options);
  if (kind) transition(apply, kind);
  else apply();
}

/** wouter location hook: `[path, navigate]`. */
export function useBrowserPath(): [string, typeof navigate] {
  return [useSyncExternalStore(subscribe, () => location.pathname), navigate];
}

/** wouter search hook: the query string without the `?`. */
export function useBrowserSearch(): string {
  return useSyncExternalStore(subscribe, () => location.search.replace(/^\?/, ""));
}
