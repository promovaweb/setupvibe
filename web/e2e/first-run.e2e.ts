/**
 * First run and sign-in against the real service (spec 0033, US-001 and
 * US-002): the setup screen asks for the code the service keeps for the
 * terminal, the account is created, the session opens the Dashboard, the
 * sign-out ends it and the login brings it back.
 */
// SPECSFY: SPEC-0033 AC-001 AC-004 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-003
import { config } from "../playwright.config.ts";
import { BASE, expect, type Journey } from "./harness.ts";

export default async function firstRun(journey: Journey): Promise<void> {
  const context = await journey.context();
  const page = await context.newPage();

  await journey.check("AC-001: without an account every address leads to the setup screen", async () => {
    await page.goto(`${BASE}/inventory`);
    await page.getByRole("heading", { level: 1, name: "Primeira execução" }).waitFor();
    expect(new URL(page.url()).pathname === "/setup", `the address is ${page.url()}`);
  });

  await journey.check("AC-001: a wrong setup code is refused and no account is created", async () => {
    await page.getByLabel("Código de configuração").fill("AAAAA-AAAAA");
    await page.getByLabel("Usuário").fill(config.account.username);
    await page.getByLabel("Senha", { exact: true }).fill(config.account.password);
    await page.getByLabel("Confirmação da senha").fill(config.account.password);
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
    expect(!JSON.stringify(await page.evaluate(() => ({ ...localStorage, ...sessionStorage }))).includes(config.account.password), "the password is in the storage of the browser");
  });

  await journey.check("AC-004: signing out ends the session and the login brings it back", async () => {
    await page.getByRole("button", { name: `Conta de ${config.account.username}` }).click();
    await page.getByRole("menuitem", { name: "Sair" }).click();
    await page.getByRole("heading", { level: 1, name: "Entrar" }).waitFor();
    await page.goto(`${BASE}/doctor`);
    await page.getByRole("heading", { level: 1, name: "Entrar" }).waitFor();

    await page.getByLabel("Usuário").fill(config.account.username);
    await page.getByLabel("Senha", { exact: true }).fill("senha-errada-de-proposito");
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByText("Usuário ou senha inválidos.").waitFor();

    await page.getByLabel("Senha", { exact: true }).fill(config.account.password);
    await page.getByRole("button", { name: "Entrar" }).click();
    // The address asked before the login is the one that opens.
    await page.getByRole("heading", { level: 1, name: "Doctor" }).waitFor();
  });

  journey.state.storage = await context.storageState();
  await context.close();
}
