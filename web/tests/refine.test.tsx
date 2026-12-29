/**
 * Refinement of the whole authenticated web (spec 0045): one grid and one
 * rhythm, cleaner regions, and motion by tokens (view transitions, entries,
 * live data, closings, the operation dialog), with the still version of
 * everything. Nothing new is read or done: the same routes and commands.
 */
import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { act, FakeSocket, fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world, type World } from "./harness.tsx";
import { docker, doctor, inventory, logs, machine, machineLive, tailscale, users } from "./modules/fixtures.ts";
import type { JSX } from "react";

const SRC = new URL("../src/", import.meta.url).pathname;
const ROOT = new URL("../../", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(SRC, path), "utf8");
const has = (path: string) => existsSync(join(SRC, path));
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

/** Every reduced-motion block of the sheet, joined. */
const reduced = () => css().split("@media (prefers-reduced-motion: reduce)").slice(1).map((part) => blockOf(`@media (prefers-reduced-motion: reduce)${part}`, "@media (prefers-reduced-motion: reduce)")).join("\n");
const theme = () => css().match(/@theme\s*\{([^}]*)\}/)?.[1] ?? "";
const ms = (name: string) => Number(theme().match(new RegExp(`--${name}:\\s*(\\d+)ms`))?.[1] ?? Number.NaN);
/** The sheet without comments and without the token block: where a duration written by hand would live. */
const rules = () => css().replace(/\/\*[\s\S]*?\*\//g, "").replace(/@theme\s*\{[^}]*\}/, "");

const realMatchMedia = globalThis.matchMedia;
/**
 * Makes the browser answer the reduced-motion question; every other query
 * goes to the real one. The DOM of the tests has no Web Animations
 * (`dom.ts` removes `Element.animate`), which is how the web knows it runs
 * where nothing animates: a case that wants motion gives the engine back.
 */
function motion(allowed: boolean | undefined) {
  Reflect.deleteProperty(Element.prototype, "animate");
  if (allowed === undefined) {
    (globalThis as any).matchMedia = realMatchMedia;
    (window as any).matchMedia = realMatchMedia;
    return;
  }
  (Element.prototype as any).animate = () => ({ finished: Promise.resolve(), cancel() {}, finish() {}, play() {}, pause() {} });
  const fake = (query: string) =>
    query.includes("prefers-reduced-motion")
      ? { matches: query.includes("no-preference") ? allowed : !allowed, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
      : realMatchMedia.call(window, query);
  (globalThis as any).matchMedia = fake;
  (window as any).matchMedia = fake;
}
const realNow = Date.now;

afterEach(() => {
  reset();
  motion(undefined);
  Date.now = realNow;
  delete (document as any).startViewTransition;
  document.querySelectorAll("[data-dialog-ghost]").forEach((node) => node.remove());
});

const main = () => document.querySelector("main") as HTMLElement;
const sha = (path: string) => createHash("sha256").update(read(path)).digest("hex");
/** A piece this spec creates, loaded by a path the bundler does not resolve ahead: before the piece exists the case fails on its own assertion. */
const load = <T,>(path: string) => import(new URL(path, import.meta.url).pathname).catch(() => null) as Promise<T | null>;
const loadMotion = () => load<{ motionOk(): boolean; transition(update: () => void, kind?: string): void }>("../src/lib/motion.ts");

/** Opens the install dialog of jq from the item page and waits for the plan. */
async function openInstall(w: World) {
  w.ops.steps = [{ id: "jq", description: "Install jq 1.7.1" }];
  const ui = mount("/inventory/jq", w);
  // Since spec 0072 /inventory/jq opens the dedicated tool page; Install is in its header actions.
  fireEvent.click(await ui.findByRole("button", { name: /^Instalar/ }));
  const dialog = await ui.findByRole("dialog");
  await within(dialog).findByText("Install jq 1.7.1");
  return { ui, dialog };
}

/* ------------------------------ diagramação ------------------------------ */

// SPECSFY: SPEC-0045 AC-001 US-001 FR-001
test("AC-001: one grid and one rhythm on every screen", async () => {
  expect(theme()).toMatch(/--spacing-gutter:\s*[\d.]+rem/);
  expect(theme()).toMatch(/--spacing-section:\s*[\d.]+rem/);
  const ui = mount("/", world({ stats: stats() }));
  await ui.findByRole("heading", { name: "Painel" });
  expect((document.querySelector("main [data-page]") as HTMLElement).className).toMatch(/\bgap-section\b/);
  // Every fluid grid of the pages sets the same gutter between its cards.
  for (const file of sources().filter((path) => path.endsWith(".tsx"))) {
    for (const line of read(file).split("\n").filter((text) => text.includes('data-layout="fluid"'))) {
      expect([file, /\bgap-gutter\b/.test(line)]).toEqual([file, true]);
    }
  }
});

// SPECSFY: SPEC-0045 AC-002 US-001 FR-001 FR-002
test("AC-002: the cards of one row have the same height", async () => {
  for (const file of sources().filter((path) => path.endsWith(".tsx"))) {
    for (const line of read(file).split("\n").filter((text) => text.includes('data-layout="fluid"'))) {
      expect([file, /items-start|\bcolumns-\d/.test(line)]).toEqual([file, false]);
    }
  }
  // Two cards side by side since spec 0046: this machine and what it serves, in the first view of Tailscale.
  const ui = mount("/tailscale", world({ tailscale: tailscale() }));
  await ui.findByRole("region", { name: "Esta máquina" });
  const panels = [...main().querySelectorAll("[data-panel]")] as HTMLElement[];
  expect(panels.length).toBeGreaterThanOrEqual(2);
  for (const panel of panels) expect(panel.className).toMatch(/\bh-full\b/);
});

// SPECSFY: SPEC-0045 AC-003 US-002 FR-005 FR-001
test("AC-003: the title of a region sits inside its card", async () => {
  expect(read("components/state/RegionState.tsx")).not.toMatch(/export function Titled/);
  const inCards = () => {
    for (const heading of main().querySelectorAll("h2")) expect([heading.textContent, heading.closest("[data-panel]") !== null]).toEqual([heading.textContent, true]);
    for (const grid of main().querySelectorAll('table[role="grid"]')) {
      const box = grid.parentElement as HTMLElement;
      expect([grid.getAttribute("aria-label"), box.hasAttribute("data-flush"), box.closest("[data-panel]") !== null]).toEqual([grid.getAttribute("aria-label"), true, true]);
    }
  };
  // Storage and processes are views of their own since spec 0046.
  let ui = mount("/machine/storage", world({ machine: machine() }));
  await ui.findByRole("grid", { name: "Armazenamento" });
  inCards();
  reset();
  ui = mount("/machine/processes", world({ machine: machine() }));
  await waitFor(() => expect(FakeSocket.instances.length).toBeGreaterThan(0));
  act(() => FakeSocket.last().emit("stats", machineLive()));
  await ui.findByRole("grid", { name: "Processos" });
  inCards();
  reset();
  ui = mount("/docker", world({ dockerEnabled: true, docker: docker() }));
  await ui.findByRole("grid", { name: "Containers" });
  inCards();
  reset();
  ui = mount("/tailscale/peers", world({ tailscale: tailscale() }));
  await ui.findByRole("grid", { name: "Máquinas" });
  for (const heading of main().querySelectorAll("h2")) expect([heading.textContent, heading.closest("[data-panel]") !== null]).toEqual([heading.textContent, true]);
});

// SPECSFY: SPEC-0045 AC-004 US-001 FR-002
test("AC-004: the settings are rows with the explanation and the control", async () => {
  // The four settings live in the three views of Settings since spec 0046.
  const rows: HTMLElement[] = [];
  let ui = mount("/settings", world());
  await ui.findByRole("heading", { name: "Acessos" });
  const pin = document.querySelector("#pin [data-setting-body] form") as HTMLElement;
  expect(pin.className).toMatch(/max-w-/);
  rows.push(...(main().querySelectorAll("[data-setting]") as unknown as HTMLElement[]));
  for (const view of ["/settings/secrets", "/settings/edition"]) {
    reset();
    ui = mount(view, world());
    await waitFor(() => expect(main().querySelectorAll("[data-setting]").length).toBeGreaterThan(0));
    rows.push(...(main().querySelectorAll("[data-setting]") as unknown as HTMLElement[]));
  }
  expect(rows.length).toBeGreaterThanOrEqual(4);
  for (const row of rows) {
    const aside = row.querySelector("[data-setting-aside]") as HTMLElement;
    expect([row.id, aside !== null && aside.querySelector("h2") !== null && (aside.querySelector("p")?.textContent ?? "").length > 10]).toEqual([row.id, true]);
    expect([row.id, row.querySelector("[data-setting-body]") !== null]).toEqual([row.id, true]);
  }
  expect(rows.map((row) => row.id)).toEqual(expect.arrayContaining(["pin", "acessos", "edicao", "segredos"]));
});

// SPECSFY: SPEC-0045 AC-005 US-001 FR-002 FR-003
test("AC-005: doctor, users and tailscale are composed for the width", async () => {
  // What is in order has its own tab since spec 0046.
  let ui = mount("/doctor?tab=ok", world({ doctor: doctor() }));
  await ui.findByRole("heading", { name: "Doctor", level: 1 });
  const list = await waitFor(() => {
    const found = main().querySelector("[data-ok-list]");
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect(list.querySelectorAll("li").length).toBe(10);
  // One state for the whole list, in its header: no pill repeated on each line.
  expect(within(list).queryAllByText("Em ordem").length).toBe(0);
  reset();

  // Users splits the accounts and the check in tabs since spec 0046; spec 0060 (FR-002) replaced the table with a uniform card grid.
  ui = mount("/users?tab=accounts", world({ users: users() }));
  await waitFor(() => expect(main().querySelector("[data-users-grid]")).not.toBeNull());
  expect(main().querySelector("[data-page-tabs]")).not.toBeNull();
  reset();

  ui = mount("/tailscale", world({ tailscale: tailscale() }));
  await ui.findByRole("region", { name: "Esta máquina" });
  const facts = ui.getByRole("region", { name: "Esta máquina" }).querySelector("dl") as HTMLElement;
  expect(facts.getAttribute("data-facts")).toBe("columns");
  expect(facts.className).toMatch(/xl:grid-cols-/);
});

// SPECSFY: SPEC-0045 AC-006 US-001 FR-003
test("AC-006: one focus, section titles alike and tabular figures", async () => {
  const titleClasses = new Set<string>();
  const collect = (path: string, cards = true) => {
    expect([path, main().querySelectorAll("h1").length]).toEqual([path, 1]);
    const titles = [...main().querySelectorAll("[data-panel-title]")] as HTMLElement[];
    // The Overview of the Painel has no card since spec 0046 (DEC-010): the strip, the next step and the bento.
    expect([path, titles.length > 0]).toEqual([path, cards]);
    for (const title of titles) titleClasses.add(title.className);
  };
  let ui = mount("/", world({ stats: stats(), overview: overviewWithFailures(0) }));
  const now = await ui.findByRole("region", { name: "Agora" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().emit("stats", stats(41)));
  await within(now).findAllByText("41%");
  const figures = [...now.querySelectorAll("[data-figure]")] as HTMLElement[];
  expect(figures.length).toBeGreaterThanOrEqual(3);
  for (const figure of figures) expect(figure.className).toMatch(/\bnum\b/);
  collect("/", false);
  reset();
  ui = mount("/machine", world({ machine: machine() }));
  const system = await ui.findByRole("region", { name: "SO e host" });
  collect("/machine");
  expect((system.querySelector("dl") as HTMLElement).className).toMatch(/\bgrid\b/);
  reset();
  ui = mount("/docker", world({ dockerEnabled: true, docker: docker() }));
  await ui.findByRole("grid", { name: "Containers" });
  collect("/docker");
  expect(titleClasses.size).toBe(1);
});

// SPECSFY: SPEC-0045 AC-007 US-001 FR-003 NFR-003
test("AC-007: the table columns have a thought-out width at 1366 px", async () => {
  const ui = mount("/docker?tab=images", world({ dockerEnabled: true, docker: docker() }));
  const grid = await ui.findByRole("grid", { name: "Imagens" });
  const head = within(grid).getAllByRole("columnheader");
  const at = head.findIndex((cell) => /Criação|Criada/.test(cell.textContent ?? ""));
  expect(at).toBeGreaterThanOrEqual(0);
  const rows = within(grid).getAllByRole("row").filter((row) => row.hasAttribute("data-row"));
  for (const row of rows) {
    const cell = row.querySelectorAll("td")[at] as HTMLElement;
    expect(cell.className + " " + (cell.firstElementChild?.className ?? "")).toMatch(/whitespace-nowrap/);
    expect((cell.textContent ?? "").trim().length).toBeLessThanOrEqual(16);
  }
  // One column gives way to the others: the name.
  expect(grid.querySelectorAll("th[data-grow]").length).toBe(1);
});

// SPECSFY: SPEC-0045 AC-008 US-001 FR-004 FR-001
test("AC-008: a module card holds the state on the title line and at most three lines", async () => {
  const ui = mount("/", world({ stats: stats(), overview: overviewWithFailures(2) }));
  await ui.findByRole("heading", { name: "Painel" });
  // Since spec 0057 (superseding spec 0046 DEC-010) modules live in proportional section cards: icon, title, state and link.
  const cards = await waitFor(() => {
    const found = [...main().querySelectorAll("[data-home-card]")] as HTMLElement[];
    expect(found.length).toBeGreaterThanOrEqual(2);
    return found;
  });
  for (const card of cards.filter((entry) => entry.querySelector("[data-state]"))) {
    const name = card.getAttribute("data-home-card");
    const isLink = card.tagName === "A" || card.querySelector("a") !== null;
    expect([name, isLink, card.querySelector("[data-state]") !== null]).toEqual([name, true, true]);
  }
});

// SPECSFY: SPEC-0045 AC-009 US-002 FR-004 FR-006
test("AC-009: the inventory shows the counts once and the table rises", async () => {
  const ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const summaries = main().querySelectorAll("[data-inv-summary]");
  expect(summaries.length).toBe(1);
  const summary = summaries[0] as HTMLElement;
  // Spec 0053: figures in place of the distribution bar.
  expect(summary.querySelectorAll("[data-strip-figure]").length).toBeGreaterThanOrEqual(5);
  expect(summary.querySelector('[data-chart="distribution"]')).toBeNull();
  // Nothing else stands between the header of the page and the table but the summary and the filters.
  expect(summary.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  // Spec 0074: legend moved out of summary strip into PageHeader popover.
  const actions = main().querySelector<HTMLElement>("[data-page-actions]")!;
  const toggle = within(actions).getByRole("button", { name: "O que cada status quer dizer" });
  const legend = document.getElementById(toggle.getAttribute("aria-controls")!) as HTMLElement;
  expect(legend).not.toBeNull();
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(legend.hidden).toBe(true);
  expect(legend.querySelectorAll(".num").length).toBe(0);
  expect(main().querySelectorAll('[data-chart="distribution"]').length).toBe(0);
});

/* -------------------------------- limpeza -------------------------------- */

// SPECSFY: SPEC-0045 AC-010 US-002 FR-005 FR-003
test("AC-010: fewer lines and one colour highlight per region", async () => {
  // Two cards side by side since spec 0046: the first view of Tailscale.
  const ui = mount("/tailscale", world({ tailscale: tailscale() }));
  await ui.findByRole("region", { name: "Esta máquina" });
  const headers = [...main().querySelectorAll("[data-panel-header]")] as HTMLElement[];
  expect(headers.length).toBeGreaterThanOrEqual(2);
  for (const header of headers) expect(header.className).not.toMatch(/\bborder-b\b/);
  const icons = [...main().querySelectorAll("[data-panel-icon]")] as HTMLElement[];
  expect(icons.length).toBeGreaterThanOrEqual(2);
  for (const icon of icons) expect(icon.className).not.toMatch(/bg-accent-soft|text-accent\b/);
  for (const empty of main().querySelectorAll("[data-card-empty]")) expect((empty as HTMLElement).className).not.toMatch(/border-dashed|border-t/);
});

// SPECSFY: SPEC-0045 AC-011 US-002 FR-006 FR-004
test("AC-011: no action is repeated inside one region", async () => {
  let ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  expect(ui.queryAllByRole("button", { name: "Marcar visíveis" }).length).toBe(0);
  within(grid).getByRole("switch", { name: "Marcar os itens visíveis" });
  const row = within(grid).getAllByRole("row").find((item) => item.getAttribute("data-row") === "jq") as HTMLElement;
  const details = within(row).getByRole("link", { name: /^Ver detalhes: / });
  expect((details.textContent ?? "").trim()).toBe("");
  expect(within(row).queryAllByRole("button").filter((button) => (button.textContent ?? "").trim().length > 0 && button.getAttribute("role") !== "switch").length).toBeLessThanOrEqual(1);
  reset();
  const log = logs();
  ui = mount("/logs", world({ logs: log }));
  await ui.findByRole("grid", { name: "Eventos" });
  expect(ui.queryAllByRole("navigation", { name: "Últimas execuções" }).length).toBe(0);
  expect(ui.getAllByRole("navigation", { name: "Execuções" }).length).toBe(1);
});

// SPECSFY: SPEC-0045 AC-012 US-002 FR-006 NFR-004
test("AC-012: nothing disappears: what leaves the view is one click away", async () => {
  let ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const toggle = ui.getByRole("button", { name: "O que cada status quer dizer" });
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  const legend = main().querySelector("[data-legend]") as HTMLElement;
  expect(legend.hidden).toBe(false);
  expect(legend.querySelectorAll("[data-status]").length).toBeGreaterThanOrEqual(4);
  for (const entry of legend.querySelectorAll("[data-status] dd")) expect((entry.textContent ?? "").length).toBeGreaterThan(10);
  // The key still marks what is visible, and the header toggle shows it.
  fireEvent.keyDown(window, { key: "a" });
  await waitFor(() => expect(within(grid).getAllByRole("switch").filter((item) => item.getAttribute("aria-checked") === "true").length).toBeGreaterThan(1));
  reset();
  const log = logs();
  ui = mount("/logs", world({ logs: log }));
  await ui.findByRole("grid", { name: "Eventos" });
  const runs = within(ui.getByRole("navigation", { name: "Execuções" })).getAllByRole("link");
  expect(runs.length).toBe(log.runs.length);
  for (const run of runs) expect(run.textContent).toMatch(/install/);
});

// SPECSFY: SPEC-0045 AC-013 US-002 FR-005 FR-006
test("AC-013: the support text is short", async () => {
  const shared = readFileSync(join(ROOT, "shared/tui/i18n.ts"), "utf8");
  const web = read("i18n/web-messages.ts");
  const subs = [...shared.matchAll(/"(sub\.[a-z]+)":\s*"([^"]*)"/g), ...web.matchAll(/"(settings\.sub)":\s*"([^"]*)"/g)];
  expect(subs.length).toBeGreaterThanOrEqual(10);
  for (const [, key, text] of subs) expect([key, text!.length <= 96]).toEqual([key, true]);
  const none = [...web.matchAll(/"module\.noFacts":\s*"([^"]*)"/g)].map((match) => match[1]!);
  expect(none.length).toBe(2);
  for (const text of none) expect(text.length).toBeLessThanOrEqual(60);
  // No summary card carries a paragraph of instruction outside a disclosure.
  let ui = mount("/inventory", world({ inventory: inventory() }));
  await ui.findByRole("grid", { name: "Itens" });
  const summary = main().querySelector("[data-inv-summary]") as HTMLElement;
  expect(summary).not.toBeNull();
  for (const text of summary.querySelectorAll("p")) expect([text.textContent, text.closest("[data-legend]") !== null]).toEqual([text.textContent, true]);
  reset();
  ui = mount("/doctor", world({ doctor: doctor() }));
  const region = await ui.findByRole("region", { name: "Resultado da checagem" });
  // No paragraph always on the card: what a safe fix covers waits inside a closed disclosure.
  expect([...region.querySelectorAll("p")].filter((text) => !text.closest("details:not([open])")).length).toBe(0);
  expect(region.querySelectorAll("details").length).toBe(1);
});

/* ------------------------------- movimento ------------------------------- */

// SPECSFY: SPEC-0045 AC-014 US-003 NFR-001 FR-010
test("AC-014: durations and curves come from tokens and stay within 400 ms", () => {
  for (const name of ["dur-micro", "dur-short", "dur-long", "dur-draw", "dur-wait"]) {
    expect([name, ms(name) > 0 && ms(name) <= 400]).toEqual([name, true]);
  }
  expect(ms("dur-stage")).toBeGreaterThan(400);
  for (const name of ["ease-out", "ease-in-out", "ease-in"]) expect([name, new RegExp(`--${name}:\\s*cubic-bezier`).test(theme())]).toEqual([name, true]);
  const above = [...theme().matchAll(/--(dur-[a-z]+):\s*(\d+)ms/g)].filter((match) => Number(match[2]) > 400).map((match) => match[1]);
  expect(above).toEqual(["dur-stage"]);
  // No rule writes a time by hand: an animation or a transition names a token (the loops are the listed exception).
  const byHand = [...rules().matchAll(/^\s*(animation|transition|animation-duration|transition-duration|animation-delay|transition-delay)\s*:([^;]*);/gm)]
    .map((match) => match[0].trim())
    // The loops are the listed exception, and the reset of reduced motion (0.01ms, important) is the rule that stops everything.
    .filter((line) => /\b\d*\.?\d+m?s\b/.test(line.replace(/var\([^)]*\)/g, "").replace(/calc\([^;]*\)/g, "")) && !/infinite|!important/.test(line));
  expect(byHand).toEqual([]);
});

// SPECSFY: SPEC-0045 AC-015 US-003 NFR-001 FR-010 NFR-005
test("AC-015: the code writes no duration by hand and never animates the box", () => {
  expect(has("lib/motion.ts")).toBe(true);
  for (const file of sources().filter((path) => path.endsWith(".tsx"))) {
    const source = read(file);
    expect([file, /\b(duration|delay)-\d+\b|\b(duration|delay)-\[\d/.test(source)]).toEqual([file, false]);
    expect([file, /animate-(pulse|bounce|ping)\b/.test(source)]).toEqual([file, false]);
    expect([file, /\btransition-all\b|transition-\[(width|height|top|left)/.test(source)]).toEqual([file, false]);
  }
  expect(css()).not.toMatch(/transition(-property)?:\s*all\b/);
});

// SPECSFY: SPEC-0045 AC-016 US-004 NFR-001 NFR-002
test("AC-016: a loop only on the live mark and on progress", () => {
  // The keyframes every infinite animation of the sheet runs.
  const loops = [...new Set([...rules().matchAll(/animation:\s*([^;]*);/g)].flatMap((match) => match[1]!.split(",").filter((part) => /\binfinite\b/.test(part)).map((part) => part.match(/\b(sv-[a-z-]+)/)?.[1] ?? part.trim())))].sort();
  // On the authenticated screens: the live mark, the skeleton and the spinner (progress).
  const app = ["sv-live", "sv-pulse", "sv-spin"];
  // The ambient motion of the entry screens (owner's request, spec 0041) and the caret of the PIN field, which blinks as any text caret.
  const entry = ["sv-scan", "sv-map-pulse", "sv-map-arrive", "sv-map-ring", "sv-signal", "sv-caret"];
  for (const name of loops) expect([name, app.includes(name) || entry.includes(name)]).toEqual([name, true]);
  for (const name of app) expect([name, loops.includes(name)]).toEqual([name, true]);
  for (const name of ["live-dot", "skeleton", "spinner"]) expect([name, reduced().includes(name)]).toEqual([name, true]);
  // The loops read their time from the sheet, never from a component: no inline animation in the code.
  for (const file of sources().filter((path) => path.endsWith(".tsx"))) expect([file, /animation(Duration|IterationCount)\s*:/.test(read(file))]).toEqual([file, false]);
  expect(has("lib/motion.ts")).toBe(true);
});

// SPECSFY: SPEC-0045 AC-017 US-003 FR-007 NFR-002
test("AC-017: changing module is a view transition", async () => {
  const lib = await loadMotion();
  expect(lib).not.toBeNull();
  const { navigate } = await import("../src/lib/location.ts");
  let calls = 0;
  const fake = (update: () => void) => {
    calls += 1;
    update();
    return { finished: Promise.resolve(), ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), skipTransition() {} };
  };
  history.replaceState(null, "", "/");
  motion(true);
  (document as any).startViewTransition = fake;
  navigate("/inventory");
  expect(location.pathname).toBe("/inventory");
  expect(calls).toBe(1);
  // A filter changes the query only: no transition.
  navigate("/inventory?status=problems");
  expect(location.search).toBe("?status=problems");
  expect(calls).toBe(1);
  // Reduced motion, or a browser without the API: the route changes at once.
  motion(false);
  navigate("/doctor");
  expect(location.pathname).toBe("/doctor");
  expect(calls).toBe(1);
  motion(true);
  delete (document as any).startViewTransition;
  navigate("/logs");
  expect(location.pathname).toBe("/logs");
});

// SPECSFY: SPEC-0045 AC-018 US-003 FR-007 FR-010
test("AC-018: the shell stays still and the mark of the menu slides", async () => {
  const source = css();
  for (const [utility, name] of [["vt-side", "sv-side"], ["vt-top", "sv-top"], ["vt-page", "sv-page"], ["vt-mark", "sv-mark"], ["vt-detail", "sv-detail"]] as const) {
    expect([utility, new RegExp(`@utility ${utility}\\s*\\{[^}]*view-transition-name:\\s*${name}`).test(source)]).toEqual([utility, true]);
  }
  expect(source).toMatch(/::view-transition-group\(sv-mark\)\s*\{[^}]*var\(--dur-/);
  expect(source).toMatch(/::view-transition-(old|new)\(sv-page\)[^{]*\{[^}]*var\(--dur-/);
  const ui = mount("/", world({ stats: stats() }));
  await ui.findByRole("heading", { name: "Painel" });
  const nav = ui.getByRole("navigation", { name: "Módulos" });
  expect((nav.closest("aside") as HTMLElement).className).toMatch(/\bvt-side\b/);
  expect((document.querySelector("header") as HTMLElement).className).toMatch(/\bvt-top\b/);
  expect(main().className).toMatch(/\bvt-page\b/);
  const mark = nav.querySelector('[aria-current="page"] [data-active-mark]') as HTMLElement;
  expect(mark.className).toMatch(/\bvt-mark\b/);
});

// SPECSFY: SPEC-0045 AC-019 US-003 FR-008
test("AC-019: a screen enters in sequence: cards, rows and chart", async () => {
  let ui = mount("/", world({ stats: stats(), overview: overviewWithFailures(0), history: [{ at: "2026-12-06T10:00:00Z", avg: 20, min: 10, max: 30 }, { at: "2026-12-06T10:01:00Z", avg: 40, min: 30, max: 50 }, { at: "2026-12-06T10:02:00Z", avg: 30, min: 20, max: 40 }] } as Partial<World>));
  await ui.findByRole("heading", { name: "Painel" });
  // The section cards of spec 0057 enter in sequence; the history chart lives in Machine (/machine/cpu).
  const cards = await waitFor(() => {
    const found = [...main().querySelectorAll("[data-home-card]")] as HTMLElement[];
    expect(found.length).toBeGreaterThanOrEqual(2);
    return found;
  });
  const steps = cards.map((card) => Number(card.style.getPropertyValue("--enter")));
  for (let i = 1; i < steps.length; i += 1) expect(steps[i]!).toBeGreaterThanOrEqual(steps[i - 1]!);
  expect(new Set(steps).size).toBe(steps.length);
  for (const card of cards) expect(card.className).toMatch(/\benter-rise\b/);
  reset();
  ui = mount("/machine/cpu", world({ machine: machine(), stats: stats(), history: [{ at: "2026-12-06T10:00:00Z", avg: 20, min: 10, max: 30 }, { at: "2026-12-06T10:01:00Z", avg: 40, min: 30, max: 50 }, { at: "2026-12-06T10:02:00Z", avg: 30, min: 20, max: 40 }] } as Partial<World>));
  await waitFor(() => expect(main().querySelector("[data-chart-forecast] [data-draw]")).not.toBeNull());
  expect(css()).toMatch(/@utility draw-in/);
  reset();
  ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  expect((grid.querySelector("tbody") as HTMLElement).className).toMatch(/\brows-enter\b/);
  expect(css()).toMatch(/\.rows-enter\s*>\s*tr/);
});

// SPECSFY: SPEC-0045 AC-020 US-003 FR-008 FR-009
test("AC-020: the figures count up to the value", async () => {
  const piece = await load<{ Count: (props: { value: number; format(value: number): string }) => JSX.Element }>("../src/components/viz/Count.tsx");
  expect(piece).not.toBeNull();
  const Count = piece!.Count;
  // Loaded here, as the harness does: the testing library reads the DOM the harness registers.
  const { render } = await import("@testing-library/react");
  const { createElement } = await import("react");
  const format = (value: number) => String(Math.round(value));
  motion(true);
  const view = render(createElement(Count, { value: 0, format }));
  const node = view.container.querySelector("[data-count]") as HTMLElement;
  expect(node.textContent).toBe("0");
  const seen = new Set<string>();
  const observer = new MutationObserver(() => seen.add(node.textContent ?? ""));
  observer.observe(node, { characterData: true, childList: true, subtree: true });
  const started = performance.now();
  view.rerender(createElement(Count, { value: 42, format }));
  expect(node.getAttribute("data-value")).toBe("42");
  await waitFor(() => expect(node.textContent).toBe("42"), { timeout: 1500 });
  observer.disconnect();
  expect(performance.now() - started).toBeLessThan(1200);
  expect([...seen].some((text) => text !== "0" && text !== "42")).toBe(true);
  view.unmount();
  // Reduced motion, or a browser that does not affirm "no-preference": the value is there at once.
  motion(false);
  const still = render(createElement(Count, { value: 0, format }));
  still.rerender(createElement(Count, { value: 42, format }));
  expect((still.container.querySelector("[data-count]") as HTMLElement).textContent).toBe("42");
});

// SPECSFY: SPEC-0045 AC-021 US-003 FR-009
test("AC-021: live data changes with no layout jump", async () => {
  const ui = mount("/", world({ overview: overviewWithFailures(0) }));
  const now = await ui.findByRole("region", { name: "Agora" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  const socket = FakeSocket.last();
  act(() => socket.emit("stats", stats(20)));
  await within(now).findByText("20%");
  const figure = now.querySelector('[data-stat="cpu"] [data-figure]') as HTMLElement;
  expect(figure).not.toBeNull();
  expect(figure.className).toMatch(/\bnum\b/);
  expect(figure.className).toMatch(/min-w-\[[\d.]+ch\]/);
  const before = figure.getAttribute("data-changed");
  act(() => socket.emit("stats", stats(40)));
  await within(now).findByText("40%");
  // The same node, marked as changed: nothing is created again.
  expect(now.querySelector('[data-stat="cpu"] [data-figure]')).toBe(figure);
  expect(figure.getAttribute("data-changed")).not.toBe(before);
  expect(css()).toMatch(/\[data-changed/);
});

// SPECSFY: SPEC-0045 AC-022 US-003 FR-009 NFR-001
test("AC-022: the skeleton has the shape of the content and does not flicker", async () => {
  expect(css()).toMatch(/@utility skeleton-wait\s*\{[^}]*var\(--dur-wait\)/);
  expect(read("components/state/RegionState.tsx")).toMatch(/skeleton-wait/);
  // A page that is not a table does not load as a generic table.
  for (const file of ["modules/machine/MachinePage.tsx", "modules/tailscale/TailscalePage.tsx", "modules/users/UsersPage.tsx", "modules/doctor/DoctorPage.tsx"]) {
    expect([file, /skeleton=\{<GridSkeleton/.test(read(file))]).toEqual([file, false]);
  }
  const ui = mount("/machine", world({ machine: machine() }));
  // The reading of the machine never answers: the page stays on its skeleton.
  const answer = globalThis.fetch;
  (globalThis as any).fetch = (input: string, init?: RequestInit) => (String(input).includes("/api/v1/machine") ? new Promise<Response>(() => {}) : answer(input, init));
  await ui.findByRole("heading", { name: "Sistema", level: 1 });
  const status = await waitFor(() => {
    const found = main().querySelector('[role="status"][aria-busy="true"]');
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  expect(status.className).toMatch(/\bskeleton-wait\b/);
  expect(status.querySelectorAll("[data-skeleton-cell]").length).toBeGreaterThanOrEqual(4);
});

// SPECSFY: SPEC-0045 AC-023 US-003 FR-010
test("AC-023: micro-interactions on the row, the copy button and the pill", async () => {
  let ui = mount("/inventory", world({ inventory: inventory() }));
  const grid = await ui.findByRole("grid", { name: "Itens" });
  const row = () => within(grid).getAllByRole("row").find((item) => item.getAttribute("data-row") === "jq") as HTMLElement;
  expect(row().hasAttribute("data-marked")).toBe(false);
  fireEvent.click(within(grid).getByRole("switch", { name: "Marcar jq" }));
  expect(row().hasAttribute("data-marked")).toBe(true);
  expect(row().className).toMatch(/transition/);
  // The status filter is a set of tabs since spec 0046, with one ink that slides to the chosen tab.
  const filter = ui.getByRole("tablist", { name: "Filtro de status" });
  expect(within(filter).getAllByRole("tab").filter((tab) => tab.getAttribute("aria-selected") === "true").length).toBe(1);
  expect((filter.parentElement as HTMLElement).querySelectorAll("[data-tab-ink]").length).toBe(1);
  expect(css()).toMatch(/\.tab-ink\s*\{/);
  reset();

  const written: string[] = [];
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => void written.push(text) } });
  const opened = await openInstall(world({ inventory: inventory() }));
  const copy = within(opened.dialog).getByRole("button", { name: "Copiar" });
  fireEvent.click(copy);
  await waitFor(() => expect(written.length).toBe(1));
  await waitFor(() => expect(copy.getAttribute("data-copied")).toBe("true"));
  expect(copy.textContent).toMatch(/Copiado/);
});

// SPECSFY: SPEC-0045 AC-024 US-003 FR-010 NFR-002
test("AC-024: a dialog and a detail close with motion", async () => {
  expect(css()).toMatch(/@utility dialog-out/);
  expect(read("components/data/DetailPanel.tsx")).toMatch(/\bvt-detail\b/);
  motion(true);
  let opened = await openInstall(world({ inventory: inventory() }));
  fireEvent.click(within(opened.dialog).getByRole("button", { name: "Cancelar" }));
  // The drawer of the item comes back after the operation (spec 0052): wait for the operation dialog to leave.
  await waitFor(() => expect(opened.ui.queryAllByRole("dialog").filter((d) => !d.hasAttribute("data-item-drawer")).length).toBe(0));
  const ghost = document.querySelector("[data-dialog-ghost]") as HTMLElement;
  expect(ghost).not.toBeNull();
  expect(ghost.className).toMatch(/\bdialog-out\b/);
  expect(ghost.getAttribute("aria-hidden")).toBe("true");
  // The copy leaves by itself.
  await waitFor(() => expect(document.querySelectorAll("[data-dialog-ghost]").length).toBe(0), { timeout: 1500 });
  reset();
  // Unmounting the page closed the drawer of the item with motion still on: drop its copy before the still run.
  for (const ghost of document.querySelectorAll("[data-dialog-ghost]")) ghost.remove();
  motion(false);
  opened = await openInstall(world({ inventory: inventory() }));
  fireEvent.click(within(opened.dialog).getByRole("button", { name: "Cancelar" }));
  // The drawer of the item comes back after the operation (spec 0052): wait for the operation dialog to leave.
  await waitFor(() => expect(opened.ui.queryAllByRole("dialog").filter((d) => !d.hasAttribute("data-item-drawer")).length).toBe(0));
  expect(document.querySelectorAll("[data-dialog-ghost]").length).toBe(0);
});

// SPECSFY: SPEC-0045 AC-025 US-003 FR-011 FR-008
test("AC-025: the rail of the operation shows the progress and the current step", async () => {
  const w = world({ inventory: inventory() });
  w.ops.hold = true;
  const { dialog } = await openInstall(w);
  const progress = () => dialog.querySelector("[data-op-rail] [data-rail-progress]") as HTMLElement;
  expect(progress()).not.toBeNull();
  const atPlan = Number(progress().getAttribute("data-progress"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
  await within(dialog).findByRole("meter", { name: "Progresso" });
  const atRun = Number(progress().getAttribute("data-progress"));
  expect(atRun).toBeGreaterThan(atPlan);
  act(() => FakeSocket.last().emit("operations", { id: "run-1", seq: 1, status: "running", event: { item: "jq", action: "install", status: "running" } }));
  await waitFor(() => expect(dialog.querySelector("[data-step-current]")).not.toBeNull());
  expect((dialog.querySelector("[data-op-count]") as HTMLElement).closest(".num")).not.toBeNull();
  w.ops.hold = false;
  act(() => FakeSocket.last().emit("operations", { id: "run-1", seq: 2, status: "succeeded", event: { item: "jq", action: "install", status: "ok" } }));
  await waitFor(() => expect(Number(progress().getAttribute("data-progress"))).toBe(100));
});

// SPECSFY: SPEC-0045 AC-026 US-003 FR-011
test("AC-026: the end and the failure of an operation answer visually", async () => {
  const source = css();
  for (const name of ["result-pop", "result-shake"]) {
    expect([name, new RegExp(`@utility ${name}`).test(source)]).toEqual([name, true]);
    expect([name, /infinite/.test(blockOf(source, `@utility ${name}`))]).toEqual([name, false]);
    expect([name, reduced().includes(name)]).toEqual([name, true]);
  }
  let w = world({ inventory: inventory() });
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { results: [{ id: "jq", status: "ok" }] } } };
  let opened = await openInstall(w);
  fireEvent.click(within(opened.dialog).getByRole("button", { name: "Confirmar" }));
  let result = await waitFor(() => {
    const found = opened.dialog.querySelector("[data-result]") as HTMLElement;
    expect(found).not.toBeNull();
    return found;
  }, { timeout: 3000 });
  expect(result.getAttribute("data-result")).toBe("ok");
  expect(result.className).toMatch(/\bresult-pop\b/);
  expect((opened.dialog.querySelector('[data-op-phase="result"]') as HTMLElement).getAttribute("data-phase-state")).toBe("done");
  reset();

  w = world({ inventory: inventory() });
  w.ops.outcome = { status: "failed", exit_code: 1, result: { ok: false, error: { name: "ERROR", code: 1, message: "apt-get exited with 100" } } };
  opened = await openInstall(w);
  fireEvent.click(within(opened.dialog).getByRole("button", { name: "Confirmar" }));
  result = await waitFor(() => {
    const found = opened.dialog.querySelector("[data-result]") as HTMLElement;
    expect(found).not.toBeNull();
    return found;
  }, { timeout: 3000 });
  expect(result.getAttribute("data-result")).toBe("error");
  expect(result.className).toMatch(/\bresult-shake\b/);
  expect((opened.dialog.querySelector('[data-op-phase="result"]') as HTMLElement).getAttribute("data-phase-state")).toBe("failed");
  reset();

  // A plan the command refused stops the rail on the plan: no phase after it is marked as done.
  w = world({ inventory: inventory() });
  w.ops.refuse = { ok: false, error: { name: "ERROR", code: 1, message: "init has not been completed" } };
  const ui = mount("/inventory/jq", w);
  // Since spec 0072 /inventory/jq opens the dedicated tool page; Install is in its header actions.
  fireEvent.click(await ui.findByRole("button", { name: /^Instalar/ }));
  const refused = await ui.findByRole("dialog");
  await within(refused).findByText("O serviço recusou este comando.");
  const phase = (id: string) => (refused.querySelector(`[data-op-phase="${id}"]`) as HTMLElement).getAttribute("data-phase-state");
  expect(["plan", "confirm", "run", "result"].map(phase)).toEqual(["failed", "ahead", "ahead", "ahead"]);
  expect(Number((refused.querySelector("[data-rail-progress]") as HTMLElement).getAttribute("data-progress"))).toBeLessThan(50);
});

// SPECSFY: SPEC-0045 AC-027 US-003 FR-011 NFR-004
test("AC-027: the sudo limit shows the right wait from the first frame", async () => {
  // A clock the test moves: the dialog is mounted ten minutes before the limit arrives.
  const base = realNow.call(Date);
  let clock = base;
  Date.now = () => clock;
  const w = world({ inventory: inventory() });
  w.ops.sudo = { required: true, passwordless: false };
  w.ops.sudoWait = 120;
  const { dialog } = await openInstall(w);
  clock = base + 600_000;
  // Every text the alert ever showed, frame by frame.
  const frames: string[] = [];
  const record = () => {
    const alert = dialog.querySelector('[role="alert"]');
    if (alert?.textContent) frames.push(alert.textContent);
  };
  fireEvent.change(within(dialog).getByLabelText("Senha do sudo"), { target: { value: "errada" } });
  const observer = new MutationObserver(record);
  observer.observe(dialog, { childList: true, characterData: true, subtree: true });
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
  const alert = await within(dialog).findByRole("alert");
  record();
  await waitFor(() => expect(frames.length).toBeGreaterThan(0));
  observer.disconnect();
  expect(alert.textContent).toContain("Muitas senhas erradas. Tente de novo em 2 min.");
  expect(frames.filter((text) => !text.includes("em 2 min."))).toEqual([]);
  expect((within(dialog).getByRole("button", { name: "Confirmar" }) as HTMLButtonElement).disabled).toBe(true);
  // The pure rule behind it: the clock of a frame is never older than the moment the limit arrived.
  const piece = (await import("../src/components/operation/OperationDialog.tsx")) as { waitLeft?: (until: number, now: number, seenAt: number) => number };
  expect(typeof piece.waitLeft).toBe("function");
  expect(piece.waitLeft!(base + 720_000, base, base + 600_000)).toBe(120);
  expect(piece.waitLeft!(base + 720_000, base + 660_000, base + 600_000)).toBe(60);
});

// SPECSFY: SPEC-0045 AC-028 US-004 FR-008 NFR-001
test("AC-028: an empty state has one discreet animated detail", async () => {
  const source = css();
  expect(source).toMatch(/@utility empty-in\s*\{[^}]*var\(--dur-/);
  expect(blockOf(source, "@utility empty-in")).not.toMatch(/infinite/);
  expect(reduced()).toMatch(/empty-in/);
  const ui = mount("/inventory?status=problems&category=ai", world({ inventory: inventory() }));
  const empty = await waitFor(() => {
    const found = document.querySelector("main [data-empty]");
    expect(found).not.toBeNull();
    return found as HTMLElement;
  });
  void ui;
  const icon = empty.querySelector("[data-empty-icon]") as HTMLElement;
  expect(icon).not.toBeNull();
  expect(icon.className).toMatch(/\bempty-in\b/);
});

// SPECSFY: SPEC-0045 AC-029 US-004 NFR-002 FR-007
test("AC-029: with reduced motion everything stands still", async () => {
  const still = reduced();
  for (const name of ["rows-enter", "empty-in", "draw-in", "dialog-out", "result-pop", "result-shake", "seg-in", "skeleton-wait"]) {
    expect([name, css().includes(name)]).toEqual([name, true]);
    expect([name, still.includes(name)]).toEqual([name, true]);
  }
  expect(still).toMatch(/::view-transition-group\(\*\)[\s\S]*animation:\s*none/);
  const lib = await loadMotion();
  expect(lib).not.toBeNull();
  motion(false);
  expect(lib!.motionOk()).toBe(false);
  let transitions = 0;
  (document as any).startViewTransition = (update: () => void) => {
    transitions += 1;
    update();
    return { finished: Promise.resolve(), ready: Promise.resolve(), updateCallbackDone: Promise.resolve() };
  };
  let ran = 0;
  lib!.transition(() => void (ran += 1), "page");
  expect([ran, transitions]).toEqual([1, 0]);
  motion(true);
  expect(lib!.motionOk()).toBe(true);
  lib!.transition(() => void (ran += 1), "page");
  expect([ran, transitions]).toEqual([2, 1]);
  // An engine that animates nothing is the still version too.
  Reflect.deleteProperty(Element.prototype, "animate");
  expect(lib!.motionOk()).toBe(false);
});

// SPECSFY: SPEC-0045 AC-030 US-004 NFR-003 FR-004
test("AC-030: on a phone the dashboard and the machine are compact", async () => {
  let ui = mount("/", world({ stats: stats(), overview: overviewWithFailures(2) }));
  await ui.findByRole("heading", { name: "Painel" });
  // Since spec 0057 (DEC-005) the Home uses at most 3 columns (1 phone, 2 medium, 3 xl) without hiding card facts.
  const cards = await waitFor(() => {
    const found = [...main().querySelectorAll("[data-home-card]")] as HTMLElement[];
    expect(found.length).toBeGreaterThanOrEqual(2);
    return found;
  });
  const grids = [...main().querySelectorAll("[data-home-section] [data-layout='fluid']")] as HTMLElement[];
  expect(grids.length).toBeGreaterThanOrEqual(1);
  for (const grid of grids) {
    expect(grid.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
    expect(grid.className).toMatch(/lg:grid-cols-2/);
    expect(grid.className).toMatch(/2xl:grid-cols-3/);
  }
  for (const card of cards) for (const fact of card.querySelectorAll("dl > div")) expect((fact as HTMLElement).className).not.toMatch(/max-sm:hidden/);
  reset();
  ui = mount("/machine", world({ machine: machine() }));
  await ui.findByRole("region", { name: "SO e host" });
  act(() => FakeSocket.last().emit("stats", machineLive()));
  // The readings of the moment are one compact strip.
  const strip = await waitFor(() => {
    const found = main().querySelector("[data-strip]") as HTMLElement;
    expect(found).not.toBeNull();
    return found;
  });
  for (const figure of strip.querySelectorAll("dt + dd")) expect((figure as HTMLElement).className).toMatch(/text-figure/);
  expect(css()).toMatch(/overflow-x:\s*clip/);
});

// SPECSFY: SPEC-0045 AC-031 US-004 NFR-005 FR-007
test("AC-031: the entry screens follow the tokens and lead to the dashboard with a transition", async () => {
  expect(rules()).not.toMatch(/\b560ms\b/);
  expect(rules()).toMatch(/var\(--dur-stage\)/);
  const callers = sources().filter((file) => /^(app|features\/(auth|setup))\//.test(file) && /\btransition\(/.test(read(file)) && /lib\/motion\.ts/.test(read(file)));
  expect(callers.length).toBeGreaterThanOrEqual(1);
  const ui = mount("/login", world({ session: false }));
  await ui.findByRole("heading", { level: 1 });
  expect((document.querySelector("[data-auth-column]") as HTMLElement).className).toMatch(/max-w-\[25rem\]/);
  expect(document.querySelector("[data-auth-screen]")).not.toBeNull();
});

// SPECSFY: SPEC-0045 AC-032 US-004 NFR-004
test("AC-032: no new datum, action, route or command", () => {
  const record = JSON.parse(readFileSync(new URL("./redesign-routes.json", import.meta.url), "utf8")) as { files: Record<string, string> };
  for (const file of ["lib/api.ts", "lib/types.ts", "lib/operations.ts"]) expect([file, sha(file)]).toEqual([file, record.files[file]!]);
  const callers = sources().filter((file) => /\.tsx?$/.test(file) && /\bfetch\(/.test(read(file)));
  expect(callers).toEqual(["lib/api.ts"]);
  const depsFile = new URL("./refine-deps.json", import.meta.url);
  expect(existsSync(depsFile)).toBe(true);
  const deps = JSON.parse(readFileSync(depsFile, "utf8")) as { dependencies: string[] };
  const now = Object.keys(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).dependencies).sort();
  expect(now).toEqual(deps.dependencies);
});

// SPECSFY: SPEC-0045 AC-033 US-004 NFR-004 NFR-005
test("AC-033: the CSP holds and the bundle stays within the limit", () => {
  expect(has("lib/motion.ts")).toBe(true);
  for (const file of sources().filter((path) => /\.tsx?$/.test(path))) {
    const source = read(file).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect([file, /createElement\(\s*["']style["']\)|<style[\s>]|dangerouslySetInnerHTML/.test(source)]).toEqual([file, false]);
    expect([file, /insertRule|adoptedStyleSheets|new CSSStyleSheet/.test(source)]).toEqual([file, false]);
  }
  for (const file of ["lib/motion.ts", "components/viz/Count.tsx"]) {
    const outside = [...read(file).matchAll(/https?:\/\/[^\s"'`)]+/g)].map((match) => match[0]);
    expect([file, outside]).toEqual([file, []]);
  }
  // The embedded bundle, as the build wrote it: 227.2 KB with gzip before this spec, 250 KB at most after it.
  const manifest = readFileSync(join(ROOT, "shared/service/web/assets.gen.ts"), "utf8");
  const sizes = [...manifest.matchAll(/gzip:\s*(\d+)/g)].map((match) => Number(match[1]));
  if (sizes.length) expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(250 * 1024);
});

// SPECSFY: SPEC-0045 AC-034 US-004 NFR-005
test("AC-034: the stylesheet carries the Hallmark stamp of the refinement", () => {
  const lines = css().split("\n");
  const first = lines.find((line) => line.trim().length > 0) ?? "";
  const head = lines.slice(0, 40).join("\n");
  // Spec 0047 opens the stylesheet with its own stamp; the one of spec 0044 stays in the head (DEC-004).
  expect(head).toMatch(/redesign: full · scope: app · screens: authenticated web \(spec 0044\)/);
  expect(head).toMatch(/refine: critique, polish, motion · scope: app \(spec 0045\)/);
  expect(head).toMatch(/spec 0045[\s\S]*sweep: Floor \d+ FAIL/);
});

// SPECSFY: SPEC-0045 AC-035 US-004 NFR-003
test("AC-035: on a phone the filters and the actions stay on one line", async () => {
  // Spec 0060 (FR-002) renders accounts as a card grid (`[data-users-grid]`) instead of a `role="grid"` table.
  let ui = mount("/users?tab=accounts", world({ users: users() }));
  await waitFor(() => expect(main().querySelector("[data-users-grid]")).not.toBeNull());
  const actions = document.querySelector("main [data-page-actions]") as HTMLElement;
  expect(actions).not.toBeNull();
  expect(actions.className).not.toMatch(/\bflex-wrap\b/);
  const reload = within(actions).getByRole("button", { name: "Ler de novo" });
  // The secondary action keeps its name and hides its text on a phone.
  expect((reload.querySelector("[data-action-text]") as HTMLElement).className).toMatch(/max-sm:sr-only/);
  reset();
  ui = mount("/inventory", world({ inventory: inventory() }));
  await ui.findByRole("grid", { name: "Itens" });
  // The status tabs wrap and stay centred on a phone, without a sideways scroll, and the category is the one select, in the header of the list.
  const tabs = ui.getByRole("tablist", { name: "Filtro de status" });
  expect((tabs.parentElement as HTMLElement).className).not.toMatch(/overflow-x/);
  expect(tabs.className).toMatch(/\bflex-wrap\b/);
  expect(tabs.className).toMatch(/\bjustify-center\b/);
  expect(within(ui.getByRole("region", { name: "Itens" })).getAllByRole("combobox").length).toBe(1);
  expect(css()).toMatch(/pointer:\s*coarse/);
});

// SPECSFY: SPEC-0045 AC-024 US-003 FR-010 NFR-005
test("AC-024: the dialog of a secret shown once leaves no copy of the value on the page when it closes", async () => {
  const { SecretRevealDialog } = await import("../src/features/settings/SecretRevealDialog.tsx");
  const { I18nProvider } = await import("../src/lib/i18n.tsx");
  const { render } = await import("@testing-library/react");
  const Host = ({ open }: { open: boolean }) => <I18nProvider>{open ? <SecretRevealDialog title="Chave da API gerada" value="svk_segredo_de_teste" onClose={() => undefined} /> : null}</I18nProvider>;
  const ui = render(<Host open />);
  expect(document.body.textContent).toContain("svk_segredo_de_teste");
  ui.rerender(<Host open={false} />);
  expect(document.querySelectorAll("[data-dialog-ghost]").length).toBe(0);
  expect(document.body.innerHTML).not.toContain("svk_segredo_de_teste");
  ui.unmount();
});

// SPECSFY: SPEC-0045 AC-025 US-003 FR-011 FR-008
test("AC-025: an event that arrives before the dialog follows the run shows at once, without waiting for the poll", async () => {
  const w = world({ inventory: inventory() });
  w.ops.hold = true;
  const { dialog } = await openInstall(w);
  fireEvent.click(within(dialog).getByRole("button", { name: "Confirmar" }));
  // The socket answers before the run request resolves: the dialog is not following the run yet.
  act(() => FakeSocket.last().emit("operations", { id: "run-1", seq: 1, status: "running", event: { item: "jq", action: "install", status: "running" } }));
  await within(dialog).findByRole("meter", { name: "Progresso" });
  // Well under FOLLOW_MS (1000 ms): the message already in the store is read when the dialog starts following.
  await waitFor(() => expect(dialog.querySelector("[data-step-current]")).not.toBeNull(), { timeout: 400 });
  w.ops.hold = false;
});
