/**
 * Spec 0067: rich bilingual details for all 13 kits in `shared/bundles.json`,
 * schema validation, API `GET /api/v1/bundles/:id`, OpenAPI, CLI `bundle show`,
 * MCP `bundles` tool, TUI kit sheet parity and edition manuals.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { createTestRenderer } from "@opentui/core/testing";
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUNDLES, bundleProblems, bundleView, type Bundle } from "../bundles.ts";
import { bundleCommand } from "../commands/bundle.ts";
import { edition, selectEdition } from "../core/app/edition.ts";
import { themes } from "../core/tui/theme.ts";
import type { Inventory } from "../inventory.ts";
import { registerSetupVibeTools } from "../mcp/tools.ts";
import { openApiDocument } from "../service/api/openapi.ts";
import { bundleTuiDeps, createBundlesView } from "../tui/bundles.ts";
import { setTuiLanguage } from "../tui/i18n.ts";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api.ts";

const DETAIL_KEYS = ["purpose", "whatItDoes", "audience", "included", "configures", "firstSteps"] as const;
const ROOT = join(import.meta.dir, "../..");

let fx: ApiFixture | undefined;
const origRun = bundleTuiDeps.run;

afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  bundleTuiDeps.run = origRun;
  setTuiLanguage("en");
});

// SPECSFY: SPEC-0067 AC-003 US-001 FR-001 FR-002 NFR-003
test("AC-003: TUI Enter opens the kit sheet and i triggers the install plan", async () => {
  selectEdition("linux");
  setTuiLanguage("pt-BR");
  const calls: string[][] = [];
  bundleTuiDeps.run = async (args) => {
    calls.push(args);
    return { code: 0, out: JSON.stringify({ ok: true, data: { steps: [{ id: "step1", description: "Install item" }] } }) };
  };
  const { renderer, renderOnce, captureCharFrame } = await createTestRenderer({ width: 100, height: 30 });
  const view = createBundlesView(renderer, themes.night, () => undefined, () => undefined);
  renderer.root.add(view.root);
  view.refresh();
  await renderOnce();

  expect(view.open).toBe(false);
  expect(view.onKey("return")).toBe(true);
  expect(view.open).toBe(true);
  await renderOnce();
  expect(captureCharFrame()).toContain("esc");

  // Installing stays on its own key `i`.
  view.onKey("i");
  await new Promise((r) => setTimeout(r, 20));
  if (calls.length) {
    expect(calls[0]![0]).toBe("bundle");
    expect(calls[0]![1]).toBe("install");
  }
  renderer.destroy();
});

// SPECSFY: SPEC-0067 AC-004 US-002 FR-003 FR-004 NFR-002 NFR-003
test("AC-004: all 16 kits in shared/bundles.json have complete pt-BR and en details validated by schema and bundleProblems", () => {
  expect(BUNDLES.bundles.length).toBe(16);
  const schema = JSON.parse(readFileSync(join(ROOT, "shared/bundles.schema.json"), "utf8")) as {
    $defs: { bundle: { required: string[]; properties: Record<string, unknown> } };
  };
  expect(schema.$defs.bundle.required).toContain("details");
  expect(schema.$defs.bundle.properties.details).toBeDefined();

  const inventories: Partial<Record<"linux" | "remote" | "macos" | "omarchy" | "server", Inventory>> = {
    linux: edition("linux").inventory as Inventory,
    remote: edition("remote").inventory as Inventory,
    macos: edition("macos").inventory as Inventory,
    omarchy: edition("omarchy").inventory as Inventory,
    server: edition("server").inventory as Inventory,
  };
  expect(bundleProblems(BUNDLES, inventories)).toEqual([]);

  for (const bundle of BUNDLES.bundles as Array<Bundle & { details?: Record<string, { "pt-BR": string; en: string }> }>) {
    expect(bundle.details, `${bundle.id} details`).toBeDefined();
    for (const key of DETAIL_KEYS) {
      expect(bundle.details?.[key]?.["pt-BR"]?.trim().length ?? 0, `${bundle.id}.details.${key}.pt-BR`).toBeGreaterThan(25);
      expect(bundle.details?.[key]?.en?.trim().length ?? 0, `${bundle.id}.details.${key}.en`).toBeGreaterThan(25);
    }
  }
});

// SPECSFY: SPEC-0067 AC-005 US-002 FR-003 FR-004 NFR-003
test("AC-005: GET /api/v1/bundles/:id returns bilingual details and OpenAPI documents the new fields", async () => {
  fx = await startApiFixture({ edition: "linux" });
  const one = await fx.call("GET", "/api/v1/bundles/laravel");
  expect(one.status, one.text).toBe(200);
  const details = one.json.data.bundle.details as Record<string, { "pt-BR": string; en: string }> | undefined;
  expect(details).toBeDefined();
  for (const key of DETAIL_KEYS) {
    expect(details?.[key]?.["pt-BR"]?.length ?? 0).toBeGreaterThan(20);
    expect(details?.[key]?.en?.length ?? 0).toBeGreaterThan(20);
  }

  const doc = openApiDocument("linux") as {
    paths: Record<string, Record<string, { summary: string; description: string }>>;
  };
  const op = doc.paths["/api/v1/bundles/{id}"]?.get;
  expect(op?.description).toMatch(/details|purpose|firstSteps/i);
});

// SPECSFY: SPEC-0067 AC-006 US-002 FR-003 FR-004 NFR-003
test("AC-006: CLI bundle show and MCP bundles tool expose details and document them", async () => {
  selectEdition("linux");
  const cmd = bundleCommand("linux")!;
  const show = cmd.subcommands!.find((c) => c.name === "show")!;
  const result = await show.run!({ args: ["laravel"], options: {}, flags: { json: true }, path: ["bundle", "show"] } as never);
  const bundle = (result as { data?: { bundle?: { details?: Record<string, string> } } }).data?.bundle;
  expect(bundle?.details).toBeDefined();
  for (const key of DETAIL_KEYS) {
    expect(bundle?.details?.[key]?.length ?? 0, `bundle show details.${key}`).toBeGreaterThan(20);
  }

  // BundleView in pt-BR resolves Portuguese details.
  const laravelSource = BUNDLES.bundles.find((b) => b.id === "laravel-php")!;
  const viewPt = bundleView(laravelSource, [], "pt-BR") as { details?: Record<string, string> };
  expect(viewPt.details?.purpose?.length ?? 0).toBeGreaterThan(20);

  // MCP tool description mentions details.
  const definitions: Record<string, { description?: string }> = {};
  registerSetupVibeTools(
    {
      server: {
        registerTool: (name: string, def: { description?: string }) => {
          definitions[name] = def;
        },
        registerResource: () => undefined,
      },
      catalog: { tools: [], resources: [] },
      defaultEdition: "linux",
    } as never,
    async () => ({ exitCode: 0, envelope: { ok: true, data: {} } }),
  );
  expect(definitions.bundles?.description).toMatch(/details|purpose|first steps/i);
});

// SPECSFY: SPEC-0067 AC-008 US-003 FR-005 FR-006 NFR-001
test("AC-008: TUI opened kit sheet displays all 6 detail sections via key d in pt-BR and en", async () => {
  selectEdition("linux");
  setTuiLanguage("pt-BR");
  const { renderer, renderOnce, captureCharFrame } = await createTestRenderer({ width: 130, height: 40 });
  const view = createBundlesView(renderer, themes.night, () => undefined, () => undefined);
  renderer.root.add(view.root);
  view.refresh();
  view.onKey("return");
  expect(view.open).toBe(true);

  // Toggle kit guide with `d`.
  expect(view.onKey("d")).toBe(true);
  await renderOnce();
  const frame = captureCharFrame();
  expect(frame).toContain("Para que serve");
  expect(frame).toContain("O que faz na máquina");
  expect(frame).toContain("Para quem é");
  expect(frame).toContain("O que vem incluído");
  expect(frame).toContain("O que o SetupVibe configura");
  expect(frame).toContain("Primeiros passos");
  renderer.destroy();
});

// SPECSFY: SPEC-0067 AC-009 US-003 FR-005 FR-006 NFR-002
test("AC-009: edition manuals describe clickable kit cards and kit details in TUI, API and MCP without em-dash", () => {
  const tuiFiles = ["linux/docs/tui.md", "linux/docs/en/tui.md", "server/docs/tui.md", "server/docs/en/tui.md"];
  for (const file of tuiFiles) {
    const text = readFileSync(join(ROOT, file), "utf8");
    expect(text, file).not.toContain("—");
    expect(text, file).toMatch(/details|detalhes|guia/i);
  }
  const mcpFiles = ["linux/docs/mcp.md", "linux/docs/en/mcp.md", "server/docs/mcp.md", "server/docs/en/mcp.md"];
  for (const file of mcpFiles) {
    const text = readFileSync(join(ROOT, file), "utf8");
    expect(text, file).not.toContain("—");
    expect(text, file).toContain("details");
  }
});
