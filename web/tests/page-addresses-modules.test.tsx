/**
 * Clean module paths and full-page details (spec 0111, Lote U1):
 * - AC-004: Inventory tabs and categories have paths; ToolPage returns to its
 *   origin list via `history.state` with no `?from=`.
 * - AC-005: Logs run, QEMU VM, Tailscale peer & service, Doctor tab and Users
 *   tab have their own paths/full pages; unknown items explain and link back.
 */
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, doctor, inventory, itemInfo, logs, qemu, tailscale, tailscalePrefs, users } from "./modules/fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0111 AC-004 US-001 FR-002 FR-003 NFR-002
test("AC-004: Inventory tabs and categories use paths and ToolPage returns to the origin list via history.state", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), itemInfo: { jq: itemInfo("jq") } });
  const ui = mount("/inventory", w);
  fireEvent.click(await ui.findByRole("tab", { name: /Instalados/ }));
  await waitFor(() => {
    expect(location.pathname).toBe("/inventory/list/installed");
    expect(location.search).toBe("");
  });

  // Select a category while on /inventory/list/installed -> preserves status filter!
  fireEvent.change(await ui.findByLabelText("Categorias"), { target: { value: "devops" } });
  await waitFor(() => {
    expect(location.pathname).toBe("/inventory/category/devops/installed");
    expect(location.search).toBe("");
  });
  expect(ui.getByRole("tab", { name: /^Instalados/ }).getAttribute("aria-selected")).toBe("true");

  // Open a tool from /inventory/list/actionable -> URL has no ?from= and Back returns to /inventory/list/actionable.
  reset();
  const w2 = world({ inventory: inventory(), bundles: bundles(), itemInfo: { jq: itemInfo("jq") } });
  const ui2 = mount("/inventory/list/actionable", w2);
  const jqLink = await ui2.findByRole("link", { name: "Jq" });
  expect(jqLink.getAttribute("href")).toBe("/inventory/jq");
  fireEvent.click(jqLink);
  await ui2.findByRole("heading", { level: 1, name: "Jq" });
  expect(location.pathname).toBe("/inventory/jq");
  expect(location.search).toBe("");
  expect(ui2.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/inventory/list/actionable");
});

// SPECSFY: SPEC-0111 AC-005 US-001 US-002 FR-002 FR-003 NFR-002
test("AC-005: Users check, Doctor ok and Logs run use dedicated paths and handle missing runs", async () => {
  const uiUsers = mount("/users", world({ users: users() }));
  fireEvent.click(await uiUsers.findByRole("tab", { name: /Conferência/ }));
  await waitFor(() => {
    expect(location.pathname).toBe("/users/check");
    expect(location.search).toBe("");
  });

  reset();
  const uiDoctor = mount("/doctor", world({ doctor: doctor() }));
  fireEvent.click(await uiDoctor.findByRole("tab", { name: /Em ordem/ }));
  await waitFor(() => {
    expect(location.pathname).toBe("/doctor/ok");
    expect(location.search).toBe("");
  });

  reset();
  const logData = logs();
  const uiLogs = mount("/logs", world({ logs: logData }));
  const runGrid = within(await uiLogs.findByRole("grid", { name: "Execuções" }));
  expect(uiLogs.queryByRole("grid", { name: "Eventos" })).toBeNull();
  const target = logData.runs[3]!;
  fireEvent.click(runGrid.getAllByRole("link")[3]!);
  await waitFor(() => {
    expect(location.pathname).toBe(`/logs/${encodeURIComponent(target)}`);
    expect(location.search).toBe("");
  });
  // Full-page run detail: no runs list beside it, events grid in full width, j/k navigate.
  expect(uiLogs.queryByRole("grid", { name: "Execuções" })).toBeNull();
  await uiLogs.findByRole("grid", { name: "Eventos" });
  expect(uiLogs.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/logs");
  fireEvent.keyDown(window, { key: "j" });
  await waitFor(() => expect(location.pathname).toBe(`/logs/${encodeURIComponent(logData.runs[4]!)}`));
  fireEvent.keyDown(window, { key: "k" });
  await waitFor(() => expect(location.pathname).toBe(`/logs/${encodeURIComponent(logData.runs[3]!)}`));

  // Missing run (including stray %) explains and links back to /logs without throwing.
  reset();
  const uiMissingLog = mount("/logs/nao-existe%2.log", world({ logs: logData }));
  await uiMissingLog.findByText("Execução não encontrada");
  expect(uiMissingLog.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/logs");
});

// SPECSFY: SPEC-0111 AC-005 US-001 US-002 FR-002 FR-003 NFR-002
test("AC-005: QEMU host tab and full-page VM detail use paths and handle missing VMs", async () => {
  const ui = mount("/qemu", world({ edition: "omarchy", qemu: qemu() }));
  fireEvent.click(await ui.findByRole("tab", { name: /Host/ }));
  await waitFor(() => {
    expect(location.pathname).toBe("/qemu/host");
    expect(location.search).toBe("");
  });

  fireEvent.click(await ui.findByRole("tab", { name: /Máquinas virtuais/ }));
  await waitFor(() => expect(location.pathname).toBe("/qemu"));
  const grid = within(await ui.findByRole("grid", { name: "Máquinas virtuais" }));
  fireEvent.click(grid.getByRole("link", { name: "dev" }));
  await ui.findByRole("heading", { level: 1, name: "dev" });
  expect(location.pathname).toBe("/qemu/vms/dev");
  expect(location.search).toBe("");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/qemu");
  const vmPanel = within(await ui.findByRole("region", { name: "Detalhes da máquina virtual" }));
  for (const text of ["Remote preparada", "debian-13.1.0-amd64-netinst", "/home/luiz/.setupvibe/qemu/dev/disk.qcow2", "31337", "2222"]) {
    vmPanel.getByText(text);
  }

  // Missing VM (including stray %) explains and links back to /qemu without throwing.
  reset();
  const uiMissing = mount("/qemu/vms/nao-existe%2", world({ edition: "omarchy", qemu: qemu() }));
  await uiMissing.findByText("Máquina virtual não encontrada");
  expect(uiMissing.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/qemu");
});

// SPECSFY: SPEC-0111 AC-005 US-001 US-002 FR-002 FR-003 NFR-002
test("AC-005: Tailscale peer and service open as full pages, encode special characters and handle missing items", async () => {
  const ui = mount("/tailscale/peers", world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() }));
  const peerGrid = within(await ui.findByRole("grid", { name: "Máquinas" }));
  fireEvent.click(peerGrid.getByRole("link", { name: "notebook" }));
  await ui.findByRole("heading", { level: 1, name: "notebook" });
  expect(location.pathname).toBe("/tailscale/peers/notebook");
  expect(location.search).toBe("");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/tailscale/peers");
  const peerPanel = within(await ui.findByRole("region", { name: "Detalhes da máquina" }));
  for (const text of ["100.64.0.2", "luiz@example.com", "203.0.113.7:41641"]) peerPanel.getByText(text);
  // Sidebar keeps Tailscale -> Máquinas active.
  const peerSub = document.querySelector("aside [data-sub='tailscale'] [aria-current='page']");
  expect(peerSub?.getAttribute("href")).toBe("/tailscale/peers");

  // Service id contains `:` and `/` (https:443/) — encoded cleanly and opened directly.
  reset();
  const encoded = encodeURIComponent("https:443/");
  const uiSvc = mount(`/tailscale/services/${encoded}`, world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() }));
  await uiSvc.findByRole("heading", { level: 1, name: "https://vps-01.tail1234.ts.net" });
  expect(location.pathname).toBe(`/tailscale/services/${encoded}`);
  expect(location.search).toBe("");
  expect(uiSvc.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/tailscale/services");
  uiSvc.getByText("http://127.0.0.1:7373");
  const svcSub = document.querySelector("aside [data-sub='tailscale'] [aria-current='page']");
  expect(svcSub?.getAttribute("href")).toBe("/tailscale/services");

  // Missing peer and missing service explain and link back.
  reset();
  const uiMissingPeer = mount("/tailscale/peers/nao-existe", world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() }));
  await uiMissingPeer.findByText("Máquina não encontrada");
  expect(uiMissingPeer.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/tailscale/peers");

  reset();
  const uiMissingSvc = mount("/tailscale/services/https%3A9999%2Fnada", world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs() }));
  await uiMissingSvc.findByText("Serviço não encontrado");
  expect(uiMissingSvc.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/tailscale/services");
});
