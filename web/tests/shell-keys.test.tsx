/**
 * Spec 0043, FR-008: the keys of the shell act on what the screen shows the
 * moment it shows it. The keydown listener read the modules and the path of
 * the render that registered it (a passive effect); under load the screen
 * could show the new modules before the effect ran, and a key pressed then
 * was lost. These cases press the key inside the MutationObserver callback
 * that sees the change, before any passive effect, so they do not depend on
 * how fast the machine is.
 */
import { afterEach, expect, test } from "bun:test";
import { mount, reset, within, world } from "./harness.tsx";

afterEach(reset);

/** Resolves on the first DOM change where `ready()` holds, after running `act()` in that same callback. */
function onDom(ready: () => boolean, act: () => void): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (!ready()) return;
      observer.disconnect();
      act();
      resolve();
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    check();
  });
}

const key = (name: string) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
const heading = (name: string) => [...document.querySelectorAll("h1")].some((h) => h.textContent === name);

// SPECSFY: SPEC-0043 AC-022 US-003 FR-008 NFR-002
test("AC-022: a module key pressed the moment the sidebar shows the module opens it", async () => {
  const ui = mount("/", world());
  await onDom(() => Boolean(document.querySelector('a[href="/doctor"]')), () => key("3"));
  await ui.findByRole("heading", { name: "Doctor" });
  expect(location.pathname).toBe("/doctor");
});

// SPECSFY: SPEC-0043 AC-023 US-003 FR-008 NFR-002
test("AC-023: Esc pressed the moment a module screen shows goes back to the dashboard", async () => {
  const ui = mount("/", world());
  await within(await ui.findByRole("navigation", { name: "Módulos" })).findByRole("link", { name: /Doctor/ });
  // Watch first, then press 3 (the sidebar has settled): Esc goes in the callback that sees the Doctor screen.
  const shown = onDom(() => location.pathname === "/doctor" && heading("Doctor"), () => key("Escape"));
  key("3");
  await shown;
  await ui.findByRole("heading", { name: "Painel" });
  expect(location.pathname).toBe("/");
}, 10_000);

// SPECSFY: SPEC-0043 AC-024 US-003 FR-008 NFR-002
test("AC-024: ? pressed the moment the shell first shows opens the help", async () => {
  const ui = mount("/", world());
  await onDom(() => Boolean(document.querySelector('a[href="/doctor"]')), () => key("?"));
  await ui.findByRole("dialog", { name: "Atalhos de teclado" });
});
