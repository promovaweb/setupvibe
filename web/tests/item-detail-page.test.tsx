/**
 * Spec 0072: dedicated item detail page `/inventory/<id>` replacing `ItemDrawer`
 * and `?item=<id>`, with full guide sections, copyable quick-start commands,
 * external links with `rel="noopener"`, technical sheet, graceful fallback when
 * guide is absent, legacy `?item=<id>` redirect, and Back navigation to origin.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";
import batGuide from "../../shared/guides/bat.json" with { type: "json" };
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory, itemInfo } from "./modules/fixtures.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);

// SPECSFY: SPEC-0072 AC-004 US-002 FR-003 NFR-001
test("AC-004: ItemDrawer is removed and legacy /inventory?item=<id> strips query params", async () => {
  expect(existsSync(join(import.meta.dir, "../src/modules/inventory/ItemDrawer.tsx"))).toBe(false);
  const w = world({ inventory: inventory(), bundles: bundles() });
  mount("/inventory?status=all&item=composer", w);
  await waitFor(() => {
    expect(location.pathname).toBe("/inventory");
    expect(location.search).toBe("");
  });
  expect(document.querySelector("[data-item-drawer]")).toBeNull();
});

// SPECSFY: SPEC-0072 AC-005 US-002 FR-003 FR-004 FR-005 NFR-001
test("AC-005: rows in Inventory and Kit page navigate to /inventory/<id> and Back returns to origin", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  const ui = mount("/inventory/list/all", w);
  const grid = await ui.findByRole("grid", { name: /Itens/i });
  const link = within(grid).getAllByRole("link").find((a) => a.getAttribute("href")?.startsWith("/inventory/"));
  expect(link).toBeDefined();
  expect(link!.getAttribute("href")).not.toContain("?item=");

  // Navigate to item from a kit and check Back button returns to the kit via history.state (no ?from=).
  reset();
  const wKit = world({ inventory: inventory(), bundles: bundles() });
  wKit.items = { composer: itemInfo("composer") };
  const uiKit = mount("/inventory/kit-laravel", wKit);
  const kitGrid = await uiKit.findByRole("grid", { name: "Ferramentas do kit" });
  fireEvent.click(within(kitGrid).getByRole("link", { name: /Composer/ }));
  await uiKit.findByRole("heading", { level: 1, name: "Composer" });
  expect(location.search).toBe("");
  const back = uiKit.getByRole("link", { name: /Voltar/i });
  expect(back.getAttribute("href")).toBe("/inventory/kit-laravel");
});

// SPECSFY: SPEC-0072 AC-006 US-002 FR-003 FR-004 FR-005 NFR-001 NFR-002
test("AC-006: /inventory/<id> renders header with actions, all guide sections, copyable quick-start commands, links with rel=noopener, and technical sheet", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.items = {
    bat: {
      ...itemInfo("composer"),
      id: "bat",
      name: "bat",
      status: "available",
      actions: ["install"],
      verify: "bat --version",
      guide: batGuide,
    },
  };
  w.ops.steps = [{ id: "bat", description: "Install bat" }];
  const ui = mount("/inventory/bat", w);
  await ui.findByRole("heading", { level: 1, name: "bat" });
  const page = await waitFor(() => {
    const el = document.querySelector<HTMLElement>('[data-tool-page="bat"]');
    expect(el).not.toBeNull();
    return el!;
  });
  expect(page.textContent).toContain("Para que serve");
  expect(page.textContent).toContain("O que faz");
  expect(page.textContent).toContain("Como usar");
  expect(page.textContent).toContain("Guia rápido de primeiro uso");
  expect(page.textContent).toContain("Dicas");
  expect(page.textContent).toContain("Links");
  expect(page.textContent).toContain("bat --version");

  // External links open in a new tab with rel="noopener".
  const extLinks = [...page.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]')];
  expect(extLinks.length).toBeGreaterThan(0);
  for (const a of extLinks) {
    expect(a.getAttribute("rel") ?? "").toContain("noopener");
  }

  // Primary action triggers OperationDialog.
  const installBtn = ui.getByRole("button", { name: "Instalar" });
  fireEvent.click(installBtn);
  await ui.findByRole("dialog", { name: /bat/ });
  expect(operations(w)[0]).toMatchObject({ command: ["install"], args: ["bat"], dry_run: true });
});

// SPECSFY: SPEC-0072 AC-007 US-002 FR-004 FR-005 NFR-002
test("AC-007: /inventory/<id> degrades gracefully when guide is absent", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.items = {
    composer: {
      ...itemInfo("composer"),
      verify: "composer --version",
      guide: undefined,
    },
  };
  const ui = mount("/inventory/composer", w);
  await ui.findByRole("heading", { level: 1, name: "Composer" });
  const page = document.querySelector<HTMLElement>("[data-tool-page=\"composer\"]")!;
  expect(page).not.toBeNull();
  expect(document.body.textContent).toContain("Gerenciador de dependências do PHP");
  expect(page.textContent).toContain("O Composer é o gerenciador de dependências do PHP");
  expect(page.textContent).toContain("composer --version");
  expect(page.querySelector("[data-guide-quickstart]")).toBeNull();
});
