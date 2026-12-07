/**
 * First run of the web (spec 0033, US-001), with the PIN of spec 0039 in the
 * three steps of spec 0037: the code from the terminal, the PIN, the access.
 */
import { afterEach, expect, test } from "bun:test";
import { isWeakPin, newPinError, pinDigits } from "../src/lib/validate.ts";
import { browserLeftovers, callsTo, fireEvent, mount, PIN, reset, SETUP_CODE, waitFor, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0033 AC-001 US-001 FR-001 FR-002 NFR-003
// SPECSFY: SPEC-0037 AC-009 US-002 FR-003 FR-005 NFR-002
// SPECSFY: SPEC-0039 FR-001
test("AC-001: the first run creates the account with the PIN and the chosen access and opens the dashboard", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/", w);

  await ui.findByRole("heading", { name: "Primeira execução" });
  expect(location.pathname).toBe("/setup");
  const api = ui.getByRole("switch", { name: "Habilitar a API" }) as HTMLInputElement;
  const docker = ui.getByRole("switch", { name: "Habilitar o acesso ao socket do Docker" }) as HTMLInputElement;
  expect(api.checked).toBe(false);
  expect(docker.checked).toBe(false);
  // Every field has a label tied to it and takes the keyboard.
  for (const label of ["Código de configuração", "PIN de 6 dígitos", "Confirmação do PIN"]) {
    const field = ui.getByLabelText(label);
    expect(field.tabIndex).toBeGreaterThanOrEqual(0);
  }
  for (const label of ["PIN de 6 dígitos", "Confirmação do PIN"]) expect(ui.getByLabelText(label).getAttribute("autocomplete")).toBe("new-password");

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(api);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  await ui.findByRole("heading", { name: "Painel" });
  expect(location.pathname).toBe("/");
  const [sent] = callsTo(w, "POST", "/api/v1/setup");
  expect(sent!.body).toEqual({ setupCode: SETUP_CODE, pin: PIN, apiEnabled: true, dockerEnabled: false });
});

// SPECSFY: SPEC-0033 AC-002 US-001 FR-001 FR-002
// SPECSFY: SPEC-0037 AC-010 US-002 FR-005
// SPECSFY: SPEC-0039 FR-002 FR-003
test.each([
  ["K7Q2", PIN, PIN, "Código de configuração", "código com 10 caracteres, como K7Q2M-9XH4P"],
  [SETUP_CODE, "4829", "4829", "PIN de 6 dígitos", "PIN com exatamente 6 dígitos"],
  [SETUP_CODE, "123456", "123456", "PIN de 6 dígitos", "PIN fácil de adivinhar: evite dígitos repetidos, sequências e PINs comuns"],
  [SETUP_CODE, "777777", "777777", "PIN de 6 dígitos", "PIN fácil de adivinhar: evite dígitos repetidos, sequências e PINs comuns"],
  [SETUP_CODE, PIN, "482916", "Confirmação do PIN", "a confirmação não confere"],
])("AC-002: invalid data (%s, %s) shows the message at the field and sends nothing", async (code, pin, confirmation, label, message) => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/settings", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  expect(location.pathname).toBe("/setup");

  type(ui.getByLabelText("Código de configuração"), code);
  type(ui.getByLabelText("PIN de 6 dígitos"), pin);
  type(ui.getByLabelText("Confirmação do PIN"), confirmation);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  const field = ui.getByLabelText(label);
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  const described = document.getElementById(field.getAttribute("aria-describedby")!.split(" ").at(-1)!);
  expect(described!.textContent).toBe(message);
  expect(document.activeElement).toBe(field);
  expect(callsTo(w, "POST", "/api/v1/setup")).toHaveLength(0);
});

// SPECSFY: SPEC-0033 AC-003 US-001 FR-001 FR-002 NFR-001
// SPECSFY: SPEC-0037 AC-012 US-002 FR-005 NFR-001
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
  late.account = { pin: PIN };
  type(tab.getByLabelText("Código de configuração"), SETUP_CODE);
  type(tab.getByLabelText("PIN de 6 dígitos"), "730518");
  type(tab.getByLabelText("Confirmação do PIN"), "730518");
  fireEvent.click(tab.getByRole("button", { name: "Criar conta" }));

  await tab.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  await tab.findByText("A conta já foi criada em outra aba. Entre com ela.");
  const left = browserLeftovers();
  expect(left).not.toContain(PIN);
  expect(left).not.toContain("730518");
});

// SPECSFY: SPEC-0037 AC-011 US-002 FR-005 NFR-002
test("AC-011: the three steps are named fieldsets in order, and a step whose fields are valid shows its check", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  const groups = Array.from(document.querySelectorAll("ol > li > fieldset"));
  expect(groups.map((group) => group.querySelector("legend")!.textContent)).toEqual(["Passo 1 de 3: Código do terminal", "Passo 2 de 3: PIN de entrada", "Passo 3 de 3: Permissões"]);
  expect(groups[0]!.contains(ui.getByLabelText("Código de configuração"))).toBe(true);
  expect(groups[1]!.contains(ui.getByLabelText("Confirmação do PIN"))).toBe(true);
  expect(groups[2]!.contains(ui.getByRole("switch", { name: "Habilitar a API" }))).toBe(true);
  const done = (n: number) => document.querySelector(`[data-step="${n}"]`)!.hasAttribute("data-done");
  expect(document.querySelectorAll("[data-step]")).toHaveLength(3);
  expect(done(1)).toBe(false);

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  await waitFor(() => expect(done(1)).toBe(true));
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  expect(done(2)).toBe(false);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  await waitFor(() => expect(done(2)).toBe(true));
  expect(done(3)).toBe(false);
  expect(callsTo(w, "POST", "/api/v1/setup")).toHaveLength(0);
});

// SPECSFY: SPEC-0037 AC-013 US-002 FR-005 FR-001 FR-002
// SPECSFY: SPEC-0039 FR-003
test("AC-013: a weak PIN refused by the service empties both PINs and points at the field", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  // The setup screen shows the format of the code, never a real code, and asked only for the session.
  expect(document.querySelector("[data-auth-panel]")!.textContent).toContain("XXXXX-XXXXX");
  expect(document.body.textContent).not.toContain("K7Q2M-9XH4P ");
  expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);

  // A PIN the browser accepts and a newer list of the service refuses.
  w.weakPins = ["730518"];
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), "730518");
  type(ui.getByLabelText("Confirmação do PIN"), "730518");
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  const field = ui.getByLabelText("PIN de 6 dígitos") as HTMLInputElement;
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  expect(callsTo(w, "POST", "/api/v1/setup")).toHaveLength(1);
  expect(document.getElementById(field.getAttribute("aria-describedby")!.split(" ").at(-1)!)!.textContent).toBe("PIN fácil de adivinhar: evite dígitos repetidos, sequências e PINs comuns");
  expect(field.value).toBe("");
  expect((ui.getByLabelText("Confirmação do PIN") as HTMLInputElement).value).toBe("");
  expect(document.activeElement).toBe(field);
  expect(w.account).toBeUndefined();
});

// SPECSFY: SPEC-0037 AC-016 FR-005 FR-003
// SPECSFY: SPEC-0039 FR-002 FR-003
test("AC-016: the browser rules of the PIN repeat the rules of the service", () => {
  for (const weak of ["000000", "999999", "123456", "654321", "012345", "890123", "121212", "112233", "696969", "159753"]) expect(isWeakPin(weak)).toBe(true);
  for (const fine of ["482915", "730518", "205871"]) {
    expect(isWeakPin(fine)).toBe(false);
    expect(newPinError(fine)).toBeUndefined();
  }
  expect(newPinError("12345")).toBe("form.pinRule");
  expect(newPinError("12a456")).toBe("form.pinRule");
  expect(pinDigits(" 48-29 15 9")).toBe("482915");
});

// SPECSFY: SPEC-0037 AC-015 US-002 FR-006 NFR-002
test("AC-015: in English the three steps, the PIN and the panel speak English", async () => {
  localStorage.setItem("sv.lang", "en");
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { level: 1 });
  expect(ui.getByLabelText("6-digit PIN").getAttribute("autocomplete")).toBe("new-password");
  const legends = [...document.querySelectorAll("ol > li > fieldset > legend")].map((legend) => legend.textContent);
  expect(legends).toHaveLength(3);
  for (const legend of legends) expect(legend).toMatch(/^Step [123] of 3:/);
  expect(document.querySelector("[data-auth-panel]")!.textContent).toContain("XXXXX-XXXXX");
});

// SPECSFY: SPEC-0037 AC-015 US-001 US-002 FR-006
test("AC-015: in the light and the dark theme the panel keeps its veil and the form follows the theme", async () => {
  for (const theme of ["light", "dark"] as const) {
    localStorage.setItem("sv.theme", theme);
    const w = world({ account: undefined, session: false });
    const ui = mount("/setup", w);
    await ui.findByRole("heading", { name: "Primeira execução" });
    expect(document.documentElement.getAttribute("data-theme")).toBe(theme);
    const panel = document.querySelector("[data-auth-panel]")!;
    // The panel sits on a photograph under the veil: its ink is the veil ink in both themes.
    expect(panel.className).toContain("text-veil-ink");
    expect(panel.querySelector(".auth-veil")).toBeTruthy();
    expect(document.querySelector("main")!.parentElement!.className).toContain("bg-paper");
    reset();
  }
});

// SPECSFY: SPEC-0037 AC-002 US-001 FR-001 FR-002 FR-007 NFR-001 NFR-003
test("AC-002: the first-run panel shows the brand and the code format, never the real code, and its photo comes from the web itself", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  const panel = document.querySelector("[data-auth-panel]")!;
  expect(panel.textContent).toContain("SetupVibe");
  expect(panel.textContent).toContain("XXXXX-XXXXX");
  expect(document.body.textContent).not.toContain(SETUP_CODE);
  for (const image of document.querySelectorAll("img")) expect(image.getAttribute("src") ?? "").not.toMatch(/^(https?:)?\/\//);
  expect(document.querySelectorAll("a[href^='http']")).toHaveLength(0);
  expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);
});

// SPECSFY: SPEC-0037 AC-003 US-001 US-002 FR-004 FR-005
// SPECSFY: SPEC-0039 FR-001
test("AC-003: create the PIN, sign out, a wrong PIN is refused and the right one, pasted, opens the asked route", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  await ui.findByRole("heading", { name: "Painel" });
  expect(browserLeftovers()).not.toContain(PIN);

  fireEvent.click(ui.getByRole("button", { name: "Conta" }));
  fireEvent.click(await ui.findByRole("menuitem", { name: "Sair" }));
  await ui.findByRole("heading", { name: "Entrar" });

  const pin = ui.getByLabelText("PIN de 6 dígitos") as HTMLInputElement;
  type(pin, "915372");
  expect((await ui.findByRole("alert")).textContent).toBe("PIN incorreto.");
  expect(pin.value).toBe("");
  type(pin, ` ${PIN.slice(0, 3)} ${PIN.slice(3)} `);
  await ui.findByRole("heading", { name: "Painel" });
});
