/**
 * OpenAPI document of the API (spec 0031): OpenAPI 3.1 generated from the
 * routes of the running edition, with both security schemes, behind the
 * same authentication as the other routes.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
});

/** Structural check of an OpenAPI 3.1 document; returns the problems found. */
function structural(doc: any): string[] {
  const problems: string[] = [];
  if (doc?.openapi !== "3.1.0") problems.push("openapi");
  if (!doc?.info?.title || !doc?.info?.version) problems.push("info");
  if (!doc?.paths || typeof doc.paths !== "object") problems.push("paths");
  for (const [path, item] of Object.entries<any>(doc?.paths ?? {})) {
    if (!path.startsWith("/")) problems.push(`path ${path}`);
    for (const [method, op] of Object.entries<any>(item)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method)) problems.push(`${path} ${method}`);
      if (!op.responses || !Object.keys(op.responses).length) problems.push(`${method} ${path} responses`);
      for (const match of path.matchAll(/\{([^}]+)\}/g)) if (!(op.parameters ?? []).some((p: any) => p.in === "path" && p.name === match[1])) problems.push(`${method} ${path} param ${match[1]}`);
    }
  }
  return problems;
}

describe("API OpenAPI", () => {
  // SPECSFY: SPEC-0031 AC-020 US-006 FR-009 NFR-004
  test("AC-020 openapi.json declara 3.1.0, passa na validação estrutural e lista todas as rotas", async () => {
    fx = await startApiFixture({ edition: "server" });
    const reply = await fx.call("GET", "/api/v1/openapi.json");
    expect(reply.status).toBe(200);
    const doc = reply.json;
    expect(structural(doc)).toEqual([]);
    expect(doc.components.securitySchemes.cookieAuth).toMatchObject({ type: "apiKey", in: "cookie", name: "setupvibe_session" });
    expect(doc.components.securitySchemes.bearerAuth).toMatchObject({ type: "http", scheme: "bearer" });
    expect(doc.components.schemas.Error).toBeTruthy();
    const routes = fx.router.routes().filter((r) => r.path.startsWith("/api/v1/") && r.method !== "WS" && r.auth === "session-or-key" && !r.path.startsWith("/api/v1/test/"));
    expect(routes.length).toBeGreaterThan(20);
    for (const route of routes) {
      const path = route.path.replace(/:([a-z_]+)/g, "{$1}");
      const op = doc.paths[path]?.[route.method.toLowerCase()];
      expect(op, `${route.method} ${route.path}`).toBeTruthy();
      expect(op.responses["200"] ?? op.responses["201"] ?? op.responses["202"]).toBeTruthy();
      expect(op.security).toEqual([{ cookieAuth: [] }, { bearerAuth: [] }]);
    }
    expect(doc.paths["/api/v1/stats/history"].get.parameters.map((p: any) => p.name)).toEqual(expect.arrayContaining(["metric", "from", "to", "step"]));
  });

  // SPECSFY: SPEC-0031 AC-021 US-006 FR-003 FR-009
  test("AC-021 GET /api/v1/qemu aparece só no documento da Omarchy", async () => {
    fx = await startApiFixture({ edition: "omarchy" });
    const omarchy = (await fx.call("GET", "/api/v1/openapi.json")).json;
    expect(omarchy.paths["/api/v1/qemu"]?.get).toBeTruthy();
    await fx.stop();
    fx = await startApiFixture({ edition: "server" });
    const server = (await fx.call("GET", "/api/v1/openapi.json")).json;
    expect(server.paths["/api/v1/qemu"]).toBeUndefined();
  });

  // SPECSFY: SPEC-0031 AC-022 US-006 FR-002 FR-009
  test("AC-022 openapi.json sem credencial devolve 401 session_required sem nenhuma rota", async () => {
    fx = await startApiFixture();
    const reply = await fx.call("GET", "/api/v1/openapi.json", { auth: "none" });
    expect(reply.status).toBe(401);
    expect(reply.json.error.code).toBe("session_required");
    expect(reply.text).not.toContain("/api/v1/system");
    expect(reply.text).not.toContain("paths");
  });
});
