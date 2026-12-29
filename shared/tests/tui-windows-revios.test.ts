/**
 * ReviOS in the Inventory of the Windows TUI (spec 0116, AC-012 to AC-014):
 * the warning in plain words and the typed REVIOS, the official addresses
 * when nothing opens, the honest state labels, the mark of everything that
 * leaves ReviOS out and the reference frames at 80x24, 100x30, 120x40 and
 * 200x60.
 *
 * A fixed Windows 11, the state reader spied and a fake CLI in place of
 * `Bun.spawn`, restored after each test: nothing reaches the network, the
 * Registry or a real program.
 */
import "../../main.ts";
import { afterAll, afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { edition, selectEdition } from "../core/app/edition.ts";
import type { Inventory } from "../inventory.ts";
import * as detection from "../system/detect.ts";
import type { DetectedSystem } from "../system/detect.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { resetTuiLanguage, tr, type TextKey } from "../tui/i18n.ts";
import { inventoryModel, markable } from "../tui/model.ts";
import * as dialog from "../tui/revios-dialog.ts";
import { REVIOS_URLS, type ReviosState } from "../windows/revios.ts";
import { windowsNativeCatalog } from "../../platforms/native/index.ts";

afterAll(() => {
  mock.restore();
  selectEdition("linux");
});

const WINDOWS: DetectedSystem = { id: "windows", system: "windows", windowsProduct: "WinNT", name: "Windows 11 Pro", version: "26100", arch: "x64", wsl: false, headless: false, publicIp: false, variant: "local" };
const saved = { home: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG, icons: process.env.SETUPVIBE_ICONS };
const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

function inventory(): Inventory {
  const source = edition("windows").inventory as Inventory;
  return source.items.some((i) => i.id === "openssh-client") ? source : windowsNativeCatalog(source);
}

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
  cleanup.push(() => { bun.spawn = real; });
  return calls;
}

interface Harness {
  setup: TestRendererSetup;
  calls: string[][];
  frame: () => string;
  press: (key: string) => Promise<void>;
  type: (text: string) => Promise<void>;
  waitFor: (text: string | RegExp) => Promise<string>;
  toRevios: () => Promise<void>;
}

async function harness(options: { width?: number; height?: number; lang?: "en" | "pt-BR"; state?: ReviosState; cli?: (argv: string[]) => { code: number; out: string } } = {}): Promise<Harness> {
  const { width = 120, height = 40, lang = "en", state = "unknown" } = options;
  selectEdition("windows");
  const detect = spyOn(detection, "detectSystem").mockReturnValue(WINDOWS);
  const reader = spyOn(dialog, "reviosTuiState").mockResolvedValue(state);
  const calls = fakeCli(options.cli ?? (() => ({ code: 0, out: "{}" })));
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), "sv-tui-revios-"));
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = lang;
  delete process.env.SETUPVIBE_ICONS;
  resetTuiLanguage();
  writeFileSync(join(dir, "selection.json"), JSON.stringify({ schemaVersion: 1, items: [] }));
  const setup = await createTestRenderer({ width, height });
  const closed = mountTui(setup.renderer, { initialTab: "inventory" });
  cleanup.push(async () => {
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    detect.mockRestore();
    reader.mockRestore();
    rmSync(dir, { recursive: true, force: true });
    for (const [key, value] of [[HOME_VARIABLE, saved.home], ["SETUPVIBE_LANG", saved.lang], ["SETUPVIBE_ICONS", saved.icons]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    resetTuiLanguage();
    selectEdition("linux");
  });
  await setup.renderOnce();
  const frame = () => setup.captureCharFrame();
  const press = async (key: string) => {
    if (key === "return") setup.mockInput.pressEnter();
    else if (key === "tab") setup.mockInput.pressTab();
    else if (key === "escape") {
      setup.mockInput.pressEscape();
      // A lone Esc is told apart from the start of an escape sequence after a short wait.
      await Bun.sleep(60);
    } else setup.mockInput.pressKey(key);
    await setup.renderOnce();
  };
  const waitFor = async (text: string | RegExp) => {
    for (let i = 0; i < 300; i++) {
      await setup.renderOnce();
      const now = frame();
      if (typeof text === "string" ? flat(now).includes(text) : text.test(flat(now))) return now;
      await Bun.sleep(10);
    }
    throw new Error(`text not shown: ${text}\n${frame()}`);
  };
  /** Goes to the System category and to the ReviOS row, computed from the same model the screen reads. */
  const toRevios = async () => {
    const categories = inventoryModel(inventory(), "windows", false, [], lang);
    const at = categories.findIndex((c) => c.rows.some((r) => r.item.id === "revios"));
    for (let i = 0; i < at; i++) await press("l");
    const rowAt = categories[at]!.rows.findIndex((r) => r.item.id === "revios");
    for (let i = 0; i < rowAt; i++) await press("j");
  };
  return {
    setup, calls, frame, press, waitFor, toRevios,
    type: async (text) => {
      await setup.mockInput.typeText(text);
      await setup.renderOnce();
    },
  };
}

const t = (key: string, lang: "en" | "pt-BR" = "en", values: Record<string, string> = {}) => tr(key as TextKey, values, lang);
/** Frame text with borders and runs of spaces folded, so a wrapped sentence still matches. */
const flat = (frame: string) => frame.replace(/[│╭╮╰╯─┃━]/g, " ").replace(/\s+/g, " ");
const assertFits = (frame: string, width: number, height: number, label: string) => {
  const lines = frame.replace(/\n$/, "").split("\n");
  expect(lines.length, `${label}: line count`).toBe(height);
  for (const [i, text] of lines.entries()) expect([...text].length, `${label} line ${i + 1} overflows ${width}`).toBeLessThanOrEqual(width);
  expect(frame, `${label}: placeholder`).not.toMatch(/\[object Object\]|\bundefined\b|\bNaN\b/);
};
const WARNINGS = ["revios.warn1", "revios.warn2", "revios.warn3", "revios.warn4", "revios.warn5"];

describe("AC-012: warning, typed REVIOS and the official addresses", () => {
  // SPECSFY: SPEC-0116 AC-012 US-003 FR-002 FR-007 NFR-003
  test("i on the ReviOS row opens the warning in plain words and asks for REVIOS, in English and Portuguese", async () => {
    for (const lang of ["en", "pt-BR"] as const) {
      const h = await harness({ lang });
      await h.toRevios();
      await h.press("i");
      const shown = await h.waitFor(t("revios.confirmLabel", lang));
      for (const key of WARNINGS) expect(flat(shown)).toContain(t(key, lang));
      expect(h.calls).toEqual([]);
      await h.press("escape");
      await cleanup.pop()!();
    }
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-012 US-003 FR-002 FR-007 NFR-003
  test("a text other than REVIOS keeps the box open with the reason and runs nothing; Esc cancels", async () => {
    const h = await harness();
    await h.toRevios();
    await h.press("i");
    await h.waitFor(t("revios.confirmLabel"));
    await h.type("revios");
    await h.press("return");
    await h.waitFor(t("revios.wrong"));
    expect(h.calls).toEqual([]);
    await h.press("escape");
    const after = await h.waitFor(t("revios.cancelled"));
    expect(flat(after)).not.toContain(t("revios.confirmLabel"));
    expect(flat(after)).toContain(t("tab.inventory"));
    expect(h.calls).toEqual([]);
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-012 US-003 FR-004 FR-007 NFR-003
  test("REVIOS runs the registered install with the confirmation and the file as separate arguments", async () => {
    const h = await harness({ cli: () => ({ code: 0, out: JSON.stringify({ ok: true, data: { playbook: "C:\\Users\\a\\.setupvibe\\downloads\\revios\\ReviOS.apbx" } }) }) });
    await h.toRevios();
    await h.press("i");
    await h.waitFor(t("revios.confirmLabel"));
    await h.type("REVIOS");
    await h.press("tab");
    await h.type("C:\\Downloads\\Revi OS.apbx");
    await h.press("return");
    await h.waitFor(t("revios.opened", "en", { path: "" }).trim());
    const run = h.calls.find((argv) => argv.includes("install"))!;
    expect(run.slice(-7)).toEqual(["install", "revios", "--confirm-revios", "REVIOS", "--playbook-file", "C:\\Downloads\\Revi OS.apbx", "--json"]);
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-012 US-003 FR-004 FR-007 NFR-003
  test("without a hash that can be checked nothing opens and the official addresses stay on screen", async () => {
    const message = "The ReviOS Playbook release 26.10 has no direct file on GitHub. Nothing was opened. Official addresses: x";
    const h = await harness({ cli: () => ({ code: 6, out: JSON.stringify({ ok: false, error: { message } }) }) });
    await h.toRevios();
    await h.press("i");
    await h.waitFor(t("revios.confirmLabel"));
    await h.type("REVIOS");
    await h.press("return");
    const shown = await h.waitFor(t("revios.official"));
    expect(flat(shown)).toContain(REVIOS_URLS.revios);
    expect(flat(shown)).toContain(REVIOS_URLS.ameWizard);
    expect(flat(shown)).toContain("Nothing was opened");
  }, 30_000);
});

describe("AC-013: honest state labels and reference frames", () => {
  // SPECSFY: SPEC-0116 AC-013 US-003 FR-005 FR-007 NFR-004
  test.each([["applied", "en"], ["downloaded", "en"], ["unknown", "en"], ["applied", "pt-BR"], ["downloaded", "pt-BR"], ["unknown", "pt-BR"]] as const)(
    "the ReviOS row shows %s in %s and never installed", async (state, lang) => {
      const h = await harness({ state, lang });
      await h.toRevios();
      const shown = await h.waitFor(t(`status.${state}`, lang));
      const row = shown.split("\n").find((line) => line.includes("ReviOS"))!;
      expect(row).toContain(t(`status.${state}`, lang));
      expect(row).not.toContain(t("status.installed", lang));
    }, 30_000);

  // SPECSFY: SPEC-0116 AC-013 US-003 FR-005 NFR-004
  test("an applied ReviOS answers i with its state and opens nothing", async () => {
    const h = await harness({ state: "applied" });
    await h.toRevios();
    await h.waitFor(t("status.applied"));
    await h.press("i");
    const shown = await h.waitFor(t("revios.applied"));
    expect(flat(shown)).not.toContain(t("revios.confirmLabel"));
    expect(h.calls).toEqual([]);
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-013 US-003 FR-007 NFR-004
  for (const [width, height] of [[80, 24], [100, 30], [120, 40], [200, 60]] as const) {
    test(`the ReviOS box fits ${width}x${height} and matches its reference frame`, async () => {
      const h = await harness({ width, height, lang: "pt-BR" });
      await h.toRevios();
      const list = await h.waitFor("ReviOS");
      assertFits(list, width, height, `list ${width}x${height}`);
      await h.press("i");
      const box = await h.waitFor(t("revios.confirmLabel", "pt-BR"));
      assertFits(box, width, height, `box ${width}x${height}`);
      for (const key of WARNINGS) expect(flat(box)).toContain(t(key, "pt-BR"));
      expect(flat(box)).toContain(t("revios.keys", "pt-BR"));
      // Without the header (version and clock); SETUPVIBE_UPDATE_INVENTORY_FRAMES=1 writes them again.
      const panels = box.split("\n").slice(3, height).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/windows-revios-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_INVENTORY_FRAMES === "1") await Bun.write(file, panels);
      expect(await file.exists(), `missing reference frame windows-revios-${width}x${height}.txt`).toBe(true);
      expect(panels).toBe(await file.text());
    }, 30_000);
  }
});

describe("AC-014: the mark of everything leaves ReviOS out", () => {
  // SPECSFY: SPEC-0116 AC-014 US-001 FR-001 FR-007 NFR-003
  test("a in the System category marks nothing of ReviOS and i with marks refuses it", async () => {
    const h = await harness();
    await h.toRevios();
    await h.press("a");
    const after = h.frame();
    const row = after.split("\n").find((line) => line.includes("ReviOS"))!;
    expect(row).not.toMatch(/[■☑✓]/);
    expect(row).toContain(t("status.unknown"));
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-014 US-001 FR-001 FR-007 NFR-003
  test("space on the ReviOS row does not mark it and the row is not markable", async () => {
    const h = await harness();
    await h.toRevios();
    await h.press("space");
    expect(flat(h.frame())).not.toContain(t("inv.marked"));
    const row = inventoryModel(inventory(), "windows", false, [], "en").flatMap((c) => c.rows).find((r) => r.item.id === "revios")!;
    expect(markable(row)).toBe(false);
  }, 30_000);

  // SPECSFY: SPEC-0116 AC-014 US-001 US-003 FR-001 FR-007 NFR-003
  test("an install of several marked items never takes ReviOS, which goes by itself", async () => {
    const h = await harness();
    // Every markable row of every category, then i: the plan never names revios.
    const categories = inventoryModel(inventory(), "windows", false, [], "en");
    for (let i = 0; i < categories.length; i++) {
      await h.press("a");
      await h.press("l");
    }
    await h.press("i");
    // The plan of the marked items comes back before the screen is closed.
    await h.waitFor(t("inv.planHint", "en", { key: "i", verb: t("verb.install") }));
    expect(h.calls.length).toBeGreaterThan(0);
    for (const argv of h.calls) expect(argv).not.toContain("revios");
  }, 30_000);
});
