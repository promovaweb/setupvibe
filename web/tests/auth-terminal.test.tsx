/**
 * Terminal model for the entry screens `/login` and `/setup` (spec 0112):
 * one three-band frame shared by both screens, copyable help command with
 * honest HTTP fallback, no machine data before sign-in, a drawn photograph of
 * servers or terminals under one black veil, and complete removal of the
 * previous split brand panel, map, typed terminal and loops.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pagePhoto, PHOTOS, pickPhoto } from "../src/features/auth/photos/index.ts";
import { fireEvent, mount, reset, waitFor, world } from "./harness.tsx";

afterEach(reset);

const SRC = new URL("../src/", import.meta.url).pathname;
const read = (path: string) => readFileSync(join(SRC, path), "utf8");

// SPECSFY: AC-007
test("AC-007: /login and /setup share the same three-band Terminal frame without fake commands or machine data", async () => {
  const routes: Array<{ path: string; account: { pin: string } | undefined; tag: string; command: string }> = [
    { path: "/login", account: { pin: "482915" }, tag: "login", command: "setupvibe service reset-pin" },
    { path: "/setup", account: undefined, tag: "primeira execução", command: "setupvibe service status" },
  ];

  for (const entry of routes) {
    const w = world({ account: entry.account, session: false });
    const ui = mount(entry.path, w);
    await ui.findByRole("heading", { level: 1 });

    const screen = document.querySelector("[data-auth-screen]") as HTMLElement | null;
    const frame = document.querySelector("[data-auth-frame]") as HTMLElement | null;
    const head = document.querySelector("[data-auth-head]") as HTMLElement | null;
    const body = document.querySelector("[data-auth-body]") as HTMLElement | null;
    const foot = document.querySelector("[data-auth-foot]") as HTMLElement | null;

    expect(screen).not.toBeNull();
    expect(frame).not.toBeNull();
    expect(head).not.toBeNull();
    expect(body).not.toBeNull();
    expect(foot).not.toBeNull();

    // Header carries brand and a short label, never fake CLI subcommands.
    expect(head!.textContent).toContain("SetupVibe");
    const tag = head!.querySelector("[data-auth-tag]") as HTMLElement | null;
    expect(tag).not.toBeNull();
    expect(tag!.textContent?.trim()).toBe(entry.tag);
    expect(head!.textContent).not.toContain("setupvibe service login");
    expect(head!.textContent).not.toContain("setupvibe service setup");

    // Footer carries the real terminal help command.
    expect(foot!.textContent).toContain(entry.command);

    // Before sign-in, only GET /api/v1/auth/session is called and no machine data appears.
    expect(w.calls.map((call) => `${call.method} ${call.path}`)).toEqual(["GET /api/v1/auth/session"]);
    const text = document.body.textContent ?? "";
    for (const secret of ["vps-01", "linux", "2.0.0", "192.168", "100.64"]) {
      expect(text).not.toContain(secret);
    }

    // No external URLs or <style> elements injected.
    expect(document.querySelectorAll("style")).toHaveLength(0);
    for (const element of document.querySelectorAll("[src], [href]")) {
      expect(element.getAttribute("src") ?? element.getAttribute("href") ?? "").not.toMatch(/^(https?:)?\/\//);
    }
    reset();
  }
});

// SPECSFY: AC-007
test("AC-007: both screens lie over the same decorative photograph, with one black veil and a text credit", async () => {
  const seen: string[] = [];
  for (const [path, account] of [["/setup", undefined], ["/login", { pin: "482915" }]] as const) {
    const ui = mount(path, world({ account, session: false }));
    await ui.findByRole("heading", { level: 1 });

    const backdrop = document.querySelector("[data-auth-backdrop]") as HTMLElement | null;
    expect(backdrop).not.toBeNull();
    // Decorative: outside the accessibility tree, and it never holds the form back.
    expect(backdrop!.getAttribute("aria-hidden")).toBe("true");
    const image = backdrop!.querySelector("img")!;
    expect(image.getAttribute("alt")).toBe("");
    expect(image.getAttribute("decoding")).toBe("async");
    expect(image.getAttribute("fetchpriority")).toBe("low");
    expect(ui.queryAllByRole("img")).toHaveLength(0);
    seen.push(image.getAttribute("src")!);

    const credit = document.querySelector("[data-photo-credit]")!;
    expect(credit.textContent).toBe(`Foto: ${pagePhoto.author} no Unsplash`);
    expect(credit.querySelector("a")).toBeNull();
    expect(credit.closest("[data-auth-frame]")).toBeNull();
    reset();
  }
  // One draw per page load: the first run and the login that follows share it.
  expect(seen).toEqual([pagePhoto.src, pagePhoto.src]);
});

// SPECSFY: AC-007
test("AC-007: a photograph that fails leaves the black page, without a broken image nor its credit", async () => {
  const ui = mount("/login", world({ session: false }));
  await ui.findByRole("heading", { level: 1 });
  fireEvent.error(document.querySelector("[data-auth-backdrop] img")!);
  expect(document.querySelector("[data-auth-backdrop] img")).toBeNull();
  expect(document.querySelector("[data-photo-credit]")).toBeNull();
  expect(ui.getByLabelText("PIN de 6 dígitos")).toBeTruthy();
});

// SPECSFY: AC-007
test("AC-007: the veil is black at 75%, the page behind the photograph is black and nothing in it moves", () => {
  const css = read("styles/app.css");
  const rule = (selector: string) => css.match(new RegExp(`^${selector.replace(/[.:]/g, "\\$&")} \\{([^}]*)\\}`, "m"))?.[1] ?? "";
  expect(rule(".term-screen")).toContain("background-color: black");
  const veil = rule(".term-backdrop::after");
  // Owner rule of 2026-12-28: black at 75% over the whole photograph, the same in every corner.
  expect(veil).toContain("color-mix(in srgb, black 75%, transparent)");
  expect(veil).not.toContain("gradient(");
  expect(veil).not.toContain("var(--color");
  for (const selector of [".term-backdrop", ".term-backdrop img", ".term-backdrop::after"]) {
    expect(rule(selector)).not.toBe("");
    expect(rule(selector)).not.toMatch(/animation|transition/);
  }
});

// SPECSFY: AC-007
test("AC-007: the draw brings servers and terminals, every photograph with the same chance", () => {
  expect(PHOTOS.filter((photo) => photo.subject === "servers")).toHaveLength(3);
  expect(PHOTOS.filter((photo) => photo.subject === "terminal")).toHaveLength(3);
  expect(PHOTOS.map((_, index) => pickPhoto((index + 0.5) / PHOTOS.length))).toEqual([...PHOTOS]);
  expect([pickPhoto(0), pickPhoto(1)]).toEqual([PHOTOS[0]!, PHOTOS.at(-1)!]);
});

// SPECSFY: AC-008
test("AC-008: help command copies via clipboard and stays selectable without lying when clipboard is unavailable", async () => {
  const originalClipboard = navigator.clipboard;
  try {
    // 1. Working clipboard: clicking Copy writes the command and shows Copiado.
    const written: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => void written.push(text) },
    });

    let ui = mount("/login", world({ session: false }));
    await ui.findByRole("heading", { level: 1 });
    const copyButton = ui.getByRole("button", { name: /Copiar/i });
    fireEvent.click(copyButton);
    await waitFor(() => expect(written).toEqual(["setupvibe service reset-pin"]));
    await waitFor(() => expect(copyButton.getAttribute("data-copied")).toBe("true"));
    expect(copyButton.textContent).toContain("Copiado");
    reset();

    // 2. Plain HTTP / rejected clipboard: button never claims it copied, and the command remains selectable.
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw new DOMException("Clipboard blocked on insecure origin", "NotAllowedError");
        },
      },
    });

    ui = mount("/setup", world({ account: undefined, session: false }));
    await ui.findByRole("heading", { level: 1 });
    const setupCopy = ui.getByRole("button", { name: /Copiar/i });
    const code = document.querySelector("[data-auth-foot] code") as HTMLElement | null;
    expect(code).not.toBeNull();
    expect(code!.textContent).toBe("setupvibe service status");
    expect(code!.className).not.toContain("select-none");

    fireEvent.click(setupCopy);
    await new Promise((resolve) => setTimeout(resolve, 25));
    expect(setupCopy.getAttribute("data-copied")).toBeNull();
    expect(setupCopy.textContent).not.toContain("Copiado");
    expect(setupCopy.textContent).toContain("Copiar");
  } finally {
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: originalClipboard });
  }
});

// SPECSFY: AC-009
test("AC-009: old brand panel, map, animated terminal, loops and their CSS are removed", () => {
  const removed = [
    "components/auth/BrandPanel.tsx",
    "components/auth/BrandPanel.stories.tsx",
    "components/auth/ModuleMap.tsx",
    "components/auth/ModuleMap.stories.tsx",
    "components/auth/Terminal.tsx",
    "components/auth/Terminal.stories.tsx",
    "features/auth/useLoops.ts",
  ];
  for (const file of removed) {
    expect([file, existsSync(join(SRC, file))]).toEqual([file, false]);
  }

  const css = read("styles/app.css");
  for (const selector of ["@utility auth-veil", "@utility auth-photo", "@utility auth-scan", ".module-map", ".map-pulse", ".term-char", ".term-cursor", ".signal-line", '[data-loops="paused"]']) {
    expect([selector, css.includes(selector)]).toEqual([selector, false]);
  }

  // No literal colors or arbitrary radius/tracking classes introduced in auth/setup files.
  for (const file of ["features/auth/AuthLayout.tsx", "features/auth/LoginForm.tsx", "features/auth/LoginPage.tsx", "features/setup/SetupForm.tsx", "features/setup/SetupPage.tsx", "components/auth/PinInput.tsx"]) {
    const source = read(file);
    expect([file, /#[0-9a-fA-F]{6}\b|rounded-\[|tracking-\[/.test(source)]).toEqual([file, false]);
  }
  expect(read("features/setup/SetupForm.tsx")).not.toContain("motion/react-mini");
});
