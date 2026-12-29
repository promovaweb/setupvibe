/**
 * Manuais e ajuda embutida do módulo Máquinas (spec 0118, AC-041 e AC-045).
 *
 * Confere, nas quatro edições com o módulo (Remote, Server, Linux e Omarchy)
 * e nos dois idiomas, que os manuais descrevem os commands, as tools e a
 * tela; que o conceito explica a lista, a regra de juntar origens, a
 * identidade SSH e a chave de uso único do Tailscale; que a identidade
 * trocada é explicada sem ensinar a desligar a verificação; que o
 * `--skill` da Server traz os commands nos dois idiomas; e que o `--help`
 * de cada command novo tem descrição, exemplos e códigos de saída.
 *
 * O binário roda só com `--skill` e `--opencli`, numa pasta de dados
 * temporária: nenhum caso abre SSH, chama o Tailscale ou lê `~/.setupvibe`.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DocsLanguage, EditionId } from "../core/app/edition.ts";
import { measureEdition } from "../docs/coverage.ts";
import { docFolder } from "../docs/folders.ts";

const repo = join(import.meta.dir, "..", "..");
const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const LANGUAGES: DocsLanguage[] = ["pt-BR", "en"];
const read = (file: string) => readFileSync(join(repo, file), "utf8");
const home = mkdtempSync(join(tmpdir(), "sv-machines-docs-"));
afterAll(() => rmSync(home, { recursive: true, force: true }));

const COMMANDS = [
  "machines", "machines list", "machines show", "machines add", "machines edit", "machines remove", "machines import", "machines trust", "machines status",
  "machines keys", "machines keys list", "machines keys create", "machines keys install", "machines keys remove",
  "machines tailscale", "machines tailscale install", "machines tailscale use-address",
];
const TOOLS = ["machines", "machines_action"];

function hasCommand(markdown: string, path: string): boolean {
  return markdown.split("\n").some((line) => line.trimEnd() === "### `{{bin}} " + path + "`" || line.trimEnd() === "### `" + path + "`");
}

/** Runs the source binary with a throwaway data folder and returns stdout. */
function run(args: string[], lang: string): string {
  const result = Bun.spawnSync([process.execPath, join(repo, "main.ts"), ...args], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, SETUPVIBE_HOME: home, NO_COLOR: "1", LANG: lang, LC_ALL: lang },
  });
  if (result.exitCode !== 0) throw new Error(`setupvibe ${args.join(" ")} falhou: ${result.stderr.toString()}`);
  return result.stdout.toString();
}

describe("SPEC-0118 AC-041: manuais nas quatro edições", () => {
  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-041
  test("cli.md, mcp.md e tui.md descrevem os commands, as tools, a tela e as teclas nas quatro edições", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const folder = docFolder(id, language);
        const cli = read(`${folder}/cli.md`);
        for (const path of COMMANDS) if (!hasCommand(cli, path)) missing.push(`${folder}/cli.md: ${path}`);
        const mcp = read(`${folder}/mcp.md`);
        for (const tool of TOOLS) if (!mcp.includes("### Tool `" + tool + "`")) missing.push(`${folder}/mcp.md: ${tool}`);
        const tui = read(`${folder}/tui.md`);
        if (!tui.includes("--tab machines")) missing.push(`${folder}/tui.md: --tab machines`);
        for (const key of ["`n`", "`i`", "`R`", "`c`", "`t`", "`w`", "`k`", "`X`"]) if (!tui.includes(key)) missing.push(`${folder}/tui.md: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-041
  test("o conceito explica a lista, a regra de juntar origens, a identidade SSH e a chave de uso único", () => {
    const pages: Array<[string, RegExp[]]> = [
      ["docs/conceitos/maquinas.md", [/service\.db/, /ssh-config/, /proxmox/, /swarm/, /ansible/, /impressão digital/, /known_hosts/, /uso único/, /não guarda senha/, /firewall/]],
      ["docs/en/concepts/machines.md", [/service\.db/, /ssh-config/, /proxmox/, /swarm/, /ansible/, /fingerprint/, /known_hosts/, /single use/, /never stores a password/, /firewall/]],
    ];
    for (const [file, patterns] of pages) {
      expect(existsSync(join(repo, file)), file).toBe(true);
      const text = read(file);
      expect(patterns.filter((p) => !p.test(text)).map(String), file).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-041
  test("identidade trocada é explicada sem ensinar a desligar a verificação de host", () => {
    const files = [
      "docs/conceitos/maquinas.md", "docs/en/concepts/machines.md",
      ...EDITIONS.flatMap((id) => LANGUAGES.map((language) => `${docFolder(id, language)}/troubleshooting.md`)),
    ];
    for (const file of files) {
      const text = read(file);
      expect(/ssh-keygen -R/.test(text), `${file}: ssh-keygen -R`).toBe(true);
      expect(/machines trust/.test(text), `${file}: machines trust`).toBe(true);
      expect(/StrictHostKeyChecking=(no|accept-new)|UserKnownHostsFile=\/dev\/null/.test(text), `${file}: sem desligar a verificação`).toBe(false);
    }
  });
});

describe("SPEC-0118 AC-045: ajuda embutida e cobertura", () => {
  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-045
  test("setupvibe server --skill traz os commands de machines em português e inglês", () => {
    for (const [lang, word] of [["pt_BR.UTF-8", "Finalidade"], ["en_US.UTF-8", "Syntax"]] as const) {
      const text = run(["server", "--skill", "cli"], lang);
      for (const path of COMMANDS) expect(text.includes("`setupvibe server " + path + "`"), `${lang}: ${path}`).toBe(true);
      expect(text.includes("machines tailscale install"), lang).toBe(true);
      expect(text.length > 1000 && (word === "Syntax" ? /#### Syntax/.test(text) : /#### Sintaxe/.test(text)), lang).toBe(true);
    }
  });

  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-045
  test("docs:coverage não acusa command, opção, tool nem tecla de machines nas quatro edições", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        for (const item of measureEdition(id, language).missing) {
          if (/^machines\b|^machines_action|tui\.initialTab: machines/.test(item.item)) missing.push(`${id} ${language} ${item.kind} ${item.item}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-045
  test("cada command novo tem descrição, exemplo e códigos de saída no --help", () => {
    interface Node { name: string; description?: string; examples?: string[]; exitCodes?: unknown[]; commands?: Node[] }
    const tree = JSON.parse(run(["server", "--opencli"], "en_US.UTF-8")) as { command: Node };
    const machines = tree.command.commands?.find((c) => c.name === "machines");
    expect(machines).toBeDefined();
    const gaps: string[] = [];
    const walk = (node: Node, path: string) => {
      for (const child of node.commands ?? []) {
        const full = `${path} ${child.name}`;
        if (!child.description) gaps.push(`${full}: description`);
        if (!child.exitCodes?.length) gaps.push(`${full}: exit codes`);
        if (!child.commands?.length && !child.examples?.length) gaps.push(`${full}: examples`);
        walk(child, full);
      }
    };
    walk(machines!, "machines");
    expect(gaps).toEqual([]);
  });
});
