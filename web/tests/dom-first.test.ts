/**
 * React DOM keeps the `window` it finds when it loads. The CI runs every test
 * file in one process, in the order of the disk: a file that loads React
 * before `dom.ts` leaves the fields of every later file deaf to typing.
 */
import { expect, test } from "bun:test";
import { join } from "node:path";

const root = join(import.meta.dir, "../..");
const IMPORT = /^import\s(?!type\b)(?:[^"';]*?from\s*)?["']([^"']+)["']/gm;
/** Brings the DOM with it. */
const DOM = /(^|\/)(dom\.ts|harness\.tsx)$/;
/** Loads React DOM, directly or through a screen. */
const REACT = /^(react-dom|@testing-library\/|@radix-ui\/|motion|wouter|input-otp)|\.tsx$/;

/** First import of `source` that loads React DOM while the DOM is not there yet. */
const early = (source: string): string | undefined => {
  for (const [, path] of source.matchAll(IMPORT)) {
    if (DOM.test(path!)) return undefined;
    if (REACT.test(path!)) return path;
  }
  return undefined;
};

test("the check sees React before the DOM, and accepts the other order", () => {
  expect(early('import { cleanup } from "@testing-library/react";\nimport { mount } from "./harness.tsx";')).toBe("@testing-library/react");
  expect(early('import {\n  mount,\n} from "../harness.tsx";\nimport { cleanup } from "@testing-library/react";')).toBeUndefined();
  expect(early('import type { Root } from "react-dom/client";\nimport "./dom.ts";')).toBeUndefined();
});

test("every test file loads the DOM before React", async () => {
  const wrong: string[] = [];
  for await (const file of new Bun.Glob("{web,shared}/tests/**/*.{ts,tsx}").scan(root)) {
    const found = early(await Bun.file(join(root, file)).text());
    if (found) wrong.push(`${file}: ${found}`);
  }
  expect(wrong).toEqual([]);
});
