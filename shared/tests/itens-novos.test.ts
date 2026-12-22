/**
 * Spec 0086: fifteen new catalog items, PHP extensions and the astro-sites kit.
 *
 * Offline unit tests verifying inventory entries, install plans, Omarchy PATH
 * links, updated kits, PHP extensions and documentation pages.
 */
import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import development from "../../linux/inventory.json";
import omarchy from "../../omarchy/inventory.json";
import server from "../../server/inventory.json";
import bundlesData from "../bundles.json";
import { resolveInstall, type Inventory, type Item } from "../inventory";
import { itemSteps, omarchyPathSteps } from "../install/methods";

const ROOT = join(import.meta.dir, "..", "..");
const devInv = development as Inventory;
const omarchyInv = omarchy as Inventory;
const serverInv = server as Inventory;

const NEW_ITEMS = [
  "n8n-cli",
  "yazi",
  "lazydb",
  "revdiff",
  "diskwatch",
  "syswatch",
  "swaptop",
  "shellcheck",
  "markdownlint-cli",
  "pipx",
  "astro",
  "carbon",
  "socat",
  "cloudflare-cli",
  "muse",
] as const;

const SERVER_NEW_ITEMS = [
  "n8n-cli",
  "yazi",
  "lazydb",
  "revdiff",
  "diskwatch",
  "syswatch",
  "swaptop",
  "shellcheck",
  "markdownlint-cli",
  "pipx",
  "socat",
  "cloudflare-cli",
] as const;

const HOME = "/home/tester";
const debianDistro = { distro: "debian", codename: "trixie" };

function findItem(inv: Inventory, id: string): Item {
  const found = inv.items.find((i) => i.id === id);
  expect(found, `missing item ${id} in ${inv.edition}`).toBeDefined();
  return found!;
}

describe("SPEC-0086: AC-001 New catalog items", () => {
  // SPECSFY: SPEC-0086 AC-001 US-001 FR-001 NFR-001
  test("all 15 items exist in linux and omarchy inventories with required fields and valid install entries", () => {
    for (const id of NEW_ITEMS) {
      for (const inv of [devInv, omarchyInv]) {
        const item = findItem(inv, id);
        expect(item.name.length, `${inv.edition}:${id} name`).toBeGreaterThan(0);
        expect(item.description["pt-BR"].length, `${inv.edition}:${id} desc pt-BR`).toBeGreaterThan(0);
        expect(item.description.en.length, `${inv.edition}:${id} desc en`).toBeGreaterThan(0);
        expect(item.details["pt-BR"].length, `${inv.edition}:${id} details pt-BR`).toBeGreaterThan(0);
        expect(item.details.en.length, `${inv.edition}:${id} details en`).toBeGreaterThan(0);
        expect(item.homepage.startsWith("https://"), `${inv.edition}:${id} homepage`).toBe(true);
        expect(item.version.length, `${inv.edition}:${id} version`).toBeGreaterThan(0);
        expect(item.default, `${inv.edition}:${id} default`).toBe(false);
        expect(item.verify.command.length, `${inv.edition}:${id} verify`).toBeGreaterThan(0);

        for (const system of inv.systems) {
          const entry = resolveInstall(item, system);
          expect(entry, `${inv.edition}:${id} on ${system}`).toBeDefined();
          if (entry!.method === "unsupported") {
            expect(entry!.reason, `${inv.edition}:${id} unsupported reason on ${system}`).toBeTruthy();
          }
        }
      }
    }
  });

  // SPECSFY: SPEC-0086 AC-001 US-001 FR-001 NFR-001
  test("terminal and infrastructure items exist in server inventory with matching versions", () => {
    for (const id of SERVER_NEW_ITEMS) {
      const srvItem = findItem(serverInv, id);
      const devItem = findItem(devInv, id);
      expect(srvItem.version, `server:${id} version`).toBe(devItem.version);
      for (const system of serverInv.systems) {
        const entry = resolveInstall(srvItem, system);
        expect(entry, `server:${id} on ${system}`).toBeDefined();
        expect(entry!.method, `server:${id} installable on ${system}`).not.toBe("unsupported");
      }
    }
  });

  // SPECSFY: SPEC-0086 AC-001 US-001 FR-001 NFR-001
  test("every new item generates install steps on Debian and Omarchy without throwing", () => {
    for (const id of NEW_ITEMS) {
      const devSteps = itemSteps(findItem(devInv, id), "debian", {
        arch: "x64",
        inventory: devInv,
        distro: debianDistro,
        home: HOME,
      });
      expect(devSteps.length, `debian steps for ${id}`).toBeGreaterThan(0);

      const omItem = findItem(omarchyInv, id);
      const omSteps = itemSteps(omItem, "omarchy", {
        arch: "x64",
        inventory: omarchyInv,
        home: HOME,
        exposePhp: true,
      });
      expect(omSteps.length, `omarchy steps for ${id}`).toBeGreaterThan(0);

      const omEntry = resolveInstall(omItem, "omarchy");
      if (omEntry?.method === "mise") {
        const linkSteps = omarchyPathSteps(omItem, "omarchy", { home: HOME, exposePhp: true });
        expect(linkSteps.length, `omarchy PATH link step for mise item ${id}`).toBeGreaterThan(0);
      }
    }
  });

  // SPECSFY: SPEC-0086 AC-001 US-001 FR-001 NFR-001
  test("carbon requires composer and uses the composer method", () => {
    const carbon = findItem(devInv, "carbon");
    expect(carbon.requires).toEqual(["composer"]);
    expect(resolveInstall(carbon, "debian")?.method).toBe("composer");
    expect(resolveInstall(carbon, "debian")?.package).toBe("nesbot/carbon");
    expect(resolveInstall(carbon, "windows")?.method).toBe("unsupported");
  });

  // SPECSFY: SPEC-0086 AC-001 US-001 FR-001 NFR-001
  test("muse downloads the Meta launcher to ~/.local/bin/muse without running interactive login", () => {
    const muse = findItem(devInv, "muse");
    const entry = resolveInstall(muse, "debian");
    expect(entry?.method).toBe("installer");
    expect(entry?.url).toBe("https://api.meta.ai/muse-launcher.sh");
    expect(entry?.path).toBe("~/.local/bin/muse");
    expect(entry?.checksum).toBe("none-official");
    const steps = itemSteps(muse, "debian", { arch: "x64", inventory: devInv, distro: debianDistro, home: HOME });
    expect(steps).toHaveLength(1);
    expect(steps[0]!.description).toContain("https://api.meta.ai/muse-launcher.sh");
    expect(steps[0]!.actionDescription).toContain("no login");
    expect(muse.details["pt-BR"]).toContain("Meta");
    expect(muse.details.en).toContain("Meta");
  });
});

describe("SPEC-0086: AC-002 Astro Sites kit and updated kits", () => {
  const byId = new Map(bundlesData.bundles.map((b) => [b.id, b]));

  // SPECSFY: SPEC-0086 AC-002 US-002 FR-002 NFR-001
  test("astro-sites kit has the five required items in pt-BR and en without astrofy or pagespeedfy", () => {
    const kit = byId.get("astro-sites");
    expect(kit).toBeDefined();
    expect(kit!.items).toEqual(["node", "pnpm", "astro", "cloudflare-cli", "playwright-chromium"]);
    expect(kit!.items).not.toContain("astrofy");
    expect(kit!.items).not.toContain("pagespeedfy");
    expect(kit!.name["pt-BR"].length).toBeGreaterThan(0);
    expect(kit!.name.en.length).toBeGreaterThan(0);
    expect(kit!.description["pt-BR"].length).toBeGreaterThan(0);
    expect(kit!.description.en.length).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0086 AC-002 US-001 FR-003 NFR-001
  test("existing kits include all newly assigned items", () => {
    const expected: Record<string, string[]> = {
      ai: ["n8n-cli", "muse"],
      base: ["yazi", "revdiff", "shellcheck"],
      devops: ["lazydb", "cloudflare-cli"],
      network: ["diskwatch", "syswatch", "swaptop", "socat"],
      documents: ["markdownlint-cli"],
      python: ["pipx"],
      javascript: ["astro"],
      "laravel-php": ["carbon"],
    };
    for (const [kitId, items] of Object.entries(expected)) {
      const kit = byId.get(kitId);
      expect(kit, `kit ${kitId}`).toBeDefined();
      for (const itemId of items) {
        expect(kit!.items, `kit ${kitId} should contain ${itemId}`).toContain(itemId);
      }
    }
  });
});

describe("SPEC-0086: AC-003 PHP extensions", () => {
  // SPECSFY: SPEC-0086 AC-003 US-003 FR-004 NFR-001
  test("php install plan configures pgsql and installs xdebug, redis, mongodb, imagick and yaml", () => {
    const php = findItem(devInv, "php");
    const steps = itemSteps(php, "debian", {
      arch: "x64",
      inventory: devInv,
      distro: debianDistro,
      home: HOME,
    });
    const text = steps
      .map((s) => `${s.id} ${s.description} ${s.actionDescription ?? ""} ${JSON.stringify(s.commands)}`)
      .join("\n");
    for (const ext of ["xdebug", "redis", "mongodb", "imagick", "yaml", "pgsql"]) {
      expect(text.toLowerCase(), `php plan should include ${ext}`).toContain(ext);
    }

    const omPhp = findItem(omarchyInv, "php");
    const omSteps = itemSteps(omPhp, "omarchy", {
      arch: "x64",
      inventory: omarchyInv,
      home: HOME,
      exposePhp: true,
    });
    const omText = omSteps
      .map((s) => `${s.id} ${s.description} ${s.actionDescription ?? ""} ${JSON.stringify(s.commands)}`)
      .join("\n");
    for (const ext of ["xdebug", "redis", "mongodb", "imagick", "yaml", "pgsql"]) {
      expect(omText.toLowerCase(), `omarchy php plan should include ${ext}`).toContain(ext);
    }
  });
});

describe("SPEC-0086: AC-004 Documentation pages", () => {
  // SPECSFY: SPEC-0086 AC-004 US-001 FR-005 NFR-002
  test("every new item and the astro-sites kit have pages in pt-BR and en", () => {
    expect(existsSync(join(ROOT, "docs/kits/astro-sites.md"))).toBe(true);
    expect(existsSync(join(ROOT, "docs/en/kits/astro-sites.md"))).toBe(true);
    for (const id of NEW_ITEMS) {
      const item = findItem(devInv, id);
      expect(existsSync(join(ROOT, `docs/itens/${item.category}/${id}.md`)), `docs/itens/${item.category}/${id}.md`).toBe(true);
      expect(existsSync(join(ROOT, `docs/en/items/${item.category}/${id}.md`)), `docs/en/items/${item.category}/${id}.md`).toBe(true);
    }
  });
});
