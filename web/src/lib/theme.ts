/**
 * Theme of the web: dark, light or the system choice, the web names of the
 * TUI palettes `night`, `day` and `terminal`. The choice lives in this
 * browser (`sv.theme`); without it the TUI setting of the machine decides.
 * The tokens of each mode are in styles/app.css: the dark mode is the
 * default block and the light mode is selected by `data-theme="light"`
 * (spec 0047, DEC-002). Without a saved choice the web opens dark.
 */
export const THEMES = ["dark", "light", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_KEY = "sv.theme";

/** localStorage that never throws (private mode, blocked storage). */
export function readStored(key: string): string | undefined {
  try {
    return localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice then lasts for this visit only.
  }
}

const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);

/** Web theme for a TUI palette name. */
export function themeFromTui(palette: string | undefined): Theme {
  return palette === "day" ? "light" : palette === "terminal" ? "system" : "dark";
}

/** Saved choice, or the default of the machine. */
export function initialTheme(tuiPalette?: string): Theme {
  const stored = readStored(THEME_KEY);
  return isTheme(stored) ? stored : themeFromTui(tuiPalette);
}

/** The mode the browser asks for; dark when it cannot say. */
function systemMode(): "dark" | "light" {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  } catch {
    return "dark";
  }
}

let stopFollowing: (() => void) | undefined;

/** Follows the mode of the browser while the system theme is chosen. */
function followSystem(): void {
  stopFollowing?.();
  stopFollowing = undefined;
  if (typeof matchMedia !== "function") return;
  try {
    const query = matchMedia("(prefers-color-scheme: light)");
    const change = () => document.documentElement.setAttribute("data-theme", systemMode());
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", change);
      stopFollowing = () => query.removeEventListener("change", change);
    } else {
      query.addListener?.(change);
      stopFollowing = () => query.removeListener?.(change);
    }
  } catch {
    // A browser without the query keeps the dark mode.
  }
}

/**
 * Applies the theme to the document. The attribute always names the mode the
 * tokens draw: `system` writes the mode of the browser and follows its
 * changes, so the stylesheet needs one block per mode and no media query.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "system") {
    root.setAttribute("data-theme", systemMode());
    followSystem();
  } else {
    stopFollowing?.();
    stopFollowing = undefined;
    root.setAttribute("data-theme", theme);
  }
}
