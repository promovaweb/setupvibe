/**
 * Model of the Bundles tab of the Inventory (spec 0051): the size of each
 * cell of the bento, how the rows close, the main action of a bundle and the
 * icon of each icon key of shared/bundles.json.
 *
 * Sizes: a bundle with something left (partial) or to fix (attention) takes a
 * large cell, four columns by one row, with the list of what is missing; the
 * others take a wide cell, two columns by one row, with the description, the
 * meter, the state and the action. The grid has an even number of columns
 * from 36rem (4, 6 or 8) and one on a phone. Every cell is one row high, so
 * the dense flow leaves no hole inside the grid; bundleSizes places the cells
 * as the grid will and, in every row that stays open, widens the last cell of
 * that row by the missing columns (AC-016).
 */
import { Braces, Container, FileCode, FileText, Gem, Hexagon, Network, Rocket, Cog, ShieldCheck, Sparkles, Terminal, Gauge, type LucideIcon } from "lucide-react";
import type { Bundle } from "../../lib/types.ts";

export type BundleCellSize = "large" | "wide" | "small";

/** Grid cells (columns × rows) of each size. */
export const UNITS: Record<BundleCellSize, number> = { large: 4, wide: 2, small: 1 };

export interface BundleCell {
  id: string;
  size: BundleCellSize;
  /** Columns added to a wide cell to close the last row. */
  extra?: number;
}

/** The cells of the bento for a number of columns. */
export function bundleSizes(bundles: readonly Bundle[], columns: number): BundleCell[] {
  const cells: BundleCell[] = bundles.map((bundle) => ({ id: bundle.id, size: bundle.state === "partial" || bundle.state === "attention" ? "large" : "wide" }));
  if (columns < 2) return cells;
  // Place the cells as `grid-auto-flow: row dense` does: each one in the first row, from the top, with room for it.
  const rows: boolean[][] = [];
  const placed: Array<{ row: number; col: number; width: number }> = [];
  for (const cell of cells) {
    const width = Math.min(columns, UNITS[cell.size]);
    for (let row = 0; ; row += 1) {
      rows[row] ??= Array.from({ length: columns }, () => false);
      const line = rows[row]!;
      const col = line.findIndex((_, at) => at + width <= columns && line.slice(at, at + width).every((used) => !used));
      if (col < 0) continue;
      for (let at = col; at < col + width; at += 1) line[at] = true;
      placed.push({ row, col, width });
      break;
    }
  }
  // In every row left open, the cell that ends the row grows over the free columns at its right. No later
  // cell fitted there (the dense flow would have taken them), so widening it moves nothing else.
  rows.forEach((line, row) => {
    const free = line.length - 1 - line.lastIndexOf(true);
    if (!free) return;
    const end = placed.reduce((best, spot, index) => (spot.row === row && (best < 0 || spot.col > placed[best]!.col) ? index : best), -1);
    if (end >= 0) cells[end] = { ...cells[end]!, extra: free };
  });
  return cells;
}

/** The main action of a cell: install what is missing, update what is outdated, or see the bundle. */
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

/** Classes of the span of a cell: one column on a phone, its columns from 36rem. */
export function spanOf(cell: BundleCell): string {
  const columns = UNITS[cell.size] + (cell.extra ?? 0);
  return { 2: "@xl:col-span-2", 4: "@xl:col-span-4", 6: "@xl:col-span-6", 8: "@xl:col-span-8" }[columns] ?? "@xl:col-span-2";
}
