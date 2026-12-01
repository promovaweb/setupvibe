/**
 * Modern unix TUI theme.
 *
 * Branded palettes: `night` (default) and `day`. Color names follow their role
 * in the interface, not the hue, so switching palettes never touches the
 * screens. Rounded borders, dimmed labels and strong values build the visual
 * hierarchy. The choice comes from `tui.theme` in settings.json.
 */
import { RGBA, type ColorInput } from "@opentui/core";
import { readSettings, getPath } from "../config/settings.ts";

export interface Theme {
  name: "night" | "day" | "terminal";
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

export const themes: Record<Theme["name"], Theme> = {
  terminal: {
    name: "terminal",
    background: RGBA.defaultBackground(), surface: RGBA.defaultBackground(), surfaceHigh: RGBA.fromIndex(0),
    border: RGBA.fromIndex(8), borderActive: RGBA.fromIndex(14),
    text: RGBA.defaultForeground(), textStrong: RGBA.defaultForeground(), textDim: RGBA.fromIndex(7),
    accent: RGBA.fromIndex(14), accentSecondary: RGBA.fromIndex(13),
    ok: RGBA.fromIndex(10), warn: RGBA.fromIndex(11), error: RGBA.fromIndex(9),
    barBackground: RGBA.defaultBackground(), barText: RGBA.defaultForeground(),
    keyBackground: RGBA.fromIndex(4), keyText: RGBA.fromIndex(15),
  },
  night: {
    name: "night",
    background: "#1a1b26",
    surface: "#1f2335",
    surfaceHigh: "#24283b",
    border: "#3b4261",
    borderActive: "#7aa2f7",
    text: "#c0caf5",
    textDim: "#6b739e",
    textStrong: "#e0e6ff",
    accent: "#7aa2f7",
    accentSecondary: "#bb9af7",
    ok: "#9ece6a",
    warn: "#e0af68",
    error: "#f7768e",
    barBackground: "#16161e",
    barText: "#a9b1d6",
    keyBackground: "#3d59a1",
    keyText: "#ffffff",
  },
  day: {
    name: "day",
    background: "#e1e2e7",
    surface: "#d6d8df",
    surfaceHigh: "#c4c8da",
    border: "#a8aecb",
    borderActive: "#2e7de9",
    text: "#3760bf",
    textDim: "#5f6896",
    textStrong: "#1b2a5e",
    accent: "#2e7de9",
    accentSecondary: "#9854f1",
    ok: "#587539",
    warn: "#8c6c3e",
    error: "#f52a65",
    barBackground: "#c4c8da",
    barText: "#3760bf",
    keyBackground: "#2e7de9",
    keyText: "#ffffff",
  },
};

/** Reads `tui.theme` and returns the palette. Any failure falls back to `night`. */
export function currentTheme(): Theme {
  try {
    const name = getPath(readSettings(), "tui.theme");
    if (name === "day" || name === "terminal") return themes[name];
  } catch {
    // Without readable settings, keep the default palette.
  }
  return themes.night;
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
