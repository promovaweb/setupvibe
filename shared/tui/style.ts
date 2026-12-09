/**
 * Visual pieces shared by the TUI modules.
 *
 * `meter` is the one progress bar of the interface: a thin solid track
 * (`━`), the done part in the state color and the rest in the border color.
 * It returns two text chunks to place side by side inside a `t` template.
 * `usageColor` maps a percentage to green, amber (75%) and red (90%).
 * `paletteSwatch` renders a four-band truecolor preview for a color theme.
 */
import { fg, type TextChunk } from "@opentui/core";
import type { Theme, ThemeMode } from "../core/tui/theme.ts";
import { PALETTES, resolvePaletteId, type PaletteId } from "../palettes.ts";
import { fit } from "./model.ts";

/** Color of a usage percentage: green, amber from 75%, red from 90%. */
export function usageColor(theme: Theme, percent: number): Theme["text"] {
  return percent >= 90 ? theme.error : percent >= 75 ? theme.warn : theme.ok;
}

/** Mixes two #rrggbb colors: `ratio` of `a` over `b` (a soft tint of the accent, for example). */
export function tint(a: Theme["text"], b: Theme["text"], ratio: number): Theme["text"] {
  // O terminal resolve os slots ANSI. Preserve o fundo escolhido por ele.
  if (typeof a !== "string" || typeof b !== "string") return b;
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = (i: number) => Math.round(channel(a, i) * ratio + channel(b, i) * (1 - ratio)).toString(16).padStart(2, "0");
  return `#${mix(0)}${mix(1)}${mix(2)}`;
}

/** Thin bar of `width` cells: [done part, rest]. */
export function meter(theme: Theme, value: number, max: number, width: number, color?: Theme["text"]) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const filled = Math.round(ratio * width);
  const tone = color ?? usageColor(theme, Math.round(ratio * 100));
  return [fg(tone)("━".repeat(filled)), fg(theme.border)("━".repeat(Math.max(0, width - filled)))] as const;
}


/**
 * Text with commands between backticks, as the inventory descriptions are
 * written, as chunks without the backticks and with each command in `code`
 * (the accent of the theme), the TUI pair of InlineCode of the web (spec
 * 0043, FR-004). With `width`, the visible text is `fit()` of the text
 * without backticks: padded, or cut with an ellipsis. A backtick without a
 * pair stays as text.
 */
export function codeChunks(text: string, base: Theme["text"], code: Theme["text"], width?: number): TextChunk[] {
  const parts = text.split("`");
  if (parts.length % 2 === 0) parts.splice(parts.length - 2, 2, `${parts[parts.length - 2]}\`${parts[parts.length - 1]}`);
  const plain = parts.join("");
  const visible = width === undefined ? plain : fit(plain, width);
  const chunks: TextChunk[] = [];
  let at = 0;
  parts.forEach((part, index) => {
    const shown = visible.slice(at, Math.min(at + part.length, plain.length <= visible.length ? at + part.length : visible.length - 1));
    at += part.length;
    if (shown) chunks.push(fg(index % 2 ? code : base)(shown));
  });
  // What fit added after the text: the padding, or the ellipsis of a cut.
  const consumed = chunks.reduce((sum, chunk) => sum + chunk.text.length, 0);
  if (visible.length > consumed) chunks.push(fg(base)(visible.slice(consumed)));
  return chunks;
}

/**
 * Truecolor swatch of a color theme as four solid block chunks (`paper`,
 * `raised`, `accentFill`, `ok`), matching the four-band preview of the web
 * `PalettePicker` (SPEC-0055, FR-008). In `terminal` mode, previews the dark
 * truecolor palette so every theme remains distinguishable.
 */
export function paletteSwatch(paletteId: PaletteId, mode: ThemeMode = "night"): TextChunk[] {
  const colors = PALETTES[resolvePaletteId(paletteId)][mode === "day" ? "light" : "dark"];
  return [
    fg(colors.paper)("██"),
    fg(colors.raised)("██"),
    fg(colors.accentFill)("██"),
    fg(colors.ok)("██"),
  ];
}
