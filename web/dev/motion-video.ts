/**
 * Motion evidence of the web, for development (spec 0045, NFR-002).
 *
 * Records five videos of 1920 x 1080 with Playwright against a running
 * service or preview, and saves three key frames of each one beside it:
 *
 *   01-entrar-painel        sign in with the PIN and see the Dashboard arrive
 *   02-trocar-modulos       walk four modules by the sidebar
 *   03-inventario-detalhe   mark rows and open the side detail in the Inventory
 *   04-operacao             plan, confirm and run an operation to its result
 *   05-movimento-reduzido   the same four journeys with `prefers-reduced-motion: reduce`
 *
 *   bun run web/dev/motion-video.ts <base> <outDir> [--pin 482915] [--item jq]
 *
 * Point it at the preview (`bun run web/dev/preview.ts --state login`), where
 * the operation is simulated and nothing runs on the machine. Against a real
 * service the fourth journey installs the item: use a rehearsal home.
 *
 * The script only drives the browser and writes to `<outDir>`: `NN-name.webm`
 * and `NN-name-1.png` to `-3.png`. It prints the files and exits with 1 when
 * a journey fails.
 */
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";

const args = process.argv.slice(2);
const flag = (name: string, fallback: string) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 && args[at + 1] ? args[at + 1]! : fallback;
};
const [base = "http://127.0.0.1:7391", out = "motion-video"] = args.filter((value, index) => !value.startsWith("--") && !args[index - 1]?.startsWith("--"));
const PIN = flag("pin", "482915");
const ITEM = flag("item", "jq");
const SIZE = { width: 1920, height: 1080 };

type Frame = (label: number) => Promise<void>;
type Journey = (page: Page, frame: Frame) => Promise<void>;

const pause = (page: Page, ms: number) => page.waitForTimeout(ms);

/** The entry screen, the six digits and the Dashboard. */
const signIn: Journey = async (page, frame) => {
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.locator("input").first().waitFor({ timeout: 10_000 });
  await pause(page, 700);
  await frame(1);
  await page.locator("input").first().focus();
  await page.keyboard.type(PIN, { delay: 110 });
  // The form sends itself when the sixth digit arrives.
  await page.locator("h1").filter({ hasText: /Painel|Dashboard/ }).waitFor({ timeout: 10_000 });
  await pause(page, 140);
  await frame(2);
  await pause(page, 2200);
  await frame(3);
};

/** Four modules by the sidebar: the shell stays, the content changes. */
const walk: Journey = async (page, frame) => {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor({ timeout: 10_000 });
  await pause(page, 1500);
  const side = page.locator("aside nav").first();
  let shot = 1;
  for (const path of ["/inventory", "/doctor", "/machine", "/logs"]) {
    await side.locator(`a[href="${path}"]`).first().click();
    await pause(page, 150);
    if (shot <= 2) await frame(shot++);
    await pause(page, 1500);
  }
  await frame(3);
};

/** Mark three rows, open the detail of one and close it. */
const detail: Journey = async (page, frame) => {
  await page.goto(`${base}/inventory`, { waitUntil: "domcontentloaded" });
  await page.locator('table[role="grid"] tbody tr').first().waitFor({ timeout: 10_000 });
  await pause(page, 1400);
  const rows = page.locator('table[role="grid"] tbody tr[data-row]');
  for (let index = 0; index < 3; index++) {
    await rows.nth(index).locator('[role="switch"]').click();
    await pause(page, 380);
  }
  await frame(1);
  await rows.nth(4).locator("td").nth(2).click();
  await pause(page, 160);
  await frame(2);
  await pause(page, 1400);
  await frame(3);
  await page.keyboard.press("Escape");
  await pause(page, 900);
};

/** Plan, confirmation, run and result of one operation. */
const operation: Journey = async (page, frame) => {
  await page.goto(`${base}/inventory/${ITEM}`, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor({ timeout: 10_000 });
  await pause(page, 1200);
  await page.locator("main button").filter({ hasText: /^(Instalar|Atualizar|Remover|Install|Update|Remove)$/ }).first().click();
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor({ timeout: 8000 });
  await dialog.locator("[data-op-phase='confirm'][aria-current='step']").waitFor({ timeout: 8000 });
  await pause(page, 900);
  await frame(1);
  await dialog.locator("button").filter({ hasText: /^(Confirmar|Confirm)/ }).click();
  await pause(page, 900);
  await frame(2);
  await dialog.locator("[data-result]").waitFor({ timeout: 30_000 });
  await pause(page, 700);
  await frame(3);
  await pause(page, 900);
  await dialog.locator("button").filter({ hasText: /^(Fechar|Close)$/ }).click();
  await pause(page, 900);
};

/** Records one video: a fresh context, signed in unless the journey is the sign-in itself. */
async function record(browser: Browser, name: string, journeys: Journey[], options: { reduced?: boolean; signed?: boolean } = {}): Promise<string[]> {
  const temp = join(out, `.tmp-${name}`);
  const context = await browser.newContext({
    viewport: SIZE,
    locale: "pt-BR",
    colorScheme: "light",
    reducedMotion: options.reduced ? "reduce" : "no-preference",
    recordVideo: { dir: temp, size: SIZE },
  });
  await context.addInitScript(() => localStorage.setItem("sv.theme", "light"));
  if (options.signed !== false) {
    const login = await context.request.post(`${base}/api/v1/auth/login`, { data: { pin: PIN } });
    if (!login.ok()) throw new Error(`${name}: sign-in answered ${login.status()}`);
  } else {
    // The preview keeps one session for every browser: leave it, so the entry screen is what the video starts on.
    await context.request.post(`${base}/api/v1/auth/logout`).catch(() => undefined);
  }
  const page = await context.newPage();
  const files: string[] = [];
  let part = 0;
  for (const journey of journeys) {
    const offset = part;
    await journey(page, async (label) => {
      // The fifth video keeps the three frames of the operation, where reduced motion matters most.
      if (journeys.length > 1 && journey !== journeys[journeys.length - 1]) return;
      const file = join(out, `${name}-${label}.png`);
      await page.screenshot({ path: file });
      files.push(file);
    });
    part = offset + 1;
  }
  const video = page.video();
  await context.close();
  const target = join(out, `${name}.webm`);
  if (video) renameSync(await video.path(), target);
  rmSync(temp, { recursive: true, force: true });
  return [target, ...files];
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = false;
const plan: Array<[name: string, journeys: Journey[], options?: { reduced?: boolean; signed?: boolean }]> = [
  ["01-entrar-painel", [signIn], { signed: false }],
  ["02-trocar-modulos", [walk]],
  ["03-inventario-detalhe", [detail]],
  ["04-operacao", [operation]],
  ["05-movimento-reduzido", [signIn, walk, detail, operation], { reduced: true, signed: false }],
];
for (const [name, journeys, options] of plan) {
  try {
    for (const file of await record(browser, name, journeys, options)) console.log(file);
  } catch (error) {
    failed = true;
    console.error(`${name}: ${(error as Error).message.split("\n")[0]}`);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
