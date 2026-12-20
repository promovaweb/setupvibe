/**
 * Install bundles of the Inventory (spec 0051).
 *
 * A bundle is a named, ordered group of items that already exist in the
 * inventory (Base, Laravel, Go, AI...). It is data, kept in
 * `shared/bundles.json` and described by `shared/bundles.schema.json`; it
 * has no install path of its own: installing a bundle installs the items it
 * still misses through the inventory `install` command, which keeps
 * resolving the requirements between items.
 *
 * | Export | Use |
 * | --- | --- |
 * | `BUNDLES` | the catalog as stored |
 * | `BUNDLE_EDITIONS`, `BUNDLE_ICONS` | the accepted editions and icon keys (the same lists as the schema) |
 * | `bundleProblems(catalog, inventories)` | what is wrong in a catalog: unknown item, empty bundle, repeated id |
 * | `bundlesFor(edition, inventory)` | the bundles of one edition, each with only the items the edition has |
 * | `bundleView(bundle, rows, language)` | progress and state of a bundle on this machine, from the Inventory rows |
 * | `installTargets(view, exclude)` | the items `bundle install` installs: the missing ones, minus the excluded |
 *
 * The status of each item comes from the Inventory model (`inventoryModel`),
 * so the bundle shows the same status as the item list. Items that cannot be
 * installed here (unavailable on this system, graphical on a headless
 * machine, done by init) are listed but do not count in the total.
 */
import type { EditionId } from "./core/app/edition.ts";
import type { Inventory, Localized } from "./inventory.ts";
import catalog from "./bundles.json" with { type: "json" };

/** Editions that offer bundles: the ones with the inventory install command. */
export const BUNDLE_EDITIONS = ["linux", "remote", "macos", "omarchy", "server"] as const;
export type BundleEdition = (typeof BUNDLE_EDITIONS)[number];

/** Icon keys a bundle may use; the TUI draws them with icons.ts and the web with lucide. */
export const BUNDLE_ICONS = ["terminal", "php", "node", "python", "go", "rust", "ruby", "ai", "docker", "network", "security", "documents", "promovaweb"] as const;
export type BundleIcon = (typeof BUNDLE_ICONS)[number];

export const BUNDLE_DETAIL_KEYS = ["purpose", "whatItDoes", "audience", "included", "configures", "firstSteps"] as const;
export type BundleDetailKey = (typeof BUNDLE_DETAIL_KEYS)[number];

export type BundleDetails = Record<BundleDetailKey, Localized>;
export type BundleDetailsText = Record<BundleDetailKey, string>;

export interface Bundle {
  id: string;
  aliases?: string[];
  name: Localized;
  description: Localized;
  details?: BundleDetails;
  editionDetails?: Partial<Record<BundleEdition, BundleDetails>>;
  icon: BundleIcon;
  editions: BundleEdition[];
  items: string[];
}

export interface BundleCatalog {
  $schema?: string;
  schemaVersion: 1;
  bundles: Bundle[];
}

/** The catalog of `shared/bundles.json`. */
export const BUNDLES = catalog as unknown as BundleCatalog;

const ID = /^[a-z][a-z0-9-]{1,31}$/;

/** Resolves a bundle id or legacy alias (such as `laravel` -> `laravel-php`) to its canonical id. */
export function resolveBundleId(id: string | undefined, source: BundleCatalog = BUNDLES): string | undefined {
  if (!id) return id;
  const direct = source.bundles.find((bundle) => bundle.id === id);
  if (direct) return direct.id;
  const aliased = source.bundles.find((bundle) => bundle.aliases?.includes(id));
  return aliased ? aliased.id : id;
}

/** True when the edition offers bundles. */
export function hasBundles(edition: EditionId): edition is BundleEdition {
  return (BUNDLE_EDITIONS as readonly string[]).includes(edition);
}

/**
 * Problems of a catalog against the edition inventories: a repeated or
 * malformed id, a missing name, description or icon, an edition outside
 * BUNDLE_EDITIONS, a repeated item, an item that no inventory of its
 * editions has, and a bundle left without items in one of its editions.
 * An empty list means the catalog is valid.
 */
export function bundleProblems(source: BundleCatalog, inventories: Partial<Record<EditionId, Inventory>>): string[] {
  const out: string[] = [];
  if (source.schemaVersion !== 1) out.push("schemaVersion must be 1");
  if (!Array.isArray(source.bundles) || !source.bundles.length) return [...out, "bundles must hold at least one bundle"];
  const seen = new Set<string>();
  const seenAliases = new Set<string>();
  for (const bundle of source.bundles) {
    const where = `bundle ${bundle.id}`;
    if (!ID.test(bundle.id ?? "")) out.push(`${where}: id must match ${ID.source}`);
    if (seen.has(bundle.id)) out.push(`${where}: repeated id`);
    seen.add(bundle.id);
    if (bundle.aliases !== undefined) {
      if (!Array.isArray(bundle.aliases)) {
        out.push(`${where}: aliases must be an array`);
      } else {
        for (const alias of bundle.aliases) {
          if (!ID.test(alias)) out.push(`${where}: alias ${alias} must match ${ID.source}`);
          if (alias === bundle.id || seen.has(alias) || seenAliases.has(alias)) out.push(`${where}: repeated alias ${alias}`);
          seenAliases.add(alias);
        }
      }
    }
    for (const field of ["name", "description"] as const) {
      if (!bundle[field]?.["pt-BR"]?.trim() || !bundle[field]?.en?.trim()) out.push(`${where}: ${field} needs pt-BR and en`);
    }
    if (!bundle.details) {
      out.push(`${where}: details is required`);
    } else {
      for (const key of BUNDLE_DETAIL_KEYS) {
        if (!bundle.details[key]?.["pt-BR"]?.trim() || !bundle.details[key]?.en?.trim()) {
          out.push(`${where}: details.${key} needs pt-BR and en`);
        }
      }
    }
    if (bundle.editionDetails !== undefined) {
      if (!bundle.editionDetails || typeof bundle.editionDetails !== "object" || Array.isArray(bundle.editionDetails)) {
        out.push(`${where}: editionDetails must be an object`);
      } else {
        for (const [ed, edDetails] of Object.entries(bundle.editionDetails)) {
          if (!(BUNDLE_EDITIONS as readonly string[]).includes(ed)) {
            out.push(`${where}: editionDetails.${ed} is not a bundle edition`);
            continue;
          }
          if (!bundle.editions?.includes(ed as BundleEdition)) {
            out.push(`${where}: editionDetails.${ed} is not in bundle editions`);
          }
          if (!edDetails || typeof edDetails !== "object" || Array.isArray(edDetails)) {
            out.push(`${where}: editionDetails.${ed} must be an object`);
            continue;
          }
          for (const key of BUNDLE_DETAIL_KEYS) {
            if (!edDetails[key]?.["pt-BR"]?.trim() || !edDetails[key]?.en?.trim()) {
              out.push(`${where}: editionDetails.${ed}.${key} needs pt-BR and en`);
            }
          }
        }
      }
    }
    if (!(BUNDLE_ICONS as readonly string[]).includes(bundle.icon)) out.push(`${where}: unknown icon ${bundle.icon}`);
    if (!bundle.editions?.length) out.push(`${where}: no edition`);
    if (!bundle.items?.length) out.push(`${where}: no item`);
    if (new Set(bundle.items).size !== bundle.items?.length) out.push(`${where}: repeated item`);
    for (const edition of bundle.editions ?? []) {
      if (!(BUNDLE_EDITIONS as readonly string[]).includes(edition)) {
        out.push(`${where}: edition ${edition} does not offer bundles`);
        continue;
      }
      const inventory = inventories[edition];
      if (!inventory) continue;
      const ids = new Set(inventory.items.map((item) => item.id));
      if (!bundle.items.some((id) => ids.has(id))) out.push(`${where}: no item in the ${edition} edition`);
    }
    // Every item must exist in at least one inventory of the bundle's editions: a typo is caught even when another edition hides it.
    const known = new Set((bundle.editions ?? []).flatMap((edition) => inventories[edition]?.items.map((item) => item.id) ?? []));
    if (known.size) for (const id of bundle.items ?? []) if (!known.has(id)) out.push(`${where}: unknown item ${id}`);
  }
  return out;
}

/**
 * Bundles of one edition: the bundles that list the edition, each keeping
 * only the items its inventory has, in the catalog order. A bundle with no
 * item left is dropped.
 */
export function bundlesFor(edition: EditionId, inventory: Inventory, source: BundleCatalog = BUNDLES): Bundle[] {
  if (!hasBundles(edition)) return [];
  const ids = new Set(inventory.items.map((item) => item.id));
  return source.bundles
    .filter((bundle) => bundle.editions.includes(edition))
    .map((bundle) => {
      const details = bundle.editionDetails?.[edition] ?? bundle.details;
      return {
        ...bundle,
        ...(details ? { details } : {}),
        items: bundle.items.filter((id) => ids.has(id)),
      };
    })
    .filter((bundle) => bundle.items.length > 0);
}

/** State of a bundle on this machine. */
export type BundleState = "complete" | "partial" | "missing" | "attention" | "unavailable";

/** The fields of an Inventory row a bundle needs (InventoryRow of the TUI model, or the API item). */
export interface BundleRow {
  id: string;
  name: string;
  status: string;
  version: string;
  method?: string;
  installed?: string;
}

export interface BundleItemView extends BundleRow {
  /** False for items that cannot be installed here; they stay listed but out of the total. */
  counted: boolean;
}

export interface BundleView {
  id: string;
  name: string;
  description: string;
  details?: BundleDetailsText;
  icon: BundleIcon;
  items: BundleItemView[];
  /** Items that count: the ones SetupVibe can install or keeps here. */
  total: number;
  /** Counted items already in place: installed by SetupVibe or part of the system. */
  done: number;
  /** Items install would install now: available, other manager or failed. */
  missing: string[];
  /** Selected items whose pinned version changed (update reaches them). */
  outdated: string[];
  /** Items whose last install failed its check. */
  failed: string[];
  state: BundleState;
}

/** Statuses that count in the total of a bundle. */
const COUNTED = new Set(["installed", "system", "outdated", "failed", "available", "other"]);
const DONE = new Set(["installed", "system"]);
const MISSING = new Set(["available", "other", "failed"]);

/**
 * Progress and state of a bundle from the Inventory rows of this machine.
 * An item without a row (not in this inventory) is skipped.
 */
export function bundleView(bundle: Bundle, rows: readonly BundleRow[], language: "pt-BR" | "en" = "en", edition?: BundleEdition): BundleView {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const items: BundleItemView[] = bundle.items.flatMap((id) => {
    const row = byId.get(id);
    return row ? [{ ...row, counted: COUNTED.has(row.status) }] : [];
  });
  const counted = items.filter((item) => item.counted);
  const done = counted.filter((item) => DONE.has(item.status)).length;
  const missing = counted.filter((item) => MISSING.has(item.status)).map((item) => item.id);
  const outdated = counted.filter((item) => item.status === "outdated").map((item) => item.id);
  const failed = counted.filter((item) => item.status === "failed").map((item) => item.id);
  const state: BundleState = !counted.length ? "unavailable"
    : failed.length || outdated.length ? "attention"
      : done === counted.length ? "complete"
        : done === 0 ? "missing" : "partial";
  const resolvedDetails = (edition ? bundle.editionDetails?.[edition] : undefined) ?? bundle.details;
  const details = resolvedDetails
    ? (Object.fromEntries(BUNDLE_DETAIL_KEYS.map((key) => [key, resolvedDetails[key][language]])) as BundleDetailsText)
    : undefined;
  return {
    id: bundle.id,
    name: bundle.name[language],
    description: bundle.description[language],
    ...(details ? { details } : {}),
    icon: bundle.icon,
    items,
    total: counted.length,
    done,
    missing,
    outdated,
    failed,
    state,
  };
}

/** Items `bundle install` installs: the missing ones, in bundle order, minus the excluded ids. */
export function installTargets(view: BundleView, exclude: readonly string[] = []): string[] {
  return view.missing.filter((id) => !exclude.includes(id));
}
