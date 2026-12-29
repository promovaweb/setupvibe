/** Tailscale of the web as a manager (spec 0049): Services, Funnel, Settings, the session and the states. */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { tailscale, tailscalePrefs } from "./fixtures.ts";

afterEach(reset);

const HOST = "vps-01.tail1234.ts.net";
const ops = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations");

// SPECSFY: SPEC-0049 AC-023 US-001 FR-012 FR-009 NFR-003
test("AC-023 a web publica e remove serviços pela visão Serviços", async () => {
  const w = world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() });
  w.ops.steps = [{ id: "tailscale", description: "Publish http://127.0.0.1:3000 at https://vps-01.tail1234.ts.net/app" }];
  const ui = mount("/tailscale/services", w);
  await ui.findByRole("heading", { level: 1, name: "Tailscale" });
  within(await ui.findByRole("region", { name: "Resumo de Serviços" })).getByText("1");
  const grid = within(await ui.findByRole("grid", { name: "Serviços" }));
  const headers = grid.getAllByRole("columnheader");
  expect(headers.length).toBeLessThanOrEqual(6);
  grid.getByRole("columnheader", { name: /ID/ });
  fireEvent.click(ui.getByRole("button", { name: "Publicar serviço" }));
  const form = within(await ui.findByRole("dialog", { name: "Publicar serviço" }));
  for (const label of ["Porta local", "Caminho", "Protocolo", "Porta na tailnet"]) {
    const field = form.getByLabelText(label);
    expect(field.getAttribute("aria-describedby"), label).toBeTruthy();
  }
  fireEvent.change(form.getByLabelText("Porta local"), { target: { value: "3000" } });
  fireEvent.change(form.getByLabelText("Caminho"), { target: { value: "/app" } });
  fireEvent.click(form.getByRole("button", { name: "Publicar" }));
  await ui.findByRole("dialog", { name: /Publicar serviço/ });
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "serve", "add"], args: [], options: { port: "3000", path: "/app" }, dry_run: true }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

  // Open the dedicated service page (spec 0111) and verify facts + Remove action.
  fireEvent.click(grid.getByRole("link", { name: `https://${HOST}` }));
  await ui.findByRole("heading", { level: 1, name: `https://${HOST}` });
  const detail = within(await ui.findByRole("region", { name: "Detalhes do serviço" }));
  detail.getByText("http://127.0.0.1:7373");
  detail.getByText("Funnel");

  w.calls.length = 0;
  fireEvent.click(ui.getByRole("button", { name: "Remover" }));
  await ui.findByRole("alertdialog");
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "serve", "remove"], args: [], options: { path: "/" }, dry_run: true }));
});

// SPECSFY: SPEC-0049 AC-024 US-002 FR-012 NFR-001
test("AC-024 a web liga o Funnel só com a confirmação que nomeia a URL e a porta", async () => {
  const w = world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() });
  w.ops.steps = [{ id: "tailscale", description: "Open https://vps-01.tail1234.ts.net to the internet" }];
  const ui = mount("/tailscale/funnel", w);
  const listener = within(await ui.findByRole("region", { name: `https://${HOST}` }));
  fireEvent.click(listener.getByRole("button", { name: "Abrir na internet" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: /Abrir na internet/ }));
  dialog.getByText(new RegExp(`https://${HOST.replace(/\./g, "\\.")}.*443|443.*https://${HOST.replace(/\./g, "\\.")}`));
  dialog.getAllByText(/internet/);
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "funnel", "on"], args: [], options: { listen: "443", "confirm-public": true }, dry_run: true }));

  reset();
  const off = tailscale();
  off.funnel = { ...off.funnel!, available: false };
  const ui2 = mount("/tailscale/funnel", world({ tailscale: off, tailscalePrefs: tailscalePrefs() }));
  await ui2.findByText(/Funnel não está habilitado na tailnet/);
  expect(ui2.queryByRole("button", { name: "Abrir na internet" })).toBeNull();
});

// SPECSFY: SPEC-0049 AC-025 US-003 FR-012 FR-004 FR-005
test("AC-025 a web muda configurações com Switch e o diálogo de operação", async () => {
  const w = world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() });
  w.ops.steps = [{ id: "tailscale", description: "accept-routes: off → on" }];
  const ui = mount("/tailscale/settings", w);
  const accept = await ui.findByRole("switch", { name: "Aceitar rotas" });
  expect(accept.getAttribute("aria-checked")).toBe("false");
  expect(accept.getAttribute("aria-describedby")).toBeTruthy();
  expect(ui.getAllByRole("switch").length).toBeGreaterThanOrEqual(6);
  expect(document.querySelector('main input[type="checkbox"]')).toBeNull();
  fireEvent.click(accept);
  await ui.findByRole("dialog", { name: /Aceitar rotas/ });
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "set"], args: [], options: { "accept-routes": "on" }, dry_run: true }));
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

  w.calls.length = 0;
  fireEvent.change(await ui.findByLabelText("Exit node"), { target: { value: "relay-01" } });
  fireEvent.click(ui.getByRole("button", { name: "Usar exit node" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: /exit node/i }));
  dialog.getAllByText(/internet/);
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "set"], args: [], options: { "exit-node": "relay-01", "confirm-sensitive": true }, dry_run: true }));
});

// SPECSFY: SPEC-0049 AC-026 US-004 FR-012 FR-006 NFR-004
test("AC-026 sair e desconectar pela web avisam e não travam a página", async () => {
  const status = tailscale();
  status.self!.ips = [location.hostname, ...status.self!.ips];
  const w = world({ tailscale: status, tailscalePrefs: tailscalePrefs() });
  w.ops.steps = [{ id: "tailscale", description: "Disconnect from the tailnet in 5 s" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { scheduled: true, after: 5 } } };
  const ui = mount("/tailscale", w);
  fireEvent.click(await ui.findByRole("button", { name: "Desconectar" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: /Desconectar/ }));
  dialog.getByText(/aberta pela tailnet/);
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "down"], args: [], options: { "confirm-disconnect": true, after: "5" }, dry_run: true }));
  fireEvent.click(await dialog.findByRole("button", { name: "Confirmar" }));
  await dialog.findByRole("status", {}, { timeout: 3000 });
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await ui.findByText(/conexão com a tailnet vai cair/);
});

// SPECSFY: SPEC-0049 AC-027 US-005 FR-012 NFR-003
test("AC-027 a web mostra os estados do Tailscale com o próximo passo", async () => {
  const stopped = { ...tailscale(), state: "Stopped" };
  const ui = mount("/tailscale", world({ tailscale: stopped, tailscalePrefs: tailscalePrefs() }));
  await ui.findByRole("button", { name: "Conectar" });
  reset();

  const loggedOut = { ...tailscale(), state: "NeedsLogin", peers: [], self: undefined };
  const ui2 = mount("/tailscale", world({ edition: "server", tailscale: loggedOut, tailscalePrefs: tailscalePrefs() }));
  await ui2.findByRole("button", { name: "Entrar na tailnet" });
  reset();

  const empty = { ...tailscale(), services: [], serve: [] };
  const ui3 = mount("/tailscale/services", world({ tailscale: empty, tailscalePrefs: tailscalePrefs() }));
  await ui3.findByText("Nenhum serviço publicado");
  expect(ui3.getAllByRole("button", { name: "Publicar serviço" }).length).toBeGreaterThan(0);
  reset();

  const ui4 = mount("/tailscale/settings", world({ tailscale: tailscale(), tailscalePrefs: { ...tailscalePrefs(), sudoRequired: true } }));
  await ui4.findByText(/tailscale set --operator/);
});
