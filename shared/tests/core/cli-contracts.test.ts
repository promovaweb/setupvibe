/**
 * Contratos em processo do CLI: ajuda, tabela de códigos, OpenCLI e entrada.
 *
 * O `cli.test.ts` executa o binário em subprocessos. Este arquivo importa os
 * módulos diretamente para que as linhas de `help.ts`, `opencli.ts` e
 * `input.ts` também contem na cobertura das plataformas que não instrumentam
 * o processo filho. Usa a árvore real do registry (por edição) e fixtures com
 * as variações de argumentos, opções, subcomandos, exemplos e metadados.
 */
import "../../../main.ts";
import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { EventEmitter } from "node:events";
import { EDITIONS, withEdition } from "../../core/app/edition.ts";
import { ExitCode, exitCodeDescriptions } from "../../core/app/exit-codes.ts";
import { manifest } from "../../core/app/manifest.ts";
import { exitCodeTable, renderHelp, usageLine } from "../../core/cli/help.ts";
import { generateOpenCli } from "../../core/cli/opencli.ts";
import { confirm, readSecret, readStdin } from "../../core/cli/input.ts";
import { root } from "../../core/cli/commands.ts";
import type { Command } from "../../core/cli/registry.ts";
import { forceColors } from "../../core/cli/format.ts";

/** Localiza um comando real da árvore pelo nome ou alias. */
function find(path: string[], from: Command = root): Command {
  let current: Command | undefined = from;
  for (const name of path) {
    current = current?.subcommands?.find((item) => item.name === name || item.aliases?.includes(name));
  }
  if (!current) throw new Error(`Comando ausente: ${path.join(" ")}.`);
  return current;
}

/** Árvore sintética com todos os formatos que a ajuda e o OpenCLI aceitam. */
function fixture(): Command {
  return {
    name: "demo",
    aliases: ["d"],
    description: "Demonstration command.",
    longDescription: "First paragraph.\n\nThird paragraph without indentation.",
    arguments: [
      { name: "source", required: true, description: "Source path." },
      { name: "target", required: true, variadic: true, values: ["one", "two"], description: "Target paths." },
      { name: "note", description: "Optional note." },
    ],
    options: [
      { name: "--mode", aliases: ["-m"], argument: { name: "mode", values: ["fast", "slow"] }, default: "fast", description: "Choose the mode." },
      { name: "--yes", aliases: ["-y"], description: "Answer yes." },
      { name: "--token", argument: { name: "token", optional: true }, description: "Optional token." },
      { name: "--limit", argument: { name: "n" }, description: "Limit the result." },
      { name: "--fresh", default: false, description: "Ignore the cache." },
      { name: "--trace", recursive: true, description: "Trace every step." },
      { name: "--secret", description: "Never shown.", hidden: true },
    ],
    subcommands: [
      { name: "run", aliases: ["r"], description: "Run the demo." },
      { name: "ghost", description: "Hidden child.", hidden: true },
    ],
    examples: ["setupvibe demo source", "run setupvibe demo", "/usr/local/bin/setupvibe demo", "setupvibe.dev", "setupvibe"],
    exitCodes: [ExitCode.CONFIG, ExitCode.SUCCESS],
    interactive: true,
  };
}

/** Comando sem seções opcionais: só opções e filhos ocultos. */
const hiddenOnly: Command = {
  name: "private",
  description: "Command with hidden members only.",
  options: [{ name: "--internal", description: "Hidden option.", hidden: true }],
  subcommands: [{ name: "ghost", description: "Hidden child.", hidden: true }],
};

/** Comando folha, sem argumentos, opções, filhos nem exemplos. */
const leaf: Command = { name: "leaf", description: "Leaf command." };

const originalStdin = Object.getOwnPropertyDescriptor(process, "stdin");
let promptSpy: { mockRestore: () => void } | undefined;

/** Troca o stdin do processo por um dublê controlado. */
function installStdin(value: unknown): void {
  Object.defineProperty(process, "stdin", { value, configurable: true, enumerable: true, writable: true });
}

/** Entrega os pedaços informados ao `readStdin` sem tocar no terminal real. */
function feedStdin(chunks: readonly string[]): void {
  const encoded = chunks.map((chunk) => new TextEncoder().encode(chunk));
  (Bun.stdin as unknown as { stream: () => ReadableStream<Uint8Array> }).stream = () =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of encoded) controller.enqueue(chunk);
        controller.close();
      },
    });
}

/** Substitui o `prompt` global e restaura no fim de cada teste. */
function answer(value: string | null): void {
  promptSpy?.mockRestore();
  promptSpy = spyOn(globalThis, "prompt").mockReturnValue(value as string);
}

/** Dublê de stdin com os métodos que o `readSecret` usa em modo TTY. */
class FakeStdin extends EventEmitter {
  isTTY = true;
  rawMode = false;
  encoding: string | undefined;
  setRawMode(value: boolean): this { this.rawMode = value; return this; }
  setEncoding(value?: string): this { this.encoding = value; return this; }
  resume(): this { return this; }
  pause(): this { return this; }
}

beforeAll(() => forceColors(false));

afterEach(() => {
  if (originalStdin) Object.defineProperty(process, "stdin", originalStdin);
  delete (Bun.stdin as unknown as { stream?: unknown }).stream;
  promptSpy?.mockRestore();
  promptSpy = undefined;
});

afterAll(() => forceColors(undefined));

describe("usageLine", () => {
  test("monta a raiz com as edições, o subcomando e as opções globais", () => {
    expect(usageLine([], root)).toBe(`${manifest.bin} [${EDITIONS.join("|")}] <subcommand> [options]`);
  });

  test("monta comandos reais com prefixo da edição e argumentos variádicos", () => {
    expect(usageLine(["check"], find(["check"]))).toBe(`${manifest.bin} desktop check [items...] [options]`);
    expect(usageLine(["config", "set"], find(["config", "set"]))).toBe(
      `${manifest.bin} desktop config set <key> <value> [options]`,
    );
  });

  test("o comando de edição dispensa o prefixo da edição ativa", () => {
    expect(usageLine(["edition", "set"], find(["edition", "set"]))).toBe(`${manifest.bin} edition set <edition> [options]`);
  });

  test("cobre obrigatório, variádico, opcional e valores na mesma linha", () => {
    expect(usageLine(["config"], fixture())).toBe(
      `${manifest.bin} desktop config <subcommand> <source> <target...> [note] [options]`,
    );
  });

  test("muda o prefixo conforme a edição ativa", () => {
    expect(withEdition("windows", () => usageLine(["config"], find(["config"])))).toBe(
      `${manifest.bin} windows config <subcommand> [options]`,
    );
    expect(withEdition("remote", () => usageLine(["edition", "set"], find(["edition", "set"])))).toBe(
      `${manifest.bin} edition set <edition> [options]`,
    );
  });
});

describe("exitCodeTable", () => {
  test("sem filtro lista a tabela completa na ordem da documentação", () => {
    const lines = exitCodeTable().split("\n");
    expect(lines).toHaveLength(exitCodeDescriptions.length);
    expect(lines[0]).toContain("  0  SUCCESS");
    expect(lines[2]).toContain("  2  USAGE");
    expect(lines.at(-1)).toContain("130  INTERRUPTED");
  });

  test("com lista vazia mantém só os códigos básicos", () => {
    const lines = exitCodeTable([]).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines.map((line) => line.match(/\b(SUCCESS|GENERIC_ERROR|USAGE)\b/)?.[1])).toEqual([
      "SUCCESS",
      "GENERIC_ERROR",
      "USAGE",
    ]);
  });

  test("acrescenta os códigos pedidos sem duplicar os básicos", () => {
    const lines = exitCodeTable([ExitCode.CONFIG, ExitCode.SUCCESS, ExitCode.INTERRUPTED]).split("\n");
    expect(lines.map((line) => line.match(/^\s*\d+\s+(\w+)/)?.[1])).toEqual([
      "SUCCESS",
      "GENERIC_ERROR",
      "USAGE",
      "CONFIG",
      "INTERRUPTED",
    ]);
    expect(lines.filter((line) => line.includes("SUCCESS"))).toHaveLength(1);
  });
});

describe("renderHelp", () => {
  test("a raiz apresenta título, descrição, comandos, opções globais, exemplos e códigos", () => {
    const text = renderHelp(root, [], root);
    expect(text).toStartWith(`SetupVibe v${manifest.version}\n${manifest.description}`);
    expect(text).toContain("Usage\n\n  " + usageLine([], root));
    expect(text).toContain("  setupvibe                      opens the TUI");
    expect(text).toContain("  setupvibe mcp                  starts the MCP server");
    expect(text).toContain("  setupvibe edition set <edition> saves the default edition");
    expect(text).toContain("Commands\n\n");
    expect(text).toContain("Global options\n\n");
    expect(text).toContain("Examples\n\n");
    expect(text).toContain("Exit codes\n\n");
    expect(text).toContain("130  INTERRUPTED");
    expect(text).toContain(`User data lives in ~/.${manifest.bin}/`);
    expect(text).toContain(`Use "${manifest.bin} desktop --skill" for the full embedded documentation.`);
    expect(text).not.toContain("\nDescription\n");
    expect(text).not.toContain("\nArguments\n");
    expect(text).not.toContain("\nOptions\n");
  });

  test("a raiz usa os metadados e os exemplos de cada edição", () => {
    const windows = withEdition("windows", () => renderHelp(root, [], root));
    expect(windows).toStartWith("SetupVibe Windows ");
    expect(windows).toContain("wsl");
    expect(windows).not.toMatch(/^  shell\s/m);

    const remote = withEdition("remote", () => renderHelp(root, [], root));
    expect(remote).toStartWith("SetupVibe Remote ");
    expect(remote).toMatch(/^  shell\s/m);

    const wsl = withEdition("wsl", () => renderHelp(root, [], root));
    expect(wsl).toContain("setupvibe wsl mcp --list --json");
    expect(wsl).not.toContain("migrate --dry-run");
  });

  test("um comando real mostra a descrição longa, os aliases dos filhos e os códigos extras", () => {
    const text = renderHelp(root, ["config"], find(["config"]));
    expect(text).toStartWith("setupvibe desktop config\nRead and write preferences");
    expect(text).toContain("Description\n\n  Preferences are stored in plain text at ");
    expect(text).toContain("Nested keys use dot\n  notation. Keys outside the schema");
    expect(text).toContain("Subcommands\n\n");
    expect(text).toContain("list (ls)");
    expect(text).toContain("unset (rm)");
    expect(text).toContain("  3  CONFIG");
    expect(text).toContain("  6  NOT_FOUND");
    expect(text).toContain("  7  PERMISSION");
    expect(text).toContain(`See "${manifest.bin} --help" for the other commands.`);
    expect(text).not.toContain("\nExamples\n");
  });

  test("argumento obrigatório com valores aparece na tabela e na linha de uso", () => {
    const text = renderHelp(root, ["edition", "set"], find(["edition", "set"]));
    expect(text).toStartWith("setupvibe edition set\nShow what changes");
    expect(text).toContain("Usage\n\n  " + `${manifest.bin} edition set <edition> [options]`);
    expect(text).toContain("<edition>  Edition used by the TUI");
    expect(text).toContain(`Values: ${EDITIONS.join(", ")}.`);
    expect(text).toContain(" 11  UNSUPPORTED_SYSTEM");
    expect(text).toContain(" 12  ROOT");
    expect(text).not.toContain("\nOptions\n");
    expect(text).not.toContain("\nSubcommands\n");
  });

  test("argumento variádico opcional recebe colchetes e reticências", () => {
    const text = renderHelp(root, ["check"], find(["check"]));
    expect(text).toContain(`${manifest.bin} desktop check [items...] [options]`);
    expect(text).toContain("[items...]  Item ids to check");
    expect(text).not.toContain("<items...>");
  });

  test("esconde opções marcadas como hidden e mantém as demais", () => {
    const text = renderHelp(root, ["auto"], find(["auto"]));
    expect(text).toContain("--dry-run");
    expect(text).toContain("--confirm-security");
    expect(text).not.toContain("--skip-network-check");
  });

  test("esconde subcomandos marcados como hidden", () => {
    const skill = withEdition("remote", () => renderHelp(root, ["skill"], find(["skill"])));
    expect(skill).toContain("install");
    expect(skill).toContain("remove");
    expect(skill).not.toContain("vercel");
  });

  test("a fixture cobre aliases, valores, padrões, exemplos qualificados e ocultos", () => {
    const text = renderHelp(root, ["config"], fixture());
    expect(text).toStartWith("setupvibe desktop config\nDemonstration command.");
    expect(text).toContain("Description\n\n  First paragraph.\n\n  Third paragraph without indentation.");
    expect(text).toContain("Arguments\n\n");
    expect(text).toMatch(/<source>\s+Source path\./);
    expect(text).toMatch(/<target\.\.\.>\s+Target paths\./);
    expect(text).toContain("Values: one, two.");
    expect(text).toMatch(/\[note\]\s+Optional note\./);
    expect(text).toContain("Subcommands\n\n");
    expect(text).toContain("run (r)");
    expect(text).not.toContain("ghost");
    expect(text).toContain("Options\n\n");
    expect(text).toContain("-m, --mode <mode>");
    expect(text).toContain("Choose the mode. Values: fast, slow. Default: fast.");
    expect(text).toContain("-y, --yes");
    expect(text).toContain("--token [token]");
    expect(text).toContain("--limit <n>");
    expect(text).toContain("Ignore the cache. Default: false.");
    expect(text).toContain("--trace");
    expect(text).not.toContain("--secret");
    expect(text).toContain("setupvibe desktop demo source");
    expect(text).toContain("run setupvibe desktop demo");
    expect(text).toContain("/usr/local/bin/setupvibe demo");
    expect(text).toContain("setupvibe.dev");
    expect(text.endsWith("setupvibe desktop")).toBe(false);
    expect(text).toContain("  setupvibe desktop\n");
    expect(text).toContain("  3  CONFIG");
    expect(text).toContain("  0  SUCCESS");
  });

  test("sem exemplos, filhos e opções visíveis as seções correspondentes somem", () => {
    const text = renderHelp(root, ["config"], hiddenOnly);
    expect(text).not.toContain("\nSubcommands\n");
    expect(text).not.toContain("\nOptions\n");
    expect(text).not.toContain("\nExamples\n");
    expect(text).toContain("Global options\n\n");
    expect(text).toContain(`See "${manifest.bin} --help" for the other commands.`);
  });

  test("comando folha mantém só uso, opções globais e códigos básicos", () => {
    const text = renderHelp(root, ["config"], leaf);
    expect(text).toContain(`${manifest.bin} desktop config [options]`);
    expect(text).toContain("  2  USAGE");
    expect(text).not.toContain("  3  CONFIG");
    expect(text).not.toContain("\nArguments\n");
    expect(text).not.toContain("\nSubcommands\n");
  });
});

describe("generateOpenCli", () => {
  test("documento completo traz identidade, convenções e metadados do binário", () => {
    const doc = generateOpenCli(root);
    expect(doc.$schema).toBe("https://opencli.org/draft.json");
    expect(doc.opencli).toBe("0.1");
    expect(doc.info).toEqual({
      title: manifest.title,
      version: manifest.version,
      summary: manifest.description,
      description:
        `${manifest.description} Without arguments it opens the TUI; "${manifest.bin} mcp" starts the MCP server over stdio; ` +
        "any other command runs as a CLI with text or --json output.",
      contact: { name: manifest.author, url: manifest.site || manifest.repository },
      license: { name: manifest.license },
    });
    expect(doc.conventions).toEqual({ groupOptions: false, optionSeparator: " " });
    expect(doc.command.name).toBe(manifest.bin);
    expect(doc.command.exitCodes).toHaveLength(exitCodeDescriptions.length);
    expect(doc.command.exitCodes?.[0]).toEqual({ code: ExitCode.SUCCESS, description: "SUCCESS: Operation completed." });
  });

  test("a raiz inclui só as opções globais, com alias, recursividade e argumento opcional", () => {
    const doc = generateOpenCli(root);
    expect(doc.command.options?.map((option) => option.name)).toEqual([
      "--help",
      "--version",
      "--json",
      "--skill",
      "--opencli",
      "--no-color",
    ]);
    const help = doc.command.options?.find((option) => option.name === "--help");
    expect(help).toMatchObject({ aliases: ["-h"], recursive: true });
    expect(help && "required" in help).toBe(false);
    const skill = doc.command.options?.find((option) => option.name === "--skill");
    expect(skill?.arguments).toEqual([
      {
        name: "topic",
        required: false,
        arity: { minimum: 0, maximum: 1 },
        acceptedValues: ["cli", "tui", "mcp", "config", "exit-codes", "troubleshooting", "migration", "inventory", "reference"],
      },
    ]);
  });

  test("filhos reais omitem comandos ocultos e filtram os códigos de saída", () => {
    const doc = generateOpenCli(root);
    const names = doc.command.commands?.map((command) => command.name) ?? [];
    expect(names).toContain("credentials");
    expect(names).not.toContain("vercel");

    const check = doc.command.commands?.find((command) => command.name === "check");
    expect(check?.arguments).toEqual([
      { name: "items", description: "Item ids to check; the selection when omitted.", required: false, arity: { minimum: 0 } },
    ]);
    expect(check?.exitCodes?.map((entry) => entry.code)).toEqual([0, 1, 2, 10, 11]);

    const config = doc.command.commands?.find((command) => command.name === "config");
    expect(config?.exitCodes?.map((entry) => entry.code)).toEqual([0, 1, 2, 3, 6, 7]);
    expect(config?.options).toBeUndefined();
  });

  test("argumento com valores fechados e comando interativo aparecem no documento", () => {
    const doc = generateOpenCli(root);
    const edition = doc.command.commands?.find((command) => command.name === "edition");
    const set = edition?.commands?.find((command) => command.name === "set");
    expect(set?.arguments).toEqual([
      {
        name: "edition",
        description: "Edition used by the TUI and by commands that omit the edition.",
        required: true,
        acceptedValues: [...EDITIONS],
      },
    ]);
    expect(set?.exitCodes?.map((entry) => entry.code)).toEqual([0, 1, 2, 11, 12]);
    const tui = doc.command.commands?.find((command) => command.name === "tui");
    expect(tui?.interactive).toBe(true);
  });

  test("o catálogo da edição Remote expõe o comando de skills e esconde o passthrough", () => {
    const doc = withEdition("remote", () => generateOpenCli(root));
    const skill = doc.command.commands?.find((command) => command.name === "skill");
    expect(skill?.commands?.map((command) => command.name)).toEqual(["list", "install", "update", "remove"]);
    const install = skill?.commands?.find((command) => command.name === "install");
    expect(install?.arguments?.[0]).toMatchObject({ name: "id", required: true });
    expect(install?.options?.map((option) => option.name)).toEqual(["--agent", "--scope", "--dry-run"]);
    const agent = install?.options?.[0];
    expect(agent && "aliases" in agent).toBe(false);
    expect(agent).toMatchObject({
      arguments: [
        {
          name: "agente",
          required: true,
          arity: { minimum: 1, maximum: 1 },
          acceptedValues: ["codex", "claude-code", "opencode"],
        },
      ],
      metadata: [{ name: "x-default", value: "codex" }],
    });
    expect(install?.options?.[2]).toEqual({ name: "--dry-run", description: "Show what would run without changing anything." });
  });

  test("a árvore muda por edição", () => {
    const remote = withEdition("remote", () => generateOpenCli(root).command.commands?.map((command) => command.name) ?? []);
    const windows = withEdition("windows", () => generateOpenCli(root).command.commands?.map((command) => command.name) ?? []);
    const wsl = withEdition("wsl", () => generateOpenCli(root));
    expect(remote).toContain("shell");
    expect(remote).toContain("tailscale");
    expect(windows).not.toContain("shell");
    expect(windows).not.toContain("security");
    expect(windows).toContain("migrate");
    expect(wsl.command.commands?.map((command) => command.name)).toContain("distro");
    const config = wsl.command.commands?.find((command) => command.name === "config");
    expect(config?.commands?.map((command) => command.name)).not.toContain("export");
    expect(config?.commands?.map((command) => command.name)).not.toContain("import");
  });

  test("a fixture cobre aliases, variádico, padrão booleano, recursivo, oculto e interativo", () => {
    const demo = generateOpenCli({ name: "root", description: "Root.", subcommands: [fixture()] }).command.commands?.[0];
    expect(demo).toMatchObject({ name: "demo", aliases: ["d"], interactive: true });
    expect(demo?.arguments).toEqual([
      { name: "source", description: "Source path.", required: true },
      { name: "target", description: "Target paths.", required: true, arity: { minimum: 1 }, acceptedValues: ["one", "two"] },
      { name: "note", description: "Optional note.", required: false },
    ]);
    const options = demo?.options ?? [];
    expect(options.map((option) => option.name)).not.toContain("--secret");
    expect(options.find((option) => option.name === "--mode")).toMatchObject({
      aliases: ["-m"],
      arguments: [
        {
          name: "mode",
          required: true,
          arity: { minimum: 1, maximum: 1 },
          acceptedValues: ["fast", "slow"],
        },
      ],
      metadata: [{ name: "x-default", value: "fast" }],
    });
    expect(options.find((option) => option.name === "--token")).toMatchObject({
      arguments: [{ name: "token", required: false, arity: { minimum: 0, maximum: 1 } }],
    });
    expect(options.find((option) => option.name === "--fresh")).toEqual({
      name: "--fresh",
      description: "Ignore the cache.",
      metadata: [{ name: "x-default", value: false }],
    });
    expect(options.find((option) => option.name === "--trace")?.recursive).toBe(true);
    expect(demo?.commands?.map((command) => command.name)).toEqual(["run"]);
    expect(demo?.commands?.[0]?.aliases).toEqual(["r"]);
    expect(demo?.commands?.[0]?.options).toBeUndefined();
    expect(demo?.exitCodes?.map((entry) => entry.code)).toEqual([0, 1, 2, 3]);
  });

  test("a raiz da fixture preserva os próprios metadados e esconde filhos ocultos", () => {
    const doc = generateOpenCli({
      ...fixture(),
      hidden: true,
      arguments: undefined,
      options: undefined,
      subcommands: [
        { name: "visible", description: "Visible." },
        { name: "ghost", description: "Hidden.", hidden: true },
      ],
    });
    expect(doc.command.name).toBe(manifest.bin);
    expect(doc.command.hidden).toBe(true);
    expect(doc.command.aliases).toEqual(["d"]);
    expect(doc.command.commands?.map((command) => command.name)).toEqual(["visible"]);
    expect(doc.command.exitCodes?.map((entry) => entry.code)).toHaveLength(exitCodeDescriptions.length);
  });

  test("raiz sem filhos omite a chave commands", () => {
    const doc = generateOpenCli(leaf);
    expect(doc.command.name).toBe(manifest.bin);
    expect(doc.command.commands).toBeUndefined();
    expect(doc.command.exitCodes).toHaveLength(exitCodeDescriptions.length);
  });
});

describe("input", () => {
  test("readStdin concatena pedaços e decodifica UTF-8", async () => {
    feedStdin(["primeira linha\n", "segunda ", "ç\n"]);
    await expect(readStdin()).resolves.toBe("primeira linha\nsegunda ç\n");
  });

  test("readStdin com stream vazio devolve texto vazio", async () => {
    feedStdin([]);
    await expect(readStdin()).resolves.toBe("");
  });

  test("readSecret fora de TTY usa a primeira linha e ignora o resto", async () => {
    installStdin({ isTTY: false });
    feedStdin(["segredo-123\r\nresto\r\n"]);
    await expect(readSecret("Token")).resolves.toBe("segredo-123");
  });

  test("readSecret fora de TTY aceita a última linha sem quebra", async () => {
    installStdin({ isTTY: false });
    feedStdin(["sem-quebra"]);
    await expect(readSecret("Token")).resolves.toBe("sem-quebra");
  });

  test("readSecret fora de TTY recusa valor vazio", async () => {
    installStdin({ isTTY: false });
    feedStdin(["\nignorado"]);
    await expect(readSecret("Token")).rejects.toMatchObject({
      code: ExitCode.USAGE,
      name: "AppError",
      message: "No value received on stdin. Send the secret as one line.",
    });
  });

  test("readSecret fora de TTY recusa stdin vazio", async () => {
    installStdin({ isTTY: false });
    feedStdin([]);
    await expect(readSecret("Token")).rejects.toMatchObject({ code: ExitCode.USAGE });
  });

  test("readSecret em TTY oculta a digitação, aplica backspace e encerra no Enter", async () => {
    const fake = new FakeStdin();
    installStdin(fake);
    const write = spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const pending = readSecret("Senha");
      fake.emit("data", "se");
      fake.emit("data", "nh");
      fake.emit("data", "\u007f");
      fake.emit("data", "a");
      fake.emit("data", "\t\u0001b");
      fake.emit("data", "\nresto");
      await expect(pending).resolves.toBe("senab");
      expect(fake.rawMode).toBe(false);
      expect(fake.encoding).toBe("utf8");
      expect(fake.listenerCount("data")).toBe(0);
      expect(write.mock.calls.map(([text]) => text).join("")).toBe("Senha: \n");
    } finally {
      write.mockRestore();
    }
  });

  test("readSecret em TTY aceita backspace alternativo e Enter com carriage return", async () => {
    const fake = new FakeStdin();
    installStdin(fake);
    const write = spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const pending = readSecret("Token");
      fake.emit("data", "ab\bc\r");
      await expect(pending).resolves.toBe("ac");
      expect(fake.rawMode).toBe(false);
    } finally {
      write.mockRestore();
    }
  });

  test("readSecret em TTY desiste com Ctrl+C e restaura o terminal", async () => {
    const fake = new FakeStdin();
    installStdin(fake);
    const write = spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const pending = readSecret("Token");
      const outcome = pending.catch((failure: unknown) => failure);
      fake.emit("data", "abc\u0003depois");
      expect(await outcome).toMatchObject({
        code: ExitCode.INTERRUPTED,
        message: "Input cancelled.",
      });
      expect(fake.rawMode).toBe(false);
      expect(fake.listenerCount("data")).toBe(0);
    } finally {
      write.mockRestore();
    }
  });

  test("confirm fora de TTY devolve o padrão sem perguntar", async () => {
    installStdin({ isTTY: false });
    await expect(confirm("Delete?", true)).resolves.toBe(true);
    await expect(confirm("Delete?")).resolves.toBe(false);
  });

  test("confirm em TTY respeita o padrão para resposta vazia, nula ou em branco", async () => {
    installStdin({ isTTY: true });
    answer("");
    await expect(confirm("Delete?", false)).resolves.toBe(false);
    expect(globalThis.prompt).toHaveBeenCalledWith("Delete? [y/N]");
    answer("   ");
    await expect(confirm("Delete?", true)).resolves.toBe(true);
    answer(null);
    await expect(confirm("Delete?", true)).resolves.toBe(true);
  });

  test("confirm em TTY aceita y/yes e recusa o restante", async () => {
    installStdin({ isTTY: true });
    answer(" y ");
    await expect(confirm("Continue?", false)).resolves.toBe(true);
    expect(globalThis.prompt).toHaveBeenCalledWith("Continue? [y/N]");
    answer("Yes");
    await expect(confirm("Continue?", false)).resolves.toBe(true);
    answer("n");
    await expect(confirm("Continue?", true)).resolves.toBe(false);
    answer("no");
    await expect(confirm("Continue?", true)).resolves.toBe(false);
    expect(globalThis.prompt).toHaveBeenCalledWith("Continue? [Y/n]");
  });
});
