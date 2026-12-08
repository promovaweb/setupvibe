/**
 * Drawer of an item of the Inventory against the real service (spec 0052,
 * T027): clicking the name opens the sheet over the list and keeps the tab;
 * the sheet of an installed, a not installed and a failed item fits 390,
 * 1366 and 1920 px in dark and light, takes the whole phone screen with the
 * close button in sight and has no text cut; Escape closes it with the list
 * as it was; Install from the drawer shows the real plan in the operation
 * dialog, which is cancelled, so nothing is installed; the old address of
 * the item leads to the drawer.
 *
 * Sample data: a finished init and a selection.json in the isolated HOME of
 * the service, with jq installed (and its date), gh failed and composer
 * missing. The captures go to `SV_E2E_EVIDENCE` (or e2e/captures/item-drawer/)
 * and the guide gets docs/images/web/inventario-drawer.png (1366×768, dark).
 */
// SPECSFY: SPEC-0052 AC-019 US-001 FR-006 FR-007 NFR-001
import sharp from "sharp";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "item-drawer");
const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SIZES = [
  [390, 844],
  [1366, 768],
  [1920, 1080],
] as const;
const THEMES = ["dark", "light"] as const;
/** One item of each state the brief asks for. */
const STATES = [
  ["installed", "jq"],
  ["available", "composer"],
  ["failed", "gh"],
] as const;
const ROOT = new URL("../..", import.meta.url).pathname;

function plantSample(): void {
  const inventory = JSON.parse(readFileSync(join(ROOT, "linux/inventory.json"), "utf8")) as { items: Array<{ id: string; version: string; initOnly?: boolean }> };
  const data = join(config.home, ".setupvibe");
  mkdirSync(data, { recursive: true });
  const configFile = join(data, "config.json");
  let current: Record<string, unknown> = {};
  try {
    current = JSON.parse(readFileSync(configFile, "utf8"));
  } catch {
    // no config yet
  }
  const prerequisites = inventory.items.filter((i) => i.initOnly).map((i) => i.id);
  writeFileSync(configFile, JSON.stringify({ schemaVersion: 1, ...current, init: { done: true, at: "2026-12-08T12:00:00Z", version: "2", system: "debian", prerequisites } }));
  const version = (id: string) => inventory.items.find((i) => i.id === id)!.version;
  const items = [
    { id: "jq", version: version("jq"), status: "ok", at: "2026-12-01T10:00:00.000Z" },
    { id: "php", version: version("php"), status: "ok", at: "2026-12-02T09:30:00.000Z" },
    { id: "gh", version: version("gh"), status: "fail", at: "2026-12-03T14:00:00.000Z" },
    { id: "node", version: version("node"), status: "ok" },
  ];
  writeFileSync(join(data, "selection.json"), JSON.stringify({ schemaVersion: 1, items }));
}

async function context(journey: Journey, width: number, height: number, theme: "dark" | "light"): Promise<BrowserContext> {
  const made = await journey.browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: "pt-BR", reducedMotion: "reduce", ...(journey.state.storage ? { storageState: journey.state.storage } : {}) });
  made.setDefaultTimeout(config.timeout);
  await made.addInitScript((value) => localStorage.setItem("sv.theme", value), theme);
  // The captures never carry the name of the machine or the home folder of who ran the journey.
  await made.route("**/api/v1/system", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data?: Record<string, unknown> };
    const binary = body.data?.binary as Record<string, unknown> | undefined;
    await route.fulfill({ response, json: { ...body, data: { ...body.data, hostname: "maquina-exemplo", ...(binary ? { binary: { ...binary, executable: "/usr/local/bin/setupvibe", data_dir: "/home/pessoa/.setupvibe" } } : {}) } } });
  });
  await made.route("**/api/v1/inventory/*", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data?: { item?: Record<string, unknown> } };
    const item = body.data?.item;
    const binary = typeof item?.binary === "string" ? item.binary.replace(/^\/(?:home|Users)\/[^/]+/, "/home/pessoa") : item?.binary;
    await route.fulfill({ response, json: item ? { ...body, data: { ...body.data, item: { ...item, binary } } } : body });
  });
  return made;
}

/** Texts of the drawer wider than their box, and whether the drawer leaves the window. */
async function fit(page: Page): Promise<{ cut: string[]; outside: boolean; width: number }> {
  return page.evaluate(() => {
    const drawer = document.querySelector<HTMLElement>("dialog[data-item-drawer]")!;
    const box = drawer.getBoundingClientRect();
    const cut = [...drawer.querySelectorAll<HTMLElement>("h2, dt, dd, p, a, code, button")].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "auto").map((el) => (el.textContent ?? "").slice(0, 40));
    return { cut, outside: box.left < -1 || box.right > window.innerWidth + 1, width: Math.round(box.width) };
  });
}

export default async function itemDrawer(journey: Journey): Promise<void> {
  mkdirSync(EVIDENCE, { recursive: true });
  plantSample();

  await journey.check("clicar no nome abre o drawer por cima da lista e Escape o fecha com a lista intacta", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await open(page, "/inventory?status=installed");
    const grid = page.getByRole("grid", { name: "Itens" });
    await grid.waitFor();
    await grid.getByRole("link", { name: "jq", exact: true }).click();
    await page.waitForURL(/\/inventory\?status=installed&item=jq$/);
    const drawer = page.locator("dialog[data-item-drawer]");
    await drawer.locator("[data-item-details]").waitFor();
    expect((await drawer.getAttribute("role")) === "dialog", "o drawer não é um diálogo");
    expect((await page.getByRole("tab", { name: /^Instalados/, includeHidden: true }).getAttribute("aria-selected")) === "true", "a aba mudou");
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "detached" });
    expect(new URL(page.url()).search === "?status=installed", `endereço depois de fechar: ${page.url()}`);
    await grid.waitFor();
    await page.waitForTimeout(150);
    const focused = await page.evaluate(() => document.activeElement?.closest("[data-row]")?.getAttribute("data-row") ?? document.activeElement?.outerHTML.slice(0, 80));
    expect(focused === "jq", `foco depois de fechar: ${focused}`);
    await made.close();
  });

  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      for (const [state, id] of STATES) {
        await journey.check(`drawer de ${id} (${state}) em ${width} px, ${theme}: cabe e não corta texto`, async () => {
          const made = await context(journey, width, height, theme);
          const page = await made.newPage();
          await open(page, `/inventory?status=all&item=${id}`);
          const drawer = page.locator("dialog[data-item-drawer]");
          await drawer.locator("[data-item-details]").waitFor();
          await page.waitForTimeout(250);
          await page.screenshot({ path: join(EVIDENCE, `drawer-${state}-${width}-${theme}.png`) });
          if (width === 1366 && theme === "dark" && state === "installed") await sharp(await page.screenshot()).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "inventario-drawer.png"));
          const measured = await fit(page);
          expect(!measured.outside, "o drawer sai da janela");
          expect(measured.cut.length === 0, `cortados: ${measured.cut.join(" | ")}`);
          if (width === 390) {
            expect(measured.width >= 389, `no celular o drawer tem ${measured.width} px`);
            expect(await drawer.getByRole("button", { name: "Fechar detalhes" }).isVisible(), "o botão fechar não aparece no celular");
          }
          const status = (await drawer.locator("[data-status-badge]").innerText()).toLowerCase();
          const word = { installed: "instalado", available: "disponível", failed: "falh" }[state];
          expect(status.includes(word), `estado ${status} ≠ ${word}`);
          await made.close();
        });
      }
    }
  }

  await journey.check("Instalar no drawer mostra o plano real no diálogo de operação e Cancelar não instala", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    const posts: Array<Record<string, unknown>> = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/api/v1/operations")) posts.push(request.postDataJSON() as Record<string, unknown>);
    });
    await open(page, "/inventory?status=all&item=composer");
    const drawer = page.locator("dialog[data-item-drawer]");
    await drawer.locator("[data-item-actions]").waitFor();
    await drawer.locator("[data-item-actions]").getByRole("button", { name: /^Instalar/ }).click();
    const dialog = page.getByRole("dialog", { name: "Instalar composer" });
    const confirm = dialog.getByRole("button", { name: "Confirmar" });
    await confirm.or(dialog.getByRole("alert")).first().waitFor({ timeout: 60_000 });
    await page.screenshot({ path: join(EVIDENCE, "drawer-plano-1366-dark.png") });
    expect(posts.length === 1 && posts[0]!.dry_run === true && JSON.stringify(posts[0]!.command) === '["install"]', `pedidos: ${JSON.stringify(posts)}`);
    if (await confirm.isVisible()) await dialog.getByRole("button", { name: "Cancelar" }).click();
    else await dialog.getByRole("button", { name: "Fechar" }).first().click();
    // The drawer comes back after the operation dialog.
    await drawer.locator("[data-item-details]").waitFor();
    expect(posts.every((post) => post.dry_run === true), "um pedido sem dry_run saiu");
    await made.close();
  });

  await journey.check("o endereço antigo /inventory/jq abre o drawer", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await open(page, "/inventory/jq");
    await page.waitForURL(/\/inventory\?status=all&item=jq$/);
    await page.locator("dialog[data-item-drawer] [data-item-details]").waitFor();
    await made.close();
  });
}
