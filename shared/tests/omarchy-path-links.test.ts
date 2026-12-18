import { afterEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Inventory, Item } from "../inventory.ts";
import type { Cmd, Runner } from "../exec/runner.ts";
import {
  SETTINGS_SCHEMA,
  convertValue,
  defaultSettings,
  getPath,
  omarchyExposePhpEnabled,
} from "../core/config/settings.ts";
import { linkIntoLocalBin, omarchyComposerLinkStep, omarchyLinkStep } from "../install/items.ts";
import { itemSteps, miseToolSpec, omarchyMiseEnv, omarchyPathSteps } from "../install/methods.ts";
import { alreadyInstalledPathSteps } from "../commands/inventory.ts";
import { removePlan } from "../ops/inventory-ops.ts";
import { setupvibeFindings } from "../ops/maintenance.ts";

const temps: string[] = [];
const makeTemp = () => {
  const dir = mkdtempSync(join(tmpdir(), "setupvibe-omarchy-path-"));
  temps.push(dir);
  return dir;
};

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

function fakeRunner(handler: (cmd: Cmd) => { code: number; stdout?: string; stderr?: string }): { runner: Runner; calls: Cmd[] } {
  const calls: Cmd[] = [];
  const runner: Runner = {
    dryRun: false,
    exec: async (cmd) => {
      calls.push(cmd);
      const res = handler(cmd);
      return { code: res.code, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
    },
  };
  return { runner, calls };
}

function makeExecutable(filePath: string, content = "#!/bin/sh\necho ok\n"): void {
  mkdirSync(join(filePath, ".."), { recursive: true });
  writeFileSync(filePath, content);
  chmodSync(filePath, 0o755);
}

const phpItem: Item = {
  id: "php",
  name: "PHP",
  category: "languages",
  description: { en: "PHP", "pt-BR": "PHP" },
  details: { en: "PHP details", "pt-BR": "Detalhes PHP" },
  homepage: "https://www.php.net/",
  version: "8.6.0",
  versionPolicy: "exact",
  default: true,
  install: {
    omarchy: {
      method: "mise",
      tool: "php@{version}",
      env: { PHP_EXTRA_CONFIGURE_OPTIONS: "--with-jpeg --with-webp --with-freetype" },
    },
    unix: {
      method: "mise",
      tool: "php@{version}",
    },
  },
  verify: {
    command: 'p="$HOME/.setupvibe/omarchy/mise/installs/php/{version}/bin/php"; "$p" --version',
    expect: "8.6.0",
  },
};

const composerItem: Item = {
  id: "composer",
  name: "Composer",
  category: "languages",
  description: { en: "Composer", "pt-BR": "Composer" },
  details: { en: "Composer details", "pt-BR": "Detalhes Composer" },
  homepage: "https://getcomposer.org/",
  version: "2.11.4",
  versionPolicy: "managed",
  default: false,
  requires: ["php"],
  install: {
    omarchy: { method: "preinstalled" },
  },
  verify: {
    command: 'p="$HOME/.setupvibe/omarchy/mise/installs/php/8.6.0/bin/composer"; "$p" --version',
  },
};

const laravelInstallerItem: Item = {
  id: "laravel-installer",
  name: "Laravel Installer",
  category: "languages",
  description: { en: "Laravel Installer", "pt-BR": "Laravel Installer" },
  details: { en: "Laravel Installer details", "pt-BR": "Detalhes Laravel Installer" },
  homepage: "https://laravel.com/",
  version: "5.33.0",
  versionPolicy: "exact",
  default: false,
  requires: ["composer"],
  install: {
    unix: { method: "composer", package: "laravel/installer" },
  },
  verify: {
    command: "laravel --version",
    expect: "5.33.0",
  },
};

const pnpmItem: Item = {
  id: "pnpm",
  name: "pnpm",
  category: "languages",
  description: { en: "pnpm", "pt-BR": "pnpm" },
  details: { en: "pnpm details", "pt-BR": "Detalhes pnpm" },
  homepage: "https://pnpm.io/",
  version: "12.18.0",
  versionPolicy: "exact",
  default: false,
  requires: ["node"],
  install: {
    unix: { method: "mise", tool: "pnpm" },
  },
  verify: {
    command: "pnpm --version",
    expect: "12.18.0",
  },
};

const clickupfyItem: Item = {
  id: "clickupfy",
  name: "clickupfy",
  category: "promovaweb",
  description: { en: "Official clickupfy CLI", "pt-BR": "Official clickupfy CLI" },
  details: { en: "Official clickupfy CLI details", "pt-BR": "Detalhes clickupfy CLI" },
  homepage: "https://registry.npmjs.org/@promovaweb/clickupfy/1.2.0",
  version: "1.2.0",
  versionPolicy: "exact",
  default: false,
  requires: ["node"],
  install: {
    unix: {
      method: "mise",
      tool: "npm:@promovaweb/clickupfy@1.2.0",
      miseOptions: {
        allow_low_downloads: true,
        trust_policy_excludes: "@promovaweb/clickupfy@{version}",
      },
    },
  },
  verify: {
    command: 'MISE_DATA_DIR="$HOME/.setupvibe/omarchy/mise" MISE_AUTO_INSTALL=false MISE_LOCKFILE=false mise exec \'npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0\' -- clickupfy --version',
    expect: "1.2.0",
  },
};

function makeInventory(edition: Inventory["edition"] = "omarchy", items: Item[] = [phpItem, composerItem, laravelInstallerItem, pnpmItem, clickupfyItem]): Inventory {
  return {
    schemaVersion: 1,
    edition,
    updated: "2026-12-17",
    systems: edition === "omarchy" ? ["omarchy"] : ["debian", "ubuntu"],
    categories: [
      { id: "languages", name: { en: "Languages", "pt-BR": "Linguagens" } },
      { id: "promovaweb", name: { en: "Promovaweb", "pt-BR": "Promovaweb" } },
    ],
    repositories: {},
    profiles: {},
    items,
  };
}

describe("SPEC-0080 Lote 1 — omarchy.exposePhp setting", () => {
  // SPECSFY: SPEC-0080 AC-002 US-001 FR-002
  test("omarchy.exposePhp is registered as boolean default true with a reader helper", () => {
    const def = SETTINGS_SCHEMA.find((d) => d.key === "omarchy.exposePhp");
    expect(def).toBeDefined();
    expect(def!.type).toBe("boolean");
    expect(def!.default).toBe(true);
    expect(def!.description).toContain("php");
    expect(def!.description).toContain("composer");
    expect(def!.description).toContain("laravel");
    expect(def!.description).toContain("~/.local/bin");
    expect(def!.description).toContain("setupvibe omarchy install php");

    expect(getPath(defaultSettings(), "omarchy.exposePhp")).toBe(true);
    expect(convertValue("omarchy.exposePhp", "false")).toBe(false);
    expect(convertValue("omarchy.exposePhp", "true")).toBe(true);

    expect(omarchyExposePhpEnabled(() => undefined)).toBe(true);
    expect(omarchyExposePhpEnabled(() => true)).toBe(true);
    expect(omarchyExposePhpEnabled(() => false)).toBe(false);
  });
});

describe("SPEC-0080 Lote 1 — Omarchy mise PATH links (AC-001, AC-002, AC-003)", () => {
  // SPECSFY: SPEC-0080 AC-001 US-001 FR-001
  test("AC-001: promovaweb CLIs and pnpm get <id>:link after mise install on Omarchy and search bin/, root, node_modules/.bin", async () => {
    const home = makeTemp();
    const inv = makeInventory("omarchy");

    const cliSteps = itemSteps(clickupfyItem, "omarchy", { arch: "x64", inventory: inv, home });
    expect(cliSteps.map((s) => s.id)).toEqual(["clickupfy", "clickupfy:link"]);

    const cliDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "npm-promovaweb-clickupfy", "1.2.0");
    const cliTarget = join(cliDir, "node_modules", ".bin", "clickupfy");
    makeExecutable(cliTarget);

    const cliSpec = miseToolSpec(clickupfyItem.install.unix!, clickupfyItem);
    const { runner: cliRunner, calls: cliCalls } = fakeRunner((cmd) => {
      if (cmd.argv[0] === "mise" && cmd.argv[1] === "where" && cmd.argv[2] === cliSpec) {
        return { code: 0, stdout: `${cliDir}\n` };
      }
      return { code: 1, stderr: "unexpected" };
    });

    await cliSteps[1]!.action!(cliRunner);
    expect(cliCalls[0]?.env).toEqual(omarchyMiseEnv(home));
    const cliLink = join(home, ".local", "bin", "clickupfy");
    expect(lstatSync(cliLink).isSymbolicLink()).toBe(true);
    expect(readlinkSync(cliLink)).toBe(cliTarget);

    // pnpm prefers bin/pnpm over pnpm and node_modules/.bin/pnpm
    const pnpmSteps = itemSteps(pnpmItem, "omarchy", { arch: "x64", inventory: inv, home });
    expect(pnpmSteps.map((s) => s.id)).toEqual(["pnpm", "pnpm:link"]);

    const pnpmDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "pnpm", "12.18.0");
    makeExecutable(join(pnpmDir, "bin", "pnpm"));
    makeExecutable(join(pnpmDir, "pnpm"));
    makeExecutable(join(pnpmDir, "node_modules", ".bin", "pnpm"));

    const { runner: pnpmRunner } = fakeRunner((cmd) => {
      if (cmd.argv[0] === "mise" && cmd.argv[1] === "where") return { code: 0, stdout: `${pnpmDir}\n` };
      return { code: 1 };
    });

    await pnpmSteps[1]!.action!(pnpmRunner);
    expect(readlinkSync(join(home, ".local", "bin", "pnpm"))).toBe(join(pnpmDir, "bin", "pnpm"));

    // Falls back to root <p> when bin/<p> does not exist
    const rootOnlyDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "pnpm", "12.18.0-root");
    makeExecutable(join(rootOnlyDir, "pnpm"));
    const rootStep = omarchyLinkStep(pnpmItem, "pnpm@12.18.0", home, ["pnpm"]);
    const { runner: rootRunner } = fakeRunner(() => ({ code: 0, stdout: `${rootOnlyDir}\n` }));
    await rootStep.action!(rootRunner);
    expect(readlinkSync(join(home, ".local", "bin", "pnpm"))).toBe(join(rootOnlyDir, "pnpm"));

    // Non-Omarchy systems do not get <id>:link
    const debianInv = makeInventory("linux");
    expect(itemSteps(clickupfyItem, "debian", { arch: "x64", inventory: debianInv, home }).map((s) => s.id)).toEqual(["clickupfy"]);
    expect(itemSteps(pnpmItem, "debian", { arch: "x64", inventory: debianInv, home }).map((s) => s.id)).toEqual(["pnpm"]);
  });

  // SPECSFY: SPEC-0080 AC-001 US-001 FR-001
  test("link step fails with an error listing all tried paths when executable is missing", async () => {
    const home = makeTemp();
    const emptyDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "pnpm", "12.18.0");
    mkdirSync(emptyDir, { recursive: true });
    const step = omarchyLinkStep(pnpmItem, "pnpm@12.18.0", home, ["pnpm"]);
    const { runner } = fakeRunner(() => ({ code: 0, stdout: `${emptyDir}\n` }));

    let caught: Error | undefined;
    try {
      await step.action!(runner);
    } catch (e) {
      caught = e as Error;
    }
    expect(caught).toBeDefined();
    expect(caught!.message).toContain(join(emptyDir, "bin", "pnpm"));
    expect(caught!.message).toContain(join(emptyDir, "pnpm"));
    expect(caught!.message).toContain(join(emptyDir, "node_modules", ".bin", "pnpm"));
  });

  // SPECSFY: SPEC-0080 AC-002 US-001 FR-002
  test("AC-002: php links php and composer when omarchy.exposePhp is true, and unlinks them when false", async () => {
    const home = makeTemp();
    const inv = makeInventory("omarchy");

    const stepsOn = itemSteps(phpItem, "omarchy", { arch: "x64", inventory: inv, home, exposePhp: true });
    expect(stepsOn.map((s) => s.id)).toEqual(["php", "php:ini", "php:link"]);

    const phpDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0");
    makeExecutable(join(phpDir, "bin", "php"));
    makeExecutable(join(phpDir, "bin", "composer"));

    const { runner } = fakeRunner((cmd) => {
      if (cmd.argv[0] === "mise" && cmd.argv[1] === "where") return { code: 0, stdout: `${phpDir}\n` };
      return { code: 1 };
    });

    await stepsOn[2]!.action!(runner);
    expect(readlinkSync(join(home, ".local", "bin", "php"))).toBe(join(phpDir, "bin", "php"));
    expect(readlinkSync(join(home, ".local", "bin", "composer"))).toBe(join(phpDir, "bin", "composer"));

    const stepsOff = itemSteps(phpItem, "omarchy", { arch: "x64", inventory: inv, home, exposePhp: false });
    expect(stepsOff.map((s) => s.id)).toEqual(["php", "php:ini", "php:unlink"]);

    // Non-Omarchy never gets php:link or php:unlink
    const debianSteps = itemSteps(phpItem, "debian", { arch: "x64", inventory: makeInventory("linux"), home, exposePhp: true });
    expect(debianSteps.map((s) => s.id)).toEqual(["php", "php:ini"]);
  });

  // SPECSFY: SPEC-0080 AC-002 US-001 FR-002 FR-005
  test("AC-002: laravel-installer runs composer with isolated PHP bin first in PATH and links laravel when exposePhp is true", async () => {
    const home = makeTemp();
    const inv = makeInventory("omarchy");

    const stepsOn = itemSteps(laravelInstallerItem, "omarchy", { arch: "x64", inventory: inv, home, exposePhp: true });
    expect(stepsOn.map((s) => s.id)).toEqual(["laravel-installer", "laravel-installer:link"]);

    const expectedPhpBin = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "bin");
    const cmd = stepsOn[0]!.commands[0]!;
    expect(cmd.argv).toEqual([join(expectedPhpBin, "composer"), "global", "require", "--no-interaction", "laravel/installer:5.33.0"]);
    expect(cmd.env?.PATH?.split(":")[0]).toBe(expectedPhpBin);

    const laravelBin = join(home, ".config", "composer", "vendor", "bin", "laravel");
    makeExecutable(laravelBin);
    const { runner } = fakeRunner(() => ({ code: 0 }));
    await stepsOn[1]!.action!(runner);
    expect(readlinkSync(join(home, ".local", "bin", "laravel"))).toBe(laravelBin);

    // Custom COMPOSER_HOME is respected
    const customComposerHome = join(home, "custom-composer");
    const customLaravel = join(customComposerHome, "vendor", "bin", "laravel");
    makeExecutable(customLaravel);
    const customStep = omarchyComposerLinkStep("laravel-installer", "laravel", home, { COMPOSER_HOME: customComposerHome });
    await customStep.action!(runner);
    expect(readlinkSync(join(home, ".local", "bin", "laravel"))).toBe(customLaravel);

    // With exposePhp false: unlink step instead of link step
    const stepsOff = itemSteps(laravelInstallerItem, "omarchy", { arch: "x64", inventory: inv, home, exposePhp: false });
    expect(stepsOff.map((s) => s.id)).toEqual(["laravel-installer", "laravel-installer:unlink"]);

    // Fallback when php is not in ctx.inventory: resolves via mise where php
    const invWithoutPhp = makeInventory("omarchy", [laravelInstallerItem]);
    const fallbackSteps = itemSteps(laravelInstallerItem, "omarchy", { arch: "x64", inventory: invWithoutPhp, home, exposePhp: false });
    expect(fallbackSteps.map((s) => s.id)).toEqual(["laravel-installer", "laravel-installer:unlink"]);
    const resolvedPhpDir = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0");
    const { runner: fbRunner, calls: fbCalls } = fakeRunner((c) => {
      if (c.argv[0] === "mise" && c.argv[1] === "where") return { code: 0, stdout: `${resolvedPhpDir}\n` };
      return { code: 0, stdout: "ok\n" };
    });
    await fallbackSteps[0]!.action!(fbRunner);
    expect(fbCalls[0]?.argv).toEqual(["mise", "where", "php"]);
    expect(fbCalls[0]?.env).toEqual(omarchyMiseEnv(home));
    expect(fbCalls[1]?.argv).toEqual([join(resolvedPhpDir, "bin", "composer"), "global", "require", "--no-interaction", "laravel/installer:5.33.0"]);
    expect(fbCalls[1]?.env?.PATH?.split(":")[0]).toBe(join(resolvedPhpDir, "bin"));
  });

  // SPECSFY: SPEC-0080 AC-003 US-001 FR-003
  test("AC-003: linkIntoLocalBin preserves existing regular files and emits a warning, while replacing symlinks", () => {
    const home = makeTemp();
    const target = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "bin", "php");
    makeExecutable(target, "#!/bin/sh\necho mise-php\n");

    const localPhp = join(home, ".local", "bin", "php");
    makeExecutable(localPhp, "#!/bin/sh\necho user-php\n");

    const warnings: string[] = [];
    const res = linkIntoLocalBin(target, "php", home, (msg) => warnings.push(msg));
    expect(res.linked).toBe(false);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(localPhp);
    expect(lstatSync(localPhp).isSymbolicLink()).toBe(false);
    expect(readFileSync(localPhp, "utf8")).toContain("user-php");

    // Broken symlink IS replaced cleanly
    const broken = join(home, ".local", "bin", "composer");
    symlinkSync(join(home, "nonexistent", "composer"), broken);
    const warnings2: string[] = [];
    const res2 = linkIntoLocalBin(target, "composer", home, (msg) => warnings2.push(msg));
    expect(res2.linked).toBe(true);
    expect(warnings2).toHaveLength(0);
    expect(lstatSync(broken).isSymbolicLink()).toBe(true);
    expect(readlinkSync(broken)).toBe(target);
  });
});

describe("SPEC-0080 Lote 1 — Omarchy removal of managed symlinks (FR-010)", () => {
  // SPECSFY: SPEC-0080 FR-010
  test("removePlan removes managed symlinks in ~/.local/bin and never deletes regular files or foreign symlinks", async () => {
    const home = makeTemp();
    const localBin = join(home, ".local", "bin");
    mkdirSync(localBin, { recursive: true });

    const misePhp = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "bin", "php");
    const miseComposer = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "bin", "composer");
    const miseClickupfy = join(home, ".setupvibe", "omarchy", "mise", "installs", "npm-promovaweb-clickupfy", "1.2.0", "node_modules", ".bin", "clickupfy");
    const composerLaravel = join(home, ".config", "composer", "vendor", "bin", "laravel");

    // Deliberately create symlinks (even dangling, as happens after mise uninstall)
    symlinkSync(misePhp, join(localBin, "php"));
    symlinkSync(miseComposer, join(localBin, "composer"));
    symlinkSync(miseClickupfy, join(localBin, "clickupfy"));
    symlinkSync(composerLaravel, join(localBin, "laravel"));

    // Regular file for pnpm: must NOT be deleted
    makeExecutable(join(localBin, "pnpm"), "#!/bin/sh\necho user-pnpm\n");

    const plan = removePlan([phpItem, clickupfyItem, laravelInstallerItem, pnpmItem], "omarchy", { home });
    const { runner } = fakeRunner(() => ({ code: 0 }));
    for (const step of plan.steps) {
      if (step.action) await step.action(runner);
    }

    expect(existsSync(join(localBin, "php"))).toBe(false);
    expect(() => lstatSync(join(localBin, "php"))).toThrow();
    expect(() => lstatSync(join(localBin, "composer"))).toThrow();
    expect(() => lstatSync(join(localBin, "clickupfy"))).toThrow();
    expect(() => lstatSync(join(localBin, "laravel"))).toThrow();
    // Regular file preserved
    expect(existsSync(join(localBin, "pnpm"))).toBe(true);
    expect(readFileSync(join(localBin, "pnpm"), "utf8")).toContain("user-pnpm");

    // Foreign symlink pointing outside SetupVibe mise dir must NOT be deleted
    const foreignTarget = join(home, "custom-bin", "php");
    makeExecutable(foreignTarget);
    symlinkSync(foreignTarget, join(localBin, "php"));
    const phpPlan = removePlan([phpItem], "omarchy", { home });
    await phpPlan.steps[0]!.action!(runner);
    expect(lstatSync(join(localBin, "php")).isSymbolicLink()).toBe(true);
    expect(readlinkSync(join(localBin, "php"))).toBe(foreignTarget);
  });
});

describe("SPEC-0080 Lote 1 — Omarchy doctor findings (AC-007, FR-004)", () => {
  // SPECSFY: SPEC-0080 AC-007 US-001 FR-004
  test("AC-007: doctor warns for installed Omarchy items whose program is not in PATH", () => {
    const inv = makeInventory("omarchy");
    const selection = [
      { id: "clickupfy", version: "1.2.0", status: "ok" as const },
      { id: "pnpm", version: "12.18.0", status: "ok" as const },
      { id: "php", version: "8.6.0", status: "ok" as const },
      { id: "composer", version: "2.11.4", status: "ok" as const },
      { id: "laravel-installer", version: "5.33.0", status: "ok" as const },
    ];

    const findingsOn = setupvibeFindings({
      inventory: inv,
      supported: undefined,
      init: undefined,
      selection,
      home: "/h",
      path: "/usr/bin",
      exists: () => true,
      rcHasBlock: true,
      which: (cmd) => (cmd === "pnpm" ? "/h/.local/bin/pnpm" : null),
      exposePhp: true,
    });

    const clickupfyFinding = findingsOn.find((f) => f.id === "omarchy-path-clickupfy");
    expect(clickupfyFinding).toMatchObject({
      id: "omarchy-path-clickupfy",
      level: "warn",
      text: "clickupfy: installed, but clickupfy is not in PATH",
      fix: "setupvibe omarchy install clickupfy",
    });

    // pnpm is in PATH -> no finding
    expect(findingsOn.find((f) => f.id === "omarchy-path-pnpm")).toBeUndefined();

    // php, composer, laravel-installer with exposePhp=true -> install fix
    expect(findingsOn.find((f) => f.id === "omarchy-path-php")).toMatchObject({
      level: "warn",
      text: "php: installed, but php is not in PATH",
      fix: "setupvibe omarchy install php",
    });
    expect(findingsOn.find((f) => f.id === "omarchy-path-composer")).toMatchObject({
      level: "warn",
      text: "composer: installed, but composer is not in PATH",
      fix: "setupvibe omarchy install php",
    });
    expect(findingsOn.find((f) => f.id === "omarchy-path-laravel-installer")).toMatchObject({
      level: "warn",
      text: "laravel-installer: installed, but laravel is not in PATH",
      fix: "setupvibe omarchy install laravel-installer",
    });

    // With exposePhp=false: PHP family suggests omarchy.exposePhp true
    const findingsOff = setupvibeFindings({
      inventory: inv,
      supported: undefined,
      init: undefined,
      selection,
      home: "/h",
      path: "/usr/bin",
      exists: () => true,
      rcHasBlock: true,
      which: () => null,
      exposePhp: false,
    });

    for (const id of ["php", "composer", "laravel-installer"]) {
      const f = findingsOff.find((x) => x.id === `omarchy-path-${id}`);
      expect(f).toBeDefined();
      expect(f!.level).toBe("warn");
      expect(f!.fix).toContain("setupvibe config set omarchy.exposePhp true");
    }
    // clickupfy still suggests install even when exposePhp is false
    expect(findingsOff.find((f) => f.id === "omarchy-path-clickupfy")?.fix).toBe("setupvibe omarchy install clickupfy");

    // Failed items do not trigger omarchy-path-* findings
    const failedOnly = setupvibeFindings({
      inventory: inv,
      supported: undefined,
      init: undefined,
      selection: [{ id: "clickupfy", version: "1.2.0", status: "fail" }],
      home: "/h",
      path: "/usr/bin",
      exists: () => true,
      rcHasBlock: true,
      which: () => null,
      exposePhp: true,
    });
    expect(failedOnly.find((f) => f.id === "omarchy-path-clickupfy")).toBeUndefined();

    // Non-Omarchy edition never emits omarchy-path-* findings
    const linuxFindings = setupvibeFindings({
      inventory: makeInventory("linux"),
      supported: undefined,
      init: undefined,
      selection: [{ id: "clickupfy", version: "1.2.0", status: "ok" }],
      home: "/h",
      path: "/usr/bin",
      exists: () => true,
      rcHasBlock: true,
      which: () => null,
      exposePhp: true,
    });
    expect(linuxFindings.some((f) => f.id.startsWith("omarchy-path-"))).toBe(false);
  });
});

describe("SPEC-0080 Lote 4 — omarchyPathSteps and already-installed items", () => {
  // SPECSFY: SPEC-0080 AC-001 AC-002 US-001 FR-001 FR-002
  test("omarchyPathSteps returns php:link when exposePhp is true and php:unlink when false, removing only managed symlinks", async () => {
    const home = makeTemp();
    const localBin = join(home, ".local", "bin");
    mkdirSync(localBin, { recursive: true });
    const { runner } = fakeRunner(() => ({ code: 0 }));

    // promovaweb and pnpm always get <id>:link
    expect(omarchyPathSteps(clickupfyItem, "omarchy", { home }).map((s) => s.id)).toEqual(["clickupfy:link"]);
    expect(omarchyPathSteps(pnpmItem, "omarchy", { home }).map((s) => s.id)).toEqual(["pnpm:link"]);

    // php: link when exposePhp is true, unlink when false
    expect(omarchyPathSteps(phpItem, "omarchy", { home, exposePhp: true }).map((s) => s.id)).toEqual(["php:link"]);
    const phpUnlink = omarchyPathSteps(phpItem, "omarchy", { home, exposePhp: false });
    expect(phpUnlink.map((s) => s.id)).toEqual(["php:unlink"]);

    // Managed symlink for php is removed; regular file for composer is preserved
    const misePhp = join(home, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "bin", "php");
    makeExecutable(misePhp);
    symlinkSync(misePhp, join(localBin, "php"));
    makeExecutable(join(localBin, "composer"), "#!/bin/sh\necho user-composer\n");

    await phpUnlink[0]!.action!(runner);
    expect(() => lstatSync(join(localBin, "php"))).toThrow();
    expect(existsSync(join(localBin, "composer"))).toBe(true);
    expect(readFileSync(join(localBin, "composer"), "utf8")).toContain("user-composer");

    // Foreign symlink for php is preserved
    const foreignPhp = join(home, "custom-php", "php");
    makeExecutable(foreignPhp);
    symlinkSync(foreignPhp, join(localBin, "php"));
    await phpUnlink[0]!.action!(runner);
    expect(lstatSync(join(localBin, "php")).isSymbolicLink()).toBe(true);
    expect(readlinkSync(join(localBin, "php"))).toBe(foreignPhp);

    // laravel-installer: link when exposePhp is true, unlink when false
    expect(omarchyPathSteps(laravelInstallerItem, "omarchy", { home, exposePhp: true }).map((s) => s.id)).toEqual(["laravel-installer:link"]);
    const customComposerHome = join(home, "custom-composer");
    const laravelUnlink = omarchyPathSteps(laravelInstallerItem, "omarchy", {
      home,
      exposePhp: false,
      env: { COMPOSER_HOME: customComposerHome },
    });
    expect(laravelUnlink.map((s) => s.id)).toEqual(["laravel-installer:unlink"]);

    // Managed laravel symlink in custom COMPOSER_HOME is removed
    const customLaravel = join(customComposerHome, "vendor", "bin", "laravel");
    makeExecutable(customLaravel);
    symlinkSync(customLaravel, join(localBin, "laravel"));
    await laravelUnlink[0]!.action!(runner);
    expect(() => lstatSync(join(localBin, "laravel"))).toThrow();

    // Managed laravel symlink in default ~/.config/composer/vendor/bin is also removed
    const defaultLaravel = join(home, ".config", "composer", "vendor", "bin", "laravel");
    makeExecutable(defaultLaravel);
    symlinkSync(defaultLaravel, join(localBin, "laravel"));
    await laravelUnlink[0]!.action!(runner);
    expect(() => lstatSync(join(localBin, "laravel"))).toThrow();

    // Foreign laravel symlink is preserved
    const foreignLaravel = join(home, "other-bin", "laravel");
    makeExecutable(foreignLaravel);
    symlinkSync(foreignLaravel, join(localBin, "laravel"));
    await laravelUnlink[0]!.action!(runner);
    expect(lstatSync(join(localBin, "laravel")).isSymbolicLink()).toBe(true);
    expect(readlinkSync(join(localBin, "laravel"))).toBe(foreignLaravel);

    // Other items and non-Omarchy systems return empty
    expect(omarchyPathSteps(composerItem, "omarchy", { home, exposePhp: true })).toEqual([]);
    expect(omarchyPathSteps(phpItem, "debian", { home, exposePhp: true })).toEqual([]);
    expect(omarchyPathSteps(clickupfyItem, "debian", { home })).toEqual([]);
    expect(omarchyPathSteps(laravelInstallerItem, "arch", { home, exposePhp: false })).toEqual([]);
  });

  // SPECSFY: SPEC-0080 AC-001 AC-002 US-001 FR-001 FR-002
  test("alreadyInstalledPathSteps builds <id>:link and <id>:unlink steps for already-installed Omarchy items and nothing outside Omarchy", () => {
    const home = makeTemp();

    const stepsOn = alreadyInstalledPathSteps(
      [clickupfyItem, pnpmItem, phpItem, composerItem, laravelInstallerItem],
      "omarchy",
      { home, exposePhp: true },
    );
    expect(stepsOn.map((s) => s.id)).toEqual(["clickupfy:link", "pnpm:link", "php:link", "laravel-installer:link"]);

    const stepsOff = alreadyInstalledPathSteps(
      [clickupfyItem, phpItem, laravelInstallerItem],
      "omarchy",
      { home, exposePhp: false },
    );
    expect(stepsOff.map((s) => s.id)).toEqual(["clickupfy:link", "php:unlink", "laravel-installer:unlink"]);

    // Non-Omarchy systems get no extra steps for already-installed items
    expect(alreadyInstalledPathSteps([clickupfyItem, pnpmItem, phpItem, laravelInstallerItem], "debian", { home, exposePhp: true })).toEqual([]);
    expect(alreadyInstalledPathSteps([clickupfyItem, pnpmItem, phpItem, laravelInstallerItem], "ubuntu", { home, exposePhp: false })).toEqual([]);
  });
});
