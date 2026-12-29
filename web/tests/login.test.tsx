/**
 * Sign-in, sign-out and lost session of the web (spec 0033, US-002), by the
 * PIN of spec 0039, on the split screen of spec 0037.
 */
import { afterEach, expect, spyOn, test } from "bun:test";
import { PHOTOS, pickPhoto } from "../src/features/auth/photos/index.ts";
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

// SPECSFY: SPEC-0037 AC-001 US-001 FR-001 FR-002 FR-007 NFR-001
test("AC-001: the split screen shows the brand, a fixed terminal hint and a credited photo, never data of the service", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const panel = document.querySelector("[data-auth-panel]") as HTMLElement;
  expect(panel.tagName).toBe("ASIDE");
  expect(panel.textContent).toContain("SetupVibe");
  expect(panel.textContent).toContain("setupvibe service reset-pin");
  // The photo of the page load, with its credit linked to the author and to Unsplash.
  const photo = panel.querySelector("img.auth-photo") as HTMLImageElement;
  const drawn = PHOTOS.find((item) => item.src === photo.getAttribute("src"));
  expect(drawn).toBeDefined();
  expect(photo.getAttribute("alt")).toBe("");
  // The credit is text, without a link: the page holds no outside address.
  const credits = panel.querySelectorAll("[data-photo-credit]");
  expect(credits.length).toBeGreaterThan(0);
  for (const credit of credits) expect(credit.textContent).toBe(`Foto: ${drawn!.author} no Unsplash`);
  expect(panel.querySelectorAll("a")).toHaveLength(0);
  // Before the sign-in the page asked only for the session, and shows nothing of the machine.
  expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);
  const text = document.body.textContent ?? "";
  for (const secret of ["vps-01", "linux", "2.0.0", "K7Q2M"]) expect(text).not.toContain(secret);
});

// SPECSFY: SPEC-0037 AC-014 FR-007 NFR-003
test("AC-014: each draw picks one of the credited photographs from the web itself", async () => {
  const credits = await Bun.file(new URL("../src/features/auth/photos/CREDITS.md", import.meta.url)).text();
  expect(credits).toContain("https://unsplash.com/license");
  expect(PHOTOS.length).toBeGreaterThanOrEqual(4);
  expect(PHOTOS.length).toBeLessThanOrEqual(6);
  expect(new Set([0, 0.2, 0.4, 0.6, 0.8, 0.999].map((draw) => pickPhoto(draw).src)).size).toBe(PHOTOS.length);
  for (const photo of PHOTOS) {
    expect(photo.src.startsWith("http")).toBe(false);
    expect(photo.src.endsWith(".webp")).toBe(true);
    expect(photo.author.length).toBeGreaterThan(1);
    // Each photograph has its line in CREDITS.md, with profile, page and licence.
    expect(credits).toContain(`| \`${photo.file}\` | ${photo.author} | <https://unsplash.com/@`);
    expect(JSON.stringify(photo)).not.toContain("http");
  }
});

// SPECSFY: SPEC-0037 AC-015 FR-006 NFR-002
test("AC-015: in English the split screen and the PIN speak English", async () => {
  localStorage.setItem("sv.lang", "en");
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Sign in" });
  expect(ui.getByLabelText("6-digit PIN")).toBeTruthy();
  expect(ui.getByRole("button", { name: "Show the PIN" })).toBeTruthy();
  expect(document.querySelector("[data-auth-panel]")!.textContent).toContain("Photo:");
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
test("AC-001 (0040): the compact sign-in has a 25rem column, a 22.8px title, six 44px input-otp boxes and a 40px button", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  const title = await ui.findByRole("heading", { name: "Entrar" });
  expect(title.className).toContain("text-2xl");
  const column = document.querySelector("[data-auth-column]") as HTMLElement;
  expect(column.className).toContain("max-w-[25rem]");
  expect(document.querySelector("main")!.className).toContain("items-center");
  const slots = document.querySelectorAll("[data-slot='input-otp-slot']");
  expect(slots).toHaveLength(6);
  // The six slots share the width of the field: 40 to 52 px each, equal gaps (review of spec 0040).
  const group = document.querySelector("[data-slot='input-otp-group']") as HTMLElement;
  expect(group.className).toContain("w-full");
  expect(group.className).toContain("justify-between");
  for (const slot of slots) {
    for (const token of ["flex-1", "min-w-10", "max-w-13", "aspect-square"]) expect(slot.className).toContain(token);
    expect(slot.className).not.toContain("size-10");
  }
  expect(ui.getByRole("button", { name: "Entrar" }).className).toContain("h-10");
});

// SPECSFY: SPEC-0040 AC-003 US-001 US-002 FR-001 NFR-001
test("AC-003 (0040): the split grid gives the panel 2 of 5 fractions and nothing reserves height beyond the form", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const grid = document.querySelector("main")!.parentElement as HTMLElement;
  expect(grid.className).toContain("lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]");
  expect(grid.className).toContain("min-h-dvh");
  // The column is centred on both axes and the page keeps small, fixed gutters.
  const main = document.querySelector("main") as HTMLElement;
  expect(main.className).toContain("justify-center");
  expect(main.className).not.toMatch(/lg:py-12|py-8/);
  // The card holds the form from 60rem on, with 24px of padding.
  const card = document.querySelector("[data-slot='card']") as HTMLElement;
  expect(card.className).toContain("lg:p-6");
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
test("AC-007 (0040): the brand panel keeps the mark, one short sentence, the terminal and the credit, and nothing of the service", async () => {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  const panel = document.querySelector("[data-auth-panel]") as HTMLElement;
  const lead = panel.querySelector("[data-brand-lead]") as HTMLElement;
  expect(lead.textContent!.length).toBeLessThanOrEqual(60);
  expect(panel.querySelector("pre")!.textContent).toContain("setupvibe service reset-pin");
  expect(panel.querySelectorAll("[data-photo-credit]").length).toBeGreaterThan(0);
  // The mark, the sentence, the terminal and the credit: no other block takes room in the panel.
  expect(panel.querySelectorAll("figcaption")).toHaveLength(0);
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
