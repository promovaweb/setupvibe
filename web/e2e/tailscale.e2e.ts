/**
 * Tailscale as a manager against the real service (spec 0049, T033), with
 * the fake client of ./fake-tailscale.ts: the Services view lists what
 * Serve publishes and publishes port 3000 at /app through the form and the
 * operation dialog (plan, confirmation, result, new row); the Funnel view
 * opens an address only through the alert dialog that names the URL and
 * the port; the Settings view turns "Aceitar rotas" on with a Switch. The
 * disconnect is never confirmed here.
 *
 * Captures: Services, Funnel and Settings at 390, 1366 and 1920 px in the
 * dark and the light theme, in `SV_E2E_EVIDENCE` (or
 * e2e/captures/tailscale/), and the captures of the manual in
 * docs/images/web/tailscale-{servicos,funnel,configuracoes}.png (1366×768,
 * dark).
 *
 * Spec 0054: the Panel view (/tailscale/panel) in three states, each at 390
 * and 1366 px in the dark and the light theme: with an impediment (the
 * example tailnet already serves 127.0.0.1:7373 at HTTPS 443 /, another
 * target than the service of the journey), on (after the replacement through
 * the alert dialog) and off (after the Switch turns it off). The manual
 * keeps docs/images/web/tailscale-painel.png (1366×768, dark, on). It runs
 * before the Funnel check, because an open Funnel on 443 blocks the Panel.
 */
// SPECSFY: SPEC-0049 AC-023 AC-024 AC-025 US-001 US-002 US-003 FR-012 NFR-002
// SPECSFY: SPEC-0054 AC-016 US-001 FR-006 NFR-002
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import type { BrowserContext, Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "tailscale");
const DOCS = new URL("../../docs/images/web/", import.meta.url).pathname;
const SIZES = [
  [390, 844],
  [1366, 768],
  [1920, 1080],
] as const;
const THEMES = ["dark", "light"] as const;
const VIEWS = [
  ["servicos", "/tailscale/services", "Serviços"],
  ["funnel", "/tailscale/funnel", "Funnel"],
  ["configuracoes", "/tailscale/settings", "Aceitar rotas"],
] as const;
const HOST = "vps-01.tail1234.ts.net";
const PANEL_SWITCH = "Publicar o painel na tailnet";

/** Captures of the Panel in one state ("impedimento", "ligado" or "desligado") at 390 and 1366 px, dark and light. */
async function panelShots(journey: Journey, state: string): Promise<void> {
  mkdirSync(EVIDENCE, { recursive: true });
  for (const theme of THEMES) {
    for (const [width, height] of [SIZES[0], SIZES[1]]) {
      const made = await context(journey, width, height, theme);
      const page = await made.newPage();
      await ready(page, "/tailscale/panel", PANEL_SWITCH);
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(EVIDENCE, `web-tailscale-painel-${state}-${width}-${theme}.png`), fullPage: width === 390 });
      if (state === "ligado" && width === 1366 && theme === "dark") {
        const raster = await page.screenshot();
        await sharp(raster).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, "tailscale-painel.png"));
      }
      await made.close();
    }
  }
}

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

/** Waits for the view to show its data. */
async function ready(page: Page, path: string, text: string): Promise<void> {
  try {
    await view(page, path, text);
  } catch (error) {
    // The screen as it was, beside the evidence, to read why the view did not come.
    mkdirSync(EVIDENCE, { recursive: true });
    await page.screenshot({ path: join(EVIDENCE, `falha-${path.replace(/\W+/g, "-")}.png`), fullPage: true });
    throw error;
  }
}

async function view(page: Page, path: string, text: string): Promise<void> {
  await open(page, path);
  await page.getByRole("heading", { level: 1, name: "Tailscale" }).waitFor();
  if (text === "Aceitar rotas") await page.getByRole("switch", { name: text }).waitFor();
  else if (text === "Serviços") await page.getByRole("grid", { name: text }).waitFor();
  else if (text === PANEL_SWITCH) await page.getByRole("switch", { name: text }).waitFor();
  else await page.getByRole("region", { name: `https://${HOST}`, exact: true }).waitFor();
}

export default async function tailscaleJourney(journey: Journey): Promise<void> {
  // The captures come first: they show the example tailnet before the writes of the checks below.
  await journey.check("capturas das três visões em 390, 1366 e 1920 px, escuro e claro", async () => {
    mkdirSync(EVIDENCE, { recursive: true });
    mkdirSync(DOCS, { recursive: true });
    for (const theme of THEMES) {
      for (const [width, height] of SIZES) {
        const made = await context(journey, width, height, theme);
        const page = await made.newPage();
        for (const [name, path, text] of VIEWS) {
          await ready(page, path, text);
          await page.waitForTimeout(200);
          await page.screenshot({ path: join(EVIDENCE, `web-tailscale-${name}-${width}-${theme}.png`), fullPage: width === 390 });
          if (width === 1366 && theme === "dark") {
            // The manual keeps indexed PNG (documentation-images.test.ts), like the TUI prints.
            const raster = await page.screenshot();
            await sharp(raster).png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 }).toFile(join(DOCS, `tailscale-${name}.png`));
          }
        }
        await made.close();
      }
    }
  });

  await journey.check("Serviços publica a porta 3000 em /app pelo formulário e pelo diálogo de operação", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await ready(page, "/tailscale/services", "Serviços");
    await page.getByRole("button", { name: "Publicar serviço" }).first().click();
    const form = page.getByRole("dialog", { name: "Publicar serviço" });
    await form.getByLabel("Porta local").fill("3000");
    await form.getByLabel("Caminho").fill("/e2e");
    await form.getByRole("button", { name: "Publicar" }).click();
    const dialog = page.getByRole("dialog", { name: /Publicar serviço da porta 3000/ });
    await dialog.getByText("Publish http://127.0.0.1:3000", { exact: false }).first().waitFor();
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await dialog.getByText("Serviço publicado na tailnet.").waitFor({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("link", { name: `https://${HOST}/e2e` }).waitFor();
    await made.close();
  });

  await journey.check("Painel: impedimento, ligado pela substituição e desligado pelo Switch, em 390 e 1366 px, escuro e claro", async () => {
    // With an impediment: HTTPS 443 / already serves another target (127.0.0.1:7373 of the example tailnet).
    {
      const made = await context(journey, 1366, 768, "dark");
      const page = await made.newPage();
      await ready(page, "/tailscale/panel", PANEL_SWITCH);
      await page.getByText("O endereço já atende outro destino", { exact: false }).first().waitFor();
      await made.close();
    }
    await panelShots(journey, "impedimento");

    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await ready(page, "/tailscale/panel", PANEL_SWITCH);
    await page.getByRole("switch", { name: PANEL_SWITCH }).click();
    const alert = page.getByRole("alertdialog", { name: /Substituir/ });
    await alert.getByText("127.0.0.1:7373", { exact: false }).first().waitFor();
    await alert.getByRole("button", { name: "Confirmar" }).click();
    await alert.getByText("Painel publicado na tailnet.").waitFor({ timeout: 30_000 });
    await alert.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("switch", { name: PANEL_SWITCH, checked: true }).waitFor();
    await made.close();
    await panelShots(journey, "ligado");

    const off = await context(journey, 1366, 768, "dark");
    const offPage = await off.newPage();
    await ready(offPage, "/tailscale/panel", PANEL_SWITCH);
    await offPage.getByRole("switch", { name: PANEL_SWITCH }).click();
    const dialog = offPage.getByRole("dialog", { name: /Remover o Painel/ });
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await dialog.getByText("O painel deixou de ser publicado.").waitFor({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await offPage.getByRole("switch", { name: PANEL_SWITCH, checked: false }).waitFor();
    await off.close();
    await panelShots(journey, "desligado");
  });

  await journey.check("Funnel abre o endereço só pelo alerta que nomeia a URL e a porta", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await ready(page, "/tailscale/funnel", "Funnel");
    await page.getByRole("region", { name: `https://${HOST}`, exact: true }).getByRole("button", { name: "Abrir na internet" }).click();
    const alert = page.getByRole("alertdialog", { name: /Abrir na internet/ });
    await alert.getByText(`https://${HOST} fica aberta para qualquer pessoa na internet pela porta 443`, { exact: false }).waitFor();
    await alert.getByRole("button", { name: "Confirmar" }).click();
    await alert.getByText("O endereço está aberto na internet.").waitFor({ timeout: 30_000 });
    await alert.getByRole("button", { name: "Fechar" }).click();
    await page.getByRole("region", { name: `https://${HOST}`, exact: true }).getByRole("button", { name: "Fechar para a internet" }).waitFor();
    await made.close();
  });

  await journey.check("Configurações liga Aceitar rotas com o Switch", async () => {
    const made = await context(journey, 1366, 768, "dark");
    const page = await made.newPage();
    await ready(page, "/tailscale/settings", "Aceitar rotas");
    const accept = page.getByRole("switch", { name: "Aceitar rotas" });
    expect((await accept.getAttribute("aria-checked")) === "false", "Aceitar rotas starts off");
    await accept.click();
    const dialog = page.getByRole("dialog", { name: /Aceitar rotas/ });
    await dialog.getByRole("button", { name: "Confirmar" }).click();
    await dialog.getByText("Configuração aplicada.").waitFor({ timeout: 30_000 });
    await dialog.getByRole("button", { name: "Fechar" }).click();
    // The settings are read again after the run: the switch turns on with the state the fake client saved.
    await page.getByRole("switch", { name: "Aceitar rotas", checked: true }).waitFor();
    await made.close();
  });

}
