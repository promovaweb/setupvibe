/** Semantic screen icons across the web UI (spec 0071). */
import { afterEach, expect, test } from "bun:test";
import { mount, reset, within, world } from "./harness.tsx";
import { doctor, machine, machineLive, users } from "./modules/fixtures.ts";
import { CONCEPT_ICONS, conceptIcon } from "../src/lib/icons.ts";
import { viewsOf } from "../src/app/modules.ts";

const withFixtures = () =>
  world({
    machine: { ...machine(), live: machineLive() },
    doctor: doctor(),
    users: users(),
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
  await ui.findByRole("heading", { name: "Máquina" });
  await ui.findByText("Sistema");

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
  await mcUi.findByRole("radiogroup");
  const segTrack = document.querySelector<HTMLElement>('[role="radiogroup"] > div');
  expect(segTrack).not.toBeNull();
  expect(segTrack!.className).toMatch(/\brounded-full\b/);
});

// SPECSFY: SPEC-0071 US-002 FR-005 FR-006 NFR-002 NFR-003 AC-008
test("AC-008: PageHeader renders an edge-to-edge themed divider between the title block and content/tabs", async () => {
  const ui = mount("/machine", withFixtures());
  await ui.findByRole("heading", { name: "Máquina" });
  const divider = document.querySelector<HTMLElement>("[data-page-divider]");
  expect(divider).not.toBeNull();
  expect(divider!.getAttribute("aria-hidden")).toBe("true");
  expect(divider!.className).toMatch(/\bborder-rule\b/);
});
