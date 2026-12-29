/** Shell of the web: sidebar, top bar, shortcuts, theme and language (spec 0033, US-003). */
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FakeSocket, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { shortcutFor } from "../src/lib/shortcuts.ts";

afterEach(reset);

// SPECSFY: SPEC-0033 AC-007 US-003 FR-005 FR-006 NFR-003 NFR-004
test.each([
  ["server", true, "Painel, Sistema, Inventário, Usuários, Tailscale, Docker, Doctor, Logs, Proxmox, Ansible, Máquinas, Configurações, API, Sobre"],
  ["omarchy", false, "Painel, Sistema, Inventário, Usuários, Tailscale, Docker, Doctor, Logs, QEMU, Proxmox, Ansible, Máquinas, Configurações, API, Sobre"],
])("AC-007: the sidebar of %s has the modules of the edition with the keys of the TUI", async (edition, docker, expected) => {
  const ui = mount("/", world({ edition, dockerEnabled: docker }));
  const nav = within(await ui.findByRole("navigation", { name: "Módulos" }));
  await nav.findByRole("link", { name: /Inventário/ });
  // System, Docker and Tailscale are the heads of their own groups; every other module is a link.
  const own = (name: string) => nav.getByRole("button", { name: new RegExp(`^${name}`) });
  const links = [...document.querySelectorAll<HTMLElement>("aside [data-side-group] a, aside [data-side-group=machine] > button, aside [data-side-group=docker] > button, aside [data-side-group=tailscale] > button")].filter((link) => !link.closest("[data-sub]"));
  expect(links.map((link) => link.querySelector("[data-label]")!.textContent).join(", ")).toBe(expected);
  // Icon, label and key on every item; the active one is announced.
  for (const link of links) {
    expect(link.querySelector("svg")).not.toBeNull();
    // The API item of spec 0050 (DEC-001) has no key; every other item has one.
    // Since spec 0090 Omarchy has eleven items for ten digits: the newest one, Proxmox, stays without.
    // Machines (spec 0118) never takes a digit.
    // Since spec 0109 Ansible comes after all of them, and only takes a digit when one is left.
    if (link.getAttribute("href") === "/api-docs" || link.getAttribute("href") === "/ansible" || link.getAttribute("href") === "/machines" || (edition === "omarchy" && link.getAttribute("href") === "/proxmox")) expect(link.querySelector("kbd")).toBeNull();
    else expect(link.querySelector("kbd")!.textContent).toMatch(/^([0-9]|Esc)$/);
  }
  expect(links.slice(1, 7).map((link) => link.querySelector("kbd")?.textContent)).toEqual(["6", "1", "2", "5", "9", "3"]);
  expect(nav.getAllByRole("link", { name: /^Painel/ })[0]!.getAttribute("aria-current")).toBe("page");
  expect(own("Docker").textContent!.includes("desabilitado")).toBe(!docker);

  const banner = within(ui.getByRole("banner"));
  await banner.findByText("vps-01");
  banner.getByText(edition);
  await banner.findByText("Ao vivo");
});

// SPECSFY: SPEC-0033 AC-007 US-003 FR-005 NFR-004
test("AC-007: under 60rem the sidebar is a panel opened by the Menu button", async () => {
  const ui = mount("/", world());
  const menu = await ui.findByRole("button", { name: "Menu" });
  expect(menu.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(menu);
  const sheet = within(await ui.findByRole("dialog", { name: "Módulos" }));
  fireEvent.click(await sheet.findByRole("link", { name: /Doctor/ }));
  await ui.findByRole("heading", { name: "Doctor" });
  expect(ui.queryByRole("dialog", { name: "Módulos" })).toBeNull();
  // The page never scrolls sideways and the fixed sidebar only exists from 60rem up.
  const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
  expect(css).toMatch(/html,\s*body\s*\{[^}]*overflow-x:\s*clip/);
  expect(css).toContain("60rem");
});

// SPECSFY: SPEC-0033 AC-008 US-003 FR-005 FR-006 NFR-003 NFR-004
test("AC-008: number keys open modules, ? opens the help and Esc closes it and returns to the dashboard", async () => {
  const ui = mount("/", world());
  await ui.findByRole("heading", { name: "Painel" });
  const nav = within(ui.getByRole("navigation", { name: "Módulos" }));
  await nav.findByRole("link", { name: /Doctor/ });

  fireEvent.keyDown(document.body, { key: "3" });
  await ui.findByRole("heading", { name: "Doctor" });
  expect(location.pathname).toBe("/doctor");

  fireEvent.keyDown(document.body, { key: "?" });
  const help = await ui.findByRole("dialog", { name: "Atalhos de teclado" });
  const headings = within(help).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(headings).toEqual(["Neste módulo", "Em qualquer tela"]);

  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Atalhos de teclado" })).toBeNull());
  expect(location.pathname).toBe("/doctor");
  fireEvent.keyDown(document.body, { key: "Escape" });
  await ui.findByRole("heading", { name: "Painel" });
  expect(location.pathname).toBe("/");
});

// SPECSFY: SPEC-0033 AC-008 US-003 FR-005 NFR-003
test("AC-008: keys typed in a text field belong to the field", () => {
  const input = document.createElement("input");
  input.type = "text";
  expect(shortcutFor({ key: "3", ctrlKey: false, metaKey: false, altKey: false, target: input })).toBeUndefined();
  expect(shortcutFor({ key: "?", ctrlKey: false, metaKey: false, altKey: false, target: input })).toBeUndefined();
  expect(shortcutFor({ key: "3", ctrlKey: false, metaKey: false, altKey: false, target: document.body })).toEqual({ type: "module", number: 3 });
  expect(shortcutFor({ key: "3", ctrlKey: true, metaKey: false, altKey: false, target: document.body })).toBeUndefined();
});

// SPECSFY: SPEC-0033 AC-009 US-003 FR-005 FR-006 NFR-003 NFR-004
test("AC-009: theme and language start from the machine, change without a reload and stay in this browser", async () => {
  const w = world({ tui: { language: "pt-BR", theme: "night" } });
  const ui = mount("/", w);
  await ui.findByRole("heading", { name: "Painel" });
  await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("dark"));
  expect(document.documentElement.lang).toBe("pt-BR");

  fireEvent.click(ui.getByRole("button", { name: "EN" }));
  await ui.findByRole("heading", { name: "Dashboard" });
  const nav = within(ui.getByRole("navigation", { name: "Modules" }));
  nav.getByRole("link", { name: /Inventory/ });
  expect(nav.getAllByRole("link", { name: /Settings/ }).some((link) => link.getAttribute("href") === "/settings")).toBe(true);
  // The theme is a group of three radios with an icon each (spec 0044, DEC-007).
  fireEvent.click(within(ui.getByRole("radiogroup", { name: "Theme" })).getByRole("radio", { name: "Light" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(localStorage.getItem("sv.lang")).toBe("en");
  expect(localStorage.getItem("sv.theme")).toBe("light");
  // Nothing else is kept in the browser and the TUI settings are not written.
  expect(localStorage.length).toBe(2);
  expect(w.calls.filter((call) => call.method !== "GET")).toHaveLength(0);
  expect(FakeSocket.instances.length).toBe(1);
});

// SPECSFY: SPEC-0033 AC-009 US-003 FR-006 NFR-003
test("AC-009: the light and dark tokens keep 4.5:1 between text and background", () => {
  const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };
  const block = (selector: RegExp) => css.match(selector)?.[1] ?? "";
  const token = (source: string, name: string) => source.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
  // Spec 0047 (DEC-002): the dark mode is the @theme block; the light block overrides it by data-theme.
  const dark = block(/@theme\s*\{([^}]*)\}/);
  const light = block(/:root\[data-theme="light"\]\s*\{([^}]*)\}/) + dark;
  for (const mode of [light, dark]) {
    for (const ink of ["color-ink", "color-ink-2", "color-accent"]) {
      for (const paper of ["color-paper", "color-paper-2"]) expect(contrast(token(mode, ink), token(mode, paper))).toBeGreaterThanOrEqual(4.5);
    }
  }
});

// SPECSFY: SPEC-0039 AC-030 US-002 FR-003 NFR-001
test("AC-030: the account menu is labelled Conta and shows no username, even if an old service sends one", async () => {
  const w = world();
  const ui = mount("/", w);
  // A service from before spec 0039 would still send the username: the top bar ignores it.
  const fake = (globalThis as any).fetch;
  (globalThis as any).fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const answer: Response = await fake(input, init);
    if (new URL(String(input), location.origin).pathname !== "/api/v1/auth/session") return answer;
    const body = await answer.json();
    return new Response(JSON.stringify({ ...body, data: { ...body.data, username: "luiz" } }), { status: answer.status, headers: { "Content-Type": "application/json" } });
  };
  const banner = within(await ui.findByRole("banner"));
  const account = await banner.findByRole("button", { name: "Conta" });
  expect(account.textContent).toContain("Conta");
  expect(banner.queryByText("luiz")).toBeNull();
  fireEvent.click(account);
  expect(await ui.findByRole("menuitem", { name: "Sair" })).toBeTruthy();
  expect(document.body.textContent).not.toContain("luiz");
});
