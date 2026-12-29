/**
 * Cobertura do guia embutido da edição Remote.
 *
 * O CLI documenta o registro completo, inclusive as opções aceitas pelo parser
 * cujo efeito pertence a outra edição. Os outros sete tópicos são guias curtos
 * de uso da Remote. Os testes cobrem ambos os idiomas e validam os exemplos
 * contra o parser da edição.
 *
 * O parser é executado em um subprocesso porque só uma edição pode ficar ativa
 * por processo e as demais suítes registram a Linux.
 */
import { STANDARD_TABS } from "../core/config/settings.ts";
import { afterAll, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";
import { SETTINGS_SCHEMA } from "../core/config/settings.ts";
import { exitCodeDescriptions } from "../core/app/exit-codes.ts";
import { remoteDocs } from "../../remote/src/docs.ts";

const repo = join(import.meta.dir, "..", "..");
const folders = ["remote/docs", "remote/docs/en"];

/** Tópicos que o guia publica em cada língua. */
const topics = ["README.md", "cli.md", "tui.md", "mcp.md", "configuration.md", "exit-codes.md", "troubleshooting.md", "migration.md"];

const guideTopics = topics.filter((file) => file !== "cli.md");
const otherEditionOptions = ["--repair-windows", "--manager", "--join", "--advertise-addr", "--encrypted-network"];

const home = mkdtempSync(join(tmpdir(), "sv-remote-docs-"));
const work = mkdtempSync(join(tmpdir(), "sv-remote-docs-cases-"));

afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  rmSync(work, { recursive: true, force: true });
});

const read = (folder: string, file: string) => readFileSync(join(repo, folder, file), "utf8");

interface CatalogNode {
  name: string;
  options?: Array<{ name: string; aliases?: string[] }>;
  commands?: CatalogNode[];
}

/** Árvore pública da edição Remote, lida do próprio binário. */
const catalog = (() => {
  const result = Bun.spawnSync([process.execPath, join(repo, "main.ts"), "remote", "--opencli"], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, SETUPVIBE_HOME: home, NO_COLOR: "1" },
  });
  if (result.exitCode !== 0) throw new Error(`setupvibe remote --opencli falhou: ${result.stderr.toString()}`);
  const document = JSON.parse(result.stdout.toString()) as { command: CatalogNode };
  return document.command;
})();

/** Remove comentário de fim de linha sem cortar `#` dentro de aspas. */
function stripComment(line: string): string {
  let quote: string | undefined;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]!;
    if (quote) {
      if (char === quote) quote = undefined;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (char === "#" && (i === 0 || /\s/.test(line[i - 1]!))) return line.slice(0, i);
  }
  return line;
}

/** Separa tokens respeitando aspas simples e duplas. */
function tokens(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quote: string | undefined;
  for (const char of stripComment(line).trim()) {
    if (quote) {
      if (char === quote) quote = undefined;
      else current += char;
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if (/\s/.test(char)) {
      if (current) out.push(current);
      current = "";
    } else current += char;
  }
  if (current) out.push(current);
  return out;
}

/** Corta redirecionamento e composição de shell depois do primeiro comando. */
function commandTokens(line: string): string[] {
  const all = tokens(line);
  const end = all.findIndex((token) => ["|", "||", "&&", ";", ">", ">>", "2>", "2>>"].includes(token));
  return end < 0 ? all : all.slice(0, end);
}

interface Example {
  file: string;
  line: number;
  text: string;
  argv: string[];
}

/** Exemplos com o binário: linha inteira dentro de cerca de código, ou code span. */
function examples(folder: string, file: string): Example[] {
  const found: Example[] = [];
  const seen = new Set<string>();
  let fenced = false;
  read(folder, file).split("\n").forEach((raw, index) => {
    if (/^\s*```/.test(raw)) {
      fenced = !fenced;
      return;
    }
    const candidates = fenced ? [raw.trim()] : [...raw.matchAll(/`([^`]+)`/g)].map((span) => span[1]!.trim());
    for (const text of candidates) {
      if (!/^(\{\{bin\}\}|setupvibe)\s+/.test(text)) continue;
      // `{{bin}} <command> [options]` é notação de sintaxe, não um exemplo executável.
      if (/[<>[\]]/.test(text)) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      found.push({ file, line: index + 1, text, argv: commandTokens(text) });
    }
  });
  return found;
}

/** argv sem o prefixo da edição, no formato que o dispatcher entrega ao parser. */
function parseArgv(example: Example): { argv: string[] } | { error: string } {
  const raw = example.argv;
  const expanded = raw[0] === "{{bin}}" ? ["setupvibe", "remote", ...raw.slice(1)] : raw;
  if (expanded[1] === "remote") return { argv: expanded.slice(2) };
  if (expanded[1] === "edition") return { argv: expanded.slice(1) };
  if (expanded[1] === "--version" || expanded[1] === "--help" || expanded[1] === "-V" || expanded[1] === "-h") return { argv: expanded.slice(1) };
  return { error: `exemplo sem a edição remote: ${expanded.join(" ")}` };
}

/** Valida todos os exemplos no parser real da edição, em um subprocesso. */
function parseFailures(all: Example[]): Array<{ file: string; line: number; text: string; error: string }> {
  const cases: Array<{ file: string; line: number; text: string; argv: string[] }> = [];
  const local: Array<{ file: string; line: number; text: string; error: string }> = [];
  for (const example of all) {
    const parsed = parseArgv(example);
    if ("error" in parsed) local.push({ file: example.file, line: example.line, text: example.text, error: parsed.error });
    else cases.push({ file: example.file, line: example.line, text: example.text, argv: parsed.argv });
  }
  const casesFile = join(work, "cases.json");
  writeFileSync(casesFile, JSON.stringify(cases));
  const source = `
    import { readFileSync } from "node:fs";
    const parser = await import(${JSON.stringify(pathToFileURL(join(repo, "shared/core/cli/parser.ts")).href)});
    const registry = await import(${JSON.stringify(pathToFileURL(join(repo, "shared/core/cli/commands.ts")).href)});
    const { ecosystemArgv } = await import(${JSON.stringify(pathToFileURL(join(repo, "shared/commands/ecosystem.ts")).href)});
    await import(${JSON.stringify(pathToFileURL(join(repo, "main.ts")).href)});
    const { selectEdition } = await import(${JSON.stringify(pathToFileURL(join(repo, "shared/core/app/edition.ts")).href)});
    selectEdition("remote");
    const failures = [];
    for (const item of JSON.parse(readFileSync(${JSON.stringify(casesFile)}, "utf8"))) {
      // Same order as the CLI: skill -- <args> is rewritten before parsing.
      try { parser.parse(registry.root, ecosystemArgv(item.argv)); }
      catch (error) { failures.push({ ...item, error: error instanceof Error ? error.message : String(error) }); }
    }
    process.stdout.write(JSON.stringify(failures));
  `;
  const result = Bun.spawnSync([process.execPath, "--eval", source], { cwd: repo, stdout: "pipe", stderr: "pipe", env: { ...process.env, SETUPVIBE_HOME: home } });
  if (result.exitCode !== 0) throw new Error(`parser da Remote falhou: ${result.stderr.toString()}`);
  return [...local, ...(JSON.parse(result.stdout.toString()) as typeof local)];
}

const allExamples = folders.flatMap((folder) =>
  topics.flatMap((file) => (file === "README.md" || file === "cli.md" || file === "tui.md" || file === "mcp.md" || file === "configuration.md" || file === "exit-codes.md" || file === "troubleshooting.md" || file === "migration.md" ? examples(folder, file) : [])),
);

test("remoteDocs exporta os oito tópicos nas duas línguas", () => {
  expect(Object.keys(remoteDocs).sort()).toEqual(["en", "pt-BR"]);
  for (const language of ["pt-BR", "en"] as const) {
    const docs = remoteDocs[language];
    expect(Object.keys(docs).sort()).toEqual(["cli", "config", "exitCodes", "mcp", "migration", "overview", "troubleshooting", "tui"]);
    for (const [name, text] of Object.entries(docs)) {
      expect({ language, name, empty: !text.trim() }).toEqual({ language, name, empty: false });
      expect({ language, name, bin: text.includes("{{bin}}") }).toEqual({ language, name, bin: true });
    }
  }
  expect(remoteDocs["pt-BR"].overview).toContain("# Documentação do {{title}}");
  expect(remoteDocs.en.overview).toContain("# {{title}} documentation");
});

test("cada pasta publica exatamente os oito tópicos", () => {
  for (const folder of folders) {
    const files = readdirSync(join(repo, folder)).filter((file) => file.endsWith(".md")).sort();
    expect({ folder, files }).toEqual({ folder, files: [...topics].sort() });
  }
});

test("os seis tópicos de orientação respeitam os limites individuais e o total de linhas", () => {
  for (const folder of folders) {
    // mcp.md is a per-tool reference since spec 0025 and has no line limit.
    const lines = guideTopics.filter((file) => file !== "mcp.md").map((file) => ({ file, count: read(folder, file).split("\n").length }));
    const long = lines.filter((entry) => entry.count > 260);
    expect({ folder, long }).toEqual({ folder, long: [] });
    const total = lines.reduce((sum, entry) => sum + entry.count, 0);
    expect({ folder, short: total <= 1300 }).toEqual({ folder, short: true });
  }
});

test("cada README aponta todos os outros tópicos", () => {
  for (const folder of folders) {
    const markdown = read(folder, "README.md");
    const missing = topics.filter((file) => file !== "README.md" && !markdown.includes(`](${file})`));
    expect({ folder, missing }).toEqual({ folder, missing: [] });
  }
});

test("todo link relativo do guia resolve", () => {
  for (const folder of folders) {
    for (const file of topics) {
      const markdown = read(folder, file);
      const broken = [...markdown.matchAll(/\]\(([^)]+)\)/g)]
        .map((match) => match[1]!)
        .filter((target) => !target.startsWith("#") && !/^[a-z][a-z0-9+.-]*:/i.test(target))
        .filter((target) => !existsSync(normalize(join(repo, folder, dirname(file), target.split("#")[0]!))));
      expect({ folder, file, broken }).toEqual({ folder, file, broken: [] });
    }
  }
});

test("todo exemplo da Remote passa no parser da edição", () => {
  expect(allExamples.length).toBeGreaterThan(120);
  expect(parseFailures(allExamples)).toEqual([]);
});

test("as duas línguas têm os mesmos exemplos", () => {
  for (const file of topics) {
    const normalizeExample = (example: Example) => {
      const expanded = example.argv[0] === "{{bin}}" ? ["setupvibe", "remote", ...example.argv.slice(1)] : example.argv;
      return expanded.join(" ");
    };
    const pt = examples("remote/docs", file).map(normalizeExample).sort();
    const en = examples("remote/docs/en", file).map(normalizeExample).sort();
    expect({ file, pt, en }).toEqual({ file, pt, en: pt });
  }
});

test("o guia cobre root, senha, SSH, plano, QR, doutor, rede e diagnóstico", () => {
  const combined = folders.map((folder) => topics.map((file) => read(folder, file)).join("\n")).join("\n");
  for (const term of ["--user", "--password-stdin", "--ssh-key", "--dry-run", "tailscale login", "tailscale netcheck", "tailscale serve add", "doctor", "ssh copy-id", "QR"]) {
    expect({ term, present: combined.includes(term) }).toEqual({ term, present: true });
  }
});

test("os sete tópicos de orientação não trazem comandos nem trechos de outras edições", () => {
  const forbidden = [
    "setupvibe macos", "setupvibe windows", "setupvibe wsl", "setupvibe omarchy", "setupvibe linux", "setupvibe server",
    "swarm init", "setupvibe swarm", "security apply", "security remove", ...otherEditionOptions,
    "powershell", "PowerShell", "Homebrew", "homebrew", "winget", "WinGet", "DISM", "UFW", "fail2ban", "systemctl enable --now ssh",
  ];
  for (const folder of folders) {
    const markdown = guideTopics.map((file) => read(folder, file)).join("\n");
    const found = forbidden.filter((term) => markdown.includes(term));
    expect({ folder, found }).toEqual({ folder, found: [] });
  }
});

test("o CLI identifica cada ocorrência das opções exclusivas de outra edição", () => {
  for (const folder of folders) {
    const lines = read(folder, "cli.md").split("\n");
    const english = folder.endsWith("/en");
    const parserNote = english ? "Accepted by the parser." : "Aceita pelo parser.";
    for (const option of otherEditionOptions) {
      const token = new RegExp(option + "(?![\\w-])");
      const mentions = lines.filter((line) => token.test(line));
      const effect = option === "--repair-windows"
        ? (english ? "No system changes on Remote." : "Sem alterações no sistema da Remote.")
        : (english ? "No effect on Remote." : "Sem efeito na Remote.");
      expect(mentions.length, folder + " / " + option).toBeGreaterThan(0);
      for (const line of mentions) {
        expect(line, folder + " / " + option).toContain(parserNote);
        expect(line, folder + " / " + option).toContain(effect);
      }
    }
  }
});

test("o guia não cita artefato interno, laboratório ou versão de trabalho", () => {
  const forbidden = ["laborat", "homologa", "fixture", "branch", "ClickUp", "c63a321", "dev.34", "shared/", "linux/docs", "main.ts"];
  for (const folder of folders) {
    const markdown = topics.map((file) => read(folder, file)).join("\n");
    const found = forbidden.filter((term) => markdown.includes(term));
    expect({ folder, found }).toEqual({ folder, found: [] });
  }
});

test("a configuração documenta todos os tipos, padrões e valores aceitos", () => {
  for (const folder of folders) {
    const markdown = read(folder, "configuration.md");
    const gaps = SETTINGS_SCHEMA.flatMap((definition) => {
      const problems: string[] = [];
      if (!markdown.includes(`\`${definition.key}\``)) problems.push(`${definition.key}: key`);
      if (!markdown.includes(definition.type)) problems.push(`${definition.key}: type ${definition.type}`);
      if (!markdown.includes(String(definition.default))) problems.push(`${definition.key}: default ${definition.default}`);
      // O guia da Remote documenta só os módulos que a edição publica. As abas
      // wsl e qemu pertencem às edições que gerenciam essas máquinas.
      const allowed = definition.key === "tui.initialTab" ? STANDARD_TABS : definition.values ?? [];
      for (const value of allowed) if (!markdown.includes(value)) problems.push(`${definition.key}: value ${value}`);
      return problems;
    });
    expect({ folder, gaps }).toEqual({ folder, gaps: [] });
  }
});

test("a configuração mantém cinco exemplos distintos de set, get e unset", () => {
  for (const folder of folders) {
    const markdown = read(folder, "configuration.md");
    const lines = (verb: string) => new Set(markdown.split("\n").filter((line) => line.includes(`{{bin}} config ${verb} `)).map((line) => line.trim()));
    const short = { set: lines("set").size, get: lines("get").size, unset: lines("unset").size };
    expect({ folder, short: Object.entries(short).filter(([, count]) => count < 5) }).toEqual({ folder, short: [] });
  }
});

test("a tabela de exit codes lista todos os códigos do núcleo", () => {
  for (const folder of folders) {
    const markdown = read(folder, "exit-codes.md");
    const missing = exitCodeDescriptions.filter((entry) => !markdown.includes(`| ${entry.code} | \`${entry.name}\` |`)).map((entry) => `${entry.code} ${entry.name}`);
    expect({ folder, missing }).toEqual({ folder, missing: [] });
  }
});

test("as tools citadas no guia MCP existem no catálogo da Remote", () => {
  const result = Bun.spawnSync([process.execPath, join(repo, "main.ts"), "remote", "mcp", "--list", "--json"], {
    cwd: repo,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, SETUPVIBE_HOME: home },
  });
  expect(result.exitCode).toBe(0);
  const catalogTools = (JSON.parse(result.stdout.toString()) as { data: { tools: Array<{ name: string }>; resources: Array<{ uri: string }> } }).data;
  const names = new Set(catalogTools.tools.map((tool) => tool.name));
  for (const folder of folders) {
    const markdown = read(folder, "mcp.md");
    const cited = [...markdown.matchAll(/^\| `([a-z_]+)` \|/gm)].map((match) => match[1]!);
    const unknown = cited.filter((name) => !names.has(name));
    expect({ folder, cited: cited.length > 5, unknown }).toEqual({ folder, cited: true, unknown: [] });
  }
});

test("o CLI aponta a ajuda, a referência gerada e a lista de itens", () => {
  for (const folder of folders) {
    const cli = read(folder, "cli.md");
    expect(cli).toContain("--skill reference");
    expect(cli).toContain("--help");
    expect(cli).toContain("docs inventory");
  }
});

test("a árvore de ajuda da Remote não expõe comandos de outras edições", () => {
  const names = new Set<string>();
  const walk = (node: CatalogNode) => {
    for (const child of node.commands ?? []) {
      names.add(child.name);
      walk(child);
    }
  };
  walk(catalog);
  // `docker swarm` is in the Remote since spec 0114; the `swarm` group of its own belongs to other editions.
  const roots = new Set((catalog.commands ?? []).map((child) => child.name));
  expect({ forbidden: "swarm", present: roots.has("swarm") }).toEqual({ forbidden: "swarm", present: false });
  expect({ forbidden: "security", present: names.has("security") }).toEqual({ forbidden: "security", present: false });
  expect(names.has("tailscale")).toBe(true);
  expect(names.has("init")).toBe(true);
});
