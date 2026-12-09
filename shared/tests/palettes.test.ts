/**
 * Color themes catalog, machine setting (`tui.palette`), service API, OpenAPI
 * and parity contract (SPEC-0055, US-001, AC-001 to AC-006).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import { HOME_VARIABLE, paths } from "../core/config/paths.ts";
import { convertValue, defaultSettings, definitionOf, getPath, readSettings, setPath, SETTINGS_SCHEMA, writeSettings } from "../core/config/settings.ts";
import { openApiDocument } from "../service/api/openapi.ts";
import { parityRows } from "../parity.ts";
import { openServiceLog } from "../service/log.ts";
import { Router } from "../service/router.ts";
import { startService } from "../service/server.ts";
import { FakeExecutor, FakeLive, freePort } from "./fixtures/service-api.ts";
import { call, createAccount, startAuthService, tempHome, TEST_PASSWORD_PARAMS, type TestService } from "./fixtures/service-auth.ts";

const EXPECTED_IDS = [
  "marinho",
  "petroleo",
  "marca",
  "monocromo",
  "ambar",
  "fosforo",
  "floresta",
  "oceano",
  "ameixa",
  "vinho",
  "cobre",
  "promovaweb",
  "tokyonight",
  "indigo",
  "ametista",
  "carmim",
  "brasa",
  "farol",
  "fucsia",
  "jade",
  "linho",
] as const;

const REQUIRED_COLOR_ROLES = [
  "paper",
  "raised",
  "rule",
  "chumbo",
  "ruleStrong",
  "muted",
  "ink",
  "accentFill",
  "accentInk",
  "accentText",
  "ok",
  "warn",
  "error",
  "side",
  "sideInk",
  "sideMuted",
  "chart",
] as const;

// Loaded dynamically so missing module/exports fail assertions during RED rather than crashing file import.
async function loadPalettesModule() {
  return (await import("../palettes.ts").catch(() => ({}))) as Record<string, any>;
}

/** WCAG 2.2 relative luminance of a #RRGGBB color. */
function luminance(hex: string): number {
  const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const r = toLinear(parseInt(hex.slice(1, 3), 16) / 255);
  const g = toLinear(parseInt(hex.slice(3, 5), 16) / 255);
  const b = toLinear(parseInt(hex.slice(5, 7), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio between two #RRGGBB colors. */
function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

let env: ReturnType<typeof tempHome>;
let service: TestService | undefined;

beforeEach(() => {
  env = tempHome("sv-pal-");
});

afterEach(async () => {
  await service?.stop();
  service = undefined;
  env.restore();
});

describe("SPEC-0055 color themes catalog, config and API", () => {
  // SPECSFY: SPEC-0055 AC-001 US-001 FR-001 FR-002 NFR-003
  test("AC-001 canonical catalog exposes the twenty-one themes in order with marinho as default and marca named SetupVibe", async () => {
    const mod = await loadPalettesModule();
    expect(mod.PALETTE_IDS).toEqual([...EXPECTED_IDS]);
    expect(mod.PALETTE_IDS).toHaveLength(21);
    expect(mod.DEFAULT_PALETTE).toBe("marinho");
    expect(mod.PALETTES).toBeDefined();
    expect(typeof mod.isPaletteId).toBe("function");
    expect(typeof mod.resolvePaletteId).toBe("function");

    for (const id of EXPECTED_IDS) {
      expect(mod.isPaletteId(id)).toBe(true);
      expect(mod.resolvePaletteId(id)).toBe(id);
      const def = mod.PALETTES[id];
      expect(def, `palette ${id}`).toBeDefined();
      expect(def.id).toBe(id);
      expect(typeof def.name?.["pt-BR"]).toBe("string");
      expect(def.name["pt-BR"].length).toBeGreaterThan(0);
      expect(typeof def.name?.en).toBe("string");
      expect(def.name.en.length).toBeGreaterThan(0);
      expect(typeof def.description?.["pt-BR"]).toBe("string");
      expect(typeof def.description?.en).toBe("string");

      for (const mode of ["dark", "light"] as const) {
        const colors = def[mode];
        expect(colors, `${id}.${mode}`).toBeDefined();
        for (const role of REQUIRED_COLOR_ROLES) {
          expect(colors[role], `${id}.${mode}.${role}`).toBeDefined();
        }
        expect(Array.isArray(colors.chart)).toBe(true);
        expect(colors.chart).toHaveLength(3);

        // DEC-004 WCAG 2.2 AA calibration checks across all 11 themes x 2 modes.
        for (const bg of [colors.paper, colors.raised]) {
          for (const fg of [colors.ink, colors.muted, colors.accentText, colors.ok, colors.warn, colors.error]) {
            expect(contrastRatio(fg, bg), `${id}.${mode} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
          }
          expect(contrastRatio(colors.ruleStrong, bg), `${id}.${mode} ruleStrong on ${bg}`).toBeGreaterThanOrEqual(3);
          for (const series of colors.chart) {
            expect(contrastRatio(series, bg), `${id}.${mode} chart ${series} on ${bg}`).toBeGreaterThanOrEqual(3);
          }
        }
        expect(contrastRatio(colors.accentInk, colors.accentFill), `${id}.${mode} accentInk on accentFill`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.sideInk, colors.side), `${id}.${mode} sideInk on side`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.sideMuted, colors.side), `${id}.${mode} sideMuted on side`).toBeGreaterThanOrEqual(4.5);
      }
    }

    // Key calibrated anchor values from section 8 / DEC-004 and DEC-007 (temas-novos.json).
    expect(mod.PALETTES.marca.name["pt-BR"]).toBe("SetupVibe");
    expect(mod.PALETTES.marca.name.en).toBe("SetupVibe");
    expect(mod.PALETTES.marinho.dark.paper).toBe("#0B1424");
    expect(mod.PALETTES.marinho.dark.accentFill).toBe("#C5F23A");
    expect(mod.PALETTES.marinho.dark.ok).toBe("#3DD6A3");
    expect(mod.PALETTES.marinho.light.accentText).toBe("#4D7C0F");
    expect(mod.PALETTES.marinho.light.ok).toBe("#0B7A57");
    expect(mod.PALETTES.petroleo.dark.accentFill).toBe("#5AE5CE");
    expect(mod.PALETTES.petroleo.light.accentText).toBe("#00796B");
    expect(mod.PALETTES.promovaweb.dark.paper).toBe("#00161E");
    expect(mod.PALETTES.promovaweb.dark.accentFill).toBe("#2AD5BE");
    expect(mod.PALETTES.promovaweb.light.side).toBe("#003E51");
    expect(mod.PALETTES.tokyonight.dark.paper).toBe("#1A1B26");
    expect(mod.PALETTES.tokyonight.light.paper).toBe("#E1E2E7");
    expect(mod.PALETTES.linho.light.paper).toBe("#F4EDE0");
    expect(mod.PALETTES.linho.light.side).toBe("#E7DEC9");
  });

  // SPECSFY: SPEC-0055 AC-002 US-001 FR-001 FR-002 NFR-003
  test("AC-002 tui.palette is registered in SETTINGS_SCHEMA and reads/writes independently of tui.theme", async () => {
    const mod = await loadPalettesModule();
    const def = definitionOf("tui.palette");
    expect(def).toBeDefined();
    expect(def?.type).toBe("enum");
    expect(def?.default).toBe("marinho");
    expect(def?.values).toEqual([...EXPECTED_IDS]);
    expect(SETTINGS_SCHEMA.some((entry) => entry.key === "tui.palette")).toBe(true);

    const defaults = defaultSettings();
    expect(getPath(defaults, "tui.palette")).toBe("marinho");
    expect(getPath(defaults, "tui.theme")).toBe("night");

    expect(typeof mod.readPalette).toBe("function");
    expect(typeof mod.writePalette).toBe("function");
    expect(mod.readPalette()).toBe("marinho");

    const converted = convertValue("tui.palette", "petroleo");
    expect(converted).toBe("petroleo");
    const settings = readSettings();
    setPath(settings, "tui.palette", converted);
    writeSettings(settings);

    expect(mod.readPalette()).toBe("petroleo");
    expect(getPath(readSettings(), "tui.theme")).toBe("night");

    // writePalette updates tui.palette while preserving a non-default tui.theme.
    const next = readSettings();
    setPath(next, "tui.theme", "day");
    writeSettings(next);
    mod.writePalette("floresta");
    expect(mod.readPalette()).toBe("floresta");
    expect(getPath(readSettings(), "tui.theme")).toBe("day");
  });

  // SPECSFY: SPEC-0055 AC-003 US-001 FR-001 FR-002 NFR-002
  test("AC-003 invalid tui.palette is rejected by convertValue and falls back safely to marinho on read", async () => {
    const mod = await loadPalettesModule();
    expect(() => convertValue("tui.palette", "roxo")).toThrow(/accepts only.*marinho.*petroleo.*linho/);

    const dataDir = process.env[HOME_VARIABLE]!;
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, "settings.json"), JSON.stringify({ tui: { palette: "roxo", theme: "day" } }));

    expect(typeof mod.readPalette).toBe("function");
    expect(mod.readPalette()).toBe("marinho");
    expect(mod.isPaletteId("roxo")).toBe(false);
    expect(mod.resolvePaletteId("roxo")).toBe("marinho");
    expect(mod.resolvePaletteId(null)).toBe("marinho");

    // Corrupt JSON also falls back to marinho without throwing.
    writeFileSync(join(dataDir, "settings.json"), "{invalid json");
    expect(mod.readPalette()).toBe("marinho");
  });

  // SPECSFY: SPEC-0055 AC-004 US-001 FR-003 NFR-002 NFR-003
  test("AC-004 GET /api/v1/settings, GET /api/v1/system, OpenAPI and parity expose palette", async () => {
    const dataDir = process.env[HOME_VARIABLE]!;
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(join(dataDir, "settings.json"), JSON.stringify({ tui: { palette: "oceano", theme: "night" } }));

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
      api: { edition: "server", live: new FakeLive(), executor: new FakeExecutor().exec },
    });
    service = { handle, router, base: handle.url, announced: [], clock: { ms: Date.now(), now: () => Date.now(), advance: () => {} } as any, logPath: log.path, stop: () => handle.stop() };
    const cookie = await createAccount(service);

    const settingsReply = await call(service.base, "GET", "/api/v1/settings", { cookie });
    expect(settingsReply.status).toBe(200);
    expect(settingsReply.json.data.palette).toBe("oceano");

    const systemReply = await call(service.base, "GET", "/api/v1/system", { cookie });
    expect(systemReply.status).toBe(200);
    expect(systemReply.json.data.tui.palette).toBe("oceano");

    const doc = openApiDocument("server");
    await SwaggerParser.validate(structuredClone(doc) as any);

    const getSettingsSchema = (doc.paths["/api/v1/settings"] as any).get.responses["200"].content["application/json"].schema.properties.data;
    expect(getSettingsSchema.required).toContain("palette");
    expect(getSettingsSchema.properties.palette.enum).toEqual([...EXPECTED_IDS]);

    const patchSettingsSchema = (doc.paths["/api/v1/settings"] as any).patch.requestBody.content["application/json"].schema;
    expect(patchSettingsSchema.properties.palette.enum).toEqual([...EXPECTED_IDS]);

    const systemTuiSchema = (doc.paths["/api/v1/system"] as any).get.responses["200"].content["application/json"].schema.properties.data.properties.tui;
    expect(systemTuiSchema.properties.palette.enum).toEqual([...EXPECTED_IDS]);

    const rows = parityRows("server");
    const prefs = rows.find((row) => row.tui === "preferences");
    const svc = rows.find((row) => row.tui === "service");
    expect(prefs?.data.join(" ").toLowerCase()).toContain("palette");
    expect(prefs?.actions.some((a) => a.key === "P" && a.route === "PATCH /api/v1/settings")).toBe(true);
    expect(svc?.data.join(" ").toLowerCase()).toContain("palette");
    expect(svc?.actions.some((a) => a.key === "c" && a.route === "PATCH /api/v1/settings")).toBe(true);
  });

  // SPECSFY: SPEC-0055 AC-005 US-001 FR-003 NFR-002
  test("AC-005 PATCH /api/v1/settings writes palette to settings.json and audits settings_changed", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service, { apiEnabled: true, dockerEnabled: false });

    const reply = await call(service.base, "PATCH", "/api/v1/settings", {
      cookie,
      body: { palette: "ambar" },
    });
    expect(reply.status).toBe(200);
    expect(reply.json.data.palette).toBe("ambar");
    expect(reply.json.data.apiEnabled).toBe(true);
    expect(reply.json.data.dockerEnabled).toBe(false);

    const onDisk = JSON.parse(readFileSync(paths.settings(), "utf8")) as { tui?: { palette?: string; theme?: string } };
    expect(onDisk.tui?.palette).toBe("ambar");
    expect(onDisk.tui?.theme).toBe("night");

    const events = service.handle.db
      .query("SELECT detail FROM auth_events WHERE event = 'settings_changed' ORDER BY id")
      .all() as Array<{ detail: string }>;
    expect(events.map((e) => JSON.parse(e.detail))).toContainEqual({
      field: "palette",
      from: "marinho",
      to: "ambar",
    });
  });

  // SPECSFY: SPEC-0055 AC-006 US-001 FR-003 NFR-002
  test("AC-006 PATCH /api/v1/settings rejects invalid value, invalid type, no session and API key without writing", async () => {
    service = await startAuthService();
    const cookie = await createAccount(service, { apiEnabled: true, dockerEnabled: false });
    const key = (await call(service.base, "POST", "/api/v1/settings/api-key", { cookie })).json.data.key as string;

    const badValue = await call(service.base, "PATCH", "/api/v1/settings", {
      cookie,
      body: { palette: "desconhecido" },
    });
    expect(badValue.status).toBe(400);
    expect(badValue.json.error.code).toBe("validation");
    expect(badValue.json.error.fields.palette).toBe("invalid_value");

    const badType = await call(service.base, "PATCH", "/api/v1/settings", {
      cookie,
      body: { palette: 123 },
    });
    expect(badType.status).toBe(400);
    expect(badType.json.error.code).toBe("validation");
    expect(badType.json.error.fields.palette).toBe("invalid_type");

    const badNull = await call(service.base, "PATCH", "/api/v1/settings", {
      cookie,
      body: { palette: null },
    });
    expect(badNull.status).toBe(400);
    expect(badNull.json.error.fields.palette).toBe("invalid_type");

    const anonymous = await call(service.base, "PATCH", "/api/v1/settings", {
      body: { palette: "vinho" },
    });
    expect(anonymous.status).toBe(401);
    expect(anonymous.json.error.code).toBe("session_required");

    const withKey = await call(service.base, "PATCH", "/api/v1/settings", {
      body: { palette: "vinho" },
      headers: { Authorization: `Bearer ${key}` },
    });
    expect(withKey.status).toBe(403);
    expect(withKey.json.error.code).toBe("session_required");

    // None of the rejected requests wrote settings.json or recorded settings_changed.
    expect(() => readFileSync(paths.settings(), "utf8")).toThrow();
    const events = service.handle.db
      .query("SELECT detail FROM auth_events WHERE event = 'settings_changed'")
      .all();
    expect(events).toHaveLength(0);
  });
});
