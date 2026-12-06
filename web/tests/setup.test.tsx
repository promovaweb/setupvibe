/** First run of the web (spec 0033, US-001): the account form, its rules and its end. */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, PASSWORD, reset, SETUP_CODE, waitFor, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0033 AC-001 US-001 FR-001 FR-002 NFR-003
test("AC-001: the first run creates the account with the chosen access and opens the dashboard", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/", w);

  await ui.findByRole("heading", { name: "Primeira execução" });
  expect(location.pathname).toBe("/setup");
  const api = ui.getByRole("switch", { name: "Habilitar a API" }) as HTMLInputElement;
  const docker = ui.getByRole("switch", { name: "Habilitar o acesso ao socket do Docker" }) as HTMLInputElement;
  expect(api.checked).toBe(false);
  expect(docker.checked).toBe(false);
  // Every field has a label tied to it and takes the keyboard.
  for (const label of ["Código de configuração", "Usuário", "Senha", "Confirmação da senha"]) {
    const field = ui.getByLabelText(label);
    expect(field.tabIndex).toBeGreaterThanOrEqual(0);
  }

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("Usuário"), "luiz");
  type(ui.getByLabelText("Senha"), PASSWORD);
  type(ui.getByLabelText("Confirmação da senha"), PASSWORD);
  fireEvent.click(api);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  await ui.findByRole("heading", { name: "Painel" });
  expect(location.pathname).toBe("/");
  const [sent] = callsTo(w, "POST", "/api/v1/setup");
  expect(sent!.body).toEqual({ setupCode: SETUP_CODE, username: "luiz", password: PASSWORD, apiEnabled: true, dockerEnabled: false });
});

// SPECSFY: SPEC-0033 AC-002 US-001 FR-001 FR-002
test.each([
  ["Lu", PASSWORD, PASSWORD, "Usuário", "usuário com 3 a 32 caracteres a-z 0-9 . _ -"],
  ["luiz", "curta", "curta", "Senha", "senha com 12 caracteres ou mais"],
  ["luiz", PASSWORD, "outrasenha1234", "Confirmação da senha", "a confirmação não confere"],
])("AC-002: invalid data (%s) shows the message at the field and sends nothing", async (username, password, confirmation, label, message) => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/settings", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  expect(location.pathname).toBe("/setup");

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("Usuário"), username);
  type(ui.getByLabelText("Senha"), password);
  type(ui.getByLabelText("Confirmação da senha"), confirmation);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  const field = ui.getByLabelText(label);
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  const described = document.getElementById(field.getAttribute("aria-describedby")!.split(" ").at(-1)!);
  expect(described!.textContent).toBe(message);
  expect(document.activeElement).toBe(field);
  expect(callsTo(w, "POST", "/api/v1/setup")).toHaveLength(0);
});

// SPECSFY: SPEC-0033 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: with an account, /setup leads to the login and a late form gets the 409 without account data", async () => {
  const w = world({ session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(ui.queryByRole("button", { name: "Criar conta" })).toBeNull();
  reset();

  // Two tabs: this one loaded the form before the other created the account.
  const late = world({ account: undefined, session: false });
  const tab = mount("/setup", late);
  await tab.findByRole("heading", { name: "Primeira execução" });
  late.account = { username: "luiz", password: PASSWORD };
  type(tab.getByLabelText("Código de configuração"), SETUP_CODE);
  type(tab.getByLabelText("Usuário"), "outro");
  type(tab.getByLabelText("Senha"), "outrasenha12345");
  type(tab.getByLabelText("Confirmação da senha"), "outrasenha12345");
  fireEvent.click(tab.getByRole("button", { name: "Criar conta" }));

  await tab.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  await tab.findByText("A conta já foi criada em outra aba. Entre com ela.");
  const left = browserLeftovers();
  expect(left).not.toContain(PASSWORD);
  expect(left).not.toContain("outrasenha12345");
  expect(left).not.toContain("luiz");
});
