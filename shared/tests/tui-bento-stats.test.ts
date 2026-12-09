import "../../linux/src/edition.ts";
/**
 * Spec 0053 in the TUI: the cards of the Bundles view without meter, count,
 * "partial" or "Missing:", with the tools of the bundle; the header of the
 * view with figures in place of the bar; the key i called "install". The CLI
 * runner is replaced, so nothing is installed.
 */
import { afterAll, afterEach, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { bundleTuiDeps } from "../tui/bundles.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as otherManager from "../ops/other-manager.ts";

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

beforeAll(() => {
  spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
  spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
  dir = mkdtempSync(join(tmpdir(), "sv-tui-bento-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  bundleTuiDeps.run = async () => ({ code: 0, out: JSON.stringify({ ok: true, data: { results: [] } }) });
  // Base partly installed, at the pinned version: a partial bundle on screen.
  const pinned = (JSON.parse(readFileSync(join(import.meta.dir, "../../linux/inventory.json"), "utf8")) as { items: Array<{ id: string; version: string }> }).items.find((i) => i.id === "zsh")!.version;
  writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: [{ id: "zsh", version: pinned, status: "ok" }] }));
});
afterAll(() => {
  // Spies replace module exports for the whole process: restore them so the
  // next test file reads the real functions.
  mock.restore();
  bundleTuiDeps.run = original;
  rmSync(dir, { recursive: true, force: true });
  delete process.env[HOME_VARIABLE];
  delete process.env.SETUPVIBE_LANG;
});

async function open(width: number, height: number) {
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: "night", mouse: true } }));
  const setup = await createTestRenderer({ width, height });
  const closed = mountTui(setup.renderer, {});
  await setup.renderOnce();
  setup.mockInput.pressKey("1");
  await setup.renderOnce();
  return { setup, closed };
}

describe("Bundles view without progress (spec 0053)", () => {
  let t: { setup: TestRendererSetup; closed: Promise<void> } | undefined;
  afterEach(async () => {
    if (!t) return;
    t.setup.renderer.destroy();
    await t.closed.catch(() => undefined);
    t = undefined;
  });

  // SPECSFY: SPEC-0053 AC-008 US-003 FR-005 FR-001
  test("AC-008: the cards have no meter, count, partial or Missing, show the tools, and i is install", async () => {
    t = await open(130, 40);
    const frame = t.setup.captureCharFrame();
    const lines = frame.split("\n");
    // The grid: from the title of the view to the panel of the selected bundle.
    const start = lines.findIndex((l) => l.includes("Kits ·"));
    const end = lines.findIndex((l, i) => i > start && /^ ╰/.test(l));
    const grid = lines.slice(start + 2, end).join("\n");
    expect(grid).toContain("Base");
    expect(grid).toMatch(/\b\d+\/\d+\b/);
    expect(grid).not.toContain("━");
    expect(frame).not.toContain("Missing:");
    expect(frame).not.toMatch(/install missing/i);
    // The tools of the bundle, by id.
    expect(grid).toContain("build-deps, mise, zsh");
    expect(grid).toMatch(/php-build-deps|composer/);
    expect(frame).toMatch(/i\s+install\b/);
    // The bundle screen keeps the state of each item and shows the tools table.
    t.setup.mockInput.pressEnter();
    await t.setup.renderOnce();
    const screen = t.setup.captureCharFrame();
    expect(screen).toMatch(/\d+\/\d+/);
    expect(screen).toMatch(/available|installed/);
    expect(screen).toMatch(/Method/i);
  });

  // SPECSFY: SPEC-0053 AC-009 US-003 FR-005 FR-006 NFR-001
  test("AC-009: the header of the view shows figures instead of the bar and fits the reference sizes", async () => {
    for (const [width, height] of [[80, 24], [100, 30], [130, 40]] as const) {
      t = await open(width, height);
      const lines = t.setup.captureCharFrame().split("\n").filter((_, i, all) => i < all.length - 1 || all[i] !== "");
      expect(lines.length, `${width}x${height}`).toBe(height);
      const title = lines.findIndex((l) => l.includes("Kits ·"));
      const head = lines[title + 1] ?? "";
      expect(head, `${width}x${height}`).not.toContain("━");
      expect(head, `${width}x${height}`).toMatch(/\d+ kits/);
      expect(head, `${width}x${height}`).toMatch(/\d+ complete/);
      t.setup.renderer.destroy();
      await t.closed.catch(() => undefined);
      t = undefined;
    }
  });
});
