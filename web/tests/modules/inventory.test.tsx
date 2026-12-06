/** Inventory of the web: list, filters, detail and the actions over items (spec 0034, US-001). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0034 AC-001 US-001 FR-001 FR-002 NFR-003 NFR-004
test("AC-001: categories, status filter in the address and the detail opened from the keyboard", async () => {
  const w = world({ inventory: inventory() });
  const ui = mount("/inventory?category=devops&status=problems", w);

  const categories = within(await ui.findByRole("navigation", { name: "Categorias" }));
  const devops = categories.getByRole("link", { name: /DevOps/ });
  expect(devops.textContent).toContain("3/5");
  expect(devops.getAttribute("aria-current")).toBe("true");
  expect(within(devops).getByRole("meter")).toBeDefined();
  expect(categories.getByRole("link", { name: /Languages/ }).textContent).toContain("0/1");

  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  for (const name of ["ID", "Nome", "Status", "Instalada", "Fixada"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  grid.getByRole("checkbox", { name: "Marcar docker" });
  // Only the items with a problem of the devops category.
  const rows = grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.map((row) => row.getAttribute("data-row"))).toEqual(["docker"]);
  // The status is a symbol and a word, not only a colour.
  const status = within(rows[0]!).getByText("falhou");
  expect(status.querySelector("svg") ?? status.parentElement?.querySelector("svg")).not.toBeNull();

  fireEvent.keyDown(rows[0]!, { key: "Enter" });
  const detail = within(await ui.findByRole("complementary", { name: "Docker" }));
  for (const text of ["docker", "docker em português", "27.1.0", "27.0.0", "native", "falhou"]) expect(detail.getAllByText(text).length).toBeGreaterThan(0);
  expect(detail.getByRole("link", { name: "https://www.docker.com" }).getAttribute("href")).toBe("https://www.docker.com");
  // The filters stay in the address, so the back button restores them.
  const search = new URLSearchParams(location.search);
  expect([search.get("category"), search.get("status"), search.get("item")]).toEqual(["devops", "problems", "docker"]);
});

// SPECSFY: SPEC-0034 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: removing asks its own confirmation and nothing runs before it", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "btop", description: "Remove btop" }];
  const ui = mount("/inventory?item=btop", w);
  const detail = within(await ui.findByRole("complementary", { name: "Btop" }));
  fireEvent.click(detail.getByRole("button", { name: "Remover" }));

  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover btop" }));
  await dialog.findByText("setupvibe server remove btop --yes");
  dialog.getByRole("note");
  expect(operations(w)).toEqual([{ command: ["remove"], args: ["btop"], options: {}, dry_run: true }]);
  // Still only the plan: the run needs "Confirmar remoção".
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar remoção" }));
  await waitFor(() => expect(operations(w).at(-1)).toEqual({ command: ["remove"], args: ["btop"], options: {}, confirm: true, plan_id: "plan-1" }));
});

// SPECSFY: SPEC-0034 AC-003 US-001 FR-001 FR-002
test("AC-003: updating an outdated item uses the update command with plan and confirmation", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "node", description: "Update node from 22.9.0 to 24.1.0" }];
  const ui = mount("/inventory?item=node", w);
  const detail = within(await ui.findByRole("complementary", { name: "Node" }));
  fireEvent.click(detail.getByRole("button", { name: "Atualizar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Atualizar node" }));
  await dialog.findByText("Update node from 22.9.0 to 24.1.0");
  expect(operations(w)).toEqual([{ command: ["update"], args: ["node"], options: {}, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(operations(w).at(-1)).toMatchObject({ command: ["update"], args: ["node"], confirm: true, plan_id: "plan-1" }));
});

// SPECSFY: SPEC-0034 AC-003 US-001 NFR-001
// SPECSFY: SPEC-0036 AC-006 US-001 FR-002
test("AC-003: sudo that asks a password brings the field, and a run sudo still refuses shows the code 13 and the command for the terminal", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "docker", description: "Install docker" }];
  w.ops.outcome = { status: "failed", exit_code: 13, result: { ok: false, error: { code: 13, name: "SUDO_PASSWORD", message: "sudo asks for a password and there is no terminal" } } };
  const ui = mount("/inventory?item=docker", w);
  const detail = within(await ui.findByRole("complementary", { name: "Docker" }));
  fireEvent.click(detail.getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Instalar docker" }));
  fireEvent.click(await dialog.findByRole("button", { name: "Confirmar" }));
  // Spec 0036: the run stopped at sudo, so the dialog plans again and asks the password.
  fireEvent.change(await dialog.findByLabelText("Senha do sudo", {}, { timeout: 3000 }), { target: { value: "senha-do-sudo" } });
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  const result = within(await dialog.findByRole("status", {}, { timeout: 3000 }));
  result.getByText(/código 13/);
  result.getByText("O sudo não deixou o serviço executar esta ação. No terminal: setupvibe server install docker");
  expect(document.querySelector("dialog input[type=password]")).toBeNull();
});

// SPECSFY: SPEC-0034 AC-003 US-001 FR-001
test("AC-003: another run in progress is announced with the way to its progress", async () => {
  const w = world({ inventory: inventory() });
  w.ops.locked = "run-9";
  w.ops.hold = true;
  const ui = mount("/inventory?item=jq", w);
  const detail = within(await ui.findByRole("complementary", { name: "Jq" }));
  fireEvent.click(detail.getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Instalar jq" }));
  await dialog.findByText("Já existe uma execução em andamento.");
  fireEvent.click(dialog.getByRole("button", { name: "Ver o progresso" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/operations/run-9").length).toBeGreaterThan(0));
});
