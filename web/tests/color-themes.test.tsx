/**
 * Selectable color themes of the web with Marinho as default (spec 0055):
 * twenty-one palettes by `data-palette` and `data-theme`, WCAG 2.2 AA contrast in
 * all 42 pairs, Hallmark token discipline, theme/mode independence and the
 * Settings -> Appearance view (`/settings/appearance`).
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { viewsOf } from "../src/app/modules.ts";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";

const SRC = new URL("../src/", import.meta.url).pathname;
const read = (path: string) => (existsSync(join(SRC, path)) ? readFileSync(join(SRC, path), "utf8") : "");
const css = () => read("styles/app.css");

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

const OTHER_PALETTES = PALETTE_IDS.filter((id) => id !== "marinho");

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts)$/.test(name) && !name.endsWith(".gen.ts") ? [relative(SRC, path)] : [];
  });
}

/** Extracts the declaration body of a CSS block matching a selector opener. */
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

/** Extracts every top-level CSS block whose header contains a token selector. */
function stripTokenBlocks(source: string): string {
  const cleaned = source.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    const brace = cleaned.indexOf("{", i);
    if (brace < 0) {
      out.push(cleaned.slice(i));
      break;
    }
    const header = cleaned.slice(i, brace);
    let depth = 0;
    let end = brace;
    for (; end < cleaned.length; end += 1) {
      if (cleaned[end] === "{") depth += 1;
      if (cleaned[end] === "}") depth -= 1;
      if (depth === 0) break;
    }
    const isTokenBlock =
      /@theme\s*$/.test(header.trim()) ||
      /^:root$/.test(header.trim()) ||
      header.includes(':root[data-theme="light"]') ||
      header.includes('data-palette="');
    if (!isTokenBlock) out.push(cleaned.slice(i, end + 1));
    i = end + 1;
  }
  return out.join("\n");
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
    if (mode === "dark") return { ...rootRegistry, ...baseDark };
    return { ...rootRegistry, ...baseDark, ...parseVarMap(blockOf(source, ':root[data-theme="light"] {')) };
  }
  const paletteDark = parseVarMap(blockOf(source, `:root[data-palette="${id}"] {`));
  if (mode === "dark") return { ...rootRegistry, ...baseDark, ...paletteDark };
  const baseLight = parseVarMap(blockOf(source, ':root[data-theme="light"] {'));
  const paletteLight = parseVarMap(blockOf(source, `:root[data-palette="${id}"][data-theme="light"] {`));
  return { ...rootRegistry, ...baseDark, ...baseLight, ...paletteDark, ...paletteLight };
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  expect([a, /^#[0-9A-Fa-f]{6}$/.test(a)]).toEqual([a, true]);
  expect([b, /^#[0-9A-Fa-f]{6}$/.test(b)]).toEqual([b, true]);
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

afterEach(() => reset());

// SPECSFY: SPEC-0055 AC-007 US-002 FR-004 NFR-001 NFR-002
test("AC-007: @theme declares dark Marinho as default and restricts lime to the five roles", () => {
  const tokens = paletteTokens(css(), "marinho", "dark");
  const expected: Record<string, string> = {
    paper: "#0B1424",
    raised: "#111C2F",
    rule: "#243149",
    muted: "#8D97A6",
    ink: "#EAF0F7",
    side: "#070E1A",
    accent: "#C5F23A",
    "accent-fill": "#C5F23A",
    focus: "#C5F23A",
    "side-signal": "#C5F23A",
    "chart-1": "#C5F23A",
    "accent-ink": "#0B1424",
    ok: "#3DD6A3",
    warn: "#F5B84A",
    error: "#FF7A7A",
  };
  for (const [name, hex] of Object.entries(expected)) {
    expect([name, resolveColor(tokens, name).toUpperCase()]).toEqual([name, hex]);
  }
  expect(resolveColor(tokens, "ok").toUpperCase()).not.toBe(resolveColor(tokens, "accent").toUpperCase());

  const badge = read("components/shell/ConnectionBadge.tsx");
  expect(badge).toMatch(/live-dot[^"]*bg-accent[^"]*text-accent/);
  expect(badge).not.toMatch(/live-dot[^"]*bg-ok/);
});

// SPECSFY: SPEC-0055 AC-008 US-002 FR-004 NFR-001
test("AC-008: light Marinho uses olive for text and links while keeping the primary button lime with navy ink", () => {
  const tokens = paletteTokens(css(), "marinho", "light");
  const expected: Record<string, string> = {
    paper: "#F4F6FA",
    raised: "#FFFFFF",
    rule: "#D7DDE6",
    muted: "#5A6474",
    ink: "#0B1424",
    side: "#0B1424",
    accent: "#4D7C0F",
    "accent-fill": "#C5F23A",
    "accent-ink": "#0B1424",
    focus: "#4D7C0F",
    "chart-1": "#4D7C0F",
  };
  for (const [name, hex] of Object.entries(expected)) {
    expect([name, resolveColor(tokens, name).toUpperCase()]).toEqual([name, hex]);
  }
  expect(contrast(resolveColor(tokens, "ok"), resolveColor(tokens, "paper"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(resolveColor(tokens, "ok"), resolveColor(tokens, "raised"))).toBeGreaterThanOrEqual(4.5);

  const button = read("components/ui/button.tsx");
  expect(button).toMatch(/primary:[^,\n]*bg-accent-fill/);
  expect(button).toMatch(/primary:[^,\n]*text-accent-ink/);
});

// SPECSFY: SPEC-0055 AC-009 US-002 FR-004 FR-005 NFR-002
test("AC-009: all twenty-one themes exist via data-palette and data-theme attributes, preserving Petróleo", () => {
  const source = css();
  for (const id of OTHER_PALETTES) {
    expect([id, "dark", blockOf(source, `:root[data-palette="${id}"] {`) !== ""]).toEqual([id, "dark", true]);
    expect([id, "light", blockOf(source, `:root[data-palette="${id}"][data-theme="light"] {`) !== ""]).toEqual([id, "light", true]);
  }

  const petroleoDark = paletteTokens(source, "petroleo", "dark");
  expect(resolveColor(petroleoDark, "paper").toUpperCase()).toBe("#081313");
  expect(resolveColor(petroleoDark, "raised").toUpperCase()).toBe("#0E1A19");
  expect(resolveColor(petroleoDark, "accent").toUpperCase()).toBe("#5AE5CE");
  expect(resolveColor(petroleoDark, "accent-ink").toUpperCase()).toBe("#00201D");
  expect(resolveColor(petroleoDark, "ok").toUpperCase()).toBe("#87D576");

  const petroleoLight = paletteTokens(source, "petroleo", "light");
  expect(resolveColor(petroleoLight, "accent-fill").toUpperCase()).toBe("#5AE5CE");
  expect(resolveColor(petroleoLight, "accent-ink").toUpperCase()).toBe("#00201D");
  expect(resolveColor(petroleoLight, "accent").toUpperCase()).toBe("#00796B");
});

// SPECSFY: SPEC-0055 AC-010 US-002 FR-005 NFR-001
test("AC-010: WCAG 2.2 AA contrast passes across all twenty-one themes in both dark and light modes", () => {
  const source = css();
  const textPairs: ReadonlyArray<readonly [string, string, number]> = [
    ...["paper", "raised", "well"].flatMap((ground) =>
      ["ink", "ink-2", "muted", "accent", "ok", "warn", "error"].map((ink) => [ink, ground, 4.5] as const),
    ),
    ["accent-ink", "accent-fill", 4.5],
    ["secondary-ink", "secondary", 4.5],
    ["accent", "accent-soft", 4.5],
    ["ok", "ok-soft", 4.5],
    ["warn", "warn-soft", 4.5],
    ["error", "error-soft", 4.5],
    ["side-ink", "side", 4.5],
    ["side-muted", "side", 4.5],
    ["side-ink", "side-2", 4.5],
  ];
  const controlPairs: ReadonlyArray<readonly [string, string, number]> = [
    ["focus", "raised", 3],
    ["focus", "paper", 3],
    ["rule-strong", "raised", 3],
    ["rule-strong", "paper", 3],
    ["chart-1", "raised", 3],
    ["chart-2", "raised", 3],
    ["chart-3", "raised", 3],
    ["chart-ref", "raised", 3],
    ["side-signal", "side", 3],
  ];

  for (const id of PALETTE_IDS) {
    for (const mode of ["dark", "light"] as const) {
      if (id !== "marinho") {
        const selector = mode === "dark" ? `:root[data-palette="${id}"] {` : `:root[data-palette="${id}"][data-theme="light"] {`;
        expect([id, mode, blockOf(source, selector) !== ""]).toEqual([id, mode, true]);
      }
      const tokens = paletteTokens(source, id, mode);
      for (const [ink, ground, need] of [...textPairs, ...controlPairs]) {
        const fg = resolveColor(tokens, ink);
        const bg = resolveColor(tokens, ground);
        const ratio = contrast(fg, bg);
        expect([id, mode, `${ink}/${ground}`, ratio >= need]).toEqual([id, mode, `${ink}/${ground}`, true]);
      }
    }
  }
});

// SPECSFY: SPEC-0055 AC-011 US-002 FR-005 NFR-002
test("AC-011: Hallmark token discipline leaves zero literal colors outside token blocks", () => {
  const outside = stripTokenBlocks(css());
  expect(outside).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/);

  for (const file of sources()) {
    const text = read(file);
    expect([file, /#[0-9a-fA-F]{6}\b|\brgba?\(|\bhsla?\(|\boklch\(/.test(text)]).toEqual([file, false]);
  }

  const picker = read("features/settings/PalettePicker.tsx");
  expect(picker).not.toBe("");
  expect(picker).toContain("data-palette=");
  for (const tokenClass of ["bg-paper", "bg-raised", "bg-accent-fill", "bg-ok"]) {
    expect([tokenClass, picker.includes(tokenClass)]).toEqual([tokenClass, true]);
  }
  expect(picker).not.toMatch(/style=\{\{[^}]*(color|background)/i);
});

// SPECSFY: SPEC-0055 AC-012 US-002 FR-006 NFR-002
test("AC-012: color theme and light/dark/system mode are independent on the web", async () => {
  const original = globalThis.matchMedia;
  const fake = (query: string) => ({
    matches: query.includes("light"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  });
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
  try {
    localStorage.setItem("sv.theme", "light");
    const w = world();
    const ui = mount("/settings/appearance", w);
    const group = await ui.findByRole("radiogroup", { name: /Tema de cores/i });
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    fireEvent.click(within(group).getByRole("radio", { name: /Floresta/i }));
    await waitFor(() => expect(document.documentElement.getAttribute("data-palette")).toBe("floresta"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    const modeGroup = ui.getByRole("radiogroup", { name: "Tema" });
    fireEvent.click(within(modeGroup).getByRole("radio", { name: "Escuro" }));
    await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("dark"));
    expect(document.documentElement.getAttribute("data-palette")).toBe("floresta");

    fireEvent.click(within(modeGroup).getByRole("radio", { name: "Do sistema" }));
    await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("light"));
    expect(document.documentElement.getAttribute("data-palette")).toBe("floresta");
  } finally {
    (globalThis as any).matchMedia = original;
    (window as any).matchMedia = original;
  }
});

// SPECSFY: SPEC-0055 AC-013 US-002 FR-006 FR-007 NFR-002
test("AC-013: Settings Appearance lets the admin pick among twenty-one themes and persists via PATCH /api/v1/settings", async () => {
  const w = world();
  const ui = mount("/settings/appearance", w);
  const group = await ui.findByRole("radiogroup", { name: /Tema de cores/i });
  const radios = within(group).getAllByRole("radio");
  expect(radios).toHaveLength(21);

  const marca = group.querySelector('[data-palette-option="marca"]') as HTMLElement;
  expect(marca.textContent).toContain("SetupVibe");
  expect(marca.textContent).not.toContain("Marca SetupVibe");

  const cobre = within(group).getByRole("radio", { name: /Cobre/i });
  fireEvent.click(cobre);

  expect(document.documentElement.getAttribute("data-palette")).toBe("cobre");
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings").at(-1)?.body).toEqual({ palette: "cobre" }));
  await waitFor(() => expect(cobre.getAttribute("aria-checked")).toBe("true"));
  const region = ui.getByRole("region", { name: "Aparência" });
  expect((await within(region).findByRole("status")).textContent).toContain("Cobre");

  const linho = within(group).getByRole("radio", { name: /Linho/i });
  fireEvent.click(linho);
  expect(document.documentElement.getAttribute("data-palette")).toBe("linho");
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings").at(-1)?.body).toEqual({ palette: "linho" }));
});

// SPECSFY: SPEC-0055 AC-014 US-002 FR-006 FR-007 NFR-002
test("AC-014: a failure saving the color theme reverts data-palette and announces an alert", async () => {
  const w = world({ tui: { palette: "petroleo" } as any });
  (w as any).palette = "petroleo";
  const ui = mount("/settings/appearance", w);
  const group = await ui.findByRole("radiogroup", { name: /Tema de cores/i });
  const petroleo = within(group).getByRole("radio", { name: /^Petróleo/i });
  await waitFor(() => expect(petroleo.getAttribute("aria-checked")).toBe("true"));
  await waitFor(() => expect(document.documentElement.getAttribute("data-palette")).toBe("petroleo"));

  const originalFetch = (globalThis as any).fetch;
  (globalThis as any).fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input), location.origin);
    if ((init.method ?? "GET").toUpperCase() === "PATCH" && url.pathname === "/api/v1/settings") {
      return new Response(JSON.stringify({ ok: false, error: { code: "generic_error", message: "save failed" } }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
    return originalFetch(input, init);
  };

  fireEvent.click(within(group).getByRole("radio", { name: /Vinho/i }));

  const region = ui.getByRole("region", { name: "Aparência" });
  await within(region).findByRole("alert");
  await waitFor(() => expect(document.documentElement.getAttribute("data-palette")).toBe("petroleo"));
  expect(petroleo.getAttribute("aria-checked")).toBe("true");
});

// SPECSFY: SPEC-0055 AC-015 US-002 FR-007 NFR-001
test("AC-015: Appearance is in the Settings sidebar and ViewTabs, #aparencia redirects, and radiogroup works by keyboard", async () => {
  const settingsViews = viewsOf("settings", "/settings") ?? [];
  expect(settingsViews.map((v) => v.route)).toContain("/settings/appearance");

  const w = world();
  const ui = mount("/settings#aparencia", w);
  await waitFor(() => expect(location.pathname).toBe("/settings/appearance"));

  const sub = document.querySelector("aside [data-sub='settings']") as HTMLElement;
  expect(sub).not.toBeNull();
  const link = within(sub).getByRole("link", { name: "Aparência" });
  expect(link.getAttribute("href")).toBe("/settings/appearance");
  expect(link.getAttribute("aria-current")).toBe("page");

  const group = await ui.findByRole("radiogroup", { name: /Tema de cores/i });
  const radios = within(group).getAllByRole("radio");
  expect(radios).toHaveLength(21);

  const marinho = radios[0]!;
  expect(marinho.getAttribute("aria-checked")).toBe("true");
  expect(marinho.textContent).toContain("Ativo");
  expect(marinho.querySelector("svg")).not.toBeNull();
  const swatch = marinho.querySelector('[data-palette="marinho"]');
  expect(swatch).not.toBeNull();
  expect(swatch?.getAttribute("aria-hidden")).toBe("true");

  marinho.focus();
  fireEvent.keyDown(marinho, { key: "ArrowRight" });
  await waitFor(() => expect(radios[1]!.getAttribute("aria-checked")).toBe("true"));
  expect(document.documentElement.getAttribute("data-palette")).toBe("petroleo");
});

// SPECSFY: SPEC-0071 US-002 FR-010 NFR-001 NFR-002 NFR-003 AC-018
test("AC-018: all twenty-one themes (dark and light) define --color-rule-soft visible yet softer than --color-rule and weaker than --color-focus", () => {
  const source = css();
  for (const id of PALETTE_IDS) {
    for (const mode of ["dark", "light"] as const) {
      const tokens = paletteTokens(source, id, mode);
      const soft = resolveColor(tokens, "rule-soft");
      const rule = resolveColor(tokens, "rule");
      const paper = resolveColor(tokens, "paper");
      const raised = resolveColor(tokens, "raised");
      const focus = resolveColor(tokens, "focus");

      const crSoftPaper = contrast(soft, paper);
      const crRulePaper = contrast(rule, paper);
      const crSoftRaised = contrast(soft, raised);
      const crFocusPaper = contrast(focus, paper);

      // Visible on both paper and raised, strictly softer than --color-rule, and weaker than --color-focus (>= 3:1).
      expect([id, mode, "rule-soft/paper >= 1.08", crSoftPaper >= 1.08]).toEqual([id, mode, "rule-soft/paper >= 1.08", true]);
      expect([id, mode, "rule-soft/raised >= 1.05", crSoftRaised >= 1.05]).toEqual([id, mode, "rule-soft/raised >= 1.05", true]);
      expect([id, mode, "rule-soft < rule on paper", crSoftPaper < crRulePaper]).toEqual([id, mode, "rule-soft < rule on paper", true]);
      expect([id, mode, "focus > rule on paper", crFocusPaper > crRulePaper]).toEqual([id, mode, "focus > rule on paper", true]);
    }
  }
});
