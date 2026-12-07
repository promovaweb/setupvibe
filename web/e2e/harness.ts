/**
 * Shared pieces of the browser journeys: the real service, the browser, the
 * list of checks and the accessibility probe.
 */
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { userInfo } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { config, type Viewport } from "../playwright.config.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const BASE = `http://${config.host}:${config.port}`;
/** PIN of the account the first-run journey creates (spec 0039): six digits, not weak. */
export const JOURNEY_PIN = "640273";

export interface Check {
  file: string;
  name: string;
  ok: boolean;
  detail?: string;
  /** A step the real service cannot answer yet; listed, not counted as a failure. */
  pending?: boolean;
}

/** Thrown by a check to record a gap of the service instead of a failure of the web. */
export class Pending extends Error {}

export interface Journey {
  browser: Browser;
  /** A signed-in context; the first-run journey creates the account it uses. */
  context(viewport?: Viewport, theme?: "light" | "dark"): Promise<BrowserContext>;
  /** Runs one named check and records its result; a failure does not stop the others. */
  check(name: string, run: () => Promise<void>): Promise<void>;
  /** Runs a command of the binary with the HOME of the service; returns its JSON `data`. */
  cli(...args: string[]): Promise<any>;
  /** Saved session of the account, after the first run. */
  state: { storage?: Awaited<ReturnType<BrowserContext["storageState"]>> };
}

const env = () => ({ ...process.env, HOME: config.home, TMPDIR: config.home, NO_COLOR: "1" });

/** Starts `service run` in the foreground and waits for the port to answer. */
export async function startService(): Promise<{ stop(): Promise<void>; output(): string }> {
  mkdirSync(config.home, { recursive: true });
  const child = Bun.spawn(["bun", "main.ts", config.edition, "service", "run", "--port", String(config.port), "--host", config.host], { cwd: ROOT, env: env(), stdout: "pipe", stderr: "pipe" });
  let text = "";
  const read = async (stream: ReadableStream<Uint8Array>) => {
    for await (const chunk of stream) text += new TextDecoder().decode(chunk);
  };
  void read(child.stdout);
  void read(child.stderr);
  const deadline = Date.now() + 30_000;
  for (;;) {
    try {
      const answer = await fetch(`${BASE}/api/v1/auth/session`);
      if (answer.ok) break;
    } catch {
      // not listening yet
    }
    if (child.exitCode !== null || Date.now() > deadline) throw new Error(`The service did not start:\n${text}`);
    await Bun.sleep(250);
  }
  return {
    output: () => text,
    stop: async () => {
      child.kill("SIGTERM");
      await child.exited;
    },
  };
}

export async function cli(...args: string[]): Promise<any> {
  const child = Bun.spawn(["bun", "main.ts", config.edition, ...args, "--json"], { cwd: ROOT, env: env(), stdout: "pipe", stderr: "pipe" });
  const out = await new Response(child.stdout).text();
  await child.exited;
  const start = out.indexOf("{");
  return JSON.parse(out.slice(start)).data;
}

export async function openBrowser(): Promise<Browser> {
  try {
    return await chromium.launch();
  } catch {
    // The browser of this Playwright version is not downloaded: use the one on the machine.
    const executablePath = process.env.CHROME_PATH ?? join(userInfo().homedir, ".cache/ms-playwright/chromium-1255/chrome-linux64/chrome");
    return chromium.launch({ executablePath });
  }
}

export function journey(browser: Browser, checks: Check[], file: string, state: Journey["state"]): Journey {
  return {
    browser,
    state,
    cli,
    context: async (viewport = "desktop", theme = "light") => {
      const context = await browser.newContext({ viewport: config.viewports[viewport], colorScheme: theme, locale: "pt-BR", ...(state.storage ? { storageState: state.storage } : {}) });
      context.setDefaultTimeout(config.timeout);
      await context.addInitScript((value) => localStorage.setItem("sv.theme", value), theme);
      return context;
    },
    check: async (name, run) => {
      try {
        await run();
        checks.push({ file, name, ok: true });
        console.log(`  ok    ${name}`);
      } catch (error) {
        if (error instanceof Pending) {
          checks.push({ file, name, ok: true, pending: true, detail: error.message });
          console.log(`  PEND  ${name}\n        ${error.message}`);
          return;
        }
        const detail = error instanceof Error ? error.message.split("\n").slice(0, 4).join(" | ") : String(error);
        checks.push({ file, name, ok: false, detail });
        console.log(`  FAIL  ${name}\n        ${detail}`);
      }
    },
  };
}

export function expect(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

/** Opens a path and waits for the first heading of the page. */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(BASE + path, { waitUntil: "domcontentloaded" });
  await page.locator("h1").first().waitFor();
}

/**
 * Structural accessibility probe of the open page; returns the problems
 * found. It checks what a keyboard and a screen reader need first: one h1,
 * the landmarks, a name on every control, a label on every field, alt text,
 * no positive tabindex, the language of the document and no horizontal
 * scroll of the page.
 */
export async function probe(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const visible = (element: Element) => {
      const box = (element as HTMLElement).getBoundingClientRect();
      const style = getComputedStyle(element as HTMLElement);
      return box.width > 0 && box.height > 0 && style.visibility !== "hidden";
    };
    const name = (element: Element): string => {
      const labelled = element.getAttribute("aria-labelledby");
      if (labelled) return labelled.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ").trim();
      return (element.getAttribute("aria-label") ?? element.getAttribute("title") ?? element.textContent ?? "").trim();
    };
    if (!document.documentElement.lang) problems.push("the document has no language");
    if (document.querySelectorAll("h1").length !== 1) problems.push(`${document.querySelectorAll("h1").length} h1 elements`);
    if (!document.querySelector("main")) problems.push("no main landmark");
    for (const control of document.querySelectorAll("button, a[href], [role=button], [role=menuitem], [role=tab]")) {
      if (visible(control) && !name(control)) problems.push(`control without a name: ${control.outerHTML.slice(0, 90)}`);
    }
    for (const field of document.querySelectorAll("input:not([type=hidden]), select, textarea")) {
      if (!visible(field)) continue;
      const id = field.getAttribute("id");
      const labelled = (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) || field.closest("label") || field.getAttribute("aria-label") || field.getAttribute("aria-labelledby");
      if (!labelled) problems.push(`field without a label: ${field.outerHTML.slice(0, 90)}`);
    }
    for (const image of document.querySelectorAll("img, svg[role=img]")) {
      if (!image.getAttribute("alt") && !image.getAttribute("aria-label")) problems.push(`image without text: ${image.outerHTML.slice(0, 60)}`);
    }
    for (const element of document.querySelectorAll("[tabindex]")) {
      if (Number(element.getAttribute("tabindex")) > 0) problems.push("positive tabindex");
    }
    for (const table of document.querySelectorAll("table, [role=grid]")) {
      if (!name(table) && !table.querySelector("caption")) problems.push("table without a name");
    }
    if (document.documentElement.scrollWidth > window.innerWidth) problems.push(`the page scrolls sideways by ${document.documentElement.scrollWidth - window.innerWidth}px`);
    return problems;
  });
}

/** Full-page capture under web/e2e/captures/. */
export async function capture(page: Page, name: string): Promise<void> {
  mkdirSync(config.captures, { recursive: true });
  await page.screenshot({ path: join(config.captures, `${name}.png`), fullPage: true });
}
