/**
 * Motion by script of the authenticated web (spec 0045, FR-007 to FR-010).
 *
 * The style sheet moves almost everything: entries, rows, charts, pills.
 * Three things need a script, and they live here: the view transition
 * between two screens, a figure that counts up to its value, and the copy a
 * dialog leaves behind for an instant when it closes. All three ask
 * `motionOk()` first, so a person who asked for less motion, and an engine
 * that animates nothing, get the final state at once. Every time comes from
 * the tokens of `styles/app.css`; nothing here writes a style sheet.
 */
import { flushSync } from "react-dom";

/** What a view transition is for: a change of screen, the side detail of a list, or the way in from the entry screen. */
export type TransitionKind = "page" | "detail" | "enter";

interface ViewTransitionLike {
  finished?: Promise<unknown>;
  ready?: Promise<unknown>;
}

/** True where motion is welcome: the person did not ask for less, and the engine animates. */
export function motionOk(): boolean {
  if (typeof matchMedia !== "function" || typeof Element === "undefined") return false;
  if (typeof Element.prototype.animate !== "function") return false;
  return matchMedia("(prefers-reduced-motion: no-preference)").matches;
}

/** A duration token of the style sheet in milliseconds, or the fallback where the sheet is not there. */
export function token(name: string, fallback: number): number {
  if (typeof document === "undefined" || typeof getComputedStyle !== "function") return fallback;
  const text = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value)) return fallback;
  return text.endsWith("ms") ? value : text.endsWith("s") ? value * 1000 : fallback;
}

/**
 * Applies a change of screen inside a view transition. `data-vt` on the root
 * tells the style sheet which of the three it is, for as long as it runs.
 * Without the API, or without motion, the change is applied at once.
 */
export function transition(update: () => void, kind: TransitionKind = "page"): void {
  const start = (document as Document & { startViewTransition?: (callback: () => void) => ViewTransitionLike }).startViewTransition;
  if (typeof start !== "function" || !motionOk()) {
    update();
    return;
  }
  const root = document.documentElement;
  let applied = false;
  const apply = () => {
    applied = true;
    // The browser takes the picture of the new screen when this returns, so React commits here.
    flushSync(update);
  };
  root.dataset.vt = kind;
  const clear = () => {
    if (root.dataset.vt === kind) delete root.dataset.vt;
  };
  try {
    const running = start.call(document, apply);
    // A transition another one skips rejects `ready`: the screen changed all the same.
    Promise.resolve(running?.ready).catch(() => undefined);
    Promise.resolve(running?.finished).then(clear, clear);
  } catch {
    clear();
    if (!applied) update();
  }
}

/**
 * Runs a value from `from` to `to` over the draw time, easing out, and calls
 * `apply` on each frame and at the end. Returns the function that stops it.
 */
export function tween(from: number, to: number, apply: (value: number) => void): () => void {
  const duration = token("--dur-draw", 400);
  const started = performance.now();
  let frame = 0;
  let stopped = false;
  const next = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (callback: FrameRequestCallback) => setTimeout(() => callback(performance.now()), 16) as unknown as number;
  const cancel = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : (id: number) => clearTimeout(id);
  const step = () => {
    if (stopped) return;
    const progress = Math.min(1, (performance.now() - started) / duration);
    if (progress >= 1) {
      apply(to);
      return;
    }
    apply(from + (to - from) * (1 - (1 - progress) ** 3));
    frame = next(step);
  };
  frame = next(step);
  return () => {
    stopped = true;
    cancel(frame);
  };
}

/**
 * Leaves a copy of a dialog that is closing where it was, fading out, and
 * removes it when the fade ends. The copy is for the eye only: hidden from
 * assistive technology, inert and without the ids of the original.
 */
export function leaveGhost(node: HTMLElement): void {
  if (!motionOk() || !node.isConnected) return;
  const box = node.getBoundingClientRect();
  const copy = document.createElement("div");
  copy.className = `${node.className.replace(/\bdialog-in\b/g, "")} dialog-out`;
  copy.setAttribute("data-dialog-ghost", "");
  copy.setAttribute("aria-hidden", "true");
  copy.setAttribute("inert", "");
  for (const child of node.childNodes) copy.append(child.cloneNode(true));
  for (const marked of copy.querySelectorAll("[id]")) marked.removeAttribute("id");
  // Through the CSSOM, which the style-src policy of the service allows.
  Object.assign(copy.style, { position: "fixed", inset: "auto", margin: "0", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, maxWidth: "none", maxHeight: "none", overflow: "hidden", pointerEvents: "none", zIndex: "700" });
  document.body.append(copy);
  const remove = () => copy.remove();
  copy.addEventListener("animationend", remove, { once: true });
  setTimeout(remove, token("--dur-micro", 120) + 120);
}
