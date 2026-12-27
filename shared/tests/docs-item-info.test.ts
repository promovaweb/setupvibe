/**
 * Documentation and captures of the item sheet (spec 0052): `show` in every
 * edition manual and in the command references, the `item` tool in the MCP
 * manuals, the new data of the item screen in the TUI manuals, the route in
 * the user guide, the capture of the drawer and 100% coverage.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isComplete, measureCoverage } from "../docs/coverage";

const root = join(import.meta.dir, "../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const MANUALS = ["linux/docs", "server/docs", "omarchy/docs", "remote/docs", "platforms/macos/docs"];

describe("documentation", () => {
  // SPECSFY: SPEC-0052 AC-020 US-002 FR-007 NFR-002
  test("AC-020: manuals, references, guide and captures cover the item sheet at 100%", () => {
    for (const dir of MANUALS) {
      for (const lang of ["", "en/"]) {
        const cli = read(`${dir}/${lang}cli.md`);
        expect(cli, `${dir}/${lang}cli.md`).toMatch(/### `(?:\{\{bin\}\} )?show`/);
        const mcp = read(`${dir}/${lang}mcp.md`);
        expect(mcp, `${dir}/${lang}mcp.md`).toMatch(/### Tool `item`/);
        const tui = read(`${dir}/${lang}tui.md`);
        expect(tui, `${dir}/${lang}tui.md`).toMatch(lang ? /Required by/ : /Usado por/);
      }
    }
    for (const file of ["docs/comandos.md", "docs/en/commands.md"]) expect(read(file), file).toContain("[`show`](#show)");
    expect(read("docs/user/12-servico-web-api-e-mcp.md")).toContain("/api/v1/inventory/:id");
    expect(read("docs/user/03-itens-e-versoes.md")).toContain("inventario-drawer.png");
    expect(existsSync(join(root, "docs/images/web/inventario-drawer.png"))).toBe(true);
    for (const edition of ["linux", "server", "omarchy", "remote", "macos"] as const) {
      for (const language of ["pt-BR", "en"] as const) {
        const reports = measureCoverage({ editions: [edition], languages: [language] });
        expect(isComplete(reports), `${edition} ${language}: ${reports.flatMap((r) => r.missing).slice(0, 5).map((m) => JSON.stringify(m)).join("; ")}`).toBe(true);
      }
    }
  }, 30000);
});
