/**
 * Spec 0074: "O que cada status quer dizer" leaves the Inventory summary strip
 * and moves to a discrete button in PageHeader actions (beside "Ler de novo"),
 * opening as an anchored popover on desktop and a side panel on mobile without
 * shifting the summary strip or the tabs below.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { bundles, inventory } from "./modules/fixtures.ts";

const ROOT = join(import.meta.dir, "../..");
const main = () => document.querySelector("main") as HTMLElement;

afterEach(reset);

// SPECSFY: SPEC-0074 AC-001 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002
test("AC-001: summary strip has only figures and system chip; legend trigger sits in PageHeader actions", async () => {
  const ui = mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());

  const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
  expect(summary.textContent).toContain("debian");
  expect(within(summary).queryByRole("button", { name: "O que cada status quer dizer" }) === null).toBe(true);
  expect(summary.querySelector("[data-legend]") === null).toBe(true);

  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  expect(actions).not.toBeNull();
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  const reload = within(actions).getByRole("button", { name: "Ler de novo" });
  expect(toggle).not.toBeNull();
  expect(reload).not.toBeNull();
  expect(toggle.querySelector("svg")).not.toBeNull();
  expect(toggle.getAttribute("aria-expanded")).toBe("false");

  const controls = toggle.getAttribute("aria-controls");
  expect(controls).toBeTruthy();
  const legend = document.getElementById(controls!)!;
  expect(legend).not.toBeNull();
  expect(legend.hasAttribute("data-legend")).toBe(true);
  expect(legend.hidden).toBe(true);
  expect(summary.contains(legend)).toBe(false);
  void ui;
});

// SPECSFY: SPEC-0074 AC-002 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002
test("AC-002: opening the legend renders full content in an overlay without mutating summary strip or tabs", async () => {
  const data = inventory();
  data.categories[0]!.items.push({
    id: "git",
    name: "Git",
    description: { en: "git", "pt-BR": "git" },
    version: "2",
    status: "system",
    method: "preinstalled",
  });
  mount("/inventory", world({ inventory: data, bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());

  const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
  const tabs = main().querySelector<HTMLElement>("[data-page-tabs]")!;
  const summarySnapshot = summary.innerHTML;
  const tabsSnapshot = tabs.innerHTML;

  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const legend = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(legend.hidden).toBe(false);
  expect(legend.className).toContain("shadow-overlay");
  expect(legend.className).toContain("bg-raised");
  expect(legend.className).toContain("border-rule");
  expect(legend.querySelectorAll(".num").length).toBe(0);

  const statuses = [...legend.querySelectorAll("[data-status]")].map((el) => el.getAttribute("data-status"));
  expect(statuses).toEqual(["installed", "outdated", "failed", "available", "other", "system"]);

  // Summary strip and tabs below remain completely untouched.
  expect(summary.innerHTML).toBe(summarySnapshot);
  expect(tabs.innerHTML).toBe(tabsSnapshot);
});

// SPECSFY: SPEC-0074 AC-003 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002
test("AC-003: legend closes on Escape, outside click, close button and trigger click, restoring focus", async () => {
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());

  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  const legend = () => document.getElementById(toggle.getAttribute("aria-controls")!)!;

  // Open and click inside: stays open.
  fireEvent.click(toggle);
  expect(legend().hidden).toBe(false);
  fireEvent.mouseDown(legend());
  expect(legend().hidden).toBe(false);

  // Close with Escape: hides and returns focus to trigger.
  fireEvent.keyDown(document, { key: "Escape" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(legend().hidden).toBe(true);
  expect(document.activeElement).toBe(toggle);

  // Open and close with outside click.
  fireEvent.click(toggle);
  expect(legend().hidden).toBe(false);
  const summary = main().querySelector<HTMLElement>("[data-inv-summary]")!;
  fireEvent.mouseDown(summary);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(legend().hidden).toBe(true);

  // Open and close with internal close button: returns focus to trigger.
  fireEvent.click(toggle);
  expect(legend().hidden).toBe(false);
  const closeBtn = within(legend()).getByRole("button", { name: "Fechar" });
  fireEvent.click(closeBtn);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(legend().hidden).toBe(true);
  expect(document.activeElement).toBe(toggle);

  // Open and close by clicking the trigger button again.
  fireEvent.click(toggle);
  expect(legend().hidden).toBe(false);
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(legend().hidden).toBe(true);
});

// SPECSFY: SPEC-0074 AC-004 US-001 FR-001 FR-002 FR-003 NFR-001 NFR-002
test("AC-004: responsive popover/side-panel classes, Hallmark tokens, always starts closed, and TUI parity intact", async () => {
  // Even if legacy sv.inv.legend="open" exists in storage, the overlay starts closed.
  window.localStorage.setItem("sv.inv.legend", "open");
  mount("/inventory", world({ inventory: inventory(), bundles: bundles() }));
  await waitFor(() => expect(main().querySelector("[data-inv-summary] [data-strip-figure]")).not.toBeNull());

  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");

  const legend = document.getElementById(toggle.getAttribute("aria-controls")!)!;
  expect(legend.className).toContain("sm:absolute");
  expect(legend.className).toContain("max-sm:fixed");

  // Hallmark floor check on StatusLegend.tsx: no literal hex/rgb, no transition-all.
  const source = readFileSync(join(ROOT, "web/src/modules/inventory/StatusLegend.tsx"), "utf8");
  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(source).not.toMatch(/\brgba?\(/);
  expect(source).not.toContain("transition-all");

  // TUI parity: the TUI inventory legend key and panel remain intact.
  const tuiScreens = readFileSync(join(ROOT, "shared/tui/screens.ts"), "utf8");
  expect(tuiScreens).toContain('tr("guide.legend")');
  expect(tuiScreens).toContain('tr("guide.legendHint")');
});
