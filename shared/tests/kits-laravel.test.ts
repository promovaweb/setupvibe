/**
 * Tests for SPEC-0085: Laravel PHP, Go and Rust kits, legacy `laravel` alias
 * and updated `essencial` profile (Node, Go, Python, uv, Tailscale; without PHP).
 */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { edition, type EditionId } from "../core/app/edition.ts";
import { profileItems, resolveInstall, type Inventory, type Item, type System } from "../inventory.ts";
import { selectItems } from "../auto/selection.ts";
import { autoPlan, DOCKER_DESKTOP_WAIT, swarmSteps } from "../auto/plan.ts";
import { resolveAnswers } from "../auto/answers.ts";
import { describeCmd, dryRunner } from "../exec/runner.ts";
import { BUNDLES, bundleProblems, bundlesFor, resolveBundleId } from "../bundles.ts";
import { bundleCommand, bundleDeps } from "../commands/bundle.ts";
import { bundlesData } from "../service/api/routes/modules.ts";
import { omarchyPathSteps } from "../install/methods.ts";
import { removePlan } from "../ops/inventory-ops.ts";
import { setupvibeFindings } from "../ops/maintenance.ts";
import type { Context } from "../core/cli/registry.ts";

const inv = (id: EditionId) => edition(id).inventory as Inventory;

const ALL_EDITIONS: Array<{ edition: EditionId; system: System; headless: boolean }> = [
  { edition: "remote", system: "debian", headless: true },
  { edition: "macos", system: "macos", headless: false },
  { edition: "windows", system: "windows", headless: false },
  { edition: "wsl", system: "wsl", headless: false },
  { edition: "omarchy", system: "omarchy", headless: false },
  { edition: "linux", system: "ubuntu", headless: false },
  { edition: "server", system: "debian", headless: true },
];

describe("SPEC-0085: AC-001 Laravel kits", () => {
  // SPECSFY: SPEC-0085 AC-001 US-001 FR-001 NFR-001
  test("shared/bundles.json defines laravel-php, laravel-go and laravel-rust with bilingual metadata", () => {
    const inventories: Partial<Record<EditionId, Inventory>> = {
      linux: inv("linux"),
      remote: inv("remote"),
      macos: inv("macos"),
      omarchy: inv("omarchy"),
      server: inv("server"),
    };
    expect(bundleProblems(BUNDLES, inventories)).toEqual([]);

    const ids = BUNDLES.bundles.map((b) => b.id);
    expect(ids).toContain("laravel-php");
    expect(ids).toContain("laravel-go");
    expect(ids).toContain("laravel-rust");
    expect(ids).not.toContain("laravel");

    const phpKit = BUNDLES.bundles.find((b) => b.id === "laravel-php")!;
    const goKit = BUNDLES.bundles.find((b) => b.id === "laravel-go")!;
    const rustKit = BUNDLES.bundles.find((b) => b.id === "laravel-rust")!;

    expect(phpKit.items).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm", "carbon"]);
    expect(goKit.items).toEqual(["go", "build-deps", "laravel-installer", "node", "pnpm"]);
    expect(rustKit.items).toEqual(["rust", "build-deps", "laravel-installer", "node", "pnpm"]);

    for (const kit of [phpKit, goKit, rustKit]) {
      expect(kit.name["pt-BR"].trim().length).toBeGreaterThan(0);
      expect(kit.name.en.trim().length).toBeGreaterThan(0);
      expect(kit.description["pt-BR"].trim().length).toBeGreaterThan(0);
      expect(kit.description.en.trim().length).toBeGreaterThan(0);
      expect(kit.details).toBeDefined();
    }
  });

  // SPECSFY: SPEC-0085 AC-001 US-001 FR-001 NFR-001
  test("bundle list shows laravel-php, laravel-go and laravel-rust without listing legacy laravel", async () => {
    const linuxBundles = bundlesFor("linux", inv("linux"));
    const linuxIds = linuxBundles.map((b) => b.id);
    expect(linuxIds).toContain("laravel-php");
    expect(linuxIds).toContain("laravel-go");
    expect(linuxIds).toContain("laravel-rust");
    expect(linuxIds).not.toContain("laravel");

    const omarchyBundles = bundlesFor("omarchy", inv("omarchy"));
    expect(omarchyBundles.map((b) => b.id)).toContain("laravel-php");
    expect(omarchyBundles.find((b) => b.id === "laravel-php")?.items).toEqual([
      "php-build-deps",
      "php",
      "composer",
      "laravel-installer",
      "node",
      "pnpm",
      "carbon",
    ]);
  });

  // SPECSFY: SPEC-0085 AC-001 US-001 FR-001 NFR-001
  test("selecting laravel-go or laravel-rust does not pull php or composer", () => {
    const goKit = BUNDLES.bundles.find((b) => b.id === "laravel-go")!;
    const rustKit = BUNDLES.bundles.find((b) => b.id === "laravel-rust")!;

    const goSel = selectItems({ inventory: inv("linux"), system: "ubuntu", headless: false, ids: goKit.items });
    const goIds = goSel.items.map((i) => i.id);
    expect(goIds).toContain("go");
    expect(goIds).toContain("laravel-installer");
    expect(goIds).toContain("node");
    expect(goIds).toContain("pnpm");
    expect(goIds).not.toContain("php");
    expect(goIds).not.toContain("composer");
    expect(goIds).not.toContain("php-build-deps");

    const rustSel = selectItems({ inventory: inv("linux"), system: "ubuntu", headless: false, ids: rustKit.items });
    const rustIds = rustSel.items.map((i) => i.id);
    expect(rustIds).toContain("rust");
    expect(rustIds).toContain("laravel-installer");
    expect(rustIds).toContain("node");
    expect(rustIds).toContain("pnpm");
    expect(rustIds).not.toContain("php");
    expect(rustIds).not.toContain("composer");
    expect(rustIds).not.toContain("php-build-deps");
  });
});

describe("SPEC-0085: AC-002 Essencial profile across all seven editions", () => {
  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("essencial excludes php-build-deps, php and composer and includes node, go, python, uv and tailscale when available", () => {
    for (const { edition: ed, system, headless } of ALL_EDITIONS) {
      const inventory = inv(ed);
      const profileIds = profileItems(inventory, "essencial");
      const sel = selectItems({ inventory, system, headless, profile: "essencial" });
      const selectedIds = sel.items.map((i) => i.id);

      for (const removed of ["php-build-deps", "php", "composer"]) {
        expect(profileIds, `${ed}: profile should not include ${removed}`).not.toContain(removed);
        expect(selectedIds, `${ed}: selection should not include ${removed}`).not.toContain(removed);
      }

      for (const wanted of ["node", "go", "python", "uv", "tailscale"]) {
        const item = inventory.items.find((i) => i.id === wanted);
        if (!item) continue;
        expect(profileIds, `${ed}: profile should include ${wanted}`).toContain(wanted);
        const entry = resolveInstall(item, system);
        if (entry && entry.method !== "unsupported" && entry.method !== "preinstalled") {
          expect(selectedIds, `${ed} (${system}): selection should include ${wanted}`).toContain(wanted);
        }
      }
    }
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("remoto profile inherits tailscale from essencial without duplicating it", () => {
    for (const ed of ["linux", "omarchy"] as const) {
      const inventory = inv(ed);
      expect(inventory.profiles.remoto?.extends).toBe("essencial");
      expect(inventory.profiles.remoto?.items).not.toContain("tailscale");
      expect(profileItems(inventory, "remoto")).toContain("tailscale");
    }
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-004 NFR-001
  test("doctor does not flag php or composer already installed outside essencial", () => {
    const inventory = inv("linux");
    const findings = setupvibeFindings({
      inventory,
      supported: "ubuntu",
      init: {
        done: true,
        version: "2.0.0",
        system: "ubuntu",
        at: "2026-12-19T00:00:00.000Z",
        prerequisites: inventory.items.filter((i) => i.initOnly).map((i) => i.id),
      },
      selection: [
        { id: "php", version: inventory.items.find((i) => i.id === "php")!.version },
        { id: "composer", version: inventory.items.find((i) => i.id === "composer")!.version },
      ],
      home: "/home/test",
      rcHasBlock: true,
    });
    const phpProblems = findings.filter((f) => (f.id.includes("php") || f.id.includes("composer")) && f.level !== "ok");
    expect(phpProblems).toEqual([]);
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("docker is in essencial on remote (debian and wsl), macos, omarchy, linux and server, and unavailable on windows", () => {
    const dockerTargets: Array<{ edition: EditionId; system: System; headless: boolean }> = [
      { edition: "remote", system: "debian", headless: true },
      { edition: "remote", system: "wsl", headless: true },
      { edition: "macos", system: "macos", headless: false },
      { edition: "omarchy", system: "omarchy", headless: false },
      { edition: "linux", system: "ubuntu", headless: false },
      { edition: "server", system: "debian", headless: true },
    ];
    for (const { edition: ed, system, headless } of dockerTargets) {
      const inventory = inv(ed);
      expect(profileItems(inventory, "essencial"), `${ed} (${system}): profile`).toContain("docker");
      const sel = selectItems({ inventory, system, headless, profile: "essencial" });
      if (ed === "omarchy") {
        expect(sel.skipped.some((s) => s.id === "docker")).toBe(true);
      } else {
        expect(sel.items.map((i) => i.id), `${ed} (${system}): selected`).toContain("docker");
      }
    }

    // Windows native edition does not include docker; in base catalog docker is unsupported on windows.
    const winSel = selectItems({ inventory: inv("windows"), system: "windows", headless: false, profile: "essencial" });
    expect(winSel.items.map((i) => i.id)).not.toContain("docker");
    const baseWinSel = selectItems({ inventory: inv("linux"), system: "windows", headless: false, profile: "essencial" });
    expect(baseWinSel.items.map((i) => i.id)).not.toContain("docker");
    expect(baseWinSel.skipped.some((s) => s.id === "docker")).toBe(true);
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("swarm-init and swarm-network run in all Docker editions (remote, wsl, macos, omarchy, linux, server) and not on windows", () => {
    const cases: Array<{ edition: EditionId; system: System; headless: boolean; expectSwarm: boolean }> = [
      { edition: "remote", system: "debian", headless: true, expectSwarm: true },
      { edition: "remote", system: "wsl", headless: true, expectSwarm: true },
      { edition: "macos", system: "macos", headless: false, expectSwarm: true },
      { edition: "omarchy", system: "omarchy", headless: false, expectSwarm: true },
      { edition: "linux", system: "ubuntu", headless: false, expectSwarm: true },
      { edition: "server", system: "debian", headless: true, expectSwarm: true },
      { edition: "windows", system: "windows", headless: false, expectSwarm: false },
    ];
    for (const { edition: ed, system, headless, expectSwarm } of cases) {
      const inventory = inv(ed);
      const selection = selectItems({ inventory, system, headless, profile: "essencial" });
      const plan = autoPlan({
        inventory,
        edition: ed,
        system,
        arch: "amd64",
        distro: { distro: system, codename: "stable" },
        variant: ed === "remote" ? "remote-headless" : ed === "server" ? "remote-exposed" : "local",
        user: "dev",
        userHasKey: true,
        initDone: true,
        memoryGb: 8,
        answers: resolveAnswers({}, {}),
        selection,
        createdNopasswd: false,
        home: "/home/dev",
        shell: false,
      });
      const stepIds = plan.steps.map((s) => s.id);
      if (expectSwarm) {
        expect(stepIds, `${ed} (${system}): swarm-init`).toContain("swarm-init");
        expect(stepIds, `${ed} (${system}): swarm-network`).toContain("swarm-network");
      } else {
        expect(stepIds).not.toContain("swarm-init");
        expect(stepIds).not.toContain("swarm-network");
      }
    }
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("macos swarm-init waits for Docker Desktop without sudo and runs plain docker swarm init (Docker Desktop VM); omarchy ensures docker service is active", () => {
    const macSteps = swarmSteps(resolveAnswers({}, {}), "macos");
    const macInit = macSteps.find((s) => s.id === "swarm-init")!;
    const macNet = macSteps.find((s) => s.id === "swarm-network")!;
    expect(macInit.skipIf?.sudo).toBeUndefined();
    expect(describeCmd(macInit.skipIf!)).toContain("grep -qx active");
    expect(macInit.commands.every((c) => !c.sudo)).toBe(true);
    expect(macNet.commands.every((c) => !c.sudo)).toBe(true);
    const macInitText = macInit.commands.map(describeCmd).join("\n");
    expect(macInitText).toContain("abra o Docker Desktop e rode de novo");
    expect(DOCKER_DESKTOP_WAIT).toContain("abra o Docker Desktop e rode de novo");
    expect(macInitText).toContain("docker swarm init");
    expect(macInitText).not.toContain("--advertise-addr");

    const omarchySteps = swarmSteps(resolveAnswers({}, {}), "omarchy");
    const omarchyInit = omarchySteps.find((s) => s.id === "swarm-init")!;
    const omarchyText = omarchyInit.commands.map(describeCmd).join("\n");
    expect(omarchyText).toContain("systemctl is-active --quiet docker");
    expect(omarchyText).toContain("docker swarm init");
  });

  // SPECSFY: SPEC-0085 AC-002 US-002 FR-003 NFR-001
  test("omarchy links and unlinks go (go, gofmt), python (python, python3, pip, pip3) and uv (uv, uvx) without touching user files", async () => {
    const omarchyInv = inv("omarchy");
    const byId = (id: string) => omarchyInv.items.find((i) => i.id === id) as Item;
    const expected: Array<[string, string[]]> = [
      ["go", ["go", "gofmt"]],
      ["python", ["python", "python3", "pip", "pip3"]],
      ["uv", ["uv", "uvx"]],
    ];

    const tmpBase = join(process.cwd(), "node_modules", ".tmp-l10b-omarchy-links");
    mkdirSync(tmpBase, { recursive: true });
    const home = mkdtempSync(join(tmpBase, "home-"));
    try {
      const localBin = join(home, ".local", "bin");
      const miseBin = join(home, ".setupvibe", "omarchy", "mise", "installs", "bin");
      mkdirSync(localBin, { recursive: true });
      mkdirSync(miseBin, { recursive: true });

      for (const [id, bins] of expected) {
        const item = byId(id);
        expect(item, `omarchy should have ${id}`).toBeDefined();

        const linkSteps = omarchyPathSteps(item, "omarchy", { home });
        expect(linkSteps.map((s) => s.id), id).toEqual([`${id}:link`]);
        for (const bin of bins) {
          expect(linkSteps[0]!.actionDescription, `${id} link ${bin}`).toContain(bin);
        }

        const rem = removePlan([item], "omarchy", { home });
        expect(rem.refused, id).toEqual([]);
        expect(rem.steps).toHaveLength(1);
        expect(rem.steps[0]!.action).toBeDefined();
        for (const bin of bins) {
          expect(rem.steps[0]!.actionDescription, `${id} unlink ${bin}`).toContain(bin);
        }

        // Managed symlink pointing into ~/.setupvibe/omarchy/mise is removed; a user regular file is preserved.
        const managedTarget = join(miseBin, bins[0]!);
        writeFileSync(managedTarget, "#!/bin/sh\n");
        const managedLink = join(localBin, bins[0]!);
        symlinkSync(managedTarget, managedLink);

        const userFile = join(localBin, bins[1]!);
        writeFileSync(userFile, "#!/bin/sh\n# user owned\n");

        await rem.steps[0]!.action!(dryRunner());

        expect(existsSync(managedLink), `${id}: managed symlink ${bins[0]} should be removed`).toBe(false);
        expect(lstatSync(userFile).isFile(), `${id}: user file ${bins[1]} must stay intact`).toBe(true);
        expect(readFileSync(userFile, "utf8")).toContain("user owned");
      }
    } finally {
      rmSync(home, { recursive: true, force: true });
      rmSync(tmpBase, { recursive: true, force: true });
    }
  });
});

describe("SPEC-0085: AC-003 Legacy laravel alias", () => {
  // SPECSFY: SPEC-0085 AC-003 US-003 FR-002 NFR-001
  test("resolveBundleId maps laravel to laravel-php", () => {
    expect(resolveBundleId("laravel")).toBe("laravel-php");
    expect(resolveBundleId("laravel-php")).toBe("laravel-php");
    expect(resolveBundleId("laravel-go")).toBe("laravel-go");
    expect(resolveBundleId("laravel-rust")).toBe("laravel-rust");
  });

  // SPECSFY: SPEC-0085 AC-003 US-003 FR-002 NFR-001
  test("bundle show laravel and bundle install laravel --dry-run resolve to laravel-php", async () => {
    const cmd = bundleCommand("linux")!;
    const show = cmd.subcommands!.find((c) => c.name === "show")!;
    const install = cmd.subcommands!.find((c) => c.name === "install")!;

    const showRes = (await show.run!({
      args: ["laravel"],
      options: {},
      flags: { json: true },
      path: ["bundle", "show"],
    } as unknown as Context)) as { code?: number; data: { bundle: { id: string; items: Array<{ id: string }> } } };

    expect(showRes.code ?? 0).toBe(0);
    expect(showRes.data.bundle.id).toBe("laravel-php");
    expect(showRes.data.bundle.items.map((i) => i.id)).toEqual([
      "php-build-deps",
      "php",
      "composer",
      "laravel-installer",
      "node",
      "pnpm",
      "carbon",
    ]);

    const origInstall = bundleDeps.install;
    const calls: string[][] = [];
    bundleDeps.install = async (_ctx, ids) => {
      calls.push(ids);
      return { code: 0, data: { steps: [] }, text: "ok" };
    };
    try {
      const instRes = (await install.run!({
        args: ["laravel"],
        options: { "dry-run": true },
        flags: { json: true },
        path: ["bundle", "install"],
      } as unknown as Context)) as { code?: number; data: { bundle: { id: string } } };
      expect(instRes.code ?? 0).toBe(0);
      expect(instRes.data.bundle.id).toBe("laravel-php");
      expect(calls.length).toBeLessThanOrEqual(1);
    } finally {
      bundleDeps.install = origInstall;
    }
  });

  // SPECSFY: SPEC-0085 AC-003 US-003 FR-002 NFR-001
  test("API bundlesData resolves legacy laravel id to laravel-php", () => {
    const res = bundlesData("linux", "laravel") as { bundle?: { id: string } };
    expect(res.bundle?.id).toBe("laravel-php");
  });
});

describe("SPEC-0085: AC-004 Documentation pages", () => {
  // SPECSFY: SPEC-0085 AC-004 US-001 FR-005 NFR-002
  test("kit pages exist for laravel-php, laravel-go and laravel-rust in pt-BR and en", () => {
    for (const slug of ["laravel-php", "laravel-go", "laravel-rust"]) {
      expect(existsSync(join(process.cwd(), "docs", "kits", `${slug}.md`)), `docs/kits/${slug}.md`).toBe(true);
      expect(existsSync(join(process.cwd(), "docs", "en", "kits", `${slug}.md`)), `docs/en/kits/${slug}.md`).toBe(true);
    }
  });
});
