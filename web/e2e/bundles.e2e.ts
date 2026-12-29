/**
 * Kits tab and kit detail page of the Inventory against the real service
 * (specs 0051, 0053, 0058): the Inventory opens on the Kits tab with the
 * uniform 1/2/3-column card grid ([data-bundle-grid]), every card shows its
 * cover ([data-kit-cover]) with loaded drawings, has no list of tools, no
 * cut title, cards on the same row share the same height, the page has no
 * horizontal scroll, and the top strip of figures ([data-inv-summary]) has
 * no meter or bar across all four widths (390, 1366, 1920, 2560 px) and both
 * themes (dark and light).
 *
 * The kit detail journey opens `/inventory/kit-laravel-php`, excludes one
 * missing item via its switch and runs `bundle install` through the operation
 * dialog. The plan is the real dry run; the confirmed run is answered by a
 * fake executor in the browser (the request is recorded, nothing runs), so
 * nothing is installed. The old list tabs keep their table and top strip.
 *
 * Sample data: a selection.json and a finished init in the isolated HOME of
 * the service give the kits mixed states (complete, partial, missing,
 * attention). Evidence captures go to `SV_E2E_EVIDENCE` (or
 * e2e/captures/bundles/). Guide captures are taken by `guide.e2e.ts`.
 */
// SPECSFY: SPEC-0051 AC-022 US-001 US-002 FR-006 NFR-002
// SPECSFY: SPEC-0053 AC-011 US-001 US-002 FR-002 FR-003 FR-004 FR-006 NFR-001
// SPECSFY: SPEC-0058 AC-001 AC-002 AC-004 AC-005 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-002
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "bundles");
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

/**
 * Checks the uniform kit grid, card covers and drawings, absence of tool lists,
 * action columns, uncut titles, equal row heights, absence of horizontal scroll
 * and the top strip of figures.
 */
async function inspectKitGrid(page: Page, width: number): Promise<string[]> {
  return page.evaluate((viewportWidth) => {
    const problems: string[] = [];
    const grid = document.querySelector<HTMLElement>("[data-bundle-grid]");
    if (!grid) return ["sem grade de kits ([data-bundle-grid])"];

    const columns = getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length;
    if (viewportWidth < 600 && columns !== 1) problems.push(`${columns} colunas no celular`);
    if (viewportWidth >= 1366 && (columns < 2 || columns > 3)) problems.push(`${columns} colunas em ${viewportWidth} px`);

    const cells = [...grid.querySelectorAll<HTMLElement>("[data-bundle-cell]")];
    if (cells.length < 10) problems.push(`grade com apenas ${cells.length} cartões`);

    const rows: Array<{ top: number; heights: number[]; ids: string[] }> = [];
    for (const cell of cells) {
      const id = cell.dataset.bundleCell ?? "sem-id";

      // Cover with loaded SVG drawings.
      const cover = cell.querySelector<HTMLElement>("[data-kit-cover]");
      if (!cover) {
        problems.push(`${id}: sem capa`);
      } else {
        const svgs = [...cover.querySelectorAll("svg")];
        if (svgs.length === 0) {
          problems.push(`${id}: capa sem desenho`);
        } else {
          for (const svg of svgs) {
            const box = svg.getBoundingClientRect();
            if (svg.childElementCount === 0 || box.width === 0 || box.height === 0) {
              problems.push(`${id}: desenho não carregado`);
              break;
            }
          }
          for (const path of cover.querySelectorAll("path")) {
            if (!path.getAttribute("d")?.trim()) {
              problems.push(`${id}: traço vazio na capa`);
              break;
            }
          }
        }
      }

      // No tool list and no progress meter on the card.
      if (cell.querySelector("[data-bundle-tools], [data-bundle-tool-tag], ul, ol")) problems.push(`${id}: lista de ferramentas no cartão`);
      if (cell.querySelector('[role="meter"]')) problems.push(`${id}: medidor no cartão`);

      // Uncut title.
      const name = cell.querySelector<HTMLElement>("[data-bundle-name]");
      if (!name || !name.textContent?.trim()) problems.push(`${id}: sem título`);
      else if (name.scrollWidth > name.clientWidth + 1) problems.push(`${id}: rótulo cortado (${name.textContent.trim()})`);

      // Actions in two columns when both primary action and Details are shown.
      const actions = cell.querySelector<HTMLElement>("[data-bundle-actions]");
      if (!actions) {
        problems.push(`${id}: sem faixa de ações`);
      } else {
        const controls = actions.querySelectorAll("a, button").length;
        const actionCols = getComputedStyle(actions).gridTemplateColumns.split(/\s+/).filter(Boolean).length;
        if (controls === 2 && actionCols !== 2) problems.push(`${id}: ações em ${actionCols} coluna(s)`);
      }

      const rect = cell.getBoundingClientRect();
      const row = rows.find((entry) => Math.abs(entry.top - rect.top) <= 2);
      if (row) {
        row.heights.push(rect.height);
        row.ids.push(id);
      } else {
        rows.push({ top: rect.top, heights: [rect.height], ids: [id] });
      }
    }

    // Cards on the same row must share the same height.
    for (const row of rows) {
      if (row.heights.length < 2) continue;
      const diff = Math.max(...row.heights) - Math.min(...row.heights);
      if (diff > 1) problems.push(`alturas diferentes na linha (${row.ids.join(", ")}: diferença de ${diff.toFixed(1)} px)`);
    }

    // No horizontal scroll on the document.
    if (document.documentElement.scrollWidth > window.innerWidth) {
      problems.push(`rolagem lateral de ${document.documentElement.scrollWidth - window.innerWidth} px`);
    }

    // Top strip of figures without meters or distribution bar.
    const summary = document.querySelector("[data-inv-summary]");
    if (!summary) {
      problems.push("sem faixa de números no topo");
    } else {
      if (summary.querySelector('[role="meter"], [data-chart="distribution"]')) problems.push("barra no topo");
      const figures = summary.querySelectorAll("[data-strip-figure]").length;
      if (figures < 5 || figures > 6) problems.push(`${figures} números no topo`);
    }

    return problems;
  }, width);
}

export default async function bundles(journey: Journey): Promise<void> {
  mkdirSync(EVIDENCE, { recursive: true });
  plantSample();

  await journey.check("o Inventário abre na aba Kits com a grade de cartões", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await open(page, "/inventory");
    await page.locator("[data-bundle-grid]").waitFor();
    await page.locator("[data-kit-cover] path[d]").first().waitFor();
    const tab = page.getByRole("tab", { name: /^Kits/ });
    expect((await tab.getAttribute("aria-selected")) === "true", "a aba Kits não está ativa");
    const count = await page.locator("[data-bundle-cell]").count();
    expect(count >= 10, `grade com ${count} cartões`);
    await made.close();
  });

  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      await journey.check(`kits em ${width} px, ${theme}: aba ativa, capas carregadas, sem lista de ferramentas, sem corte, alturas iguais, sem rolagem lateral e faixa de números`, async () => {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        await open(page, "/inventory");
        await page.locator("[data-bundle-grid] [data-bundle-cell]").first().waitFor();
        await page.locator("[data-kit-cover] path[d]").first().waitFor();
        await page.locator("[data-inv-summary] [data-strip-figure]").nth(5).waitFor();
        await page.waitForTimeout(300);
        const tab = page.getByRole("tab", { name: /^Kits/ });
        expect((await tab.getAttribute("aria-selected")) === "true", "a aba Kits não está ativa");
        await page.screenshot({ path: join(EVIDENCE, `kits-${width}-${theme}.png`), fullPage: true });
        const problems = await inspectKitGrid(page, width);
        expect(problems.length === 0, problems.join(", "));
        await made.close();
      });
    }
  }

  await journey.check("detalhe de Laravel PHP: tirar um item e instalar pelo diálogo", async () => {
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
    await open(page, "/inventory/kit-laravel-php");
    await page.locator('[data-kit-page="laravel-php"]').waitFor();
    await page.getByRole("heading", { level: 1, name: "Laravel PHP" }).waitFor();
    await page.getByRole("grid", { name: "Ferramentas do kit" }).waitFor();
    await page.screenshot({ path: join(EVIDENCE, "kit-laravel-php-1366-dark.png") });
    // composer is missing on the sample machine (php is installed): leave it out.
    const item = "composer";
    const toggle = page.getByRole("switch", { name: `Instalar ${item}` });
    await toggle.waitFor();
    await toggle.click();
    await page.getByRole("button", { name: "Instalar", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Confirmar" }).waitFor({ timeout: 30_000 });
    await page.screenshot({ path: join(EVIDENCE, "kit-plano-1366-dark.png") });
    // A machine whose sudo asks for a password shows the field; the run is faked, so any text will do.
    const sudo = dialog.locator('input[type="password"]');
    if (await sudo.count()) await sudo.fill("ensaio");
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await page.waitForTimeout(800);
    expect(confirmed.length === 1, `confirmações: ${confirmed.length}`);
    const body = confirmed[0]!;
    expect(JSON.stringify(body.command) === JSON.stringify(["bundle", "install"]), `command ${JSON.stringify(body.command)}`);
    expect(JSON.stringify(body.args) === JSON.stringify(["laravel-php"]), `args ${JSON.stringify(body.args)}`);
    expect((body.options as Record<string, string>).exclude === item, `exclude ${JSON.stringify(body.options)} ≠ ${item}`);
    await page.screenshot({ path: join(EVIDENCE, "kit-resultado-1366-dark.png") });
    await made.close();
  });

  await journey.check("as abas antigas mostram a lista de antes", async () => {
    for (const [status, name] of [["all", "todos"], ["installed", "instalados"]] as const) {
      const made = await context(journey, 1366, 768, "dark");
      const page = await made.newPage();
      await open(page, `/inventory/list/${status}`);
      await page.getByRole("grid", { name: "Itens" }).waitFor();
      expect((await page.locator("[data-bundle-grid]").count()) === 0, "a grade de kits apareceu numa aba antiga");
      // The kits are read apart from the list: the sixth figure (Kits) arrives with them.
      await page.locator("[data-inv-summary] [data-strip-figure]").nth(5).waitFor();
      const figures = await page.locator("[data-inv-summary] [data-strip-figure]").count();
      expect(figures === 6, `${figures} números no topo da aba ${name}`);
      expect((await page.locator('[data-inv-summary] [role="meter"], [data-inv-summary] [data-chart="distribution"]').count()) === 0, `barra no topo da aba ${name}`);
      await page.screenshot({ path: join(EVIDENCE, `aba-${name}-1366-dark.png`) });
      await made.close();
    }
  });
}
