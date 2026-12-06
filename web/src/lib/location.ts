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

const CHANGE = "sv:navigate";

const subscribe = (notify: () => void) => {
  window.addEventListener("popstate", notify);
  window.addEventListener(CHANGE, notify);
  return () => {
    window.removeEventListener("popstate", notify);
    window.removeEventListener(CHANGE, notify);
  };
};

/** Goes to a path of the web; `replace` keeps the history entry. */
export function navigate(to: string, options: { replace?: boolean } = {}): void {
  history[options.replace ? "replaceState" : "pushState"](null, "", to);
  window.dispatchEvent(new Event(CHANGE));
}

/** wouter location hook: `[path, navigate]`. */
export function useBrowserPath(): [string, typeof navigate] {
  return [useSyncExternalStore(subscribe, () => location.pathname), navigate];
}

/** wouter search hook: the query string without the `?`. */
export function useBrowserSearch(): string {
  return useSyncExternalStore(subscribe, () => location.search.replace(/^\?/, ""));
}
