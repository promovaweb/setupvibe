/**
 * Build of the web (spec 0033, FR-014 and NFR-005): hashed files, the
 * manifest module, the size of the bundle and no outside origin.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CREDENTIALS_PAGE } from "../tailscale/credential.ts";
import { buildWeb, type WebBuildResult } from "../../scripts/build-web.ts";

import { credits, manifest as app } from "../core/app/manifest.ts";

/**
 * Hosts a bundle may name without loading anything: XML namespaces, the
 * React error decoder link and the links the About screen shows (site,
 * repository and credits, the same ones of the About screen of the TUI).
 */
const host = (url: string) => new URL(url).hostname;
const NAMED_HOSTS = ["www.w3.org", "react.dev", "pve.exemplo.com", "pve.example.com", host(app.site), host(app.repository), host(CREDENTIALS_PAGE), ...credits.map((credit) => host(credit.url))];

describe("web build", () => {
  let dir: string;
  let result: WebBuildResult;
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-web-build-"));
    result = await buildWeb({ outDir: join(dir, "dist"), manifestPath: join(dir, "assets.gen.ts") });
  }, 120_000);
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  // SPECSFY: SPEC-0033 AC-016 US-006 FR-014 FR-015 NFR-005
  test("AC-016: the build writes hashed files, the index and the manifest module", () => {
    expect(result.files).toContain("index.html");
    // The Swagger UI of the API screen (spec 0050) is copied apart and loaded only there.
    const app = result.files.filter((file) => !file.startsWith("assets/swagger-ui"));
    const scripts = app.filter((file) => /^assets\/[\w.-]+-[a-z0-9]{8,}\.js$/.test(file));
    const styles = app.filter((file) => /^assets\/[\w.-]+-[a-z0-9]{8,}\.css$/.test(file));
    const fonts = result.files.filter((file) => /^assets\/[\w.-]+-[a-z0-9]{8,}\.woff2$/.test(file));
    expect(scripts.length).toBeGreaterThan(0);
    expect(styles.length).toBe(1);
    expect(fonts.length).toBe(6); // Space Grotesk, Inter and JetBrains Mono, latin and latin-ext (specs 0047 and 0056).
    for (const file of result.files) expect(existsSync(join(dir, "dist", file))).toBe(true);

    const html = readFileSync(join(dir, "dist", "index.html"), "utf8");
    // One entry script in the page; the other scripts are chunks it imports (spec 0094).
    expect(scripts.filter((file) => html.includes(`src="/${file}"`))).toHaveLength(1);
    expect(html).toContain(`href="/${styles[0]}"`);
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/); // no inline script: the CSP forbids it
    expect(html).not.toContain("style=");

    const manifest = readFileSync(join(dir, "assets.gen.ts"), "utf8");
    expect(manifest).toContain("export const assets");
    expect(manifest).toContain("export const indexHtml");
    for (const file of result.files.filter((name) => name !== "index.html")) {
      expect(manifest).toContain(`"/${file}"`);
      expect(manifest).toMatch(new RegExp(`import \\w+ from "[^"]*${file.replace(/[.]/g, "\\.")}" with \\{ type: "file" \\}`));
    }
  });

  // SPECSFY: SPEC-0033 AC-016 US-006 FR-014 NFR-005
  test("AC-016: the bundle stays under 400 KB with gzip", () => {
    expect(result.gzipBytes).toBeGreaterThan(10_000);
    // The limit is for what every screen loads; the Swagger UI of spec 0050 loads only on the API screen.
    expect(result.initialGzipBytes).toBeLessThanOrEqual(400 * 1024);
  });

  // SPECSFY: SPEC-0033 AC-016 US-006 FR-014 NFR-005
  test("AC-016: the Proxmox pages stay out of the first load, in chunks the page asks for on the visit", () => {
    expect(result.onDemandGzipBytes).toBeGreaterThan(10_000);
    const html = readFileSync(join(dir, "dist", "index.html"), "utf8");
    const entry = /src="\/(assets\/[^"]+\.js)"/.exec(html)![1]!;
    const chunks = result.files.filter((name) => /^assets\/(ProxmoxPage|GuestDetailPage)-[^.]+\.js$/.test(name));
    expect(chunks).toHaveLength(2);
    const text = readFileSync(join(dir, "dist", entry), "utf8");
    for (const chunk of chunks) {
      expect(html).not.toContain(chunk);
      expect(text).toContain(`import("/${chunk}")`);
    }
  });

  // SPECSFY: SPEC-0033 AC-018 US-006 FR-014 NFR-001 NFR-005
  test("AC-018: nothing in the bundle loads from another origin", () => {
    for (const file of result.files.filter((name) => /\.(html|css|js)$/.test(name))) {
      const text = readFileSync(join(dir, "dist", file), "utf8");
      const hosts = [...text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((match) => match[1]!.toLowerCase());
      // The official Swagger UI bundle (spec 0050, DEC-007) carries addresses as text that it never loads with validatorUrl: null;
      // spec 0050 AC-004 and the api e2e journey watch what the browser really requests.
      const swagger = file.startsWith("assets/swagger-ui");
      if (!swagger) for (const host of hosts) expect(NAMED_HOSTS).toContain(host);
      // In the Swagger UI stylesheet the only addresses outside comments (a license line) are the SVG namespaces of inline data: images.
      const live = swagger ? [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map((match) => match[1]!.toLowerCase()).filter((host) => host !== "www.w3.org") : hosts;
      if (!file.endsWith(".js")) expect(live).toHaveLength(0);
      expect(text).not.toMatch(/@import\s+url\(["']?https?:/);
      // A named host is only ever the text or the address of a link: no script, style, image or request uses it.
      expect(text).not.toMatch(/(?:src|srcset)=["']https?:/);
      expect(text).not.toMatch(/url\(["']?https?:/);
    }
  });
});
