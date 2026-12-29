/**
 * Spec 0058: uniform 1/2/3-column grid of kit cards on the Bundles tab of the
 * Inventory (replacing the asymmetric bento of spec 0053) and the dedicated
 * kit page at `/inventory/kits/:id` with its full tools table.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";
import type { BundleItem, BundlesData } from "../src/lib/types.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const card = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;

function richBundles(): BundlesData {
  const base = bundles();
  const manyTools: BundleItem[] = [
    { id: "build-deps", name: "Build deps", status: "installed", version: "1.0.0", installed: "1.0.0", method: "apt", counted: true },
    { id: "mise", name: "mise", status: "installed", version: "2026.1.0", installed: "2026.1.0", method: "script", counted: true },
    { id: "zsh", name: "Zsh", status: "installed", version: "5.9", installed: "5.9", method: "apt", counted: true },
    { id: "tmux", name: "tmux", status: "available", version: "3.5", method: "apt", counted: true },
    { id: "jq", name: "jq", status: "outdated", version: "1.7.1", installed: "1.6", method: "mise", counted: true },
    { id: "ripgrep", name: "ripgrep", status: "available", version: "14.1.0", method: "mise", counted: true },
    { id: "fd", name: "fd", status: "available", version: "10.2.0", method: "mise", counted: true },
  ];
  base.bundles[0] = {
    ...base.bundles[0]!,
    items: manyTools,
    total: 7,
    done: 3,
    missing: ["tmux", "ripgrep", "fd"],
    outdated: ["jq"],
    failed: [],
    state: "attention",
  };
  return base;
}

// SPECSFY: SPEC-0058 AC-001 US-001 FR-001 FR-002 NFR-001 NFR-002
test("AC-001: uniform 1/2/3-column grid without asymmetric bento spans or grid-flow-dense", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: richBundles() }));
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));
  const grid = document.querySelector<HTMLElement>("[data-bundle-grid]")!;
  expect(grid).not.toBeNull();
  expect(grid.className).toContain("grid-cols-1");
  expect(grid.className).toMatch(/@xl:grid-cols-2|lg:grid-cols-2/);
  expect(grid.className).toMatch(/@4xl:grid-cols-3|xl:grid-cols-3/);
  expect(grid.className).not.toContain("grid-flow-dense");
  expect(grid.className).not.toMatch(/grid-cols-4|grid-cols-6|grid-cols-8/);
  for (const el of document.querySelectorAll<HTMLElement>("[data-bundle-cell]")) {
    expect(el.className).not.toMatch(/col-span-/);
    expect(el.className).toContain("h-full");
  }
});

// SPECSFY: SPEC-0058 AC-002 US-001 FR-001 FR-002 NFR-002
test("AC-002: each card shows cover, title, description, summarized state, Details button and main action", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: richBundles() }));
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));

  const baseCard = card("base");
  expect(baseCard.querySelector("[data-cell-icon] svg")).not.toBeNull();
  expect(baseCard.querySelector("[data-bundle-name]")?.textContent).toBe("Base");
  expect(baseCard.querySelector("[data-bundle-description]")?.textContent?.length).toBeGreaterThan(10);
  // The tools of the kit are on its page, not on the card; the two actions share the whole width.
  expect(document.querySelector("[data-bundle-grid] [data-bundle-tool-tag], [data-bundle-grid] ul")).toBeNull();
  expect(baseCard.querySelector("[data-bundle-actions]")!.className).toContain("grid-cols-2");
  expect(baseCard.querySelector("[data-bundle-summary]")?.textContent).toMatch(/3\s+de\s+7/);
  const baseDetails = within(baseCard).getByRole("link", { name: "Detalhes" });
  expect(baseDetails.getAttribute("href")).toBe("/inventory/kit-base");
  within(baseCard).getByRole("button", { name: "Instalar" });

  const laravelCard = card("laravel");
  expect(laravelCard.querySelector("[data-kit-cover=laravel]")).not.toBeNull();
  expect(laravelCard.querySelector("[data-bundle-summary]")?.textContent).toMatch(/1\s+de\s+4/);
  expect(within(laravelCard).getByRole("link", { name: "Detalhes" }).getAttribute("href")).toBe("/inventory/kit-laravel");

  const goCard = card("go");
  expect(goCard.querySelector("[data-kit-cover=go]")).not.toBeNull();
  expect(goCard.querySelector("[data-bundle-summary]")?.textContent).toMatch(/0\s+de\s+1/);
});

// SPECSFY: SPEC-0058 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: handles loading, error and edition without bundles gracefully", async () => {
  const ui = mount("/inventory", world({ inventory: undefined, bundles: undefined }));
  await ui.findByText(/Não deu para ler o inventário/);
  ui.getByRole("button", { name: "Tentar de novo" });
  reset();

  // Edition without bundles (404) falls back to the item list.
  const ui2 = mount("/inventory", world({ inventory: inventory(), bundles: undefined }));
  await ui2.findByRole("grid", { name: "Itens" });
  expect(document.querySelector("[data-bundle-grid]")).toBeNull();
});

// SPECSFY: SPEC-0058 AC-004 US-002 FR-003 FR-004 NFR-002 NFR-003
test("AC-004: clicking Detalhes opens /inventory/kit-<id> with Back button, header and tools table (no pinned version)", async () => {
  const w = world({ inventory: inventory(), bundles: richBundles() });
  const ui = mount("/inventory", w);
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));

  fireEvent.click(within(card("base")).getByRole("link", { name: "Detalhes" }));
  await waitFor(() => expect(location.pathname).toBe("/inventory/kit-base"));

  const heading = await ui.findByRole("heading", { level: 1, name: "Base" });
  expect(heading).toBeDefined();
  const back = ui.getByRole("link", { name: /Voltar/ });
  expect(back.getAttribute("href")).toBe("/inventory");

  const grid = await ui.findByRole("grid", { name: /Ferramentas|Itens/ });
  // Check headers: name/tool, short description, installed version (no pinned version!), status, method.
  const headerText = grid.querySelector("thead")?.textContent ?? "";
  expect(headerText).toMatch(/Ferramenta|Nome/);
  expect(headerText).toMatch(/Descrição/);
  expect(headerText).not.toMatch(/Fixada|Pinned/i);
  expect(headerText).toMatch(/Instalada/i);
  expect(headerText).toMatch(/Status|Estado/);
  expect(headerText).toMatch(/Método/);

  // jq is in inventory fixture -> short description enriched from bundle item / inventory.
  const jqRow = grid.querySelector<HTMLElement>('[data-row="jq"]')!;
  expect(jqRow).not.toBeNull();
  expect(jqRow.textContent).toContain("jq em português");
  expect(jqRow.textContent).toContain("1.6");
  expect(jqRow.textContent).toContain("mise");
  const jqLink = within(jqRow).getByRole("link", { name: /jq/i });
  expect(jqLink.getAttribute("href")).toBe("/inventory/jq?from=%2Finventory%2Fkit-base");
});

test("AC-004b: Laravel kit page shows real display names and non-empty descriptions for every tool", async () => {
  const ui = mount("/inventory/kit-laravel", world({ inventory: inventory(), bundles: bundles() }));
  const grid = await ui.findByRole("grid", { name: /Ferramentas do kit/ });
  for (const label of ["PHP", "Composer", "Laravel Installer", "pnpm"]) {
    expect(grid.textContent).toContain(label);
  }
  for (const id of ["php", "composer", "laravel-installer", "pnpm"]) {
    const row = grid.querySelector<HTMLElement>(`[data-row="${id}"]`)!;
    expect(row).not.toBeNull();
    const descCell = row.querySelectorAll("td")[2]!;
    expect(descCell.textContent?.trim()).not.toBe("—");
    expect(descCell.textContent?.trim().length ?? 0).toBeGreaterThan(8);
  }
});

// SPECSFY: SPEC-0058 AC-005 US-002 FR-003 FR-004 NFR-003
test("AC-005: kit page supports status filter, excluding items via Switch, installing via OperationDialog, and redirects ?bundle= without colliding with item routes", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "composer", description: "Install composer" }];
  const ui = mount("/inventory?bundle=laravel", w);
  await waitFor(() => expect(location.pathname).toBe("/inventory/kit-laravel"));
  await ui.findByRole("heading", { level: 1, name: "Laravel" });

  // Filter by installed: only php stays visible.
  const filterGroup = ui.getByRole("radiogroup", { name: /Filtrar|Filtro|Status/ });
  fireEvent.click(within(filterGroup).getByRole("radio", { name: /Instalados/ }));
  await waitFor(() => expect(document.querySelectorAll("tbody [data-row]").length).toBe(1));
  expect(document.querySelector('[data-row="php"]')).not.toBeNull();

  // Back to All, toggle off pnpm, click Instalar.
  fireEvent.click(within(filterGroup).getByRole("radio", { name: /Todos/ }));
  await waitFor(() => expect(document.querySelectorAll("tbody [data-row]").length).toBe(4));
  const pnpmSwitch = ui.getByRole("switch", { name: /Instalar pnpm/ });
  expect(pnpmSwitch.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(pnpmSwitch);
  expect(pnpmSwitch.getAttribute("aria-checked")).toBe("false");

  fireEvent.click(ui.getByRole("button", { name: "Instalar" }));
  const dialog = within(await ui.findByRole("dialog", { name: /Laravel/ }));
  await dialog.findByText("Install composer");
  expect(operations(w)[0]).toEqual({ command: ["bundle", "install"], args: ["laravel"], options: { exclude: "pnpm" }, dry_run: true });

  // /inventory/kit-go opens the Go kit, while /inventory/go opens the dedicated Go tool page (no collision, spec 0072).
  reset();
  const uiKit = mount("/inventory/kit-go", world({ inventory: inventory(), bundles: bundles() }));
  await uiKit.findByRole("heading", { level: 1, name: "Go" });
  reset();
  mount("/inventory/go", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(location.pathname).toBe("/inventory/go"));
});

// SPECSFY: SPEC-0058 AC-006 US-002 FR-003 FR-004 NFR-001
test("AC-006: kit page handles 404 unknown kit, empty filter state, and API error with retry", async () => {
  const ui = mount("/inventory/kit-nao-existe", world({ inventory: inventory(), bundles: bundles() }));
  await ui.findByText(/Kit não encontrado/);
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/inventory");
  reset();

  // Empty filter state (Base in default fixture has 3 installed, 0 problems).
  const ui2 = mount("/inventory/kit-base", world({ inventory: inventory(), bundles: bundles() }));
  await ui2.findByRole("heading", { level: 1, name: "Base" });
  const filterGroup = ui2.getByRole("radiogroup", { name: /Filtrar|Filtro|Status/ });
  fireEvent.click(within(filterGroup).getByRole("radio", { name: /Com problema/ }));
  await ui2.findByText(/Nenhuma ferramenta|Nenhum item/);
  reset();

  // API error state with retry button.
  const ui3 = mount("/inventory/kit-laravel", world({ inventory: inventory(), bundles: undefined, failAll: 500 }));
  await ui3.findByRole("button", { name: "Tentar de novo" });
});

test("every kit of the catalog has a cover of its own, with a hue that exists in the tokens", async () => {
  const catalog = (await import("../../shared/bundles.json")).default as { bundles: Array<{ id: string }> };
  const { KitCover } = await import("../src/modules/inventory/KitCover.tsx");
  const { render } = await import("@testing-library/react");
  // The outlines come in a chunk of their own.
  const first = render(<KitCover id="python" icon={(await import("lucide-react")).Package} />);
  await waitFor(() => expect(first.container.querySelectorAll("path[d]").length).toBe(3));
  first.unmount();
  const { Package } = await import("lucide-react");
  const css = await Bun.file(new URL("../src/styles/app.css", import.meta.url)).text();
  const drawn = catalog.bundles.map(({ id }) => {
    const ui = render(<KitCover id={id} icon={Package} />);
    const cover = ui.container.querySelector<HTMLElement>("[data-kit-cover]")!;
    expect(cover.querySelectorAll("svg").length, id).toBe(3);
    expect(css).toContain(`--color-kit-${cover.dataset.kitCover}:`);
    for (const svg of cover.querySelectorAll("svg")) expect(svg.childElementCount, id).toBeGreaterThan(0);
    const html = cover.outerHTML;
    ui.unmount();
    return html;
  });
  expect(new Set(drawn).size).toBe(catalog.bundles.length);
});
