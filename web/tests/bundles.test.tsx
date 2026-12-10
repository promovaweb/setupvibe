/**
 * The Bundles tab of the Inventory (spec 0051, updated to uniform card grid
 * and dedicated `/inventory/kit-<id>` page by spec 0058): the first tab, the
 * uniform 1/2/3-column grid, tool tags, the kit page with Switch exclusion,
 * the install through the operation dialog and reduced motion.
 */
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";
import { BUNDLE_ICON_COMPONENTS, primaryOf, toolTagsOf } from "../src/modules/inventory/bundles.ts";
import { BUNDLE_ICONS } from "../../shared/bundles.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0051 AC-014 US-001 FR-006 NFR-003
test("AC-014: Bundles is the first tab of /inventory and the old tabs keep their addresses", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  let ui = mount("/inventory", w);
  const tab = await ui.findByRole("tab", { name: /^Kits/ });
  expect(tab.getAttribute("aria-selected")).toBe("true");
  const tabs = ui.getAllByRole("tab").map((t) => t.textContent ?? "");
  expect(tabs[0]).toMatch(/^Kits/);
  expect(tabs.slice(1).map((t) => t.replace(/\d+$/, ""))).toEqual(["Todos", "Para instalar", "Instalados", "Com problema"]);
  await waitFor(() => expect(document.querySelector("[data-bundle-grid]")).not.toBeNull());
  // Todos is now ?status=all; the other tabs keep their addresses.
  fireEvent.click(ui.getAllByRole("tab")[1]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory?status=all"));
  await ui.findByRole("grid", { name: "Itens" });
  fireEvent.click(ui.getAllByRole("tab")[3]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory?status=installed"));
  fireEvent.click(ui.getAllByRole("tab")[0]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory"));
  await waitFor(() => expect(document.querySelector("[data-bundle-grid]")).not.toBeNull());
  reset();
  // The old list addresses open the list as before (while ?item= redirects to /inventory/<id> per spec 0072).
  for (const path of ["/inventory?status=installed", "/inventory?category=devops", "/inventory?status=all"]) {
    ui = mount(path, world({ inventory: inventory(), bundles: bundles() }));
    await ui.findByRole("grid", { name: "Itens" });
    expect(document.querySelector("[data-bundle-grid]")).toBeNull();
    reset();
  }
});

// SPECSFY: SPEC-0051 AC-015 US-001 FR-006 FR-002 NFR-002
test("AC-015: each card shows icon, name, description, tool tags, summarized state, Details button and main action", async () => {
  const ui = mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelector("[data-bundle-cell=laravel]")).not.toBeNull());
  const cell = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;
  for (const id of ["base", "laravel", "go"]) {
    const c = within(cell(id));
    expect(cell(id).querySelector("[data-cell-icon] svg")).not.toBeNull();
    expect(c.queryByRole("meter")).toBeNull();
    expect(cell(id).querySelector("[data-bundle-tool-tag]")).not.toBeNull();
    expect(cell(id).querySelector("[data-state]")).not.toBeNull();
    expect(cell(id).querySelector("[data-bundle-description]")?.textContent?.length).toBeGreaterThan(10);
  }
  expect(within(cell("base")).getByText("Base")).toBeDefined();
  expect(within(cell("laravel")).getByRole("list", { name: "Ferramentas de Laravel" }).textContent).toContain("Composer");
  expect(primaryOf(bundles().bundles[0]!)).toBe("view");
  expect(within(cell("base")).getByRole("link", { name: "Detalhes" }).getAttribute("href")).toBe("/inventory/kit-base");
  expect(within(cell("laravel")).getByRole("button", { name: "Instalar" })).toBeDefined();
  expect(within(cell("go")).getByRole("button", { name: /^Instalar/ })).toBeDefined();
  expect(cell("base").textContent).toContain("Completo");
  expect(cell("go").textContent).toContain("Não instalado");
  void ui;
});

// SPECSFY: SPEC-0051 AC-016 US-001 FR-006 NFR-002
test("AC-016: uniform 1/2/3-column grid wraps names cleanly and slices tool tags at 5", async () => {
  const laravel = bundles().bundles[1]!;
  expect(toolTagsOf(laravel).visible.length).toBe(4);
  expect(toolTagsOf(laravel).remaining).toBe(0);
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => {
    const names = document.querySelectorAll("[data-bundle-name]");
    expect(names.length).toBe(4);
    for (const name of names) expect(name.className).not.toContain("truncate");
    const grid = document.querySelector("[data-bundle-grid]")!;
    expect(grid.className).toContain("grid-cols-1");
    expect(grid.className).toContain("@xl:grid-cols-2");
    expect(grid.className).toContain("@4xl:grid-cols-3");
  });
});

// SPECSFY: SPEC-0051 AC-017 US-002 FR-006 NFR-001
test("AC-017: the kit page leaves items out and installs through the operation dialog", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "composer", description: "Install composer" }];
  const ui = mount("/inventory/kit-laravel", w);
  await ui.findByRole("heading", { level: 1, name: "Laravel" });
  const grid = await ui.findByRole("grid", { name: "Ferramentas do kit" });
  for (const id of ["php", "composer", "pnpm"]) expect(grid.textContent).toContain(id);
  const pnpm = ui.getByRole("switch", { name: "Instalar pnpm" });
  expect(pnpm.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(pnpm);
  expect(pnpm.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(ui.getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: /Laravel/ }));
  await dialog.findByText("Install composer");
  expect(operations(w)).toEqual([{ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(operations(w).at(-1)).toMatchObject({ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, confirm: true }));
  // Update appears for an outdated item and runs update with those items.
  reset();
  const w2 = world({ inventory: inventory(), bundles: bundles() });
  const ui2 = mount("/inventory/kit-javascript", w2);
  await ui2.findByRole("heading", { level: 1, name: "Node e JavaScript" });
  fireEvent.click(ui2.getByRole("button", { name: /Atualizar/ }));
  await ui2.findByRole("dialog");
  expect(operations(w2)[0]).toEqual({ command: ["update"], args: ["node"], options: {}, dry_run: true });
});

// SPECSFY: SPEC-0051 AC-023 US-001 FR-006 NFR-002
test("AC-023: the cards enter by the motion tokens and every icon key has a distinct component", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));
  for (const cell of document.querySelectorAll<HTMLElement>("[data-bundle-cell]")) {
    expect(cell.className).toContain("enter-rise");
    expect(cell.style.getPropertyValue("--enter")).not.toBe("");
    expect(cell.className).toContain("motion-safe:hover:-translate-y-0.5");
  }
  expect(Object.keys(BUNDLE_ICON_COMPONENTS).sort()).toEqual([...BUNDLE_ICONS].sort());
  expect(new Set(Object.values(BUNDLE_ICON_COMPONENTS)).size).toBe(BUNDLE_ICONS.length);
});

// SPECSFY: SPEC-0051 AC-022 US-001 US-002 FR-006 NFR-002
test("AC-022: the bundles journey runs in the e2e runner on the isolated service, in four widths and both themes", () => {
  const read = (file: string) => readFileSync(new URL(`../e2e/${file}`, import.meta.url), "utf8");
  expect(read("run.ts")).toMatch(/const ORDER = \[[^\]]*"bundles"/);
  const journey = read("bundles.e2e.ts");
  for (const width of ["390", "1366", "1920", "2560"]) expect(journey).toContain(width);
  for (const word of ["dark", "light", "Instalar", "bundle", "install"]) expect(journey).toContain(word);
});
