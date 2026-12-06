import "../../linux/src/edition.ts";
/**
 * History panel of the Machine module (spec 0033, US-007): CPU and memory of
 * 6 hours and 7 days read from service.db, or how to start keeping them.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { mountTui } from "../core/tui/index.ts";
import { openServiceDb, setServiceDb } from "../service/db.ts";

describe("TUI Machine history", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-tui-history-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "pt-BR";
    // Another test file of the same process may have read the language already.
    resetTuiLanguage();
  });
  afterEach(() => {
    setServiceDb(undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
    resetTuiLanguage();
  });

  const machineFrame = async () => {
    const setup = await createTestRenderer({ width: 160, height: 60 });
    const closed = mountTui(setup.renderer, { initialTab: "machine" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await setup.renderOnce();
    const text = setup.captureCharFrame();
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    return text;
  };

  // SPECSFY: SPEC-0033 AC-021 US-007 FR-016 FR-017
  test("AC-021: without service.db the History panel says how to start keeping the history", async () => {
    const text = await machineFrame();
    expect(text).toContain("Histórico");
    expect(text).toContain("Instale o serviço para guardar o histórico");
    expect(text).toContain("service install");
  });

  // SPECSFY: SPEC-0033 AC-021 US-007 FR-016 FR-017
  test("AC-021: with service.db the History panel shows the 6 hours and the 7 days of CPU and memory", async () => {
    openServiceDb().close();
    const text = await machineFrame();
    expect(text).toContain("Histórico");
    expect(text).toContain("6 horas");
    expect(text).toContain("7 dias");
    expect(text).not.toContain("Instale o serviço para guardar o histórico");
  });
});
