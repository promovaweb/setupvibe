/**
 * Modern unix TUI theme built from the canonical SetupVibe color palettes
 * (SPEC-0055, FR-008).
 *
 * Brightness mode (`tui.theme`: `night`, `day` or `terminal`) is strictly
 * independent from the color family (`tui.palette`: one of the twenty-one
 * palettes in `shared/palettes.ts`, defaulting to `marinho`). Color names
 * follow their role in the interface, not the hue, so switching modes or
 * palettes never touches the screens.
 *
 * `night` and `day` resolve truecolor hex tokens from `PALETTES[palette]` with
 * WCAG 2.2 AA contrast verified across every text, bar, key chip and active
 * border role; `terminal` preserves the terminal's ANSI palette slots.
 */
import { RGBA, type ColorInput } from "@opentui/core";
import { getPath, readSettings } from "../config/settings.ts";
import { DEFAULT_PALETTE, PALETTES, readPalette, resolvePaletteId, type PaletteId } from "../../palettes.ts";

/** Brightness / rendering mode of the TUI (`tui.theme` in settings.json). */
export type ThemeMode = "night" | "day" | "terminal";

/** Role-based color palette consumed by every TUI screen and widget. */
export interface Theme {
  name: ThemeMode;
  /** Active color family (`tui.palette`), preserved even while `name === "terminal"`. */
  palette: PaletteId;
  background: ColorInput;
  surface: ColorInput;
  surfaceHigh: ColorInput;
  border: ColorInput;
  borderActive: ColorInput;
  text: ColorInput;
  textDim: ColorInput;
  textStrong: ColorInput;
  accent: ColorInput;
  accentSecondary: ColorInput;
  ok: ColorInput;
  warn: ColorInput;
  error: ColorInput;
  barBackground: ColorInput;
  barText: ColorInput;
  keyBackground: ColorInput;
  keyText: ColorInput;
}

/** Parses an `#rrggbb` hex string into sRGB channel values `[r, g, b]`. */
function hexRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** Mixes `ratio` of hex color `a` over `1 - ratio` of hex color `b`. */
function mixHex(a: string, b: string, ratio: number): string {
  const ra = hexRgb(a);
  const rb = hexRgb(b);
  const channel = (i: number) =>
    Math.round(ra[i]! * ratio + rb[i]! * (1 - ratio))
      .toString(16)
      .padStart(2, "0");
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/** WCAG 2.x relative luminance of an `#rrggbb` hex color. */
function luminance(hex: string): number {
  const [r, g, b] = hexRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG 2.x contrast ratio between two `#rrggbb` hex colors. */
function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** Builds the ANSI slot theme for `terminal` mode while retaining `palette` metadata. */
function terminalTheme(palette: PaletteId): Theme {
  return {
    name: "terminal",
    palette,
    background: RGBA.defaultBackground(),
    surface: RGBA.defaultBackground(),
    surfaceHigh: RGBA.fromIndex(0),
    border: RGBA.fromIndex(8),
    borderActive: RGBA.fromIndex(14),
    text: RGBA.defaultForeground(),
    textStrong: RGBA.defaultForeground(),
    textDim: RGBA.fromIndex(7),
    accent: RGBA.fromIndex(14),
    accentSecondary: RGBA.fromIndex(13),
    ok: RGBA.fromIndex(10),
    warn: RGBA.fromIndex(11),
    error: RGBA.fromIndex(9),
    barBackground: RGBA.defaultBackground(),
    barText: RGBA.defaultForeground(),
    keyBackground: RGBA.fromIndex(4),
    keyText: RGBA.fromIndex(15),
  };
}

/**
 * Resolves the TUI `Theme` for a brightness `mode` and color `palette`.
 *
 * - `terminal` returns ANSI slots so the terminal emulator's colors apply.
 * - `night` maps the dark variant of `PALETTES[palette]` in truecolor.
 * - `day` maps the light variant with a light `barBackground` and `barText`
 *   set to `ink` so `textDim`, `accent` and `barText` stay >= 4.5:1 on the bar.
 */
export function themeFor(mode: ThemeMode, palette: PaletteId = DEFAULT_PALETTE): Theme {
  const id = resolvePaletteId(palette);
  if (mode === "terminal") return terminalTheme(id);
  const dark = mode === "night";
  const p = PALETTES[id][dark ? "dark" : "light"];
  // Keep barBackground dark in night mode (`side`), and light in day mode
  // (`paper` or `raised`, whichever is closer to paper while preserving AA).
  const barBackground = dark ? p.side : luminance(p.raised) >= luminance(p.paper) ? p.paper : p.raised;
  const barText = dark ? p.sideInk : p.ink;
  // Elevated surface stays visibly distinct from `surface` (`raised`) and
  // keeps >= 4.5:1 for all text roles across every palette.
  const surfaceHigh = dark ? mixHex(p.rule, p.raised, 0.35) : p.paper;
  // Secondary action buttons render `keyText` over `border`; pick whichever of
  // `ruleStrong` and `rule` maximizes legibility against `accentInk`.
  const border = contrastRatio(p.accentInk, p.ruleStrong) >= contrastRatio(p.accentInk, p.rule) ? p.ruleStrong : p.rule;

  return {
    name: mode,
    palette: id,
    background: p.paper,
    surface: p.raised,
    surfaceHigh,
    border,
    borderActive: p.accentText,
    text: p.ink,
    textDim: p.muted,
    textStrong: p.ink,
    accent: p.accentText,
    accentSecondary: p.chart[1],
    ok: p.ok,
    warn: p.warn,
    error: p.error,
    barBackground,
    barText,
    keyBackground: p.accentFill,
    keyText: p.accentInk,
  };
}

/** Default themes (`marinho` palette) for each brightness mode. */
export const themes: Record<ThemeMode, Theme> = {
  terminal: themeFor("terminal", DEFAULT_PALETTE),
  night: themeFor("night", DEFAULT_PALETTE),
  day: themeFor("day", DEFAULT_PALETTE),
};

/** Reads `tui.theme` and `tui.palette` from settings.json; falls back safely to `night` + `marinho`. */
export function currentTheme(): Theme {
  let mode: ThemeMode = "night";
  try {
    const name = getPath(readSettings(), "tui.theme");
    if (name === "day" || name === "terminal") mode = name;
  } catch {
    // Without readable settings, keep the default brightness mode.
  }
  return themeFor(mode, readPalette());
}

/** Glyphs used by the screens; all fit in one cell. */
export const glyphs = {
  bullet: "•",
  arrow: "→",
  ok: "✓",
  warn: "!",
  error: "✗",
  separator: "│",
  block: "▌",
};
