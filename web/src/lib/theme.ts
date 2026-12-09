/**
 * Theme mode and color palette of the web (specs 0047 and 0055).
 *
 * The brightness mode (`dark`, `light`, `system`, mapped from TUI `night`,
 * `day`, `terminal`) lives in this browser (`sv.theme`) and controls
 * `data-theme`. The color theme (`PALETTE_IDS`, default `marinho`) belongs to
 * the machine (`tui.palette` in `settings.json`, cached in `sv.palette` only
 * to avoid a flash before `/api/v1/system` responds) and controls
 * `data-palette`. Changing one never overwrites the other (spec 0055, DEC-002).
 */
export const THEMES = ["dark", "light", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_KEY = "sv.theme";

/** Closed list of the twenty-one official color themes (spec 0055, DEC-001, DEC-007). */
export const PALETTE_IDS = [
  "marinho",
  "petroleo",
  "marca",
  "monocromo",
  "ambar",
  "fosforo",
  "floresta",
  "oceano",
  "ameixa",
  "vinho",
  "cobre",
  "promovaweb",
  "tokyonight",
  "indigo",
  "ametista",
  "carmim",
  "brasa",
  "farol",
  "fucsia",
  "jade",
  "linho",
] as const;

export type PaletteId = (typeof PALETTE_IDS)[number];
export const DEFAULT_PALETTE: PaletteId = "marinho";
export const PALETTE_KEY = "sv.palette";

/** True when `value` is one of the twenty-one official palette IDs. */
export function isPaletteId(value: unknown): value is PaletteId {
  return typeof value === "string" && (PALETTE_IDS as readonly string[]).includes(value);
}

/**
 * Initial color palette: the machine value when provided and valid, otherwise
 * the last valid local cache, falling back to `marinho`.
 */
export function initialPalette(machinePalette?: unknown): PaletteId {
  if (isPaletteId(machinePalette)) return machinePalette;
  const stored = readStored(PALETTE_KEY);
  return isPaletteId(stored) ? stored : DEFAULT_PALETTE;
}

/**
 * Applies the color palette to the document via `data-palette` without
 * touching `data-theme` (spec 0055, PR-005).
 */
export function applyPalette(palette: PaletteId): void {
  document.documentElement.setAttribute("data-palette", palette);
}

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
