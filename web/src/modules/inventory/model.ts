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

/** An action over items: the commands install, update and remove. */
export type Verb = "install" | "update" | "remove";
export const VERBS: readonly Verb[] = ["install", "update", "remove"];
const ALLOWS: Record<Verb, (item: InventoryItem) => boolean> = { install: canInstall, update: canUpdate, remove: canRemove };
/** True when the status of the item allows the action (the same rule as actionsFor of shared/tui/model.ts). */
export const allows = (verb: Verb, item: InventoryItem) => ALLOWS[verb](item);

/** The action a row offers as its button (spec 0042, FR-004): install, else update, else remove; none for system, init, graphical and unavailable. */
export const primaryAction = (item: InventoryItem): Verb | undefined => VERBS.find((verb) => allows(verb, item));

/** Installed over total of a category, as the TUI counts it. */
export const installedOf = (category: InventoryCategory) => `${category.counts.installed}/${category.items.length}`;

/** Order of the legend: the five statuses it always explains, then the others when an item has them. */
export const LEGEND_ALWAYS = ["installed", "outdated", "failed", "available", "other"] as const;
export const LEGEND_SOMETIMES = ["gui", "system", "init", "unavailable"] as const;

/** Statuses of the legend for these items, each with how many items have it. */
export function legendOf(items: readonly InventoryItem[]): Array<{ status: string; count: number }> {
  const count = (status: string) => items.filter((item) => item.status === status).length;
  return [...LEGEND_ALWAYS.map((status) => ({ status, count: count(status) })), ...LEGEND_SOMETIMES.map((status) => ({ status, count: count(status) })).filter((entry) => entry.count > 0)];
}

/** Install method of an item as the API names it ("mise node", "native"): the first word is the method, explained by `method.<id>`. */
export const methodOf = (method: string) => method.split(" ")[0] ?? method;

/** Text key that says why a filter shows nothing (spec 0042, FR-007). */
export const emptyKey = (filter: Filter) => `empty.${filter}`;

/** A figure of the strip at the top of the Inventory (spec 0053, FR-004). */
export interface StripEntry {
  key: "installed" | "outdated" | "failed" | "available" | "other" | "bundles";
  value: number;
  /** The status filter the figure opens; null opens the Bundles tab. */
  status: Filter | null;
}

/**
 * The figures of the strip, in this order (spec 0053, DEC-003): installed,
 * outdated, failed, available, other manager and, when the edition has
 * bundles, how many bundles. The rare statuses (graphical, of the system, of
 * the init, unavailable) stay in the explanation of the statuses.
 */
export function stripOf(items: readonly InventoryItem[], bundles?: number): StripEntry[] {
  const count = (status: string) => items.filter((item) => item.status === status).length;
  const entries: StripEntry[] = [
    { key: "installed", value: count("installed"), status: "installed" },
    { key: "outdated", value: count("outdated"), status: "problems" },
    { key: "failed", value: count("failed"), status: "problems" },
    { key: "available", value: count("available"), status: "actionable" },
    { key: "other", value: count("other"), status: "actionable" },
  ];
  return bundles ? [...entries, { key: "bundles", value: bundles, status: null }] : entries;
}
