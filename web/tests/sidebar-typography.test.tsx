/** Sidebar redesign and typography scale (spec 0056, Hallmark). */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { fireEvent, mount, reset, within, world } from "./harness.tsx";

afterEach(reset);

const readRoot = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const readWeb = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
const existsRoot = (path: string) => existsSync(new URL(`../../${path}`, import.meta.url));

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// SPECSFY: SPEC-0056 US-001 US-002 US-003 FR-001 FR-002 FR-003 FR-004 FR-005 FR-006 NFR-001 NFR-002 NFR-003 NFR-004 AC-001
test("AC-001: redesigned sidebar removes the old 2px left bar and uses icon-badge as default active marker", async () => {
  const ui = mount("/", world());
  const nav = await ui.findByRole("navigation", { name: "Módulos" });
  await within(nav).findByRole("link", { name: /Inventário/ });

  // Active item on "/" carries the new icon-badge marker with vt-mark, never the old w-0.5 left stripe.
  const active = nav.querySelector<HTMLElement>('[aria-current="page"]')!;
  expect(active).not.toBeNull();
  const mark = active.querySelector<HTMLElement>("[data-active-mark]");
  expect(mark).not.toBeNull();
  expect(mark!.getAttribute("data-marker")).toBe("icon-badge");
  expect(mark!.className).toMatch(/\bvt-mark\b/);
  expect(mark!.className).not.toMatch(/\bw-0\.5\b/);
  expect(active.querySelector(".w-0\\.5")).toBeNull();

  // Navigate to a module with views inside a group (/settings): parent has aria-current="true", open child has aria-current="page" and [data-sub-mark] without w-0.5.
  fireEvent.click(nav.querySelector<HTMLElement>("a[href=\"/settings\"]")!);
  await ui.findByRole("heading", { level: 1, name: "Configurações" });
  const parent = nav.querySelector<HTMLElement>('[aria-current="true"]')!;
  expect(parent).not.toBeNull();
  expect(parent.querySelector('[data-active-mark][data-marker="icon-badge"]')).not.toBeNull();
  const subActive = nav.querySelector<HTMLElement>('[data-sub] [aria-current="page"]')!;
  expect(subActive).not.toBeNull();
  const subMark = subActive.querySelector<HTMLElement>("[data-sub-mark]");
  expect(subMark).not.toBeNull();
  expect(subMark!.className).not.toMatch(/\bw-0\.5\b/);
  // The active sub item has the lime capsule of Painel and Migração around its icon, without a box, a ring or a diamond.
  expect(subMark!.className).toMatch(/\bbg-side-signal\b/);
  expect(subMark!.querySelector("svg")).not.toBeNull();
  // The name and the stretch of the line beside it take the color of the capsule.
  for (const item of [parent, subActive]) {
    expect(item.className).toMatch(/\btext-side-signal\b/);
    expect(item.querySelectorAll("[data-line-mark]")).toHaveLength(1);
  }
  expect(nav.querySelectorAll("[data-line-mark]")).toHaveLength(2);
  for (const item of [parent, subActive]) expect(item.className).not.toMatch(/\bring-1\b|(^| )bg-side-2/);

  // Collapsing the sidebar keeps the icon-badge marker and aria-current on the active item.
  const collapse = ui.getByRole("button", { name: /Recolher/ });
  fireEvent.click(collapse);
  const collapsedActive = nav.querySelector<HTMLElement>('[aria-current]')!;
  expect(collapsedActive).not.toBeNull();
  expect(collapsedActive.querySelector('[data-active-mark][data-marker="icon-badge"]')).not.toBeNull();
});

// SPECSFY: SPEC-0056 US-001 US-002 US-003 FR-001 FR-002 FR-003 FR-004 FR-005 FR-006 NFR-001 NFR-002 NFR-003 NFR-004 AC-002
test("AC-002: Space Grotesk OFL is embedded locally and the typography scale is the one of the Agentfy panel", () => {
  expect(existsRoot("brand/fonts/space-grotesk-latin.woff2")).toBe(true);
  expect(existsRoot("brand/fonts/space-grotesk-latin-ext.woff2")).toBe(true);
  expect(existsRoot("brand/fonts/OFL-SpaceGrotesk.txt")).toBe(true);
  expect(readRoot("brand/fonts/OFL-SpaceGrotesk.txt")).toMatch(/SIL OPEN FONT LICENSE/i);

  const fontsCss = readWeb("styles/fonts.css");
  expect(fontsCss).toContain('font-family: "Space Grotesk"');
  expect(fontsCss).toContain("/assets/space-grotesk-latin.woff2");
  expect(fontsCss).toContain("/assets/space-grotesk-latin-ext.woff2");
  expect(fontsCss).not.toMatch(/https?:\/\//);

  const buildWeb = readRoot("scripts/build-web.ts");
  expect(buildWeb).toContain("space-grotesk-latin.woff2");
  expect(buildWeb).toContain("space-grotesk-latin-ext.woff2");

  const css = readWeb("styles/app.css");
  const theme = css.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  expect(theme).toMatch(/--font-display:\s*"Space Grotesk"/);
  expect(theme).toMatch(/--font-body:\s*"Inter"/);
  expect(theme).toMatch(/--font-mono:\s*"JetBrains Mono"/);
  expect(theme).toMatch(/--text-xs:\s*0\.8125rem/);
  expect(theme).toMatch(/--text-sm:\s*0\.875rem/);
  expect(theme).toMatch(/--text-base:\s*0\.9375rem/);
  expect(theme).toMatch(/--text-lg:\s*1\.0625rem/);
  expect(theme).toMatch(/--text-xl:\s*1\.1875rem/);
  expect(theme).toMatch(/--text-2xl:\s*1\.375rem/);
  expect(theme).toMatch(/--text-figure:\s*1\.1875rem/);
  expect(theme).toMatch(/--sidebar:\s*20\.5rem/);
});

// SPECSFY: SPEC-0056 US-001 US-002 US-003 FR-001 FR-002 FR-003 FR-004 FR-005 FR-006 NFR-001 NFR-002 NFR-003 NFR-004 AC-003
test("AC-003: three distinct active markers work via tokens across all eleven themes with AA contrast and reduced motion", async () => {
  for (const variant of ["icon-badge", "cutout-tab", "typo-prompt"] as const) {
    reset();
    document.documentElement.dataset.sidebarMarker = variant;
    const ui = mount("/", world());
    const nav = await ui.findByRole("navigation", { name: "Módulos" });
    await within(nav).findByRole("link", { name: /Inventário/ });
    expect(nav.getAttribute("data-sidebar-marker")).toBe(variant);
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]')!;
    const mark = active.querySelector<HTMLElement>("[data-active-mark]")!;
    expect(mark).not.toBeNull();
    expect(mark.getAttribute("data-marker")).toBe(variant);
    expect(mark.className).toMatch(/\bvt-mark\b/);
  }
  delete document.documentElement.dataset.sidebarMarker;

  // Contrast of side-signal vs side >= 4.5:1 in all 11 palettes x 2 modes.
  const css = readWeb("styles/app.css");
  const palettes = ["marinho", "petroleo", "marca", "monocromo", "ambar", "fosforo", "floresta", "oceano", "ameixa", "vinho", "cobre"];
  for (const p of palettes) {
    for (const mode of ["dark", "light"]) {
      const side = css.match(new RegExp(`--pal-${p}-${mode}-side:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
      const sig = css.match(new RegExp(`--pal-${p}-${mode}-side-signal:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
      expect([p, mode, contrast(sig, side) >= 4.5]).toEqual([p, mode, true]);
    }
  }

  // No literal colors in shell files, Hallmark stamp updated for spec 0056, reduced motion preserved.
  for (const file of ["components/shell/AppSidebar.tsx", "components/shell/AppShell.tsx", "components/shell/PageHeader.tsx"]) {
    const src = readWeb(file);
    expect([file, /#[0-9a-fA-F]{6}\b|\brgba?\(|\boklch\(/.test(src)]).toEqual([file, false]);
  }
  expect(css.split("\n").slice(0, 40).join("\n")).toMatch(/Hallmark[^\n]*spec 0056/);
  expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});
