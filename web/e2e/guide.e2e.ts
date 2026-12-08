/**
 * Captures of the user guide that no feature journey takes: the Panel,
 * the Settings and the tool list of the Inventory (`?status=all`), at
 * 1366×768 in the dark theme, with the sample data of bundles.e2e.ts and the
 * machine named `maquina-exemplo`. They go to docs/images/web/dashboard.png,
 * configuracoes.png and inventario.png, indexed like the other captures of
 * the web (documentation-images.test.ts). Nothing is installed or changed.
 */
import sharp from "sharp";
import { join } from "node:path";
import { config } from "../playwright.config.ts";
import { open, type Journey } from "./harness.ts";

const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SHOTS = [
  { path: "/", file: "dashboard.png", wait: "main" },
  { path: "/settings", file: "configuracoes.png", wait: "main" },
  { path: "/inventory?status=all", file: "inventario.png", wait: "table" },
] as const;

export default async function guide(journey: Journey): Promise<void> {
  for (const shot of SHOTS) {
    await journey.check(`captura do guia: ${shot.file}`, async () => {
      const made = await journey.browser.newContext({ viewport: { width: 1366, height: 768 }, colorScheme: "dark", locale: "pt-BR", reducedMotion: "reduce", ...(journey.state.storage ? { storageState: journey.state.storage } : {}) });
      made.setDefaultTimeout(config.timeout);
      await made.addInitScript(() => localStorage.setItem("sv.theme", "dark"));
      // The captures never carry the name of the machine that ran the journey.
      await made.route("**/api/v1/system", async (route) => {
        const response = await route.fetch();
        const body = (await response.json()) as { data?: Record<string, unknown> };
        const binary = body.data?.binary as Record<string, unknown> | undefined;
        await route.fulfill({ response, json: { ...body, data: { ...body.data, hostname: "maquina-exemplo", ...(binary ? { binary: { ...binary, executable: "/usr/local/bin/setupvibe", data_dir: "/home/pessoa/.setupvibe" } } : {}) } } });
      });
      const page = await made.newPage();
      await open(page, shot.path);
      await page.locator(shot.wait).first().waitFor();
      await page.waitForTimeout(1200);
      await sharp(await page.screenshot()).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, shot.file));
      await made.close();
    });
  }
}
