/**
 * The simple Proxmox screens on the web (spec 0121, lote PE2): one state per
 * server read from the permissions of its token, one card per server, the
 * VMs right under it, the fix of a token without permission first of all,
 * "Esta máquina" with its name typed before a shutdown, "Continuar" on a
 * paused guest and the five groups of the page of a server, each at an
 * address that already worked.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { proxmox, proxmoxConnection } from "./fixtures.ts";
import type { ProxmoxConnection } from "../../src/lib/types.ts";

afterEach(() => reset());

const GIB = 1024 ** 3;
const ONE_NODE = proxmoxConnection().nodes.slice(0, 1);
const linux = (overrides: Partial<World> = {}) => world({ edition: "linux", ...overrides });
const full = { checked: true, tokenId: "root@pam!setupvibe", user: "root@pam", privsep: false, canSeeGuests: true, canSeeNodes: true, canSeeStorage: true, canCreate: true, canPower: true, missing: [], userMissing: false };
const single = (extra: Partial<ProxmoxConnection> = {}) =>
  proxmoxConnection({
    nodes: ONE_NODE,
    state: "connected",
    access: full,
    tls: { verify: true, validCertificate: null },
    guests: proxmoxConnection().guests.filter((g) => g.node === "pve1").map((g) => ({ ...g, thisMachine: g.vmid === 100, mac: g.vmid === 100 ? "bc:24:11:aa:bb:01" : null })),
    ...extra,
  });
const operations = (w: World) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body as { command: string[]; options?: Record<string, unknown> });

// SPECSFY: SPEC-0121 US-001 FR-001 FR-002 FR-003 NFR-001 AC-001
test("AC-001: a server of one node is one card, with no summary band nor block of nodes, and the VMs right under it", async () => {
  const ui = mount("/proxmox", linux({ proxmox: proxmox(single()) }));
  const card = within(await ui.findByRole("article", { name: "casa" }));
  card.getByText("Conectado");
  card.getByText("VMs ligadas");
  expect(ui.queryByRole("region", { name: "Resumo dos servidores" })).toBeNull();
  expect(card.queryByText("Nós")).toBeNull();
  const table = within(ui.getByRole("table", { name: "VMs e containers" }));
  table.getByRole("link", { name: "web" });
  // Address, version and the date of the test live on the page of the server.
  expect(card.queryByText("https://pve.casa.lan:8006")).toBeNull();
  card.getByRole("link", { name: "Abrir servidor" });
});

// SPECSFY: SPEC-0121 US-002 FR-001 FR-002 FR-004 FR-008 FR-010 NFR-002 AC-002
test("AC-002: a token without permission is never 'conectado' with zero VMs: the fix comes first with the token filled in", async () => {
  const gap = { ...full, tokenId: "painel@pve!setupvibe", user: "painel@pve", privsep: true, canSeeGuests: false, canSeeNodes: false, canSeeStorage: false, canCreate: false, canPower: false, missing: ["VM.Audit", "Sys.Audit", "Datastore.Audit"], userMissing: true };
  const w = linux({ proxmox: proxmox(single({ state: "no-permission", access: gap, tokenId: "painel@pve!setupvibe", nodes: [], guests: [], storage: [] })) });
  const ui = mount("/proxmox", w);
  const fix = await ui.findByRole("region", { name: "O SetupVibe conecta em casa, mas não pode ver as VMs" });
  within(fix).getByText("pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAuditor");
  within(fix).getByText("pveum acl modify / --users painel@pve --roles PVEAuditor");
  fireEvent.click(within(fix).getByRole("radio", { name: "Ver e gerenciar" }));
  within(fix).getByText("pveum acl modify / --tokens 'painel@pve!setupvibe' --roles PVEAdmin");
  // PVEAdmin does not do everything SetupVibe offers: the hint says what stays out.
  within(fix).getByText(/desligar ou reiniciar o servidor/);
  const card = within(ui.getByRole("article", { name: "casa" }));
  card.getByText("Sem permissão");
  expect(card.queryByText("Conectado")).toBeNull();
  expect(ui.queryByRole("button", { name: "Nova VM" })).toBeNull();
  fireEvent.click(within(fix).getByRole("button", { name: "Conferir de novo" }));
  await waitFor(() => expect(operations(w).some((op) => op.command.join(" ") === "proxmox connection test")).toBe(true));
});

// SPECSFY: SPEC-0121 US-003 FR-005 FR-006 FR-009 NFR-003 AC-003
test("AC-003: this machine is marked, and its shutdown asks the name typed and sends it to the command", async () => {
  const w = linux({ proxmox: proxmox(single()) });
  const ui = mount("/proxmox", w);
  const row = within((await ui.findAllByRole("row")).find((r) => r.getAttribute("data-guest") === "100")!);
  row.getByText("Esta máquina");
  fireEvent.click(row.getByRole("button", { name: "Desligar web" }));
  const dialog = within(await ui.findByRole("alertdialog"));
  const confirm = dialog.getByRole("button", { name: "Desligar esta máquina" });
  expect((confirm as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(dialog.getByRole("textbox"), { target: { value: "web" } });
  expect((confirm as HTMLButtonElement).disabled).toBe(false);
  fireEvent.click(confirm);
  await waitFor(() => expect(operations(w).find((op) => op.command.join(" ") === "proxmox guest shutdown")?.options).toMatchObject({ "this-machine": "web" }));
});

// SPECSFY: SPEC-0121 US-001 FR-011 NFR-001 AC-013
test("AC-013: the check of the certificate off is a small notice that claims nothing before a real check", async () => {
  const off = linux({ proxmox: proxmox(single({ tlsVerify: false, tls: { verify: false, validCertificate: null } })) });
  const ui = mount("/proxmox", off);
  const card = within(await ui.findByRole("article", { name: "casa" }));
  card.getByText("A verificação do certificado está desligada.");
  expect(card.queryByRole("button", { name: "Ligar a verificação" })).toBeNull();
  expect(card.queryByText(/já é válido/)).toBeNull();
});

// SPECSFY: SPEC-0121 US-001 FR-003 FR-011 NFR-001 AC-007
test("AC-007: a certificate that passed a real check says so, and 'Ligar a verificação' turns the check on", async () => {
  const w = linux({ proxmox: proxmox(single({ tlsVerify: false, tls: { verify: false, validCertificate: true } })) });
  const ui = mount("/proxmox", w);
  const card2 = within(await ui.findByRole("article", { name: "casa" }));
  card2.getByText("O certificado do servidor já é válido.");
  fireEvent.click(card2.getByRole("button", { name: "Ligar a verificação" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/proxmox/connections/casa").map((call) => call.body)).toEqual([{ insecure: false }]));
});

// SPECSFY: SPEC-0121 US-001 FR-007 NFR-001 AC-012
test("AC-012: a paused guest shows Continuar, which resumes it", async () => {
  const w = linux({ proxmox: proxmox(single()) });
  const ui = mount("/proxmox", w);
  const row = within((await ui.findAllByRole("row")).find((r) => r.getAttribute("data-guest") === "103")!);
  fireEvent.click(row.getByRole("button", { name: "Continuar janela" }));
  await ui.findByRole("dialog");
  await waitFor(() => expect(operations(w).some((op) => op.command.join(" ") === "proxmox guest resume")).toBe(true));
});

// SPECSFY: SPEC-0121 US-001 FR-007 NFR-001 AC-008
test("AC-008: the page of a server has five groups, each at an address that already worked, and the facts left the card", async () => {
  const ui = mount("/proxmox/casa", linux({ proxmox: proxmox(single()) }));
  const groups = within(await ui.findByRole("tablist", { name: "Partes de casa" }));
  expect(groups.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Máquinas", "Armazenamento", "Backups", "Rede", "Avançado"]);
  expect(groups.getAllByRole("tab").map((tab) => tab.getAttribute("href"))).toEqual(["/proxmox/casa", "/proxmox/casa/storage", "/proxmox/casa/backups", "/proxmox/casa/network", "/proxmox/casa/access"]);
  ui.getByText("https://pve.casa.lan:8006");
  ui.getByText("9.1.2");
  reset();
  const storage = mount("/proxmox/casa/disks", linux({ proxmox: proxmox(single()) }));
  const tabs = within(await storage.findByRole("tablist", { name: "Partes de casa" }));
  expect(tabs.getByRole("tab", { selected: true }).textContent).toBe("Armazenamento");
  within(storage.getByRole("navigation", { name: "Armazenamento de casa" })).getByRole("link", { name: "Discos" });
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0121 US-001 FR-001 FR-002 FR-003 NFR-001 AC-010
test("AC-010: several servers bring the summary band back, with a cluster listing its nodes inside its card", async () => {
  const cluster = proxmoxConnection({ name: "galpao", state: "connected", access: full, tls: { verify: true, validCertificate: null } });
  const ui = mount("/proxmox", linux({ proxmox: proxmox(single(), cluster) }));
  await ui.findByRole("region", { name: "Resumo dos servidores" });
  const card = within(ui.getByRole("article", { name: "galpao" }));
  card.getByText("pve2");
  expect(GIB).toBeGreaterThan(0);
});
