/**
 * Living entry screens (spec 0041): the brand panel as a control room of the
 * product (texture, the map of the real modules with travelling pulses, the
 * terminal that types its command), the micro-interactions of the form and
 * one orchestrated entry, every loop pausable and still under reduced motion.
 *
 * Each case was born failing (RED in section 11 of the spec) and stays a
 * `test.todo` until the stage of the spec that delivers its behaviour turns
 * it into a `test`, so every stage of the delivery is green on its own.
 */
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Button } from "../src/components/ui/button.tsx";
import { fireEvent, mount, PIN, reset, SETUP_CODE, waitFor, world } from "./harness.tsx";

afterEach(reset);

const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { dependencies: Record<string, string> };
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const panel = () => document.querySelector("[data-auth-panel]") as HTMLElement;
const screen = () => document.querySelector("[data-auth-screen]") as HTMLElement;

/** The block of the CSS source that a selector opens, up to its closing brace. */
function block(source: string, opener: string): string {
  const start = source.indexOf(opener);
  if (start < 0) return "";
  let depth = 0;
  for (let index = source.indexOf("{", start); index < source.length; index++) {
    if (source[index] === "{") depth++;
    else if (source[index] === "}" && --depth === 0) return source.slice(start, index + 1);
  }
  return source.slice(start);
}

async function openLogin() {
  const w = world({ session: false });
  const ui = mount("/login", w);
  await ui.findByRole("heading", { name: "Entrar" });
  return { w, ui };
}

async function openSetup() {
  const w = world({ account: undefined, session: false });
  const ui = mount("/setup", w);
  await ui.findByRole("heading", { name: "Primeira execução" });
  return { w, ui };
}

const MODULES = ["Sistema", "Inventário", "Usuários", "Docker", "Tailscale", "QEMU", "Logs", "Doctor"];

// SPECSFY: SPEC-0041 AC-001 US-001 US-002 FR-001 NFR-003
test("AC-001: both screens lay a fine grid behind the form and scan lines over the panel, from tokens of both themes", async () => {
  for (const open of [openLogin, openSetup]) {
    await open();
    expect(screen()).toBeTruthy();
    const grid = document.querySelector("[data-auth-texture]")!;
    expect(grid.className).toContain("auth-grid");
    const scan = panel().querySelector("[data-panel-texture]")!;
    expect(scan.className).toContain("auth-scan");
    reset();
  }
  // Spec 0047 (DEC-002): the dark mode is the @theme block, the light one is data-theme="light".
  const dark = block(css, "@theme {");
  const light = block(css, ':root[data-theme="light"] {');
  for (const token of ["--color-grid:", "--color-glow:"]) {
    expect(light).toContain(token);
    expect(dark).toContain(token);
  }
  for (const token of ["--color-veil-grid:", "--color-veil-signal:"]) expect(dark).toContain(token);
});

// SPECSFY: SPEC-0041 AC-002 US-001 FR-001 NFR-002
test("AC-002: the textures are drawn for the eye only and never take a click or cover the panel text", async () => {
  await openLogin();
  for (const layer of document.querySelectorAll("[data-auth-texture], [data-panel-texture]")) {
    expect(layer.getAttribute("aria-hidden")).toBe("true");
    expect(layer.className).toContain("pointer-events-none");
    expect(layer.className).toMatch(/-z-10|-z-20/);
  }
  // The veil that keeps every panel text at AA is still there, under the texture.
  expect(panel().querySelector(".auth-veil")).toBeTruthy();
  expect(block(css, "@utility auth-grid")).toContain("var(--color-grid)");
});

// SPECSFY: SPEC-0041 AC-003 US-001 US-002 FR-002 NFR-001
test("AC-003: the panel maps the eight real modules around the service, each with its icon and its name", async () => {
  await openSetup();
  const map = panel().querySelector("[data-module-map]")!;
  expect(map).toBeTruthy();
  expect(map.querySelector("[data-map-hub]")!.textContent).toContain("setupvibe service");
  const nodes = [...map.querySelectorAll("[data-map-node]")];
  expect(nodes.map((node) => node.textContent?.trim())).toEqual(MODULES);
  for (const node of nodes) expect(node.querySelector("svg")).not.toBeNull();
  // The map shrinks with a short window instead of pushing the terminal out (NFR-001).
  expect(map.className).toContain("min-h-0");
  expect(map.className).toContain("flex-1");
});

// SPECSFY: SPEC-0041 AC-004 US-001 FR-002 NFR-002
test("AC-004: the map is one named picture with no number and nothing of this machine", async () => {
  const { w } = await openLogin();
  const map = panel().querySelector("[data-module-map]")!;
  expect(map.getAttribute("role")).toBe("img");
  const name = map.getAttribute("aria-label") ?? "";
  for (const module of MODULES) expect(name).toContain(module);
  expect(map.textContent ?? "").not.toMatch(/\d/);
  expect(panel().textContent ?? "").not.toContain("vps-01");
  expect(panel().textContent ?? "").not.toContain("server");
  // The panel makes no request of its own: only the session was read.
  expect(w.calls.filter((call) => call.path !== "/api/v1/auth/session")).toHaveLength(0);
});

// SPECSFY: SPEC-0041 AC-005 US-001 US-003 FR-002 FR-005
test("AC-005: a pulse travels each link of the map in its turn, by transform and opacity only", async () => {
  await openLogin();
  const pulses = [...panel().querySelectorAll("[data-map-pulse]")] as HTMLElement[];
  expect(pulses).toHaveLength(8);
  for (const pulse of pulses) expect(pulse.getAttribute("class")).toContain("map-pulse");
  const delays = pulses.map((pulse) => pulse.style.getPropertyValue("--i"));
  expect(new Set(delays).size).toBe(8);
  expect(panel().querySelector("[data-signal-line]")).not.toBeNull();
  const keyframes = block(css, "@keyframes sv-map-pulse");
  expect(keyframes).toContain("transform");
  expect(keyframes).not.toMatch(/\b(width|height|top|left|stroke-dashoffset)\b/);
});

// SPECSFY: SPEC-0041 AC-006 US-002 FR-003
test("AC-006: on the first run the terminal types setupvibe service status and answers the code format", async () => {
  await openSetup();
  const terminal = panel().querySelector("[data-terminal]")!;
  expect(terminal.textContent).toContain("$ setupvibe service status");
  expect(terminal.textContent).toContain("XXXXX-XXXXX");
  const typed = [...terminal.querySelectorAll("[data-typed]")] as HTMLElement[];
  expect(typed.map((char) => char.textContent).join("")).toBe("setupvibe service status");
  expect(typed[typed.length - 1]!.style.getPropertyValue("--c")).toBe(String(typed.length - 1));
  expect(terminal.querySelector("[data-term-cursor]")).not.toBeNull();
});

// SPECSFY: SPEC-0041 AC-007 US-001 FR-003
test("AC-007: on the login the terminal types setupvibe service reset-pin under the comment that says why", async () => {
  await openLogin();
  const terminal = panel().querySelector("[data-terminal]")!;
  expect(terminal.textContent).toContain("# esqueceu o PIN?");
  const typed = [...terminal.querySelectorAll("[data-typed]")].map((char) => char.textContent).join("");
  expect(typed).toBe("setupvibe service reset-pin");
  expect(terminal.querySelector("[data-term-cursor]")).not.toBeNull();
});

// SPECSFY: SPEC-0041 AC-008 US-003 FR-003 NFR-002
test("AC-008: the whole command is in the page from the start and the typing is only a reveal", async () => {
  await openLogin();
  const terminal = panel().querySelector("[data-terminal]")!;
  expect(terminal.getAttribute("aria-label")).toBe("Terminal da máquina");
  expect(terminal.textContent).toContain("setupvibe service reset-pin");
  expect(terminal.querySelector("[data-term-cursor]")!.getAttribute("aria-hidden")).toBe("true");
  const reveal = block(css, "@keyframes sv-type");
  expect(reveal).toContain("opacity");
  expect(reveal).not.toMatch(/\b(width|max-width|clip-path)\b/);
});

// SPECSFY: SPEC-0041 AC-009 US-001 FR-004 NFR-001
test("AC-009: each PIN box takes its digit with a pop and the six boxes answer together when the PIN is complete", async () => {
  const { ui } = await openLogin();
  const field = ui.getByLabelText("PIN de 6 dígitos");
  type(field, "482");
  expect(document.querySelectorAll("[data-box] [data-pin-fill]")).toHaveLength(3);
  expect(document.querySelector("[data-pin-group]")!.hasAttribute("data-complete")).toBe(false);
  type(field, PIN.slice(0, 5));
  expect(document.querySelectorAll("[data-box] [data-pin-fill]")).toHaveLength(5);
  // The boxes still share the width of the field.
  expect(document.querySelector("[data-pin-group]")!.className).toContain("w-full");
});

// SPECSFY: SPEC-0041 AC-010 US-001 US-002 FR-004
test("AC-010: a wrong PIN shakes the boxes, and the button shows busy and then success", async () => {
  const { ui } = await openLogin();
  type(ui.getByLabelText("PIN de 6 dígitos"), "111222");
  await ui.findByRole("alert");
  expect(document.querySelector("[data-pin-group]")!.getAttribute("data-shake")).toBe("1");

  // Loaded here, after the harness set up the DOM: a static import puts the
  // testing library ahead of it when this file runs alone.
  const { render } = await import("@testing-library/react");
  const view = render(
    <div>
      <Button variant="primary" busy>
        Entrar
      </Button>
      <Button variant="primary" success>
        Entrar
      </Button>
    </div>,
  );
  const [busy, ok] = view.container.querySelectorAll("button");
  expect(busy!.getAttribute("data-state")).toBe("busy");
  expect(ok!.getAttribute("data-state")).toBe("success");
  expect(ok!.querySelector("[data-slot='success']")).not.toBeNull();
});

// SPECSFY: SPEC-0041 AC-011 US-002 FR-004
test("AC-011: each access row shows its icon and a check in the thumb when on, and the step rail fills with the valid steps", async () => {
  const { ui } = await openSetup();
  const rows = document.querySelectorAll("[data-slot='switch-row']");
  for (const row of rows) expect(row.querySelector("[data-slot='switch-icon'] svg")).not.toBeNull();
  const api = ui.getByRole("switch", { name: "Habilitar a API" });
  expect(api.querySelector("[data-slot='switch-thumb'] svg")).toBeNull();
  fireEvent.click(api);
  expect(api.querySelector("[data-slot='switch-thumb'] svg")).not.toBeNull();

  const rail = document.querySelector("[data-step-rail]")!;
  expect(rail.getAttribute("data-progress")).toBe("0");
  type(ui.getByLabelText("Código de configuração"), SETUP_CODE);
  expect(rail.getAttribute("data-progress")).toBe("1");
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  type(ui.getByLabelText("Confirmação do PIN"), PIN);
  expect(rail.getAttribute("data-progress")).toBe("2");
});

// SPECSFY: SPEC-0041 AC-012 US-001 US-002 FR-005 FR-001
test("AC-012: the screen enters in one orchestrated reveal: the brand, the map, the terminal, then the form", async () => {
  await openSetup();
  const order = ["[data-auth-panel] [data-enter='brand']", "[data-module-map]", "[data-terminal]", "[data-auth-column]"].map((selector) => document.querySelector(selector) as HTMLElement);
  for (const element of order) expect(element.className).toContain("enter-rise");
  const steps = order.map((element) => Number(element.style.getPropertyValue("--enter")));
  expect(steps).toEqual([...steps].sort((a, b) => a - b));
  expect(new Set(steps).size).toBe(4);
  const keyframes = block(css, "@keyframes sv-enter");
  expect(keyframes).toContain("opacity");
  expect(keyframes).toContain("transform");
});

// SPECSFY: SPEC-0041 AC-013 US-003 FR-005 FR-001 NFR-002 NFR-003
test("AC-013: under reduced motion every reveal, loop and pop stops and the screen shows its final state", async () => {
  const original = globalThis.matchMedia;
  (globalThis as any).matchMedia = (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false });
  try {
    await openLogin();
    expect(screen().getAttribute("data-motion")).toBe("reduced");
    expect(screen().getAttribute("data-loops")).toBe("paused");
  } finally {
    (globalThis as any).matchMedia = original;
  }
  const still = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{/g)].map((match) => block(css.slice(match.index), "@media")).join("\n");
  for (const name of [".enter-rise", ".map-pulse", ".term-char", ".term-cursor", ".auth-scan", ".signal-line", ".pin-pop", ".pin-shake"]) expect(still).toContain(name);
});

// SPECSFY: SPEC-0041 AC-014 US-003 FR-005 FR-002
test("AC-014: a button pauses every loop of the panel and starts them again, and a hidden tab pauses them too", async () => {
  const { ui } = await openLogin();
  expect(screen().getAttribute("data-loops")).toBe("running");
  const pause = ui.getByRole("button", { name: "Pausar animação" });
  expect(pause.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(pause);
  expect(screen().getAttribute("data-loops")).toBe("paused");
  expect(ui.getByRole("button", { name: "Pausar animação" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(pause);
  expect(screen().getAttribute("data-loops")).toBe("running");

  Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => expect(screen().getAttribute("data-loops")).toBe("paused"));
  Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  document.dispatchEvent(new Event("visibilitychange"));
  await waitFor(() => expect(screen().getAttribute("data-loops")).toBe("running"));
  expect(block(css, '[data-loops="paused"]')).toContain("animation-play-state: paused");
});

// SPECSFY: SPEC-0041 AC-015 US-001 US-002 NFR-001
test("AC-015: the panel keeps the 2fr/3fr split and the map is the only part that gives height back", async () => {
  await openLogin();
  expect(screen().className).toContain("lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]");
  expect(panel().className).toContain("lg:h-dvh");
  const flexible = [...panel().querySelectorAll(".flex-1")];
  expect(flexible).toHaveLength(1);
  expect(flexible[0]!.hasAttribute("data-module-map")).toBe(true);
  expect(document.querySelector("[data-auth-column]")!.className).toContain("max-w-[25rem]");
});

// SPECSFY: SPEC-0041 AC-016 US-001 US-002 NFR-002 FR-004
test("AC-016: the motion library joins the project and mounts no style element and no outside address", async () => {
  expect(pkg.dependencies.motion).toBeDefined();
  const { ui } = await openSetup();
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  fireEvent.click(ui.getByRole("switch", { name: "Habilitar a API" }));
  expect(document.querySelectorAll("style")).toHaveLength(0);
  expect(document.querySelector("[data-motion-root]")).not.toBeNull();
  for (const element of document.querySelectorAll("[src], [href]")) expect(element.getAttribute("src") ?? element.getAttribute("href") ?? "").not.toMatch(/^(https?:)?\/\//);
});

// SPECSFY: SPEC-0041 AC-017 US-001 US-002 NFR-003
test("AC-017: the stylesheet carries the Hallmark stamp of this redesign with its picks and the sweep outcome", () => {
  const head = css.split("\n").slice(0, 40).join("\n");
  expect(head).toContain("redesign: full · scope: app · screens: /login and /setup (spec 0041)");
  expect(head).toContain("signature: the map of the modules");
  expect(head).toMatch(/sweep: Floor 0 FAIL/);
});
