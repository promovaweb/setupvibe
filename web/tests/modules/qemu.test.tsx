/** QEMU of the web, on Omarchy: machines, details and actions (spec 0034, US-007). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, within, world } from "../harness.tsx";
import { qemu } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

async function openMenu(ui: ReturnType<typeof mount>, vm: string) {
  const grid = within(await ui.findByRole("grid", { name: "Máquinas virtuais" }));
  fireEvent.click(grid.getByRole("button", { name: `Ações de ${vm}` }));
  return within(await ui.findByRole("menu", { name: `Ações de ${vm}` }));
}

// SPECSFY: SPEC-0034 AC-019 US-007 FR-010 NFR-003
test("AC-019: the host line, the filtered list and the details of a machine", async () => {
  // The host has its own tab path since spec 0111.
  let ui = mount("/qemu/host", world({ edition: "omarchy", qemu: qemu() }));
  const host = within(await ui.findByRole("region", { name: "Host" }));
  host.getByText("KVM");
  host.getByText("vncviewer");
  host.getByText("setupvibe omarchy qemu init");
  reset();

  ui = mount("/qemu", world({ edition: "omarchy", qemu: qemu() }));
  type(await ui.findByLabelText("Filtrar VMs"), "de");
  const grid = within(await ui.findByRole("grid", { name: "Máquinas virtuais" }));
  for (const name of ["Nome", "Estado", "vCPUs", "Memória"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  const rows = grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.map((row) => row.getAttribute("data-row"))).toEqual(["dev"]);
  within(rows[0]!).getByText("ativa");
  within(rows[0]!).getByText("4,0 GB");

  fireEvent.click(within(rows[0]!).getByRole("link", { name: "dev" }));
  await ui.findByRole("heading", { level: 1, name: "dev" });
  const detail = within(await ui.findByRole("region", { name: "Detalhes da máquina virtual" }));
  for (const text of ["Remote preparada", "debian-13.1.0-amd64-netinst", "/home/luiz/.setupvibe/qemu/dev/disk.qcow2", "31337", "2222"]) detail.getByText(text);
  expect(location.pathname).toBe("/qemu/vms/dev");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0034 AC-020 US-007 FR-010 FR-017
test("AC-020: creating a machine fills the fields, shows the plan and waits for the confirmation", async () => {
  const w = world({ edition: "omarchy", qemu: qemu() });
  w.ops.steps = [{ id: "disk", description: "Create a 30G disk" }, { id: "define", description: "Write the definition of dev2" }];
  const ui = mount("/qemu", w);
  fireEvent.click(await ui.findByRole("button", { name: "Criar VM" }));
  const form = within(await ui.findByRole("dialog", { name: "Criar VM" }));
  // The same starting values as the TUI.
  expect([form.getByLabelText("ID da ISO"), form.getByLabelText("vCPUs"), form.getByLabelText("Memória"), form.getByLabelText("Tamanho do disco")].map((field) => (field as HTMLInputElement).value)).toEqual(["debian", "2", "4G", "30G"]);
  type(form.getByLabelText("Nome"), "dev2");
  fireEvent.click(form.getByRole("button", { name: "Revisar plano" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Criar VM dev2" }));
  await dialog.findByText("Create a 30G disk");
  dialog.getByText("setupvibe omarchy qemu vm create dev2 --iso debian --cpus 2 --memory 4G --disk 30G");
  expect(posts(w)).toEqual([{ command: ["qemu", "vm", "create"], args: ["dev2"], options: { iso: "debian", cpus: "2", memory: "4G", disk: "30G" }, dry_run: true }]);
});

// SPECSFY: SPEC-0034 AC-020 US-007 FR-010 FR-017
test("AC-020: removing a machine with its disk warns about the disk in the plan", async () => {
  const w = world({ edition: "omarchy", qemu: qemu() });
  w.ops.steps = [{ id: "remove", description: "Remove the definition and the disk of lab" }];
  const ui = mount("/qemu", w);
  fireEvent.click((await openMenu(ui, "lab")).getByRole("menuitem", { name: "Remover VM e disco" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover VM e disco: lab" }));
  await dialog.findByText("A remoção apaga a definição e o disco persistente desta VM.");
  expect(dialog.getByLabelText("Comando equivalente").textContent).toContain("--confirm lab --delete-disk");
  expect(posts(w)).toEqual([{ command: ["qemu", "vm", "remove"], args: ["lab"], options: { confirm: "lab", "delete-disk": true }, dry_run: true }]);
  dialog.getByRole("button", { name: "Confirmar remoção" });
});

// SPECSFY: SPEC-0034 AC-021 US-007 FR-010
test("AC-021: the console is a command for the terminal, shown to copy", async () => {
  const w = world({ edition: "omarchy", qemu: qemu() });
  const ui = mount("/qemu", w);
  fireEvent.click((await openMenu(ui, "dev")).getByRole("menuitem", { name: "Abrir console" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Abrir console: dev" }));
  dialog.getByText("setupvibe omarchy qemu vm console dev");
  dialog.getByRole("button", { name: "Copiar" });
  dialog.getByText("O console é interativo e abre no terminal. Copie o comando e rode na máquina.");
  expect(posts(w)).toEqual([]);
});

// SPECSFY: SPEC-0034 AC-021 US-007 FR-010
test("AC-021: an edition without QEMU answers with the missing-module page", async () => {
  const w = world({ edition: "server" });
  const ui = mount("/qemu", w);
  await ui.findByRole("heading", { level: 1, name: "Este módulo não existe nesta edição" });
  expect(ui.getByRole("link", { name: "Voltar ao painel" }).getAttribute("href")).toBe("/");
  expect(callsTo(w, "GET", "/api/v1/qemu")).toEqual([]);
});
