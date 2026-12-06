/** Checks the local images of the guides and the catalog of TUI and CLI screenshots. */
import { expect, test } from "bun:test";
import { readFile, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { EDITIONS } from "../core/app/edition.ts";

const root = resolve(import.meta.dir, "../..");
const images = join(root, "docs/images");

interface Entry { file: string; edition: string; screen: string; state: string; lang: string; cols: number; rows: number; hash: string }

const manifest = async (kind: "tui" | "cli"): Promise<Entry[]> => JSON.parse(await readFile(join(images, kind, "manifest.json"), "utf8"));
const pngs = (kind: "tui" | "cli") => [...new Bun.Glob("**/*.png").scanSync({ cwd: join(images, kind) })].sort();

// SPECSFY: SPEC-0014 AC-007 US-003 FR-003
// SPECSFY: SPEC-0025 AC-009 US-003 FR-003
test("local images of the Markdown files exist, including the English guides and the embedded manuals", async () => {
  const files = ["README.md", ...new Bun.Glob("docs/**/*.md").scanSync({ cwd: root }),
    ...new Bun.Glob("{remote,omarchy,linux,server}/docs/**/*.md").scanSync({ cwd: root }),
    ...new Bun.Glob("platforms/*/docs/**/*.md").scanSync({ cwd: root })];
  const missing: string[] = [];
  for (const file of files) {
    const body = await readFile(join(root, file), "utf8");
    // Bun's Markdown renderer also resolves reference images.
    const html = Bun.markdown.html(body);
    for (const match of html.matchAll(/<(?:img\b[^>]*?\bsrc|a\b[^>]*?\bhref)=["']([^"']+)["']/gi)) {
      const url = match[1]!;
      if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(url)) continue;
      const path = decodeURIComponent(url.split(/[?#]/)[0]!);
      if (match[0].startsWith("<a ") && !/\.(?:png|svg|jpe?g|webp|gif)$/i.test(path)) continue;
      const target = resolve(root, dirname(file), path);
      if (!(await stat(target).catch(() => null))?.isFile()) missing.push(file + " → " + url);
    }
  }
  expect(missing).toEqual([]);
});

for (const kind of ["tui", "cli"] as const) {
  // SPECSFY: SPEC-0014 AC-008 US-003 FR-003
  // SPECSFY: SPEC-0025 AC-007 US-003 FR-003 NFR-001
  test(`the ${kind} manifest lists exactly the PNGs of docs/images/${kind}`, async () => {
    const entries = await manifest(kind);
    expect(pngs(kind).length).toBeGreaterThan(0);
    expect(entries.map((entry) => entry.file).sort()).toEqual(pngs(kind));
  });
}

// SPECSFY: SPEC-0014 AC-008 US-003 FR-003
// SPECSFY: SPEC-0025 AC-007 US-003 FR-003 NFR-001
test("each TUI screenshot records edition, screen, state, language, size and hash, with the English copy beside it", async () => {
  const entries = await manifest("tui");
  for (const entry of entries) {
    expect(EDITIONS as readonly string[]).toContain(entry.edition);
    expect(entry.screen).toMatch(/^[a-z-]+$/);
    expect(entry.state).toMatch(/^[a-z-]+$/);
    expect(["pt-BR", "en"]).toContain(entry.lang);
    expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(entry.cols).toBeGreaterThanOrEqual(80);
    expect(entry.rows).toBeGreaterThanOrEqual(24);
    // `<edition>-<screen>[-<state>].png`, lowercase; English under en/.
    expect(entry.file).toMatch(new RegExp(`^${entry.lang === "en" ? "en/" : ""}${entry.edition}-[a-z0-9-]+\\.png$`));
  }
  const files = new Set(entries.map((entry) => entry.file));
  const unpaired = entries.filter((entry) => entry.lang === "pt-BR" && !files.has("en/" + entry.file)).map((entry) => entry.file);
  expect(unpaired).toEqual([]);
  // Every edition has its Home and every screen of its TUI.
  for (const edition of EDITIONS) {
    const screens = new Set(entries.filter((entry) => entry.edition === edition && entry.lang === "pt-BR").map((entry) => entry.screen));
    // The WSL edition has no inventory, user or doctor module (spec 0027).
    const expected = ["overview", "picker", "logs", "tailscale", "machine", "about", ...(edition === "wsl" ? [] : ["inventory", "user", "doctor"])];
    for (const screen of expected) expect([edition, screens.has(screen)]).toEqual([edition, true]);
    if (edition === "windows" || edition === "wsl") expect(screens.has("wsl")).toBe(true);
    if (edition === "omarchy") expect(screens.has("qemu")).toBe(true);
  }
});

// SPECSFY: SPEC-0014 AC-009 US-003 FR-003
// SPECSFY: SPEC-0025 AC-009 US-003 FR-003
test("screenshots use indexed PNG and docs/images fits in 24 MiB", async () => {
  let bytes = 0;
  for (const name of new Bun.Glob("**/*").scanSync({ cwd: images, onlyFiles: true })) {
    const data = await readFile(join(images, name));
    bytes += data.byteLength;
    // Byte 25 of the IHDR holds the color type. Value 3 uses a palette.
    if (name.endsWith(".png")) expect(data[25], name).toBe(3);
  }
  // Seven editions in two languages: about 360 images of 40 KiB.
  expect(bytes).toBeLessThanOrEqual(24 * 1024 ** 2);
});
