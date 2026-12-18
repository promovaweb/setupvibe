/**
 * Render tests for every Specsfy mockup route and variant (spec 0082, T008).
 *
 * Calls each route's data function for `default`, `empty` and `error` and mounts
 * its Inertia page in happy-dom with a simulated `usePage`, failing if any throws
 * or renders empty output.
 */
import "./dom.ts";
import { afterEach, describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ComponentType } from "react";
import { createSharedProps } from "../../mockup/shared.ts";
import { live } from "../src/lib/live.ts";

let currentProps: Record<string, unknown> = {};

void mock.module("@inertiajs/react", () => ({
  usePage: () => ({ props: currentProps }),
  createInertiaApp: async () => undefined,
}));

const { cleanup, render, waitFor } = await import("@testing-library/react");

interface MockupRoute {
  path: string;
  page: string;
  data: string;
  variants: string[];
  spec?: string;
}

interface MockupRoutesFile {
  schema: string;
  seed?: number;
  routes: MockupRoute[];
}

const root = join(import.meta.dir, "../..");
const routesFile = JSON.parse(readFileSync(join(root, "mockup/routes.json"), "utf8")) as MockupRoutesFile;
const seed = routesFile.seed ?? 20261206;

afterEach(() => {
  cleanup();
  live.disconnect();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // ignore storage errors
  }
});

describe("Mockup render (SPEC-0082)", () => {
  // SPECSFY: SPEC-0082 AC-005 US-003 FR-004 NFR-002 NFR-003
  for (const route of routesFile.routes) {
    for (const variant of route.variants) {
      test(`renders ${route.path} (${route.page}) in variant "${variant}"`, async () => {
        const [modName, fnName] = route.data.split(".");
        expect(modName && fnName, `data key ${route.data}`).toBeTruthy();

        const dataModule = (await import(join(root, "mockup/data", `${modName}.ts`))) as Record<
          string,
          (v: string, ctx: { seed: number; variant: string; params: Record<string, string>; query: Record<string, string> }) => Record<string, unknown>
        >;
        const dataFn = dataModule[fnName!];
        expect(typeof dataFn, `${route.data} export`).toBe("function");

        const shared = createSharedProps({}, seed);
        const pageData = dataFn!(variant, { seed, variant, params: {}, query: {} });
        currentProps = { ...shared, ...pageData };

        const pageModule = (await import(join(root, "resources/js/pages", `${route.page}.tsx`))) as {
          default: ComponentType;
        };
        const PageComponent = pageModule.default;
        expect(typeof PageComponent, `page ${route.page}`).toBe("function");

        const { container } = render(<PageComponent />);

        await waitFor(
          () => {
            const text = container.textContent?.trim() ?? "";
            expect(text.length).toBeGreaterThan(0);
          },
          { timeout: 3000 },
        );
      });
    }
  }
});
