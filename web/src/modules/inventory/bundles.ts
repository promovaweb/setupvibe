/**
 * Model of the Bundles tab of the Inventory (spec 0051, redrawn as a uniform
 * 1/2/3-column card grid with a dedicated `/inventory/kit-<id>` page by spec
 * 0058): kit route helper, main action, status filter and
 * the distinct Lucide icon of each key of shared/bundles.json.
 */
import type { LucideIcon } from "lucide-react";
import { conceptIcon } from "../../lib/icons.ts";
import type { Bundle, BundleItem } from "../../lib/types.ts";
import type { Filter } from "./model.ts";

/** Canonical route of a kit page, one level below /inventory (spec 0058, DEC-002). */
export function kitHref(id: string): string {
  return `/inventory/kit-${encodeURIComponent(id)}`;
}

/** The main action of a card: install the bundle, update outdated items, or view details. */
export function primaryOf(bundle: Bundle): "install" | "update" | "view" {
  if (bundle.missing.length) return "install";
  if (bundle.outdated.length) return "update";
  return "view";
}

/** Whether a bundle tool matches a status filter on the kit page. */
export function bundleItemPasses(item: BundleItem, filter: Filter): boolean {
  if (filter === "all") return true;
  if (filter === "installed") return item.status === "installed" || item.status === "system";
  if (filter === "actionable") return item.status === "available" || item.status === "other";
  return item.status === "outdated" || item.status === "failed";
}

/** Distinct Lucide icon of each icon key of shared/bundles.json (BUNDLE_ICONS), via central map (spec 0071). */
export const BUNDLE_ICON_COMPONENTS: Record<string, LucideIcon> = {
  terminal: conceptIcon("terminal"),
  php: conceptIcon("php"),
  node: conceptIcon("node"),
  python: conceptIcon("python"),
  go: conceptIcon("go"),
  rust: conceptIcon("rust"),
  ruby: conceptIcon("ruby"),
  ai: conceptIcon("sparkles"),
  docker: conceptIcon("docker"),
  network: conceptIcon("network"),
  security: conceptIcon("security"),
  documents: conceptIcon("documents"),
  promovaweb: conceptIcon("promovaweb"),
};
