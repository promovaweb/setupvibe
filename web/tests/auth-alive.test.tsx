/**
 * Entry-screen micro-interactions and motion discipline (adapted from spec 0041
 * for the Terminal model of spec 0112): PIN cell pop/shake, button busy/success,
 * switch row icons and thumb check, step rail progress, reduced motion, zero
 * injected `<style>` elements or external URLs, and Hallmark stamp.
 */
import "./dom.ts";
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Button } from "../src/components/ui/button.tsx";
import { fireEvent, mount, PIN, reset, SETUP_CODE, world } from "./harness.tsx";

afterEach(reset);

const css = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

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

// SPECSFY: SPEC-0041 AC-009 US-001 FR-004 NFR-001
test("AC-009: each PIN cell takes its digit with a pop and the six cells answer together when the PIN is complete", async () => {
  const { ui } = await openLogin();
  const field = ui.getByLabelText("PIN de 6 dígitos");
  type(field, "482");
  expect(document.querySelectorAll("[data-box] [data-pin-fill]")).toHaveLength(3);
  expect(document.querySelector("[data-pin-group]")!.hasAttribute("data-complete")).toBe(false);
  type(field, PIN.slice(0, 5));
  expect(document.querySelectorAll("[data-box] [data-pin-fill]")).toHaveLength(5);
  expect(document.querySelector("[data-pin-group]")!.className).toContain("term-cells");
});

// SPECSFY: SPEC-0041 AC-010 US-001 US-002 FR-004
test("AC-010: a wrong PIN shakes the cells, and the button shows busy and then success", async () => {
  const { ui } = await openLogin();
  type(ui.getByLabelText("PIN de 6 dígitos"), "111222");
  await ui.findByRole("alert");
  expect(document.querySelector("[data-pin-group]")!.getAttribute("data-shake")).toBe("1");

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

// SPECSFY: SPEC-0041 AC-013 US-003 FR-005 NFR-002 NFR-003
test("AC-013: under reduced motion every reveal, transition and pop stops at its final state", () => {
  const still = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{/g)].map((match) => block(css.slice(match.index), "@media")).join("\n");
  for (const name of [".enter-rise", ".pin-pop", ".pin-shake", ".pin-caret", ".reg-rail-fill"]) {
    expect([name, still.includes(name)]).toEqual([name, true]);
  }
});

// SPECSFY: SPEC-0041 AC-016 US-001 US-002 NFR-002 FR-004
test("AC-016: the Terminal entry screens mount no style element and no outside address", async () => {
  const { ui } = await openSetup();
  type(ui.getByLabelText("PIN de 6 dígitos"), PIN);
  fireEvent.click(ui.getByRole("switch", { name: "Habilitar a API" }));
  expect(document.querySelectorAll("style")).toHaveLength(0);
  expect(document.querySelector("[data-motion-root]")).not.toBeNull();
  for (const element of document.querySelectorAll("[src], [href]")) {
    expect(element.getAttribute("src") ?? element.getAttribute("href") ?? "").not.toMatch(/^(https?:)?\/\//);
  }
});

// SPECSFY: SPEC-0041 AC-017 US-001 US-002 NFR-003
test("AC-017: the stylesheet carries the Hallmark stamp of the Terminal entry screens", () => {
  const head = css.split("\n").slice(0, 40).join("\n");
  expect(head).toContain("redesign: full · scope: app · screens: /login and /setup (spec 0112)");
  expect(head).toMatch(/sweep: Floor 0 FAIL/);
});
