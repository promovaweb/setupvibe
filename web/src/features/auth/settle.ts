/**
 * Pause after a successful sign-in or first run (spec 0041, FR-004): the
 * button shows its check for a moment before the screen moves on. Under
 * reduced motion, and outside a browser, there is no pause.
 */
export function settle(ms = 450): Promise<void> {
  if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}
