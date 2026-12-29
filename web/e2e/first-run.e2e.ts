/**
 * First run and sign-in against the real service (spec 0033, US-001 and
 * US-002), with the PIN of spec 0039 on the split screens of spec 0037: the
 * setup screen asks for the code the service keeps for the terminal and a
 * PIN, the account is created, the session opens the Dashboard, the sign-out
 * ends it and the PIN brings it back, sent by itself on the sixth digit.
 */
// SPECSFY: SPEC-0033 AC-001 AC-004 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-003
// SPECSFY: SPEC-0037 AC-002 AC-003 AC-009 US-001 US-002 FR-001 FR-002 FR-004 FR-005 FR-007 NFR-001 NFR-003
// SPECSFY: SPEC-0040 AC-003 US-001 US-002 FR-001 NFR-001
// SPECSFY: SPEC-0041 AC-015 AC-016 US-001 US-002 NFR-001 NFR-002
import { BASE, expect, JOURNEY_PIN, type Journey } from "./harness.ts";

const WRONG_PIN = "915372";

/**
 * Windows of specs 0040 and 0041 (NFR-001): the notebooks must not scroll
 * (1366 x 657 is 1366 x 768 under the bars of a browser, spec 0041 AC-015),
 * the phone may grow to 1.3 screens on /setup (1097 px).
 */
const WINDOWS = [
  { width: 1280, height: 720, limit: 1 },
  { width: 1366, height: 768, limit: 1 },
  { width: 1366, height: 657, limit: 1 },
  { width: 1440, height: 900, limit: 1 },
  { width: 1920, height: 1080, limit: 1 },
  { width: 390, height: 844, limit: 1.3 },
] as const;

/**
 * Opens a route without a session in each window and measures the page: its
 * height against the window and the room under the main button (specs 0040,
 * 0041 and 0112). At 1920 the Terminal frame stays at most 39rem (624px) wide
 * and mounts no <style> element.
 */
async function measure(journey: Journey, route: "/setup" | "/login", button: string): Promise<string[]> {
  const found: string[] = [];
  for (const window of WINDOWS) {
    const context = await journey.browser.newContext({ viewport: { width: window.width, height: window.height } });
    const page = await context.newPage();
    await page.goto(`${BASE}${route}`);
    await page.getByRole("button", { name: button }).waitFor();
    const size = await page.evaluate((name) => {
      const action = Array.from(document.querySelectorAll("button")).find((item) => item.textContent?.trim() === name)!;
      const frame = document.querySelector("[data-auth-frame]")!;
      return {
        scroll: document.documentElement.scrollHeight,
        inner: innerHeight,
        bottom: action.getBoundingClientRect().bottom,
        frameWidth: frame.getBoundingClientRect().width,
        styles: document.querySelectorAll("style").length,
      };
    }, button);
    await context.close();
    console.log(JSON.stringify({ measure: route, window: `${window.width}x${window.height}`, ...size }));
    if (size.styles > 0) found.push(`${route} at ${window.width}x${window.height} holds ${size.styles} <style> element(s)`);
    const limit = route === "/login" ? 1 : window.limit;
    const room = size.inner - size.bottom;
    if (size.scroll > Math.floor(size.inner * limit)) found.push(`${route} at ${window.width}x${window.height} measures ${size.scroll}px`);
    if (limit === 1 && room < 24) found.push(`${route} at ${window.width}x${window.height} leaves ${Math.round(room)}px under the button`);
    if (size.frameWidth > 626) found.push(`${route} at ${window.width}x${window.height} has a frame of ${size.frameWidth}px`);
  }
  return found;
}

export default async function firstRun(journey: Journey): Promise<void> {
  const context = await journey.context();
  const page = await context.newPage();
  const calls: string[] = [];
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== BASE) outside.push(request.url());
    else if (url.pathname.startsWith("/api/")) calls.push(`${request.method()} ${url.pathname}`);
  });

  await journey.check("AC-001: without an account every address leads to the setup screen", async () => {
    await page.goto(`${BASE}/inventory`);
    await page.getByRole("heading", { level: 1, name: "Primeira execução" }).waitFor();
    expect(new URL(page.url()).pathname === "/setup", `the address is ${page.url()}`);
  });

  await journey.check("AC-007 (0112): the Terminal frame shows the brand and help command, nothing of the service, and makes no external requests", async () => {
    const status = await journey.cli("service", "status");
    const frame = page.locator("[data-auth-frame]");
    await frame.waitFor();
    const text = (await frame.textContent()) ?? "";
    expect(text.includes("SetupVibe") && text.includes("setupvibe service status"), "the frame misses the brand or the help command");
    const body = (await page.locator("body").textContent()) ?? "";
    expect(!body.includes(status.setupCode), "the real setup code is on the page");
    const photo = await page.locator("[data-auth-backdrop] img").evaluate(async (image: HTMLImageElement) => {
      await image.decode();
      return { width: image.naturalWidth, src: image.getAttribute("src") ?? "" };
    });
    expect(photo.width > 0 && photo.src.startsWith("/assets/"), `the photo did not load from the web: ${JSON.stringify(photo)}`);
    expect(outside.length === 0, `requests left the service: ${outside.join(", ")}`);
    expect(calls.every((call) => call === "GET /api/v1/auth/session"), `calls before the sign-in: ${calls.join(", ")}`);
  });

  await journey.check("AC-003 (0040), AC-015 (0041): /setup fits 1280x720, 1366x768, 1366x657 and 1440x900 with 24px under the button, and 1.3 screens on a phone", async () => {
    const found = await measure(journey, "/setup", "Criar conta");
    expect(found.length === 0, found.join("; "));
  });

  await journey.check("AC-001: a wrong setup code is refused and no account is created", async () => {
    await page.getByLabel("Código de configuração").fill("AAAAA-AAAAA");
    await page.getByLabel("PIN de 6 dígitos").pressSequentially(JOURNEY_PIN);
    await page.getByLabel("Confirmação do PIN").pressSequentially(JOURNEY_PIN);
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.getByText("O código de configuração não confere.").waitFor();
    const session = await (await fetch(`${BASE}/api/v1/auth/session`)).json();
    expect(session.data.setupRequired === true, "an account exists after a wrong code");
  });

  await journey.check("AC-001: the code of the terminal creates the account and opens the Dashboard", async () => {
    const status = await journey.cli("service", "status");
    expect(typeof status.setupCode === "string", "service status does not show the setup code");
    await page.getByLabel("Código de configuração").fill(status.setupCode);
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.getByRole("heading", { level: 1, name: "Painel" }).waitFor();
    // The session cookie is HttpOnly: the page cannot read it.
    expect(!(await page.evaluate(() => document.cookie)).includes("sv_"), "a session cookie is readable by the page");
    expect(!JSON.stringify(await page.evaluate(() => ({ ...localStorage, ...sessionStorage }))).includes(JOURNEY_PIN), "the PIN is in the storage of the browser");
  });

  await journey.check("AC-004: signing out ends the session and the PIN brings it back on the sixth digit", async () => {
    await page.getByRole("button", { name: /^Conta/ }).click();
    await page.getByRole("menuitem", { name: "Sair" }).click();
    await page.getByRole("heading", { level: 1, name: "Entrar" }).waitFor();
    await page.goto(`${BASE}/doctor`);
    await page.getByRole("heading", { level: 1, name: "Entrar" }).waitFor();

    const pin = page.getByLabel("PIN de 6 dígitos");
    expect((await pin.getAttribute("autocomplete")) === "current-password", "the PIN field is not current-password");
    await pin.pressSequentially(WRONG_PIN);
    await page.getByText("PIN incorreto.").waitFor();
    expect((await pin.inputValue()) === "", "the wrong PIN stayed in the field");

    // Pasted at once, as a password manager or the clipboard would.
    await pin.fill(JOURNEY_PIN);
    // The address asked before the login is the one that opens.
    await page.getByRole("heading", { level: 1, name: "Doctor" }).waitFor();
  });

  await journey.check("AC-003 (0040): /login fits every window without scrolling, with 24px under the button", async () => {
    const found = await measure(journey, "/login", "Entrar");
    expect(found.length === 0, found.join("; "));
  });

  journey.state.storage = await context.storageState();
  await context.close();
}
