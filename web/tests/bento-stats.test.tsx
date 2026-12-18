/**
 * Spec 0053 + Spec 0058: the uniform card grid of the bundles (replacing the
 * bento of 0053), the action "Instalar" (never "Instalar o que falta"), and
 * the strip of figures at the top of the Inventory in place of the segmented bar.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";
import { webMessages as messages } from "../src/i18n/web-messages.ts";
import type { BundleItem } from "../src/lib/types.ts";

afterEach(reset);

const cell = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;
const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const main = () => document.querySelector("main") as HTMLElement;

async function grid() {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory", w);
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));
  return { ui, w };
}

// SPECSFY: SPEC-0053 AC-001 AC-002 US-001 US-002 FR-002 FR-003 FR-004 NFR-001 NFR-002
test("AC-001: each card shows icon, name, description, tool tags, summarized count, Details and main action without meter", async () => {
  await grid();
  for (const id of ["base", "laravel", "go", "javascript"]) {
    const c = cell(id);
    expect(c.querySelector("[data-cell-icon] svg"), id).not.toBeNull();
    expect(c.querySelector("[data-bundle-name]"), id).not.toBeNull();
    expect(c.querySelector("[data-bundle-description]")?.textContent?.length ?? 0, id).toBeGreaterThan(10);
    expect(c.querySelector('[role="meter"]'), `${id}: meter`).toBeNull();
    const tools = within(c).getByRole("list", { name: new RegExp(`^Ferramentas de `) });
    expect(tools.querySelector("[data-bundle-tool-tag]"), `${id}: tag`).not.toBeNull();
  }
  // More than 5 tools become "+N".
  reset();
  const many = bundles();
  const extra: BundleItem[] = Array.from({ length: 12 }, (_, i) => ({ id: `tool-${i}`, name: `Tool ${i}`, status: "available", version: "1", method: "mise", counted: true }));
  many.bundles[2] = { ...many.bundles[2]!, items: extra, total: 12, missing: extra.map((t) => t.id) };
  mount("/inventory", world({ inventory: inventory(), bundles: many }));
  await waitFor(() => expect(cell("go")).not.toBeNull());
  expect(cell("go").querySelector("[data-more]")?.textContent).toBe("+7");
});

// SPECSFY: SPEC-0053 AC-003 AC-004 US-001 FR-001 FR-002 FR-003 NFR-002
test("AC-003: the action says Instalar or Atualizar and installs the bundle", async () => {
  const { w } = await grid();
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

// SPECSFY: SPEC-0053 AC-006 AC-005 AC-011 US-001 US-002 FR-002 FR-003 FR-004 FR-006 NFR-001
test("AC-006: the top of the Inventory shows figures, without a bar, in every tab", async () => {
  for (const path of ["/inventory", "/inventory?status=all", "/inventory?status=installed"]) {
    mount(path, world({ inventory: inventory(), bundles: bundles() }));
    await waitFor(() => expect(main().querySelectorAll("[data-inv-summary] [data-strip-figure]").length, path).toBe(6));
    const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
    const figures = [...summary.querySelectorAll<HTMLElement>("[data-strip-figure]")];
    expect(figures.map((f) => f.querySelector("dt")?.textContent), path).toEqual(["Instalados", "Desatualizados", "Com falha", "Disponíveis", "Outro gerenciador", "Kits"]);
    expect(figures.map((f) => f.querySelector("dd")?.textContent), path).toEqual(["3", "1", "1", "1", "0", "4"]);
    expect(summary.querySelector('[data-chart="distribution"]'), path).toBeNull();
    expect(summary.querySelector('[role="meter"]'), path).toBeNull();
    expect(main().querySelectorAll('[data-chart="distribution"]').length, path).toBe(0);
    const link = (label: string) => within(summary).getByRole("link", { name: label }).getAttribute("href");
    expect(link("Instalados")).toBe("/inventory?status=installed");
    expect(link("Desatualizados")).toBe("/inventory?status=problems");
    expect(link("Com falha")).toBe("/inventory?status=problems");
    expect(link("Disponíveis")).toBe("/inventory?status=actionable");
    expect(link("Kits")).toBe("/inventory");
    reset();
  }
});

// SPECSFY: SPEC-0053 AC-007 US-002 FR-004 NFR-001 NFR-002
test("AC-007: the explanation of the statuses and the badge of the system stay; without bundles the strip has five figures", async () => {
  const data = inventory();
  data.categories[0]!.items.push({ id: "git", name: "Git", description: { en: "git", "pt-BR": "git" }, version: "2", status: "system", method: "preinstalled" });
  const ui = mount("/inventory", world({ inventory: data, bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());
  const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
  expect(summary.textContent).toContain("debian");
  // Spec 0074: legend toggle sits in PageHeader actions, outside the summary strip.
  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  fireEvent.click(toggle);
  const legend = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(legend.hidden).toBe(false);
  expect(legend.querySelector('[data-status="system"]')).not.toBeNull();
  void ui;
  reset();
  // Windows and WSL have no bundles: the five figures of the items, the list as the view.
  mount("/inventory", world({ inventory: inventory() }));
  await waitFor(() => expect(main().querySelectorAll("[data-inv-summary] [data-strip-figure]").length).toBe(5));
  expect(main().querySelector("[data-inv-summary]")?.textContent).not.toContain("Kits");
});
