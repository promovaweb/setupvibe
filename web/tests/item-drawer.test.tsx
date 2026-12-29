/**
 * Item detail sheet tests (origin spec 0052, evolved to dedicated `/inventory/<id>`
 * page in spec 0072): clicking the name opens `/inventory/<id>`, shows the full
 * sheet (safe links, relations, kits, copyable command), actions go through
 * OperationDialog, Back returns to origin, kit items link to `/inventory/<id>`,
 * legacy `?item=<id>` redirects cleanly, and motion tokens respect reduced motion.
 */
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory, itemInfo } from "./modules/fixtures.ts";

afterEach(reset);

const page = () => document.querySelector<HTMLElement>("[data-tool-page]");
const here = () => location.pathname + location.search;
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

// SPECSFY: SPEC-0052 AC-012 US-001 FR-006 NFR-001
test("AC-012: clicking the name opens the dedicated item page at /inventory/<id> and Back preserves the tab", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory/list/installed", w);
  const grid = await ui.findByRole("grid", { name: "Itens" });
  fireEvent.click(within(grid).getByRole("link", { name: "Btop" }));
  await ui.findByRole("heading", { level: 1, name: "Btop" });
  expect(location.pathname).toBe("/inventory/btop");
  expect(location.search).toBe("");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/inventory/list/installed");
  expect(document.querySelector("dialog[data-item-drawer]")).toBeNull();
});

// SPECSFY: SPEC-0052 AC-013 US-001 FR-006 NFR-003
test("AC-013: the item page shows the whole sheet, with safe links, relations, kits and the command to copy", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer"), php: itemInfo("php") } });
  const ui = mount("/inventory/composer", w);
  await ui.findByRole("heading", { level: 1, name: "Composer" });
  await waitFor(() => expect(page()).not.toBeNull());
  const d = within(page()!);
  expect(document.querySelector("[data-item-icon] svg")).not.toBeNull();
  ui.getByText("Linguagens");
  expect(document.querySelector("[data-status-badge]")?.textContent).toMatch(/instalado/i);
  expect(page()!.textContent).toContain("gerenciador de dependências do PHP");
  for (const text of ["2.8.4", "2.8.3", "composer (oficial)", "/home/ana/.local/bin/composer"]) {
    expect(document.body.textContent).toContain(text);
  }
  expect(page()!.textContent).toMatch(/01\/12\/2026|1 de dez/);
  for (const name of [/Site oficial/, /Documentação/]) {
    const link = d.getByRole("link", { name });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("href")).toMatch(/^https:\/\//);
  }
  expect(d.getByRole("link", { name: /Laravel/ }).getAttribute("href")).toBe("/inventory/kit-laravel");
  d.getByRole("button", { name: "Copiar" });
  d.getByText("setupvibe linux remove composer");
  // A dependency opens its own dedicated page.
  fireEvent.click(d.getByRole("link", { name: /php/ }));
  await ui.findByRole("heading", { level: 1, name: "PHP" });
  expect(location.pathname).toBe("/inventory/php");
  expect(page()!.textContent).toContain("laravel-installer");
});

// SPECSFY: SPEC-0052 AC-014 AC-019 US-001 FR-006 FR-007 NFR-001 NFR-002
test("AC-014: the actions follow the status and open the operation dialog with the terminal command", async () => {
  for (const [id, labels, absent] of [
    ["jq", ["Instalar"], ["Atualizar", "Remover"]],
    ["node", ["Atualizar", "Remover"], ["Instalar"]],
    ["docker", ["Instalar", "Remover"], ["Atualizar"]],
  ] as const) {
    mount(`/inventory/${id}`, world({ inventory: inventory(), bundles: bundles() }));
    await waitFor(() => expect(page()).not.toBeNull());
    const actions = document.querySelector<HTMLElement>("[data-item-actions]")!;
    for (const label of labels) within(actions).getByRole("button", { name: new RegExp(`^${label}`) });
    for (const label of absent) expect(within(actions).queryByRole("button", { name: new RegExp(`^${label}`) })).toBeNull();
    reset();
  }
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  const ui = mount("/inventory/jq", w);
  await waitFor(() => expect(page()).not.toBeNull());
  fireEvent.click(within(document.querySelector<HTMLElement>("[data-item-actions]")!).getByRole("button", { name: /^Instalar/ }));
  const op = await ui.findByRole("dialog");
  await within(op).findByText("Install jq 1.7.1");
  expect(callsTo(w, "POST", "/api/v1/operations").at(-1)?.body).toMatchObject({ command: ["install"], args: ["jq"] });
});

// SPECSFY: SPEC-0052 AC-015 US-001 FR-006 NFR-001
test("AC-015: Back returns to the list and reloading /inventory/<id> renders the page again", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory/list/all", w);
  const grid = await ui.findByRole("grid", { name: "Itens" });
  fireEvent.click(within(grid).getByRole("link", { name: "Jq" }));
  await ui.findByRole("heading", { level: 1, name: "Jq" });
  expect(location.pathname).toBe("/inventory/jq");
  fireEvent.click(ui.getByRole("link", { name: /Voltar/ }));
  await ui.findByRole("grid", { name: "Itens" });
  reset();

  const uiReload = mount("/inventory/jq", world({ inventory: inventory(), bundles: bundles() }));
  await uiReload.findByRole("heading", { level: 1, name: "Jq" });
});

// SPECSFY: SPEC-0052 AC-016 US-001 FR-006 NFR-002
test("AC-016: the items of a kit page link to /inventory/<id> and Back returns to the kit", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer") } });
  const ui = mount("/inventory/kit-laravel", w);
  const grid = await ui.findByRole("grid", { name: "Ferramentas do kit" });
  const composerLink = within(grid).getByRole("link", { name: /Composer/ });
  expect(composerLink.getAttribute("href")).toBe("/inventory/composer");
  fireEvent.click(composerLink);
  await ui.findByRole("heading", { level: 1, name: "Composer" });
  expect(location.pathname).toBe("/inventory/composer");
  expect(location.search).toBe("");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/inventory/kit-laravel");
});

// SPECSFY: SPEC-0052 AC-017 US-001 FR-006 NFR-002
test("AC-017: legacy /inventory?item=<id> strips query params (spec 0111 DEC-003); an unknown id says so", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer") } });
  const length = history.length;
  mount("/inventory?status=all&item=composer", w);
  await waitFor(() => expect(here()).toBe("/inventory"));
  expect(history.length).toBe(length);
  reset();
  const uiMissing = mount("/inventory/nada", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelector("[data-item-missing]")).toBeTruthy());
  uiMissing.getByText(/não encontrado/i);
});

// SPECSFY: SPEC-0052 AC-018 US-001 FR-006 NFR-001
test("AC-018: ToolPage uses only motion tokens with reduced-motion support and no literal colours", () => {
  const source = read("../src/modules/inventory/ToolPage.tsx");
  expect(source).not.toMatch(/transition-all|transition:\s*all/);
  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  const css = read("../src/styles/app.css");
  expect(css).toMatch(/prefers-reduced-motion: reduce/);
});
