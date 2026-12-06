/**
 * The documentation screenshots follow the TUI.
 *
 * Draws every frame again with the fixed machine of
 * `scripts/screenshot-fixtures.ts` (fixed clock, version, user, host and
 * paths), without a browser, and compares the SHA-256 of each SVG with the
 * hash the manifest recorded when the PNG was rendered. A screen, a text, a
 * theme, an icon or a sample changed without new screenshots makes the test
 * fail with the list of stale images; `bun run screenshots` fixes it.
 */
import { afterAll, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { captureFrames, readManifest, type CapturedFrame } from "../../scripts/screenshot-frames.ts";

const folder = mkdtempSync(join(tmpdir(), "sv-screenshots-fresh-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

let frames: CapturedFrame[] | undefined;
async function current(): Promise<CapturedFrame[]> {
  frames ??= await captureFrames(folder);
  return frames;
}

for (const kind of ["tui", "cli"] as const) {
  // SPECSFY: SPEC-0025 AC-008 US-003 FR-003
  test(`docs/images/${kind}: every image matches the frame the TUI draws today`, async () => {
    const manifest = new Map((await readManifest(kind)).map((entry) => [entry.file, entry.hash]));
    const drawn = (await current()).filter((frame) => frame.kind === kind);
    const stale = drawn.filter((frame) => manifest.get(frame.file) !== frame.hash).map((frame) =>
      manifest.has(frame.file) ? `${frame.file} (changed)` : `${frame.file} (missing)`);
    const gone = [...manifest.keys()].filter((file) => !drawn.some((frame) => frame.file === file)).map((file) => `${file} (no longer drawn)`);
    const problems = [...stale, ...gone];
    if (problems.length) {
      throw new Error(`${problems.length} stale screenshot(s) in docs/images/${kind}. Run: PATH=$HOME/.bun/bin:$PATH bun run screenshots\n` +
        problems.map((line) => `  - ${line}`).join("\n"));
    }
    expect(drawn.length).toBeGreaterThan(0);
  }, 180_000);
}
