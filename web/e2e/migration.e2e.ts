/**
 * Migration against the real service (spec 0048, T025): a SetupVibe 1
 * planted in the isolated HOME of the journeys (fixtures/v1-home.ts, the
 * same of the unit tests), the item of the sidebar with its mark and the
 * key `M`, the page with what was found and what changes, the plan of the
 * real `migrate --dry-run` in the operation dialog, the real run inside the
 * isolated HOME (every step of the plan writes under it, checked in the
 * plan before confirming), the item that leaves without a reload, the way
 * to Logs and "Nothing to migrate" afterwards.
 *
 * The running and the failed states are drawn with the run answers
 * replaced in the browser (no second run happens): the dialog follows a
 * held run, then a run that ended with exit 1.
 *
 * Captures: the six states at 390, 1366 and 1920 px in the dark and the
 * light theme, in `SV_E2E_EVIDENCE` (or e2e/captures/migration/), and the
 * capture of the manual in docs/images/web/migracao.png (1366×768, dark).
 */
// SPECSFY: SPEC-0048 AC-013 AC-015 AC-016 AC-017 US-001 US-002 US-003 US-004 FR-006 FR-007 NFR-002
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { v1Home } from "../../shared/tests/fixtures/v1-home.ts";
import { expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "migration");
const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SIZES = [
  [390, 844],
  [1366, 768],
  [1920, 1080],
] as const;
const THEMES = ["dark", "light"] as const;

type State = "encontrado" | "plano" | "em-execucao" | "concluido" | "falha" | "nada-a-migrar";

async function context(journey: Journey, width: number, height: number, theme: "dark" | "light"): Promise<BrowserContext> {
  const made = await journey.browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: "pt-BR", reducedMotion: "reduce", ...(journey.state.storage ? { storageState: journey.state.storage } : {}) });
  made.setDefaultTimeout(config.timeout);
  await made.addInitScript((value) => localStorage.setItem("sv.theme", value), theme);
  // The captures never carry the name of the machine that ran the journey.
  await made.route("**/api/v1/system", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data?: Record<string, unknown> };
    await route.fulfill({ response, json: { ...body, data: { ...body.data, hostname: "maquina-exemplo" } } });
  });
  return made;
}

async function shot(page: Page, state: State, width: number, theme: string): Promise<void> {
  mkdirSync(EVIDENCE, { recursive: true });
  await page.waitForTimeout(150);
  await page.screenshot({ path: join(EVIDENCE, `web-${state}-${width}-${theme}.png`), fullPage: width === 390 });
}

async function openPage(page: Page): Promise<void> {
  await open(page, "/migrate");
  await page.getByRole("heading", { level: 1, name: "Migração" }).waitFor();
  await page.waitForLoadState("networkidle").catch(() => {});
}

/** Replaces the answers of a confirmed run: a held run (events, still running) or one that failed. */
async function fakeRun(page: Page, outcome: "running" | "failed"): Promise<void> {
  await page.route("**/api/v1/operations", async (route) => {
    const body = route.request().postDataJSON() as { confirm?: boolean };
    if (!body?.confirm) return route.continue();
    await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ ok: true, data: { id: "evidence-run", mode: "run", status: "running", command: ["migrate"], args: [], options: {} } }) });
  });
  await page.route("**/api/v1/operations/evidence-run", async (route) => {
    const event = (item: string, status: string, seq: number) => ({ seq, at: "2026-12-08T11:00:01.000Z", event: { item, action: "migrate", status } });
    const events = [event("migrate-zshrc", "ok", 1), event("migrate-tmux", "ok", 2), event("migrate-ssh-copy-id", outcome === "failed" ? "fail" : "start", 3)];
    const data = outcome === "running" ? { id: "evidence-run", mode: "run", status: "running", events } : { id: "evidence-run", mode: "run", status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "migrate-ssh-copy-id failed" } }, events };
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, data }) });
  });
}

/** Opens the dialog and confirms the plan; returns the dialog. */
async function confirm(page: Page) {
  await page.getByRole("button", { name: "Migrar", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Migrar do SetupVibe 1" });
  await dialog.getByText("Move ~/.zshrc from SetupVibe 1").first().waitFor();
  await dialog.getByRole("button", { name: "Confirmar" }).click();
  return dialog;
}

export default async function migration(journey: Journey): Promise<void> {
  // The SetupVibe 1 of the fixture, inside the HOME of the service only.
  v1Home({ home: config.home });

  await journey.check("AC-013: the Migration item sits after the Dashboard with its mark, and M opens it", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await open(page, "/");
    const item = page.getByRole("navigation", { name: /módulos/i }).getByRole("link", { name: /Migração/ });
    await item.waitFor();
    expect((await item.getAttribute("href")) === "/migrate", "the item does not open /migrate");
    expect((await item.innerText()).includes("M"), "the item has no key M");
    await page.locator("main").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await page.keyboard.press("Shift+M");
    await page.waitForURL("**/migrate");
    await made.close();
  });

  await journey.check("AC-015: the page shows what was found, what changes and the duplicates with a Switch, with no secret", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await openPage(page);
    for (const title of ["Encontrado", "O que muda", "Plano"]) await page.getByRole("heading", { name: title }).waitFor();
    await page.getByText("export GITHUB_TOKEN=****").first().waitFor();
    const text = await page.locator("main").innerText();
    expect(!text.includes("abc123secretvalue"), "the token reached the page");
    expect(!text.includes(config.home), "the absolute home reached the page");
    expect((await page.getByRole("switch").count()) >= 2, "the duplicates have no Switch");
    // The manual keeps indexed PNG (documentation-images.test.ts), like the TUI prints.
    const raster = await page.screenshot();
    await sharp(raster).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "migracao.png"));
    await made.close();
  });

  // Evidence of the states before the run: found and plan, at every size and theme.
  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      await journey.check(`capture found and plan ${width} ${theme}`, async () => {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        await openPage(page);
        await shot(page, "encontrado", width, theme);
        await page.getByRole("button", { name: "Migrar", exact: true }).click();
        const dialog = page.getByRole("dialog", { name: "Migrar do SetupVibe 1" });
        await dialog.getByText("Move ~/.zshrc from SetupVibe 1").first().waitFor();
        await shot(page, "plano", width, theme);
        await dialog.getByRole("button", { name: "Cancelar" }).click();
        for (const outcome of ["running", "failed"] as const) {
          await fakeRun(page, outcome);
          const run = await confirm(page);
          if (outcome === "running") await run.locator("[data-step-current]").waitFor();
          else await run.locator("[data-result=error]").waitFor();
          await shot(page, outcome === "running" ? "em-execucao" : "falha", width, theme);
          await page.unrouteAll({ behavior: "ignoreErrors" });
          await page.keyboard.press("Escape").catch(() => {});
          await openPage(page);
        }
        await made.close();
      });
    }
  }

  await journey.check("AC-016 and AC-017: the real migrate runs in the isolated HOME, the item leaves without a reload and the page leads to Logs", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await openPage(page);
    await page.getByRole("switch", { name: /go/ }).click();
    await page.getByRole("button", { name: "Migrar", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Migrar do SetupVibe 1" });
    await dialog.getByText("Move ~/.zshrc from SetupVibe 1").first().waitFor();
    // Every path of the plan stays inside the isolated HOME before the confirmation.
    const plan = await dialog.innerText();
    expect(!/\/home\/(?!linuxbrew)/.test(plan.replaceAll(config.home, "~")), `a path outside the isolated HOME: ${plan}`);
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await dialog.locator("[data-result]").waitFor({ timeout: 60_000 });
    expect((await dialog.locator("[data-result]").getAttribute("data-result")) === "ok", `the run failed: ${await dialog.innerText()}`);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByText("Migração concluída").waitFor();
    await page.waitForFunction(() => ![...document.querySelectorAll("nav a[data-label]")].some((a) => a.getAttribute("data-label") === "Migração"));
    await page.getByRole("link", { name: "Ver em Logs" }).click();
    await page.waitForURL("**/logs");
    await page.getByText(/migrate/).first().waitFor();
    await made.close();
  });

  for (const [width, height] of SIZES) {
    for (const theme of THEMES) {
      await journey.check(`capture done and nothing to migrate ${width} ${theme}`, async () => {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        // The result of the run, drawn again: the page shows it when the migration is recorded while it is open.
        // Every read before "Read again" says the migration is still open, however many the shell and the socket make;
        // the click turns the real answer on, so the step does not hang on a count of reads.
        let real = false;
        await page.route("**/api/v1/migration", async (route) => {
          const answer = await route.fetch();
          const body = (await answer.json()) as { data: Record<string, unknown> };
          await route.fulfill({ response: answer, json: real ? body : { ...body, data: { ...body.data, available: true, reason: "available", migrated: undefined } } });
        });
        await openPage(page);
        real = true;
        await page.getByRole("button", { name: "Ler de novo" }).click();
        await page.getByText("Migração concluída").waitFor();
        await shot(page, "concluido", width, theme);
        await page.unrouteAll({ behavior: "ignoreErrors" });
        await page.reload();
        await page.getByRole("heading", { name: "Nada a migrar" }).waitFor();
        expect(await page.getByRole("link", { name: "Voltar ao Painel" }).isVisible(), "no way back to the Dashboard");
        await shot(page, "nada-a-migrar", width, theme);
        await made.close();
      });
    }
  }
}
