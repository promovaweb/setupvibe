/**
 * Web addresses of chapter 12 against the code of the web.
 *
 * Every page the web answers is read from the source, never from a list
 * written by hand: the `Route` paths of `web/src/app/App.tsx` (the module
 * routes included) and every view of a module with a submenu, from
 * the `VIEWS` table of `web/src/app/modules.ts`, read as text so the root
 * typecheck does not pull the web code. Each address must appear in
 * `docs/user/12-servico-web-api-e-mcp.md` in backticks, alone or followed by
 * a query (`?`) or an anchor (`#`). A page or a view added to the web without
 * a line in the chapter fails here. Routes with an id (`/inventory/:id`) are
 * left out: they are documented as the old address of the item drawer.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..", "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

/** Page addresses of App.tsx: `path="/x"` and the `["/x", …]` module routes, without `/:view?`. */
export function appPages(source: string): string[] {
  const found = [...source.matchAll(/path="(\/[^"]*)"/g), ...source.matchAll(/\["(\/[a-z][^"]*)",/g)].map((m) => m[1]!);
  return [...new Set(found.map((p) => p.replace(/\/:view\?$/, "")).filter((p) => !p.includes(":")))];
}

/** Every view of the `VIEWS` table: `key: [["", …], ["view", …]]`, with `tailscale-manager` under `/tailscale`. */
export function viewPages(source: string): string[] {
  const table = source.slice(source.indexOf("const VIEWS"), source.indexOf("};", source.indexOf("const VIEWS")));
  const out: string[] = [];
  for (const line of table.matchAll(/^\s*"?([a-z-]+)"?:\s*\[((?:[^\[\]]|\[[^\]]*\])*)\],?/gm)) {
    const base = `/${line[1]!.replace(/-manager$/, "")}`;
    for (const view of line[2]!.matchAll(/\["([a-z-]*)", "/g)) out.push(view[1] ? `${base}/${view[1]}` : base);
  }
  return out;
}

/** Addresses absent from a text: each one must appear as `` `/x` ``, `` `/x?…` `` or `` `/x#…` ``. */
export function missingPages(text: string, pages: readonly string[]): string[] {
  return pages.filter((page) => page !== "/" && !new RegExp("`" + page.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[`?#]").test(text));
}

describe("endereços da web no capítulo 12", () => {
  test("toda página e toda visão da web aparecem no capítulo 12", () => {
    const pages = [...new Set([...appPages(read("web/src/app/App.tsx")), ...viewPages(read("web/src/app/modules.ts"))])];
    expect(pages).toContain("/api-docs");
    expect(pages).toContain("/migrate");
    expect(pages).toContain("/tailscale/funnel");
    expect(pages.length).toBeGreaterThan(25);
    expect(missingPages(read("docs/user/12-servico-web-api-e-mcp.md"), pages)).toEqual([]);
  });

  test("o detector acusa a página que falta e aceita query e âncora", () => {
    expect(missingPages("abra `/inventory?status=all` e `/settings#edicao`", ["/inventory", "/settings", "/logs"])).toEqual(["/logs"]);
    expect(appPages(`<Route path="/settings/:view?" />\n["/inventory/:id", X],\n["/doctor", Y],`)).toEqual(["/settings", "/doctor"]);
  });
});
