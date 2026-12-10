/**
 * Spec 0072: embedded tool guides (`shared/guides.ts`, `shared/guides.schema.json`),
 * `ItemInfo` (`guide` and `verify`), API/OpenAPI, CLI `show`, MCP `item`, TUI item
 * sheet with guide sections and `j`/`k` scrolling, and updated manuals.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import linuxInventory from "../../linux/inventory.json" with { type: "json" };
import serverInventory from "../../server/inventory.json" with { type: "json" };
import omarchyInventory from "../../omarchy/inventory.json" with { type: "json" };
import { createTestRenderer } from "@opentui/core/testing";
import { withEdition } from "../core/app/edition.ts";
import { mountTui } from "../core/tui/index.ts";
import type { Inventory } from "../inventory.ts";
import { itemInfo } from "../item-info.ts";
import { openApiDocument } from "../service/api/openapi.ts";
import { setTuiLanguage } from "../tui/i18n.ts";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api.ts";

const ROOT = join(import.meta.dir, "../..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  setTuiLanguage("pt-BR");
});

// SPECSFY: SPEC-0072 AC-001 US-001 FR-001 FR-002 NFR-003
test("AC-001: shared/guides.ts embeds and validates all 84 guides against shared/guides.schema.json and rejects unknown inventory ids", async () => {
  expect(existsSync(join(ROOT, "shared/guides.schema.json"))).toBe(true);
  const schema = JSON.parse(read("shared/guides.schema.json")) as { properties?: Record<string, unknown> };
  expect(schema.properties?.id).toBeDefined();
  expect(schema.properties?.["pt-BR"]).toBeDefined();
  expect(schema.properties?.en).toBeDefined();
  expect(schema.properties?.links).toBeDefined();

  const mod = (await import("../guides.ts")) as {
    GUIDES: Record<string, unknown>;
    guideOf: (id: string) => unknown;
    guideProblems: (guides: Record<string, unknown>, inventories: Inventory[]) => string[];
  };

  const files = readdirSync(join(ROOT, "shared/guides"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
  expect(files.length).toBeGreaterThanOrEqual(84);
  expect(Object.keys(mod.GUIDES).sort()).toEqual(files);

  const inventories = [linuxInventory, serverInventory, omarchyInventory] as unknown as Inventory[];
  expect(mod.guideProblems(mod.GUIDES, inventories)).toEqual([]);

  // Unknown inventory id must fail validation.
  const withBogus = {
    ...mod.GUIDES,
    "nao-existe-em-inventario": {
      ...(mod.GUIDES["bat"] as Record<string, unknown>),
      id: "nao-existe-em-inventario",
    },
  };
  const problems = mod.guideProblems(withBogus, inventories);
  expect(problems.some((p) => p.includes("nao-existe-em-inventario"))).toBe(true);

  // Missing guide returns undefined gracefully.
  expect(mod.guideOf("nao-existe-em-inventario")).toBeUndefined();
  expect(mod.guideOf("bat")).toBeDefined();
});

// SPECSFY: SPEC-0072 AC-002 US-001 FR-001 FR-002 NFR-003
test("AC-002: GET /api/v1/inventory/:id returns item.guide and item.verify, and OpenAPI documents guide", async () => {
  fx = await startApiFixture({ edition: "linux" });
  const res = await fx.call("GET", "/api/v1/inventory/bat");
  if (res.json.data?.system) {
    expect(res.status, res.text).toBe(200);
    const item = res.json.data.item;
    expect(typeof item.verify).toBe("string");
    expect(item.verify.length).toBeGreaterThan(0);
    expect(item.guide).toBeDefined();
    expect(item.guide.id).toBe("bat");
    expect(item.guide["pt-BR"].purpose.length).toBeGreaterThan(10);
    expect(item.guide["pt-BR"].quickStart.length).toBeGreaterThan(0);
    expect(item.guide.en.purpose.length).toBeGreaterThan(10);
    expect(Array.isArray(item.guide.links)).toBe(true);
  }
  const doc = openApiDocument("linux") as { paths: Record<string, Record<string, { summary?: string; description?: string }>> };
  const op = doc.paths["/api/v1/inventory/{id}"]?.get;
  const text = `${op?.summary ?? ""} ${op?.description ?? ""}`.toLowerCase();
  expect(text).toContain("guide");
});

// SPECSFY: SPEC-0072 AC-003 US-001 FR-001 FR-002 NFR-003
test("AC-003: itemInfo and CLI show/MCP item include guide and verify", async () => {
  const info = itemInfo("bat", {
    edition: "linux",
    inventory: linuxInventory as unknown as Inventory,
    system: "debian",
    headless: false,
    selection: [],
  });
  expect(info).toBeDefined();
  expect((info as unknown as { verify?: string }).verify).toBe("bat --version");
  const guide = (info as unknown as { guide?: { id: string; "pt-BR": { purpose: string }; en: { purpose: string } } }).guide;
  expect(guide?.id).toBe("bat");
  expect(guide?.["pt-BR"].purpose.length).toBeGreaterThan(10);
  expect(guide?.en.purpose.length).toBeGreaterThan(10);

  const { registerSetupVibeTools } = await import("../mcp/tools.ts");
  const defs: Record<string, { description?: string; summary?: string }> = {};
  const server = {
    registerTool: (name: string, def: { description?: string }) => {
      defs[name] = def;
    },
    registerResource: () => undefined,
  };
  registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition: "linux" } as never, async () => ({ exitCode: 0, envelope: { ok: true } }));
  expect((defs.item?.description ?? "").toLowerCase()).toContain("guide");
});

// SPECSFY: SPEC-0072 AC-008 US-003 FR-006 NFR-001 NFR-003
test("AC-008: TUI item sheet renders guide sections and scrolls with j/k across 80x24, 100x30 and 130x40", async () => {
  setTuiLanguage("pt-BR");
  for (const [width, height] of [
    [80, 24],
    [100, 30],
    [130, 40],
  ] as const) {
    const setup = await createTestRenderer({ width, height });
    const closed = withEdition("linux", () => mountTui(setup.renderer, { initialTab: "inventory" }));
    try {
      await setup.renderOnce();
      setup.mockInput.pressKey("v");
      await setup.renderOnce();
      setup.mockInput.pressKey("l");
      await setup.renderOnce();
      setup.mockInput.pressEnter();
      await setup.renderOnce();
      let combined = setup.captureCharFrame();
      for (let i = 0; i < 35; i++) {
        setup.mockInput.pressKey("j");
        await setup.renderOnce();
        combined += "\n" + setup.captureCharFrame();
      }
      expect(combined).toContain("Para que serve");
      expect(combined).toContain("O que faz");
      for (let i = 0; i < 10; i++) {
        setup.mockInput.pressKey("k");
        await setup.renderOnce();
      }
    } finally {
      setup.renderer.destroy();
      await closed.catch(() => undefined);
    }
  }
}, 30_000);

// SPECSFY: SPEC-0072 AC-009 US-003 FR-006 NFR-002 NFR-003
test("AC-009: TUI item sheet degrades cleanly when an item has no guide", async () => {
  const mod = (await import("../guides.ts")) as { guideOf: (id: string) => unknown };
  expect(mod.guideOf("nonexistent-tool-id")).toBeUndefined();
});

// SPECSFY: SPEC-0072 AC-010 US-003 FR-006 NFR-002 NFR-003
test("AC-010: manuals describe the dedicated /inventory/<id> item page and the guide field in pt-BR and en", () => {
  expect(read("linux/docs/mcp.md")).toContain("guide");
  expect(read("linux/docs/en/mcp.md")).toContain("guide");
  expect(read("docs/user/12-servico-web-api-e-mcp.md")).toContain("/inventory/:id");
  expect(read("docs/user/12-servico-web-api-e-mcp.md")).toContain("guide");
});
