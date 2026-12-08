/**
 * The item sheet in the API, the parity table and the MCP (spec 0052): the
 * route GET /api/v1/inventory/{id}, its OpenAPI text, the read in the
 * inventory row of the parity table and the read-only `item` tool.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { openApiDocument } from "../service/api/openapi";
import { parityRows } from "../parity";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

describe("API", () => {
  // SPECSFY: SPEC-0052 AC-008 US-003 FR-004 FR-003 NFR-003
  test("AC-008: GET /api/v1/inventory/:id answers the sheet of one item, 404 for an unknown id, described in OpenAPI", async () => {
    fx = await startApiFixture({ edition: "linux" });
    const one = await fx.call("GET", "/api/v1/inventory/composer");
    if (one.json.data?.system) {
      expect(one.status, one.text).toBe(200);
      const item = one.json.data.item;
      for (const field of ["id", "name", "details", "homepage", "status", "requires", "requiredBy", "bundles", "installedAt", "binary", "command"]) expect(item, field).toHaveProperty(field);
      expect(item.details).toHaveProperty("pt-BR");
      expect(item.requires.map((r: { id: string }) => r.id)).toEqual(["php"]);
    }
    const missing = await fx.call("GET", "/api/v1/inventory/nada");
    expect(missing.status).toBe(404);
    expect(missing.json.error.code).toBe("not_found");
    // The list keeps its shape and gains the long description.
    const list = await fx.call("GET", "/api/v1/inventory");
    expect(list.status).toBe(200);
    if (list.json.data.system) expect(list.json.data.categories[0].items[0]).toHaveProperty("details");

    const doc = openApiDocument("linux") as { paths: Record<string, Record<string, { tags: string[]; summary: string; description: string; responses: Record<string, unknown> }>> };
    const op = doc.paths["/api/v1/inventory/{id}"]?.get;
    expect(op?.tags).toEqual(["modules"]);
    expect(op?.summary.length).toBeGreaterThan(10);
    expect(op?.responses["404"]).toBeDefined();
  });
});

describe("MCP", () => {
  const { registerSetupVibeTools } = require("../mcp/tools") as typeof import("../mcp/tools");
  type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown>; isError?: boolean }>;
  const handlers: Record<string, Handler> = {};
  const definitions: Record<string, { annotations?: { readOnlyHint?: boolean } }> = {};
  const calls: string[][] = [];
  const server = {
    registerTool: (name: string, def: { annotations?: { readOnlyHint?: boolean } }, handler: Handler) => {
      handlers[name] = handler;
      definitions[name] = def;
    },
    registerResource: () => undefined,
  };
  const catalog = { tools: [] as Array<{ name: string }>, resources: [] as Array<{ name: string }> };
  registerSetupVibeTools({ server, catalog, defaultEdition: "linux" } as never, async (args) => {
    calls.push(args);
    return { exitCode: 0, envelope: { ok: true, data: { args } } };
  });

  // SPECSFY: SPEC-0052 AC-009 US-003 FR-004 NFR-002 NFR-003
  test("AC-009: the item tool runs show, read-only, and the parity table lists the read of the sheet", async () => {
    expect(handlers.item).toBeDefined();
    expect(definitions.item?.annotations?.readOnlyHint).toBe(true);
    await handlers.item!({ id: "composer" });
    expect(calls.at(-1)).toEqual(["linux", "show", "composer"]);
    const inventory = parityRows("linux").find((row) => row.tui === "inventory")!;
    expect(inventory.actions.some((a) => a.route === "GET /api/v1/inventory/:id")).toBe(true);
    expect(inventory.data.join(" ")).toContain("long description");
  });
});
