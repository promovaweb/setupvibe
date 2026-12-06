/**
 * The two walks shared by the 0033 and 0034 journeys: the accessibility
 * probe with the keyboard, and the captures at the two reference widths in
 * the light and the dark theme.
 */
import { capture, expect, open, probe, type Journey } from "./harness.ts";
import type { Screen } from "./screens.ts";

async function ready(page: import("playwright").Page, screen: Screen): Promise<void> {
  await open(page, screen.path);
  await page.getByRole(screen.ready.role, { name: screen.ready.name }).first().waitFor();
  await page.waitForLoadState("networkidle").catch(() => {});
}

export async function accessibility(journey: Journey, screens: readonly Screen[]): Promise<void> {
  for (const viewport of ["desktop", "phone"] as const) {
    const context = await journey.context(viewport);
    const page = await context.newPage();
    for (const screen of screens) {
      await journey.check(`${screen.name} at ${viewport}: structure, names, labels and no sideways scroll`, async () => {
        await ready(page, screen);
        const problems = await probe(page);
        expect(problems.length === 0, problems.join("; "));
      });
    }
    if (viewport === "desktop") {
      for (const screen of screens) {
        await journey.check(`${screen.name}: the keyboard reaches the content with a visible focus`, async () => {
          await ready(page, screen);
          const seen = new Set<string>();
          let inMain = false;
          for (let step = 0; step < 60 && !inMain; step += 1) {
            await page.keyboard.press("Tab");
            const focus = await page.evaluate(() => {
              const element = document.activeElement as HTMLElement | null;
              if (!element || element === document.body) return undefined;
              const style = getComputedStyle(element);
              const ring = style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
              return { key: element.outerHTML.slice(0, 80), ring, inMain: !!element.closest("main") };
            });
            if (!focus) continue;
            expect(focus.ring, `no focus ring on ${focus.key}`);
            seen.add(focus.key);
            inMain = focus.inMain;
          }
          expect(seen.size > 2, "the keyboard reached fewer than three controls");
          expect(inMain, "sixty tabs did not reach the content");
        });
      }
    }
    await context.close();
  }
}

export async function captures(journey: Journey, screens: readonly Screen[]): Promise<void> {
  for (const viewport of ["desktop", "phone"] as const) {
    for (const theme of ["light", "dark"] as const) {
      const context = await journey.context(viewport, theme);
      const page = await context.newPage();
      for (const screen of screens) {
        await journey.check(`capture ${screen.name} ${viewport} ${theme}`, async () => {
          await ready(page, screen);
          expect((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, "the theme was not applied");
          await capture(page, `${screen.name}-${viewport}-${theme}`);
        });
      }
      await context.close();
    }
  }
}
