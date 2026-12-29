/** Inventory of the web: list, filters, detail and the actions over items (spec 0034, US-001). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { inventory } from "./fixtures.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0034 AC-001 US-001 FR-001 FR-002 NFR-003 NFR-004
test("AC-001: categories, status filter in the address and the detail opened from the keyboard", async () => {
  const w = world({ inventory: inventory() });
  const ui = mount("/inventory/category/devops/problems", w);

  // Since spec 0046 the categories are one select in the header of the list, with installed over total in each option.
  const categories = (await ui.findByRole("combobox", { name: "Categorias" })) as HTMLSelectElement;
  expect(categories.value).toBe("devops");
  const options = [...categories.options].map((option) => option.textContent ?? "");
  expect(options.find((text) => text.startsWith("DevOps"))).toContain("3/5");
  expect(options.find((text) => text.startsWith("Languages"))).toContain("0/1");
  expect(ui.getByRole("tab", { name: /^Com problema/ }).getAttribute("aria-selected")).toBe("true");

  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  for (const name of ["ID", "Nome", "Status", "Instalada", "Fixada"]) grid.getByRole("columnheader", { name: new RegExp(name) });
  grid.getByRole("switch", { name: "Marcar docker" });
  // Only the items with a problem of the devops category.
  const rows = grid.getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  expect(rows.map((row) => row.getAttribute("data-row"))).toEqual(["docker"]);
  // The status is a symbol and a word, not only a colour.
  const status = within(rows[0]!).getByText("falhou");
  expect(status.querySelector("svg") ?? status.parentElement?.querySelector("svg")).not.toBeNull();

  fireEvent.keyDown(rows[0]!, { key: "Enter" });
  await ui.findByRole("heading", { level: 1, name: "Docker" });
  await waitFor(() => expect(document.querySelector('[data-tool-page="docker"]')).not.toBeNull());
  expect(ui.getAllByText(/docker em português/).length).toBeGreaterThan(0);
  for (const text of ["docker", "27.1.0", "27.0.0", "native", "falhou"]) expect(ui.getAllByText(text).length).toBeGreaterThan(0);
  expect(ui.getByRole("link", { name: /Site oficial/ }).getAttribute("href")).toBe("https://www.docker.com");
  // The return address preserves the filters so Back restores them (spec 0072).
  expect(location.pathname).toBe("/inventory/docker");
  expect(location.search).toBe("");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/inventory/category/devops/problems");
});

// SPECSFY: SPEC-0034 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: removing asks its own confirmation and nothing runs before it", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "btop", description: "Remove btop" }];
  const ui = mount("/inventory/btop", w);
  fireEvent.click(await ui.findByRole("button", { name: "Remover" }));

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
  const ui = mount("/inventory/node", w);
  fireEvent.click(await ui.findByRole("button", { name: "Atualizar" }));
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
  const ui = mount("/inventory/docker", w);
  fireEvent.click(await ui.findByRole("button", { name: "Instalar" }));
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
  const ui = mount("/inventory/jq", w);
  fireEvent.click(await ui.findByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Instalar jq" }));
  await dialog.findByText("Já existe uma execução em andamento.");
  fireEvent.click(dialog.getByRole("button", { name: "Ver o progresso" }));
  await waitFor(() => expect(callsTo(w, "GET", "/api/v1/operations/run-9").length).toBeGreaterThan(0));
});

/* ------------------------------------------------------------------ Spec 0042, etapa 2 */

import generated from "../../src/i18n/messages.gen.json";
import { webMessages } from "../../src/i18n/web-messages.ts";

const gen = (generated as Record<string, Record<string, string>>)["pt-BR"]!;
const webOnly = webMessages["pt-BR"] as Record<string, string>;

// SPECSFY: SPEC-0042 AC-001 US-001 FR-001 NFR-001
test("AC-001 (0042): the header explains the inventory, the detected system and how to act, with texts of shared/tui/i18n.ts", async () => {
  const w = world({ inventory: inventory() });
  const ui = mount("/inventory", w);
  await ui.findByRole("grid", { name: "Itens" });
  ui.getByRole("heading", { level: 1, name: "Inventário" });
  for (const key of ["sub.inventory", "guide.howTo"]) {
    expect(gen[key], `${key} missing from messages.gen.json`).toBeTruthy();
    expect(webOnly[key], `${key} must not be copied in web-messages.ts`).toBeUndefined();
    ui.getByText(gen[key]!);
  }
  expect(gen["sub.inventory"]).toContain("SetupVibe instala nesta máquina");
  ui.getByText(gen["guide.system"]!.replace("{system}", "debian"));
});

// SPECSFY: SPEC-0042 AC-002 US-001 FR-002 NFR-002
test("AC-002 (0042): the legend explains each status with the badge of the table and a sentence, and opens and closes", async () => {
  const data = inventory();
  data.categories[0]!.items.push({ id: "git", name: "Git", description: { en: "git", "pt-BR": "git" }, version: "2", status: "system", method: "preinstalled" });
  const ui = mount("/inventory", world({ inventory: data }));
  await ui.findByRole("grid", { name: "Itens" });
  const toggle = ui.getByRole("button", { name: "O que cada status quer dizer" });
  // Spec 0045 (FR-004): the explanations start closed, one click away, inside the summary card.
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const legend = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(legend).not.toBeNull();
  const rows = [...legend.querySelectorAll("[data-status]")];
  const expected: Array<[string, string, number]> = [
    ["installed", "instalado", 3],
    ["outdated", "desatualizado", 1],
    ["failed", "falhou", 1],
    ["available", "disponível", 1],
    ["other", "outro gerenciador", 0],
    ["system", "do sistema", 1],
  ];
  expect(rows.map((row) => row.getAttribute("data-status"))).toEqual(expected.map(([status]) => status));
  for (const [status, word, count] of expected) {
    const row = legend.querySelector(`[data-status="${status}"]`)!;
    const text = row.textContent ?? "";
    for (const part of [word, gen[`legend.${status}`]!]) expect(text, `${status}: ${part}`).toContain(part);
    // The count is said once, by the figures of the strip (spec 0053, FR-004); the rare statuses only in the explanation.
    const label = ({ installed: "Instalados", outdated: "Desatualizados", failed: "Com falha", available: "Disponíveis", other: "Outro gerenciador" } as Record<string, string>)[status];
    const figure = [...document.querySelectorAll("[data-inv-summary] [data-strip-figure]")].find((f) => f.querySelector("dt")?.textContent === label);
    if (label) expect(figure?.querySelector("dd")?.textContent, `${status}: ${count}`).toBe(String(count));
    else expect(figure, status).toBeUndefined();
    // The same badge as the table: an icon next to the word, not colour alone.
    expect(within(row as HTMLElement).getByText(word).querySelector("svg") ?? within(row as HTMLElement).getByText(word).parentElement?.querySelector("svg")).not.toBeNull();
  }
  // Statuses with no item stay out, except the five the legend always explains.
  expect(legend.querySelector('[data-status="gui"]')).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(document.getElementById(toggle.getAttribute("aria-controls")!)?.hidden ?? true).toBe(true);
});

// SPECSFY: SPEC-0042 AC-005 US-001 FR-001 FR-007
test("AC-005 (0042): an empty filter says why and offers the way out; an unsupported system explains itself without a table", async () => {
  const data = inventory();
  data.categories[1] = { id: "languages", title: "Languages", counts: { installed: 1, outdated: 0, failed: 0, available: 0, other: 0, markable: 1 }, items: [{ id: "go", name: "Go", description: { en: "go", "pt-BR": "go" }, version: "1.23", status: "installed", method: "mise go", installed: "1.23" }] };
  const ui = mount("/inventory/category/languages/problems", world({ inventory: data }));
  await ui.findByText(gen["empty.problems"]!);
  fireEvent.click(ui.getByRole("button", { name: "Mostrar todos" }));
  await ui.findByRole("grid", { name: "Itens" });

  reset();
  const none = mount("/inventory", world({ inventory: { system: null, categories: [] } }));
  await none.findByText(gen["empty.unsupported"]!);
  expect(none.queryByRole("grid")).toBeNull();
});

import { actionsFor } from "../../../shared/tui/model.ts";
import { canInstall, canRemove, canUpdate } from "../../src/modules/inventory/model.ts";

/** Row of an item in the grid of the Inventory. */
const rowOf = (grid: ReturnType<typeof within>, id: string) => grid.getAllByRole("row").find((row: HTMLElement) => row.getAttribute("data-row") === id)!;

// SPECSFY: SPEC-0042 AC-006 US-002 FR-004 FR-006
test("AC-006 (0042): an installed row has the button of its action, no row installs, and every row has See details; a button does not open the row, the rest of the row does", async () => {
  const w = world({ inventory: inventory() });
  const ui = mount("/inventory", w);
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  const cases: Array<[string, string | undefined, string[]]> = [
    ["jq", undefined, ["Instalar", "Atualizar", "Remover"]],
    ["docker", undefined, ["Instalar", "Atualizar"]],
    ["node", "Atualizar", ["Instalar"]],
    ["btop", "Remover", ["Instalar", "Atualizar"]],
  ];
  for (const [id, action, absent] of cases) {
    const row = within(rowOf(grid, id));
    if (action) row.getByRole("button", { name: new RegExp(`^${action}\\b`) });
    for (const other of absent) expect(row.queryByRole("button", { name: new RegExp(`^${other}\\b`) }), `${id}: ${other}`).toBeNull();
    // See details opens the dedicated tool page `/inventory/<id>` (spec 0072).
    expect(new URL(row.getByRole("link", { name: /^Ver detalhes/ }).getAttribute("href")!, "http://x").pathname).toBe(`/inventory/${id}`);
  }
  // The web and the TUI allow the same actions for every status.
  for (const status of ["installed", "outdated", "failed", "available", "other", "gui", "system", "init", "unavailable"]) {
    const sample = { status } as Parameters<typeof canInstall>[0];
    const web = [canInstall(sample) && "install", canUpdate(sample) && "update", canRemove(sample) && "remove"].filter(Boolean);
    expect(web, status).toEqual(actionsFor(status));
  }
  // The button of the row opens the operation, not the detail of the row.
  fireEvent.click(within(rowOf(grid, "btop")).getByRole("button", { name: /^Remover/ }));
  await ui.findByRole("alertdialog", { name: "Remover btop" });
  expect(new URLSearchParams(location.search).get("item")).toBeNull();
  fireEvent.click(within(ui.getByRole("alertdialog", { name: "Remover btop" })).getByRole("button", { name: "Cancelar" }));
  // A click on the rest of the row still opens the detail page.
  fireEvent.click(within(rowOf(grid, "jq")).getByText("Jq"));
  await ui.findByRole("heading", { level: 1, name: "Jq" });
  expect(location.pathname).toBe("/inventory/jq");
});

// SPECSFY: SPEC-0042 AC-007 US-002 FR-004 NFR-002
test("AC-007 (0042): Mark visible is a control of the table, and the batch bar counts what each action reaches and says why one is off", async () => {
  const data = inventory();
  data.categories[0]!.items.push({ id: "yq", name: "Yq", description: { en: "yq", "pt-BR": "yq" }, version: "4.44.0", status: "available", method: "archive" });
  const ui = mount("/inventory", world({ inventory: data }));
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  // Marking every visible item does not depend on the key a: it is the switch of the table header (spec 0045, FR-006).
  grid.getByRole("switch", { name: "Marcar os itens visíveis" });
  for (const id of ["jq", "yq", "btop"]) fireEvent.click(grid.getByRole("switch", { name: `Marcar ${id}` }));
  const bar = within(ui.getByRole("region", { name: "Seleção" }));
  expect(bar.getByRole("status").textContent).toBe("3 marcados");
  expect(bar.getByRole("button", { name: "Instalar (2)" }).hasAttribute("disabled")).toBe(false);
  expect(bar.getByRole("button", { name: "Remover (1)" }).hasAttribute("disabled")).toBe(false);
  const update = bar.getByRole("button", { name: /^Atualizar/ });
  expect(update.hasAttribute("disabled")).toBe(true);
  const reason = document.getElementById(update.getAttribute("aria-describedby") ?? "");
  expect(reason?.textContent).toBe("Nenhum marcado está desatualizado");
  fireEvent.click(bar.getByRole("button", { name: "Limpar seleção" }));
  expect(ui.queryByRole("region", { name: "Seleção" })).toBeNull();
  expect(grid.getByRole("switch", { name: "Marcar jq" }).getAttribute("aria-checked")).toBe("false");
  // Mark visible marks every visible item an action reaches.
  fireEvent.click(grid.getByRole("switch", { name: "Marcar os itens visíveis" }));
  expect(within(ui.getByRole("region", { name: "Seleção" })).getByRole("status").textContent).toBe("7 marcados");
});

// SPECSFY: SPEC-0042 AC-008 US-002 FR-004 NFR-002
test("AC-008 (0042): the batch bar goes through the operation dialog, and nothing runs before the confirmation", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  const ui = mount("/inventory", w);
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  fireEvent.click(grid.getByRole("switch", { name: "Marcar jq" }));
  fireEvent.click(within(ui.getByRole("region", { name: "Seleção" })).getByRole("button", { name: "Instalar (1)" }));
  const install = within(await ui.findByRole("dialog", { name: "Instalar jq" }));
  await install.findByText("Install jq 1.7.1");
  expect(operations(w)).toEqual([{ command: ["install"], args: ["jq"], options: {}, dry_run: true }]);
  fireEvent.click(install.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Instalar jq" })).toBeNull());
  fireEvent.click(grid.getByRole("switch", { name: "Marcar jq" }));

  fireEvent.click(grid.getByRole("switch", { name: "Marcar btop" }));
  fireEvent.click(grid.getByRole("switch", { name: "Marcar kubectl" }));
  fireEvent.click(within(ui.getByRole("region", { name: "Seleção" })).getByRole("button", { name: "Remover (2)" }));
  const remove = within(await ui.findByRole("alertdialog", { name: "Remover btop, kubectl" }));
  remove.getByRole("note");
  await waitFor(() => expect(operations(w).at(-1)).toEqual({ command: ["remove"], args: ["btop", "kubectl"], options: {}, dry_run: true }));
  expect(operations(w).some((body) => "confirm" in (body as object))).toBe(false);
});

// SPECSFY: SPEC-0042 AC-013 US-003 FR-005 FR-006
test("AC-013 (0042): the row opens the dedicated item page /inventory/<id>, by mouse and keyboard, and See details opens it too (spec 0072)", async () => {
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = within(await ui.findByRole("grid", { name: "Itens" }));
  fireEvent.click(within(rowOf(grid, "jq")).getByText("Jq"));
  await ui.findByRole("heading", { level: 1, name: "Jq" });
  expect(location.pathname).toBe("/inventory/jq");
  ui.getByText("jq");

  reset();
  const ui2 = mount("/inventory", world({ inventory: inventory() }));
  const grid2 = within(await ui2.findByRole("grid", { name: "Itens" }));
  // The keyboard: focus the row and press Enter.
  fireEvent.keyDown(rowOf(grid2, "node"), { key: "Enter" });
  await ui2.findByRole("heading", { level: 1, name: "Node" });
  expect(location.pathname).toBe("/inventory/node");

  reset();
  const ui3 = mount("/inventory", world({ inventory: inventory() }));
  const grid3 = within(await ui3.findByRole("grid", { name: "Itens" }));
  fireEvent.click(within(rowOf(grid3, "jq")).getByRole("link", { name: /^Ver detalhes/, hidden: true }));
  await ui3.findByRole("heading", { level: 1, name: "Jq" });
  expect(location.pathname).toBe("/inventory/jq");
});

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// SPECSFY: SPEC-0042 AC-016 NFR-002 FR-006
test("AC-016 (0042): accessible button names, row link separated from actions, motion-safe transitions and no external URLs", async () => {
  for (const route of ["/inventory", "/inventory/jq"]) {
    const ui = mount(route, world({ inventory: inventory() }));
    if (route === "/inventory") await ui.findByRole("grid", { name: "Itens" });
    else await ui.findByRole("heading", { level: 1, name: "Jq" });
    for (const button of document.querySelectorAll("button")) {
      const name = (button.getAttribute("aria-label") || button.textContent || "").trim();
      expect(name.length, `${route}: button without accessible name`).toBeGreaterThan(0);
      // A set of tabs takes one stop of Tab: the chosen tab, and the arrows walk the others (spec 0046).
      const roving = button.getAttribute("role") === "tab" && button.closest("[role=tablist]")?.querySelectorAll("[role=tab][tabindex='0']").length === 1;
      expect(roving || button.tabIndex >= 0, `${route}: button ${name} not focusable`).toBe(true);
    }
    if (route === "/inventory") {
      for (const row of document.querySelectorAll("tr[data-row]")) {
        const id = row.getAttribute("data-row")!;
        const detailLinks = [...row.querySelectorAll("a")].filter((a) => new URL(a.getAttribute("href") ?? "", "http://x").pathname === `/inventory/${id}`);
        // The name and See details both open `/inventory/<id>` (spec 0072); neither holds another control.
        expect(detailLinks.length, `row ${id} must have the name and See details links`).toBe(2);
        for (const link of detailLinks) expect(link.querySelector("button, a"), "no nested interactive inside row link").toBeNull();
        const nameLink = detailLinks.find((link) => !link.closest("td:last-child"))!;
        for (const control of row.querySelectorAll("td:last-child button, td:last-child a")) {
          expect(nameLink.contains(control), `row ${id}: action control inside row link`).toBe(false);
        }
      }
    }
    reset();
  }
  const folder = join(import.meta.dir, "../../src/modules/inventory");
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".tsx"))) {
    const source = readFileSync(join(folder, file), "utf8");
    const bareTransitions = [...source.matchAll(/(?<![\w:-])transition(?:-[a-z]+)?\b/g)].map((m) => m[0]);
    expect(bareTransitions, `${file} uses transition without motion-safe:`).toEqual([]);
    expect(source, `${file} must not hardcode external URLs`).not.toMatch(/https?:\/\//);
  }
});
