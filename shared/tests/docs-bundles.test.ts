/**
 * Documentation and captures of the install bundles (spec 0051): the
 * command in every edition manual and in the command references, the tools
 * in the MCP manuals, the view in the TUI manuals, the table of the bundles
 * in the user guide, "pacote" in the glossary, 100% coverage and the
 * captures of the TUI and the web.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isComplete, measureCoverage } from "../docs/coverage";
import { BUNDLES } from "../bundles";

const root = join(import.meta.dir, "../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const MANUALS = ["linux/docs", "server/docs", "omarchy/docs", "remote/docs", "platforms/macos/docs"];

describe("documentation", () => {
  // SPECSFY: SPEC-0051 AC-021 US-003 FR-008 NFR-003
  test("AC-021: manuals, references, guide and glossary cover the bundles at 100%", () => {
    for (const dir of MANUALS) {
      for (const lang of ["", "en/"]) {
        const cli = read(`${dir}/${lang}cli.md`);
        for (const word of ["bundle list", "bundle show", "bundle install", "--exclude"]) expect(cli, `${dir}/${lang}cli.md`).toContain(word);
        expect(read(`${dir}/${lang}tui.md`), `${dir}/${lang}tui.md`).toMatch(/Pacotes|Bundles/);
        const mcp = read(`${dir}/${lang}mcp.md`);
        for (const tool of ["bundles", "bundle_install"]) expect(mcp, `${dir}/${lang}mcp.md`).toContain(tool);
      }
    }
    for (const file of ["docs/comandos.md", "docs/en/commands.md"]) expect(read(file), file).toContain("bundle install");
    const guide = read("docs/user/03-itens-e-versoes.md");
    for (const bundle of BUNDLES.bundles) expect(guide, bundle.id).toContain(`\`${bundle.id}\``);
    expect(read("docs/user/11-problemas-e-glossario.md")).toMatch(/\*\*Pacote\*\*|^\| Pacote /m);
    for (const edition of ["linux", "server", "omarchy", "remote", "macos"] as const) {
      for (const language of ["pt-BR", "en"] as const) {
        const reports = measureCoverage({ editions: [edition], languages: [language] });
        expect(isComplete(reports), `${edition} ${language}: ${reports.flatMap((r) => r.missing).slice(0, 5).map((m) => JSON.stringify(m)).join("; ")}`).toBe(true);
      }
    }
  }, 30000);
});

describe("captures", () => {
  // SPECSFY: SPEC-0051 AC-027 FR-008 NFR-002 US-001
  test("AC-027: the TUI and the web captures show the Bundles view", () => {
    expect(existsSync(join(root, "docs/images/web/inventario-pacotes.png"))).toBe(true);
    expect(existsSync(join(root, "docs/images/web/inventario-pacote.png"))).toBe(true);
    const tui = JSON.parse(read("docs/images/tui/manifest.json")) as unknown;
    expect(JSON.stringify(tui)).toContain("inventario-pacotes");
    expect(existsSync(join(root, "docs/images/tui/linux-inventario-pacotes.png"))).toBe(true);
    expect(read("docs/user/03-itens-e-versoes.md")).toContain("inventario-pacotes.png");
  });
});
