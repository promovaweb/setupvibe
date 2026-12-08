/**
 * The Bundles tab of the Inventory (spec 0051): the first tab, the bento,
 * its sizes and rows, the bundle detail with the Switch of each item, the
 * install through the operation dialog and the reduced motion.
 */
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";
import { bundleSizes, primaryOf } from "../src/modules/inventory/bundles.ts";
import { BUNDLE_ICON_COMPONENTS } from "../src/modules/inventory/bundles.ts";
import { BUNDLE_ICONS } from "../../shared/bundles.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0051 AC-014 US-001 FR-006 NFR-003
test("AC-014: Bundles is the first tab of /inventory and the old tabs keep their addresses", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  let ui = mount("/inventory", w);
  const tab = await ui.findByRole("tab", { name: /^Pacotes/ });
  expect(tab.getAttribute("aria-selected")).toBe("true");
  const tabs = ui.getAllByRole("tab").map((t) => t.textContent ?? "");
  expect(tabs[0]).toMatch(/^Pacotes/);
  expect(tabs.slice(1).map((t) => t.replace(/\d+$/, ""))).toEqual(["Todos", "Para instalar", "Instalados", "Com problema"]);
  await waitFor(() => expect(document.querySelector("[data-bundle-bento]")).not.toBeNull());
  // Todos is now ?status=all; the other tabs keep their addresses.
  fireEvent.click(ui.getAllByRole("tab")[1]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory?status=all"));
  await ui.findByRole("grid", { name: "Itens" });
  fireEvent.click(ui.getAllByRole("tab")[3]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory?status=installed"));
  fireEvent.click(ui.getAllByRole("tab")[0]!);
  await waitFor(() => expect(location.pathname + location.search).toBe("/inventory"));
  await waitFor(() => expect(document.querySelector("[data-bundle-bento]")).not.toBeNull());
  reset();
  // The old addresses open the list as before.
  for (const path of ["/inventory?status=installed", "/inventory?category=devops", "/inventory?item=docker", "/inventory?status=all"]) {
    ui = mount(path, world({ inventory: inventory(), bundles: bundles() }));
    await ui.findByRole("grid", { name: "Itens" });
    expect(document.querySelector("[data-bundle-bento]")).toBeNull();
    reset();
  }
});

// SPECSFY: SPEC-0051 AC-015 US-001 FR-006 FR-002 NFR-002
test("AC-015: each cell shows icon, name, description, tools, state and the main action (no meter since spec 0053)", async () => {
  const ui = mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelector("[data-bundle-cell=laravel]")).not.toBeNull());
  const cell = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;
  for (const id of ["base", "laravel", "go"]) {
    const c = within(cell(id));
    expect(cell(id).querySelector("[data-cell-icon] svg")).not.toBeNull();
    expect(c.queryByRole("meter")).toBeNull();
    expect(cell(id).querySelector("[data-bundle-tools] code")).not.toBeNull();
    // Spec 0053: the partial bundle (laravel) has no badge.
    expect(cell(id).querySelector("[data-state]") === null).toBe(id === "laravel");
    expect(cell(id).querySelector("[data-bundle-description]")?.textContent?.length).toBeGreaterThan(10);
  }
  expect(within(cell("base")).getByText("Base")).toBeDefined();
  expect(cell("base").textContent).not.toContain("3/3");
  // Spec 0053: the size comes from the tools; four tools make a wide cell, three or fewer a small one.
  expect(cell("laravel").getAttribute("data-size")).toBe("wide");
  expect(cell("javascript").getAttribute("data-size")).toBe("small");
  expect(within(cell("laravel")).getByRole("list", { name: "Ferramentas de Laravel" }).textContent).toContain("composer");
  expect(primaryOf(bundles().bundles[0]!)).toBe("view");
  expect(within(cell("base")).getByRole("link", { name: /Ver/ })).toBeDefined();
  expect(within(cell("laravel")).getByRole("button", { name: "Instalar" })).toBeDefined();
  expect(within(cell("go")).getByRole("button", { name: /^Instalar/ })).toBeDefined();
  // The words of the state, not only the colour.
  expect(cell("base").textContent).toContain("Completo");
  expect(cell("laravel").textContent).not.toContain("Parcial");
  expect(cell("go").textContent).toContain("Não instalado");
  void ui;
});

// SPECSFY: SPEC-0051 AC-016 US-001 FR-006 NFR-002
test("AC-016: the bento closes its rows at every column count and keeps one column on a phone", () => {
  const views = bundles().bundles;
  // Thirteen bundles in mixed states, as the linux edition has.
  const many = Array.from({ length: 13 }, (_, i) => ({ ...views[i % views.length]!, id: `b${i}` }));
  for (const columns of [1, 4, 6, 8]) {
    const sizes = bundleSizes(many, columns);
    const area = sizes.reduce((sum, s) => sum + s.span, 0);
    expect(area % columns, `columns ${columns}`).toBe(0);
    if (columns === 1) expect(sizes.every((s) => s.size === "small" || s.size === "wide" || s.size === "large")).toBe(true);
  }
  // A small cell never hides its name: the name wraps instead of being cut.
  const ui = mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  return waitFor(() => {
    const names = document.querySelectorAll("[data-bundle-name]");
    expect(names.length).toBe(4);
    for (const name of names) expect(name.className).not.toContain("truncate");
    const grid = document.querySelector("[data-bundle-bento]")!;
    expect(grid.className).toContain("grid-cols-1");
    void ui;
  });
});

// SPECSFY: SPEC-0051 AC-017 US-002 FR-006 NFR-001
test("AC-017: the detail leaves items out and installs through the operation dialog", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "composer", description: "Install composer" }];
  const ui = mount("/inventory?bundle=laravel", w);
  const detail = within(await ui.findByRole("complementary", { name: "Laravel" }));
  for (const id of ["php", "composer", "pnpm"]) detail.getByText(id);
  const pnpm = detail.getByRole("switch", { name: "Instalar pnpm" });
  expect(pnpm.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(pnpm);
  expect(pnpm.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(detail.getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: /Laravel/ }));
  await dialog.findByText("Install composer");
  expect(operations(w)).toEqual([{ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(operations(w).at(-1)).toMatchObject({ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, confirm: true }));
  // Update appears for an outdated item and runs update with those items.
  reset();
  const w2 = world({ inventory: inventory(), bundles: bundles() });
  const ui2 = mount("/inventory?bundle=javascript", w2);
  const js = within(await ui2.findByRole("complementary", { name: "Node e JavaScript" }));
  fireEvent.click(js.getByRole("button", { name: /Atualizar/ }));
  await ui2.findByRole("dialog");
  expect(operations(w2)[0]).toEqual({ command: ["update"], args: ["node"], options: {}, dry_run: true });
});

// SPECSFY: SPEC-0051 AC-023 US-001 FR-006 NFR-002
test("AC-023: the cells enter by the motion tokens and every icon key has a component", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));
  for (const cell of document.querySelectorAll<HTMLElement>("[data-bundle-cell]")) {
    expect(cell.className).toContain("enter-rise");
    expect(cell.style.getPropertyValue("--enter")).not.toBe("");
    expect(cell.className).toContain("motion-safe:hover:-translate-y-0.5");
  }
  expect(Object.keys(BUNDLE_ICON_COMPONENTS).sort()).toEqual([...BUNDLE_ICONS].sort());
});

// SPECSFY: SPEC-0051 AC-022 US-001 US-002 FR-006 NFR-002
test("AC-022: the bundles journey runs in the e2e runner on the isolated service, in four widths and both themes", () => {
  // The journey itself drives a real browser (web/e2e/bundles.e2e.ts); this case keeps it wired to the runner.
  const read = (file: string) => readFileSync(new URL(`../e2e/${file}`, import.meta.url), "utf8");
  expect(read("run.ts")).toMatch(/const ORDER = \[[^\]]*"bundles"/);
  const journey = read("bundles.e2e.ts");
  for (const width of ["390", "1366", "1920", "2560"]) expect(journey).toContain(width);
  for (const word of ["dark", "light", "buraco", "Instalar", "bundle", "install"]) expect(journey).toContain(word);
});
