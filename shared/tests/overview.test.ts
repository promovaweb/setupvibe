import "../../linux/src/edition.ts";
/**
 * Module summary and next step shared by the TUI Home and the web
 * (spec 0033, FR-009): the rule of the next step and the cards of the edition.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { mountTui } from "../core/tui/index.ts";
import { availableScreens } from "../core/tui/screens/index.ts";
import { nextStep, overview } from "../overview.ts";
import { hasText, tr } from "../tui/i18n.ts";

const base = { hasInventory: true, virtual: undefined, v1Pending: false, initOk: true, failed: 0, outdated: 0, done: 5 };

describe("overview", () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-overview-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "en";
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
  });

  // SPECSFY: SPEC-0033 AC-012 US-004 FR-007 FR-008 FR-009 NFR-002
  test("AC-012: two failed items point the next step at the Doctor, as the TUI Home does", () => {
    expect(nextStep({ ...base, failed: 2 })).toEqual({ key: "overview.nextFix", target: "doctor" });
    expect(nextStep({ ...base, failed: 2, initOk: false })).toEqual({ key: "overview.nextInit", target: "doctor" });
    // Spec 0048: the migration has its own screen, which the next step opens.
    expect(nextStep({ ...base, v1Pending: true, failed: 2 })).toEqual({ key: "overview.nextMigrate", target: "migrate" });
    expect(nextStep({ ...base, outdated: 1 })).toEqual({ key: "overview.nextUpdate", target: "inventory" });
    expect(nextStep({ ...base, done: 0 })).toEqual({ key: "overview.nextInstall", target: "inventory" });
    expect(nextStep(base)).toEqual({ key: "overview.nextNone", target: "inventory" });
    expect(nextStep({ ...base, hasInventory: false, virtual: "wsl" })).toEqual({ key: "overview.nextVirtual", target: "wsl" });
  });

  // SPECSFY: SPEC-0033 AC-012 US-004 FR-009
  test("AC-012: one card per module of the edition, numbered as the TUI keys, with translatable facts", () => {
    const result = overview();
    const ids = availableScreens().map((screen) => screen.id);
    expect(result.cards.map((card) => card.module)).toEqual(ids);
    expect(result.cards.map((card) => card.number)).toEqual(ids.map((_, index) => index + 1));
    for (const card of result.cards) {
      expect(hasText(card.title_key)).toBe(true);
      expect(["ok", "warn", "error", "off"]).toContain(card.state);
    }
    expect(Number.isNaN(Date.parse(result.at))).toBe(false);
    expect(hasText(result.next.key)).toBe(true);
    // The next step opens a module, or the Migration screen while the migration is possible (spec 0048).
    expect([...ids, "migrate"]).toContain(result.next.target);
    // Nothing of the machine that is a secret travels in the summary.
    expect(JSON.stringify(result)).not.toMatch(/password|token|secret/i);
  });

  // SPECSFY: SPEC-0033 AC-012 US-004 FR-009 NFR-002
  test("AC-012: the TUI Home shows the next step computed by the shared module", async () => {
    const setup = await createTestRenderer({ width: 140, height: 40 });
    const closed = mountTui(setup.renderer, {});
    await setup.renderOnce();
    const text = tr(overview().next.key as Parameters<typeof tr>[0]);
    expect(text.length).toBeGreaterThan(10);
    expect(setup.captureCharFrame()).toContain(text.slice(0, 40));
    setup.renderer.destroy();
    await closed.catch(() => undefined);
  });
});
