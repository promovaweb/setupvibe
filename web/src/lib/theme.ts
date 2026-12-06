/**
 * Theme of the web: dark, light or the system choice, the web names of the
 * TUI palettes `night`, `day` and `terminal`. The choice lives in this
 * browser (`sv.theme`); without it the TUI setting of the machine decides.
 * The tokens of each mode are in styles/app.css, selected by `data-theme`.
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

/** Applies the theme to the document. `system` leaves the choice to the browser. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}
