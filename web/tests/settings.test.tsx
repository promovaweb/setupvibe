/** Settings of the web: password, access, secrets and default edition (spec 0033, US-005). */
import { afterEach, expect, test } from "bun:test";
import { API_KEY, browserLeftovers, callsTo, fireEvent, MCP_URL, mount, PASSWORD, reset, waitFor, within, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const section = async (ui: ReturnType<typeof mount>, name: string) => within(await ui.findByRole("region", { name }));

// SPECSFY: SPEC-0033 AC-013 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
test("AC-013: the password changes with the current one and the fields are emptied", async () => {
  const w = world();
  const ui = mount("/settings", w);
  const form = await section(ui, "Senha");
  type(form.getByLabelText("Senha atual"), PASSWORD);
  type(form.getByLabelText("Nova senha"), "novasenhaforte99");
  type(form.getByLabelText("Confirmação da senha"), "novasenhaforte99");
  fireEvent.click(form.getByRole("button", { name: "Trocar senha" }));

  expect((await form.findByRole("status")).textContent).toContain("Senha alterada.");
  expect(callsTo(w, "POST", "/api/v1/settings/password")[0]!.body).toEqual({ currentPassword: PASSWORD, newPassword: "novasenhaforte99" });
  for (const label of ["Senha atual", "Nova senha", "Confirmação da senha"]) expect((form.getByLabelText(label) as HTMLInputElement).value).toBe("");
  // This session goes on: the page is still the Settings.
  expect(location.pathname).toBe("/settings");
  expect(browserLeftovers()).not.toContain("novasenhaforte99");
});

// SPECSFY: SPEC-0033 AC-013 US-005 FR-010 NFR-001
test("AC-013: a wrong current password is reported at its field and nothing changes", async () => {
  const w = world();
  const ui = mount("/settings", w);
  const form = await section(ui, "Senha");
  type(form.getByLabelText("Senha atual"), "senhaerrada123");
  type(form.getByLabelText("Nova senha"), "novasenhaforte99");
  type(form.getByLabelText("Confirmação da senha"), "novasenhaforte99");
  fireEvent.click(form.getByRole("button", { name: "Trocar senha" }));

  const field = form.getByLabelText("Senha atual");
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  expect(document.getElementById(field.getAttribute("aria-describedby")!.split(" ").at(-1)!)!.textContent).toBe("A senha atual não confere.");
  expect(w.account!.password).toBe(PASSWORD);
});

// SPECSFY: SPEC-0033 AC-014 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
test("AC-014: turning the API off and Docker on asks for confirmation and updates the page in place", async () => {
  const w = world({ apiEnabled: true, dockerEnabled: false, apiKey: { exists: true, prefix: "svk_3f9a1c7e", createdAt: "2026-12-01T10:00:00.000Z" } });
  const ui = mount("/settings", w);
  const access = await section(ui, "Acessos");
  const nav = within(ui.getByRole("navigation", { name: "Módulos" }));
  expect((await nav.findByRole("link", { name: /Docker/ })).textContent).toContain("desabilitado");

  fireEvent.click(access.getByRole("switch", { name: "API" }));
  const off = within(await ui.findByRole("alertdialog", { name: "Desligar a API?" }));
  expect(callsTo(w, "PATCH", "/api/v1/settings")).toHaveLength(0);
  fireEvent.click(off.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings")[0]?.body).toEqual({ apiEnabled: false }));
  await waitFor(() => expect((access.getByRole("switch", { name: "API" }) as HTMLInputElement).checked).toBe(false));
  // The existing key stays listed to be revoked; a new one cannot be generated.
  const secrets = await section(ui, "Segredos");
  await secrets.findByText("Ligue a API para gerar uma chave.");
  secrets.getByRole("button", { name: "Revogar chave" });
  expect(secrets.queryByRole("button", { name: "Gerar chave" })).toBeNull();

  fireEvent.click(access.getByRole("switch", { name: "Acesso ao socket do Docker" }));
  const on = within(await ui.findByRole("alertdialog", { name: "Ligar o acesso ao Docker?" }));
  on.getByText(/ler e mudar contêineres/);
  fireEvent.click(on.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings").at(-1)?.body).toEqual({ dockerEnabled: true }));
  await waitFor(() => expect(nav.getByRole("link", { name: /Docker/ }).textContent).not.toContain("desabilitado"));
});

// SPECSFY: SPEC-0033 AC-014 US-005 FR-013
test("AC-014: the default edition is saved by the command edition set, with plan and confirmation", async () => {
  const w = world();
  const ui = mount("/settings", w);
  const edition = await section(ui, "Edição");
  fireEvent.change(edition.getByLabelText("Edição padrão"), { target: { value: "linux" } });
  fireEvent.click(edition.getByRole("button", { name: "Salvar" }));

  const plan = within(await ui.findByRole("dialog", { name: "Plano: edition set linux" }));
  expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["edition", "set"], args: ["linux"], dry_run: true });
  expect(w.defaultEdition).toBe("server");
  fireEvent.click(plan.getByRole("button", { name: "Executar" }));

  await waitFor(() => expect(callsTo(w, "POST", "/api/v1/operations").at(-1)!.body).toEqual({ command: ["edition", "set"], args: ["linux"], confirm: true, plan_id: "op-1" }));
  expect((await edition.findByRole("status")).textContent).toBe("Edição padrão salva: linux. O serviço segue na edição server até ser reinstalado.");
});

// SPECSFY: SPEC-0033 AC-015 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
test("AC-015: the API key appears once and leaves the page when the dialog closes", async () => {
  const w = world({ apiEnabled: true });
  const ui = mount("/settings", w);
  const secrets = await section(ui, "Segredos");
  fireEvent.click(await secrets.findByRole("button", { name: "Gerar chave" }));

  const reveal = within(await ui.findByRole("dialog", { name: "Chave da API gerada" }));
  reveal.getByText(API_KEY);
  reveal.getByText("Ela não aparece de novo.");
  reveal.getByRole("button", { name: "Copiar" });
  fireEvent.click(reveal.getByRole("button", { name: "Já guardei" }));

  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Chave da API gerada" })).toBeNull());
  expect(browserLeftovers()).not.toContain(API_KEY);
  await secrets.findByText(API_KEY.slice(0, 12));
  secrets.getByText("Criada em");
});

// SPECSFY: SPEC-0033 AC-015 US-005 FR-012 NFR-001
test("AC-015: revoking the MCP URL asks for confirmation and no reading carries a secret", async () => {
  const w = world({ mcpUrl: { exists: true, prefix: "Zm9vYmFy", createdAt: "2026-12-01T10:00:00.000Z", lastUsedAt: "2026-12-05T08:30:00.000Z" } });
  const ui = mount("/settings", w);
  const secrets = await section(ui, "Segredos");
  fireEvent.click(await secrets.findByRole("button", { name: "Revogar URL" }));
  const confirm = within(await ui.findByRole("alertdialog", { name: "Revogar?" }));
  expect(callsTo(w, "DELETE", "/api/v1/settings/mcp-url")).toHaveLength(0);
  fireEvent.click(confirm.getByRole("button", { name: "Confirmar" }));

  await waitFor(() => expect(callsTo(w, "DELETE", "/api/v1/settings/mcp-url")).toHaveLength(1));
  await secrets.findByRole("button", { name: "Gerar URL" });
  expect(browserLeftovers()).not.toContain(MCP_URL);
});
