/**
 * Faces of the web (specs 0047 and 0056, FR-004): Space Grotesk, Inter and
 * JetBrains Mono from Google Fonts, latin and latin-ext, embedded and served by
 * the service itself, with no outside origin and the CSP unchanged.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildWeb, type WebBuildResult } from "../../scripts/build-web.ts";
import { CONTENT_SECURITY_POLICY } from "../service/web/headers.ts";

describe("web faces", () => {
  let dir: string;
  let result: WebBuildResult;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-web-fonts-"));
    result = await buildWeb({ outDir: join(dir, "dist"), manifestPath: join(dir, "assets.gen.ts") });
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  // SPECSFY: SPEC-0047 AC-007 US-002 FR-004 NFR-002
  test("AC-007: Space Grotesk, Inter and JetBrains Mono are served by the service itself", () => {
    const fonts = result.files.filter((file) => file.endsWith(".woff2"));
    const named = (face: string) => fonts.filter((file) => file.startsWith(`assets/${face}-`) && (face.endsWith("-ext") || !file.includes("-ext-")) && /-[a-f0-9]{10}\.woff2$/.test(file));
    expect(named("space-grotesk-latin").length).toBe(1);
    expect(named("space-grotesk-latin-ext").length).toBe(1);
    expect(named("inter-latin").length).toBe(1);
    expect(named("inter-latin-ext").length).toBe(1);
    expect(named("jetbrains-mono-latin").length).toBe(1);
    expect(named("jetbrains-mono-latin-ext").length).toBe(1);
    expect(fonts).toHaveLength(6);
    const sheet = result.files.find((file) => file.endsWith(".css"))!;
    const css = readFileSync(join(dir, "dist", sheet), "utf8");
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces).toHaveLength(6);
    for (const face of faces) {
      expect(face).toMatch(/src:\s*url\("?\/assets\/[\w.-]+\.woff2"?\)/);
      expect(face).toMatch(/unicode-range:/);
    }
    for (const file of result.files) expect([file, /manrope/i.test(file)]).toEqual([file, false]);
    expect(css).not.toMatch(/Manrope/);
  });

  // SPECSFY: SPEC-0047 AC-008 US-002 FR-004 NFR-002
  test("AC-008: no outside request and the CSP unchanged", () => {
    for (const file of result.files.filter((name) => /\.(html|css|js)$/.test(name))) {
      const text = readFileSync(join(dir, "dist", file), "utf8");
      expect([file, /fonts\.(googleapis|gstatic)\.com/.test(text)]).toEqual([file, false]);
    }
    expect(CONTENT_SECURITY_POLICY).toContain("font-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("style-src 'self'");
    const source = readFileSync(join(import.meta.dir, "../../web/src/styles/fonts.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const urls = [...source.matchAll(/url\("?([^")]+)"?\)/g)].map((match) => match[1]!);
    expect(urls).toHaveLength(6);
    for (const url of urls) expect(url.startsWith("/assets/")).toBe(true);
  });
});
