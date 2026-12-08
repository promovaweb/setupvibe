/**
 * Geometry of the refined web against the real service (spec 0045): what a
 * DOM test cannot measure. At 390, 1366, 1920 and 2560 px wide, every screen
 * keeps one gutter between the cards of a line, gives the cards of the same
 * line the same height, never scrolls sideways and, on the phone, keeps the
 * touch targets at 44 px. Under `prefers-reduced-motion` nothing is left
 * running after the screen settles, and a change of module keeps the shell.
 */
// SPECSFY: SPEC-0045 AC-002 AC-007 AC-030 AC-035 US-001 US-004 FR-001 FR-003 NFR-003
import type { Page } from "playwright";
import { expect, open, type Journey } from "./harness.ts";
import { MODULES, SHELL, type Screen } from "./screens.ts";

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
] as const;

const SCREENS: readonly Screen[] = [...SHELL, ...MODULES];

async function ready(page: Page, screen: Screen): Promise<void> {
  await open(page, screen.path);
  await page.getByRole(screen.ready.role, { name: screen.ready.name }).first().waitFor();
  // The entry of the screen ends inside the longest duration token.
  await page.waitForTimeout(500);
}

/** Measures the open screen; returns the problems found. */
async function measure(page: Page, phone: boolean): Promise<string[]> {
  return page.evaluate((phone) => {
    const problems: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > window.innerWidth) problems.push(`the page scrolls sideways by ${root.scrollWidth - window.innerWidth}px`);
    const gutter = parseFloat(getComputedStyle(root).getPropertyValue("--spacing-gutter")) * parseFloat(getComputedStyle(root).fontSize);
    const main = document.querySelector("main");
    if (!main) return ["no main landmark"];
    const box = (element: Element) => element.getBoundingClientRect();
    const shown = (element: Element) => box(element).width > 0 && box(element).height > 0;
    const panels = [...main.querySelectorAll("[data-panel]")].filter((panel) => shown(panel) && !panel.parentElement?.closest("[data-panel]"));
    // Cards that start on the same line and share the parent end on the same line.
    const lines = new Map<string, Element[]>();
    panels.forEach((panel) => {
      const parent = panel.parentElement!;
      if (!parent.hasAttribute("data-line")) parent.setAttribute("data-line", String(lines.size + Math.random()));
      const key = `${parent.getAttribute("data-line")}:${Math.round(box(panel).top)}`;
      lines.set(key, [...(lines.get(key) ?? []), panel]);
    });
    for (const line of lines.values()) {
      if (line.length < 2) continue;
      const heights = line.map((panel) => Math.round(box(panel).height));
      // A card may span two lines beside a stack of cards: then the stack ends where the tall card ends.
      const end = Math.max(...line.map((panel) => box(panel).bottom));
      const siblings = panels.filter((panel) => panel.parentElement === line[0]!.parentElement);
      const stackEnd = (panel: Element) => Math.max(...siblings.filter((other) => Math.abs(box(other).left - box(panel).left) <= 1 && box(other).top >= box(panel).top - 1 && box(other).bottom <= end + 1).map((other) => box(other).bottom));
      if (line.some((panel) => Math.abs(stackEnd(panel) - end) > 1)) problems.push(`cards of one line with heights ${heights.join(", ")}`);
      const sorted = [...line].sort((a, b) => box(a).left - box(b).left);
      for (let index = 1; index < sorted.length; index++) {
        const gap = box(sorted[index]!).left - box(sorted[index - 1]!).right;
        if (Number.isFinite(gutter) && Math.abs(gap - gutter) > 1) problems.push(`a gap of ${Math.round(gap)}px between cards, the gutter is ${Math.round(gutter)}px`);
      }
    }
    // No cell of a table breaks a date or a number in two lines.
    for (const cell of main.querySelectorAll("td.num, td time")) {
      if (!shown(cell)) continue;
      const range = document.createRange();
      range.selectNodeContents(cell);
      // Two pieces of one line overlap in height (a bar beside its number); a broken line starts under the one before.
      const rects = [...range.getClientRects()].filter((rect) => rect.width > 0);
      const broken = rects.some((rect) => rects.some((other) => other.top >= rect.bottom - 2));
      if (broken) problems.push(`a cell in two lines: ${cell.textContent?.trim().slice(0, 40)}`);
    }
    if (phone) {
      // The height a finger gets: the box, or the box grown by a pseudo-element laid around it.
      const reach = (element: Element) => {
        let height = box(element).height;
        for (const pseudo of ["::before", "::after"]) {
          const style = getComputedStyle(element, pseudo);
          if (style.content !== "none" && style.position === "absolute") height = Math.max(height, box(element).height - (parseFloat(style.top) || 0) - (parseFloat(style.bottom) || 0));
        }
        return height;
      };
      for (const control of main.querySelectorAll("button, a[href], [role=switch], select, input:not([type=hidden])")) {
        if (!shown(control) || control.closest(".sr-only") || getComputedStyle(control).position === "absolute") continue;
        // Links of text follow the line of text; the 44 px are for buttons, switches and fields.
        if (control.tagName === "A" && !/flex|grid/.test(getComputedStyle(control).display)) continue;
        const target = control.closest("label") ?? control;
        const height = Math.max(reach(control), reach(target));
        if (height < 43.5) problems.push(`a touch target of ${Math.round(height)}px: ${(control.getAttribute("aria-label") ?? control.textContent ?? "").trim().slice(0, 40)}`);
      }
    }
    return [...new Set(problems)];
  }, phone);
}

export default async (journey: Journey) => {
  for (const viewport of WIDTHS) {
    const context = await journey.browser.newContext({
      viewport,
      colorScheme: "light",
      locale: "pt-BR",
      hasTouch: viewport.width < 640,
      isMobile: viewport.width < 640,
      ...(journey.state.storage ? { storageState: journey.state.storage } : {}),
    });
    await context.addInitScript(() => localStorage.setItem("sv.theme", "light"));
    const page = await context.newPage();
    for (const screen of SCREENS) {
      await journey.check(`${screen.name} at ${viewport.width} px: one gutter, equal heights, no sideways scroll`, async () => {
        await ready(page, screen);
        const problems = await measure(page, viewport.width < 640);
        expect(problems.length === 0, problems.join("; "));
      });
    }
    await context.close();
  }

  const still = await journey.browser.newContext({
    viewport: WIDTHS[1],
    colorScheme: "light",
    locale: "pt-BR",
    reducedMotion: "reduce",
    ...(journey.state.storage ? { storageState: journey.state.storage } : {}),
  });
  const page = await still.newPage();
  for (const screen of SCREENS) {
    await journey.check(`${screen.name} with reduced motion: nothing keeps running`, async () => {
      await ready(page, screen);
      const running = await page.evaluate(() =>
        document
          .getAnimations()
          .filter((animation) => animation.playState === "running")
          .map((animation) => (animation as CSSAnimation).animationName ?? (animation as CSSTransition).transitionProperty ?? "animation"),
      );
      expect(running.length === 0, `still running: ${running.join(", ")}`);
    });
  }
  await still.close();

  const moving = await journey.context("desktop");
  const walk = await moving.newPage();
  await journey.check("a change of module keeps the shell and swaps the content", async () => {
    await open(walk, "/");
    await walk.evaluate(() => {
      (document.querySelector("aside") as any).__kept = true;
      (document.querySelector("header") as any).__kept = true;
    });
    await walk.locator('aside nav a[href="/doctor"]').first().click();
    await walk.getByRole("heading", { level: 1, name: "Doctor" }).waitFor();
    const kept = await walk.evaluate(() => Boolean((document.querySelector("aside") as any).__kept && (document.querySelector("header") as any).__kept));
    expect(kept, "the sidebar or the top bar was mounted again");
    expect(await walk.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "the page scrolls sideways after the change");
  });
  await moving.close();
};
