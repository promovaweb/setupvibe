/**
 * Photographs of the brand panel (spec 0037, FR-007 and NFR-003): each file
 * is a WebP of at most 1600px of width and about 200 KB, is in the pool of
 * the screen and has its credit line, with profile, page and licence, in
 * CREDITS.md. No photograph of the folder is left without a credit.
 */
import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { PHOTOS } from "../src/features/auth/photos/index.ts";

const folder = new URL("../src/features/auth/photos/", import.meta.url);
const files = readdirSync(folder).filter((name) => name.endsWith(".webp"));

/** Width of a WebP from its header (VP8, VP8L or VP8X). */
function webpWidth(bytes: Uint8Array): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunk = String.fromCharCode(...bytes.slice(12, 16));
  if (chunk === "VP8 ") return view.getUint16(26, true) & 0x3fff;
  if (chunk === "VP8L") return 1 + (((bytes[22]! & 0x3f) << 8) | bytes[21]!);
  if (chunk === "VP8X") return 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
  throw new Error(`not a WebP: ${chunk}`);
}

// SPECSFY: SPEC-0037 AC-014 FR-007 NFR-003
test("AC-014: every photograph is a WebP of at most 1600px and 200 KB", async () => {
  expect(files.length).toBeGreaterThanOrEqual(4);
  for (const name of files) {
    const bytes = new Uint8Array(await Bun.file(new URL(name, folder)).arrayBuffer());
    expect(String.fromCharCode(...bytes.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...bytes.slice(8, 12))).toBe("WEBP");
    expect(webpWidth(bytes)).toBeLessThanOrEqual(1600);
    expect(webpWidth(bytes)).toBeGreaterThanOrEqual(1200);
    expect(bytes.byteLength).toBeLessThanOrEqual(200 * 1024);
  }
});

// SPECSFY: SPEC-0037 AC-014 FR-007 NFR-003
test("AC-014: every file of the folder is in the pool and every photograph of the pool has its file", () => {
  expect(PHOTOS.map((photo) => photo.file).sort()).toEqual([...files].sort());
});

// SPECSFY: SPEC-0037 AC-014 FR-007 NFR-001 NFR-003
test("AC-014: CREDITS.md credits every file with profile, page and the Unsplash licence", async () => {
  const credits = await Bun.file(new URL("CREDITS.md", folder)).text();
  expect(credits).toContain("https://unsplash.com/license");
  for (const name of files) {
    const line = credits.split("\n").find((row) => row.startsWith(`| \`${name}\` |`));
    expect(line).toBeDefined();
    expect(line!).toMatch(/<https:\/\/unsplash\.com\/@[^>]+> \| <https:\/\/unsplash\.com\/photos\/[^>]+>/);
  }
});
