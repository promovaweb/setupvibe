/** Sign-in, sign-out and lost session of the web (spec 0033, US-002). */
import { afterEach, expect, spyOn, test } from "bun:test";
import { browserLeftovers, callsTo, FakeSocket, fireEvent, mount, PASSWORD, reset, waitFor, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0033 AC-004 US-002 FR-003 FR-004
test("AC-004: the login returns to the requested route and Sair ends the session", async () => {
  const w = world({ session: false });
  const ui = mount("/inventory", w);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(`${location.pathname}${location.search}`).toBe("/login?next=%2Finventory");

  type(ui.getByLabelText("Usuário"), "luiz");
  type(ui.getByLabelText("Senha"), PASSWORD);
  fireEvent.click(ui.getByRole("button", { name: "Entrar" }));

  await ui.findByRole("heading", { name: "Inventário" });
  expect(location.pathname).toBe("/inventory");
  expect(callsTo(w, "POST", "/api/v1/auth/login")[0]!.body).toEqual({ username: "luiz", password: PASSWORD });

  fireEvent.click(ui.getByRole("button", { name: "Conta de luiz" }));
  fireEvent.click(await ui.findByRole("menuitem", { name: "Sair" }));
  await ui.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(callsTo(w, "POST", "/api/v1/auth/logout")).toHaveLength(1);
});

// SPECSFY: SPEC-0033 AC-005 US-002 FR-003 FR-004 NFR-001
test.each([
  ["luiz", "senhaerrada123"],
  ["outro", PASSWORD],
])("AC-005: a wrong credential (%s) gets one message, an empty password field and leaves nothing behind", async (username, password) => {
  const errors = spyOn(console, "error");
  const logs = spyOn(console, "log");
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  type(ui.getByLabelText("Usuário"), username);
  type(ui.getByLabelText("Senha"), password);
  fireEvent.click(ui.getByRole("button", { name: "Entrar" }));

  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("Usuário ou senha inválidos.");
  const field = ui.getByLabelText("Senha") as HTMLInputElement;
  expect(field.value).toBe("");
  expect(document.activeElement).toBe(field);
  expect(browserLeftovers()).not.toContain(password);
  const printed = JSON.stringify([...errors.mock.calls, ...logs.mock.calls]);
  expect(printed).not.toContain(password);
  errors.mockRestore();
  logs.mockRestore();
});

// SPECSFY: SPEC-0033 AC-005 US-002 FR-003 NFR-001
test("AC-005: after a 429 the page says how long to wait and holds the button", async () => {
  const w = world({ session: false, throttle: 60 });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  type(ui.getByLabelText("Usuário"), "luiz");
  type(ui.getByLabelText("Senha"), PASSWORD);
  fireEvent.click(ui.getByRole("button", { name: "Entrar" }));

  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("Muitas tentativas. Tente de novo em 60 s.");
  expect((ui.getByRole("button", { name: "Entrar" }) as HTMLButtonElement).disabled).toBe(true);
});

// SPECSFY: SPEC-0033 AC-006 US-002 FR-003 FR-004 NFR-001
test("AC-006: a 401 in the middle of the use closes the socket, drops the data and keeps the place", async () => {
  const w = world({ dockerEnabled: true });
  const ui = mount("/doctor", w);
  await ui.findByRole("heading", { name: "Doctor" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  const socket = FakeSocket.last();

  // The session expires; the next call of the page gets 401.
  w.session = false;
  fireEvent.click(ui.getByRole("link", { name: /Configurações/ }));

  await ui.findByRole("heading", { name: "Entrar" });
  expect(`${location.pathname}${location.search}`).toBe("/login?next=%2Fsettings");
  expect((await ui.findByRole("status")).textContent).toBe("Sua sessão terminou. Entre de novo.");
  expect(socket.closedWith).toBe(1000);
  expect(ui.queryByText("vps-01")).toBeNull();
});

// SPECSFY: SPEC-0033 AC-006 US-002 FR-004
test("AC-006: a WebSocket close with 4401 is treated as a lost session", async () => {
  const w = world();
  const ui = mount("/doctor", w);
  await ui.findByRole("heading", { name: "Doctor" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  w.session = false;
  FakeSocket.last().drop(4401);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(`${location.pathname}${location.search}`).toBe("/login?next=%2Fdoctor");
});
