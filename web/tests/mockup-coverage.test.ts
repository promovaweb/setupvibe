/**
 * TDD contract for the Specsfy mockup of SetupVibe web screens (spec 0082, T003/T008).
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "../..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

interface MockupRoute {
  path: string;
  page: string;
  data: string;
  variants?: string[];
  spec?: string;
}

interface MockupRoutesFile {
  schema?: string;
  routes?: MockupRoute[];
}

interface ServersFile {
  servers?: Record<string, { command?: string; port?: number }>;
}

const CORE_SCREENS = ["setup", "login", "dashboard", "settings", "api"] as const;

function kebab(name: string): string {
  return name
    .split("/")
    .map((part) => part.replace(/([a-z0-9])([A-Z])/gu, "$1-$2").toLowerCase())
    .join("/");
}

/** Resolves an Inertia page name under `resources/js/pages/` using Specsfy's lookup order. */
function resolvePageFile(page: string): string | null {
  for (const candidate of [page, page.toLowerCase(), kebab(page)]) {
    for (const ext of ["tsx", "jsx"]) {
      const rel = `resources/js/pages/${candidate}.${ext}`;
      if (existsSync(join(root, rel))) return rel;
    }
  }
  return null;
}

function readRoutes(): MockupRoutesFile {
  const file = join(root, "mockup/routes.json");
  expect(existsSync(file), "mockup/routes.json").toBe(true);
  return JSON.parse(readFileSync(file, "utf8")) as MockupRoutesFile;
}

function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (entry.isFile()) acc.push(full.slice(root.length + 1));
  }
  return acc;
}

describe("Mockup coverage (SPEC-0082)", () => {
  // SPECSFY: SPEC-0082 AC-004 US-003 FR-004 NFR-002
  test("mockup/routes.json defines one route per web screen including every module in web/src/modules", () => {
    const data = readRoutes();
    expect(data.schema).toBe("specsfy.mockup/1");
    const routes = data.routes ?? [];
    expect(routes.length).toBeGreaterThan(0);

    const moduleFolders = readdirSync(join(root, "web/src/modules"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(moduleFolders.length).toBeGreaterThan(0);

    const expectedScreens = [...CORE_SCREENS, ...moduleFolders];
    const missing = expectedScreens.filter((screen) => {
      const pattern = new RegExp(`(^|/)${screen}(/|$)`, "i");
      return !routes.some((route) => pattern.test(route.path) || pattern.test(kebab(route.page)));
    });
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0082 AC-005 US-003 FR-004 NFR-002
  test("every route declares default, empty and error variants and spec 0082", () => {
    const routes = readRoutes().routes ?? [];
    expect(routes.length).toBeGreaterThan(0);

    for (const route of routes) {
      const variants = route.variants ?? [];
      expect(variants, `${route.path} variants`).toContain("default");
      expect(variants, `${route.path} variants`).toContain("empty");
      expect(variants, `${route.path} variants`).toContain("error");
      expect(route.spec, `${route.path} spec`).toBe("0082");
    }
  });

  // SPECSFY: SPEC-0082 AC-004 AC-010 US-003 FR-004 NFR-002 NFR-003
  test("every route page exists in resources/js/pages and imports a real component from web/src", () => {
    const routes = readRoutes().routes ?? [];
    expect(routes.length).toBeGreaterThan(0);

    for (const route of routes) {
      const file = resolvePageFile(route.page);
      expect(file, `page file for ${route.page}`).not.toBeNull();
      const source = read(file!);
      expect(source, `${file} imports from web/src/`).toMatch(/from\s+["'][^"']*web\/src\/[^"']+["']/);
    }
  });

  // SPECSFY: SPEC-0082 AC-004 AC-005 US-003 FR-004 NFR-003
  test("mockup data modules exist in mockup/data and use no fetch or http URLs", () => {
    const routes = readRoutes().routes ?? [];
    expect(routes.length).toBeGreaterThan(0);

    for (const route of routes) {
      const [mod] = (route.data ?? "").split(".");
      expect(mod, `data module for ${route.path}`).toBeTruthy();
      const candidates = [`mockup/data/${mod}.ts`, `mockup/data/${mod}.tsx`, `mockup/data/${mod}.js`];
      expect(
        candidates.some((rel) => existsSync(join(root, rel))),
        `mockup/data/${mod}.ts`,
      ).toBe(true);
    }

    const dataFiles = walkFiles(join(root, "mockup/data")).filter((path) => /\.(tsx?|jsx?|mjs)$/.test(path));
    expect(dataFiles.length).toBeGreaterThan(0);
    const offenders = dataFiles.filter((file) => {
      const text = read(file);
      return /\bfetch\s*\(/.test(text) || /\bhttps?:\/\//.test(text);
    });
    expect(offenders).toEqual([]);
  });

  // SPECSFY: SPEC-0082 AC-009 US-003 FR-005 FR-006
  test(".specsfy/servers.json declares the mockup server with a command", () => {
    const file = join(root, ".specsfy/servers.json");
    expect(existsSync(file), ".specsfy/servers.json").toBe(true);
    const config = JSON.parse(readFileSync(file, "utf8")) as ServersFile;
    expect(config.servers?.mockup?.command?.trim(), "servers.mockup.command").toBeTruthy();
  });

  // SPECSFY: SPEC-0082 AC-009 AC-010 US-003 FR-005 FR-006
  test(".specsfy/servers.json declares the storybook server with a command", () => {
    const file = join(root, ".specsfy/servers.json");
    expect(existsSync(file), ".specsfy/servers.json").toBe(true);
    const config = JSON.parse(readFileSync(file, "utf8")) as ServersFile;
    expect(config.servers?.storybook?.command?.trim(), "servers.storybook.command").toBeTruthy();
  });

  // SPECSFY: SPEC-0082 AC-010 US-003 FR-005 FR-006 NFR-001
  test("the mockup approval is recorded and the development docs describe Storybook and the mockup", () => {
    const project = JSON.parse(read(".specsfy/project.json")) as { mockup?: { approvedAt?: string | null } };
    expect(project.mockup?.approvedAt, "mockup.approvedAt").toBeTruthy();
    for (const doc of ["V2.md", "CONTRIBUTING.md"]) {
      const text = read(doc);
      for (const needle of ["specsfy serve", "specsfy mockup check", "specsfy storybook scan", "storybook:build"]) {
        expect(text.includes(needle), `${doc} cites ${needle}`).toBe(true);
      }
    }
  });
});
