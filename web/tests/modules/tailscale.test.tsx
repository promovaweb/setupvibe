/** Tailscale of the web: this machine, the tailnet, the network check and the login (spec 0034, US-005). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { netcheck, tailscale } from "./fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0034 AC-013 US-005 FR-007 NFR-002
test("AC-013: a connected client shows this machine, what it serves, the warnings and the machines", async () => {
  const { REFRESH_MS } = await import("../../src/modules/tailscale/TailscalePage.tsx");
  // Same pace as the TUI.
  expect(REFRESH_MS).toBe(15_000);
  const ui = mount("/tailscale", world({ tailscale: tailscale() }));
  const self = within(await ui.findByRole("region", { name: "Esta máquina" }));
  for (const text of ["vps-01", "vps-01.tail1234.ts.net", "100.64.0.1", "example.com", "1.80.2", "tag:server", "10.0.0.0/24", "funnel, ssh"]) expect(self.getAllByText(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).length).toBeGreaterThan(0);
  // MagicDNS, key expiry and exit node are named; the state is said once, by the strip of the view (spec 0045, FR-006; spec 0046).
  for (const label of ["MagicDNS", "Chave expira", "Exit node"]) self.getByText(label);
  expect(within(document.querySelector("main") as HTMLElement).getAllByText("conectado").length).toBe(1);
  within(ui.getByRole("region", { name: "Resumo de Esta máquina" })).getByText("conectado");
  within(ui.getByRole("region", { name: "Serviços" })).getByText(/127\.0\.0\.1:7373 \(Funnel\)/);
  // The warnings live in the Diagnosis view and the machines in their own view since spec 0046.
  const sub = () => within(document.querySelector("aside [data-sub='tailscale']") as HTMLElement);
  fireEvent.click(sub().getByRole("link", { name: "Diagnóstico" }));
  within(await ui.findByRole("region", { name: "Avisos" })).getByText("Tailscale SSH is not enabled");
  fireEvent.click(sub().getByRole("link", { name: "Máquinas" }));

  const grid = within(await ui.findByRole("grid", { name: "Máquinas" }));
  for (const name of ["Nome", "Sistema", "IP", "Conexão", "Último contato"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  const rows = grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.length).toBe(3);
  within(rows[0]!).getByText("direta");
  within(rows[1]!).getByText(/relay/);
  within(rows[2]!).getByText("offline");

  fireEvent.click(within(rows[0]!).getByRole("link", { name: "notebook" }));
  await ui.findByRole("heading", { level: 1, name: "notebook" });
  const detail = within(await ui.findByRole("region", { name: "Detalhes da máquina" }));
  for (const text of ["100.64.0.2", "luiz@example.com", "203.0.113.7:41641"]) detail.getByText(text);
  detail.getByText("Tráfego");
  detail.getByText("Chave expira");
  expect(location.pathname).toBe("/tailscale/peers/notebook");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0034 AC-014 US-005 FR-007
test("AC-014: the network check reads the route and shows each reading and the latency per relay", async () => {
  const w = world({ tailscale: tailscale(), netcheck: netcheck() });
  const ui = mount("/tailscale", w);
  fireEvent.click(await ui.findByRole("button", { name: "Testar rede" }));
  const panel = within(await ui.findByRole("region", { name: "Teste de rede" }));
  for (const label of ["UDP", "IPv4", "IPv6", "UPnP", "NAT-PMP", "PCP", "NAT difícil", "Portal cativo"]) await panel.findByText(label);
  panel.getByText("sao");
  panel.getByText("12 ms");
  panel.getByText("118 ms");
  expect(callsTo(w, "GET", "/api/v1/tailscale/netcheck").length).toBe(1);
});

// SPECSFY: SPEC-0034 AC-015 US-005 FR-007
test("AC-015: without the client the module offers the plan that installs it", async () => {
  const w = world({ tailscale: { installed: false, state: "", version: "", health: [], peers: [], serve: [] } });
  w.ops.steps = [{ id: "tailscale", description: "Install tailscale" }];
  const ui = mount("/tailscale", w);
  await ui.findByText(/Tailscale não está instalado/);
  fireEvent.click(ui.getByRole("button", { name: "Instalar" }));
  await ui.findByRole("dialog", { name: "Instalar tailscale" });
  expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["install"], args: ["tailscale"], options: {}, dry_run: true });
});

// SPECSFY: SPEC-0034 AC-015 US-005 FR-007
test("AC-015: on the remote edition the login shows the URL and a QR code drawn in the browser", async () => {
  const needsLogin = { installed: true, state: "NeedsLogin", version: "1.80.2", health: [], peers: [], serve: [] };
  const w = world({ edition: "remote", tailscale: needsLogin });
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { auth_url: "https://login.tailscale.com/a/1a2b3c4d5e" } } };
  const ui = mount("/tailscale", w);
  fireEvent.click(await ui.findByRole("button", { name: "Entrar na tailnet" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Entrar na tailnet" }));
  await waitFor(() => expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["tailscale", "login"], args: [], options: { "url-only": true }, dry_run: true }));
  fireEvent.click(await dialog.findByRole("button", { name: "Confirmar" }));
  await dialog.findByRole("status", {}, { timeout: 3000 });
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  const login = within(await ui.findByRole("region", { name: "Entrar na tailnet" }));
  login.getByText("https://login.tailscale.com/a/1a2b3c4d5e");
  expect(login.getByRole("img", { name: "Código QR do endereço de login" }).querySelectorAll("rect, path").length).toBeGreaterThan(0);

  // The other editions leave the login to the terminal, as the TUI does.
  // SPEC-0049 DEC-001: Server, Linux and Omarchy manage Tailscale too; macOS still leaves the login to the terminal.
  reset();
  const other = mount("/tailscale", world({ edition: "macos", tailscale: needsLogin }));
  await other.findByRole("region", { name: "Esta máquina" });
  expect(other.queryByRole("button", { name: "Entrar na tailnet" })).toBeNull();
});
