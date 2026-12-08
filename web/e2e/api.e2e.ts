/**
 * API screen against the real service (spec 0050, T025): the Dashboard does
 * not ask for the Swagger UI; /api-docs loads it from the service itself,
 * expands GET /api/v1/system, runs it with "Try it out" and "Execute" on the
 * session of the browser and shows 200 with the envelope; no request of the
 * browser leaves the host and no Content-Security-Policy violation reaches
 * the console; the background of the Swagger UI follows the theme token in
 * the dark and the light theme.
 *
 * Captures: the list of routes, an open route and a response of "Try it
 * out" at 390, 1366 and 1920 px in both themes, in `SV_E2E_EVIDENCE` (or
 * e2e/captures/api/), and the capture of the guide in
 * docs/images/web/api.png (1366×768, dark).
 */
// SPECSFY: SPEC-0050 AC-018 US-001 US-002 FR-002 FR-003 FR-004 NFR-001 NFR-002
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { BASE, expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "api");
const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SIZES = [
  [390, 844],
  [1366, 768],
  [1920, 1080],
] as const;
const THEMES = ["dark", "light"] as const;
const HOST = new URL(BASE).host;

interface Watch {
  outside: string[];
  swagger: string[];
  csp: string[];
}

async function context(journey: Journey, width: number, height: number, theme: "dark" | "light", watch?: Watch): Promise<BrowserContext> {
  const made = await journey.browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: "pt-BR", reducedMotion: "reduce", ...(journey.state.storage ? { storageState: journey.state.storage } : {}) });
  made.setDefaultTimeout(config.timeout);
  await made.addInitScript((value) => localStorage.setItem("sv.theme", value), theme);
  if (watch) {
    made.on("request", (request) => {
      const url = new URL(request.url());
      if (url.protocol === "data:" || url.protocol === "blob:") return;
      if (url.host !== HOST) watch.outside.push(request.url());
      if (url.pathname.includes("swagger-ui")) watch.swagger.push(url.pathname);
    });
  }
  // The captures never carry the name of the machine that ran the journey.
  await made.route("**/api/v1/system", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data?: Record<string, unknown> };
    // Nor the paths of the binary and of the data folder of the run (spec 0050: sample data in the captures).
    const binary = body.data?.binary as Record<string, unknown> | undefined;
    const sample = binary ? { ...binary, executable: "/usr/local/bin/setupvibe", data_dir: "/home/pessoa/.setupvibe" } : undefined;
    await route.fulfill({ response, json: { ...body, data: { ...body.data, hostname: "maquina-exemplo", ...(sample ? { binary: sample } : {}) } } });
  });
  return made;
}

/** Collects the CSP violations and console errors of a page. */
function listen(page: Page, watch: Watch): void {
  page.on("console", (message) => {
    const text = message.text();
    if (/Content Security Policy|Content-Security-Policy|Refused to/i.test(text)) watch.csp.push(text);
    if (process.env.SV_E2E_DEBUG && message.type() === "error") console.error(`console: ${text}`);
  });
  if (process.env.SV_E2E_DEBUG) page.on("pageerror", (error) => console.error(`pageerror: ${error.message}`));
  void page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => console.error(`Refused to load: CSP ${event.violatedDirective} ${event.blockedURI}`));
  });
}

/** Opens the screen and waits for the Swagger UI to list the tags. */
async function ready(page: Page): Promise<void> {
  await open(page, "/api-docs");
  await page.getByRole("heading", { level: 1, name: "API" }).waitFor();
  await page.locator(".sv-swagger .opblock-tag").first().waitFor({ timeout: 30_000 });
}

/** Expands GET /api/v1/system and runs it on the session. */
async function tryRead(page: Page): Promise<string> {
  const block = page.locator(".opblock.opblock-get", { has: page.locator('[data-path="/api/v1/system"]') }).first();
  if (!(await block.isVisible())) await page.locator(".opblock-tag", { hasText: "system" }).first().click();
  await block.locator(".opblock-summary").first().click();
  await block.getByRole("button", { name: /Try it out/i }).click();
  await block.getByRole("button", { name: /Execute/i }).click();
  const status = block.locator(".live-responses-table tbody .response-col_status").first();
  await status.waitFor({ timeout: 20_000 });
  return (await status.textContent())?.trim() ?? "";
}

export default async function apiJourney(journey: Journey): Promise<void> {
  await journey.check("o Painel não pede o Swagger UI e a tela API o carrega do próprio serviço", async () => {
    const watch: Watch = { outside: [], swagger: [], csp: [] };
    const made = await context(journey, 1366, 768, "dark", watch);
    const page = await made.newPage();
    listen(page, watch);
    await open(page, "/");
    await page.getByRole("heading", { level: 1, name: "Painel" }).waitFor();
    await page.waitForTimeout(500);
    expect(watch.swagger.length === 0, `the Dashboard asked for ${watch.swagger.join(", ")}`);
    await page.getByRole("link", { name: /^API/ }).first().click();
    await page.getByRole("heading", { level: 1, name: "API" }).waitFor();
    await page.locator(".sv-swagger .opblock-tag").first().waitFor({ timeout: 30_000 });
    expect(watch.swagger.some((path) => /^\/assets\/swagger-ui-bundle-[0-9a-f]{10}\.js$/.test(path)), `bundle not served by the service: ${watch.swagger.join(", ")}`);
    expect(watch.outside.length === 0, `requests outside ${HOST}: ${watch.outside.join(", ")}`);
    expect(watch.csp.length === 0, `CSP: ${watch.csp.join(" | ")}`);
    await made.close();
  });

  await journey.check("Experimentar GET /api/v1/system com a sessão devolve 200 sem sair do host", async () => {
    const watch: Watch = { outside: [], swagger: [], csp: [] };
    const made = await context(journey, 1366, 768, "dark", watch);
    const page = await made.newPage();
    listen(page, watch);
    await ready(page);
    const status = await tryRead(page);
    expect(status === "200", `status ${status}`);
    const body = await page.locator(".live-responses-table tbody .response-col_description pre").first().textContent();
    expect(body?.includes('"ok": true'), `body ${body?.slice(0, 120)}`);
    expect(watch.outside.length === 0, `requests outside ${HOST}: ${watch.outside.join(", ")}`);
    expect(watch.csp.length === 0, `CSP: ${watch.csp.join(" | ")}`);
    await made.close();
  });

  await journey.check("o fundo do Swagger UI segue o token do tema no escuro e no claro", async () => {
    for (const theme of THEMES) {
      const made = await context(journey, 1366, 768, theme);
      const page = await made.newPage();
      await ready(page);
      const [ground, token] = await page.evaluate(() => {
        const ui = document.querySelector(".sv-swagger .swagger-ui .opblock-tag") as HTMLElement;
        const probe = document.createElement("div");
        probe.style.color = "var(--color-ink)";
        document.body.append(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return [getComputedStyle(ui).color, value];
      });
      expect(ground === token, `${theme}: tag text ${ground} is not the ink token ${token}`);
      await made.close();
    }
  });

  await journey.check("capturas da lista, de uma rota aberta e da resposta em 390, 1366 e 1920 px, escuro e claro", async () => {
    mkdirSync(EVIDENCE, { recursive: true });
    mkdirSync(DOCS, { recursive: true });
    for (const theme of THEMES) {
      for (const [width, height] of SIZES) {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        await ready(page);
        await page.waitForTimeout(200);
        await page.screenshot({ path: join(EVIDENCE, `web-api-lista-${width}-${theme}.png`), fullPage: width === 390 });
        if (width === 1366 && theme === "dark") {
          // The guide keeps indexed PNG (documentation-images.test.ts), like the other captures of the web.
          const raster = await page.screenshot();
          await sharp(raster).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "api.png"));
        }
        await tryRead(page);
        const block = page.locator(".opblock.opblock-get", { has: page.locator('[data-path="/api/v1/system"]') }).first();
        await block.scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(EVIDENCE, `web-api-rota-${width}-${theme}.png`) });
        await block.locator(".live-responses-table").first().scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(EVIDENCE, `web-api-resposta-${width}-${theme}.png`) });
        await made.close();
      }
    }
  });
}
