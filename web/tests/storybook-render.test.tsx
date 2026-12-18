/**
 * Render verification for every Storybook story in web/src/components (spec 0082, T007).
 *
 * Uses the shared happy-dom registration (`./dom.ts`) and `composeStories` from
 * `@storybook/react` to render each exported story with the global preview
 * annotations and verify that none throws or renders empty.
 */
import "./dom.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { composeStories, setProjectAnnotations, type Meta, type StoryObj } from "@storybook/react";
import preview from "../../.storybook/preview.tsx";
import { live } from "../src/lib/live.ts";

const { act, cleanup, render } = await import("@testing-library/react");

setProjectAnnotations(preview);

const root = join(import.meta.dir, "../..");
const componentsDir = join(root, "web/src/components");

function walkStories(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkStories(full, acc);
    else if (entry.isFile() && entry.name.endsWith(".stories.tsx")) acc.push(full);
  }
  return acc;
}

const storyFiles = walkStories(componentsDir).sort();

afterEach(() => {
  cleanup();
  live.disconnect();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // storage unavailable
  }
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("data-palette");
});

// SPECSFY: SPEC-0082 AC-002 US-002 FR-003 NFR-003
describe("Storybook stories render cleanly (SPEC-0082)", () => {
  test("discovers all component story files", () => {
    expect(storyFiles.length).toBeGreaterThanOrEqual(45);
  });

  for (const file of storyFiles) {
    const rel = file.slice(root.length + 1);
    test(rel, async () => {
      const mod = (await import(pathToFileURL(file).href)) as {
        default: Meta<Record<string, unknown>>;
        [key: string]: StoryObj | Meta<Record<string, unknown>>;
      };
      const composed = composeStories(mod);
      const names = Object.keys(composed);
      expect(names.length).toBeGreaterThan(0);

      for (const name of names) {
        const Story = composed[name]!;
        const { container } = render(<Story />);
        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 15));
        });
        const html = container.innerHTML.trim();
        expect(html.length, `${rel}#${name} rendered empty`).toBeGreaterThan(0);
        // Ensure there is visible markup inside the preview wrapper.
        const wrapper = container.firstElementChild;
        const inner = wrapper ? wrapper.innerHTML.trim() : html;
        expect(inner.length, `${rel}#${name} rendered empty inside wrapper`).toBeGreaterThan(0);
        cleanup();
      }
    });
  }
});
