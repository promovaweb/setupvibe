/** Gera as capturas documentais com o Chromium do Playwright e dados isolados por edição. */
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { EDITIONS } from "../shared/core/app/edition.ts";

const output = join(import.meta.dir, "../docs/images");
await mkdir(output, { recursive: true });
const temp = await mkdtemp(join(output, ".screenshots-"));
try {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 1.5, offline: true });
    const manifest = [];
    for (const id of EDITIONS) {
      const dir = join(temp, id);
      await mkdir(dir);
      const worker = Bun.spawn([process.execPath, join(import.meta.dir, "screenshot-capture.ts"), id, dir], { stdout: "inherit", stderr: "inherit" });
      if (await worker.exited !== 0) throw new Error("Falha ao capturar a edição " + id);
      manifest.push(...JSON.parse(await readFile(join(dir, "frames.json"), "utf8")));
      for (const file of (await readdir(dir)).filter(f => f.endsWith(".svg")).sort()) {
        const kind = file.startsWith("cli-") ? "cli" : "tui";
        const svg = await readFile(join(dir, file), "utf8");
        await page.setContent('<style>body{margin:0}svg{display:block}</style>' + svg);
        const png = file.replace(/^cli-/, "").replace(/\.svg$/, ".png");
        await mkdir(join(temp, kind), { recursive: true });
        const raster = await page.locator("svg").screenshot({ animations: "disabled" });
        // A paleta mantém tons intermediários nas letras, sem pontilhar os fundos.
        await sharp(raster).png({ palette: true, colours: 64, dither: 0, compressionLevel: 9 }).toFile(join(temp, kind, png));
      }
    }
    await writeFile(join(temp, "tui/manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
    for (const kind of ["cli", "tui"]) {
      await mkdir(join(output, kind), { recursive: true });
      for (const name of await readdir(join(temp, kind))) {
        await rename(join(temp, kind, name), join(output, kind, name));
      }
    }
  } finally { await browser.close(); }
} finally { await rm(temp, { recursive: true, force: true }); }
