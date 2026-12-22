/**
 * Install bundles of the Inventory (spec 0051): the catalog against the
 * edition inventories, the bundles of each edition and the state of a bundle.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { describe, expect, test } from "bun:test";
import schema from "../bundles.schema.json";
import { edition, type EditionId } from "../core/app/edition";
import type { Inventory } from "../inventory";
import { BUNDLE_EDITIONS, BUNDLE_ICONS, BUNDLES, bundleProblems, bundlesFor, bundleView, installTargets, type Bundle, type BundleCatalog, type BundleRow } from "../bundles";
import { icon, resetIcons } from "../tui/icons";

const inventories = Object.fromEntries(BUNDLE_EDITIONS.map((id) => [id, edition(id).inventory as Inventory])) as Record<EditionId, Inventory>;
const clone = (): BundleCatalog => JSON.parse(JSON.stringify(BUNDLES));

describe("catalog", () => {
  // SPECSFY: SPEC-0051 AC-001 US-003 FR-001 NFR-001
  test("AC-001: the catalog is valid and every broken rule names the bundle", () => {
    expect(bundleProblems(BUNDLES, inventories)).toEqual([]);
    expect(BUNDLES.bundles.map((b) => b.id)).toEqual(["base", "laravel-php", "laravel-go", "laravel-rust", "javascript", "astro-sites", "python", "go", "rust", "ruby", "ai", "devops", "network", "security", "documents", "promovaweb"]);

    const unknown = clone();
    unknown.bundles[1]!.items.push("no-such-item");
    expect(bundleProblems(unknown, inventories)).toContain("bundle laravel-php: unknown item no-such-item");

    const empty = clone();
    empty.bundles.find((b) => b.id === "go")!.items = [];
    expect(bundleProblems(empty, inventories)).toContain("bundle go: no item");

    const repeated = clone();
    repeated.bundles[2]!.id = "base";
    expect(bundleProblems(repeated, inventories)).toContain("bundle base: repeated id");

    // A bundle that lists an edition without any of its items is empty there.
    const hollow = clone();
    hollow.bundles.find((b) => b.id === "security")!.editions.push("macos");
    expect(bundleProblems(hollow, inventories)).toContain("bundle security: no item in the macos edition");
  });

  // SPECSFY: SPEC-0051 AC-024 FR-001 NFR-003
  test("AC-024: the schema and the code accept the same editions and icons, each icon drawn by the TUI", () => {
    expect(schema.$defs.bundle.properties.editions.items.enum).toEqual([...BUNDLE_EDITIONS]);
    expect(schema.$defs.bundle.properties.icon.enum).toEqual([...BUNDLE_ICONS]);
    expect(schema.$defs.bundle.properties.id.pattern).toBe("^[a-z][a-z0-9-]{1,31}$");
    expect(Object.keys(schema.$defs.bundle.properties).sort()).toEqual(["aliases", "description", "details", "editionDetails", "editions", "icon", "id", "items", "name"]);
    expect(BUNDLES.$schema).toBe("./bundles.schema.json");
    const before = process.env.SETUPVIBE_ICONS;
    for (const value of ["1", "0"]) {
      process.env.SETUPVIBE_ICONS = value;
      resetIcons();
      for (const key of BUNDLE_ICONS) expect(icon(key)).not.toBe("");
      expect(icon("bundles")).not.toBe("");
    }
    if (before === undefined) delete process.env.SETUPVIBE_ICONS;
    else process.env.SETUPVIBE_ICONS = before;
    resetIcons();
  });
});

describe("bundles of an edition", () => {
  // SPECSFY: SPEC-0051 AC-002 US-001 FR-001 FR-002
  test("AC-002: each edition keeps only its items and drops a bundle without any", () => {
    const omarchy = bundlesFor("omarchy", inventories.omarchy);
    expect(omarchy.find((b) => b.id === "laravel-php")?.items).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm", "carbon"]);
    for (const id of ["go", "rust", "python", "security"]) expect(omarchy.some((b) => b.id === id)).toBe(false);
    expect(bundlesFor("linux", inventories.linux).find((b) => b.id === "laravel-php")?.items).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm", "carbon"]);
    expect(bundlesFor("server", inventories.server).some((b) => b.id === "laravel-php")).toBe(false);
    expect(bundlesFor("remote", inventories.remote).some((b) => b.id === "promovaweb")).toBe(true);
    expect(bundlesFor("windows", edition("windows").inventory as Inventory)).toEqual([]);
    expect(bundlesFor("wsl", edition("wsl").inventory as Inventory)).toEqual([]);
  });
});

describe("state", () => {
  const bundle: Bundle = { id: "trio", name: { "pt-BR": "Trio", en: "Trio" }, description: { "pt-BR": "Três", en: "Three" }, icon: "terminal", editions: ["linux"], items: ["a", "b", "c"] };
  const rows = (...statuses: string[]): BundleRow[] => statuses.map((status, i) => ({ id: "abc"[i]!, name: "abc"[i]!, status, version: "1" }));

  // SPECSFY: SPEC-0051 AC-003 US-001 FR-002
  test("AC-003: the state follows the items", () => {
    const cases: Array<[string[], string, number, number]> = [
      [["installed", "installed", "system"], "complete", 3, 3],
      [["installed", "available", "other"], "partial", 1, 3],
      [["available", "available", "gui"], "missing", 0, 2],
      [["installed", "outdated", "available"], "attention", 1, 3],
      [["unavailable", "gui", "init"], "unavailable", 0, 0],
    ];
    for (const [statuses, state, done, total] of cases) {
      const view = bundleView(bundle, rows(...statuses));
      expect([view.state as string, view.done, view.total]).toEqual([state, done, total]);
    }
    const partial = bundleView(bundle, rows("failed", "available", "installed"), "pt-BR");
    expect(partial.missing).toEqual(["a", "b"]);
    expect(partial.failed).toEqual(["a"]);
    expect(partial.state).toBe("attention");
    expect(partial.name).toBe("Trio");
    expect(installTargets(partial, ["b"])).toEqual(["a"]);
    // The listed but uncounted items stay in the view.
    expect(bundleView(bundle, rows("available", "gui", "installed")).items.map((i) => [i.id, i.counted])).toEqual([["a", true], ["b", false], ["c", true]]);
  });
});
