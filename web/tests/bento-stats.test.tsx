/**
 * Spec 0053: the bento of the bundles without progress (no meter, no count,
 * no "Parcial", no list of what is missing; the tools of the bundle and the
 * action "Instalar"), the grid sized by the content of each bundle, and the
 * strip of figures at the top of the Inventory in place of the segmented bar.
 */
import { readFileSync } from "node:fs";
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";
import { bundleSizes } from "../src/modules/inventory/bundles.ts";
import { webMessages as messages } from "../src/i18n/web-messages.ts";
import type { Bundle, BundleItem } from "../src/lib/types.ts";

afterEach(reset);

const cell = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;
const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const main = () => document.querySelector("main") as HTMLElement;

async function bento() {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory", w);
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));
  return { ui, w };
}

// SPECSFY: SPEC-0053 AC-001 US-001 FR-002 FR-003 NFR-002
test("AC-001: each cell shows icon, name, description, the tools and the action, without meter or count", async () => {
  await bento();
  for (const id of ["base", "laravel", "go", "javascript"]) {
    const c = cell(id);
    expect(c.querySelector("[data-cell-icon] svg"), id).not.toBeNull();
    expect(c.querySelector("[data-bundle-name]"), id).not.toBeNull();
    expect(c.querySelector("[data-bundle-description]")?.textContent?.length ?? 0, id).toBeGreaterThan(10);
    expect(c.querySelector('[role="meter"]'), `${id}: meter`).toBeNull();
    expect(c.querySelector("[data-cell-fact]"), `${id}: count`).toBeNull();
    expect(c.textContent ?? "", `${id}: done/total`).not.toMatch(/\d+\s*\/\s*\d+/);
    const tools = within(c).getByRole("list", { name: new RegExp(`^Ferramentas de `) });
    expect(tools.querySelector("code"), `${id}: mono`).not.toBeNull();
  }
  expect(within(cell("laravel")).getByRole("list", { name: "Ferramentas de Laravel" }).textContent).toContain("composer");
  // The data still carries the state: only the cell stops drawing it as progress.
  expect(bundles().bundles[1]!.done).toBe(1);
  // More tools than fit become "mais N".
  reset();
  const many = bundles();
  const extra: BundleItem[] = Array.from({ length: 12 }, (_, i) => ({ id: `tool-${i}`, name: `Tool ${i}`, status: "available", version: "1", method: "mise", counted: true }));
  many.bundles[2] = { ...many.bundles[2]!, items: extra, total: 12, missing: extra.map((t) => t.id) };
  mount("/inventory", world({ inventory: inventory(), bundles: many }));
  await waitFor(() => expect(cell("go")).not.toBeNull());
  expect(cell("go").textContent).toMatch(/mais \d+/);
});

// SPECSFY: SPEC-0053 AC-002 US-001 FR-002 NFR-002
test("AC-002: the partial cell has no badge and the other states keep theirs", async () => {
  await bento();
  expect(cell("laravel").querySelector("[data-state]")).toBeNull();
  expect(cell("laravel").textContent).not.toContain("Parcial");
  expect(cell("base").textContent).toContain("Completo");
  expect(cell("go").textContent).toContain("Não instalado");
  expect(cell("javascript").textContent).toContain("Requer atenção");
  // No cell lists what is missing with a status.
  for (const id of ["base", "laravel", "go", "javascript"]) {
    expect(within(cell(id)).queryByRole("list", { name: /^Falta em/ }), id).toBeNull();
    expect(cell(id).textContent ?? "", id).not.toMatch(/disponível|desatualizado/);
  }
});

// SPECSFY: SPEC-0053 AC-003 US-001 FR-001 NFR-002
test("AC-003: the action says Instalar or Atualizar and installs the bundle", async () => {
  const { w } = await bento();
  const install = within(cell("laravel")).getByRole("button", { name: "Instalar" });
  within(cell("go")).getByRole("button", { name: "Instalar" });
  within(cell("javascript")).getByRole("button", { name: "Atualizar" });
  fireEvent.click(install);
  await waitFor(() => expect(operations(w)[0]).toEqual({ command: ["bundle", "install"], args: ["laravel"], options: {}, dry_run: true }));
  // No text of the web says "install what is missing".
  for (const language of ["pt-BR", "en"] as const) {
    for (const [key, text] of Object.entries(messages[language])) expect([key, /o que falta|what is missing/i.test(text)]).toEqual([key, false]);
  }
  expect(main().textContent).not.toMatch(/o que falta/i);
});

// SPECSFY: SPEC-0053 AC-004 US-001 FR-001 NFR-002
test("AC-004: the detail keeps the state of each item and only changes the label", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory?bundle=laravel", w);
  const detail = within(await ui.findByRole("complementary", { name: "Laravel" }));
  detail.getByText("1 de 4");
  detail.getByRole("meter");
  for (const id of ["php", "composer", "pnpm"]) detail.getByText(id);
  expect(detail.getAllByText("disponível").length).toBeGreaterThan(0);
  fireEvent.click(detail.getByRole("switch", { name: "Instalar pnpm" }));
  fireEvent.click(detail.getByRole("button", { name: "Instalar" }));
  await ui.findByRole("dialog");
  expect(operations(w)[0]).toEqual({ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, dry_run: true });
});

// SPECSFY: SPEC-0053 AC-005 US-001 FR-003 NFR-001
test("AC-005: the grid sizes the cells by their tools, not by their state, and closes every row", () => {
  const base = bundles().bundles[0]!;
  const withTools = (id: string, n: number, state: Bundle["state"]): Bundle => ({ ...base, id, state, items: Array.from({ length: n }, (_, i) => ({ ...base.items[0]!, id: `${id}-${i}` })), total: n });
  // Same number of tools in two states: the same size.
  for (const columns of [4, 6, 8]) {
    const [a, b] = bundleSizes([withTools("a", 5, "partial"), withTools("b", 5, "complete")], columns);
    expect(a!.size, `columns ${columns}`).toBe(b!.size);
  }
  const [one, few, lots] = bundleSizes([withTools("one", 1, "missing"), withTools("few", 6, "missing"), withTools("lots", 17, "missing")], 8);
  expect([one!.size, few!.size, lots!.size]).toEqual(["small", "wide", "large"]);
  // Thirteen bundles with from 1 to 17 tools, as the linux edition has: every row closes.
  const sizes = [17, 6, 4, 2, 1, 1, 3, 11, 5, 4, 3, 2, 6];
  const many = sizes.map((n, i) => withTools(`b${i}`, n, i % 2 ? "partial" : "complete"));
  for (const columns of [1, 4, 6, 8]) {
    const cells = bundleSizes(many, columns);
    const area = cells.reduce((sum, c) => sum + c.span, 0);
    expect(area % columns, `columns ${columns}`).toBe(0);
    for (const c of cells) expect(c.span, `columns ${columns}`).toBeLessThanOrEqual(Math.max(columns, 1));
  }
});

// SPECSFY: SPEC-0053 AC-006 US-002 FR-004 NFR-001
test("AC-006: the top of the Inventory shows figures, without a bar, in every tab", async () => {
  for (const path of ["/inventory", "/inventory?status=all", "/inventory?status=installed"]) {
    mount(path, world({ inventory: inventory(), bundles: bundles() }));
    await waitFor(() => expect(main().querySelectorAll("[data-inv-summary] [data-strip-figure]").length, path).toBe(6));
    const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
    const figures = [...summary.querySelectorAll<HTMLElement>("[data-strip-figure]")];
    expect(figures.map((f) => f.querySelector("dt")?.textContent), path).toEqual(["Instalados", "Desatualizados", "Com falha", "Disponíveis", "Outro gerenciador", "Pacotes"]);
    expect(figures.map((f) => f.querySelector("dd")?.textContent), path).toEqual(["3", "1", "1", "1", "0", "4"]);
    expect(summary.querySelector('[data-chart="distribution"]'), path).toBeNull();
    expect(summary.querySelector('[role="meter"]'), path).toBeNull();
    expect(main().querySelectorAll('[data-chart="distribution"]').length, path).toBe(0);
    const link = (label: string) => within(summary).getByRole("link", { name: label }).getAttribute("href");
    expect(link("Instalados")).toBe("/inventory?status=installed");
    expect(link("Desatualizados")).toBe("/inventory?status=problems");
    expect(link("Com falha")).toBe("/inventory?status=problems");
    expect(link("Disponíveis")).toBe("/inventory?status=actionable");
    expect(link("Pacotes")).toBe("/inventory");
    reset();
  }
});

// SPECSFY: SPEC-0053 AC-007 US-002 FR-004 NFR-002
test("AC-007: the explanation of the statuses and the badge of the system stay; without bundles the strip has five figures", async () => {
  const data = inventory();
  data.categories[0]!.items.push({ id: "git", name: "Git", description: { en: "git", "pt-BR": "git" }, version: "2", status: "system", method: "preinstalled" });
  const ui = mount("/inventory", world({ inventory: data, bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());
  const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
  expect(summary.textContent).toContain("debian");
  const toggle = within(summary).getByRole("button", { name: "O que cada status quer dizer" });
  fireEvent.click(toggle);
  const legend = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(legend.hidden).toBe(false);
  expect(legend.querySelector('[data-status="system"]')).not.toBeNull();
  void ui;
  reset();
  // Windows and WSL have no bundles: the five figures of the items, the list as the view.
  mount("/inventory", world({ inventory: inventory() }));
  await waitFor(() => expect(main().querySelectorAll("[data-inv-summary] [data-strip-figure]").length).toBe(5));
  expect(main().querySelector("[data-inv-summary]")?.textContent).not.toContain("Pacotes");
});

// SPECSFY: SPEC-0053 AC-011 US-001 US-002 FR-002 FR-003 FR-004 FR-006 NFR-001
test("AC-011: the bundles journey checks the bento and the strip in four widths and both themes", () => {
  const read = (file: string) => readFileSync(new URL(`../e2e/${file}`, import.meta.url), "utf8");
  expect(read("run.ts")).toMatch(/const ORDER = \[[^\]]*"bundles"/);
  const journey = read("bundles.e2e.ts");
  for (const width of ["390", "1366", "1920", "2560"]) expect(journey).toContain(width);
  for (const word of ["dark", "light", "buraco", "Parcial", '[role="meter"]', "data-strip-figure", "inventario-pacotes.png", "inventario-pacote.png"]) expect(journey, word).toContain(word);
  expect(journey).not.toContain("Instalar o que falta");
});
