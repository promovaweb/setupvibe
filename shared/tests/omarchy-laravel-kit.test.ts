/**
 * Spec 0080 (Lote 2): Omarchy Laravel kit (composer, laravel-installer, pnpm),
 * php-build-deps pacman -T check, item sheet fixes ({version} and preinstalled
 * binary lookup) and edition-specific bundle details.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import linuxJson from "../../linux/inventory.json";
import omarchyJson from "../../omarchy/inventory.json";
import serverJson from "../../server/inventory.json";
import { BUNDLES, bundleProblems, bundlesFor, bundleView, type BundleCatalog } from "../bundles.ts";
import { edition, type EditionId } from "../core/app/edition.ts";
import { guideOf, guideProblems, GUIDES } from "../guides.ts";
import type { Inventory } from "../inventory.ts";
import { itemInfo, itemInfoDeps } from "../item-info.ts";
import { moduleDeps } from "../service/api/routes/modules.ts";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api.ts";

const linuxInv = linuxJson as unknown as Inventory;
const serverInv = serverJson as unknown as Inventory;
const omarchyInv = omarchyJson as unknown as Inventory;

const origWhich = itemInfoDeps.which;
const origDetect = moduleDeps.detect;
const tempDirs: string[] = [];
let fx: ApiFixture | undefined;

afterEach(async () => {
  itemInfoDeps.which = origWhich;
  moduleDeps.detect = origDetect;
  await fx?.stop();
  fx = undefined;
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function fakePacmanDir(scriptBody: string): string {
  const dir = mkdtempSync(join(tmpdir(), "sv-omarchy-pacman-"));
  tempDirs.push(dir);
  const bin = join(dir, "pacman");
  writeFileSync(bin, `#!/bin/sh\n${scriptBody}\n`);
  chmodSync(bin, 0o755);
  return dir;
}

describe("Omarchy Laravel kit inventory and edition details", () => {
  // SPECSFY: SPEC-0080 AC-004 US-002 FR-005 FR-008 FR-009 NFR-001 NFR-002 NFR-003
  test("AC-004: Omarchy inventory includes composer, laravel-installer and pnpm, and Laravel kit has all 6 items with Omarchy details", () => {
    const byId = new Map(omarchyInv.items.map((item) => [item.id, item]));
    const php = byId.get("php");
    const composer = byId.get("composer");
    const laravelInstaller = byId.get("laravel-installer");
    const pnpm = byId.get("pnpm");

    expect(php).toBeDefined();
    expect(composer).toBeDefined();
    expect(laravelInstaller).toBeDefined();
    expect(pnpm).toBeDefined();

    // composer
    expect(composer!.category).toBe("languages");
    expect(composer!.version).toBe("bundled");
    expect(composer!.versionPolicy).toBe("managed");
    expect(composer!.default).toBe(true);
    expect(composer!.requires).toEqual(["php"]);
    expect(composer!.install.omarchy?.method).toBe("preinstalled");
    expect(composer!.install.omarchy?.note).toContain("~/.setupvibe/omarchy/mise/installs/php/");
    expect(composer!.verify.command).toContain(`/php/${php!.version}/bin`);
    expect(composer!.verify.expect).toBe("Composer version");

    // laravel-installer (SPEC-0081: Laravel CLI via isolated mise)
    expect(laravelInstaller!.category).toBe("languages");
    expect(laravelInstaller!.name).toBe("Laravel CLI");
    expect(laravelInstaller!.version).toBe("0.5.5");
    expect(laravelInstaller!.versionPolicy).toBe("exact");
    expect(laravelInstaller!.default).toBe(false);
    expect(laravelInstaller!.requires).toEqual(["composer"]);
    expect(laravelInstaller!.install.omarchy).toEqual({ method: "mise", tool: "github:laravel/cli-releases" });
    expect(laravelInstaller!.verify.command).toBe(
      `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'github:laravel/cli-releases@${laravelInstaller!.version}' -- laravel --version`,
    );
    expect(laravelInstaller!.verify.expect).toBe("Laravel CLI 0.5.5");

    // pnpm
    expect(pnpm!.category).toBe("languages");
    expect(pnpm!.version).toBe("12.18.0");
    expect(pnpm!.versionPolicy).toBe("exact");
    expect(pnpm!.default).toBe(true);
    expect(pnpm!.requires).toEqual(["node"]);
    expect(pnpm!.install.omarchy).toEqual({ method: "mise", tool: "pnpm" });
    expect(pnpm!.verify.command).toBe(
      `MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec 'pnpm@${pnpm!.version}' -- pnpm --version`,
    );
    expect(pnpm!.verify.expect).toBe("12.18.0");

    // Laravel bundle on Omarchy has all 6 items and uses Omarchy-specific details.
    const omarchyBundles = bundlesFor("omarchy", edition("omarchy").inventory as Inventory);
    const laravelOmarchy = omarchyBundles.find((b) => b.id === "laravel");
    expect(laravelOmarchy).toBeDefined();
    expect(laravelOmarchy!.items).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm"]);

    const viewPt = bundleView(laravelOmarchy!, [], "pt-BR");
    const viewEn = bundleView(laravelOmarchy!, [], "en");
    for (const view of [viewPt, viewEn]) {
      expect(view.details).toBeDefined();
      const allText = Object.values(view.details!).join("\n");
      expect(allText).toContain("~/.setupvibe/omarchy/mise");
      expect(allText).toContain("omarchy.exposePhp");
      expect(allText).toContain("~/.local/bin");
      expect(allText).toContain("setupvibe config set omarchy.exposePhp false");
      expect(allText).not.toContain("—");
    }
    expect(viewPt.details!.firstSteps).toContain("laravel new meu-app");

    // Direct bundleView with explicit edition also resolves editionDetails.
    const rawLaravel = BUNDLES.bundles.find((b) => b.id === "laravel")!;
    const rawOmarchyView = bundleView(rawLaravel, [], "en", "omarchy");
    expect(rawOmarchyView.details).toEqual(viewEn.details);

    // Other editions keep the default details.
    const linuxLaravel = bundlesFor("linux", edition("linux").inventory as Inventory).find((b) => b.id === "laravel")!;
    const linuxView = bundleView(linuxLaravel, [], "en");
    expect(linuxView.details!.configures).not.toContain("omarchy.exposePhp");
  });

  // SPECSFY: SPEC-0080 AC-004 US-002 FR-005 FR-009 NFR-002 NFR-003
  test("bundleProblems validates editionDetails keys and localized sections", () => {
    const inventories: Partial<Record<EditionId, Inventory>> = {
      linux: edition("linux").inventory as Inventory,
      remote: edition("remote").inventory as Inventory,
      macos: edition("macos").inventory as Inventory,
      omarchy: edition("omarchy").inventory as Inventory,
      server: edition("server").inventory as Inventory,
    };
    expect(bundleProblems(BUNDLES, inventories)).toEqual([]);

    const badEdition = JSON.parse(JSON.stringify(BUNDLES)) as BundleCatalog;
    (badEdition.bundles.find((b) => b.id === "laravel") as unknown as { editionDetails: Record<string, unknown> }).editionDetails.windows =
      badEdition.bundles.find((b) => b.id === "laravel")!.details;
    expect(bundleProblems(badEdition, inventories).some((p) => p.includes("editionDetails.windows"))).toBe(true);

    const missingText = JSON.parse(JSON.stringify(BUNDLES)) as BundleCatalog;
    const omDetails = missingText.bundles.find((b) => b.id === "laravel")!.editionDetails!.omarchy!;
    omDetails.firstSteps.en = "   ";
    expect(bundleProblems(missingText, inventories).some((p) => p.includes("editionDetails.omarchy.firstSteps"))).toBe(true);
  });

  test("existing guides cover composer, laravel-installer and pnpm with no guideProblems", () => {
    expect(guideProblems(GUIDES, [linuxInv, serverInv, omarchyInv])).toEqual([]);
    for (const id of ["composer", "laravel-installer", "pnpm"]) {
      expect(guideOf(id)).toBeDefined();
    }
  });

  // SPECSFY: SPEC-0080 AC-004 US-002 FR-005 FR-009 NFR-001 NFR-002 NFR-003
  test("GET /api/v1/bundles/laravel on Omarchy returns editionDetails.omarchy", async () => {
    moduleDeps.detect = () => ({ system: "omarchy", headless: false } as ReturnType<typeof origDetect>);
    fx = await startApiFixture({ edition: "omarchy" });
    const res = await fx.call("GET", "/api/v1/bundles/laravel");
    expect(res.status, res.text).toBe(200);
    const bundle = res.json.data.bundle as {
      items: Array<{ id: string }>;
      details: Record<string, { "pt-BR": string; en: string }>;
    };
    expect(bundle.items.map((i) => i.id)).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm"]);
    const expected = BUNDLES.bundles.find((b) => b.id === "laravel")!.editionDetails!.omarchy!;
    expect(bundle.details).toEqual(expected);
  });
});

describe("Item sheet fixes", () => {
  // SPECSFY: SPEC-0080 AC-005 US-002 US-003 FR-006 FR-007 NFR-001 NFR-002 NFR-003
  test("AC-005: mise method replaces {version} placeholder across editions", () => {
    const php = itemInfo("php", {
      edition: "omarchy",
      inventory: omarchyInv,
      system: "omarchy",
      headless: false,
      selection: [],
    });
    expect(php?.method).toBe(`mise php@${php!.version}`);
    expect(php?.method).not.toContain("{version}");

    const dotnet = itemInfo("dotnet", {
      edition: "omarchy",
      inventory: omarchyInv,
      system: "omarchy",
      headless: false,
      selection: [],
    });
    expect(dotnet?.method).toBe(`mise dotnet@${dotnet!.version}`);
    expect(dotnet?.method).not.toContain("{version}");

    for (const [ed, inv, sys] of [
      ["linux", linuxInv, "debian"],
      ["server", serverInv, "ubuntu"],
      ["omarchy", omarchyInv, "omarchy"],
    ] as const) {
      for (const item of inv.items) {
        const info = itemInfo(item.id, { edition: ed, inventory: inv, system: sys, headless: false, selection: [] });
        expect(info?.method, `${ed}/${item.id}`).not.toContain("{version}");
      }
    }
  });

  // SPECSFY: SPEC-0080 AC-006 US-003 FR-006 FR-007 FR-008 NFR-001 NFR-002 NFR-003
  test("AC-006: preinstalled items resolve their program in PATH", () => {
    itemInfoDeps.which = (name) => (name === "node" ? "/usr/bin/node" : null);
    const node = itemInfo("node", {
      edition: "omarchy",
      inventory: omarchyInv,
      system: "omarchy",
      headless: false,
      selection: [],
    });
    expect(node?.binary).toBe("/usr/bin/node");

    // Non-program checks (e.g. fc-list) still return null.
    const fonts = itemInfo("nerd-fonts", {
      edition: "omarchy",
      inventory: omarchyInv,
      system: "omarchy",
      headless: false,
      selection: [],
    });
    expect(fonts?.binary).toBeNull();
  });
});

describe("Omarchy php-build-deps pacman -T check", () => {
  // SPECSFY: SPEC-0080 AC-008 US-002 US-003 FR-004 FR-006 FR-007 FR-008 NFR-001 NFR-002 NFR-003
  test("AC-008: php-build-deps verify uses pacman -T with the exact packages list and names missing packages", () => {
    const item = omarchyInv.items.find((i) => i.id === "php-build-deps")!;
    const packages = item.install.omarchy?.packages ?? [];
    expect(packages.length).toBeGreaterThan(0);
    expect(item.verify.expect).toBe("ok");

    const match = item.verify.command.match(/pacman -T ([^)]+)\)/);
    expect(match, "verify command should invoke pacman -T <packages>").not.toBeNull();
    const checkedPackages = match![1]!.trim().split(/\s+/);
    expect(checkedPackages).toEqual(packages);

    // Missing re2c: non-zero exit and stderr cites re2c.
    const missingDir = fakePacmanDir('echo "re2c"; exit 127');
    const failRun = Bun.spawnSync(["sh", "-c", item.verify.command], {
      env: { ...process.env, PATH: `${missingDir}:/usr/bin:/bin` },
    });
    expect(failRun.exitCode).not.toBe(0);
    expect(failRun.stderr.toString()).toContain("re2c");

    // All packages present: exit 0 and stdout is ok.
    const okDir = fakePacmanDir("exit 0");
    const okRun = Bun.spawnSync(["sh", "-c", item.verify.command], {
      env: { ...process.env, PATH: `${okDir}:/usr/bin:/bin` },
    });
    expect(okRun.exitCode).toBe(0);
    expect(okRun.stdout.toString().trim()).toBe("ok");
  });
});
