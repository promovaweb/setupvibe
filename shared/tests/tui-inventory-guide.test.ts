import "../../linux/src/edition.ts";
/**
 * Inventory of the TUI made easier (spec 0042): the explanation in the
 * module bar, the status legend on `e`, the install method explained in the
 * detail, the empty list that says why, and the single source of the texts
 * the web reuses (shared/tui/i18n.ts through messages.gen.json).
 *
 * Same scenario as tui-inventory-update.test.ts: a fixed Debian for the
 * Linux inventory and a fake CLI in place of `Bun.spawn`, restored after the
 * test.
 */
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import developmentJson from "../../linux/inventory.json";
import serverJson from "../../server/inventory.json";
import omarchyJson from "../../omarchy/inventory.json";
import generated from "../../web/src/i18n/messages.gen.json";
import { webMessages } from "../../web/src/i18n/web-messages.ts";
import type { Inventory } from "../inventory.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import * as otherManager from "../ops/other-manager.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { hasText, resetTuiLanguage, tr, type TextKey } from "../tui/i18n.ts";
import { STATUS_GLYPH } from "../tui/model.ts";

const inventory = developmentJson as Inventory;
const version = (id: string) => inventory.items.find((i) => i.id === id)!.version;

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

/** Every install method the inventories of the editions use. */
const METHODS = [...new Set([developmentJson, serverJson, omarchyJson].flatMap((json) => (json as Inventory).items.flatMap((item) => Object.values(item.install).map((entry) => entry!.method))))].sort();
/** Every status of the TUI. */
const STATUSES = Object.keys(STATUS_GLYPH);

const saved = { home: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG, icons: process.env.SETUPVIBE_ICONS };
const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

/** Replaces `Bun.spawn`: the handler gets the argv built by the screen. */
function fakeCli(handler: (argv: string[]) => { code: number; out: string }) {
  const real = Bun.spawn;
  const calls: string[][] = [];
  const bun = Bun as unknown as { spawn: unknown };
  bun.spawn = (argv: string[]) => {
    calls.push(argv);
    const result = handler(argv);
    return { stdout: new Response(result.out).body, stderr: new Response("").body, exited: Bun.sleep(5).then(() => result.code) };
  };
  cleanup.push(() => {
    bun.spawn = real;
  });
  return calls;
}

interface Harness {
  setup: TestRendererSetup;
  /** argv of every command the screen ran, through the fake CLI. */
  calls: string[][];
  frame: () => string;
  press: (key: string) => Promise<void>;
}

async function harness(width: number, height: number, selection: Array<{ id: string; version: string; status: string }> = []): Promise<Harness> {
  const detectSpy = spyOn(detection, "detectSystem").mockReturnValue(DEBIAN);
  const otherSpy = spyOn(otherManager, "otherManagerPath").mockReturnValue(undefined);
  const calls = fakeCli(() => ({ code: 0, out: "{}" }));
  const dir = mkdtempSync(join(tmpdir(), "sv-inv-guide-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = "en";
  delete process.env.SETUPVIBE_ICONS;
  resetTuiLanguage();
  writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: selection }));
  const setup = await createTestRenderer({ width, height });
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
    for (const [key, value] of [[HOME_VARIABLE, saved.home], ["SETUPVIBE_LANG", saved.lang], ["SETUPVIBE_ICONS", saved.icons]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    resetTuiLanguage();
  });
  await setup.renderOnce();
  return {
    setup,
    calls,
    frame: () => setup.captureCharFrame(),
    press: async (key) => {
      if (key === "return") setup.mockInput.pressEnter();
      else if (key === "escape") {
        setup.mockInput.pressEscape();
        // A lone Esc is told apart from the start of an escape sequence after a short wait.
        await Bun.sleep(60);
      }
      else setup.mockInput.pressKey(key);
      await setup.renderOnce();
    },
  };
}

const en = (key: string) => tr(key as TextKey, {}, "en");
/** Text of the frame with the line breaks and runs of spaces folded, so a wrapped sentence still matches. */
const flat = (frame: string) => frame.replace(/[│╭╮╰╯─]/g, " ").replace(/\s+/g, " ");

describe("inventory: explanation and legend (spec 0042, etapa 2)", () => {
  // SPECSFY: SPEC-0042 AC-003 US-001 FR-001 FR-002 FR-007 NFR-001 NFR-003
  test("AC-003 the module bar explains the inventory, e shows the legend and an empty filter says why", async () => {
    const h = await harness(100, 30);
    const first = h.frame();
    expect(en("sub.inventory")).toContain("SetupVibe installs on this machine");
    expect(first).toContain(en("sub.inventory"));
    expect(first).toMatch(/e\s+explain/);

    await h.press("e");
    const legend = flat(h.frame());
    expect(legend).toContain(en("guide.legend"));
    for (const status of ["installed", "outdated", "failed", "available", "other"]) {
      expect(legend).toContain(`${STATUS_GLYPH[status]} `);
      expect(legend).toContain(en(`status.${status}`));
      expect(legend).toContain(en(`legend.${status}`));
    }
    await h.press("e");
    expect(flat(h.frame())).not.toContain(en("guide.legend"));

    // all → to install → installed → with problems: nothing failed in the first category.
    await h.press("s");
    await h.press("s");
    await h.press("s");
    expect(flat(h.frame())).toContain(en("empty.problems"));
  }, 30_000);

  // SPECSFY: SPEC-0042 AC-004 US-001 US-003 FR-003 NFR-001
  test("AC-004 the detail explains the install method with the same sentence the web reads", async () => {
    // node is selected with an older pinned version, first item of the second category.
    const h = await harness(200, 44, [{ id: "node", version: "1.0.0", status: "ok" }, { id: "python", version: version("python"), status: "ok" }]);
    await h.press("l");
    const frame = flat(h.frame());
    expect(frame).toContain("mise node");
    expect(frame).toContain(en("method.mise"));
    for (const method of ["mise", "native", "installer", "unsupported"]) {
      const key = `method.${method}`;
      for (const language of ["pt-BR", "en"] as const) expect((generated as Record<string, Record<string, string>>)[language]![key]).toBe(tr(key as TextKey, {}, language));
    }
  }, 30_000);
});

describe("inventory: buttons (spec 0042, etapa 3)", () => {
  /** Column and line of a label in the frame. */
  const where = (frame: string, label: RegExp): [number, number] => {
    const lines = frame.split("\n");
    const y = lines.findIndex((l) => label.test(l));
    expect(y, `${label} not drawn`).toBeGreaterThanOrEqual(0);
    return [lines[y]!.search(label) + 1, y];
  };

  // SPECSFY: SPEC-0042 AC-009 US-002 FR-004 NFR-001 NFR-003
  test("AC-009 an installed item shows only Remove; Mark visible and Filter are buttons; the click asks for the plan as r does", async () => {
    const h = await harness(200, 44, [{ id: "node", version: version("node"), status: "ok" }]);
    await h.press("l");
    const frame = h.frame();
    expect(frame).toContain("Node.js");
    expect(frame).toMatch(/r\s+Remove\b/);
    expect(frame).not.toMatch(/i\s+Install\b/);
    expect(frame).not.toMatch(/U\s+Update\b/);
    // The key bar keeps a and s; the panel of the items has them as buttons too.
    expect(frame).toMatch(/a\s+mark all/);
    expect(frame).toMatch(/s\s+filter/);
    expect(frame).toMatch(/a\s+Mark visible/);
    expect(frame).toMatch(/s\s+Filter/);

    await h.setup.mockMouse.click(...where(frame, /r\s+Remove\b/));
    await h.setup.renderOnce();
    await Bun.sleep(30);
    expect(h.calls.some((argv) => argv.includes("remove") && argv.includes("node") && argv.includes("--dry-run"))).toBe(true);

    // An outdated item offers Update and Remove, not Install.
    const old = await harness(200, 44, [{ id: "node", version: "1.0.0", status: "ok" }]);
    await old.press("l");
    expect(old.frame()).toMatch(/U\s+Update\b/);
    expect(old.frame()).toMatch(/r\s+Remove\b/);
    expect(old.frame()).not.toMatch(/i\s+Install\b/);
  }, 30_000);
});

describe("inventory: item screen (spec 0042, etapa 4)", () => {
  // SPECSFY: SPEC-0042 AC-014 US-003 FR-003 FR-005 NFR-001 NFR-003
  test("AC-014 Enter opens the item in the area of the list and Esc brings the list back with the same item", async () => {
    const h = await harness(200, 44);
    // Terminal tools is the third category; walk down to jq.
    await h.press("l");
    await h.press("l");
    for (let i = 0; i < 40 && !/│ jq\s{3}jq\b/.test(h.frame()); i++) await h.press("j");
    const before = h.frame();
    expect(before).toMatch(/│ jq\s{3}jq\b/);
    expect(before).toMatch(/Enter\s+Details/);
    expect(before).toMatch(/i\s+Install\b/);

    await h.press("return");
    const open = h.frame();
    const text = flat(open);
    // The item takes the place of the list: no other tool of the category is drawn.
    expect(open).not.toContain("lazygit");
    for (const part of ["jq", en("status.available"), en("legend.available"), en("inv.pinned"), en("inv.installedVersion"), en("inv.method"), en("inv.site"), "https://"]) expect(text).toContain(part);
    expect(text).toMatch(/i\s+Install\b/);
    expect(open).toMatch(/esc\s+back to list/);

    await h.press("escape");
    const back = h.frame();
    expect(back).toContain("Inventory");
    expect(back).toMatch(/│ jq\s{3}jq\b/);
    expect(back).not.toMatch(/esc\s+back to list/);
  }, 30_000);
});

describe("inventory: reference sizes and frames (spec 0042, etapa 5)", () => {
  const assertFits = (frame: string, width: number, height: number, label: string) => {
    const lines = frame.replace(/\n$/, "").split("\n");
    expect(lines.length, `${label}: line count`).toBe(height);
    for (const [i, text] of lines.entries()) {
      expect([...text].length, `${label} line ${i + 1} overflows ${width}`).toBeLessThanOrEqual(width);
    }
    expect(frame, `${label}: placeholder`).not.toMatch(/\[object Object\]|\bundefined\b|\bNaN\b/);
    expect(lines.at(-1), `${label}: ? and q stay in key bar`).toMatch(/\?\s+help.*q\s+quit/);
  };

  // SPECSFY: SPEC-0042 AC-017 NFR-003 FR-002 FR-005
  for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
    test(`AC-017 inventory, legend and item detail fit ${width}x${height}`, async () => {
      const h = await harness(width, height, [{ id: "node", version: "1.0.0", status: "ok" }]);
      await h.press("l");
      const list = h.frame();
      assertFits(list, width, height, `list ${width}x${height}`);
      expect(list).toContain("Node.js");

      // Reference frames at 80x24 and 100x30; SETUPVIBE_UPDATE_INVENTORY_FRAMES=1 writes them again.
      if ((width === 80 && height === 24) || (width === 100 && height === 30)) {
        const panels = list.split("\n").slice(2, height).map((line) => line.trimEnd()).join("\n") + "\n";
        const file = Bun.file(new URL(`./tui-frames/inventory-${width}x${height}.txt`, import.meta.url));
        if (process.env.SETUPVIBE_UPDATE_INVENTORY_FRAMES === "1") await Bun.write(file, panels);
        expect(await file.exists(), `missing reference frame inventory-${width}x${height}.txt`).toBe(true);
        expect(panels).toBe(await file.text());
      }

      await h.press("e");
      const legend = h.frame();
      assertFits(legend, width, height, `legend ${width}x${height}`);
      expect(flat(legend)).toContain(en("guide.legend"));
      await h.press("e");

      await h.press("return");
      const item = h.frame();
      assertFits(item, width, height, `item ${width}x${height}`);
      expect(item).toMatch(/esc\s+back to list/);
      expect(flat(item)).toContain("Node.js");

      await h.press("escape");
      const back = h.frame();
      assertFits(back, width, height, `back ${width}x${height}`);
      expect(back).not.toMatch(/esc\s+back to list/);
    }, 30_000);
  }
});

describe("inventory: texts of one source (spec 0042)", () => {
  // SPECSFY: SPEC-0042 AC-015 NFR-001 FR-001 FR-002 FR-003
  test("AC-015 explanation, legend and methods exist in both languages, reach the web and are not copied there", () => {
    const keys = ["sub.inventory", "guide.system", "guide.howTo", "guide.legend", "guide.legendHint", "key.explain", ...STATUSES.map((s) => `legend.${s}`), ...METHODS.map((m) => `method.${m}`), ...["all", "actionable", "installed", "problems", "unsupported", "hint"].map((f) => `empty.${f}`)];
    expect(METHODS).toContain("mise");
    expect(METHODS).toContain("native");
    const gen = generated as Record<string, Record<string, string>>;
    for (const key of keys) {
      expect(hasText(key), `${key} missing from shared/tui/i18n.ts`).toBe(true);
      for (const language of ["pt-BR", "en"] as const) {
        const text = tr(key as TextKey, {}, language);
        expect(text.length, `${key} (${language})`).toBeGreaterThan(3);
        expect(gen[language]![key], `${key} (${language}) missing from messages.gen.json`).toBe(text);
        expect((webMessages[language] as Record<string, string>)[key], `${key} copied in web-messages.ts`).toBeUndefined();
        // The legend and the methods fit one line of the 80-column TUI.
        if (key.startsWith("legend.") || key.startsWith("method.")) expect(text.length, `${key} (${language}) is longer than 60`).toBeLessThanOrEqual(60);
      }
    }
  });
});
