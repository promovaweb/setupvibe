/**
 * Redesign of the whole authenticated web (spec 0044): fluid layout, toggles
 * instead of checkboxes, motion, charts drawn from the data of the API,
 * icons, empty states that explain, one system of surfaces, and what must
 * not change (routes, commands, entry screens).
 */
import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { act, FakeSocket, fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world } from "./harness.tsx";
import { docker, doctor, inventory, logs, machine, machineLive, tailscale, users } from "./modules/fixtures.ts";

afterEach(reset);

const SRC = new URL("../src/", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const css = () => read("styles/app.css");

/** Every source file of the web, by its path under `web/src`. */
function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts|css)$/.test(name) ? [relative(SRC, path)] : [];
  });
}

/** The block of the CSS source that a selector opens, up to its closing brace at the same depth. */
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

const token = (source: string, name: string) => source.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1] ?? "";
// Spec 0047 (DEC-002): the dark mode is the @theme block; the light block overrides it by data-theme, so a light token falls back to the dark one.
const darkTokens = () => css().match(/@theme\s*\{([^}]*)\}/)?.[1] ?? "";
const lightTokens = () => (css().match(/:root\[data-theme="light"\]\s*\{([^}]*)\}/)?.[1] ?? "") + darkTokens();

function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, b2] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b2!;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const enterIndex = (element: Element) => Number((element as HTMLElement).style.getPropertyValue("--enter"));
const rowsOf = (grid: HTMLElement) => within(grid).getAllByRole("row").filter((row) => row.hasAttribute("data-row"));

// SPECSFY: SPEC-0044 AC-001 US-001 FR-001
test("AC-001: the shell holds the content in no centred container", async () => {
  expect(css()).not.toMatch(/--container\s*:/);
  for (const file of ["components/shell/AppShell.tsx", "components/update/UpdateBanner.tsx"]) {
    expect(read(file)).not.toMatch(/mx-auto|max-w-\(--container\)/);
  }
  const ui = mount("/", world({ stats: stats() }));
  await ui.findByRole("heading", { name: "Painel" });
  const page = document.querySelector("main [data-page]") as HTMLElement;
  expect(page).not.toBeNull();
  expect(page.className).toMatch(/\bw-full\b/);
  expect(page.className).not.toMatch(/mx-auto|max-w-/);
});

// SPECSFY: SPEC-0044 AC-002 US-001 FR-001
test("AC-002: no page caps its own width, and the sections sit in a fluid grid", async () => {
  expect(read("features/settings/SettingsPage.tsx")).not.toMatch(/max-w-3xl/);
  expect(read("modules/doctor/DoctorPage.tsx")).not.toMatch(/max-w-4xl/);
  for (const file of sources().filter((path) => /(Page|Shell|Banner)\.tsx$/.test(path))) {
    expect([file, /max-w-(2xl|3xl|4xl|5xl|6xl|7xl|\(--container\))/.test(read(file))]).toEqual([file, false]);
  }
  const ui = mount("/settings", world());
  await ui.findByRole("heading", { name: "Acessos" });
  expect(document.querySelector('main [data-layout="fluid"]')).not.toBeNull();
  reset();
  // Since spec 0046 the Doctor is one strip and one list in tabs, both on the whole width.
  const other = mount("/doctor", world({ doctor: doctor() }));
  await other.findByRole("heading", { name: "Doctor" });
  await waitFor(() => expect(document.querySelector("main [data-strip]")).not.toBeNull());
});

// SPECSFY: SPEC-0044 AC-003 US-001 FR-001 FR-007
test("AC-003: wide breakpoints exist and the pages have grids that gain columns", async () => {
  const theme = lightTokens();
  expect(theme).toMatch(/--breakpoint-2xl:\s*96rem/);
  expect(theme).toMatch(/--breakpoint-3xl:\s*120rem/);
  const pages: Array<[string, () => ReturnType<typeof world>, string]> = [
    // Since spec 0046 a view holds one focus: the grids that gain columns are the views with two blocks.
    ["/machine/storage", () => world({ machine: machine() }), "Máquina"],
    ["/about", () => world(), "Sobre"],
    ["/tailscale", () => world({ tailscale: tailscale() }), "Tailscale"],
  ];
  for (const [path, make, title] of pages) {
    const ui = mount(path, make());
    await ui.findByRole("heading", { name: title, level: 1 });
    await waitFor(() => expect([path, document.querySelectorAll('main [data-layout="fluid"]').length > 0]).toEqual([path, true]));
    const grid = document.querySelector('main [data-layout="fluid"]') as HTMLElement;
    // Columns come from auto-fit tracks or from a column count per breakpoint.
    expect([path, /auto-fi(t|ll)|(xl|2xl|3xl):grid-cols-|(xl|2xl|3xl):col-span-|(xl|2xl|3xl):columns-\d/.test(grid.outerHTML)]).toEqual([path, true]);
    reset();
  }
});

// SPECSFY: SPEC-0044 AC-004 US-003 FR-002
test("AC-004: no checkbox exists in the source of the web", () => {
  const found = sources().filter((file) => /type=["']?checkbox|role=["']checkbox["']|\[type="checkbox"\]/.test(read(file)));
  expect(found).toEqual([]);
  // The selection of the grid is built on the Switch primitive.
  expect(read("components/data/DataGrid.tsx")).toMatch(/from "\.\.\/ui\/switch\.tsx"/);
});

// SPECSFY: SPEC-0044 AC-005 US-003 FR-002
test("AC-005: a row of the grid is marked with a switch", async () => {
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const toggle = within(grid).getByRole("switch", { name: "Marcar jq" });
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(grid.querySelectorAll('[role="checkbox"], input[type="checkbox"]').length).toBe(0);
  fireEvent.click(toggle);
  expect(within(grid).getByRole("switch", { name: "Marcar jq" }).getAttribute("aria-checked")).toBe("true");
  within(ui.getByRole("region", { name: "Seleção" })).getByText(/1 item marcado|1 marcado/);
});

// SPECSFY: SPEC-0044 AC-006 US-003 FR-002
test("AC-006: select all is on only with every row marked, and a counter shows the partial selection", async () => {
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const total = rowsOf(grid).length;
  const all = () => within(grid).getByRole("switch", { name: "Marcar os itens visíveis" });
  const count = () => grid.querySelector("[data-selection-count]")?.textContent ?? "";
  expect(all().getAttribute("aria-checked")).toBe("false");
  fireEvent.click(within(grid).getByRole("switch", { name: "Marcar jq" }));
  expect(all().getAttribute("aria-checked")).toBe("false");
  expect(count()).toBe(`1 de ${total}`);
  fireEvent.click(all());
  expect(all().getAttribute("aria-checked")).toBe("true");
  expect(count()).toBe(`${total} de ${total}`);
  expect(within(grid).getAllByRole("switch").every((item) => item.getAttribute("aria-checked") === "true")).toBe(true);
  fireEvent.click(all());
  expect(count()).toBe(`0 de ${total}`);
  expect(within(grid).getAllByRole("switch").every((item) => item.getAttribute("aria-checked") === "false")).toBe(true);
});

// SPECSFY: SPEC-0044 AC-007 US-002 FR-003
test("AC-007: the sections of a screen enter in an orchestrated sequence", async () => {
  const pages: Array<[string, () => ReturnType<typeof world>, string]> = [
    ["/", () => world({ stats: stats(), overview: overviewWithFailures(0) }), "Painel"],
    ["/machine", () => world({ machine: machine() }), "Máquina"],
    ["/settings", () => world(), "Configurações"],
  ];
  for (const [path, make, title] of pages) {
    const ui = mount(path, make());
    const heading = await ui.findByRole("heading", { name: title, level: 1 });
    await waitFor(() => expect([path, document.querySelectorAll("main .enter-rise").length >= 3]).toEqual([path, true]));
    const order = [...document.querySelectorAll("main .enter-rise")].map(enterIndex);
    expect(order[0]).toBe(0);
    expect(new Set(order).size).toBeGreaterThanOrEqual(3);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The header of the page enters first.
    expect(enterIndex(heading.closest(".enter-rise")!)).toBe(0);
    reset();
  }
});

// SPECSFY: SPEC-0044 AC-008 US-002 FR-003
test("AC-008: changing module swaps the page with a transition", async () => {
  const ui = mount("/", world({ stats: stats(), inventory: inventory() }));
  await ui.findByRole("heading", { name: "Painel" });
  const first = document.querySelector("main [data-page]") as HTMLElement;
  expect(first.getAttribute("data-page")).toBe("dashboard");
  expect(first.className).toMatch(/\bpage-enter\b/);
  fireEvent.click(await within(ui.getByRole("navigation", { name: "Módulos" })).findByRole("link", { name: /Inventário/ }));
  await ui.findByRole("heading", { name: "Inventário", level: 1 });
  const second = document.querySelector("main [data-page]") as HTMLElement;
  expect(second.getAttribute("data-page")).toBe("inventory");
  expect(second).not.toBe(first);
  const frames = blockOf(css(), "@keyframes sv-page");
  expect(frames).toMatch(/opacity/);
  expect(frames).not.toMatch(/\b(width|height|top|left|margin|padding)\s*:/);
});

// SPECSFY: SPEC-0044 AC-009 US-004 FR-003 NFR-001 NFR-004
test("AC-009: reduced motion stops every new animation at its end state", () => {
  const source = css();
  // Every reduced-motion block of the sheet: the reset of the base layer and the list of utilities at the end.
  const reduced = source.split("@media (prefers-reduced-motion: reduce)").slice(1).map((part) => blockOf(`@media (prefers-reduced-motion: reduce)${part}`, "@media (prefers-reduced-motion: reduce)")).join("\n");
  for (const name of ["page-enter", "enter-rise", "num-tick", "bar-grow", "spark-in", "dialog-in", "row-in"]) {
    expect([name, source.includes(`@utility ${name}`) || source.includes(`.${name}`)]).toEqual([name, true]);
    expect([name, reduced.includes(name)]).toEqual([name, true]);
  }
  for (const name of ["sv-page", "sv-tick", "sv-grow", "sv-spark", "sv-dialog", "sv-row"]) {
    const frames = blockOf(source, `@keyframes ${name}`);
    expect([name, frames.length > 0]).toEqual([name, true]);
    const animated = [...frames.matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1]);
    expect([name, animated.filter((property) => property !== "opacity" && property !== "transform")]).toEqual([name, []]);
  }
  expect(source).not.toMatch(/transition(-property)?:\s*all\b/);
  for (const file of sources().filter((path) => path.endsWith(".tsx"))) {
    expect([file, /\btransition-all\b|transition-\[(width|height|top|left)/.test(read(file))]).toEqual([file, false]);
  }
});

// SPECSFY: SPEC-0044 AC-010 US-002 FR-004 NFR-003
test("AC-010: the dashboard draws meters and a live line from the readings it receives", async () => {
  const ui = mount("/", world({ overview: overviewWithFailures(0) }));
  const now = await ui.findByRole("region", { name: "Agora" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  // Before the first reading there is no line and no number.
  expect(now.querySelector("[data-spark] path")).toBeNull();
  expect(now.textContent).not.toMatch(/\d+%/);
  const socket = FakeSocket.last();
  for (const cpu of [20, 40, 60]) act(() => socket.emit("stats", stats(cpu)));
  await within(now).findByText("60%");
  for (const name of ["cpu", "memory", "disk", "network"]) {
    const stat = now.querySelector(`[data-stat="${name}"]`) as HTMLElement;
    expect([name, stat !== null]).toEqual([name, true]);
    expect([name, stat.querySelector("svg[aria-hidden]") !== null]).toEqual([name, true]);
  }
  const spark = now.querySelector('[data-stat="cpu"] [data-spark]') as HTMLElement;
  expect(spark.getAttribute("data-points")).toBe("3");
  expect(spark.getAttribute("data-values")).toBe("20,40,60");
  expect(spark.querySelector("path")).not.toBeNull();
  expect(within(now.querySelector('[data-stat="cpu"]') as HTMLElement).getByRole("meter")).toBeDefined();
});

// SPECSFY: SPEC-0044 AC-011 US-002 FR-004 FR-006
test("AC-011: the history chart in Machine has an area, a grid and an axis, and an empty state that explains", async () => {
  const start = Date.parse("2026-12-06T06:00:00.000Z");
  const history = Array.from({ length: 24 }, (_, i) => ({ at: new Date(start + i * 900_000).toISOString(), avg: 20 + i, min: 10 + i, max: 30 + i }));
  // The history chart lives in Machine (/machine/cpu) since spec 0057 DEC-006 removed the Painel tabs.
  const ui = mount("/machine/cpu", world({ machine: machine(), history, stats: stats() }));
  const chart = await waitFor(() => {
    const el = document.querySelector("[data-chart-forecast]") as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });
  expect(chart.querySelectorAll("path[data-series]").length).toBe(1);
  expect(chart.querySelectorAll("path[data-area]").length).toBe(1);
  const lines = chart.querySelectorAll("[data-grid-line]").length;
  expect(lines).toBeGreaterThanOrEqual(3);
  expect(lines).toBeLessThanOrEqual(5);
  expect(chart.querySelectorAll("[data-axis-value]").length).toBeGreaterThanOrEqual(2);
  reset();

  mount("/machine/cpu", world({ machine: machine(), history: [], stats: stats() }));
  const note = await waitFor(() => {
    const el = document.querySelector("[data-empty]") as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });
  expect(note.querySelector("[data-empty-icon] svg")).not.toBeNull();
  expect(note.querySelector("[data-empty-title]")?.textContent?.length).toBeGreaterThan(0);
  expect(note.querySelector("[data-empty-reason]")?.textContent?.length).toBeGreaterThan(0);
});

// SPECSFY: SPEC-0044 AC-012 US-002 FR-004
test("AC-012: the machine shows the cores as bars and the storage as meters", async () => {
  // Cores and storage are views of their own since spec 0046.
  let ui = mount("/machine/cpu", world({ machine: machine() }));
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().emit("stats", machineLive(37)));
  const cores = await ui.findByRole("region", { name: "Núcleos" });
  const chart = cores.querySelector('[data-chart="cores"]') as HTMLElement;
  expect(chart).not.toBeNull();
  const bars = within(chart).getAllByRole("meter");
  expect(bars.length).toBe(machineLive(37).per_core!.length);
  expect(bars.map((bar) => bar.getAttribute("aria-valuenow"))).toEqual(machineLive(37).per_core!.map((value) => String(Math.round(value))));
  reset();
  ui = mount("/machine/storage", world({ machine: machine() }));
  const storage = await ui.findByRole("grid", { name: "Armazenamento" });
  expect(within(storage).getAllByRole("meter").length).toBeGreaterThan(0);
});

// SPECSFY: SPEC-0044 AC-013 US-002 FR-004 NFR-003
test("AC-013: distribution bars add up to the rows the screen itself lists", async () => {
  const sum = (chart: Element) => [...chart.querySelectorAll("[data-segment]")].reduce((total, segment) => total + Number(segment.getAttribute("data-value")), 0);
  const labelled = (chart: Element) => [...chart.querySelectorAll("[data-legend-item]")].every((item) => /\d/.test(item.textContent ?? "") && /\p{L}/u.test(item.textContent ?? ""));

  let ui = mount("/doctor", world({ doctor: doctor() }));
  await ui.findByRole("heading", { name: "Doctor", level: 1 });
  let chart = await waitFor(() => {
    const found = document.querySelector('main [data-chart="distribution"]');
    expect(found).not.toBeNull();
    return found!;
  });
  expect(sum(chart)).toBe(doctor().findings.length);
  expect(labelled(chart)).toBe(true);
  reset();

  ui = mount("/tailscale/peers", world({ tailscale: tailscale() }));
  await ui.findByRole("grid", { name: "Máquinas" });
  chart = document.querySelector('main [data-chart="distribution"]')!;
  expect(sum(chart)).toBe(tailscale().peers.length);
  expect(labelled(chart)).toBe(true);
  reset();

  ui = mount("/docker", world({ dockerEnabled: true, docker: docker() }));
  await ui.findByRole("grid", { name: "Contêineres" });
  chart = document.querySelector('main [data-chart="distribution"]')!;
  expect(sum(chart)).toBe(docker().containers.length);
  expect(labelled(chart)).toBe(true);
  reset();

  // Spec 0053: the Inventory shows figures instead of a distribution bar; the five figures of the items add up to its rows.
  ui = mount("/inventory", world({ inventory: inventory() }));
  await ui.findByRole("grid", { name: "Itens" });
  expect(document.querySelector('main [data-chart="distribution"]')).toBeNull();
  const figures = [...document.querySelectorAll("main [data-inv-summary] [data-strip-figure] dd")].map((dd) => Number(dd.textContent));
  expect(figures.reduce((a, b) => a + b, 0)).toBe(inventory().categories.flatMap((category) => category.items).length);
});

// SPECSFY: SPEC-0044 AC-014 US-002 FR-005
test("AC-014: modules, section headers and states carry an icon beside their text", async () => {
  const ui = mount("/tailscale", world({ tailscale: tailscale() }));
  await ui.findByRole("region", { name: "Esta máquina" });
  // The views of the submenu (spec 0046) are words under the module, which carries the icon.
  const links = within(ui.getByRole("navigation", { name: "Módulos" })).getAllByRole("link").filter((link) => !link.closest("[data-sub]"));
  expect(links.length).toBeGreaterThanOrEqual(8);
  for (const link of document.querySelectorAll("aside [data-sub] a")) expect((link.textContent ?? "").trim().length).toBeGreaterThan(0);
  for (const link of links) {
    expect([link.textContent, link.querySelector("svg[aria-hidden]") !== null]).toEqual([link.textContent, true]);
    expect((link.getAttribute("data-label") ?? "").length).toBeGreaterThan(0);
  }
  const regions = ui.getAllByRole("region").filter((region) => region.closest("main"));
  const withIcon = regions.filter((region) => region.querySelector("[data-panel-icon] svg[aria-hidden]"));
  expect(withIcon.length).toBeGreaterThanOrEqual(2);
  for (const region of withIcon) {
    const icon = region.querySelector("[data-panel-icon]") as HTMLElement;
    // The icon is decoration: the title beside it is the name of the region.
    expect(icon.textContent).toBe("");
    expect((region.getAttribute("aria-label") ?? region.getAttribute("aria-labelledby") ?? "").length).toBeGreaterThan(0);
  }
});

// SPECSFY: SPEC-0044 AC-015 US-002 FR-005 NFR-001
test("AC-015: every action has an icon and a name", async () => {
  // Spec 0060 made "Criar usuário" on /users a navigation link styled as a primary Button (`<Button asChild><Link>`).
  const pages: Array<[string, () => ReturnType<typeof world>, string, "button" | "link"]> = [
    ["/inventory", () => world({ inventory: inventory() }), "Ler de novo", "button"],
    ["/doctor", () => world({ doctor: doctor() }), "Refazer checagem", "button"],
    ["/users", () => world({ users: users() }), "Criar usuário", "link"],
  ];
  for (const [path, make, action, role] of pages) {
    const ui = mount(path, make());
    const control = await ui.findByRole(role, { name: action });
    expect([action, control.querySelector("svg[aria-hidden]") !== null]).toEqual([action, true]);
    expect(control.textContent).toContain(action);
    for (const item of document.querySelectorAll("main button, header button")) {
      const named = (item.textContent ?? "").trim().length > 0 || (item.getAttribute("aria-label") ?? "").length > 0 || item.getAttribute("aria-labelledby");
      expect([path, item.outerHTML.slice(0, 80), Boolean(named)]).toEqual([path, item.outerHTML.slice(0, 80), true]);
    }
    reset();
  }
});

// SPECSFY: SPEC-0044 AC-016 US-004 FR-006
test("AC-016: an empty state says what it is, why it is empty and what to do", async () => {
  const parts = (note: Element) => ({
    icon: note.querySelector("[data-empty-icon] svg") !== null,
    title: (note.querySelector("[data-empty-title]")?.textContent ?? "").length > 0,
    reason: (note.querySelector("[data-empty-reason]")?.textContent ?? "").length > 0,
    action: note.querySelector("[data-empty-action] a, [data-empty-action] button") !== null,
  });
  const all = { icon: true, title: true, reason: true, action: true };

  let ui = mount("/inventory?status=installed&category=languages", world({ inventory: inventory() }));
  await ui.findByRole("tablist", { name: "Filtro de status" });
  let note = await waitFor(() => {
    const found = document.querySelector("main [data-empty]");
    expect(found).not.toBeNull();
    return found!;
  });
  expect(parts(note)).toEqual(all);
  fireEvent.click(note.querySelector("[data-empty-action] a, [data-empty-action] button")!);
  await waitFor(() => expect(new URLSearchParams(location.search).get("status")).toBeNull());
  reset();

  const empty = logs();
  for (const run of empty.runs) empty.events[run] = [];
  ui = mount("/logs", world({ logs: empty }));
  await ui.findByRole("heading", { name: "Logs", level: 1 });
  note = await waitFor(() => {
    const found = document.querySelector("main [data-empty]");
    expect(found).not.toBeNull();
    return found!;
  });
  expect(parts(note)).toEqual(all);
});

// SPECSFY: SPEC-0044 AC-017 US-004 FR-006
test("AC-017: an unknown module and an unknown item use the empty state with the way back", async () => {
  let ui = mount("/nada", world());
  let note = await waitFor(() => {
    const found = document.querySelector("main [data-empty]");
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect(note.querySelector("[data-empty-icon] svg")).not.toBeNull();
  expect(within(note).getByRole("link", { name: /Voltar ao painel/i }).getAttribute("href")).toBe("/");
  expect(document.querySelectorAll("h1").length).toBe(1);
  reset();

  // Since spec 0052 the old address of an item opens its drawer, and an unknown id shows the empty state there.
  ui = mount("/inventory/nao-existe", world({ inventory: inventory() }));
  note = await waitFor(() => {
    const found = document.querySelector("dialog[data-item-drawer] [data-empty]");
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect((note.querySelector("[data-empty-reason]")?.textContent ?? "").length).toBeGreaterThan(0);
  expect(location.search).toBe("?status=all&item=nao-existe");
  expect(document.querySelectorAll("h1").length).toBe(1);
  expect(ui.queryByRole("alert")).toBeNull();
});

// SPECSFY: SPEC-0044 AC-018 US-001 FR-007
test("AC-018: one system of surfaces, borders, radii and shadows", () => {
  const light = lightTokens();
  const dark = darkTokens();
  for (const name of ["color-raised", "color-accent-soft"]) {
    expect([name, token(light, name).length]).toEqual([name, 7]);
    expect([name, token(dark, name).length]).toEqual([name, 7]);
    expect(token(light, name)).not.toBe(token(dark, name));
  }
  expect(light).toMatch(/--shadow-overlay:/);
  expect(light).toMatch(/--radius-lg:/);
  // In the dark theme elevation is lightness, not a shadow.
  expect(dark).toMatch(/--shadow-overlay:\s*(none|0 0 0 1px)/);
  const misc = read("components/ui/misc.tsx");
  const panel = misc.slice(misc.indexOf("export function Panel("), misc.indexOf("export function PanelHeader("));
  expect(panel).toMatch(/bg-raised/);
  expect(panel).toMatch(/\bborder\b/);
  expect(panel).not.toMatch(/shadow-/);
  const users = sources().filter((file) => file.endsWith(".tsx") && /shadow-overlay/.test(read(file)));
  expect(users.length).toBeGreaterThan(0);
  expect(users.every((file) => /dialog|misc|SelectionBar|TopBar|AppShell/.test(file))).toBe(true);
});

// SPECSFY: SPEC-0044 AC-019 US-001 FR-005 FR-007 NFR-001
test("AC-019: the sidebar and the top bar are redrawn and the keys stay", async () => {
  const ui = mount("/", world({ stats: stats(), doctor: doctor() }));
  await ui.findByRole("heading", { name: "Painel" });
  const nav = ui.getByRole("navigation", { name: "Módulos" });
  await within(nav).findByRole("link", { name: /Doctor/ });
  const aside = nav.closest("aside") ?? nav.parentElement!;
  expect(aside.querySelector("[data-brand-mark]")).not.toBeNull();
  const current = within(nav).getByRole("link", { name: /Painel/ });
  expect(current.getAttribute("aria-current")).toBe("page");
  expect(current.querySelector("[data-active-mark]")).not.toBeNull();
  expect(within(nav).getByRole("link", { name: /Doctor/ }).querySelector("[data-active-mark]")).toBeNull();

  const theme = within(ui.getByRole("banner")).getByRole("radiogroup", { name: "Tema" });
  expect(ui.getByRole("banner").querySelector("select")).toBeNull();
  const options = within(theme).getAllByRole("radio");
  expect(options.length).toBe(3);
  // The machine may already ask for the dark theme: leave it first, so the click is a change.
  fireEvent.click(within(theme).getByRole("radio", { name: "Claro" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  fireEvent.click(within(theme).getByRole("radio", { name: "Escuro" }));
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(localStorage.getItem("sv.theme")).toBe("dark");

  fireEvent.keyDown(document.body, { key: "3" });
  await ui.findByRole("heading", { name: "Doctor", level: 1 });
  fireEvent.keyDown(document.body, { key: "?" });
  await ui.findByRole("dialog", { name: "Atalhos de teclado" });
  fireEvent.keyDown(document.body, { key: "Escape" });
  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Atalhos de teclado" })).toBeNull());
  fireEvent.keyDown(document.body, { key: "Escape" });
  await ui.findByRole("heading", { name: "Painel" });
});

// SPECSFY: SPEC-0044 AC-020 US-002 FR-003 FR-007
test("AC-020: the operation dialog shows its phases and the live progress", async () => {
  const w = world({ inventory: inventory() });
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  w.ops.hold = true;
  const ui = mount("/inventory/jq", w);
  // Since spec 0052 /inventory/jq opens the drawer of the item; Install is in its footer.
  fireEvent.click(await within(await ui.findByRole("dialog", { name: "Jq" })).findByRole("button", { name: /^Instalar/ }));
  const dialog = await ui.findByRole("dialog");
  await within(dialog).findByText("Install jq 1.7.1");
  const rail = () => dialog.querySelector("[data-op-rail]") as HTMLElement;
  expect(rail()).not.toBeNull();
  const phases = () => [...rail().querySelectorAll("[data-op-phase]")];
  expect(phases().map((item) => item.getAttribute("data-op-phase"))).toEqual(["plan", "confirm", "run", "result"]);
  const current = () => rail().querySelector('[aria-current="step"]')?.getAttribute("data-op-phase");
  expect(current()).toBe("confirm");
  for (const item of phases()) expect(item.querySelector("svg[aria-hidden]")).not.toBeNull();

  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
  await within(dialog).findByRole("meter", { name: "Progresso" });
  expect(current()).toBe("run");
  // The event is sent again until the dialog has subscribed to the topic: under load the first one can arrive before it.
  await waitFor(() => {
    act(() => FakeSocket.last().emit("operations", { id: "run-1", seq: 1, status: "running", event: { item: "jq", action: "install", status: "running" } }));
    expect(dialog.querySelector('[data-step-state="running"] svg')).not.toBeNull();
  });

  w.ops.hold = false;
  act(() => FakeSocket.last().emit("operations", { id: "run-1", seq: 2, status: "succeeded", event: { item: "jq", action: "install", status: "ok" } }));
  await waitFor(() => expect(current()).toBe("result"));
  expect(dialog.querySelector("[data-result] svg")).not.toBeNull();
});

// SPECSFY: SPEC-0044 AC-021 US-004 NFR-001
test("AC-021: the new colour pairs keep AA in both themes and focus is visible", () => {
  for (const mode of [lightTokens(), darkTokens()]) {
    for (const surface of ["color-raised", "color-accent-soft"]) {
      for (const ink of ["color-ink", "color-ink-2", "color-accent"]) {
        expect([surface, ink, contrast(token(mode, ink), token(mode, surface)) >= 4.5]).toEqual([surface, ink, true]);
      }
      for (const state of ["color-ok", "color-warn", "color-error", "color-muted"]) {
        expect([surface, state, contrast(token(mode, state), token(mode, surface)) >= 3]).toEqual([surface, state, true]);
      }
    }
  }
  const source = css();
  expect(source).toMatch(/:focus-visible\s*\{[^}]*outline:/);
  // The focus ring never animates.
  expect(blockOf(source, ":focus-visible")).not.toMatch(/transition/);
  expect(read("components/ui/switch.tsx")).toMatch(/focus-visible:/);
});

// SPECSFY: SPEC-0044 AC-022 US-004 NFR-001
test("AC-022: on a phone every target is 44 px", async () => {
  const coarse = blockOf(css(), "@media (pointer: coarse)");
  expect(coarse).toMatch(/\[role="switch"\]/);
  expect(coarse).toMatch(/min-height:\s*2\.75rem/);
  expect(coarse).not.toMatch(/checkbox/);
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const toggle = within(grid).getByRole("switch", { name: "Marcar jq" });
  // The small switch of a row reaches 44 px through a pseudo-element, without growing the row.
  expect(toggle.getAttribute("data-size")).toBe("sm");
  expect(toggle.className).toMatch(/\bhit-44\b/);
  expect(css()).toMatch(/@utility hit-44/);
});

// SPECSFY: SPEC-0044 AC-023 US-001 NFR-002
test("AC-023: nothing injects a style element and nothing loads from outside", () => {
  const files = sources();
  for (const piece of ["components/viz/Sparkline.tsx", "components/viz/Bars.tsx", "components/viz/Distribution.tsx", "components/state/EmptyState.tsx"]) {
    expect([piece, files.includes(piece)]).toEqual([piece, true]);
  }
  for (const file of files.filter((path) => /\.tsx?$/.test(path))) {
    const source = read(file);
    expect([file, /createElement\(\s*["']style["']\)|dangerouslySetInnerHTML|<style[\s>]/.test(source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))]).toEqual([file, false]);
  }
  for (const file of files.filter((path) => /components\/(viz|state|shell|data|operation)\//.test(path))) {
    const outside = [...read(file).matchAll(/https?:\/\/[^\s"'`)]+/g)].map((match) => match[0]).filter((url) => !/www\.w3\.org/.test(url));
    expect([file, outside]).toEqual([file, []]);
  }
});

const record = () => JSON.parse(readFileSync(new URL("./redesign-routes.json", import.meta.url), "utf8")) as { files: Record<string, string>; routes: string[] };
const sha = (path: string) => createHash("sha256").update(read(path)).digest("hex");

// SPECSFY: SPEC-0044 AC-024 US-001 NFR-002 NFR-003
test("AC-024: the web calls the same routes and commands as before", () => {
  expect(existsSync(new URL("./redesign-routes.json", import.meta.url))).toBe(true);
  const routes = [...read("lib/api.ts").matchAll(/request<[^;]*?>\(\s*"(GET|POST|PATCH|DELETE)",\s*[`"]([^`"?$]+)/g)].map((match) => `${match[1]} ${match[2]}`).sort();
  expect(routes).toEqual(record().routes);
  expect(sha("lib/operations.ts")).toBe(record().files["lib/operations.ts"]!);
  const callers = sources().filter((file) => /\.tsx?$/.test(file) && /\bfetch\(/.test(read(file)));
  expect(callers).toEqual(["lib/api.ts"]);
});

// SPECSFY: SPEC-0044 AC-025 US-002 NFR-002 NFR-003
test("AC-025: no datum and no action the TUI does not have", () => {
  expect(existsSync(new URL("./redesign-routes.json", import.meta.url))).toBe(true);
  // The shapes the API answers are the ones of version 2.0.0-dev.65: the redesign reads nothing new.
  expect(sha("lib/types.ts")).toBe(record().files["lib/types.ts"]!);
  expect(sha("lib/api.ts")).toBe(record().files["lib/api.ts"]!);
  // Every chart is fed by a page that already lists the rows it counts.
  for (const file of sources().filter((path) => path.startsWith("components/viz/"))) {
    expect([file, /from "\.\.\/\.\.\/lib\/api\.ts"|\buseLive\(/.test(read(file))]).toEqual([file, false]);
  }
});

// SPECSFY: SPEC-0044 AC-026 US-001 FR-007 NFR-004
test("AC-026: the entry screens keep the targets of specs 0040 and 0041", async () => {
  const source = css();
  const head = source.split("\n").slice(0, 40).join("\n");
  expect(head).toMatch(/spec 0044/);
  expect(head).toMatch(/spec 0041/);
  for (const name of ["color-grid", "color-glow", "color-veil-grid", "color-veil-signal"]) expect([name, source.includes(`--${name}:`)]).toEqual([name, true]);
  for (const name of ["auth-grid", "auth-scan", "enter-rise"]) expect([name, source.includes(name)]).toEqual([name, true]);
  const ui = mount("/login", world({ session: false }));
  await ui.findByRole("heading", { level: 1 });
  const column = document.querySelector("[data-auth-column]") as HTMLElement;
  expect(column.className).toMatch(/max-w-\[25rem\]/);
  expect(document.querySelector("[data-auth-screen]")).not.toBeNull();
});

// SPECSFY: SPEC-0044 AC-027 US-001 NFR-004
test("AC-027: the stylesheet opens with the Hallmark stamp of this redesign", () => {
  const first = css().split("\n").find((line) => line.trim().length > 0) ?? "";
  expect(first).toMatch(/^\/\* Hallmark · /);
  const head = css().split("\n").slice(0, 40).join("\n");
  // Spec 0047 opens the stylesheet with its own stamp; the one of spec 0044 stays in the head (DEC-004).
  expect(head).toMatch(/redesign: full · scope: app · screens: authenticated web \(spec 0044\)/);
  expect(head).toMatch(/fluid layout/);
  expect(head).toMatch(/orchestrated entry/);
  expect(head).toMatch(/sweep: Floor \d+ FAIL/);
});

// SPECSFY: SPEC-0044 AC-028 US-004 NFR-001
test("AC-028: the whole keyboard works: modules, grid and dialogs", async () => {
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const rows = rowsOf(grid);
  const id = rows[0]!.getAttribute("data-row")!;
  fireEvent.keyDown(rows[0]!, { key: " " });
  expect(within(grid).getByRole("switch", { name: `Marcar ${id}` }).getAttribute("aria-checked")).toBe("true");
  fireEvent.keyDown(rows[0]!, { key: "ArrowDown" });
  expect(document.activeElement).toBe(rows[1]!);
  fireEvent.keyDown(rows[1]!, { key: "Enter" });
  // Since spec 0052 Enter opens the drawer of the item.
  await waitFor(() => expect(document.querySelector("dialog[data-item-drawer]")).toBeTruthy());
  expect(new URLSearchParams(location.search).get("item")).toBe(rows[1]!.getAttribute("data-row"));
  const skip = document.querySelector('a[href="#sv-content"]') as HTMLElement;
  expect(skip).not.toBeNull();
  expect(document.querySelector("a, button")).toBe(skip);
});
