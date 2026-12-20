import "../../linux/src/edition.ts";
/**
 * The Bundles view of the Inventory module of the TUI (spec 0051): the
 * cards (without a meter since spec 0053), the switch to the tools with v, the bundle screen
 * with items left out by space, and the install with plan, confirmation,
 * progress and result. The CLI runner is replaced, so nothing is installed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { bundleTuiDeps } from "../tui/bundles.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as otherManager from "../ops/other-manager.ts";

/** The same machine everywhere, so the reference frames do not depend on the computer that runs them. */
const DEBIAN: DetectedSystem = {
  system: "debian",
  id: "debian",
  name: "Debian GNU/Linux 13 (trixie)",
  version: "13",
  arch: "x64",
  wsl: false,
  headless: true,
  publicIp: false,
  variant: "remote-headless",
  distro: { distro: "debian", codename: "trixie" },
};

let dir: string;
const original = bundleTuiDeps.run;
const runs: string[][] = [];

beforeAll(() => {
  spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
  spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
  dir = mkdtempSync(join(tmpdir(), "sv-tui-bundles-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  bundleTuiDeps.run = async (args) => {
    runs.push(args);
    const dry = args.includes("--dry-run");
    return { code: 0, out: JSON.stringify({ ok: true, data: dry ? { dryRun: true, steps: [{ id: "php-build-deps", description: "Install php-build-deps" }, { id: "composer", description: "Install composer" }] } : { results: [] } }) };
  };
});
afterAll(() => {
  // The spies replace module exports for the whole process; without this the
  // next test file would still read the mocked otherManagerPath.
  mock.restore();
  bundleTuiDeps.run = original;
  rmSync(dir, { recursive: true, force: true });
  delete process.env[HOME_VARIABLE];
  delete process.env.SETUPVIBE_LANG;
});

async function open(width: number, height: number, theme?: string) {
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: theme ?? "night", mouse: true } }));
  const setup = await createTestRenderer({ width, height });
  const closed = mountTui(setup.renderer, {});
  await setup.renderOnce();
  setup.mockInput.pressKey("1");
  await setup.renderOnce();
  return { setup, closed };
}
async function close(t: { setup: TestRendererSetup; closed: Promise<void> }) {
  t.setup.renderer.destroy();
  await t.closed.catch(() => undefined);
}

describe("Bundles view", () => {
  let t: { setup: TestRendererSetup; closed: Promise<void> };
  const frame = () => t.setup.captureCharFrame();
  const press = async (key: string) => {
    t.setup.mockInput.pressKey(key);
    await t.setup.renderOnce();
  };
  afterEach(async () => {
    if (t) await close(t);
  });

  // SPECSFY: SPEC-0051 AC-018 US-003 FR-007 NFR-003
  test("AC-018: the Inventory opens on the bundles and v switches to the tools and back", async () => {
    t = await open(130, 40);
    const bundles = frame();
    for (const name of ["Kits", "Base", "Laravel", "AI", "Documents"]) expect(bundles).toContain(name);
    // Spec 0053 / 0058: figures in the header.
    expect(bundles).toMatch(/\d+ kits/);
    await press("v");
    const tools = frame();
    expect(tools).toContain("Categories");
    expect(tools).not.toContain("Laravel");
    await press("v");
    expect(frame()).toContain("Laravel");
  });

  // SPECSFY: SPEC-0051 AC-019 US-002 FR-007 NFR-001
  test("AC-019: installing a bundle plans first, then runs with the excluded items", async () => {
    runs.length = 0;
    t = await open(130, 40);
    // Base, Laravel: the second card.
    await press("l");
    t.setup.mockInput.pressEnter();
    await t.setup.renderOnce();
    expect(frame()).toContain("pnpm");
    // Down to pnpm, the last item of Laravel, and leave it out.
    for (let i = 0; i < 5; i++) await press("j");
    await press(" ");
    await press("i");
    await Bun.sleep(20);
    await t.setup.renderOnce();
    expect(runs.at(-1)).toEqual(["bundle", "install", "laravel-php", "--exclude", "pnpm", "--dry-run", "--json"]);
    expect(frame()).toMatch(/2 steps|Install composer/);
    await press("i");
    await Bun.sleep(20);
    await t.setup.renderOnce();
    expect(runs.at(-1)).toEqual(["bundle", "install", "laravel-php", "--exclude", "pnpm", "--json"]);
    expect(frame()).toMatch(/✓|done/);
  });

  // SPECSFY: SPEC-0051 AC-020 US-003 FR-007 NFR-002
  test("AC-020: the bundles view fits the reference sizes", async () => {
    for (const [width, height, theme] of [[80, 24, "night"], [100, 30, "day"], [130, 40, "night"], [200, 60, "day"]] as const) {
      t = await open(width, height, theme);
      const lines = frame().split("\n").filter((_, i, all) => i < all.length - 1 || all[i] !== "");
      const text = lines.join("\n");
      expect(text, `${width}x${height}`).toContain("SetupVibe");
      expect(text, `${width}x${height}`).toMatch(/v\s+tools/i);
      expect(text, `${width}x${height}`).toMatch(/Base/);
      expect(text, `${width}x${height}`).toMatch(/Laravel/);
      expect(lines.length).toBe(height);
      // Versioned reference frames (TUI.md): the panels without the header line, which carries the clock.
      if (theme === "night" || width === 100) {
        const panels = lines.slice(2).map((l) => l.trimEnd()).join("\n") + "\n";
        const file = Bun.file(new URL(`./tui-frames/bundles-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_INVENTORY_FRAMES === "1") await Bun.write(file, panels);
        expect(await file.exists(), `missing reference frame bundles-${width}x${height}.txt`).toBe(true);
        expect(panels).toBe(await file.text());
      }
      await close(t);
      t = undefined as never;
    }
  });

  // SPECSFY: SPEC-0058 AC-007 US-003 FR-005 FR-006 NFR-003
  test("AC-007: bundle cards show icon, title, description, tools and summarized done/total state", async () => {
    t = await open(130, 40);
    const screen = frame();
    expect(screen).toContain("Base");
    expect(screen).toContain("build-deps");
    expect(screen).toMatch(/\d+\/\d+/);
  });

  // SPECSFY: SPEC-0058 AC-008 US-003 FR-005 FR-006
  test("AC-008: bundle screen renders tools table with column headers, installed version, status and method", async () => {
    t = await open(130, 40);
    await press("l");
    t.setup.mockInput.pressEnter();
    await t.setup.renderOnce();
    const lines = frame().split("\n");
    const panelStart = lines.findIndex((l) => l.includes("Laravel PHP ·"));
    const panel = lines.slice(panelStart).join("\n");
    expect(panel).toMatch(/Tool|Item/i);
    expect(panel).not.toMatch(/Pinned/i);
    expect(panel).toMatch(/Installed/i);
    expect(panel).toMatch(/Status/i);
    expect(panel).toMatch(/Method/i);
    expect(panel).toContain("composer");
    expect(panel).toMatch(/mise|apt|script|composer/);
  });
});
