import "../../linux/src/edition.ts";
/**
 * The item screen of the Inventory module of the TUI (spec 0052): the long
 * description, the install date, the binary, the documentation, the
 * relations, the bundles and the terminal command of the item, with the
 * actions of before, in the reference sizes. The CLI runner is never called.
 */
import { afterAll, beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as otherManager from "../ops/other-manager.ts";
import { itemInfoDeps } from "../item-info.ts";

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
const which = itemInfoDeps.which;
beforeAll(() => {
  spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
  spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
  itemInfoDeps.which = (name) => (name === "composer" ? "/home/ana/.local/bin/composer" : null);
  dir = mkdtempSync(join(tmpdir(), "sv-tui-item-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: [{ id: "composer", version: "0", status: "ok", at: "2026-12-01T10:00:00.000Z" }] }));
});
afterAll(() => {
  // Spies replace module exports for the whole process: restore them so the
  // next test file reads the real functions.
  mock.restore();
  itemInfoDeps.which = which;
  rmSync(dir, { recursive: true, force: true });
  delete process.env[HOME_VARIABLE];
  delete process.env.SETUPVIBE_LANG;
});

const flat = (frame: string) => frame.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ");

async function openComposer(width: number, height: number) {
  writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: "night", mouse: true } }));
  const setup = await createTestRenderer({ width, height });
  const closed = mountTui(setup.renderer, { initialTab: "inventory" });
  const press = async (key: string) => {
    if (key === "return") setup.mockInput.pressEnter();
    else setup.mockInput.pressKey(key);
    await setup.renderOnce();
  };
  await setup.renderOnce();
  await press("v");
  // Languages is the second category; walk down to Composer.
  await press("l");
  for (let i = 0; i < 40 && !/│ Composer\s{2,}composer\b/.test(setup.captureCharFrame()); i++) await press("j");
  await press("return");
  return { setup, closed, press, frame: () => setup.captureCharFrame() };
}
async function close(t: { setup: TestRendererSetup; closed: Promise<void> }) {
  t.setup.renderer.destroy();
  await t.closed.catch(() => undefined);
}

describe("item screen", () => {
  // SPECSFY: SPEC-0052 AC-010 US-002 FR-005 NFR-002
  test("AC-010: Enter opens the item with the long description, date, binary, documentation, relations, bundles and command", async () => {
    const t = await openComposer(200, 60);
    const text = flat(t.frame());
    // Spec 0058 renamed "Bundles" to "Kits" in the item detail view.
    for (const part of ["Composer", "Requires", "php", "Required by", "laravel-installer", "Kits", "laravel", "Installed on", "2026-12-01", "Binary", "/home/ana/.local/bin/composer", "Command", "setupvibe linux"]) expect(text, part).toContain(part);
    // The first sentence of the long description is on screen.
    const details = (await import("../../linux/inventory.json")).items.find((i: { id: string }) => i.id === "composer")!.details.en as string;
    expect(text).toContain(details.split(" ").slice(0, 4).join(" "));
    // The actions of before.
    expect(t.frame()).toMatch(/esc\s+back to list/);
    await close(t);
  }, 30_000);

  // SPECSFY: SPEC-0052 AC-011 US-002 FR-005 FR-007
  test("AC-011: the item screen fits the reference sizes and j/k scroll what does not fit", async () => {
    for (const [width, height] of [[80, 24], [100, 30], [130, 40]] as const) {
      const t = await openComposer(width, height);
      const lines = t.frame().split("\n").filter((_, i, all) => i < all.length - 1 || all[i] !== "");
      expect(lines.length, `${width}x${height}`).toBe(height);
      for (const line of lines) expect([...line].length, `${width}x${height}: ${line}`).toBeLessThanOrEqual(width);
      expect(flat(t.frame()), `${width}x${height}`).toContain("Composer");
      const before = t.frame();
      for (let i = 0; i < 12; i++) await t.press("j");
      if (height <= 30) expect(t.frame(), `${width}x${height} scrolls`).not.toBe(before);
      await close(t);
    }
  }, 60_000);
});
