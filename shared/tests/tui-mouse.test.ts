/** Mouse and the language switch of the TUI (tasks 14 and the PT · EN request). */
import "../../linux/src/edition.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
describe("mouse and language", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let closed: Promise<void>;
  const find = (text: string, last = false) => {
    const lines = setup.captureCharFrame().split("\n");
    const y = last ? lines.findLastIndex((l) => l.includes(text)) : lines.findIndex((l) => l.includes(text));
    if (y < 0) throw new Error(`not on screen: ${text}`);
    return { x: lines[y]!.indexOf(text), y };
  };
  const click = async (text: string, dx = 0, last = false) => {
    const p = find(text, last);
    await setup.mockMouse.click(p.x + dx, p.y);
    await setup.renderOnce();
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-mouse-"));
    process.env[HOME_VARIABLE] = dir;
    delete process.env.SETUPVIBE_LANG;
    setup = await createTestRenderer({ width: 140, height: 40 });
    closed = mountTui(setup.renderer, {});
    await setup.renderOnce();
  });
  afterAll(async () => {
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
  });

  // SPECSFY: SPEC-0007 AC-010 US-004 FR-004
  test("Portuguese is the default and the header switch changes the language", async () => {
    expect(setup.captureCharFrame()).toContain("1 Inventário");
    expect(setup.captureCharFrame()).toContain("[PT]");
    await click("EN", 0);
    expect(setup.captureCharFrame()).toContain("1 Inventory");
    expect(setup.captureCharFrame()).toContain("[EN]");
    expect(readFileSync(join(dir, "settings.json"), "utf8")).toContain('"language": "en"');
  });

  // SPECSFY: SPEC-0007 AC-010 US-004 FR-004
  test("L switches back and keeps the open module", async () => {
    setup.mockInput.pressKey("2");
    await setup.renderOnce();
    setup.mockInput.pressKey("L");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("[PT]");
    expect(setup.captureCharFrame()).toContain("Checklist");
  });

  // SPECSFY: SPEC-0007 AC-002 US-001 FR-001 NFR-001
  test("Esc goes back to the Home and a click on a card opens it", async () => {
    setup.mockInput.pressEscape();
    await Bun.sleep(60);
    await setup.renderOnce();
    // Click inside the card body, two rows under its title.
    const card = find("1 Inventário");
    await setup.mockMouse.click(card.x + 2, card.y + 2);
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toMatch(/›\s.*Inventário/);
    // Spec 0051 / Spec 0058: the module opens on Kits (renamed from Pacotes in SPEC-0058); the button v shows the tools, as the key does.
    expect(setup.captureCharFrame()).toContain("Kits");
    const tools = find(" v  ferramentas ");
    await setup.mockMouse.click(tools.x + 2, tools.y);
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("Categorias");
  });

  // SPECSFY: SPEC-0007 AC-012 US-004 FR-004
  test("clicks select a category and mark an item on the marker column", async () => {
    await click("Linguagens");
    expect(setup.captureCharFrame()).toContain("Node.js");
    const node = find("Node.js");
    await setup.mockMouse.click(node.x - 4, node.y);
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("1 marcados");
    await setup.mockMouse.click(node.x + 2, node.y);
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("1 marcados");
    expect(setup.captureCharFrame()).toContain("i  Instalar");
  });

  // SPECSFY: SPEC-0007 AC-012 US-004 FR-004
  test("a key in the status bar acts like the key; a click outside closes the help", async () => {
    await click(" ? ", 1, true);
    expect(setup.captureCharFrame()).toContain("Teclas");
    await click("Categorias");
    expect(setup.captureCharFrame()).not.toContain("troca o idioma");
  });
});

describe("inventory panel keys", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let closed: Promise<void>;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-focus-"));
    process.env[HOME_VARIABLE] = dir;
    process.env.SETUPVIBE_LANG = "en";
    setup = await createTestRenderer({ width: 140, height: 40 });
    closed = mountTui(setup.renderer, { initialTab: "inventory" });
    await setup.renderOnce();
    // Spec 0051: the Inventory opens on the bundles; v shows the tools these tests read.
    setup.mockInput.pressKey("v");
    await setup.renderOnce();
  });
  afterAll(async () => {
    setup.renderer.destroy();
    await closed.catch(() => undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env[HOME_VARIABLE];
    delete process.env.SETUPVIBE_LANG;
  });

  test("c focuses the categories and j/k change the category; f and Tab go back to the tools", async () => {
    expect(setup.captureCharFrame()).toMatch(/f · \S*\s*System/);
    setup.mockInput.pressKey("c");
    setup.mockInput.pressKey("j");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toMatch(/f · \S*\s*Languages/);
    setup.mockInput.pressKey("f");
    setup.mockInput.pressKey("j");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toMatch(/f · \S*\s*Languages/);
    setup.mockInput.pressTab();
    setup.mockInput.pressKey("j");
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toMatch(/f · \S*\s*Terminal tools/);
  });
});
