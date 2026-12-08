/**
 * The drawer of an item of the Inventory (spec 0052): clicking the name opens
 * the sheet over the list without leaving the page; the item lives in the
 * address; the sheet shows the long description, the facts of the machine,
 * safe links, the relations, the bundles and the command; the actions go
 * through the operation dialog; focus, Esc, back and reload behave as a
 * dialog; the bundle detail opens it too; the old item page leads to it.
 */
import { existsSync, readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory, itemInfo } from "./modules/fixtures.ts";

afterEach(reset);

const drawer = () => document.querySelector<HTMLElement>("dialog[data-item-drawer]");
const here = () => location.pathname + location.search;
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

// SPECSFY: SPEC-0052 AC-012 US-001 FR-006 NFR-001
test("AC-012: clicking the name opens the drawer over the list, keeping the tab, the marks and the list", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory?status=installed", w);
  const grid = await ui.findByRole("grid", { name: "Itens" });
  fireEvent.click(within(grid).getByRole("switch", { name: "Marcar kubectl" }));
  fireEvent.click(within(grid).getByRole("link", { name: "Btop" }));
  await waitFor(() => expect(drawer()).not.toBeNull());
  const dialog = drawer()!;
  expect(dialog.getAttribute("role")).toBe("dialog");
  const title = document.getElementById(dialog.getAttribute("aria-labelledby") ?? "");
  expect(title?.textContent).toBe("Btop");
  expect(here()).toBe("/inventory?status=installed&item=btop");
  // Behind it, the same tab, the same mark and the same list.
  expect(ui.getAllByRole("tab", { hidden: true }).find((t) => t.getAttribute("aria-selected") === "true")?.textContent).toMatch(/^Instalados/);
  expect(within(grid).getByRole("switch", { name: "Marcar kubectl", hidden: true }).getAttribute("aria-checked")).toBe("true");
  expect(document.contains(grid)).toBe(true);
  // The old side panel is gone: the sheet is the dialog.
  expect(document.querySelector('[role="complementary"]')).toBeNull();
});

// SPECSFY: SPEC-0052 AC-013 US-001 FR-006 NFR-003
test("AC-013: the drawer shows the whole sheet, with safe links, relations, bundles and the command to copy", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer"), php: itemInfo("php") } });
  mount("/inventory?status=all&item=composer", w);
  await waitFor(() => expect(drawer()?.querySelector("[data-item-details]")).toBeTruthy());
  const d = within(drawer()!);
  expect(drawer()!.querySelector("[data-item-icon] svg")).not.toBeNull();
  d.getByText("Linguagens");
  expect(drawer()!.querySelector("[data-status-badge]")?.textContent).toMatch(/instalado/i);
  expect(drawer()!.querySelector("[data-item-details]")?.textContent).toContain("gerenciador de dependências do PHP");
  for (const text of ["2.8.4", "2.8.3", "composer (oficial)", "/home/ana/.local/bin/composer"]) d.getByText(text, { exact: false });
  expect(drawer()!.textContent).toMatch(/01\/12\/2026|1 de dez/);
  for (const name of [/Site oficial/, /Documentação/]) {
    const link = d.getByRole("link", { name });
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("href")).toMatch(/^https:\/\//);
  }
  expect(d.getByRole("link", { name: /Laravel/ }).getAttribute("href")).toBe("/inventory?bundle=laravel");
  d.getByRole("button", { name: "Copiar" });
  d.getByText("setupvibe linux remove composer");
  // A dependency opens its own sheet in the same drawer.
  fireEvent.click(d.getByRole("button", { name: /php/ }));
  await waitFor(() => expect(here()).toBe("/inventory?status=all&item=php"));
  await waitFor(() => expect(document.getElementById(drawer()!.getAttribute("aria-labelledby") ?? "")?.textContent).toBe("PHP"));
  within(drawer()!).getByText("laravel-installer", { exact: false });
});

// SPECSFY: SPEC-0052 AC-014 US-001 FR-006 NFR-002
test("AC-014: the actions follow the status and open the operation dialog with the terminal command", async () => {
  for (const [id, labels, absent] of [["jq", ["Instalar"], ["Atualizar", "Remover"]], ["node", ["Atualizar", "Remover"], ["Instalar"]], ["docker", ["Instalar", "Remover"], ["Atualizar"]]] as const) {
    mount(`/inventory?status=all&item=${id}`, world({ inventory: inventory(), bundles: bundles() }));
    await waitFor(() => expect(drawer()?.querySelector("[data-item-details]")).toBeTruthy());
    const footer = drawer()!.querySelector<HTMLElement>("[data-item-actions]")!;
    for (const label of labels) within(footer).getByRole("button", { name: new RegExp(`^${label}`) });
    for (const label of absent) expect(within(footer).queryByRole("button", { name: new RegExp(`^${label}`) })).toBeNull();
    reset();
  }
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  const ui = mount("/inventory?status=all&item=jq", w);
  await waitFor(() => expect(drawer()?.querySelector("[data-item-actions]")).toBeTruthy());
  fireEvent.click(within(drawer()!.querySelector<HTMLElement>("[data-item-actions]")!).getByRole("button", { name: /^Instalar/ }));
  const op = await ui.findByRole("dialog");
  await within(op).findByText("Install jq 1.7.1");
  // One dialog at a time: the drawer waits behind the operation and comes back after it.
  expect(drawer()).toBeNull();
  expect(callsTo(w, "POST", "/api/v1/operations").at(-1)?.body).toMatchObject({ command: ["install"], args: ["jq"] });
});

// SPECSFY: SPEC-0052 AC-015 US-001 FR-006 NFR-001
test("AC-015: Esc closes and gives the focus back, back closes, a reload opens it again", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory?status=all", w);
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const name = within(grid).getByRole("link", { name: "Jq" });
  name.focus();
  fireEvent.click(name);
  await waitFor(() => expect(drawer()).not.toBeNull());
  fireEvent.keyDown(window, { key: "Escape" });
  await waitFor(() => expect(drawer()).toBeNull());
  expect(here()).toBe("/inventory?status=all");
  await waitFor(() => expect(document.activeElement?.closest("[data-row=jq]")).not.toBeNull());

  fireEvent.click(within(grid).getByRole("link", { name: "Jq" }));
  await waitFor(() => expect(drawer()).not.toBeNull());
  history.back();
  // The popstate of the test DOM arrives on a timer: give it one before reading the page.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await waitFor(() => expect(drawer()).toBeNull());
  expect(here()).toBe("/inventory?status=all");
  reset();

  mount("/inventory?status=all&item=jq", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(drawer()).not.toBeNull());
});

// SPECSFY: SPEC-0052 AC-016 US-001 FR-006 NFR-002
test("AC-016: the items of a bundle detail open the drawer, and closing it brings the detail back", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer") } });
  mount("/inventory?bundle=laravel", w);
  const item = await waitFor(() => {
    const found = document.querySelector<HTMLElement>("[data-bundle-item=composer]");
    expect(found).not.toBeNull();
    return found!;
  });
  fireEvent.click(within(item).getByRole("button", { name: /Composer/ }));
  await waitFor(() => expect(drawer()).not.toBeNull());
  expect(here()).toBe("/inventory?bundle=laravel&item=composer");
  fireEvent.click(within(drawer()!).getByRole("button", { name: "Fechar detalhes" }));
  await waitFor(() => expect(drawer()).toBeNull());
  expect(here()).toBe("/inventory?bundle=laravel");
  expect(document.querySelector("[data-bundle-item=composer]")).not.toBeNull();
});

// SPECSFY: SPEC-0052 AC-017 US-001 FR-006 NFR-002
test("AC-017: /inventory/:id redirects to the list with the drawer open; an unknown id says so", async () => {
  const w = world({ inventory: inventory(), bundles: bundles(), items: { composer: itemInfo("composer") } });
  const length = history.length;
  mount("/inventory/composer", w);
  await waitFor(() => expect(here()).toBe("/inventory?status=all&item=composer"));
  await waitFor(() => expect(drawer()).not.toBeNull());
  expect(history.length).toBe(length);
  reset();
  mount("/inventory/nada", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(drawer()?.querySelector("[data-item-missing]")).toBeTruthy());
  within(drawer()!).getByText(/não encontrado/i);
});

// SPECSFY: SPEC-0052 AC-018 US-001 FR-006 NFR-001
test("AC-018: the drawer moves only by motion tokens with a still version, and takes the whole phone screen with a close button", () => {
  const source = read("../src/modules/inventory/ItemDrawer.tsx");
  const tokens = (source.match(/"[^"]*"/g) ?? []).flatMap((text) => text.slice(1, -1).split(/\s+/));
  const moving = tokens.filter((token) => /(?:^|:)(?:transition|animate-)/.test(token));
  for (const token of moving) expect(token).toMatch(/^motion-(?:safe|reduce):/);
  expect(source).toContain('variant="side"');
  expect(source).toContain("closeLabel");
  const dialog = read("../src/components/ui/dialog.tsx");
  expect(dialog).toMatch(/variant === "side" &&\s*"[^"]*h-dvh[^"]*w-\[min\([\d.]+rem,100vw\)\]/);
  const css = read("../src/styles/app.css");
  expect(css).toMatch(/@utility drawer-in/);
  expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.drawer-in\[open\]/);
  expect(dialog).toMatch(/variant === "side" \? "drawer-in" : "dialog-in"/);
});

// SPECSFY: SPEC-0052 AC-019 US-001 FR-006 FR-007 NFR-001
test("AC-019: the drawer journey is wired into the e2e runner with the captures of the three states", () => {
  const journey = new URL("../e2e/item-drawer.e2e.ts", import.meta.url);
  expect(existsSync(journey)).toBe(true);
  const text = readFileSync(journey, "utf8");
  for (const width of ["390", "1366", "1920"]) expect(text).toContain(width);
  for (const word of ["dark", "light", "installed", "available", "failed", "Escape"]) expect(text).toContain(word);
  expect(read("../e2e/run.ts")).toContain('"item-drawer"');
});
