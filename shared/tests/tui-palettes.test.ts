/**
 * TUI truecolor themes, WCAG 2.2 AA contrast, color theme picker (`c` in
 * Service and global `P`), bidirectional sync with the service API, and edge
 * cases (SPEC-0055, US-003, AC-016 to AC-020).
 */
import "../../linux/src/edition.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RGBA } from "@opentui/core";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import * as themeModule from "../core/tui/theme.ts";
import { PALETTE_IDS, PALETTES, type PaletteId } from "../palettes.ts";
import { openServiceLog } from "../service/log.ts";
import { Router } from "../service/router.ts";
import { startService } from "../service/server.ts";
import { resetTuiLanguage, TEXT_KEYS } from "../tui/i18n.ts";
import { resetIcons } from "../tui/icons.ts";
import { setServiceRunner, type ServiceRunner } from "../tui/service.ts";
import * as styleModule from "../tui/style.ts";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api.ts";
import { call, createAccount, TEST_PASSWORD_PARAMS, type TestService } from "./fixtures/service-auth.ts";

/** Relative luminance of an #rrggbb color or RGB triple (WCAG 2.2). */
function luminance(rgb: readonly [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function contrastHex(a: string, b: string): number {
  const [hi, lo] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((m, n) => n - m);
  return (hi! + 0.05) / (lo! + 0.05);
}

function contrastRgba(a: { toInts?: () => number[]; r: number; g: number; b: number }, b: { toInts?: () => number[]; r: number; g: number; b: number }): number {
  const toRgb = (c: { toInts?: () => number[]; r: number; g: number; b: number }): [number, number, number] => {
    const ints = c.toInts?.() ?? [c.r * 255, c.g * 255, c.b * 255];
    return [ints[0]!, ints[1]!, ints[2]!];
  };
  const [hi, lo] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((m, n) => n - m);
  return (hi! + 0.05) / (lo! + 0.05);
}

const fakeServiceRunner: ServiceRunner = async (args) => {
  const command = args.join(" ");
  if (command === "service status --json") {
    return {
      unit: { installed: true, active: true, enabled: true },
      running: { pid: 4242 },
      address: { host: "0.0.0.0", port: 7373 },
      setupRequired: false,
      apiEnabled: true,
      dockerEnabled: false,
    };
  }
  if (command === "service url --json") {
    return {
      address: { host: "0.0.0.0", port: 7373 },
      urls: [{ url: "http://127.0.0.1:7373", interface: "lo", tailscale: false }],
    };
  }
  return {};
};

const REFERENCE_SIZES: ReadonlyArray<[number, number]> = [
  [80, 24],
  [100, 30],
  [130, 40],
  [200, 60],
];

const keyPattern = new RegExp(
  `(?<![\\w.])(${TEXT_KEYS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\w.])`,
);

let dir: string;
let savedHome: string | undefined;
let savedLang: string | undefined;
let service: TestService | undefined;
const cleanups: Array<() => void | Promise<void>> = [];

beforeEach(() => {
  savedHome = process.env[HOME_VARIABLE];
  savedLang = process.env.SETUPVIBE_LANG;
  dir = mkdtempSync(join(tmpdir(), "sv-tui-pal-"));
  process.env[HOME_VARIABLE] = dir;
  resetTuiLanguage();
  resetIcons();
  setServiceRunner(fakeServiceRunner);
});

afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!();
  if (service) {
    await service.stop();
    service = undefined;
  }
  setServiceRunner(undefined);
  rmSync(dir, { recursive: true, force: true });
  if (savedHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedHome;
  if (savedLang === undefined) delete process.env.SETUPVIBE_LANG;
  else process.env.SETUPVIBE_LANG = savedLang;
  resetTuiLanguage();
  resetIcons();
});

async function openTui(
  width = 130,
  height = 40,
  lang: "pt-BR" | "en" = "pt-BR",
  initialTab?: string,
): Promise<{ setup: TestRendererSetup; closed: Promise<void> }> {
  process.env.SETUPVIBE_LANG = lang;
  resetTuiLanguage();
  const setup = await createTestRenderer({ width, height });
  const closed = mountTui(setup.renderer, initialTab ? { initialTab } : {});
  cleanups.push(async () => {
    if (!setup.renderer.isDestroyed) setup.renderer.destroy();
    await closed.catch(() => undefined);
  });
  await setup.renderOnce();
  await setup.renderOnce();
  return { setup, closed };
}

describe("SPEC-0055 TUI color themes", () => {
  // SPECSFY: SPEC-0055 AC-016 US-003 FR-008 NFR-001
  test("AC-016 TUI resolves all twenty-one truecolor themes with marinho default and keeps terminal ANSI mode", () => {
    const themeFor = (themeModule as Record<string, unknown>).themeFor as
      | ((mode: "night" | "day" | "terminal", palette?: PaletteId) => themeModule.Theme)
      | undefined;
    expect(typeof themeFor).toBe("function");
    expect(PALETTE_IDS).toHaveLength(21);
    expect(PALETTES.marca.name["pt-BR"]).toBe("SetupVibe");
    expect(PALETTES.marca.name.en).toBe("SetupVibe");

    // Without settings.json, currentTheme() defaults to night + marinho.
    const def = themeModule.currentTheme();
    expect(def.name).toBe("night");
    expect(def.background).toBe("#0B1424");
    expect(def.surface).toBe("#111C2F");
    expect(def.accent).toBe("#C5F23A");
    expect(def.ok).toBe("#3DD6A3");

    // Every one of the eleven palettes produces distinct truecolor tokens in night and day.
    const nightFingerprints = new Set<string>();
    const dayFingerprints = new Set<string>();
    for (const id of PALETTE_IDS) {
      const dark = themeFor!("night", id);
      const light = themeFor!("day", id);
      expect(dark.name).toBe("night");
      expect(dark.background).toBe(PALETTES[id].dark.paper);
      expect(dark.surface).toBe(PALETTES[id].dark.raised);
      expect(dark.accent).toBe(PALETTES[id].dark.accentText);
      expect(dark.ok).toBe(PALETTES[id].dark.ok);
      nightFingerprints.add(`${dark.background}|${dark.surface}|${dark.accent}|${dark.ok}`);

      expect(light.name).toBe("day");
      expect(light.background).toBe(PALETTES[id].light.paper);
      expect(light.surface).toBe(PALETTES[id].light.raised);
      expect(light.accent).toBe(PALETTES[id].light.accentText);
      expect(light.ok).toBe(PALETTES[id].light.ok);
      dayFingerprints.add(`${light.background}|${light.surface}|${light.accent}|${light.ok}`);

      // Reading from settings.json reflects the persisted palette.
      writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: "night", palette: id } }));
      const loaded = themeModule.currentTheme();
      expect(loaded.background).toBe(PALETTES[id].dark.paper);
      expect(loaded.accent).toBe(PALETTES[id].dark.accentText);
    }
    expect(nightFingerprints.size).toBe(PALETTE_IDS.length);
    expect(dayFingerprints.size).toBe(PALETTE_IDS.length);

    // Terminal mode preserves ANSI slots instead of hex truecolor strings.
    const term = themeFor!("terminal", "oceano");
    expect(term.name).toBe("terminal");
    expect(term.background).toEqual(RGBA.defaultBackground());
    expect(term.surface).toEqual(RGBA.defaultBackground());
    expect(term.accent).toEqual(RGBA.fromIndex(14));
    expect(term.keyBackground).toEqual(RGBA.fromIndex(4));
  });

  // SPECSFY: SPEC-0055 AC-017 US-003 FR-008 NFR-001
  test("AC-017 WCAG 2.2 AA holds across all twenty-one TUI themes and T preserves tui.palette", async () => {
    const themeFor = (themeModule as Record<string, unknown>).themeFor as
      | ((mode: "night" | "day" | "terminal", palette?: PaletteId) => themeModule.Theme)
      | undefined;
    expect(typeof themeFor).toBe("function");

    const failures: string[] = [];
    for (const id of PALETTE_IDS) {
      for (const mode of ["night", "day"] as const) {
        const th = themeFor!(mode, id);
        const asHex = (v: unknown, role: string): string => {
          if (typeof v !== "string" || !v.startsWith("#")) {
            failures.push(`${id}.${mode}.${role} is not a hex string`);
            return "#000000";
          }
          return v;
        };
        const bg = asHex(th.background, "background");
        const surf = asHex(th.surface, "surface");
        const surfHigh = asHex(th.surfaceHigh, "surfaceHigh");
        const barBg = asHex(th.barBackground, "barBackground");
        const keyBg = asHex(th.keyBackground, "keyBackground");
        const text = asHex(th.text, "text");
        const textDim = asHex(th.textDim, "textDim");
        const textStrong = asHex(th.textStrong, "textStrong");
        const accent = asHex(th.accent, "accent");
        const ok = asHex(th.ok, "ok");
        const warn = asHex(th.warn, "warn");
        const err = asHex(th.error, "error");
        const barText = asHex(th.barText, "barText");
        const keyText = asHex(th.keyText, "keyText");
        const borderActive = asHex(th.borderActive, "borderActive");

        const textPairs: Array<[string, string, string]> = [
          ["text/bg", text, bg],
          ["text/surf", text, surf],
          ["text/surfHigh", text, surfHigh],
          ["textDim/bg", textDim, bg],
          ["textDim/surf", textDim, surf],
          ["textDim/surfHigh", textDim, surfHigh],
          ["textStrong/bg", textStrong, bg],
          ["textStrong/surf", textStrong, surf],
          ["accent/bg", accent, bg],
          ["accent/surf", accent, surf],
          ["accent/surfHigh", accent, surfHigh],
          ["ok/bg", ok, bg],
          ["ok/surf", ok, surf],
          ["warn/bg", warn, bg],
          ["warn/surf", warn, surf],
          ["error/bg", err, bg],
          ["error/surf", err, surf],
          ["barText/barBg", barText, barBg],
          ["textDim/barBg", textDim, barBg],
          ["accent/barBg", accent, barBg],
          ["keyText/keyBg", keyText, keyBg],
          ["bg/accent(brand)", bg, accent],
        ];
        for (const [label, fgHex, bgHex] of textPairs) {
          const ratio = contrastHex(fgHex, bgHex);
          if (ratio < 4.5) failures.push(`${id}.${mode} ${label}=${ratio.toFixed(2)} (${fgHex} on ${bgHex})`);
        }
        for (const [label, fgHex, bgHex] of [
          ["borderActive/bg", borderActive, bg],
          ["borderActive/surf", borderActive, surf],
        ] as const) {
          const ratio = contrastHex(fgHex, bgHex);
          if (ratio < 3.0) failures.push(`${id}.${mode} ${label}=${ratio.toFixed(2)} (${fgHex} on ${bgHex})`);
        }
      }
    }
    expect(failures).toEqual([]);

    // Pressing T cycles tui.theme (night -> day -> terminal -> night) while preserving tui.palette = "ameixa".
    writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: "night", palette: "ameixa" } }));
    const { setup } = await openTui(130, 40, "pt-BR");

    for (const expectedMode of ["day", "terminal", "night"] as const) {
      setup.mockInput.pressKey("t", { shift: true } as never);
      await setup.renderOnce();
      const saved = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")) as {
        tui: { theme: string; palette: string };
      };
      expect(saved.tui.theme).toBe(expectedMode);
      expect(saved.tui.palette).toBe("ameixa");
    }
    // Returning to night must redraw with Ameixa's accent (#FF9EC7), not reset to Marinho.
    const ameixaAccent = RGBA.fromHex(PALETTES.ameixa.dark.accentText);
    const hasAmeixaAccent = setup.captureSpans().lines.some((line) =>
      line.spans.some((span) => (span.fg as RGBA | undefined)?.equals?.(ameixaAccent) || (span.bg as RGBA | undefined)?.equals?.(ameixaAccent)),
    );
    expect(hasAmeixaAccent).toBe(true);
  });

  // SPECSFY: SPEC-0055 AC-018 US-003 FR-008 FR-009 NFR-003
  test("AC-018 picker opens via c in Service and global P with truecolor swatches in pt-BR and en", async () => {
    const paletteSwatch = (styleModule as Record<string, unknown>).paletteSwatch as
      | ((id: PaletteId, mode?: "night" | "day" | "terminal") => Array<{ text: string; fg?: RGBA }>)
      | undefined;
    expect(typeof paletteSwatch).toBe("function");

    // Verify truecolor swatches match the palette definition.
    const marinhoDark = paletteSwatch!("marinho", "night");
    expect(marinhoDark.length).toBeGreaterThanOrEqual(4);
    expect(marinhoDark.some((c) => c.fg?.equals(RGBA.fromHex("#C5F23A")))).toBe(true);
    expect(marinhoDark.some((c) => c.fg?.equals(RGBA.fromHex("#3DD6A3")))).toBe(true);

    const marinhoLight = paletteSwatch!("marinho", "day");
    expect(marinhoLight.some((c) => c.fg?.equals(RGBA.fromHex("#F4F6FA")))).toBe(true);
    expect(marinhoLight.some((c) => c.fg?.equals(RGBA.fromHex("#0B7A57")))).toBe(true);

    // 1. Open Service module in Portuguese and press c to select Oceano.
    const pt = await openTui(130, 40, "pt-BR", "service");
    await Bun.sleep(40);
    await pt.setup.renderOnce();
    expect(pt.setup.captureCharFrame()).toContain("Marinho");

    pt.setup.mockInput.pressKey("c");
    await pt.setup.renderOnce();
    const pickerPt = pt.setup.captureCharFrame();
    for (const id of PALETTE_IDS) {
      expect(pickerPt).toContain(PALETTES[id].name["pt-BR"]);
    }
    expect(pickerPt).toContain("SetupVibe");
    expect(pickerPt).not.toContain("Marca SetupVibe");
    expect(pickerPt).not.toMatch(keyPattern);

    // Move down to Oceano (index 7 in PALETTE_IDS) and confirm with Enter.
    const oceanoIndex = PALETTE_IDS.indexOf("oceano");
    for (let i = 0; i < oceanoIndex; i++) {
      pt.setup.mockInput.pressKey("j");
      await pt.setup.renderOnce();
    }
    pt.setup.mockInput.pressEnter();
    await pt.setup.renderOnce();
    await Bun.sleep(40);
    await pt.setup.renderOnce();

    const savedPt = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")) as { tui: { palette: string } };
    expect(savedPt.tui.palette).toBe("oceano");
    expect(pt.setup.captureCharFrame()).toContain("Oceano");

    // 2. Open Home in English and press global P to select Copper (cobre).
    const en = await openTui(130, 40, "en");
    en.setup.mockInput.pressKey("p", { shift: true } as never);
    await en.setup.renderOnce();
    const pickerEn = en.setup.captureCharFrame();
    for (const id of PALETTE_IDS) {
      expect(pickerEn).toContain(PALETTES[id].name.en);
    }
    expect(pickerEn).not.toContain("SetupVibe Brand");
    expect(pickerEn).not.toMatch(keyPattern);

    // Starting at current palette ("oceano", index 7), move to "linho" (last of 21 themes).
    const stepsToLinen = PALETTE_IDS.indexOf("linho" as PaletteId) - PALETTE_IDS.indexOf("oceano");
    expect(stepsToLinen).toBeGreaterThan(0);
    for (let i = 0; i < stepsToLinen; i++) {
      en.setup.mockInput.pressArrow("down");
      await en.setup.renderOnce();
    }
    en.setup.mockInput.pressEnter();
    await en.setup.renderOnce();

    const savedEn = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")) as { tui: { palette: string } };
    expect(savedEn.tui.palette).toBe("linho");

    // Mouse mirrors keyboard: open picker with P, click "Forest" to highlight, click again to apply.
    en.setup.mockInput.pressKey("p", { shift: true } as never);
    await en.setup.renderOnce();
    const lines = en.setup.captureCharFrame().split("\n");
    const forestY = lines.findIndex((l) => l.includes("Forest"));
    expect(forestY).toBeGreaterThan(-1);
    const forestX = lines[forestY]!.indexOf("Forest");
    await en.setup.mockMouse.click(forestX + 1, forestY);
    await en.setup.renderOnce();
    await en.setup.mockMouse.click(forestX + 1, forestY);
    await en.setup.renderOnce();
    expect(JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")).tui.palette).toBe("floresta");
  });

  // SPECSFY: SPEC-0055 AC-019 US-003 FR-009 NFR-003
  test("AC-019 bidirectional sync between service API and TUI through settings.json", async () => {
    const router = new Router();
    const log = openServiceLog({ stdout: false });
    const handle = await startService({
      host: "127.0.0.1",
      port: freePort(),
      router,
      handleSignals: false,
      collector: false,
      log,
      auth: { passwordParams: TEST_PASSWORD_PARAMS, announce: () => {} },
      api: { edition: "linux", live: new FakeLive(), executor: new FakeExecutor().exec },
    });
    service = {
      handle,
      router,
      base: handle.url,
      announced: [],
      clock: { ms: Date.now(), now: () => Date.now(), advance: () => {} } as any,
      logPath: log.path,
      stop: () => handle.stop(),
    };
    const cookie = await createAccount(service);

    // Web/API updates palette to "floresta" -> TUI currentTheme() loads Floresta in truecolor.
    const patch = await call(service.base, "PATCH", "/api/v1/settings", {
      cookie,
      body: { palette: "floresta" },
    });
    expect(patch.status).toBe(200);
    expect(patch.json.data.palette).toBe("floresta");

    const fromApi = themeModule.currentTheme();
    expect(fromApi.background).toBe(PALETTES.floresta.dark.paper);
    expect(fromApi.accent).toBe(PALETTES.floresta.dark.accentText);

    // TUI picker changes palette from "floresta" (index 6) to "vinho" (index 9): 3 steps down.
    const { setup } = await openTui(130, 40, "pt-BR");
    setup.mockInput.pressKey("p", { shift: true } as never);
    await setup.renderOnce();
    const steps = PALETTE_IDS.indexOf("vinho") - PALETTE_IDS.indexOf("floresta");
    for (let i = 0; i < steps; i++) {
      setup.mockInput.pressKey("j");
      await setup.renderOnce();
    }
    setup.mockInput.pressEnter();
    await setup.renderOnce();

    // API GET /api/v1/settings and GET /api/v1/system immediately reflect "vinho".
    const settingsReply = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(settingsReply.status).toBe(200);
    expect(settingsReply.json.data.palette).toBe("vinho");

    const systemReply = await call(service.base, "GET", "/api/v1/system", { cookie });
    expect(systemReply.status).toBe(200);
    expect(systemReply.json.data.tui.palette).toBe("vinho");
  });

  // SPECSFY: SPEC-0055 AC-020 US-003 FR-009 NFR-002
  test("AC-020 terminal mode note and read-only settings.json do not break the TUI picker", async () => {
    // 1. Terminal mode: picker explains T switches to truecolor and saves tui.palette without changing tui.theme.
    writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: "terminal", palette: "marinho" } }));
    const termUi = await openTui(130, 40, "pt-BR");
    termUi.setup.mockInput.pressKey("p", { shift: true } as never);
    await termUi.setup.renderOnce();
    const termFrame = termUi.setup.captureCharFrame();
    expect(termFrame).toMatch(/\bT\b/);
    expect(termFrame.toLowerCase()).toContain("truecolor");

    // Select "fosforo" (index 5) and confirm.
    for (let i = 0; i < PALETTE_IDS.indexOf("fosforo"); i++) {
      termUi.setup.mockInput.pressKey("j");
      await termUi.setup.renderOnce();
    }
    termUi.setup.mockInput.pressEnter();
    await termUi.setup.renderOnce();

    const saved = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8")) as {
      tui: { theme: string; palette: string };
    };
    expect(saved.tui.palette).toBe("fosforo");
    expect(saved.tui.theme).toBe("terminal");

    // 2. Read-only settings.json (and directory): picker applies palette in-session without throwing or exiting.
    const roDir = mkdtempSync(join(tmpdir(), "sv-tui-ro-"));
    const settingsPath = join(roDir, "settings.json");
    mkdirSync(roDir, { recursive: true });
    writeFileSync(settingsPath, JSON.stringify({ tui: { theme: "night", palette: "marinho" } }));
    chmodSync(settingsPath, 0o444);
    chmodSync(roDir, 0o555);
    cleanups.push(() => {
      chmodSync(roDir, 0o755);
      chmodSync(settingsPath, 0o644);
      rmSync(roDir, { recursive: true, force: true });
    });

    process.env[HOME_VARIABLE] = roDir;
    const roUi = await openTui(130, 40, "pt-BR", "service");
    await Bun.sleep(40);
    await roUi.setup.renderOnce();
    roUi.setup.mockInput.pressKey("c");
    await roUi.setup.renderOnce();
    for (let i = 0; i < PALETTE_IDS.indexOf("fosforo"); i++) {
      roUi.setup.mockInput.pressKey("j");
      await roUi.setup.renderOnce();
    }
    roUi.setup.mockInput.pressEnter();
    await roUi.setup.renderOnce();
    await Bun.sleep(40);
    await roUi.setup.renderOnce();

    // TUI stayed alive and reflects "Fósforo" in the active session even though disk write failed.
    expect(roUi.setup.renderer.isDestroyed).toBe(false);
    expect(roUi.setup.captureCharFrame()).toContain("Fósforo");
  });

  // SPECSFY: SPEC-0055 AC-018 US-003 FR-009 NFR-001
  test("palette picker renders and scrolls cleanly at all reference sizes (80x24, 100x30, 130x40, 200x60) without contrast or clipping issues", async () => {
    for (const [w, h] of REFERENCE_SIZES) {
      for (const [lang, mode] of [
        ["pt-BR", "night"],
        ["en", "day"],
        ["pt-BR", "terminal"],
      ] as const) {
        writeFileSync(join(dir, "settings.json"), JSON.stringify({ tui: { theme: mode, palette: "marinho" } }));
        const { setup } = await openTui(w, h, lang);
        setup.mockInput.pressKey("p", { shift: true } as never);
        await setup.renderOnce();
        const frame = setup.captureCharFrame();
        const lines = frame.split("\n").filter((_, i, all) => i < all.length - 1 || all[i] !== "");
        // Header on top and key bar with ? and quit on bottom stay intact.
        expect(lines[0], `${lang}/${mode} ${w}x${h} header`).toContain("SetupVibe");
        const quit = lang === "en" ? "quit" : "sair";
        expect(lines.at(-1), `${lang}/${mode} ${w}x${h} footer`).toContain(quit);
        expect(lines.at(-1), `${lang}/${mode} ${w}x${h} help key`).toContain("?");
        // Title inside the rounded border and three-signal selection marker.
        expect(frame, `${lang}/${mode} ${w}x${h} selection marker`).toContain("▌›");
        expect(frame).not.toMatch(keyPattern);
        expect(frame).not.toMatch(/\{[a-z]+\}/);
        // At tall sizes (>= 40 rows), all 21 themes appear at once; at shorter sizes (e.g. 80x24),
        // the list scrolls so pressing up wraps to the last theme ("Linho"/"Linen") without clipping header/footer.
        if (h >= 40) {
          for (const id of PALETTE_IDS) {
            expect(frame, `${lang}/${mode} ${w}x${h} palette ${id}`).toContain(PALETTES[id].name[lang]);
          }
        } else {
          expect(frame, `${lang}/${mode} ${w}x${h} first palette`).toContain(PALETTES.marinho.name[lang]);
          setup.mockInput.pressKey("k");
          await setup.renderOnce();
          const scrolledFrame = setup.captureCharFrame();
          const scrolledLines = scrolledFrame.split("\n").filter((_, i, all) => i < all.length - 1 || all[i] !== "");
          expect(scrolledLines[0], `${lang}/${mode} ${w}x${h} scrolled header`).toContain("SetupVibe");
          expect(scrolledLines.at(-1), `${lang}/${mode} ${w}x${h} scrolled footer`).toContain(quit);
          expect(scrolledFrame, `${lang}/${mode} ${w}x${h} last palette after scroll`).toContain(
            PALETTES["linho" as PaletteId].name[lang],
          );
        }
        // Every visible text span inside the picker meets readability floor (>= 2:1).
        for (const line of setup.captureSpans().lines) {
          for (const span of line.spans) {
            const text = span.text.replace(/[\u2500-\u259f\u2800-\u28ff·•]/g, "").trim();
            if (!text) continue;
            const ratio = contrastRgba(span.fg as never, span.bg as never);
            expect(ratio, `${lang}/${mode} ${w}x${h} low contrast on "${text.slice(0, 25)}"`).toBeGreaterThanOrEqual(2);
          }
        }
        setup.renderer.destroy();
      }
    }
  }, 60_000);
});
