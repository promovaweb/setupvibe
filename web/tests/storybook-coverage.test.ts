/**
 * TDD contract for Storybook coverage in SetupVibe (spec 0082, T002).
 *
 * Kept behind `SPECSFY_RED` until batch L3 (T007) delivers `.storybook/`,
 * `.specsfy/storybook.json`, the component stories and the package scripts.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";

const root = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

/** Recursively lists regular files under a directory, relative to the repository root. */
function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (entry.isFile()) acc.push(full.slice(root.length + 1));
  }
  return acc;
}

/** Detects whether a `.tsx` file exports at least one React component (not pure re-export index). */
function exportsReactComponent(path: string, source: string): boolean {
  if (basename(path) === "index.tsx") {
    const nonReexport = source
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//") && !line.startsWith("*") && !line.startsWith("/*"))
      .filter((line) => !/^export\s+(\*|\{[^}]*\})\s+from\s+/.test(line));
    if (nonReexport.length === 0) return false;
  }
  return (
    /export\s+(?:default\s+)?function\s+[A-Z][A-Za-z0-9_]*/.test(source) ||
    /export\s+const\s+[A-Z][A-Za-z0-9_]*\s*[=:]/.test(source)
  );
}

describe("Storybook coverage (SPEC-0082)", () => {
  // SPECSFY: SPEC-0082 AC-002 US-002 FR-002 FR-003
  test(".specsfy/storybook.json and .storybook config files point at web/src/components", () => {
    const configPath = join(root, ".specsfy/storybook.json");
    expect(existsSync(configPath), ".specsfy/storybook.json").toBe(true);
    const config = JSON.parse(readFileSync(configPath, "utf8")) as {
      componentsDir?: string;
      storybookDir?: string;
    };
    expect(config.componentsDir).toBe("web/src/components");
    expect(config.storybookDir).toBe(".storybook");
    expect(existsSync(join(root, ".storybook/main.ts")), ".storybook/main.ts").toBe(true);
    expect(existsSync(join(root, ".storybook/preview.tsx")), ".storybook/preview.tsx").toBe(true);
  });

  // SPECSFY: SPEC-0082 AC-002 AC-008 US-002 FR-002 FR-003 NFR-003
  test("every React component in web/src/components has a sibling .stories.tsx with export const Default", () => {
    const componentFiles = walkFiles(join(root, "web/src/components")).filter(
      (path) =>
        path.endsWith(".tsx") &&
        !path.endsWith(".stories.tsx") &&
        !path.endsWith(".test.tsx") &&
        exportsReactComponent(path, read(path)),
    );
    expect(componentFiles.length).toBeGreaterThan(0);

    const missing: string[] = [];
    const missingDefault: string[] = [];
    for (const file of componentFiles) {
      const name = basename(file, ".tsx");
      const story = join(dirname(file), `${name}.stories.tsx`);
      if (!existsSync(join(root, story))) {
        missing.push(story);
      } else if (!/export\s+const\s+Default\b/.test(read(story))) {
        missingDefault.push(story);
      }
    }
    expect(missing).toEqual([]);
    expect(missingDefault).toEqual([]);
  });

  // SPECSFY: SPEC-0082 AC-002 AC-008 US-002 FR-002 FR-003 NFR-003
  test("stories use fixtures only without fetch or http URLs", () => {
    const stories = walkFiles(join(root, "web/src/components")).filter((path) => path.endsWith(".stories.tsx"));
    expect(stories.length).toBeGreaterThan(0);

    const offenders: string[] = [];
    for (const story of stories) {
      const text = read(story);
      if (/\bfetch\s*\(/.test(text) || /\bhttps?:\/\//.test(text)) {
        offenders.push(story);
      }
    }
    expect(offenders).toEqual([]);
  });

  // SPECSFY: SPEC-0082 AC-003 US-002 FR-002 FR-003 FR-005 NFR-001
  test("package.json defines storybook scripts and builds outside web/dist and dist", () => {
    const pkg = JSON.parse(read("package.json")) as { scripts?: Record<string, string> };
    const scripts = pkg.scripts ?? {};
    expect(scripts.storybook, "scripts.storybook").toBeTruthy();
    expect(scripts["storybook:build"], "scripts.storybook:build").toBeTruthy();
    const buildCmd = scripts["storybook:build"] ?? "";
    expect(buildCmd).not.toContain("web/dist");
    expect(buildCmd).not.toMatch(/(?:^|\s)-o\s+dist(?:\/|\s|$)|--output-dir(?:=|\s+)dist(?:\/|\s|$)/);

    const gitignore = read(".gitignore");
    expect(gitignore).toMatch(/^storybook-static\/?$/m);
  });

  // SPECSFY: SPEC-0082 AC-008 US-002 FR-002 FR-003
  test("every component with a story has a recorded approval in .specsfy/storybook.json", () => {
    const config = JSON.parse(read(".specsfy/storybook.json")) as { components?: Record<string, { story?: string; approvedAt?: string; approvedBy?: string; revokedAt?: string }> };
    const components = config.components ?? {};
    const missing: string[] = [];
    for (const [file, entry] of Object.entries(components)) {
      if (!entry.story) continue;
      if (!entry.approvedAt || !entry.approvedBy || entry.revokedAt) missing.push(file);
    }
    expect(Object.keys(components).length).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });
});
