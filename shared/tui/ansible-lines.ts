/**
 * Lines of the Ansible screen (spec 0109, FR-011) and the window that shows
 * them. The panels build a list of lines, one row of the terminal each, with
 * the tone of every piece; the window draws the ones that fit, marks the
 * chosen item with a bar, a background and the color of its name, and says
 * with a bar on the right that there is more. Nothing here knows Ansible.
 */
import { BoxRenderable, StyledText, TextRenderable, bold, fg, type CliRenderer, type TextChunk } from "@opentui/core";
import type { Theme } from "../core/tui/theme.ts";

export type Tone = "text" | "dim" | "strong" | "accent" | "ok" | "warn" | "error" | "line";
export interface Span { text: string; tone?: Tone; bold?: boolean }
export interface Line {
  spans: Span[];
  /** What stays at the right edge; the left side is cut before it. */
  right?: Span[];
  /** Item this line belongs to: a click chooses it. */
  item?: string;
  /** Item this line explains, which comes to the screen with it. */
  about?: string;
  /** What a click does, on a line that is not an item. */
  click?: () => void;
}

export const span = (text: string, tone: Tone = "text", strong = false): Span => ({ text, tone, ...(strong ? { bold: true } : {}) });
export const line = (...spans: Array<Span | string>): Line => ({ spans: spans.map((one) => (typeof one === "string" ? span(one) : one)) });
export const BLANK: Line = { spans: [] };
const widthOf = (spans: readonly Span[]) => spans.reduce((sum, one) => sum + Bun.stringWidth(one.text), 0);

/** Cuts a text to `width` cells, with a sign when something is left out. */
export function cut(text: string, width: number): string {
  if (Bun.stringWidth(text) <= width) return text;
  let out = "";
  for (const char of text) {
    if (Bun.stringWidth(out + char) > width - 1) break;
    out += char;
  }
  return width > 0 ? `${out}…` : "";
}
/** The same from the left, for a path whose end matters most. */
export function cutStart(text: string, width: number): string {
  if (Bun.stringWidth(text) <= width) return text;
  const chars = [...text];
  while (chars.length && Bun.stringWidth(chars.join("")) > width - 1) chars.shift();
  return width > 0 ? `…${chars.join("")}` : "";
}
export const pad = (text: string, width: number) => { const short = cut(text, width); return short + " ".repeat(Math.max(0, width - Bun.stringWidth(short))); };

/** A text in rows of `width` cells, broken between words, or inside one that is longer than a row. */
export function wrap(text: string, width: number): string[] {
  const rows: string[] = [];
  const room = Math.max(8, width);
  for (const paragraph of text.split("\n")) {
    let row = "";
    for (let word of paragraph.split(" ")) {
      if (row && Bun.stringWidth(`${row} ${word}`) > room) { rows.push(row); row = ""; }
      while (Bun.stringWidth(word) > room) { rows.push([...word].slice(0, room).join("")); word = [...word].slice(room).join(""); }
      row = row ? `${row} ${word}` : word;
    }
    rows.push(row);
  }
  return rows;
}
export const paragraph = (text: string, width: number, tone: Tone = "text", indent = 0): Line[] => wrap(text, width - indent).map((row) => line(" ".repeat(indent), span(row, tone)));

/** Label in a fixed column and a value that goes on under itself. */
export function field(label: string, value: string, width: number, tone: Tone = "text", column = 18): Line[] {
  return wrap(value, width - column).map((row, i) => line(span(pad(i ? "" : label, column), "dim"), span(row, tone)));
}

function clip(spans: readonly Span[], width: number): Span[] {
  const out: Span[] = [];
  let room = width;
  for (const one of spans) {
    if (room <= 0) break;
    const text = cut(one.text, room);
    out.push({ ...one, text });
    room -= Bun.stringWidth(text);
  }
  return out;
}

export interface Window {
  box: BoxRenderable;
  /** Cells for the text of a line: the marker, a space and the bar on the right are out. */
  width: () => number;
  set: (lines: Line[], chosen?: string) => void;
  /** Goes down, or up, `rows` lines. */
  scroll: (rows: number) => void;
  /** Goes one page. */
  page: (direction: 1 | -1) => void;
}

/** `estimate` is the width before the first layout. */
export function lineWindow(renderer: CliRenderer, theme: Theme, estimate: number, events: { choose?: (item: string) => void; resized: () => void }): Window {
  const box = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, flexBasis: 0, minHeight: 0, minWidth: 0, overflow: "hidden" });
  const rows: TextRenderable[] = [];
  let lines: Line[] = [];
  let chosen: string | undefined;
  let offset = 0;
  let seen = "";
  const width = () => (box.width > 1 ? box.width : estimate);
  const inner = () => Math.max(8, width() - 3);
  const tones: Record<Tone, Theme["text"]> = { text: theme.text, dim: theme.textDim, strong: theme.textStrong, accent: theme.accent, ok: theme.ok, warn: theme.warn, error: theme.error, line: theme.border };
  const last = () => Math.max(0, lines.length - Math.max(1, box.height));

  /** Brings the chosen item to the screen, with what explains it while the item itself stays. */
  function reveal() {
    if (chosen === undefined || box.height < 1) return;
    const first = lines.findIndex((one) => one.item === chosen);
    if (first < 0) return;
    const end = lines.findLastIndex((one) => one.item === chosen || one.about === chosen);
    // The heading of the group comes along.
    const top = first > 0 && !lines[first - 1]!.item && !lines[first - 1]!.about ? first - 1 : first;
    if (top < offset) offset = first <= 3 ? 0 : top;
    else if (end >= offset + box.height) offset = Math.min(top, end - box.height + 1);
  }

  function draw() {
    if (renderer.isDestroyed) return;
    offset = Math.max(0, Math.min(offset, last()));
    const height = Math.max(0, box.height);
    while (rows.length > height) rows.pop()!.destroy();
    while (rows.length < height) {
      const at = rows.length;
      const row = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none", selectable: false });
      row.onMouseDown = (event) => {
        const one = lines[offset + at];
        if (one?.click) { event.stopPropagation(); one.click(); }
        else if (one?.item !== undefined && events.choose) { event.stopPropagation(); events.choose(one.item); }
      };
      box.add(row);
      rows.push(row);
    }
    const more = lines.length > height;
    const thumb = Math.max(1, Math.round((height * height) / Math.max(1, lines.length)));
    const from = last() ? Math.round((offset / last()) * (height - thumb)) : 0;
    rows.forEach((row, at) => {
      const one = lines[offset + at] ?? BLANK;
      const lit = one.item !== undefined && one.item === chosen;
      const right = clip(one.right ?? [], inner());
      const left = clip(one.spans, inner() - (right.length ? widthOf(right) + 1 : 0));
      const gap = Math.max(0, inner() - widthOf(left) - widthOf(right));
      const chunks: TextChunk[] = [fg(theme.accent)(lit ? "▌ " : "  ")];
      for (const { text, tone = "text", bold: strong } of [...left, { text: " ".repeat(gap) }, ...right] as Span[]) {
        const chunk = fg(tones[lit && tone === "strong" ? "accent" : tone])(text);
        chunks.push(strong ? bold(chunk) : chunk);
      }
      chunks.push(fg(theme.border)(more ? (at >= from && at < from + thumb ? "█" : " ") : " "));
      row.content = new StyledText(chunks);
      row.bg = lit ? theme.surfaceHigh : theme.surface;
    });
  }

  box.onSizeChange = () => queueMicrotask(() => { if (!renderer.isDestroyed && !box.isDestroyed) events.resized(); });
  box.onMouseScroll = (event) => {
    const direction = (event as { scroll?: { direction?: string } }).scroll?.direction;
    if (direction !== "up" && direction !== "down") return;
    event.stopPropagation();
    offset += direction === "up" ? -3 : 3;
    draw();
  };
  return {
    box,
    width: inner,
    set: (next, item) => {
      lines = next;
      chosen = item;
      // Only a new choice, a new size or a new length moves the page: a click on a button does not.
      const mark = `${item}/${box.height}/${lines.length}`;
      if (item === undefined && seen !== mark) offset = 0;
      if (seen !== mark) reveal();
      seen = mark;
      draw();
    },
    scroll: (step) => { offset += step; draw(); },
    page: (direction) => { offset += direction * Math.max(1, box.height - 2); draw(); },
  };
}
