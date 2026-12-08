/**
 * Keyboard shortcuts of the shell, the same keys as the TUI: `1` to `9` and
 * `0` open the numbered modules, `?` opens the help and `Esc` closes a
 * dialog or returns to the dashboard. Keys typed in a text field belong to
 * the field. `[` and `]` move to the previous and the next view of the open
 * module, its children in the sidebar or its tabs (spec 0046, FR-003), the
 * keys of the collections of Docker in the TUI. `M` opens the Migration
 * page while the migration from SetupVibe 1 is possible (spec 0048).
 */
export type ShortcutAction = { type: "module"; number: number } | { type: "migrate" } | { type: "view"; step: 1 | -1 } | { type: "help" } | { type: "escape" };

/** True when the event target takes text, so shortcuts stay off. */
export function isTextTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element || typeof element.tagName !== "string") return false;
  const tag = element.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select" || element.isContentEditable) return true;
  if (tag !== "input") return false;
  const type = (element as HTMLInputElement).type;
  return !["checkbox", "radio", "button", "submit", "reset", "range"].includes(type);
}

/** Action of a key press, or undefined when the key is not a shortcut. */
export function shortcutFor(event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "target">): ShortcutAction | undefined {
  if (event.ctrlKey || event.metaKey || event.altKey) return undefined;
  if (event.key === "Escape") return { type: "escape" };
  if (isTextTarget(event.target)) return undefined;
  if (event.key === "?") return { type: "help" };
  if (event.key === "[" || event.key === "]") return { type: "view", step: event.key === "]" ? 1 : -1 };
  if (/^[0-9]$/.test(event.key)) return { type: "module", number: Number(event.key) };
  if (event.key === "M") return { type: "migrate" };
  return undefined;
}

/** Key of the module in position `index` (0-based): 1 to 9, then 0. */
export function keyForIndex(index: number): string | undefined {
  if (index < 0 || index > 9) return undefined;
  return index === 9 ? "0" : String(index + 1);
}
