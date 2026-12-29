/**
 * Delivery of the embedded web (spec 0033, FR-014 and FR-015): status, cache
 * and security headers of `serveWeb()` over a manifest.
 */
import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serveWeb, type WebManifest } from "../service/web/serve.ts";

describe("serveWeb", () => {
  let dir: string;
  let manifest: WebManifest;
  const get = (path: string, headers: Record<string, string> = {}) => serveWeb(new Request(`http://127.0.0.1:7373${path}`, { headers }), manifest);

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-web-"));
    writeFileSync(join(dir, "app-3f2a9c.js"), "console.log('web')");
    writeFileSync(join(dir, "service.db"), "SQLite format 3");
    manifest = {
      indexHtml: '<!doctype html><html lang="pt-BR"><head><title>SetupVibe</title></head><body><div id="root"></div><script type="module" src="/assets/app-3f2a9c.js"></script></body></html>',
      assets: { "/assets/app-3f2a9c.js": { file: join(dir, "app-3f2a9c.js"), type: "text/javascript; charset=utf-8", immutable: true } },
    };
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  // SPECSFY: SPEC-0033 AC-017 US-006 FR-014 FR-015 NFR-005
  test.each([
    ["/", 200, "no-store"],
    ["/settings", 200, "no-store"],
    ["/assets/app-3f2a9c.js", 200, "public, max-age=31536000, immutable"],
    ["/assets/../service.db", 404, "no-store"],
    ["/assets/%2e%2e/service.db", 404, "no-store"],
    ["/assets/nao-existe.js", 404, "no-store"],
  ])("AC-017: %s answers %i with Cache-Control %s", async (path, status, cache) => {
    const response = get(path);
    expect(response).toBeDefined();
    expect(response!.status).toBe(status);
    expect(response!.headers.get("Cache-Control")).toBe(cache);
    const body = await response!.text();
    expect(body).not.toContain("SQLite");
    if (status === 200 && !path.startsWith("/assets/")) {
      expect(response!.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
      expect(body).toBe(manifest.indexHtml);
    }
    if (path === "/assets/app-3f2a9c.js") expect(body).toBe("console.log('web')");
  });

  // SPECSFY: SPEC-0033 AC-017 US-006 FR-014 FR-015
  // SPECSFY: SPEC-0111 AC-005
  test("AC-005 (0111): the address of an item opens the page, whatever the name of the item", () => {
    const status = (path: string) => serveWeb(new Request(`http://127.0.0.1:7373${path}`), manifest)!.status;
    for (const path of ["/logs/2026-12-28T11-30-00-000Z-update.log", "/ansible/infra/producao/machines/web.example.com", "/tailscale/services/svc%3Aweb%2F443", "/docker/stacks/app.v2/source", "/users/Maria_Silva", "/logs/50%", "/logs/"]) expect([path, status(path)]).toEqual([path, 200]);
    for (const path of ["/robots.txt", "/favicon.ico", "/assets/missing.js", "/assets/a/b", "/logs//x", "/.env", "/Users"]) expect([path, status(path)]).toEqual([path, 404]);
  });

  test("AC-017: the API and MCP paths are left to the router and only GET and HEAD are served", () => {
    expect(get("/api/v1/system")).toBeUndefined();
    expect(get("/api")).toBeUndefined();
    expect(get("/mcp/abc")).toBeUndefined();
    const post = serveWeb(new Request("http://127.0.0.1:7373/", { method: "POST" }), manifest);
    expect(post!.status).toBe(405);
    expect(serveWeb(new Request("http://127.0.0.1:7373/", { method: "HEAD" }), manifest)!.status).toBe(200);
  });

  // SPECSFY: SPEC-0033 AC-018 US-006 FR-014 FR-015 NFR-001 NFR-005
  test("AC-018: every answer carries the security headers and nothing of the request is logged", () => {
    const spies = (["log", "info", "warn", "error"] as const).map((level) => spyOn(console, level));
    for (const path of ["/", "/assets/app-3f2a9c.js", "/assets/nao-existe.js"]) {
      const response = get(path, { Cookie: "setupvibe_session=segredo-do-cookie", Authorization: "Bearer svk_segredo" })!;
      const csp = response.headers.get("Content-Security-Policy")!;
      for (const rule of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "connect-src 'self'", "font-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'"]) {
        expect(csp.split("; ")).toContain(rule);
      }
      expect(csp).not.toContain("unsafe");
      expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
      expect(response.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
      expect(response.headers.get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
      expect(response.headers.get("Set-Cookie")).toBeNull();
    }
    expect(spies.flatMap((spy) => spy.mock.calls)).toHaveLength(0);
    for (const spy of spies) spy.mockRestore();
  });

  // SPECSFY: SPEC-0033 AC-018 US-006 FR-015 NFR-001
  test("AC-018: without a built web the answer is a plain 404, never a file of the disk", async () => {
    const response = serveWeb(new Request("http://127.0.0.1:7373/"), { indexHtml: "", assets: {} })!;
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toContain("bun run build");
  });
});
