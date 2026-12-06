/**
 * Generates the documentation screenshots: `bun run screenshots`.
 *
 * Captures every edition in both languages (`screenshot-frames.ts`), renders
 * each SVG to an indexed PNG with the Playwright Chromium and writes the
 * manifests `docs/images/tui/manifest.json` and `docs/images/cli/manifest.json`
 * with the SHA-256 of the SVG behind each image. A PNG whose hash did not
 * change is kept as it is, so a run touches only the images of the screens
 * that changed; `--force` renders them all again. PNGs that the script no
 * longer generates leave the folders.
 */
import { mkdtemp, mkdir, readFile, rm, writeFile, rename, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { captureFrames, IMAGE_DIRS, manifestEntry, readManifest, type CapturedFrame, type FrameEntry } from "./screenshot-frames.ts";

const force = process.argv.includes("--force");
// Next to the images, so the finished PNGs are renamed on the same file system.
const temp = await mkdtemp(join(dirname(IMAGE_DIRS.tui), ".screenshots-"));
try {
  const started = Date.now();
  const frames = await captureFrames(join(temp, "frames"));
  const previous = new Map<string, string>();
  for (const kind of ["tui", "cli"] as const) for (const entry of await readManifest(kind)) previous.set(kind + ":" + entry.file, entry.hash);
  const exists = async (path: string) => Boolean((await stat(path).catch(() => null))?.isFile());
  const pending: CapturedFrame[] = [];
  for (const frame of frames) {
    const target = join(IMAGE_DIRS[frame.kind], frame.file);
    if (force || previous.get(frame.kind + ":" + frame.file) !== frame.hash || !(await exists(target))) pending.push(frame);
  }

  if (pending.length) {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ deviceScaleFactor: 1.5, offline: true });
      for (const frame of pending) {
        await page.setContent('<style>body{margin:0}svg{display:block}</style>' + await readFile(frame.svg, "utf8"));
        const raster = await page.locator("svg").screenshot({ animations: "disabled" });
        const out = join(temp, "png", frame.kind, frame.file);
        await mkdir(dirname(out), { recursive: true });
        // The palette keeps the intermediate tones of the letters without dithering the backgrounds.
        await sharp(raster).png({ palette: true, colours: 64, dither: 0, compressionLevel: 9 }).toFile(out);
      }
    } finally { await browser.close(); }
  }

  for (const kind of ["tui", "cli"] as const) {
    const own = frames.filter(frame => frame.kind === kind);
    for (const frame of pending.filter(item => item.kind === kind)) {
      const target = join(IMAGE_DIRS[kind], frame.file);
      await mkdir(dirname(target), { recursive: true });
      await rename(join(temp, "png", kind, frame.file), target);
    }
    // Images the script no longer draws leave the folder and the manifest.
    const keep = new Set(own.map(frame => frame.file));
    for (const name of new Bun.Glob("**/*.png").scanSync({ cwd: IMAGE_DIRS[kind] })) {
      if (!keep.has(name)) await rm(join(IMAGE_DIRS[kind], name));
    }
    const manifest: FrameEntry[] = own.map(manifestEntry).sort((a, b) => a.file.localeCompare(b.file));
    await writeFile(join(IMAGE_DIRS[kind], "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  }
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${frames.length} screenshots, ${pending.length} rendered, ${frames.length - pending.length} unchanged (${seconds}s).`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
