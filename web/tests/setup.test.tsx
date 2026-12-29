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
  const api = ui.getByRole("switch", { name: "Habilitar a API" });
  const docker = ui.getByRole("switch", { name: "Habilitar o Docker" });
  expect(api.getAttribute("aria-checked")).toBe("false");
  expect(docker.getAttribute("aria-checked")).toBe("false");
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
  ["K7Q2", PIN, PIN, "Código de configuração", "10 caracteres, como K7Q2M-9XH4P"],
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
  // The setup screen shows the help command, never a real code, and asked only for the session.
  expect(document.querySelector("[data-auth-foot]")!.textContent).toContain("setupvibe service status");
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
test("AC-015: in English the three steps, the PIN and the Terminal frame speak English", async () => {
  localStorage.setItem("sv.lang", "en");
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { level: 1 });
  expect(ui.getByLabelText("6-digit PIN").getAttribute("autocomplete")).toBe("new-password");
  const legends = [...document.querySelectorAll("ol > li > fieldset > legend")].map((legend) => legend.textContent);
  expect(legends).toHaveLength(3);
  for (const legend of legends) expect(legend).toMatch(/^Step [123] of 3:/);
  expect(document.querySelector("[data-auth-tag]")!.textContent).toBe("first run");
  expect(document.querySelector("[data-auth-foot]")!.textContent).toContain("setupvibe service status");
});

// SPECSFY: SPEC-0037 AC-015 US-001 US-002 FR-006
test("AC-015: in the light and the dark theme the Terminal frame follows the theme", async () => {
  for (const theme of ["light", "dark"] as const) {
    localStorage.setItem("sv.theme", theme);
    const w = world({ account: undefined, session: false });
    const ui = mount("/setup", w);
    await ui.findByRole("heading", { name: "Primeira execução" });
    expect(document.documentElement.getAttribute("data-theme")).toBe(theme);
    expect(document.querySelector("[data-auth-screen]")!.className).toContain("term-screen");
    expect(document.querySelector("[data-auth-frame]")!.className).toContain("term-frame");
    reset();
  }
});

// SPECSFY: SPEC-0037 AC-002 US-001 FR-001 FR-002 NFR-001 NFR-003
test("AC-002: the first-run Terminal frame shows the brand and help command, never the real code, and makes no external requests", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  const frame = document.querySelector("[data-auth-frame]")!;
  expect(frame.textContent).toContain("SetupVibe");
  expect(frame.textContent).toContain("setupvibe service status");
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
  // Pasted with spaces around and in the middle: only the digits stay.
  pin.setSelectionRange(0, 0);
  fireEvent.paste(pin, { clipboardData: { getData: () => ` ${PIN.slice(0, 3)} ${PIN.slice(3)} ` } });
  await ui.findByRole("heading", { name: "Painel" });
});

/* Spec 0040: compact first run on the shadcn/ui primitives. */

// SPECSFY: SPEC-0040 AC-002 US-002 FR-001 FR-003 NFR-001
test("AC-002 (0040): the three steps sit in the Terminal step list with short one-line help and a 40px button", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  expect(document.querySelector("ol")!.className).toContain("reg-steps");
  for (const step of document.querySelectorAll("[data-step]")) expect(step.className).toContain("reg-badge");
  expect(ui.getByLabelText("Código de configuração").className).toContain("reg-code-input");
  for (const help of document.querySelectorAll("[data-slot='field-help']")) expect((help.textContent ?? "").length).toBeLessThanOrEqual(52);
  expect(ui.getByRole("button", { name: "Criar conta" }).className).toContain("h-10");
});

// SPECSFY: SPEC-0040 AC-005 US-002 FR-002 FR-003
test("AC-005 (0040): each access is a compact row with the shadcn/ui switch on the right, and the switch sends its state", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  const rows = document.querySelectorAll("[data-slot='switch-row']");
  expect(rows).toHaveLength(2);
  const api = ui.getByRole("switch", { name: "Habilitar a API" });
  expect(api.tagName).toBe("BUTTON");
  expect(api.getAttribute("data-slot")).toBe("switch");
  expect(api.getAttribute("aria-checked")).toBe("false");
  // Label and short description first, the switch last in its row.
  expect(rows[0]!.lastElementChild!.contains(api)).toBe(true);
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(api);
  expect(api.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  await ui.findByRole("heading", { name: "Painel" });
  expect(callsTo(w, "POST", "/api/v1/setup")[0]!.body).toEqual({ setupCode: SETUP_CODE, pin: PIN, apiEnabled: true, dockerEnabled: false });
});

// SPECSFY: SPEC-0040 AC-006 US-001 US-002 FR-003 FR-005
test("AC-006 (0040): an error sits right under its field, and a sending button shows its spinner, busy and disabled", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  const code = ui.getByLabelText("Código de configuração");
  await waitFor(() => expect(code.getAttribute("aria-invalid")).toBe("true"));
  const error = document.getElementById(code.getAttribute("aria-describedby")!.split(" ").at(-1)!)!;
  const field = code.closest("[data-slot='field']")!;
  expect(field.contains(error)).toBe(true);
  expect(error.closest("[role='alert'], [data-slot='field-error']")).not.toBeNull();
  expect(document.activeElement).toBe(code);

  type(code, SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  const button = ui.getByRole("button", { name: /Criar conta|Enviando/ });
  fireEvent.click(button);
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect((button as HTMLButtonElement).disabled).toBe(true);
  expect(button.querySelector("[data-slot='spinner']")).not.toBeNull();
  await ui.findByRole("heading", { name: "Painel" });
});

// SPECSFY: SPEC-0040 AC-008 US-002 FR-003 FR-005
test("AC-008 (0040): a valid step shows its check without accent fill, and the only accent fill is the main button", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  const step = document.querySelector("[data-step='1']") as HTMLElement;
  await waitFor(() => expect(step.hasAttribute("data-done")).toBe(true));
  expect(step.className).not.toContain("bg-accent");
  const filled = Array.from(document.querySelectorAll("main *")).filter((element) => /(^|\s)bg-accent(?:-fill)?(\s|$)/.test(element.getAttribute("class") ?? ""));
  const submit = ui.getByRole("button", { name: "Criar conta" });
  expect(submit.className).toContain("bg-accent-fill");
  expect(filled).toEqual([submit]);
});

// SPECSFY: SPEC-0040 AC-009 US-002 FR-001 FR-004 FR-005 NFR-002
test("AC-009 (0040): in English and in the light theme the lead and the help lines stay short", async () => {
  localStorage.setItem("sv.lang", "en");
  localStorage.setItem("sv.theme", "light");
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "First run" });
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  const lead = document.querySelector("[data-auth-lead]")!;
  expect(lead.textContent!.length).toBeLessThanOrEqual(52);
  for (const help of document.querySelectorAll("[data-slot='field-help'], [data-slot='switch-row'] [data-slot='field-description']")) expect((help.textContent ?? "").length).toBeLessThanOrEqual(52);
  expect(document.querySelector("[data-auth-frame]")).not.toBeNull();
});

/* Spec 0112: Terminal three-step registration, field errors, and default-off switches. */

// SPECSFY: AC-004
test("AC-004 (0112): three-step registration sits in the Terminal frame and marks valid steps as ready", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { level: 1, name: "Primeira execução" });

  expect(document.querySelector("[data-auth-frame]")).not.toBeNull();
  expect(document.querySelector("[data-auth-head]")).not.toBeNull();
  expect(document.querySelector("[data-auth-foot]")?.textContent).toContain("setupvibe service status");

  const step1 = document.querySelector('[data-step="1"]')!;
  const step2 = document.querySelector('[data-step="2"]')!;
  expect(step1.hasAttribute("data-done")).toBe(false);
  expect(document.querySelector('[data-step-done="1"]')).toBeNull();

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  await waitFor(() => expect(step1.hasAttribute("data-done")).toBe(true));
  expect(document.querySelector('[data-step-done="1"]')?.textContent).toBe("Pronto");

  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  await waitFor(() => expect(step2.hasAttribute("data-done")).toBe(true));
  expect(document.querySelector('[data-step-done="2"]')?.textContent).toBe("Pronto");
});

// SPECSFY: AC-005
test("AC-005 (0112): refused code, weak PIN, mismatched confirmation focus their fields and 409 redirects to login with notice", async () => {
  const w = world({ account: undefined, session: false });
  let ui = mount("/setup", w);
  await ui.findByRole("heading", { level: 1, name: "Primeira execução" });

  // Server refuses wrong setup code -> field receives error and focus.
  type(ui.getByLabelText("Código de configuração"), "AAAAA-AAAAA");
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  const codeField = ui.getByLabelText("Código de configuração");
  await waitFor(() => expect(codeField.getAttribute("aria-invalid")).toBe("true"));
  expect(document.getElementById(codeField.getAttribute("aria-describedby")!.split(" ").at(-1)!)!.textContent).toBe("O código de configuração não confere.");
  expect(document.activeElement).toBe(codeField);
  reset();

  // Account already created in another tab -> 409 sends to /login with notice inside Terminal frame.
  const late = world({ account: undefined, session: false });
  ui = mount("/setup", late);
  await ui.findByRole("heading", { level: 1, name: "Primeira execução" });
  late.account = { pin: PIN };
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), "730518");
  type(ui.getByLabelText("Confirmação do PIN"), "730518");
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  await ui.findByRole("heading", { level: 1, name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(document.querySelector("[data-auth-frame]")).not.toBeNull();
  await ui.findByText("A conta já foi criada em outra aba. Entre com ela.");
});

// SPECSFY: AC-006
test("AC-006 (0112): API and Docker permissions start off with text state and send the chosen flags", async () => {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { level: 1, name: "Primeira execução" });

  const api = ui.getByRole("switch", { name: "Habilitar a API" });
  const docker = ui.getByRole("switch", { name: "Habilitar o Docker" });
  expect(api.getAttribute("aria-checked")).toBe("false");
  expect(docker.getAttribute("aria-checked")).toBe("false");
  expect(ui.getAllByText("Desligada")).toHaveLength(2);

  fireEvent.click(docker);
  expect(docker.getAttribute("aria-checked")).toBe("true");
  expect(ui.getAllByText("Ligada")).toHaveLength(1);
  expect(ui.getAllByText("Desligada")).toHaveLength(1);

  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));

  await ui.findByRole("heading", { name: "Painel" });
  expect(callsTo(w, "POST", "/api/v1/setup")[0]!.body).toEqual({
    setupCode: SETUP_CODE,
    pin: PIN,
    apiEnabled: false,
    dockerEnabled: true,
  });
});
