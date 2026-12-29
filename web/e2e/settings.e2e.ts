/**
 * Settings against the real service (spec 0033, US-005): the access
 * switches with confirmation, the API key and the MCP URL shown once, and
 * the same state read by the `service settings` and `service status`
 * commands (parity with the terminal).
 */
// SPECSFY: SPEC-0033 AC-013 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
import { expect, open, Pending, type Journey } from "./harness.ts";

export default async function settings(journey: Journey): Promise<void> {
  const context = await journey.context();
  const page = await context.newPage();
  await open(page, "/settings");

  await journey.check("AC-013: turning the API on asks for confirmation and the terminal reads the same state", async () => {
    const api = page.getByRole("switch", { name: /^API/ });
    await api.waitFor();
    if (!(await api.isChecked())) {
      await api.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
      await page.getByText("API ligada.").waitFor();
    }
    const state = await journey.cli("service", "settings");
    expect(state.apiEnabled === true, `service settings says apiEnabled=${state.apiEnabled}`);
  });

  let key = "";
  await journey.check("AC-014: the API key is shown once and only its prefix stays", async () => {
    // The API key and the MCP URL are in the Secrets view since spec 0046.
    await open(page, "/settings/secrets");
    await page.getByRole("button", { name: "Gerar chave" }).click();
    const dialog = page.getByRole("dialog", { name: "Chave da API gerada" });
    await dialog.waitFor();
    key = (await dialog.locator("code, input").first().evaluate((node) => (node as HTMLInputElement).value ?? node.textContent ?? "")).trim() || (await dialog.locator("code").first().innerText()).trim();
    expect(/^svk_/.test(key), `the key shown is not a key: ${key.slice(0, 8)}`);
    await dialog.getByRole("button", { name: "Já guardei" }).click();
    await dialog.waitFor({ state: "hidden" });
    expect(!(await page.content()).includes(key), "the key is still in the page after the dialog closed");
    const status = await journey.cli("service", "status");
    expect(JSON.stringify(status).includes(key.slice(0, 8)), "service status does not show the prefix of the key");
    expect(!JSON.stringify(status).includes(key), "service status shows the whole key");
    const answer = await fetch(`${new URL(page.url()).origin}/api/v1/system`, { headers: { Authorization: `Bearer ${key}` } });
    expect(answer.status === 200, `the new key was refused with ${answer.status}`);
  });

  await journey.check("AC-015: the MCP URL is generated, shown once and revoked", async () => {
    await page.getByRole("button", { name: "Gerar URL" }).click();
    const dialog = page.getByRole("dialog", { name: "URL do MCP gerada" });
    await dialog.waitFor();
    const text = await dialog.innerText();
    expect(/https?:\/\/\S+\/mcp\//.test(text) || /https?:\/\/\S+/.test(text), `no URL in the dialog: ${text.slice(0, 80)}`);
    await dialog.getByRole("button", { name: "Já guardei" }).click();
    await page.getByRole("button", { name: "Revogar URL" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: /Revogar|Confirmar/ }).click();
    await page.getByRole("button", { name: "Gerar URL" }).waitFor();
    const status = await journey.cli("service", "status");
    expect(!status.mcpUrl?.enabled && !status.mcpUrl?.prefix, "service status still shows an MCP URL");
  });

  await journey.check("AC-013: the Docker access is turned on for the module journeys", async () => {
    // The accesses are the Access view of Settings since spec 0046.
    await open(page, "/settings");
    const docker = page.getByRole("switch", { name: /Docker/ });
    if (!(await docker.isChecked())) {
      await docker.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Confirmar" }).click();
      await page.getByText("Acesso ao Docker ligado.").waitFor();
    }
    const state = await journey.cli("service", "settings");
    expect(state.dockerEnabled === true, "service settings says the Docker access is off");
    await page.getByRole("button", { name: /^Docker/ }).first().waitFor();
  });

  await journey.check("AC-016: the default edition is saved through plan and confirmation", async () => {
    // The default edition has its own view since spec 0046.
    await open(page, "/settings/edition");
    const card = page.getByRole("region", { name: "Edição" });
    await card.getByLabel("Edição padrão").selectOption("server");
    await card.getByRole("button", { name: "Salvar" }).click();
    await page.getByText("Plano: edition set server").waitFor();
    await page.getByRole("button", { name: "Executar" }).click();
    await page.getByText(/Edição padrão salva: server/).waitFor();
    const system = await (await context.request.get(`${new URL(page.url()).origin}/api/v1/system`)).json();
    expect(system.data.default_edition === "server", `the service reports ${system.data.default_edition}`);
  });

  journey.state.storage = await context.storageState();
  await context.close();
}
