/**
 * First run and sign-in against the real service (spec 0033, US-001 and
 * US-002), with the PIN of spec 0039 on the split screens of spec 0037: the
 * setup screen asks for the code the service keeps for the terminal and a
 * PIN, the account is created, the session opens the Dashboard, the sign-out
 * ends it and the PIN brings it back, sent by itself on the sixth digit.
 */
// SPECSFY: SPEC-0033 AC-001 AC-004 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-003
// SPECSFY: SPEC-0037 AC-002 AC-003 AC-009 US-001 US-002 FR-001 FR-002 FR-004 FR-005 FR-007 NFR-001 NFR-003
import { BASE, expect, JOURNEY_PIN, type Journey } from "./harness.ts";

const WRONG_PIN = "915372";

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

  await journey.check("AC-002 (0037): the split screen shows the brand, the code format and a photo of the web itself, nothing of the service", async () => {
    const status = await journey.cli("service", "status");
    const panel = page.locator("[data-auth-panel]");
    await panel.waitFor();
    const text = (await panel.textContent()) ?? "";
    expect(text.includes("SetupVibe") && text.includes("XXXXX-XXXXX"), "the panel misses the brand or the code format");
    const body = (await page.locator("body").textContent()) ?? "";
    expect(!body.includes(status.setupCode), "the real setup code is on the page");
    const photo = await page.locator("img.auth-photo").evaluate((image: HTMLImageElement) => ({ width: image.naturalWidth, src: image.getAttribute("src") ?? "" }));
    expect(photo.width > 0 && photo.src.startsWith("/assets/"), `the photo did not load from the web: ${JSON.stringify(photo)}`);
    expect(outside.length === 0, `requests left the service: ${outside.join(", ")}`);
    expect(calls.every((call) => call === "GET /api/v1/auth/session"), `calls before the sign-in: ${calls.join(", ")}`);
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

  journey.state.storage = await context.storageState();
  await context.close();
}
