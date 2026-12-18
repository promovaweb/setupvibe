/** SPEC-0081: Laravel CLI (`github:laravel/cli-releases`) replacing the legacy Composer global `laravel/installer`. */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { edition, type EditionId } from "../core/app/edition.ts";
import { resolveInstall, type Inventory, type Item } from "../inventory.ts";
import { itemSteps, miseToolSpec, omarchyMiseEnv, omarchyPathSteps, verifyCmd, verifyOutputMatches } from "../install/methods.ts";
import { removePlan } from "../ops/inventory-ops.ts";
import { dryRunner, runSteps } from "../exec/runner.ts";
import { checkItems } from "../auto/check.ts";
import { bundlesFor } from "../bundles.ts";
import { bumpTool } from "../../scripts/inventory-bump.ts";

const inventoryOf = (id: EditionId) => edition(id).inventory as Inventory;
const laravelOf = (id: EditionId) => inventoryOf(id).items.find((i) => i.id === "laravel-installer") as Item;
const HOME = "/home/ana";

function tmpHome(prefix: string): string {
  const base = join(process.cwd(), "node_modules", ".tmp-laravel-cli-tests");
  mkdirSync(base, { recursive: true });
  return mkdtempSync(join(base, `${prefix}-`));
}

describe("SPEC-0081 Laravel CLI", () => {
  // SPECSFY: SPEC-0081 AC-001 US-001 FR-001 FR-006 NFR-001 NFR-002
  test("T-01: unix and omarchy use mise with github:laravel/cli-releases@0.5.5", () => {
    const linuxItem = laravelOf("linux");
    const omarchyItem = laravelOf("omarchy");

    expect(linuxItem.name).toBe("Laravel CLI");
    expect(linuxItem.version).toBe("0.5.5");
    expect(linuxItem.versionPolicy).toBe("exact");
    expect(linuxItem.requires).toContain("composer");

    for (const system of ["debian", "ubuntu", "macos", "arch", "bluefin"] as const) {
      const entry = resolveInstall(linuxItem, system);
      expect(entry, system).toEqual({ method: "mise", tool: "github:laravel/cli-releases" });
      expect(miseToolSpec(entry!, linuxItem)).toBe("github:laravel/cli-releases@0.5.5");
      const steps = itemSteps(linuxItem, system, { arch: "x64", inventory: inventoryOf("linux"), home: HOME });
      const installStep = steps.find((s) => s.id === "laravel-installer");
      expect(installStep).toBeDefined();
      expect(installStep!.commands[0]?.argv).toContain("github:laravel/cli-releases@0.5.5");
    }

    expect(resolveInstall(linuxItem, "windows")?.method).toBe("unsupported");

    expect(omarchyItem.name).toBe("Laravel CLI");
    expect(omarchyItem.version).toBe("0.5.5");
    expect(omarchyItem.versionPolicy).toBe("exact");
    expect(omarchyItem.requires).toContain("composer");

    const omarchyEntry = resolveInstall(omarchyItem, "omarchy");
    expect(omarchyEntry).toEqual({ method: "mise", tool: "github:laravel/cli-releases" });
    expect(miseToolSpec(omarchyEntry!, omarchyItem)).toBe("github:laravel/cli-releases@0.5.5");
    const omarchySteps = itemSteps(omarchyItem, "omarchy", { arch: "x64", inventory: inventoryOf("omarchy"), home: HOME, exposePhp: true });
    const omarchyInstall = omarchySteps.find((s) => s.id === "laravel-installer");
    expect(omarchyInstall).toBeDefined();
    expect(omarchyInstall!.commands[0]?.argv).toEqual(["mise", "install", "--yes", "github:laravel/cli-releases@0.5.5"]);
    expect(omarchyInstall!.commands[0]?.env).toMatchObject(omarchyMiseEnv(HOME));
  });

  // SPECSFY: SPEC-0081 AC-001 US-001 FR-001 FR-002 NFR-001 NFR-002
  test("T-02: verify runs laravel --version and expects Laravel CLI 0.5.5 (isolated mise on Omarchy)", () => {
    const linuxItem = laravelOf("linux");
    expect(verifyCmd(linuxItem, HOME, false).argv).toEqual(["sh", "-c", "laravel --version"]);
    expect(linuxItem.verify.expect).toBe("Laravel CLI 0.5.5");
    expect(verifyOutputMatches(linuxItem, "Laravel CLI 0.5.5\n")).toBe(true);
    expect(verifyOutputMatches(linuxItem, "Laravel Installer 5.33.0\n")).toBe(false);

    const omarchyItem = laravelOf("omarchy");
    expect(omarchyItem.verify.command).toContain(".setupvibe/omarchy/mise");
    expect(omarchyItem.verify.command).toContain("mise exec");
    expect(omarchyItem.verify.command).toContain("github:laravel/cli-releases@0.5.5");
    expect(omarchyItem.verify.command).toContain("laravel --version");
    expect(omarchyItem.verify.expect).toBe("Laravel CLI 0.5.5");
    expect(verifyOutputMatches(omarchyItem, "Laravel CLI 0.5.5\n")).toBe(true);
    expect(verifyOutputMatches(omarchyItem, "Laravel Installer 5.33.0\n")).toBe(false);
  });

  // SPECSFY: SPEC-0081 AC-002 US-002 FR-003 NFR-002
  test("T-03: cleanup step runs before mise install with skipIf on composer global show and optional remove", () => {
    for (const [editionId, system] of [
      ["linux", "debian"],
      ["omarchy", "omarchy"],
    ] as const) {
      const item = laravelOf(editionId);
      const steps = itemSteps(item, system, { arch: "x64", inventory: inventoryOf(editionId), home: HOME, exposePhp: true });
      const cleanupIdx = steps.findIndex((s) => s.id === "laravel-installer:composer-cleanup");
      const installIdx = steps.findIndex((s) => s.id === "laravel-installer");

      expect(cleanupIdx, editionId).toBe(0);
      expect(installIdx, editionId).toBe(1);

      const cleanup = steps[cleanupIdx]!;
      expect(cleanup.skipIf).toBeDefined();
      expect(cleanup.skipIf!.argv.join(" ")).toContain("composer global show laravel/installer");
      expect(cleanup.commands).toHaveLength(1);
      expect(cleanup.commands[0]!.argv).toEqual(["composer", "global", "remove", "--no-interaction", "laravel/installer"]);
      expect(cleanup.commands[0]!.optional).toBe(true);
    }
  });

  // SPECSFY: SPEC-0081 AC-002 US-002 FR-003 NFR-002
  test("T-04: when Composer is absent, cleanup step is skipped and install proceeds without failing", async () => {
    const item = laravelOf("linux");
    const steps = itemSteps(item, "debian", { arch: "x64", inventory: inventoryOf("linux"), home: HOME });
    const cleanup = steps[0]!;
    expect(cleanup.id).toBe("laravel-installer:composer-cleanup");
    expect(cleanup.skipIf).toBeDefined();

    // Real shell check against an empty PATH (composer absent): skipIf must return 0 so runSteps skips cleanup.
    const binlessPath = tmpHome("no-composer");
    try {
      const calls: string[][] = [];
      const runner = {
        dryRun: false,
        async exec(cmd: { argv: string[]; env?: Record<string, string> }) {
          calls.push(cmd.argv);
          if (cmd.argv[0] === "sh") {
            const proc = Bun.spawn(cmd.argv, { env: { PATH: "/bin:/usr/bin", HOME: binlessPath }, stdout: "pipe", stderr: "pipe" });
            const code = await proc.exited;
            return { code, stdout: await new Response(proc.stdout).text(), stderr: await new Response(proc.stderr).text() };
          }
          return { code: 0, stdout: "", stderr: "" };
        },
      };
      const results = await runSteps(steps, runner);
      expect(results[0]).toMatchObject({ id: "laravel-installer:composer-cleanup", status: "skip" });
      expect(results[1]).toMatchObject({ id: "laravel-installer", status: "ok" });
      expect(calls.some((argv) => argv[0] === "composer")).toBe(false);
    } finally {
      rmSync(binlessPath, { recursive: true, force: true });
    }
  });

  // SPECSFY: SPEC-0081 AC-004 US-002 FR-004 NFR-002
  test("T-05: remove uninstalls the mise binary and, on Omarchy, removes only managed ~/.local/bin/laravel links", async () => {
    const linuxItem = laravelOf("linux");
    const linuxRemove = removePlan([linuxItem], "debian", { home: HOME });
    expect(linuxRemove.refused).toEqual([]);
    expect(linuxRemove.steps).toHaveLength(1);
    expect(linuxRemove.steps[0]!.commands[0]!.argv).toEqual([
      `${HOME}/.local/bin/mise`,
      "unuse",
      "--global",
      "--yes",
      "github:laravel/cli-releases",
    ]);

    const omarchyItem = laravelOf("omarchy");
    const home = tmpHome("remove-omarchy");
    try {
      const binDir = join(home, ".local", "bin");
      const miseBin = join(home, ".setupvibe", "omarchy", "mise", "installs", "github-laravel-cli-releases", "0.5.5", "laravel");
      const externalBin = join(home, "custom", "laravel");
      mkdirSync(binDir, { recursive: true });
      mkdirSync(join(home, ".setupvibe", "omarchy", "mise", "installs", "github-laravel-cli-releases", "0.5.5"), { recursive: true });
      mkdirSync(join(home, "custom"), { recursive: true });
      writeFileSync(miseBin, "#!/bin/sh\n");
      writeFileSync(externalBin, "#!/bin/sh\n");

      const linkPath = join(binDir, "laravel");
      symlinkSync(miseBin, linkPath);

      const plan = removePlan([omarchyItem], "omarchy", { home });
      expect(plan.refused).toEqual([]);
      expect(plan.steps).toHaveLength(1);
      expect(plan.steps[0]!.commands[0]!.argv).toEqual(["mise", "uninstall", "github:laravel/cli-releases@0.5.5"]);
      expect(plan.steps[0]!.commands[0]!.env).toMatchObject(omarchyMiseEnv(home));
      await plan.steps[0]!.action?.(dryRunner());
      expect(() => lstatSync(linkPath)).toThrow();

      // External symlink must stay untouched.
      symlinkSync(externalBin, linkPath);
      await plan.steps[0]!.action?.(dryRunner());
      expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
      expect(readlinkSync(linkPath)).toBe(externalBin);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  // SPECSFY: SPEC-0081 AC-001 US-001 FR-001 FR-004 NFR-002
  test("T-06: on Omarchy, exposePhp=true creates laravel-installer:link and exposePhp=false creates laravel-installer:unlink", () => {
    const omarchyItem = laravelOf("omarchy");
    const onSteps = omarchyPathSteps(omarchyItem, "omarchy", { home: HOME, exposePhp: true });
    expect(onSteps.map((s) => s.id)).toEqual(["laravel-installer:link"]);

    const offSteps = omarchyPathSteps(omarchyItem, "omarchy", { home: HOME, exposePhp: false });
    expect(offSteps.map((s) => s.id)).toEqual(["laravel-installer:unlink"]);

    const installOn = itemSteps(omarchyItem, "omarchy", { arch: "x64", inventory: inventoryOf("omarchy"), home: HOME, exposePhp: true });
    expect(installOn.map((s) => s.id)).toEqual(["laravel-installer:composer-cleanup", "laravel-installer", "laravel-installer:link"]);

    const installOff = itemSteps(omarchyItem, "omarchy", { arch: "x64", inventory: inventoryOf("omarchy"), home: HOME, exposePhp: false });
    expect(installOff.map((s) => s.id)).toEqual(["laravel-installer:composer-cleanup", "laravel-installer", "laravel-installer:unlink"]);
  });

  // SPECSFY: SPEC-0081 AC-002 US-002 FR-003 FR-004 NFR-002
  test("T-07: on Omarchy, legacy symlink to Composer vendor/bin is replaced and a regular file is preserved", async () => {
    const omarchyItem = laravelOf("omarchy");
    const home = tmpHome("omarchy-link");
    try {
      const binDir = join(home, ".local", "bin");
      const composerBin = join(home, ".config", "composer", "vendor", "bin", "laravel");
      const miseInstallDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "github-laravel-cli-releases", "0.5.5");
      const miseBin = join(miseInstallDir, "laravel");
      mkdirSync(binDir, { recursive: true });
      mkdirSync(join(home, ".config", "composer", "vendor", "bin"), { recursive: true });
      mkdirSync(miseInstallDir, { recursive: true });
      writeFileSync(composerBin, "#!/bin/sh\n");
      writeFileSync(miseBin, "#!/bin/sh\n");

      const linkPath = join(binDir, "laravel");
      symlinkSync(composerBin, linkPath);

      const runner = dryRunner({
        "mise where github:laravel/cli-releases@0.5.5": { code: 0, stdout: `${miseInstallDir}\n` },
      });

      const [linkStep] = omarchyPathSteps(omarchyItem, "omarchy", { home, exposePhp: true });
      expect(linkStep).toBeDefined();
      await linkStep!.action!(runner);
      expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
      expect(readlinkSync(linkPath)).toBe(miseBin);

      // With exposePhp=false, a legacy Composer symlink is also recognized as managed and removed.
      rmSync(linkPath);
      symlinkSync(composerBin, linkPath);
      const [unlinkStep] = omarchyPathSteps(omarchyItem, "omarchy", { home, exposePhp: false });
      await unlinkStep!.action!(runner);
      expect(() => lstatSync(linkPath)).toThrow();

      // Regular file at ~/.local/bin/laravel must never be overwritten.
      writeFileSync(linkPath, "#!/bin/sh\necho custom\n");
      await linkStep!.action!(runner);
      expect(lstatSync(linkPath).isSymbolicLink()).toBe(false);
      expect(readFileSync(linkPath, "utf8")).toContain("echo custom");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  // SPECSFY: SPEC-0081 AC-005 US-001 FR-005 NFR-002
  test("T-08: Laravel kit and guide describe Laravel CLI without calling it a global Composer package", () => {
    const guide = JSON.parse(readFileSync(join(process.cwd(), "shared/guides/laravel-installer.json"), "utf8"));
    const guidePt = JSON.stringify(guide["pt-BR"]);
    const guideEn = JSON.stringify(guide.en);
    expect(guidePt).toContain("Laravel CLI");
    expect(guideEn).toContain("Laravel CLI");
    expect(guidePt.toLowerCase()).not.toContain("pacote global do composer");
    expect(guideEn.toLowerCase()).not.toContain("global composer package");

    for (const editionId of ["linux", "omarchy"] as const) {
      const laravelBundle = bundlesFor(editionId, inventoryOf(editionId)).find((b) => b.id === "laravel");
      expect(laravelBundle, editionId).toBeDefined();
      expect(laravelBundle!.items).toHaveLength(6);
      expect(laravelBundle!.items).toContain("laravel-installer");
      const textPt = JSON.stringify(laravelBundle!.details);
      expect(textPt, editionId).toContain("Laravel CLI");
      expect(textPt.toLowerCase(), editionId).not.toContain("pacote global do composer");
      expect(textPt.toLowerCase(), editionId).not.toContain("global composer package");
    }
  });

  // SPECSFY: SPEC-0081 AC-003 US-001 FR-002 FR-005 FR-006 NFR-001 NFR-002
  test("T-09: a verified Laravel CLI item passes checkItems and needs no reinstall on a second run", async () => {
    const linuxItem = laravelOf("linux");
    const runner = dryRunner({
      "sh -c 'laravel --version'": { code: 0, stdout: "Laravel CLI 0.5.5\n" },
    });
    const checks = await checkItems([linuxItem], runner, HOME);
    expect(checks).toEqual([
      {
        id: "laravel-installer",
        status: "ok",
        output: "Laravel CLI 0.5.5",
        expected: "Laravel CLI 0.5.5",
      },
    ]);
  });

  // SPECSFY: SPEC-0081 AC-005 US-001 FR-002 FR-005 FR-006 NFR-001 NFR-002
  test("T-10: inventory:bump recognizes laravel-installer as a mise item with github:laravel/cli-releases", () => {
    const linuxItem = laravelOf("linux");
    expect(bumpTool(linuxItem)).toBe("github:laravel/cli-releases");
  });
});
