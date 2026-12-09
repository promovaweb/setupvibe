/**
 * Spec 0067: clickable kit cards in `/inventory` (whole card navigates to
 * `/inventory/kit-<id>` without nested links, while Install/Update stay
 * separate actions) and full 6-section kit details on `/inventory/kit-<id>`.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";

afterEach(reset);

const operations = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const card = (id: string) => document.querySelector<HTMLElement>(`[data-bundle-cell="${id}"]`)!;

// SPECSFY: SPEC-0067 AC-001 US-001 FR-001 FR-002 NFR-001 NFR-002
test("AC-001: clicking the card body, description or Detalhes navigates to /inventory/kit-<id> with no nested links and visible focus", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));

  const laravelCard = card("laravel");
  // No nested <a> inside <a>.
  expect(laravelCard.querySelector("a a")).toBeNull();

  // Primary stretched link carries focus-visible and points to /inventory/kit-laravel.
  const primaryLink = laravelCard.querySelector<HTMLAnchorElement>("[data-bundle-card-link]")!;
  expect(primaryLink).not.toBeNull();
  expect(primaryLink.getAttribute("href")).toBe("/inventory/kit-laravel");
  expect(primaryLink.className).toContain("after:absolute");
  expect(primaryLink.className).toContain("after:inset-0");
  expect(primaryLink.className).toContain("focus-visible:");

  // Detalhes button points to the exact same route.
  const detailsLink = within(laravelCard).getByRole("link", { name: "Detalhes" });
  expect(detailsLink.getAttribute("href")).toBe("/inventory/kit-laravel");

  // Clicking on the card description navigates to /inventory/kit-laravel.
  const description = laravelCard.querySelector<HTMLElement>("[data-bundle-description]")!;
  fireEvent.click(description);
  await waitFor(() => expect(location.pathname).toBe("/inventory/kit-laravel"));
});

// SPECSFY: SPEC-0067 AC-002 US-001 FR-001 FR-002 NFR-001
test("AC-002: clicking Install or Update on a kit card opens OperationDialog without navigating away from /inventory", async () => {
  const w = world({ inventory: inventory(), bundles: bundles() });
  w.ops.steps = [{ id: "composer", description: "Install composer" }];
  const ui = mount("/inventory", w);
  await waitFor(() => expect(document.querySelectorAll("[data-bundle-cell]").length).toBe(4));

  const laravelCard = card("laravel");
  expect(laravelCard.querySelector("[data-bundle-card-link]")).not.toBeNull();
  const installBtn = within(laravelCard).getByRole("button", { name: "Instalar" });
  fireEvent.click(installBtn);

  await ui.findByRole("dialog", { name: /Laravel/ });
  expect(location.pathname).toBe("/inventory");
  expect(operations(w)[0]).toMatchObject({ command: ["bundle", "install"], args: ["laravel"], dry_run: true });
});

// SPECSFY: SPEC-0067 AC-007 US-003 FR-005 FR-006 NFR-001 NFR-002
test("AC-007: /inventory/kit-<id> renders all 6 detail sections above the tools table in pt-BR and en, and handles missing details", async () => {
  const ui = mount("/inventory/kit-laravel", world({ inventory: inventory(), bundles: bundles() }));
  await ui.findByRole("heading", { level: 1, name: "Laravel" });

  const detailsPanel = document.querySelector<HTMLElement>("[data-kit-details]")!;
  expect(detailsPanel).not.toBeNull();

  // All 6 sections rendered in Portuguese.
  for (const key of ["purpose", "whatItDoes", "audience", "included", "configures", "firstSteps"]) {
    const section = detailsPanel.querySelector<HTMLElement>(`[data-kit-detail="${key}"]`);
    expect(section, `section ${key}`).not.toBeNull();
    expect(section!.textContent?.trim().length ?? 0, `section ${key} text`).toBeGreaterThan(20);
  }
  expect(detailsPanel.textContent).toContain("Para que serve");
  expect(detailsPanel.textContent).toContain("O que faz na máquina");
  expect(detailsPanel.textContent).toContain("Para quem é");
  expect(detailsPanel.textContent).toContain("O que vem incluído");
  expect(detailsPanel.textContent).toContain("O que o SetupVibe configura");
  expect(detailsPanel.textContent).toContain("Primeiros passos");

  // Details panel appears before the tools grid in DOM order.
  const grid = await ui.findByRole("grid", { name: /Ferramentas/ });
  expect(Boolean(detailsPanel.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

  // Switch to English and check localized labels.
  reset();
  localStorage.setItem("sv.lang", "en");
  const uiEn = mount("/inventory/kit-laravel", world({ inventory: inventory(), bundles: bundles() }));
  await uiEn.findByRole("heading", { level: 1, name: "Laravel" });
  const detailsEn = document.querySelector<HTMLElement>("[data-kit-details]")!;
  expect(detailsEn).not.toBeNull();
  expect(detailsEn.textContent).toContain("What it is for");
  expect(detailsEn.textContent).toContain("First steps");
  localStorage.removeItem("sv.lang");

  // Missing details degrades cleanly without breaking the table.
  reset();
  const withoutDetails = bundles();
  withoutDetails.bundles = withoutDetails.bundles.map(({ details: _details, ...rest }) => rest);
  const uiFallback = mount("/inventory/kit-laravel", world({ inventory: inventory(), bundles: withoutDetails }));
  await uiFallback.findByRole("grid", { name: /Ferramentas/ });
  expect(document.querySelector("[data-kit-details]")).toBeNull();
});
