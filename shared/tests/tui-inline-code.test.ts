import "../../linux/src/edition.ts";
/**
 * Spec 0043, FR-004, on the TUI: the commands between backticks of an
 * inventory description ("used by `setupvibe ssh copy-id`") show without
 * the backticks and in the accent colour, in the row of the list, in the
 * side detail and in the item screen. `codeChunks` is the one place that
 * splits them, the TUI pair of InlineCode of the web.
 */
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { RGBA } from "@opentui/core";
import { createTestRenderer } from "@opentui/core/testing";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as otherManager from "../ops/other-manager.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { codeChunks } from "../tui/style.ts";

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

const saved = { home: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG };
const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

const TEXT = RGBA.fromHex("#cccccc");
const CODE = RGBA.fromHex("#7aa2f7");

describe("SPEC-0043 FR-004 on the TUI", () => {
  // SPECSFY: SPEC-0043 AC-012 US-002 FR-004 NFR-001
  test("AC-012: codeChunks drops the backticks, colours the code and keeps the width of fit", () => {
    const chunks = codeChunks("Helper used by `setupvibe ssh copy-id`.", TEXT, CODE);
    expect(chunks.map((c) => c.text).join("")).toBe("Helper used by setupvibe ssh copy-id.");
    const code = chunks.find((c) => c.text === "setupvibe ssh copy-id")!;
    expect(code.fg).toEqual(CODE);
    expect(chunks.filter((c) => c.text !== "setupvibe ssh copy-id").every((c) => c.fg === TEXT)).toBe(true);
    // With a width, the visible text is fit() of the text without backticks: padded or cut with an ellipsis.
    expect(codeChunks("Uses `rg`.", TEXT, CODE, 12).map((c) => c.text).join("")).toBe("Uses rg.    ");
    expect(codeChunks("Helper used by `setupvibe ssh copy-id`.", TEXT, CODE, 24).map((c) => c.text).join("")).toBe("Helper used by setupvib…");
    // A lone backtick stays as text.
    expect(codeChunks("A ` alone", TEXT, CODE).map((c) => c.text).join("")).toBe("A ` alone");
  });

  // SPECSFY: SPEC-0043 AC-010 US-002 FR-004 NFR-001
  test("AC-010: the row and the item screen of sshpass show the command without backticks", async () => {
    const detectSpy = spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
    const otherSpy = spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
    const dir = mkdtempSync(join(tmpdir(), "sv-inline-code-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "en";
    resetTuiLanguage();
    writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: [] }));
    const setup = await createTestRenderer({ width: 200, height: 44 });
    const closed = mountTui(setup.renderer, { initialTab: "inventory" });
    // Spec 0051: the Inventory opens on the bundles; v shows the tools these tests read.
    await setup.renderOnce();
    setup.mockInput.pressKey("v");
    cleanup.push(async () => {
      setup.renderer.destroy();
      await closed.catch(() => undefined);
      detectSpy.mockRestore();
      otherSpy.mockRestore();
      rmSync(dir, { recursive: true, force: true });
      for (const [key, value] of [[HOME_VARIABLE, saved.home], ["SETUPVIBE_LANG", saved.lang]] as const) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      resetTuiLanguage();
    });
    await setup.renderOnce();
    // System is the first category; walk down until the detail shows sshpass (title "name   id").
    for (let i = 0; i < 60 && !/sshpass\s{3}sshpass\b/.test(setup.captureCharFrame()); i++) {
      setup.mockInput.pressKey("j");
      await setup.renderOnce();
    }
    const list = setup.captureCharFrame();
    expect(list).toMatch(/sshpass\s{3}sshpass\b/);
    const flatList = list.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ");
    // The side detail and the row: no backtick around the command.
    expect(flatList).toContain("Non-interactive SSH password helper used by setupvibe ssh copy-id.");
    expect(list).not.toMatch(/used by `/);
    setup.mockInput.pressEnter();
    await setup.renderOnce();
    const open = setup.captureCharFrame().replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ");
    // The item screen shows the long description since spec 0052; its command keeps no backtick either.
    expect(open).toContain("SetupVibe uses it only in setupvibe ssh copy-id");
    expect(open).not.toContain("`");
  }, 30_000);
});
