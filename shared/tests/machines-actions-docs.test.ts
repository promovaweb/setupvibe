/**
 * Manuais, conceito, ajuda embutida e OpenAPI das ações das Máquinas
 * (spec 0119, AC-031 e AC-034).
 *
 * Confere, nas quatro edições com o módulo (Remote, Server, Linux e Omarchy)
 * e nos dois idiomas, que `cli.md`, `mcp.md` e `tui.md` documentam os sete
 * commands novos, as atualizações de `machines` e `machines_action`, o código
 * parcial (10) e as teclas `s x U B I G h`; que cada command tem exemplo com
 * `--dry-run` ou sem `--yes`; que as páginas de conceito e o capítulo 12
 * explicam as regras de segurança, as rotas e as telas novas; que `--skill`,
 * `--opencli` e `docs:coverage` cobrem os sete commands; e que o OpenAPI traz
 * as rotas do histórico.
 *
 * O binário roda só com `--skill` e `--opencli`, numa pasta de dados
 * temporária criada com `tmpdir()`: nenhum caso abre SSH, chama o Tailscale
 * ou lê `~/.setupvibe`.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DocsLanguage, EditionId } from "../core/app/edition.ts";
import { measureEdition } from "../docs/coverage.ts";
import { docFolder } from "../docs/folders.ts";
import { openApiDocument } from "../service/api/openapi.ts";

const repo = join(import.meta.dir, "..", "..");
const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];
const LANGUAGES: DocsLanguage[] = ["pt-BR", "en"];
const read = (file: string) => readFileSync(join(repo, file), "utf8");
const home = mkdtempSync(join(tmpdir(), "sv-machines-actions-docs-"));
afterAll(() => rmSync(home, { recursive: true, force: true }));

const ACTION_COMMANDS = [
  "machines ssh",
  "machines run",
  "machines update",
  "machines reboot",
  "machines remote-init",
  "machines ansible-inventory",
  "machines runs",
] as const;

const TUI_ACTION_KEYS = ["`s`", "`x`", "`U`", "`B`", "`I`", "`G`", "`h`"] as const;

function commandSection(markdown: string, path: string): string | null {
  const lines = markdown.split("\n");
  const start = lines.findIndex(
    (line) => line.trimEnd() === `### \`{{bin}} ${path}\`` || line.trimEnd() === `### \`${path}\``,
  );
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^#{2,3} /.test(lines[i]!)) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n");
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

describe("SPEC-0119 AC-031: manuais, conceito, rotas, telas e exemplos", () => {
  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-031
  test("cli.md, mcp.md e tui.md descrevem os sete commands, as tools, o código 10 e as teclas nas quatro edições", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const folder = docFolder(id, language);
        const cli = read(`${folder}/cli.md`);
        for (const path of ACTION_COMMANDS) {
          const sec = commandSection(cli, path);
          if (!sec) {
            missing.push(`${folder}/cli.md: ${path}`);
          } else if (path !== "machines ssh" && path !== "machines runs" && !/\bPARTIAL\b|\(10\)/.test(sec)) {
            missing.push(`${folder}/cli.md: ${path} sem código 10/PARTIAL`);
          }
        }
        const mcp = read(`${folder}/mcp.md`);
        if (!/view.*runs|"view":\s*"runs"/.test(mcp)) missing.push(`${folder}/mcp.md: machines view runs`);
        if (!/"action":\s*"update"/.test(mcp)) missing.push(`${folder}/mcp.md: machines_action update`);
        const tui = read(`${folder}/tui.md`);
        const machinesBlock = tui.slice(tui.search(/Módulo Máquinas|O módulo Máquinas|The Machines module|### Máquinas|### Machines/));
        for (const key of TUI_ACTION_KEYS) {
          if (!machinesBlock.includes(key)) missing.push(`${folder}/tui.md: tecla ${key} em Máquinas`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-031
  test("as páginas de conceito trazem a seção das ações com todas as guardas e limites", () => {
    const pages: Array<[string, RegExp[]]> = [
      [
        "docs/conceitos/maquinas.md",
        [
          /## Ações do dia a dia/,
          /comando livre|command livre/i,
          /CLI e.*TUI/i,
          /nome de cada máquina/i,
          /Swarm/i,
          /esta máquina/i,
          /reinício pedido/i,
          /não remove pacote/i,
          /resumo limpo/i,
          /sudo_secret/,
          /\.pub/,
        ],
      ],
      [
        "docs/en/concepts/machines.md",
        [
          /## Daily actions/,
          /free command/i,
          /CLI and.*TUI/i,
          /name of each machine/i,
          /Swarm/i,
          /this machine/i,
          /reboot requested/i,
          /does not remove|never removes/i,
          /clean summary/i,
          /sudo_secret/,
          /\.pub/,
        ],
      ],
    ];
    for (const [file, patterns] of pages) {
      expect(existsSync(join(repo, file)), file).toBe(true);
      const text = read(file);
      expect(patterns.filter((p) => !p.test(text)).map(String), file).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-031
  test("cada command novo tem exemplo com --dry-run ou sem --yes e o guia lista as rotas, operações e telas novas", () => {
    const missing: string[] = [];
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        const folder = docFolder(id, language);
        const cli = read(`${folder}/cli.md`);
        for (const path of ACTION_COMMANDS) {
          const sec = commandSection(cli, path);
          if (!sec) {
            missing.push(`${folder}/cli.md: ${path} ausente`);
            continue;
          }
          const exampleLines = sec
            .split("\n")
            .filter((line) => line.startsWith(`{{bin}} ${path}`));
          const hasSafe = exampleLines.some((line) => line.includes("--dry-run") || !line.includes("--yes"));
          if (!hasSafe) missing.push(`${folder}/cli.md: ${path} sem exemplo --dry-run ou sem --yes`);
        }
      }
    }

    const chapter12 = read("docs/user/12-servico-web-api-e-mcp.md");
    for (const item of [
      "GET /api/v1/machines/runs",
      "GET /api/v1/machines/:name/runs",
      "/machines/runs",
      "/machines/update",
      "/machines/reboot",
      "/machines/ansible-inventory",
      "/machines/<nome>/terminal",
      "/machines/<nome>/update",
      "/machines/<nome>/reboot",
      "/machines/<nome>/remote-init",
      "/machines/<nome>/runs",
      "machines update",
      "machines reboot",
      "machines remote-init",
      "machines ansible-inventory",
      "sudo_secret",
    ]) {
      if (!chapter12.includes(item)) missing.push(`docs/user/12-servico-web-api-e-mcp.md: ${item}`);
    }

    for (const file of ["docs/conceitos/servico-web-e-mcp.md", "docs/en/concepts/web-service-and-mcp.md"]) {
      const text = read(file);
      for (const item of ["GET /api/v1/machines/runs", "sudo_secret"]) {
        if (!text.includes(item)) missing.push(`${file}: ${item}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("SPEC-0119 AC-034: ajuda embutida, cobertura e OpenAPI", () => {
  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-034
  test("setupvibe server --skill traz os sete commands novos em português e inglês", () => {
    for (const [lang, heading] of [
      ["pt_BR.UTF-8", "#### Sintaxe"],
      ["en_US.UTF-8", "#### Syntax"],
    ] as const) {
      const text = run(["server", "--skill", "cli"], lang);
      for (const path of ACTION_COMMANDS) {
        expect(text.includes(`### \`setupvibe server ${path}\``), `${lang}: ${path}`).toBe(true);
      }
      expect(text.includes(heading), lang).toBe(true);
    }
  });

  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-034
  test("cada command novo tem descrição, exemplos e códigos de saída no --help e cobertura completa", () => {
    interface Node {
      name: string;
      description?: string;
      examples?: string[];
      exitCodes?: unknown[];
      commands?: Node[];
    }
    const tree = JSON.parse(run(["server", "--opencli"], "en_US.UTF-8")) as { command: Node };
    const machines = tree.command.commands?.find((c) => c.name === "machines");
    expect(machines).toBeDefined();
    const byName = new Map((machines!.commands ?? []).map((c) => [`machines ${c.name}`, c]));
    const gaps: string[] = [];
    for (const path of ACTION_COMMANDS) {
      const node = byName.get(path);
      if (!node) {
        gaps.push(`${path}: ausente no --opencli`);
        continue;
      }
      if (!node.description) gaps.push(`${path}: sem description`);
      if (!node.examples?.length) gaps.push(`${path}: sem examples`);
      if (!node.exitCodes?.length) gaps.push(`${path}: sem exitCodes`);
    }
    for (const id of EDITIONS) {
      for (const language of LANGUAGES) {
        for (const item of measureEdition(id, language).missing) {
          if (/^machines (ssh|run|update|reboot|remote-init|ansible-inventory|runs)\b/.test(item.item)) {
            gaps.push(`${id} ${language} ${item.kind} ${item.item}`);
          }
        }
      }
    }
    expect(gaps).toEqual([]);
  }, 60_000);

  // SPECSFY: SPEC-0119 US-008 FR-013 NFR-006 AC-034
  test("o OpenAPI do serviço lista as rotas de histórico nas quatro edições", () => {
    for (const id of EDITIONS) {
      const doc = openApiDocument(id) as { paths: Record<string, Record<string, unknown>> };
      expect(doc.paths["/api/v1/machines/runs"]?.get, `${id}: /api/v1/machines/runs`).toBeDefined();
      expect(doc.paths["/api/v1/machines/{name}/runs"]?.get, `${id}: /api/v1/machines/{name}/runs`).toBeDefined();
    }
  });
});
