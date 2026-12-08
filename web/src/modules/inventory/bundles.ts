/**
 * Model of the Bundles tab of the Inventory (spec 0051, redrawn by spec 0053):
 * the size of each cell of the bento, how the rows close, the main action of
 * a bundle, the tools a cell names and the icon of each icon key of
 * shared/bundles.json.
 *
 * Sizes come from the content of the bundle, never from its state (spec
 * 0053, DEC-002): up to three tools is a small cell (two columns), up to
 * eight a wide one (three columns) and more a large one (four columns); in a
 * grid of four columns the wide cell takes two. The grid has one column on a
 * phone and 4, 6 or 8 from 36rem. Every cell is one row high, so the dense
 * flow leaves no hole inside the grid; bundleSizes places the cells as the
 * grid will and, in every row that stays open, widens the last cell of that
 * row by the missing columns (AC-005).
 */
import { Braces, Container, FileCode, FileText, Gem, Hexagon, Network, Rocket, Cog, ShieldCheck, Sparkles, Terminal, Gauge, type LucideIcon } from "lucide-react";
import type { Bundle } from "../../lib/types.ts";

export type BundleCellSize = "large" | "wide" | "small";

/** Grid columns of each size. */
export const UNITS: Record<BundleCellSize, number> = { large: 4, wide: 3, small: 2 };

export interface BundleCell {
  id: string;
  size: BundleCellSize;
  /** Columns the cell spans in this grid, the columns that close its row included. */
  span: number;
}

/** Size of a cell by the number of tools of the bundle. */
export function sizeOf(bundle: Bundle): BundleCellSize {
  const tools = bundle.items.length;
  return tools <= 3 ? "small" : tools <= 8 ? "wide" : "large";
}

/** Columns of a size in a grid of this many columns: the wide cell takes two of four. */
const widthOf = (size: BundleCellSize, columns: number) => Math.min(columns, size === "wide" && columns === 4 ? 2 : UNITS[size]);

/** The cells of the bento for a number of columns. */
export function bundleSizes(bundles: readonly Bundle[], columns: number): BundleCell[] {
  if (columns < 2) return bundles.map((bundle) => ({ id: bundle.id, size: sizeOf(bundle), span: 1 }));
  const cells: BundleCell[] = bundles.map((bundle) => {
    const size = sizeOf(bundle);
    return { id: bundle.id, size, span: widthOf(size, columns) };
  });
  // Place the cells as `grid-auto-flow: row dense` does: each one in the first row, from the top, with room for it.
  const rows: boolean[][] = [];
  const placed: Array<{ row: number; col: number }> = [];
  for (const cell of cells) {
    const width = cell.span;
    for (let row = 0; ; row += 1) {
      rows[row] ??= Array.from({ length: columns }, () => false);
      const line = rows[row]!;
      const col = line.findIndex((_, at) => at + width <= columns && line.slice(at, at + width).every((used) => !used));
      if (col < 0) continue;
      for (let at = col; at < col + width; at += 1) line[at] = true;
      placed.push({ row, col });
      break;
    }
  }
  // In every row left open, the cell that ends the row grows over the free columns at its right. No later
  // cell fitted there (the dense flow would have taken them), so widening it moves nothing else.
  rows.forEach((line, row) => {
    const free = line.length - 1 - line.lastIndexOf(true);
    if (!free) return;
    const end = placed.reduce((best, spot, index) => (spot.row === row && (best < 0 || spot.col > placed[best]!.col) ? index : best), -1);
    if (end >= 0) cells[end] = { ...cells[end]!, span: cells[end]!.span + free };
  });
  return cells;
}

/** How many tool names a cell shows before "mais N" (spec 0053, DEC-001): three per column it spans, four on a phone. */
export const shownOf = (cell: BundleCell): number => (cell.span <= 1 ? 4 : cell.span * 3);

/** The main action of a cell: install the bundle (what is not installed yet), update what is outdated, or see the bundle. */
export function primaryOf(bundle: Bundle): "install" | "update" | "view" {
  if (bundle.missing.length) return "install";
  if (bundle.outdated.length) return "update";
  return "view";
}

/** Icon of each icon key of shared/bundles.json (BUNDLE_ICONS). */
export const BUNDLE_ICON_COMPONENTS: Record<string, LucideIcon> = {
  terminal: Terminal,
  php: Braces,
  node: Hexagon,
  python: FileCode,
  go: Gauge,
  rust: Cog,
  ruby: Gem,
  ai: Sparkles,
  docker: Container,
  network: Network,
  security: ShieldCheck,
  documents: FileText,
  promovaweb: Rocket,
};

/** Classes of the span of a cell: one column on a phone, its columns from 36rem. Written whole, so Tailwind keeps them. */
const SPANS: Record<number, string> = { 2: "@xl:col-span-2", 3: "@xl:col-span-3", 4: "@xl:col-span-4", 5: "@xl:col-span-5", 6: "@xl:col-span-6", 7: "@xl:col-span-7", 8: "@xl:col-span-8" };
export function spanOf(cell: BundleCell): string {
  return SPANS[cell.span] ?? "";
}
