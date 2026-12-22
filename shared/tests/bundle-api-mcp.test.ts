/**
 * Bundles in the API, the operations catalog and the MCP (spec 0051): the
 * reads with the state, `bundle install` through the parity table, the
 * OpenAPI document, the two tools and the machine commands of the MCP over
 * HTTP.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { machineCommands, validateOperation } from "../service/api/operations/catalog";
import { openApiDocument } from "../service/api/openapi";
import { webOperations } from "../parity";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

describe("API", () => {
  // SPECSFY: SPEC-0051 AC-010 US-004 FR-004
  test("AC-010: GET /api/v1/bundles and /api/v1/bundles/:id answer the bundles with their state", async () => {
    fx = await startApiFixture({ edition: "linux" });
    const all = await fx.call("GET", "/api/v1/bundles");
    expect(all.status, all.text).toBe(200);
    expect(all.json.data).toHaveProperty("system");
    const bundles = all.json.data.bundles as Array<Record<string, unknown>>;
    if (all.json.data.system) {
      expect(bundles.map((b) => b.id)).toContain("laravel-php");
      for (const field of ["id", "name", "description", "icon", "items", "total", "done", "missing", "outdated", "failed", "state"]) expect(bundles[0]).toHaveProperty(field);
      const one = await fx.call("GET", "/api/v1/bundles/laravel");
      expect(one.status, one.text).toBe(200);
      const items = one.json.data.bundle.items as Array<{ id: string; name: string; description?: { en: string; "pt-BR": string } }>;
      expect(items.map((i) => i.id)).toEqual(["php-build-deps", "php", "composer", "laravel-installer", "node", "pnpm", "carbon"]);
      for (const item of items) {
        expect(item.description?.["pt-BR"]?.length ?? 0, `${item.id} pt-BR description`).toBeGreaterThan(3);
        expect(item.description?.en?.length ?? 0, `${item.id} en description`).toBeGreaterThan(3);
      }
    } else expect(bundles).toEqual([]);
    const missing = await fx.call("GET", "/api/v1/bundles/nada");
    expect(missing.status).toBe(404);
    expect(missing.json.error.code).toBe("not_found");
  });

  // SPECSFY: SPEC-0051 AC-011 US-004 US-002 FR-004 NFR-001
  test("AC-011: bundle install joins the operations catalog through the parity table", () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as const) {
      expect(webOperations(id).some((a) => a.command?.join(" ") === "bundle install")).toBe(true);
    }
    const valid = validateOperation("linux", { command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" } });
    expect(valid.argv(true)).toEqual(["linux", "bundle", "install", "laravel", "--exclude", "pnpm", "--dry-run", "--json"]);
    expect(valid.argv(false)).toEqual(["linux", "bundle", "install", "laravel", "--exclude", "pnpm", "--json"]);
    expect(() => validateOperation("linux", { command: ["bundle", "install"], args: ["laravel"], options: { "backup-existing": true } })).toThrow();
    // Reading is a route, not an operation.
    expect(() => validateOperation("linux", { command: ["bundle", "list"] })).toThrow();
  });

  // SPECSFY: SPEC-0051 AC-012 US-004 FR-004 NFR-003
  test("AC-012: the OpenAPI document describes the bundle routes", () => {
    const doc = openApiDocument("linux") as { paths: Record<string, Record<string, { tags: string[]; summary: string; description: string; responses: Record<string, { content?: unknown }> }>> };
    const list = doc.paths["/api/v1/bundles"]?.get;
    const one = doc.paths["/api/v1/bundles/{id}"]?.get;
    for (const op of [list, one]) {
      expect(op?.tags).toEqual(["modules"]);
      expect(op?.summary.length).toBeGreaterThan(10);
      expect(op?.description.length).toBeGreaterThan(10);
      expect(op?.responses["200"]?.content).toBeDefined();
    }
    expect(one?.responses["404"]).toBeDefined();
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

  // SPECSFY: SPEC-0051 AC-013 US-004 FR-005 NFR-001
  test("AC-013: the bundles tool lists and shows the bundles, read-only", async () => {
    expect(handlers.bundles).toBeDefined();
    expect(definitions.bundles?.annotations?.readOnlyHint).toBe(true);
    await handlers.bundles!({});
    await handlers.bundles!({ id: "laravel" });
    expect(calls.slice(-2)).toEqual([["linux", "bundle", "list"], ["linux", "bundle", "show", "laravel"]]);
  });

  // SPECSFY: SPEC-0051 AC-025 US-004 FR-005 NFR-001
  test("AC-025: bundle_install is a dry run unless dry_run is false", async () => {
    await handlers.bundle_install!({ id: "laravel", exclude: ["pnpm"], dry_run: true });
    expect(calls.at(-1)).toEqual(["linux", "bundle", "install", "laravel", "--exclude", "pnpm", "--dry-run"]);
    await handlers.bundle_install!({ id: "laravel", dry_run: false, force: true });
    expect(calls.at(-1)).toEqual(["linux", "bundle", "install", "laravel", "--force"]);
  });

  // SPECSFY: SPEC-0051 AC-026 FR-005 FR-008
  test("AC-026: the MCP over HTTP counts bundle install as a machine command and the manual documents both tools", () => {
    expect(machineCommands("linux").some((e) => e.path.join(" ") === "bundle install")).toBe(true);
    const root = join(import.meta.dir, "../..");
    for (const file of ["linux/docs/mcp.md", "linux/docs/en/mcp.md", "server/docs/mcp.md", "server/docs/en/mcp.md"]) {
      const text = readFileSync(join(root, file), "utf8");
      expect(text, file).toContain("bundles");
      expect(text, file).toContain("bundle_install");
    }
  });
});
