/**
 * No secret stays in the browser (spec 0033, NFR-001): the password, the API
 * key and the MCP URL are looked for in the page, the storages, the console
 * and the WebSocket after a whole visit.
 */
import { afterEach, expect, spyOn, test } from "bun:test";
import { API_KEY, browserLeftovers, FakeSocket, fireEvent, MCP_URL, mount, PASSWORD, PIN, reset, SETUP_CODE, waitFor, within, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

// SPECSFY: SPEC-0033 AC-003 AC-015 AC-018 AC-020 US-001 US-005 FR-001 FR-002 FR-012 NFR-001
// SPECSFY: SPEC-0039 FR-001
test("NFR-001: a visit that creates the account and both secrets leaves none of them behind", async () => {
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((level) => spyOn(console, level));
  const w = world({ account: undefined, session: false });
  const ui = mount("/", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  fireEvent.click(ui.getByRole("switch", { name: "Habilitar a API" }));
  fireEvent.click(ui.getByRole("button", { name: "Criar conta" }));
  await ui.findByRole("heading", { name: "Painel" });

  const nav = within(ui.getByRole("navigation", { name: "Módulos" }));
  fireEvent.click(await nav.findByRole("link", { name: /Configurações/ }));
  // The secrets have their view in the submenu of Settings since spec 0046.
  fireEvent.click(await within(await waitFor(() => document.querySelector("aside [data-sub='settings']") as HTMLElement)).findByRole("link", { name: "Segredos" }));
  const secrets = within(await ui.findByRole("region", { name: "Segredos" }));
  fireEvent.click(await secrets.findByRole("button", { name: "Gerar chave" }));
  fireEvent.click(within(await ui.findByRole("dialog", { name: "Chave da API gerada" })).getByRole("button", { name: "Já guardei" }));
  fireEvent.click(await secrets.findByRole("button", { name: "Gerar URL" }));
  fireEvent.click(within(await ui.findByRole("dialog", { name: "URL do MCP gerada" })).getByRole("button", { name: "Já guardei" }));
  await waitFor(() => expect(ui.queryByRole("dialog")).toBeNull());

  const printed = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
  const sockets = JSON.stringify(FakeSocket.instances.flatMap((socket) => [socket.url, ...socket.sent]));
  const everything = `${browserLeftovers()}\n${printed}\n${sockets}\n${location.href}`;
  for (const secret of [PIN, PASSWORD, SETUP_CODE, API_KEY, MCP_URL, MCP_URL.split("/").at(-1)!]) expect(everything).not.toContain(secret);
  // The browser keeps the theme and the language, nothing else.
  for (let i = 0; i < localStorage.length; i++) expect(["sv.theme", "sv.lang", "sv.groups"]).toContain(localStorage.key(i)!);
  expect(sessionStorage.length).toBe(0);
  for (const spy of spies) spy.mockRestore();
});
