/** Semantic screen icons across the web UI (spec 0071). */
import { afterEach, expect, test } from "bun:test";
import { mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, doctor, inventory, machine, machineLive, users } from "./modules/fixtures.ts";
import { CONCEPT_ICONS, conceptIcon } from "../src/lib/icons.ts";
import { viewsOf } from "../src/app/modules.ts";
import { categoryIcon } from "../src/modules/inventory/categoryIcon.tsx";
import { BUNDLE_ICON_COMPONENTS } from "../src/modules/inventory/bundles.ts";
import { HOME_SECTIONS } from "../src/features/dashboard/homeSections.ts";

const withFixtures = () =>
  world({
    machine: { ...machine(), live: machineLive() },
    doctor: doctor(),
    users: users(),
    inventory: inventory(),
    bundles: bundles(),
  });

afterEach(reset);

// SPECSFY: SPEC-0071 US-001 FR-001 NFR-001 AC-001
test("AC-001: centralized web icon map resolves core domain concepts consistently", () => {
  expect(conceptIcon("storage")).toBe(CONCEPT_ICONS.storage);
  expect(conceptIcon("disk")).toBe(CONCEPT_ICONS.storage);
  expect(conceptIcon("network")).toBe(CONCEPT_ICONS.network);
  expect(conceptIcon("security")).toBe(CONCEPT_ICONS.security);
  expect(conceptIcon("ssh")).toBe(CONCEPT_ICONS.ssh);
  expect(conceptIcon("docker")).toBe(CONCEPT_ICONS.docker);
  expect(conceptIcon("containers")).toBe(CONCEPT_ICONS.docker);
  expect(conceptIcon("cpu")).toBe(CONCEPT_ICONS.cpu);
  expect(conceptIcon("memory")).toBe(CONCEPT_ICONS.memory);
  expect(conceptIcon("logs")).toBe(CONCEPT_ICONS.logs);
  expect(conceptIcon("migrate")).toBe(CONCEPT_ICONS.migrate);
  expect(conceptIcon("api")).toBe(CONCEPT_ICONS.api);
  expect(Object.keys(CONCEPT_ICONS).length).toBeGreaterThanOrEqual(40);
});

// SPECSFY: SPEC-0071 US-002 FR-002 NFR-002 AC-002
test("AC-002: PageHeader, SummaryStrip and ErrorNote render accessible semantic icons", async () => {
  const ui = mount("/machine", withFixtures());
  await ui.findByRole("heading", { name: "Sistema" });
  await ui.findByText("SO e host");

  // PageHeader renders the module icon with aria-hidden="true" beside h1.
  const pageIcon = document.querySelector("[data-page-icon]");
  expect(pageIcon).not.toBeNull();
  expect(pageIcon!.getAttribute("aria-hidden")).toBe("true");
  expect(pageIcon!.querySelector("svg")).not.toBeNull();

  // SummaryStrip figures carry semantic icons with aria-hidden="true".
  const figureIcons = document.querySelectorAll("[data-strip-figure] [data-figure-icon]");
  expect(figureIcons.length).toBeGreaterThanOrEqual(4);
  for (const el of figureIcons) {
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("svg")).not.toBeNull();
  }
});

// SPECSFY: SPEC-0071 US-002 FR-001 FR-002 NFR-002 NFR-003 AC-003
test("AC-003: sidebar child views and scoped screens (Doctor, Users, Tailscale, Settings) render semantic icons", async () => {
  // NavView entries declare icons for every child view.
  for (const id of ["machine", "tailscale", "docker", "settings"] as const) {
    const views = viewsOf(id, `/${id}`, "linux") ?? [];
    expect(views.length).toBeGreaterThan(0);
    for (const view of views) {
      expect(view.icon).toBeDefined();
    }
  }

  // Sidebar child links render icons inside [data-sub].
  const ui = mount("/machine", withFixtures());
  const nav = await ui.findByRole("navigation", { name: "Módulos" });
  await within(nav).findByRole("link", { name: /CPU e load/ });
  const subIcons = nav.querySelectorAll("[data-sub] a svg[aria-hidden='true']");
  expect(subIcons.length).toBeGreaterThanOrEqual(6);

  // Doctor tabs carry semantic icons.
  reset();
  const docUi = mount("/doctor", withFixtures());
  await docUi.findByRole("tab", { name: /Em ordem/ });
  const docTabIcons = document.querySelectorAll('[data-page-tabs] [role="tab"] svg[aria-hidden="true"]');
  expect(docTabIcons.length).toBeGreaterThanOrEqual(2);

  // Users tabs and summary strip carry semantic icons.
  reset();
  const userUi = mount("/users", withFixtures());
  await userUi.findByRole("tab", { name: /Conferência/ });
  expect(document.querySelectorAll("[data-strip-figure] [data-figure-icon]").length).toBeGreaterThanOrEqual(4);
  expect(document.querySelectorAll('[data-page-tabs] [role="tab"] svg[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);

  // Settings AccessToggles SwitchRows carry semantic icons.
  reset();
  const setUi = mount("/settings", withFixtures());
  await setUi.findByRole("heading", { name: "Acessos" });
  const accessSection = document.querySelector("#acessos");
  expect(accessSection).not.toBeNull();
  expect(accessSection!.querySelectorAll("svg[aria-hidden='true']").length).toBeGreaterThanOrEqual(3);
  void within;
});

// SPECSFY: SPEC-0071 US-001 US-002 FR-001 FR-002 NFR-001 NFR-002 NFR-003 AC-006
test("AC-006: unknown concept falls back safely to a valid icon without throwing", () => {
  const fallback = conceptIcon("non-existent-concept-xyz");
  expect(fallback).toBeDefined();
  expect(fallback).toBe(CONCEPT_ICONS.box);
});

// SPECSFY: SPEC-0071 US-002 FR-002 FR-005 FR-006 NFR-002 NFR-003 AC-007
test("AC-007: Tabs and Segmented render as larger pills with icons, sliding indicator and panel motion", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const tablist = document.querySelector<HTMLElement>('[data-page-tabs] [role="tablist"]');
  expect(tablist).not.toBeNull();
  expect(tablist!.className).toMatch(/\brounded-full\b/);

  const pill = document.querySelector<HTMLElement>("[data-page-tabs] [data-tab-ink][data-tab-pill]");
  expect(pill).not.toBeNull();
  expect(pill!.className).toMatch(/\brounded-full\b/);

  const tabs = [...document.querySelectorAll<HTMLElement>('[data-page-tabs] [role="tab"]')];
  expect(tabs.length).toBeGreaterThanOrEqual(2);
  for (const tab of tabs) {
    expect(tab.className).toMatch(/\brounded-full\b/);
    expect(tab.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  }

  const panel = document.querySelector<HTMLElement>('[role="tabpanel"]');
  expect(panel).not.toBeNull();
  expect(panel!.className).toMatch(/\btab-panel-in\b/);

  // Segmented controls also use pill shape.
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  // The top bar has its own radio group (the theme), so wait for the one of the page.
  await mcUi.findByRole("main");
  await waitFor(() => expect(document.querySelector('main [role="radiogroup"] > div')).not.toBeNull());
  const segTrack = document.querySelector<HTMLElement>('main [role="radiogroup"] > div');
  expect(segTrack).not.toBeNull();
  expect(segTrack!.className).toMatch(/\brounded-track\b/);
  expect(segTrack!.className).toMatch(/\bflex-wrap\b/);
  expect(segTrack!.className).toMatch(/\bjustify-center\b/);
});

// SPECSFY: SPEC-0071 US-002 FR-005 FR-006 NFR-002 NFR-003 AC-008
test("AC-008: PageHeader is a band in the hue of the group of the page", async () => {
  const band = () => document.querySelector<HTMLElement>("main [data-page-band]")!;
  const ui = mount("/machine", withFixtures());
  await ui.findByRole("heading", { name: "Sistema" });
  expect(band().dataset.pageBand).toBe("machine");
  expect(band().className).toMatch(/\bhue-wash\b/);
  // Edge to edge: it takes back the padding of the page.
  expect(band().className).toMatch(/(^|\s)-mx-4\b/);
  expect(band().className).toMatch(/(^|\s)-mt-4\b/);
  expect(band().className).not.toMatch(/\brounded-/);
  expect(band().contains(document.querySelector("h1"))).toBe(true);
  expect(band().querySelector("[data-page-icon] svg")).not.toBeNull();
  reset();
  const other = mount("/doctor", withFixtures());
  await other.findByRole("heading", { level: 1, name: "Doctor" });
  expect(band().dataset.pageBand).toBe("health");
  // The actions exist and stay out of the band.
  const actions = document.querySelector<HTMLElement>("main [data-page-actions]")!;
  expect(actions).not.toBeNull();
  expect(band().contains(actions)).toBe(false);
});

// SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-001 FR-007 FR-008 NFR-001 NFR-002 NFR-003 AC-010
test("AC-010: Inventory summary figures, filter tabs, kits, legend toggle and ToolPage use central icons with aria-hidden", async () => {
  const ui = mount("/inventory", withFixtures());
  await ui.findByRole("heading", { name: "Inventário" });
  await ui.findByRole("tab", { name: /Todos/ });

  // SummaryStrip figures carry semantic icons with aria-hidden="true".
  const figureIcons = document.querySelectorAll("[data-strip-figure] [data-figure-icon]");
  expect(figureIcons.length).toBeGreaterThanOrEqual(4);
  for (const el of figureIcons) {
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("svg")).not.toBeNull();
  }

  // Inventory filter tabs carry semantic icons with aria-hidden="true".
  const invTabs = [...document.querySelectorAll<HTMLElement>('[data-page-tabs] [role="tab"]')];
  expect(invTabs.length).toBeGreaterThanOrEqual(4);
  for (const tab of invTabs) {
    expect(tab.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  }

  // Legend toggle in PageHeader actions carries a semantic help icon (spec 0074).
  const legendBtn = document.querySelector<HTMLElement>("[data-page-actions] button[aria-controls][aria-expanded]");
  expect(legendBtn).not.toBeNull();
  expect(legendBtn!.querySelectorAll('svg[aria-hidden="true"]').length).toBeGreaterThanOrEqual(1);

  // Category and bundle icon maps resolve to the central map.
  expect(categoryIcon("system")).toBe(conceptIcon("system"));
  expect(categoryIcon("devops")).toBe(conceptIcon("devops"));
  expect(BUNDLE_ICON_COMPONENTS.php).toBe(conceptIcon("php"));
  expect(BUNDLE_ICON_COMPONENTS.docker).toBe(conceptIcon("docker"));
});

// SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-001 FR-007 FR-008 NFR-001 NFR-002 NFR-003 AC-011
test("AC-011: Dashboard section titles, card headers and metrics use central icons with aria-hidden", async () => {
  // Every HomeSectionDef declares a semantic concept icon.
  for (const sec of HOME_SECTIONS) {
    expect((sec as { icon?: string }).icon).toBeDefined();
    expect(conceptIcon((sec as { icon?: string }).icon ?? "")).not.toBe(CONCEPT_ICONS.box);
  }

  const ui = mount("/", withFixtures());
  await ui.findByRole("heading", { name: "Painel" });
  const renderedSections = document.querySelectorAll<HTMLElement>("[data-home-section]");
  const sectionIcons = document.querySelectorAll<HTMLElement>("[data-home-section] [data-section-icon]");
  expect(sectionIcons.length).toBeGreaterThanOrEqual(3);
  expect(sectionIcons.length).toBe(renderedSections.length);
  for (const el of sectionIcons) {
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("svg")).not.toBeNull();
  }

  // Dashboard card headers keep accessible cell icons.
  const cellIcons = document.querySelectorAll<HTMLElement>("[data-home-card] [data-cell-icon]");
  expect(cellIcons.length).toBeGreaterThanOrEqual(4);
  for (const el of cellIcons) {
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.querySelector("svg")).not.toBeNull();
  }
});

// SPECSFY: SPEC-0071 US-001 US-002 US-003 FR-004 FR-007 FR-008 NFR-001 NFR-003 AC-012
test("AC-012: second-pass concepts exist in web central icon map and share icons for shared concepts", () => {
  const concepts = [
    "bundles",
    "install",
    "update",
    "remove",
    "outdated",
    "available",
    "failed",
    "legend",
    "guide",
    "purpose",
    "whatItDoes",
    "audience",
    "included",
    "configures",
    "quickStart",
    "howToUse",
    "tips",
    "externalLink",
    "nextStep",
    "php",
    "node",
    "python",
    "go",
    "rust",
    "ruby",
    "documents",
    "promovaweb",
  ] as const;
  for (const key of concepts) {
    expect(CONCEPT_ICONS[key as keyof typeof CONCEPT_ICONS]).toBeDefined();
  }
  expect(conceptIcon("installed")).toBe(conceptIcon("ok"));
  expect(conceptIcon("failed")).toBe(conceptIcon("error"));
  expect(conceptIcon("problems")).toBe(conceptIcon("warn"));
});

// SPECSFY: SPEC-0071 US-002 US-003 FR-005 FR-009 NFR-002 NFR-003 AC-013
test("AC-013: active tab pill uses accent-fill/accent-ink and active count uses secondary/secondary-ink", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const pill = document.querySelector<HTMLElement>("[data-page-tabs] [data-tab-ink][data-tab-pill]");
  expect(pill).not.toBeNull();
  expect(pill!.className).toMatch(/\bbg-accent-fill\b/);

  const activeTab = document.querySelector<HTMLElement>('[data-page-tabs] [role="tab"][aria-selected="true"]');
  expect(activeTab).not.toBeNull();
  expect(activeTab!.className).toMatch(/\btext-accent-ink\b/);
  expect(activeTab!.className).toMatch(/\bfont-semibold\b/);

  const activeCount = activeTab!.querySelector<HTMLElement>("[data-tab-count]");
  expect(activeCount).not.toBeNull();
  expect(activeCount!.className).toMatch(/\bbg-secondary\b/);
  expect(activeCount!.className).toMatch(/\btext-secondary-ink\b/);

  // Segmented active thumb also uses bg-accent-fill.
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  await mcUi.findByRole("radiogroup");
  const segThumb = document.querySelector<HTMLElement>("[data-seg-thumb]");
  expect(segThumb).not.toBeNull();
  expect(segThumb!.className).toMatch(/\bbg-accent-fill\b/);
});

// SPECSFY: SPEC-0071 US-002 FR-005 FR-009 NFR-002 NFR-003 AC-014
test("AC-014: page Tabs span full content width with equal-width centered pills while Segmented stays content-sized", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const tablist = document.querySelector<HTMLElement>('[data-page-tabs] [role="tablist"]');
  expect(tablist).not.toBeNull();
  expect(tablist!.className).toMatch(/\bw-full\b/);

  const tabs = [...document.querySelectorAll<HTMLElement>('[data-page-tabs] [role="tab"]')];
  expect(tabs.length).toBeGreaterThanOrEqual(2);
  for (const tab of tabs) {
    expect(tab.className).toMatch(/\bflex-1\b/);
    expect(tab.className).toMatch(/\bjustify-center\b/);
  }

  // Segmented stays content-sized (no w-full on track).
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  // The top bar has its own radio group (the theme), so wait for the one of the page.
  await mcUi.findByRole("main");
  await waitFor(() => expect(document.querySelector('main [role="radiogroup"] > div')).not.toBeNull());
  const segTrack = document.querySelector<HTMLElement>('main [role="radiogroup"] > div');
  expect(segTrack).not.toBeNull();
  expect(segTrack!.className).not.toMatch(/(^|\s)w-full(\s|$)/);
});

// SPECSFY: SPEC-0071 US-002 US-003 FR-005 FR-009 NFR-002 NFR-003 AC-015
test("AC-015: Tabs and Segmented tracks and inactive tabs have no background fill", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const tablist = document.querySelector<HTMLElement>('[data-page-tabs] [role="tablist"]');
  expect(tablist).not.toBeNull();
  expect(tablist!.className).not.toMatch(/\bbg-well\b/);

  const inactiveTab = document.querySelector<HTMLElement>('[data-page-tabs] [role="tab"][aria-selected="false"]');
  expect(inactiveTab).not.toBeNull();
  expect(inactiveTab!.className).not.toMatch(/\bbg-/);

  // Segmented track has no bg-well.
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  // The top bar has its own radio group (the theme), so wait for the one of the page.
  await mcUi.findByRole("main");
  await waitFor(() => expect(document.querySelector('main [role="radiogroup"] > div')).not.toBeNull());
  const segTrack = document.querySelector<HTMLElement>('main [role="radiogroup"] > div');
  expect(segTrack).not.toBeNull();
  expect(segTrack!.className).not.toMatch(/\bbg-well\b/);
});

// SPECSFY: SPEC-0071 US-002 FR-005 FR-010 NFR-002 NFR-003 AC-016
test("AC-016: Tabs and Segmented tracks have a thin 1px border-rule, pill radius, small inner padding and gap between tabs", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const tablist = document.querySelector<HTMLElement>('[data-page-tabs] [role="tablist"]');
  expect(tablist).not.toBeNull();
  expect(tablist!.className).toMatch(/\bborder\b/);
  expect(tablist!.className).toMatch(/\bborder-rule\b/);
  expect(tablist!.className).toMatch(/\brounded-full\b/);
  expect(tablist!.className).toMatch(/\bp-2\b/);
  expect(tablist!.className).toMatch(/\bgap-2\b/);
  expect(tablist!.className).not.toMatch(/\bbg-well\b/);

  const pill = document.querySelector<HTMLElement>("[data-page-tabs] [data-tab-ink][data-tab-pill]");
  expect(pill).not.toBeNull();
  // The indicator takes the place and the size of the open tab, in whatever line it is.
  expect(pill!.style.transform).toMatch(/^translate\(.+, .+\)$/);
  expect(pill!.style.height).not.toBe("");

  // Segmented track also has thin border-rule, pill radius, padding and gap.
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  // The top bar has its own radio group (the theme), so wait for the one of the page.
  await mcUi.findByRole("main");
  await waitFor(() => expect(document.querySelector('main [role="radiogroup"] > div')).not.toBeNull());
  const segTrack = document.querySelector<HTMLElement>('main [role="radiogroup"] > div');
  expect(segTrack).not.toBeNull();
  expect(segTrack!.className).toMatch(/\bborder\b/);
  expect(segTrack!.className).toMatch(/\bborder-rule\b/);
  expect(segTrack!.className).toMatch(/\brounded-track\b/);
  expect(segTrack!.className).toMatch(/\bflex-wrap\b/);
  expect(segTrack!.className).toMatch(/\bjustify-center\b/);
  expect(segTrack!.className).toMatch(/\bp-2\b/);
  expect(segTrack!.className).toMatch(/\bgap-2\b/);
});

// SPECSFY: SPEC-0071 US-002 FR-005 FR-010 NFR-002 NFR-003 AC-017
test("AC-017: inactive tabs have a low-contrast 1px border-rule-soft with hover:border-rule, active tab matches accent-fill, and focus ring stays stronger", async () => {
  const ui = mount("/doctor", withFixtures());
  await ui.findByRole("tab", { name: /Em ordem/ });

  const inactiveTab = document.querySelector<HTMLElement>('[data-page-tabs] [role="tab"][aria-selected="false"]');
  expect(inactiveTab).not.toBeNull();
  expect(inactiveTab!.className).toMatch(/\bborder\b/);
  expect(inactiveTab!.className).toMatch(/\bborder-rule-soft\b/);
  expect(inactiveTab!.className).toMatch(/\bhover:border-rule\b/);
  expect(inactiveTab!.className).toMatch(/\bfocus-visible:outline-focus\b/);

  const activeTab = document.querySelector<HTMLElement>('[data-page-tabs] [role="tab"][aria-selected="true"]');
  expect(activeTab).not.toBeNull();
  expect(activeTab!.className).toMatch(/\bborder-accent-fill\b/);
  expect(activeTab!.className).toMatch(/\bfocus-visible:outline-focus\b/);

  // Segmented options follow the same low-contrast inactive border and accent active border.
  reset();
  const mcUi = mount("/machine/cpu", withFixtures());
  await mcUi.findByRole("radiogroup");
  const segLabels = [...document.querySelectorAll<HTMLElement>('[role="radiogroup"] label')];
  expect(segLabels.length).toBeGreaterThanOrEqual(2);
  for (const label of segLabels) {
    expect(label.className).toMatch(/\bborder\b/);
    expect(label.className).toMatch(/\bborder-rule-soft\b/);
    expect(label.className).toMatch(/\bhover:border-rule\b/);
    expect(label.className).toMatch(/\bhas-checked:border-accent-fill\b/);
    expect(label.className).toMatch(/\bhas-focus-visible:outline-focus\b/);
  }
});
