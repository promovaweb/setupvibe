/**
 * Rules of the Inventory shared by its components (spec 0034, FR-001): the
 * same filters as the TUI (`shared/tui/screens.ts`), the tone of each status
 * and which action each status allows.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import type { InventoryCategory, InventoryItem } from "../../lib/types.ts";

export const FILTERS = ["all", "actionable", "installed", "problems"] as const;
export type Filter = (typeof FILTERS)[number];
export const isFilter = (value: string | null): value is Filter => FILTERS.includes(value as Filter);

/** An item the commands accept here: not unavailable, not of the system, not of the init. */
export const markable = (item: InventoryItem) => !["unavailable", "system", "init"].includes(item.status);

/** actionable = can be installed or fixed here; problems = failed or outdated. */
export function passes(item: InventoryItem, filter: Filter): boolean {
  if (filter === "actionable") return markable(item) && item.status !== "installed";
  if (filter === "installed") return item.status === "installed";
  if (filter === "problems") return item.status === "failed" || item.status === "outdated";
  return true;
}

const TONES: Record<string, Tone> = { installed: "ok", outdated: "warn", failed: "error" };
export const toneOf = (status: string): Tone => TONES[status] ?? "off";

export const canInstall = (item: InventoryItem) => ["available", "failed", "other"].includes(item.status);
export const canUpdate = (item: InventoryItem) => item.status === "outdated";
export const canRemove = (item: InventoryItem) => ["installed", "outdated", "failed"].includes(item.status);

/** Installed over total of a category, as the TUI counts it. */
export const installedOf = (category: InventoryCategory) => `${category.counts.installed}/${category.items.length}`;
