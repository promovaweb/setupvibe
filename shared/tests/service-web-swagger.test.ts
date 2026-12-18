/**
 * Swagger UI inside the binary (spec 0050, FR-001, NFR-001 and NFR-002):
 * the web build copies the official bundle and stylesheet of
 * `swagger-ui-dist` under hashed names, outside the initial package, and
 * reports their weight; the answers keep the closed Content-Security-Policy
 * and nothing the browser loads points at another host.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildWeb, type WebBuildResult } from "../../scripts/build-web";
import { CONTENT_SECURITY_POLICY } from "../service/web/headers";
import { isServicePath, serveWeb } from "../service/web/serve";

let dir: string;
let built: WebBuildResult;
const read = (file: string) => readFileSync(join(dir, "web", file), "utf8");

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "sv-swagger-0050-"));
  built = await buildWeb({ outDir: join(dir, "web"), manifestPath: join(dir, "assets.gen.ts") });
}, 120_000);

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("SPEC-0050 Swagger UI embutido", () => {
  // SPECSFY: SPEC-0050 AC-003 FR-001 NFR-002
  test("AC-003 o build copia o bundle e a folha do Swagger UI com hash, fora do pacote inicial, e mede os pesos", () => {
    const bundle = built.files.find((file) => /^assets\/swagger-ui-bundle-[0-9a-f]{10}\.js$/.test(file));
    const sheet = built.files.find((file) => /^assets\/swagger-ui-[0-9a-f]{10}\.css$/.test(file));
    expect(bundle).toBeTruthy();
    expect(sheet).toBeTruthy();
    const manifest = readFileSync(join(dir, "assets.gen.ts"), "utf8");
    expect(manifest).toContain(`"/${bundle}": { file:`);
    expect(manifest).toContain(`"/${sheet}": { file:`);
    const initial = built.files.filter((file) => file === "index.html" || /^assets\/(app|main|index)[^/]*\.(js|css)$/.test(file) || (/\.js$/.test(file) && !file.includes("swagger-ui")));
    expect(initial.length).toBeGreaterThan(0);
    for (const file of initial) {
      const text = read(file);
      expect(text, file).not.toContain("swagger-ui-standalone-preset");
      expect(text.includes("SwaggerUIBundle=") || text.includes("window.SwaggerUIBundle="), file).toBe(false);
    }
    expect(initial.some((file) => read(file).includes(`/${bundle}`))).toBe(true);
    expect(built.swaggerGzipBytes).toBeGreaterThan(100_000);
    expect(built.initialGzipBytes).toBeGreaterThan(50_000);
    expect(built.initialGzipBytes).toBeLessThan(built.gzipBytes);
  });

  // SPECSFY: SPEC-0050 AC-004 FR-001 NFR-001
  test("AC-004 a CSP não abre exceção e nada carregável aponta para outro host", () => {
    for (const source of ["script-src 'self'", "style-src 'self'", "connect-src 'self'", "font-src 'self'"]) expect(CONTENT_SECURITY_POLICY).toContain(source);
    expect(CONTENT_SECURITY_POLICY).not.toContain("unsafe-inline");
    expect(CONTENT_SECURITY_POLICY).not.toContain("unsafe-eval");
    expect(isServicePath("/api-docs")).toBe(false);
    const answer = serveWeb(new Request("http://127.0.0.1/api-docs"), { assets: {}, indexHtml: read("index.html") })!;
    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-security-policy")).toBe(CONTENT_SECURITY_POLICY);
    const html = read("index.html");
    expect(/(src|href)=["']?(https?:)?\/\//i.test(html), "index.html loads nothing from another host").toBe(false);
    for (const file of built.files.filter((name) => name.endsWith(".css"))) {
      const css = read(file);
      expect(/url\(\s*["']?(https?:)?\/\//i.test(css), `${file} url() to another host`).toBe(false);
      expect(/@import\s+(url\()?["']?(https?:)?\/\//i.test(css), `${file} @import from another host`).toBe(false);
    }
    const app = built.files.filter((file) => file.endsWith(".js") && !file.includes("swagger-ui")).map(read).join("\n");
    expect(/validatorUrl:\s*null/.test(app), "the app sets validatorUrl: null").toBe(true);
  });
});

describe("SPEC-0050 jornada da tela API", () => {
  // SPECSFY: SPEC-0050 AC-018 US-001 US-002 FR-002 FR-003 FR-004 NFR-001 NFR-002
  test("AC-018 a jornada api roda no runner do e2e e vigia host, CSP, Swagger sob demanda e o Experimentar", () => {
    const root = new URL("../..", import.meta.url).pathname;
    const runner = readFileSync(join(root, "web/e2e/run.ts"), "utf8");
    expect(runner).toMatch(/const ORDER = \[[^\]]*"api"[^\]]*\]/);
    const journey = readFileSync(join(root, "web/e2e/api.e2e.ts"), "utf8");
    for (const piece of ["url.host !== HOST", "securitypolicyviolation", "watch.swagger.length === 0", '"/api/v1/system"', "Try it out", 'status === "200"']) expect(journey).toContain(piece);
  });
});
