/** Documentação do Painel no Tailscale (spec 0054): manuais pt e en das quatro edições, guia, glossário e OpenAPI. */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "../..");
const read = (path: string) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : "");
const EDITIONS = ["linux", "server", "omarchy", "remote"];

describe("documentação do Painel", () => {
  // SPECSFY: SPEC-0054 AC-014 US-003 FR-004 FR-006
  test("AC-014 manuais, guia e OpenAPI descrevem o Painel", () => {
    for (const ed of EDITIONS) {
      for (const lang of ["", "en/"]) {
        const cli = read(`${ed}/docs/${lang}cli.md`);
        for (const cmd of ["tailscale panel status", "tailscale panel on", "tailscale panel off", "--replace"]) expect(cli, `${ed} ${lang}cli ${cmd}`).toContain(cmd);
        expect(read(`${ed}/docs/${lang}mcp.md`), `${ed} ${lang}mcp`).toContain("panel_on");
        expect(read(`${ed}/docs/${lang}tui.md`), `${ed} ${lang}tui`).toMatch(lang ? /\*\*Panel\*\*/ : /\*\*Painel\*\*/);
      }
    }
    expect(read("docs/user/07-servidor-e-seguranca.md")).toContain("tailscale panel on");
    const guide = read("docs/user/12-servico-web-api-e-mcp.md");
    expect(guide).toContain("GET /api/v1/tailscale/panel");
    expect(guide).toContain("/tailscale/panel");
    expect(read("docs/user/11-problemas-e-glossario.md")).toMatch(/Painel/);
    expect(read("shared/service/api/openapi.ts")).toContain("GET /api/v1/tailscale/panel");
  });
});
