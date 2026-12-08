/**
 * Bundles tab of the Inventory against the real service (spec 0051, T034):
 * the Inventory opens on the bento, the grid has no hole at 1366, 1920 and
 * 2560 px and one column at 390, no name is cut, the Laravel detail leaves
 * an item out and the install goes through the operation dialog. The plan is
 * the real dry run of `bundle install`; the confirmed run is answered by a
 * fake executor in the browser (the request is recorded, nothing runs), so
 * nothing is installed. The old tabs keep their list.
 *
 * Spec 0053 (AC-011): no cell carries a meter, an installed/total count or the
 * "Parcial" badge, every cell names its tools, and the top of the Inventory
 * is a strip of figures (data-strip-figure) with no bar, in every width and
 * theme and in the old tabs.
 *
 * Sample data: a selection.json and a finished init in the isolated HOME of
 * the service give the bundles mixed states (complete, partial, missing,
 * attention). The captures go to `SV_E2E_EVIDENCE` (or e2e/captures/bundles/)
 * and the guide gets docs/images/web/inventario-pacotes.png and
 * inventario-pacote.png (1366×768, dark).
 */
// SPECSFY: SPEC-0051 AC-022 US-001 US-002 FR-006 NFR-002
// SPECSFY: SPEC-0053 AC-011 US-001 US-002 FR-002 FR-003 FR-004 FR-006 NFR-001
import sharp from "sharp";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "bundles");
const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SIZES = [
  [390, 844],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
] as const;
const THEMES = ["dark", "light"] as const;
const ROOT = new URL("../..", import.meta.url).pathname;

/** Installed items of the sample machine: Base almost whole, Node and Docker in place, an outdated node. */
const SAMPLE = ["zsh", "oh-my-zsh", "zsh-autosuggestions", "zsh-syntax-highlighting", "starship", "tmux", "tpm", "bat", "eza", "zoxide", "fzf", "ripgrep", "fd", "jq", "neovim", "lazygit", "unzip", "php", "pnpm", "python", "uv", "claude-code", "codex", "docker", "gh", "pandoc", "imagemagick"];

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
  const items = [...SAMPLE.map((id) => ({ id, version: version(id), status: "ok" })), { id: "node", version: "22.0.0", status: "ok" }];
  writeFileSync(join(data, "selection.json"), JSON.stringify({ schemaVersion: 1, items }));
}

async function context(journey: Journey, width: number, height: number, theme: "dark" | "light"): Promise<BrowserContext> {
  const made = await journey.browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: "pt-BR", reducedMotion: "reduce", ...(journey.state.storage ? { storageState: journey.state.storage } : {}) });
  made.setDefaultTimeout(config.timeout);
  await made.addInitScript((value) => localStorage.setItem("sv.theme", value), theme);
  // The captures never carry the name of the machine that ran the journey.
  await made.route("**/api/v1/system", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data?: Record<string, unknown> };
    const binary = body.data?.binary as Record<string, unknown> | undefined;
    await route.fulfill({ response, json: { ...body, data: { ...body.data, hostname: "maquina-exemplo", ...(binary ? { binary: { ...binary, executable: "/usr/local/bin/setupvibe", data_dir: "/home/pessoa/.setupvibe" } } : {}) } } });
  });
  return made;
}

/** Points of the grid (column and row centres) that no cell covers. */
async function holes(page: Page): Promise<number> {
  return page.evaluate(() => {
    const grid = document.querySelector<HTMLElement>("[data-bundle-bento]");
    if (!grid) return -1;
    const style = getComputedStyle(grid);
    const columns = style.gridTemplateColumns.split(/\s+/).map(parseFloat);
    const rows = style.gridTemplateRows.split(/\s+/).map(parseFloat);
    const gap = parseFloat(style.columnGap) || 0;
    const rowGap = parseFloat(style.rowGap) || 0;
    const box = grid.getBoundingClientRect();
    const cells = [...grid.querySelectorAll<HTMLElement>("[data-bundle-cell]")].map((cell) => cell.getBoundingClientRect());
    let missing = 0;
    let y = box.top;
    for (const height of rows) {
      let x = box.left;
      for (const width of columns) {
        const cx = x + width / 2;
        const cy = y + height / 2;
        if (!cells.some((r) => cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom)) missing += 1;
        x += width + gap;
      }
      y += height + rowGap;
    }
    return missing;
  });
}

/** Names whose text does not fit their box. */
async function cut(page: Page): Promise<string[]> {
  return page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-bundle-name]")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent ?? ""));
}

/** What spec 0053 takes out of the cells and the top: meters, counts, the Parcial badge and the bar; and the figures that stay. */
async function noProgress(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    for (const cell of document.querySelectorAll<HTMLElement>("[data-bundle-cell]")) {
      const id = cell.dataset.bundleCell;
      if (cell.querySelector('[role="meter"]')) problems.push(`${id}: medidor`);
      if (/\d+\s*\/\s*\d+/.test(cell.textContent ?? "")) problems.push(`${id}: contagem`);
      if ((cell.textContent ?? "").includes("Parcial")) problems.push(`${id}: Parcial`);
      if (!cell.querySelector("[data-bundle-tools] code")) problems.push(`${id}: sem ferramentas`);
    }
    const summary = document.querySelector("[data-inv-summary]");
    if (!summary) problems.push("sem faixa no topo");
    else {
      if (summary.querySelector('[role="meter"], [data-chart="distribution"]')) problems.push("barra no topo");
      const figures = summary.querySelectorAll("[data-strip-figure]").length;
      if (figures < 5 || figures > 6) problems.push(`${figures} números no topo`);
    }
    return problems;
  });
}

export default async function bundles(journey: Journey): Promise<void> {
  mkdirSync(EVIDENCE, { recursive: true });
  plantSample();

  await journey.check("o Inventário abre na aba Pacotes com o bento", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await open(page, "/inventory");
    await page.locator("[data-bundle-bento]").waitFor();
    const tab = page.getByRole("tab", { name: /^Pacotes/ });
    expect((await tab.getAttribute("aria-selected")) === "true", "a aba Pacotes não está ativa");
    const count = await page.locator("[data-bundle-cell]").count();
    expect(count >= 10, `bento com ${count} células`);
    await made.close();
  });

  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      await journey.check(`bento em ${width} px, ${theme}: sem buraco, sem rótulo cortado, sem progresso e com a faixa de números`, async () => {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        await open(page, "/inventory");
        await page.locator("[data-bundle-cell]").first().waitFor();
        await page.waitForTimeout(300);
        await page.screenshot({ path: join(EVIDENCE, `pacotes-${width}-${theme}.png`), fullPage: true });
        // The guide keeps indexed PNG (documentation-images.test.ts), like the other captures of the web.
        if (width === 1366 && theme === "dark") await sharp(await page.screenshot()).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "inventario-pacotes.png"));
        const missing = await holes(page);
        expect(missing === 0, `${missing} buraco(s) na grade`);
        const left = await noProgress(page);
        expect(left.length === 0, left.join(", "));
        if (width >= 1366) {
          const clipped = await cut(page);
          expect(clipped.length === 0, `cortados: ${clipped.join(", ")}`);
        } else {
          const columns = await page.locator("[data-bundle-bento]").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(/\s+/).length);
          expect(columns === 1, `${columns} colunas no celular`);
        }
        await made.close();
      });
    }
  }

  await journey.check("detalhe de Laravel: tirar um item e instalar pelo diálogo", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    const confirmed: Array<Record<string, unknown>> = [];
    // Fake executor: the confirmed run is answered here and never reaches the service.
    await page.route("**/api/v1/operations", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown> | null;
      if (route.request().method() === "POST" && body?.confirm) {
        confirmed.push(body);
        return route.fulfill({ status: 202, json: { ok: true, data: { id: "run-falso", mode: "run", status: "running", command: body.command, args: body.args, options: body.options, plan_id: body.plan_id } } });
      }
      return route.continue();
    });
    await page.route("**/api/v1/operations/run-falso", (route) => route.fulfill({ json: { ok: true, data: { id: "run-falso", mode: "run", status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [] } }, events: [] } } }));
    await open(page, "/inventory?bundle=laravel");
    const detail = page.getByRole("complementary", { name: "Laravel" });
    await detail.waitFor();
    await page.screenshot({ path: join(EVIDENCE, "pacote-laravel-1366-dark.png") });
    await sharp(await page.screenshot()).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "inventario-pacote.png"));
    // composer is missing on the sample machine (php is installed): leave it out.
    const item = "composer";
    const toggle = detail.getByRole("switch", { name: `Instalar ${item}` });
    await toggle.waitFor();
    await toggle.click();
    await detail.getByRole("button", { name: "Instalar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Confirmar" }).waitFor({ timeout: 30_000 });
    await page.screenshot({ path: join(EVIDENCE, "pacote-plano-1366-dark.png") });
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await page.waitForTimeout(800);
    expect(confirmed.length === 1, `confirmações: ${confirmed.length}`);
    const body = confirmed[0]!;
    expect(JSON.stringify(body.command) === JSON.stringify(["bundle", "install"]), `command ${JSON.stringify(body.command)}`);
    expect(JSON.stringify(body.args) === JSON.stringify(["laravel"]), `args ${JSON.stringify(body.args)}`);
    expect((body.options as Record<string, string>).exclude === item, `exclude ${JSON.stringify(body.options)} ≠ ${item}`);
    await page.screenshot({ path: join(EVIDENCE, "pacote-resultado-1366-dark.png") });
    await made.close();
  });

  await journey.check("as abas antigas mostram a lista de antes", async () => {
    for (const [status, name] of [["all", "todos"], ["installed", "instalados"]] as const) {
      const made = await context(journey, 1366, 768, "dark");
      const page = await made.newPage();
      await open(page, `/inventory?status=${status}`);
      await page.getByRole("grid", { name: "Itens" }).waitFor();
      expect((await page.locator("[data-bundle-bento]").count()) === 0, "o bento apareceu numa aba antiga");
      // The bundles are read apart from the list: the sixth figure (Pacotes) arrives with them.
      await page.locator("[data-inv-summary] [data-strip-figure]").nth(5).waitFor();
      const figures = await page.locator("[data-inv-summary] [data-strip-figure]").count();
      expect(figures === 6, `${figures} números no topo da aba ${name}`);
      expect((await page.locator('[data-inv-summary] [role="meter"], [data-inv-summary] [data-chart="distribution"]').count()) === 0, `barra no topo da aba ${name}`);
      await page.screenshot({ path: join(EVIDENCE, `aba-${name}-1366-dark.png`) });
      await made.close();
    }
  });
}
