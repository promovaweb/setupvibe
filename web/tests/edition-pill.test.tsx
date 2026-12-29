/**
 * Edition pill in breadcrumb with OS/distro icon, clean sidebar brand,
 * TUI OS icon and Máquina -> Sistema rename (spec 0073).
 */
import "./dom.ts";
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { icon, osIconKey, resetIcons } from "../../shared/tui/icons.ts";
import { resolveOsIcon } from "../src/components/brand/OsIcon.tsx";
import { OS_ICON_MAP } from "../src/lib/icons.ts";
import { fireEvent, mount, reset, within, world } from "./harness.tsx";

afterEach(() => {
  delete process.env.SETUPVIBE_ICONS;
  resetIcons();
  reset();
});

const readWeb = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

const PALETTE_IDS = [
  "marinho",
  "petroleo",
  "marca",
  "monocromo",
  "ambar",
  "fosforo",
  "floresta",
  "oceano",
  "ameixa",
  "vinho",
  "cobre",
  "promovaweb",
  "tokyonight",
  "indigo",
  "ametista",
  "carmim",
  "brasa",
  "farol",
  "fucsia",
  "jade",
  "linho",
] as const;

function blockOf(source: string, opener: string): string {
  const start = source.indexOf(opener);
  if (start < 0) return "";
  const openBrace = source.indexOf("{", start);
  if (openBrace < 0) return "";
  let depth = 0;
  for (let i = openBrace; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") depth -= 1;
    if (depth === 0) return source.slice(openBrace + 1, i);
  }
  return "";
}

function parseVarMap(block: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const match of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) {
    map[match[1]!] = match[2]!.trim();
  }
  return map;
}

function resolveColor(map: Record<string, string>, name: string, seen = new Set<string>()): string {
  const prop = name.startsWith("--") ? name : `--color-${name}`;
  if (seen.has(prop)) return "";
  seen.add(prop);
  const value = map[prop] ?? "";
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/);
  if (ref) return resolveColor(map, ref[1]!, seen);
  return value;
}

function paletteTokens(source: string, id: (typeof PALETTE_IDS)[number], mode: "dark" | "light"): Record<string, string> {
  const rootRegistry = parseVarMap(blockOf(source, ":root {"));
  const baseDark = parseVarMap(blockOf(source, "@theme {"));
  if (id === "marinho") {
    return mode === "dark" ? { ...rootRegistry, ...baseDark } : { ...rootRegistry, ...baseDark, ...parseVarMap(blockOf(source, ':root[data-theme="light"] {')) };
  }
  const baseLight = parseVarMap(blockOf(source, ':root[data-theme="light"] {'));
  const selector = mode === "dark" ? `:root[data-palette="${id}"]` : `:root[data-theme="light"][data-palette="${id}"]`;
  const pal = parseVarMap(blockOf(source, selector));
  return mode === "dark" ? { ...rootRegistry, ...baseDark, ...pal } : { ...rootRegistry, ...baseDark, ...baseLight, ...pal };
}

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

// SPECSFY: SPEC-0073 US-001 FR-001 FR-002 FR-003 FR-004 FR-005 NFR-001 NFR-002 AC-001
test("AC-001: sidebar brand omits the edition and breadcrumb starts with the clickable edition pill showing the OS icon", async () => {
  const ui = mount("/", world({ edition: "linux" }));
  const banner = await ui.findByRole("banner");
  await within(banner).findByText("vps-01");

  // Sidebar brand shows SetupVibe and symbol without edition text underneath.
  const brandMark = document.querySelector<HTMLElement>("[data-brand-mark]")!;
  expect(brandMark).not.toBeNull();
  const brandLink = brandMark.closest("a")!;
  expect(brandLink.textContent).toContain("SetupVibe");
  expect(brandLink.textContent).not.toContain("linux");

  // Breadcrumb starts with the edition pill, followed by hostname and current page.
  const breadcrumb = within(banner).getByRole("navigation", { name: "Você está em" });
  const items = Array.from(breadcrumb.querySelectorAll<HTMLElement>("ol > li"));
  expect(items.length).toBe(3);

  const pill = items[0]!.querySelector<HTMLAnchorElement>("[data-edition-pill]");
  expect(pill).not.toBeNull();
  expect(pill!.getAttribute("href")).toBe("/settings/edition");
  expect(pill!.getAttribute("aria-label")).toBe("Edição: linux");
  expect(pill!.textContent?.trim()).toBe("linux");
  const svg = pill!.querySelector<SVGElement>("svg[data-os-icon]");
  expect(svg).not.toBeNull();
  expect(svg!.getAttribute("aria-hidden")).toBe("true");
  expect(svg!.getAttribute("data-os-icon")).toBe("linux");

  // Hostname and current page stay intact in the remaining breadcrumb items.
  expect(within(items[1]!).getByRole("link", { name: "vps-01" }).getAttribute("href")).toBe("/");
  expect(items[2]!.getAttribute("aria-current")).toBe("page");
  expect(items[2]!.textContent?.trim()).toBe("Painel");

  // No duplicate sr-only edition span in the banner.
  expect(within(banner).getAllByText("linux")).toHaveLength(1);
});

// SPECSFY: SPEC-0073 US-001 FR-001 FR-002 FR-003 FR-004 FR-005 NFR-001 NFR-002 AC-002
test("AC-002: clicking the edition pill opens /settings/edition, collapsed sidebar preserves brand icon, and OS icons resolve per edition and distro", async () => {
  const ui = mount("/", world({ edition: "server" }));
  const banner = await ui.findByRole("banner");
  await within(banner).findByText("vps-01");

  // Collapse the sidebar: brand mark stays visible, no edition text in sidebar header.
  fireEvent.click(ui.getByRole("button", { name: /Recolher/ }));
  const brandMark = document.querySelector<HTMLElement>("[data-brand-mark]")!;
  expect(brandMark.querySelector("img")).not.toBeNull();
  expect(brandMark.closest("a")!.textContent).not.toContain("server");

  // Click the edition pill to navigate to Settings > Edition.
  const pill = banner.querySelector<HTMLAnchorElement>("[data-edition-pill]")!;
  expect(pill).not.toBeNull();
  expect(pill.className).toContain("focus-visible:");
  fireEvent.click(pill);

  await ui.findByRole("heading", { name: "Configurações" });
  expect(location.pathname).toBe("/settings/edition");
  expect(banner.querySelector<HTMLAnchorElement>("[data-edition-pill]")?.textContent?.trim()).toBe("server");

  // OS icon resolution across editions and Linux distros, with Tux fallback.
  expect(resolveOsIcon("linux").id).toBe("linux");
  expect(resolveOsIcon("server").id).toBe("linux");
  expect(resolveOsIcon("wsl").id).toBe("linux");
  expect(resolveOsIcon("linux", "Debian GNU/Linux 13").id).toBe("debian");
  expect(resolveOsIcon("server", "Ubuntu 24.04").id).toBe("ubuntu");
  expect(resolveOsIcon("linux", "Zorin OS 18").id).toBe("zorin");
  expect(resolveOsIcon("linux", "LMDE 6").id).toBe("lmde");
  expect(resolveOsIcon("linux", "Linux Mint 22").id).toBe("mint");
  expect(resolveOsIcon("macos").id).toBe("macos");
  expect(resolveOsIcon("windows").id).toBe("windows");
  expect(resolveOsIcon("omarchy").id).toBe("arch");
  expect(resolveOsIcon("remote").id).toBe("remote");
  expect(OS_ICON_MAP.macos).toBe("macos");
  expect(OS_ICON_MAP.omarchy).toBe("arch");

  // TUI Nerd Font and plain fallback OS icons.
  expect(osIconKey("macos")).toBe("osMacos");
  expect(osIconKey("windows")).toBe("osWindows");
  expect(osIconKey("omarchy")).toBe("osArch");
  expect(osIconKey("remote")).toBe("osRemote");
  expect(osIconKey("linux", "Debian 13")).toBe("osDebian");
  expect(osIconKey("linux")).toBe("osLinux");
  expect(icon("osLinux").length).toBeGreaterThan(0);
  process.env.SETUPVIBE_ICONS = "0";
  resetIcons();
  expect(icon("osLinux")).toBe("L");
});

// SPECSFY: SPEC-0073 US-001 FR-001 FR-002 FR-003 FR-004 FR-005 NFR-001 NFR-002 AC-003
test("AC-003: edition pill keeps AA contrast across all 21 themes, avoids hanging slash, and Máquina is renamed to Sistema/System", async () => {
  // 1. Contrast >= 4.5:1 across all 21 palettes x 2 modes for ink and ink-2 on well.
  const css = readWeb("styles/app.css");
  for (const palette of PALETTE_IDS) {
    for (const mode of ["dark", "light"] as const) {
      const tokens = paletteTokens(css, palette, mode);
      const well = resolveColor(tokens, "well");
      const ink = resolveColor(tokens, "ink");
      const ink2 = resolveColor(tokens, "ink-2");
      expect([palette, mode, contrast(ink, well) >= 4.5]).toEqual([palette, mode, true]);
      expect([palette, mode, contrast(ink2, well) >= 4.5]).toEqual([palette, mode, true]);
    }
  }

  // 2. TopBar uses OsIcon, tokens only, shrink-0 on pill, truncate on current.
  const topBarSrc = readWeb("components/shell/TopBar.tsx");
  expect(topBarSrc).toContain("<OsIcon");
  expect(topBarSrc).toContain("data-edition-pill");
  expect(topBarSrc).toContain("shrink-0");
  expect(topBarSrc).not.toMatch(/#[0-9a-fA-F]{6}\b|\brgba?\(|\boklch\(/);

  // 3. No hanging trailing slash when a route has no current label.
  const ui = mount("/unknown-screen", world({ edition: "linux" }));
  const banner = await ui.findByRole("banner");
  await within(banner).findByText("vps-01");
  const breadcrumb = within(banner).getByRole("navigation", { name: "Você está em" });
  const text = breadcrumb.textContent?.replace(/\s+/g, " ").trim() ?? "";
  expect(text).not.toMatch(/\/$/);
  expect(breadcrumb.querySelector("[data-edition-pill]")).not.toBeNull();

  // 4. Module /machine is titled "Sistema" in pt-BR and "System" in en, keeping the /machine route.
  reset();
  const sysPt = mount("/machine", world({ edition: "linux" }));
  await sysPt.findByRole("heading", { name: "Sistema", level: 1 });
  expect(location.pathname).toBe("/machine");
  const navPt = within(sysPt.getByRole("navigation", { name: "Módulos" }));
  navPt.getByRole("button", { name: /^Sistema/ });
  expect(navPt.getByRole("link", { name: "Visão geral" }).getAttribute("href")).toBe("/machine");

  fireEvent.click(sysPt.getByRole("button", { name: "EN" }));
  await sysPt.findByRole("heading", { name: "System", level: 1 });
  const navEn = within(sysPt.getByRole("navigation", { name: "Modules" }));
  navEn.getByRole("button", { name: /^System/ });
});
