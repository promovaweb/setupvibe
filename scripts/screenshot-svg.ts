/** Compõe o SVG na grade de células recebida do OpenTUI. */
import { RGBA, TextAttributes, type CapturedFrame } from "@opentui/core";

// Slots 0–7 normais e 8–15 intensos; as duas cores padrão são independentes.
const ansi = [
  "#232830", "#c76670", "#82ae83", "#c9a565", "#37547b", "#ab8bb5", "#80afb8", "#b8c0cc",
  "#717c8d", "#ff9399", "#a9dcaa", "#f1cf87", "#99bff1", "#dab4e8", "#9bdae4", "#f5f7fa",
];
const background = "#161a20";
const foreground = "#e3e7ed";
// Reserve icons DejaVu Sans Mono lacks, drawn with the closest glyph it has, so no box appears in the PNG.
const GLYPH_FALLBACK: Record<string, string> = { "☰": "≡", "ⓘ": "i" };
const escape = (s: string) => s.replace(/[☰ⓘ]/g, (ch) => GLYPH_FALLBACK[ch]!).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function color(value: RGBA, fallback: string) {
  if (value.a === 0) return fallback;
  if (value.intent === "default") return value.r === 0 ? background : foreground;
  if (value.intent === "indexed" && ansi[value.slot]) return ansi[value.slot]!;
  return "#" + value.toInts().slice(0, 3).map(n => n.toString(16).padStart(2, "0")).join("");
}

export function terminalSvg(frame: CapturedFrame, title: string) {
  const cell = 9.625, line = 19, pad = 12, top = 47;
  const width = Math.ceil(frame.cols * cell + 2 * pad);
  const height = top + frame.rows * line + pad;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" font-family="DejaVu Sans Mono, monospace" font-size="16" xml:space="preserve"><style>text{white-space:pre;font-variant-ligatures:none}</style>`,
    `<rect width="100%" height="100%" fill="${background}"/><rect width="100%" height="36" fill="${ansi[0]}"/>`,
    `<text x="${pad}" y="24" fill="${foreground}" font-size="14">${escape(title)}</text>`,
  ];
  frame.lines.forEach(({ spans }, row) => {
    let column = 0;
    for (const span of spans) {
      const x = pad + column * cell, y = top + row * line, w = cell * span.width;
      column += span.width;
      const bg = color(span.bg, background);
      if (bg !== background) parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${line}" fill="${bg}"/>`);
      const value = span.text.trimEnd();
      if (!value) continue;
      const weight = span.attributes & TextAttributes.BOLD ? "bold" : "normal";
      parts.push(`<text x="${x}" y="${y + 15}" font-weight="${weight}" fill="${color(span.fg, foreground)}">${escape(value)}</text>`);
    }
  });
  return parts.join("") + "</svg>";
}

/** Mostra uma janela da saída longa e identifica o trecho no título. */
export function cliFrame(command: string, output: string) {
  const lines = output.trimEnd().split("\n").map(line => {
    let expanded = "";
    for (const ch of line) expanded += ch === "\t" ? " ".repeat(8 - Bun.stringWidth(expanded) % 8) : ch;
    return expanded;
  });
  const visible = lines.slice(0, 25);
  const rows = [`$ ${command}`, "", ...visible];
  return terminalSvg({
    cols: Math.max(76, ...rows.map(line => Bun.stringWidth(line))), rows: rows.length, cursor: [0, 0],
    lines: rows.map((text, i) => ({ spans: [{ text, width: Bun.stringWidth(text), attributes: i ? 0 : TextAttributes.BOLD,
      fg: i ? RGBA.defaultForeground() : RGBA.fromIndex(14), bg: RGBA.defaultBackground() }] })),
  }, command + (visible.length < lines.length ? ` · linhas 1–${visible.length} de ${lines.length}` : ""));
}
