/**
 * Sign-in, sign-out and lost session of the web (spec 0033, US-002), by the
 * PIN of spec 0039, on the split screen of spec 0037.
 */
import { afterEach, expect, spyOn, test } from "bun:test";
import { browserLeftovers, callsTo, FakeSocket, fireEvent, mount, PIN, reset, waitFor, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const pinField = (ui: ReturnType<typeof mount>) => ui.getByLabelText("PIN de 6 dígitos") as HTMLInputElement;

// SPECSFY: SPEC-0033 AC-004 US-002 FR-003 FR-004
// SPECSFY: SPEC-0037 AC-005 US-001 FR-004
// SPECSFY: SPEC-0039 FR-001
test("AC-004: the PIN returns to the requested route and Sair ends the session", async () => {
  const w = world({ session: false });
  const ui = mount("/inventory", w);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(`${location.pathname}${location.search}`).toBe("/login");

  type(pinField(ui), PIN);

  await ui.findByRole("heading", { name: "Inventário" });
  expect(location.pathname).toBe("/inventory");
  expect(callsTo(w, "POST", "/api/v1/auth/login")[0]!.body).toEqual({ pin: PIN });

  fireEvent.click(ui.getByRole("button", { name: "Conta" }));
  fireEvent.click(await ui.findByRole("menuitem", { name: "Sair" }));
  await ui.findByRole("heading", { name: "Entrar" });
  expect(location.pathname).toBe("/login");
  expect(callsTo(w, "POST", "/api/v1/auth/logout")).toHaveLength(1);
});

// SPECSFY: SPEC-0033 AC-005 US-002 FR-003 FR-004 NFR-001
// SPECSFY: SPEC-0037 AC-006 US-001 FR-004 NFR-001
// SPECSFY: SPEC-0039 FR-001
test.each([["111222"], ["987654"]])("AC-005: a wrong PIN (%s) gets one message, an empty field and leaves nothing behind", async (pin) => {
  const errors = spyOn(console, "error");
  const logs = spyOn(console, "log");
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  type(pinField(ui), pin);

  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("PIN incorreto.");
  const field = pinField(ui);
  expect(field.value).toBe("");
  await waitFor(() => expect(document.activeElement).toBe(field));
  expect(browserLeftovers()).not.toContain(pin);
  const printed = JSON.stringify([...errors.mock.calls, ...logs.mock.calls]);
  expect(printed).not.toContain(pin);
  errors.mockRestore();
  logs.mockRestore();
});

// SPECSFY: SPEC-0033 AC-005 US-002 FR-003 NFR-001
// SPECSFY: SPEC-0037 AC-007 US-001 FR-004
test("AC-005: after a 429 the page says how long to wait, counts down and holds the field and the button", async () => {
  const w = world({ session: false, throttle: 60 });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  type(pinField(ui), PIN);

  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("Muitas tentativas. Tente de novo em 60 s.");
  expect((ui.getByRole("button", { name: "Entrar" }) as HTMLButtonElement).disabled).toBe(true);
  expect(pinField(ui).disabled).toBe(true);
  expect(ui.getByText("1:00")).toBeTruthy();
  await waitFor(() => expect(ui.getByText("0:59")).toBeTruthy(), { timeout: 2500 });
});

// SPECSFY: SPEC-0037 AC-008 US-001 FR-004
// SPECSFY: SPEC-0039 FR-006
test("AC-008: the lock of the entry (423) says when it opens and how to open it on the machine", async () => {
  const w = world({ session: false, locked: 900 });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  type(pinField(ui), PIN);

  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("A entrada está travada por excesso de PINs errados. Libera em 15 min.");
  expect(ui.getByText("No terminal da máquina, setupvibe service reset-pin destrava agora.")).toBeTruthy();
  expect(ui.getByText("15:00")).toBeTruthy();
  expect(pinField(ui).disabled).toBe(true);
  expect((ui.getByRole("button", { name: "Entrar" }) as HTMLButtonElement).disabled).toBe(true);
});

// SPECSFY: SPEC-0037 AC-004 US-001 FR-003 NFR-002
// SPECSFY: SPEC-0039 FR-001
test("AC-004: the PIN is one labelled field for the number pad, takes a pasted PIN and sends on the sixth digit", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const field = pinField(ui);
  // One field for a screen reader: the six boxes are drawn for the eye only.
  expect(ui.getAllByLabelText("PIN de 6 dígitos")).toHaveLength(1);
  expect(field.getAttribute("inputmode")).toBe("numeric");
  expect(field.getAttribute("pattern")).toBe("[0-9]*");
  expect(field.getAttribute("autocomplete")).toBe("current-password");
  expect(field.type).toBe("password");
  const boxes = document.querySelectorAll("[data-box]");
  expect(boxes).toHaveLength(6);
  expect(boxes[0]!.closest("[aria-hidden='true']")).not.toBeNull();

  // Five digits: nothing is sent; Backspace takes one back.
  type(field, "48291");
  expect(callsTo(w, "POST", "/api/v1/auth/login")).toHaveLength(0);
  expect(document.querySelectorAll("[data-box] .rounded-full")).toHaveLength(5);
  type(field, "4829");
  expect(document.querySelectorAll("[data-box] .rounded-full")).toHaveLength(4);

  // The show button reveals the digits in the boxes and in the field.
  fireEvent.click(ui.getByRole("button", { name: "Mostrar o PIN" }));
  expect(field.type).toBe("text");
  expect(boxes[0]!.textContent).toBe("4");

  // A PIN pasted with a space and a dash fills the six boxes and sends itself.
  type(field, "");
  field.setSelectionRange(0, 0);
  fireEvent.paste(field, { clipboardData: { getData: () => "482 91-5" } });
  await ui.findByRole("heading", { name: "Painel" });
  expect(callsTo(w, "POST", "/api/v1/auth/login")).toHaveLength(1);
  expect(callsTo(w, "POST", "/api/v1/auth/login")[0]!.body).toEqual({ pin: PIN });
});

// SPECSFY: SPEC-0037 AC-001 US-001 FR-001 FR-002 NFR-001
test("AC-001: the Terminal login screen shows the brand and a fixed terminal hint, never data of the service", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const frame = document.querySelector("[data-auth-frame]") as HTMLElement;
  expect(frame.tagName).toBe("MAIN");
  expect(frame.textContent).toContain("SetupVibe");
  expect(frame.textContent).toContain("setupvibe service reset-pin");
  expect(frame.querySelectorAll("a")).toHaveLength(0);
  // Before the sign-in the page asked only for the session, and shows nothing of the machine.
  expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);
  const text = document.body.textContent ?? "";
  for (const secret of ["vps-01", "linux", "2.0.0", "K7Q2M"]) expect(text).not.toContain(secret);
});

// SPECSFY: SPEC-0037 AC-015 FR-006 NFR-002
test("AC-015: in English the Terminal login screen and the PIN speak English", async () => {
  localStorage.setItem("sv.lang", "en");
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Sign in" });
  expect(ui.getByLabelText("6-digit PIN")).toBeTruthy();
  expect(ui.getByRole("button", { name: "Show the PIN" })).toBeTruthy();
  expect(document.querySelector("[data-auth-tag]")!.textContent).toBe("sign in");
  expect(document.querySelector("[data-auth-foot]")!.textContent).toContain("Forgot the PIN?");
  type(ui.getByLabelText("6-digit PIN"), "111222");
  expect((await ui.findByRole("alert")).textContent).toBe("Wrong PIN.");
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
  fireEvent.click(ui.getAllByRole("link", { name: /Configurações/ }).find((link) => link.getAttribute("href") === "/settings")!);

  await ui.findByRole("heading", { name: "Entrar" });
  expect(`${location.pathname}${location.search}`).toBe("/login");
  expect((history.state as { next?: string } | null)?.next).toBe("/settings");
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
  expect(`${location.pathname}${location.search}`).toBe("/login");
  expect((history.state as { next?: string } | null)?.next).toBe("/doctor");
});

/* Spec 0040: compact entry screens on the shadcn/ui primitives. */

const paste = (field: HTMLElement, text: string) => fireEvent.paste(field, { clipboardData: { getData: () => text } });

// SPECSFY: SPEC-0040 AC-001 US-001 FR-001 FR-002 NFR-001
test("AC-001 (0040): the sign-in has the Terminal frame, six input-otp cells and a 40px primary button", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const frame = document.querySelector("[data-auth-frame]") as HTMLElement;
  expect(frame.className).toContain("term-frame");
  const slots = document.querySelectorAll("[data-slot='input-otp-slot']");
  expect(slots).toHaveLength(6);
  const group = document.querySelector("[data-slot='input-otp-group']") as HTMLElement;
  expect(group.className).toContain("term-cells");
  for (const slot of slots) expect(slot.className).toContain("term-cell");
  expect(ui.getByRole("button", { name: "Entrar" }).className).toContain("h-10");
});

// SPECSFY: SPEC-0040 AC-003 US-001 US-002 FR-001 NFR-001
test("AC-003 (0040): the Terminal screen centres the three-band frame cleanly without extra height", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const screen = document.querySelector("[data-auth-screen]") as HTMLElement;
  expect(screen.className).toContain("term-screen");
  expect(document.querySelector("[data-auth-head]")).not.toBeNull();
  expect(document.querySelector("[data-auth-body]")).not.toBeNull();
  expect(document.querySelector("[data-auth-foot]")).not.toBeNull();
});

// SPECSFY: SPEC-0040 AC-004 US-001 FR-002 NFR-002
test("AC-004 (0040): the PIN is one input-otp field with the number pad and a pasted PIN with a space and a dash sends itself", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const field = pinField(ui);
  expect(ui.getAllByLabelText("PIN de 6 dígitos")).toHaveLength(1);
  expect(field.hasAttribute("data-input-otp")).toBe(true);
  expect(field.getAttribute("inputmode")).toBe("numeric");
  expect(field.getAttribute("pattern")).toBe("[0-9]*");
  expect(field.getAttribute("autocomplete")).toBe("current-password");
  expect(field.getAttribute("maxlength")).toBe("6");
  const slots = document.querySelectorAll("[data-slot='input-otp-slot']");
  expect(slots[0]!.closest("[aria-hidden='true']")).not.toBeNull();

  type(field, "4829");
  expect(document.querySelectorAll("[data-slot='input-otp-slot'] .rounded-full")).toHaveLength(4);
  // Emptied, as a person selecting all before the paste.
  type(field, "");
  field.setSelectionRange(0, 0);
  paste(field, "482 91-5");
  await ui.findByRole("heading", { name: "Painel" });
  expect(callsTo(w, "POST", "/api/v1/auth/login")).toHaveLength(1);
  expect(callsTo(w, "POST", "/api/v1/auth/login")[0]!.body).toEqual({ pin: PIN });
});

// SPECSFY: SPEC-0040 AC-007 US-001 FR-004 NFR-002
test("AC-007 (0040): the Terminal header and footer keep the brand, the help command and nothing of the service", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  expect(document.querySelector("[data-auth-head]")!.textContent).toContain("SetupVibe");
  expect(document.querySelector("[data-auth-foot]")!.textContent).toContain("setupvibe service reset-pin");
  const text = document.body.textContent ?? "";
  for (const secret of ["vps-01", "linux", "2.0.0", "K7Q2M"]) expect(text).not.toContain(secret);
  expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);
});

// SPECSFY: SPEC-0040 AC-011 FR-002 FR-004 NFR-002
test("AC-011 (0040): the input-otp field creates no <style> element, so the style-src 'self' policy stays intact", async () => {
  const before = document.querySelectorAll("style").length;
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  fireEvent.focus(pinField(ui));
  await new Promise((done) => setTimeout(done, 20));
  expect(document.querySelectorAll("style").length).toBe(before);
  const marker = document.getElementById("input-otp-style");
  expect(marker).not.toBeNull();
  expect(marker!.tagName).not.toBe("STYLE");
  const css = await Bun.file(new URL("../src/styles/app.css", import.meta.url)).text();
  expect(css).toContain("[data-input-otp]::selection");
});

/* Spec 0112: Terminal login prompt, hold states, and top notices. */

// SPECSFY: AC-001
test("AC-001 (0112): Terminal prompt submits on the sixth digit and shows refusal as a status line with cleared focused input", async () => {
  const w = world({ session: false });
  const ui = mount("/inventory", w);
  await ui.findByRole("heading", { level: 1, name: "Entrar" });

  const frame = document.querySelector("[data-auth-frame]");
  expect(frame).not.toBeNull();
  const prompt = document.querySelector("[data-term-prompt]");
  expect(prompt).not.toBeNull();
  const statusLine = document.querySelector("[data-term-status]");
  expect(statusLine).not.toBeNull();

  // Wrong PIN shows in the terminal status line, clears the input and restores focus.
  type(pinField(ui), "111222");
  const alert = await ui.findByRole("alert");
  expect(alert.textContent).toBe("PIN incorreto.");
  expect(statusLine!.contains(alert)).toBe(true);
  expect(pinField(ui).value).toBe("");
  await waitFor(() => expect(document.activeElement).toBe(pinField(ui)));

  // Sixth digit of the right PIN submits automatically and returns to the requested route.
  type(pinField(ui), PIN);
  await ui.findByRole("heading", { name: "Inventário" });
  expect(location.pathname).toBe("/inventory");
});

// SPECSFY: AC-002
test("AC-002 (0112): 429 holds input and button with countdown, and 423 shows reset-pin only once", async () => {
  // 429 throttled
  const throttled = world({ session: false, throttle: 45 });
  let ui = mount("/login", throttled);
  await ui.findByRole("heading", { level: 1, name: "Entrar" });
  type(pinField(ui), PIN);

  expect((await ui.findByRole("alert")).textContent).toBe("Muitas tentativas. Tente de novo em 45 s.");
  expect(pinField(ui).disabled).toBe(true);
  expect((ui.getByRole("button", { name: "Entrar" }) as HTMLButtonElement).disabled).toBe(true);
  expect(ui.getByText("0:45")).toBeTruthy();
  reset();

  // 423 locked hides the footer help so reset-pin appears exactly once on screen.
  const locked = world({ session: false, locked: 900 });
  ui = mount("/login", locked);
  await ui.findByRole("heading", { level: 1, name: "Entrar" });
  type(pinField(ui), PIN);

  await ui.findByRole("alert");
  expect(document.querySelector("[data-auth-foot]")).toBeNull();
  const matches = (document.body.textContent ?? "").match(/setupvibe service reset-pin/g) ?? [];
  expect(matches).toHaveLength(1);
});

// SPECSFY: AC-003
test("AC-003 (0112): expired session and insecure HTTP notices appear above the prompt inside the Terminal frame", async () => {
  // Expired session notice appears above the prompt inside the Terminal body.
  const w = world({ dockerEnabled: true });
  let ui = mount("/doctor", w);
  await ui.findByRole("heading", { name: "Doctor" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  w.session = false;
  fireEvent.click(ui.getAllByRole("link", { name: /Configurações/ }).find((link) => link.getAttribute("href") === "/settings")!);

  await ui.findByRole("heading", { level: 1, name: "Entrar" });
  const expiredNotice = await ui.findByRole("status");
  expect(expiredNotice.textContent).toContain("Sua sessão terminou. Entre de novo.");
  const prompt = document.querySelector("[data-term-prompt]")!;
  expect(document.querySelector("[data-auth-body]")!.contains(expiredNotice)).toBe(true);
  expect(expiredNotice.compareDocumentPosition(prompt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  reset();

  // Insecure HTTP notice appears on both /login and /setup inside the Terminal body.
  const previousHref = location.href;
  try {
    (window as any).happyDOM?.setURL?.("http://192.168.1.50:7373/login");
    for (const [path, account] of [
      ["/login", { pin: PIN }],
      ["/setup", undefined],
    ] as const) {
      ui = mount(path, world({ account, session: false }));
      await ui.findByRole("heading", { level: 1 });
      const warning = await ui.findByRole("note");
      expect(warning.textContent).toContain("Esta conexão não é cifrada.");
      expect(document.querySelector("[data-auth-body]")!.contains(warning)).toBe(true);
      reset();
    }
  } finally {
    (window as any).happyDOM?.setURL?.(previousHref);
  }
});
