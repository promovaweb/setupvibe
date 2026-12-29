/**
 * Manuais da credencial única do Tailscale (spec 0117, AC-031).
 *
 * Confere, nas quatro edições com o módulo (Remote, Server, Linux e Omarchy)
 * e nos dois idiomas, que `cli.md`, `mcp.md` e `tui.md` trazem os commands,
 * as tools, as visões e as teclas novas; que a página de conceito explica o
 * cliente OAuth, o token de API, a etiqueta e as duas formas de entrar; e que
 * a cobertura medida pelo `docs:coverage` não acusa nada do módulo.
 *
 * Só lê arquivos e mede a documentação: nenhum caso chama o Tailscale, o
 * cliente local ou a rede.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { DocsLanguage, EditionId } from "../core/app/edition.ts";
import { docFolder } from "../docs/folders.ts";
import { measureEdition } from "../docs/coverage.ts";

const repo = join(import.meta.dir, "..", "..");
const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const LANGUAGES: DocsLanguage[] = ["pt-BR", "en"];
const read = (file: string) => readFileSync(join(repo, file), "utf8");

/** Command paths added by the spec, in the order of the registry. */
const COMMANDS = [
  "tailscale credential", "tailscale credential show", "tailscale credential connect", "tailscale credential remove",
  "tailscale network", "tailscale network prepare", "tailscale enroll", "tailscale key", "tailscale key create",
  "tailscale devices", "tailscale device", "tailscale device show", "tailscale device approve", "tailscale device expiry", "tailscale device remove",
];
const TOOLS = ["tailscale_network", "tailscale_network_action"];

/** A `###` heading of a command, in the long (`{{bin}}`) or the short form. */
function hasCommand(markdown: string, path: string): boolean {
  return markdown.split("\n").some((line) => line.trimEnd() === "### `{{bin}} " + path + "`" || line.trimEnd() === "### `" + path + "`");
}

const VIEWS: Record<DocsLanguage, [string, string]> = { "pt-BR": ["Credencial", "Rede"], en: ["Credential", "Network"] };

describe("SPEC-0117 AC-031: manuais nas quatro edições", () => {
  // SPECSFY: SPEC-0117 US-007 FR-014 NFR-005 AC-031
  test("cli.md traz cada command novo, com o caminho completo, nas quatro edições e nos dois idiomas", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const file = `${docFolder(id, language)}/cli.md`;
        const markdown = read(file);
        for (const path of COMMANDS) if (!hasCommand(markdown, path)) missing.push(`${file}: ${path}`);
        if (!/--reveal/.test(markdown) || !/tag:setupvibe/.test(markdown)) missing.push(`${file}: --reveal e tag:setupvibe`);
      }
    }
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0117 US-007 FR-014 NFR-005 AC-031
  test("mcp.md traz as duas tools e diz o que elas não fazem; tui.md traz as visões e as teclas", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const folder = docFolder(id, language);
        const mcp = read(`${folder}/mcp.md`);
        for (const tool of TOOLS) if (!mcp.includes("### Tool `" + tool + "`")) missing.push(`${folder}/mcp.md: ${tool}`);
        if (!mcp.includes("`tailscale_network`") || !/credential connect/.test(mcp)) missing.push(`${folder}/mcp.md: recusas`);
        const tui = read(`${folder}/tui.md`);
        const [credential, network] = VIEWS[language];
        if (!tui.includes(`**${credential}**`) || !tui.includes(`**${network}**`)) missing.push(`${folder}/tui.md: visões`);
        for (const key of ["`C`", "`X`", "`A`", "`V`", "`N`"]) if (!tui.includes(key)) missing.push(`${folder}/tui.md: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0117 US-007 FR-014 NFR-005 AC-031
  test("a página de conceito explica o cliente OAuth, o token de API, a etiqueta e as duas formas de entrar", () => {
    const pages: Array<[string, RegExp[]]> = [
      ["docs/conceitos/tailscale-credencial.md", [/cliente OAuth/, /escopo `all`/, /token de API/, /90 dias/, /tag:setupvibe/, /tailscale login/, /tailscale enroll/, /uso único/, /revog/i, /trust-credentials/]],
      ["docs/en/concepts/tailscale-credential.md", [/OAuth client/, /`all` scope/, /API token/, /90 days/, /tag:setupvibe/, /tailscale login/, /tailscale enroll/, /single use/, /revok/i, /trust-credentials/]],
    ];
    for (const [file, patterns] of pages) {
      expect(existsSync(join(repo, file)), file).toBe(true);
      const text = read(file);
      expect(patterns.filter((p) => !p.test(text)).map(String), file).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0117 US-007 FR-014 NFR-005 AC-031
  test("docs:coverage não acusa command, tool nem tecla do Tailscale nas quatro edições", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const report = measureEdition(id, language);
        for (const item of report.missing) {
          if (/^tailscale (credential|network|enroll|key|devices|device)\b|tailscale_network/.test(item.item)) missing.push(`${id} ${language} ${item.kind} ${item.item}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
