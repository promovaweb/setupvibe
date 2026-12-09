/**
 * Palette, type and design system of the web (spec 0047): the Petróleo
 * direction chosen by the owner, dark as the default theme, Inter and
 * JetBrains Mono embedded, the roles the system was missing and the bento of
 * the Painel without cut labels or holes. Contrast is measured here, from the
 * tokens of app.css, with the WCAG 2 formula.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { I18nProvider } from "../src/lib/i18n.tsx";
import { credits } from "../../shared/core/app/manifest.ts";
import * as bento from "../src/features/dashboard/ModuleBento.tsx";
import type { ModuleCard } from "../src/lib/types.ts";
import { mount, render, reset, stats, waitFor, world } from "./harness.tsx";

const SRC = new URL("../src/", import.meta.url).pathname;
const ROOT = new URL("../../", import.meta.url).pathname;
const read = (path: string) => (existsSync(join(SRC, path)) ? readFileSync(join(SRC, path), "utf8") : "");
const readRoot = (path: string) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : "");
const css = () => read("styles/app.css");

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts)$/.test(name) && !name.endsWith(".gen.ts") ? [relative(SRC, path)] : [];
  });
}

/** The block a selector opens, up to its closing brace at the same depth. */
function blockOf(source: string, opener: string): string {
  const start = source.indexOf(opener);
  if (start < 0) return "";
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") depth -= 1;
    if (depth === 0) return source.slice(source.indexOf("{", start) + 1, i);
  }
  return "";
}

const dark = () => blockOf(css(), "@theme {");
const light = () => blockOf(css(), ':root[data-theme="light"] {');
const rootVars = () => blockOf(css(), ":root {");
const petroleoDark = () => blockOf(css(), ':root[data-palette="petroleo"] {');
const petroleoLight = () => blockOf(css(), ':root[data-palette="petroleo"][data-theme="light"] {');

function parseVars(block: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const match of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) map[match[1]!] = match[2]!.trim();
  return map;
}
function resolveFrom(map: Record<string, string>, name: string, seen = new Set<string>()): string {
  const prop = name.startsWith("--") ? name : `--color-${name}`;
  if (seen.has(prop)) return "";
  seen.add(prop);
  const value = map[prop] ?? "";
  const ref = value.match(/^var\((--[a-z0-9-]+)\)$/);
  return ref ? resolveFrom(map, ref[1]!, seen) : value;
}
/** A colour token of the dark block (Marinho default), resolving var() across the block and :root. */
const token = (source: string, name: string): string => resolveFrom({ ...parseVars(rootVars()), ...parseVars(dark()), ...parseVars(source) }, name);
/** A token of the light mode (Marinho default): the light block, then what it shares with the dark one. */
const lightToken = (name: string): string => resolveFrom({ ...parseVars(rootVars()), ...parseVars(dark()), ...parseVars(light()) }, name);
/** A token of the preserved Petróleo palette in dark or light mode (spec 0055). */
const petroleoToken = (mode: "dark" | "light", name: string): string =>
  resolveFrom(
    mode === "dark"
      ? { ...parseVars(rootVars()), ...parseVars(dark()), ...parseVars(petroleoDark()) }
      : { ...parseVars(rootVars()), ...parseVars(dark()), ...parseVars(light()), ...parseVars(petroleoDark()), ...parseVars(petroleoLight()) },
    name,
  );

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(a: string, b: string): number {
  expect([a, /^#[0-9A-Fa-f]{6}$/.test(a)]).toEqual([a, true]);
  expect([b, /^#[0-9A-Fa-f]{6}$/.test(b)]).toEqual([b, true]);
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
/** OKLCH hue of a hex colour, in degrees. */
function hue(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r! + 0.5363325363 * g! + 0.0514459929 * b!);
  const m = Math.cbrt(0.2119034982 * r! + 0.6806995451 * g! + 0.1073969566 * b!);
  const s = Math.cbrt(0.0883024619 * r! + 0.2817188376 * g! + 0.6299787005 * b!);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360;
}
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

type Pair = readonly [ink: string, ground: string, need: number];
const TEXT: Pair[] = ["paper", "raised", "well"].flatMap((ground) => ["ink", "ink-2", "muted", "accent", "ok", "warn", "error"].map((ink) => [ink, ground, 4.5] as const));
const SOFT: Pair[] = [["accent-ink", "accent-fill", 4.5], ["accent", "accent-soft", 4.5], ["ok", "ok-soft", 4.5], ["warn", "warn-soft", 4.5], ["error", "error-soft", 4.5]];
const SIGNAL: Pair[] = [["focus", "paper", 3], ["focus", "raised", 3], ["focus", "well", 3], ["rule-strong", "raised", 3], ["rule-strong", "paper", 3], ["chart-1", "raised", 3], ["chart-2", "raised", 3], ["chart-3", "raised", 3], ["chart-ref", "raised", 3]];

afterEach(() => reset());

// SPECSFY: SPEC-0047 AC-001 US-001 FR-001 NFR-001
test("AC-001: @theme declares dark Marinho (spec 0055) and Petróleo is preserved in data-palette", () => {
  const marinhoExpected: Record<string, string> = { paper: "#0B1424", raised: "#111C2F", rule: "#243149", accent: "#C5F23A", "accent-fill": "#C5F23A", "accent-ink": "#0B1424", ok: "#3DD6A3", warn: "#F5B84A", error: "#FF7A7A" };
  for (const [name, value] of Object.entries(marinhoExpected)) expect([name, token(dark(), name).toUpperCase()]).toEqual([name, value]);
  expect(token(dark(), "focus").toUpperCase()).toBe("#C5F23A");

  const petroleoExpected: Record<string, string> = { paper: "#081313", raised: "#0E1A19", well: "#141F1F", rule: "#222E2E", accent: "#5AE5CE", "accent-ink": "#00201D", ok: "#87D576", warn: "#F8C153", error: "#FC7A79" };
  for (const [name, value] of Object.entries(petroleoExpected)) expect([name, petroleoToken("dark", name).toUpperCase()]).toEqual([name, value]);
  expect(petroleoToken("dark", "focus").toUpperCase()).toBe("#5AE5CE");
});

// SPECSFY: SPEC-0047 AC-002 US-001 FR-002 NFR-002
test("AC-002: whoever never chose a theme opens in the dark", async () => {
  const ui = mount("/", world({ stats: stats() }));
  await ui.findByRole("heading", { name: "Painel" });
  await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("dark"));
  // The default block is the dark one: it holds without the attribute and before any script.
  expect(luminance(token(dark(), "paper"))).toBeLessThan(0.02);
  expect(light()).not.toBe("");
  expect(css()).not.toMatch(/prefers-color-scheme/);
  expect(css()).not.toMatch(/:root\[data-theme="dark"\]\s*\{/);
});

// SPECSFY: SPEC-0047 AC-003 US-001 FR-002 FR-003
test("AC-003: the saved choice and the system mode are respected", async () => {
  const original = globalThis.matchMedia;
  let prefersLight = true;
  const listeners: Array<() => void> = [];
  const fake = (query: string) => ({
    get matches() {
      return query.includes("light") ? prefersLight : query.includes("dark") ? !prefersLight : false;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    removeEventListener() {},
    addListener: (listener: () => void) => listeners.push(listener),
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  });
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
  try {
    localStorage.setItem("sv.theme", "light");
    let ui = mount("/", world({ stats: stats() }));
    await ui.findByRole("heading", { name: "Painel" });
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    reset();

    localStorage.setItem("sv.theme", "system");
    ui = mount("/", world({ stats: stats() }));
    await ui.findByRole("heading", { name: "Painel" });
    await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("light"));
    // The browser turns dark: the document follows without a reload.
    prefersLight = false;
    for (const listener of listeners) listener();
    await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("dark"));
  } finally {
    (globalThis as any).matchMedia = original;
    (window as any).matchMedia = original;
  }
});

// SPECSFY: SPEC-0047 AC-004 US-001 FR-001 NFR-001
test("AC-004: the contrast of the dark theme is measured", () => {
  for (const [ink, ground, need] of [...TEXT, ...SOFT, ...SIGNAL]) {
    const ratio = contrast(token(dark(), ink), token(dark(), ground));
    expect([ink, ground, ratio >= need]).toEqual([ink, ground, true]);
  }
  // The sidebar is dark in both themes, and the focus ring shows on it too.
  for (const [ink, ground, need] of [["side-ink", "side", 4.5], ["side-muted", "side", 4.5], ["side-ink", "side-2", 4.5], ["side-signal", "side", 3], ["focus", "side", 3]] as const) {
    expect([ink, ground, contrast(token(dark(), ink), token(dark(), ground)) >= need]).toEqual([ink, ground, true]);
  }
});

// SPECSFY: SPEC-0047 AC-005 US-001 FR-003 NFR-001
test("AC-005: the contrast of the light theme is measured and muted passes AA", () => {
  expect(contrast(lightToken("muted"), lightToken("paper"))).toBeGreaterThanOrEqual(4.5);
  expect(contrast(lightToken("muted"), lightToken("raised"))).toBeGreaterThanOrEqual(4.5);
  for (const [ink, ground, need] of [...TEXT, ...SOFT, ...SIGNAL]) {
    const ratio = contrast(lightToken(ink), lightToken(ground));
    expect([ink, ground, ratio >= need]).toEqual([ink, ground, true]);
  }
  expect(contrast(lightToken("focus"), lightToken("side"))).toBeGreaterThanOrEqual(3);
});

// SPECSFY: SPEC-0047 AC-006 US-001 FR-001 FR-003 FR-006
test("AC-006: the states never pass for the accent", () => {
  for (const pick of [(name: string) => petroleoToken("dark", name), (name: string) => petroleoToken("light", name), (name: string) => token(dark(), name)]) {
    const accent = hue(pick("accent"));
    const states = ["ok", "warn", "error"].map((name) => hue(pick(name)));
    expect(hueGap(states[0]!, accent)).toBeGreaterThan(35);
    expect(hueGap(states[0]!, states[1]!)).toBeGreaterThan(35);
    expect(hueGap(states[1]!, states[2]!)).toBeGreaterThan(35);
    expect(hueGap(states[0]!, states[2]!)).toBeGreaterThan(35);
  }
  const lightAccent = hue(lightToken("accent"));
  const lightStates = ["ok", "warn", "error"].map((name) => hue(lightToken(name)));
  expect(hueGap(lightStates[0]!, lightAccent)).toBeGreaterThan(30);
  expect(hueGap(lightStates[0]!, lightStates[1]!)).toBeGreaterThan(35);
  expect(hueGap(lightStates[1]!, lightStates[2]!)).toBeGreaterThan(35);
  expect(hueGap(lightStates[0]!, lightStates[2]!)).toBeGreaterThan(35);
});

// SPECSFY: SPEC-0047 AC-009 US-002 FR-004 NFR-003
test("AC-009: the licence and the origin of the faces are recorded", () => {
  for (const file of ["brand/fonts/OFL-Inter.txt", "brand/fonts/OFL-JetBrainsMono.txt", "brand/fonts/OFL-SpaceGrotesk.txt"]) expect([file, /SIL OPEN FONT LICENSE/i.test(readRoot(file))]).toEqual([file, true]);
  for (const name of ["Inter", "JetBrains Mono"]) {
    const credit = credits.find((entry) => entry.name === name);
    expect([name, credit?.url.startsWith("https://fonts.google.com/specimen/")]).toEqual([name, true]);
    expect(credit?.role).toMatch(/OFL/);
  }
  // Manrope stays in brand/fonts/ for the logotype (DEC-008) and leaves the binary of the web.
  expect(readRoot("scripts/build-web.ts")).not.toMatch(/manrope-latin\.woff2/);
  expect(read("styles/fonts.css")).not.toMatch(/Manrope/);
});

// SPECSFY: SPEC-0047 AC-010 US-002 FR-005 NFR-003
test("AC-010: the mono marks figures, ids, versions, keys and commands", () => {
  const theme = dark();
  expect(theme).toMatch(/--font-mono:\s*"JetBrains Mono"/);
  expect(theme).toMatch(/--font-body:\s*"Inter"/);
  expect(theme).toMatch(/--font-display:\s*"Space Grotesk"/);
  const base = blockOf(css(), "@layer base {");
  const rule = (selector: RegExp) => base.match(new RegExp(`${selector.source}[^{]*\\{([^}]*)\\}`))?.[1] ?? "";
  expect(rule(/kbd,\s*code,\s*samp,\s*\[data-figure\],\s*\.num/)).toMatch(/font-family:\s*var\(--font-mono\)/);
  expect(rule(/td,\s*\[data-figure\],\s*\.num/)).toMatch(/font-variant-numeric:\s*tabular-nums/);
});

// SPECSFY: SPEC-0047 AC-011 US-003 FR-006 NFR-001
test("AC-011: the missing roles exist and are used", () => {
  for (const name of ["rule-strong", "ok-line", "warn-line", "error-line", "chart-1", "chart-2", "chart-3", "chart-ref", "chart-grid"]) {
    expect([name, token(dark(), name) !== ""]).toEqual([name, true]);
    expect([name, token(light(), name) !== ""]).toEqual([name, true]);
  }
  expect(dark()).toMatch(/--color-focus:\s*var\(--color-accent\)/);
  expect(light()).not.toMatch(/--color-focus:\s*#/);
  const used = sources().map(read).join("\n");
  expect(used).not.toMatch(/border-(ok|warn|error)\/\d+/);
  for (const role of ["border-rule-strong", "border-ok-line", "border-warn-line", "border-error-line", "chart-1", "chart-grid"]) expect([role, used.includes(role)]).toEqual([role, true]);
});

// SPECSFY: SPEC-0047 AC-012 US-003 FR-006 FR-007 NFR-002
test("AC-012: no colour nor hand-written value outside the tokens", () => {
  const rules = css()
    .replace(blockOf(css(), "@theme {"), "")
    .replace(blockOf(css(), ':root[data-theme="light"] {'), "")
    .replace(blockOf(css(), ":root {"), "")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/);
  for (const file of sources()) {
    const text = read(file);
    expect([file, /#[0-9a-fA-F]{6}\b|\brgba?\(|\boklch\(/.test(text)]).toEqual([file, false]);
    expect([file, /rounded-\[|text-\[0\.9375em\]|tracking-\[/.test(text)]).toEqual([file, false]);
  }
});

// SPECSFY: SPEC-0047 AC-013 US-003 FR-007 FR-005
test("AC-013: radius 6/8/12 and a comfortable density", () => {
  expect(dark()).toMatch(/--radius-sm:\s*6px/);
  expect(dark()).toMatch(/--radius-md:\s*8px/);
  expect(dark()).toMatch(/--radius-lg:\s*12px/);
  expect(dark()).toMatch(/--spacing-gutter:\s*1\.25rem/);
  for (const file of sources()) expect([file, /\brounded(-[trblse])?(?=[\s"'`])/.test(read(file))]).toEqual([file, false]);
});

// SPECSFY: SPEC-0047 AC-014 US-001 FR-008 FR-002 NFR-002
test("AC-014: the entry screens take the palette and the faces", async () => {
  const ui = mount("/login", world({ session: false }));
  await ui.findByRole("heading", { level: 1 });
  await waitFor(() => expect(document.documentElement.getAttribute("data-theme")).toBe("dark"));
  expect(token(dark(), "veil").toUpperCase()).toBe(token(dark(), "side").toUpperCase());
  expect(token(dark(), "veil-mark").toUpperCase()).toBe("#C5F23A");
  expect(token(dark(), "veil-signal").toUpperCase()).toBe("#C5F23A");
  expect(petroleoToken("dark", "veil-mark").toUpperCase()).toBe("#5AE5CE");
  expect(petroleoToken("dark", "veil-signal").toUpperCase()).toBe("#5AE5CE");
  expect(css()).not.toMatch(/Manrope/);
});

// SPECSFY: SPEC-0047 AC-017 US-003 NFR-003 FR-008
test("AC-017: the interface documents and the stamp record the new system", () => {
  for (const file of ["DESIGNSYSTEM.MD", "INTERFACE.md", "VIEWSPEC.md"]) {
    const text = readRoot(file);
    for (const word of ["Inter", "JetBrains Mono", "#5AE5CE"]) expect([file, word, text.includes(word)]).toEqual([file, word, true]);
    expect([file, /escuro[^.\n]{0,40}padrão|padrão[^.\n]{0,40}escuro/i.test(text)]).toEqual([file, true]);
    expect([file, text.includes("Manrope")]).toEqual([file, false]);
  }
  expect(css().split("\n").slice(0, 40).join("\n")).toMatch(/Hallmark[^\n]*spec 0047/);
});

// SPECSFY: SPEC-0047 AC-018 US-002 FR-005 FR-004
test("AC-018: display and body families with three weights", () => {
  for (const file of sources()) expect([file, read(file).includes("font-extrabold")]).toEqual([file, false]);
  expect(dark()).toMatch(/--font-display:\s*"Space Grotesk"/);
});

// SPECSFY: SPEC-0047 AC-019 US-001 FR-008 NFR-003
test("AC-019: the entry screens keep the layout of specs 0040 and 0041", () => {
  const layout = read("features/auth/AuthLayout.tsx");
  expect(layout).toContain("lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]");
  expect(layout).toContain("max-w-[25rem]");
  expect(read("features/setup/SetupForm.tsx")).toContain("h-10");
  expect(read("components/ui/button.tsx")).toMatch(/lg:\s*"h-10/);
  // The name on the brand panel takes the heading weight of the system, no heavier.
  expect(read("components/auth/BrandPanel.tsx")).not.toContain("font-extrabold");
});

// The bento of spec 0046 with fourteen units: Inventory and Users wide, Doctor 2 × 2, six small cells.
const fact = (label: string, value: string) => ({ label, value });
const CARDS: ModuleCard[] = [
  { module: "inventory", number: 1, title_key: "tab.inventory", state: "ok", summary: [fact("Instalados", "12")] },
  { module: "user", number: 2, title_key: "tab.user", state: "warn", summary: [fact("Estado", "1 pendência")] },
  { module: "doctor", number: 3, title_key: "tab.doctor", state: "warn", summary: [fact("Avisos", "8")] },
  { module: "logs", number: 4, title_key: "tab.logs", state: "ok", summary: [fact("Execuções", "5"), fact("Falhou", "0")] },
  { module: "tailscale", number: 5, title_key: "tab.tailscale", state: "off", summary: [] },
  { module: "machine", number: 6, title_key: "tab.machine", state: "ok", summary: [fact("Host", "maquina-exemplo"), fact("Sistema", "linux x64"), fact("Ligada há", "23 h 23 min")] },
  { module: "about", number: 7, title_key: "tab.about", state: "ok", summary: [fact("Versão", "2.0.0-dev.68"), fact("Edição", "linux")] },
  { module: "docker", number: 9, title_key: "nav.docker", state: "off", summary: [] },
  { module: "service", number: 0, title_key: "nav.settings", state: "off", summary: [] },
];
const LISTS = { doctor: [{ key: "a", text: "prerequisites pending", tone: "error" as const }], user: null, inventory: null, docker: null };
const units = { large: 4, wide: 2, small: 1 } as const;

function renderBento(columns?: number) {
  const ModuleBento = bento.ModuleBento as any;
  return render(
    <I18nProvider>
      <ModuleBento cards={CARDS} items={[]} lists={LISTS} columns={columns} />
    </I18nProvider>,
  );
}

// SPECSFY: SPEC-0047 AC-015 US-003 FR-009 NFR-003
test("AC-015: the small cells of the bento show the whole label", () => {
  renderBento();
  const cell = document.querySelector('[data-bento-cell="machine"]') as HTMLElement;
  expect(cell.getAttribute("data-size")).toBe("small");
  const facts = [...cell.querySelectorAll("[data-cell-fact]")];
  expect(facts.length).toBe(3);
  for (const entry of facts) {
    // The label sits above its value, whole (finish review of spec 0047).
    expect((entry as HTMLElement).className).toContain("flex-col");
    const [label, value] = [...entry.children] as HTMLElement[];
    expect(label!.className).not.toContain("truncate");
    expect(value!.className).toContain("break-words");
  }
});

// SPECSFY: SPEC-0047 AC-016 US-003 FR-009 FR-007
test("AC-016: the bento fills the grid without a hole", () => {
  const fill = (bento as any).fillCells as ((sizes: string[], columns: number, eligible: boolean[]) => string[]) | undefined;
  expect(typeof fill).toBe("function");
  const sizes = ["wide", "wide", "large", "small", "small", "small", "small", "small", "small"];
  const eligible = [false, false, false, true, false, true, true, false, false];
  const filled = fill!(sizes, 8, eligible);
  const total = filled.reduce((sum, size) => sum + units[size as keyof typeof units], 0);
  expect(total % 8).toBe(0);
  expect(filled).toEqual(["wide", "wide", "large", "small", "small", "wide", "wide", "small", "small"]);
  expect(fill!(sizes, 7, eligible)).toEqual(sizes);
  // A grid that already closes its rows keeps every cell.
  expect(fill!(["wide", "wide"], 2, [false, false])).toEqual(["wide", "wide"]);
});

// SPECSFY: SPEC-0047 AC-020 US-003 FR-009 NFR-002
test("AC-020: the bento keeps every fact and the order of the modules", () => {
  renderBento(8);
  const cells = [...document.querySelectorAll("[data-bento-cell]")] as HTMLElement[];
  expect(cells.map((cell) => cell.getAttribute("data-bento-cell"))).toEqual(CARDS.map((card) => card.module));
  for (const card of CARDS) {
    const cell = document.querySelector(`[data-bento-cell="${card.module}"]`) as HTMLElement;
    for (const entry of card.summary) {
      expect([card.module, entry.label, cell.textContent!.includes(entry.label)]).toEqual([card.module, entry.label, true]);
      expect([card.module, entry.value, cell.textContent!.includes(entry.value)]).toEqual([card.module, entry.value, true]);
    }
  }
  // With eight columns the two last small cells with facts take 2 × 1 and the rows close.
  const total = cells.reduce((sum, cell) => sum + units[cell.getAttribute("data-size") as keyof typeof units], 0);
  expect(total % 8).toBe(0);
});
