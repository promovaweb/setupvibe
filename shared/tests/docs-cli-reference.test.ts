/** Confere os manuais e os mapas bilíngues contra o registro usado pelo parser. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import "../../desktop/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { EDITIONS, withEdition } from "../core/app/edition.ts";
import { root } from "../core/cli/commands.ts";
import { GLOBAL_OPTIONS, SKILL_TOPICS, type Command } from "../core/cli/registry.ts";

const repo = join(import.meta.dir, "..", "..");

function commandPaths(parent: Command, prefix: string[] = []): { path: string; command: Command }[] {
  return (parent.subcommands ?? []).flatMap((command) => {
    const path = [...prefix, command.name];
    return [{ path: path.join(" "), command }, ...commandPaths(command, path)];
  });
}

const ptLabels = ["Sintaxe", "Argumentos e options", "Saída", "Efeitos persistentes", "Permissões", "Recusas e exit codes", "Limites"];
const enLabels = ["Syntax", "Arguments and options", "Output", "Persistent effects", "Permissions", "Refusals and exit codes", "Limits"];

/** Isola a seção de um comando pelo título completo ou pelo caminho sem prefixo. */
function section(markdown: string, bin: string, path: string): string | undefined {
  const lines = markdown.split("\n");
  const heading = `### \`${bin} ${path}\``;
  const shortHeading = "### `" + path + "`";
  const start = lines.findIndex((line) => line === shortHeading || line.replaceAll("{{bin}}", bin) === heading);
  if (start < 0) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^### /.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").replaceAll("{{bin}}", bin);
}

/** Extrai os blocos de código da seção de exemplos. */
function examples(body: string, heading: string): string[] {
  const lines = body.split("\n");
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start < 0) return [];
  const blocks: string[] = [];
  let buffer: string[] | undefined;
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith("```")) {
      if (buffer) {
        blocks.push(buffer.join("\n").trim());
        buffer = undefined;
      } else {
        buffer = [];
      }
      continue;
    }
    buffer?.push(line);
  }
  return blocks;
}

// macOS, Windows and WSL get their generated cli.md when the orchestrator regenerates the reference (spec 0023).
const MANUALS = EDITIONS.filter((id) => !["macos", "windows", "wsl"].includes(id));

for (const id of MANUALS) {
  const editionBin = "setupvibe " + id;
  const commands = withEdition(id, () => commandPaths(root));
  for (const doc of [
    { language: "pt-BR", file: id + "/docs/cli.md", map: "docs/comandos.md", examples: "#### Exemplos", labels: ptLabels },
    { language: "en", file: id + "/docs/en/cli.md", map: "docs/en/commands.md", examples: "#### Examples", labels: enLabels },
  ]) {
    test(`${id} cli.md documents every public command (${doc.language})`, () => {
      const mapHeadings = new Set(readFileSync(join(repo, doc.map), "utf8").split("\n"));
      const markdown = readFileSync(join(repo, doc.file), "utf8");
      const missing: string[] = [];
      const incomplete: string[] = [];
      const short: string[] = [];
      const repeated: string[] = [];

      for (const { path, command } of commands) {
        expect(mapHeadings.has("### `" + path + "`"), doc.map + " / " + path).toBe(true);
        const bin = path.startsWith("edition") ? "setupvibe" : editionBin;
        const body = section(markdown, bin, path);
        if (!body) {
          missing.push(path);
          continue;
        }
        const params = body.split("#### " + doc.labels[1] + "\n")[1]?.split("\n#### ")[0] ?? "";
        for (const opt of command.options ?? []) {
          expect(params, doc.file + " / " + path + " / " + opt.name).toMatch(new RegExp(opt.name + "(?![a-zA-Z0-9-])"));
        }
        const absent = doc.labels.filter((label) => !body.split("\n").some((line) => line.trim() === `#### ${label}`));
        if (absent.length) {
          incomplete.push(`${path} (${absent.join(", ")})`);
          continue;
        }
        const blocks = examples(body, doc.examples).filter((block) => block.includes(bin));
        if (blocks.length < 5) short.push(`${path} (${blocks.length})`);
        else if (new Set(blocks).size < 5) repeated.push(path);
      }

      expect(missing).toEqual([]);
      expect(incomplete).toEqual([]);
      expect(short).toEqual([]);
      expect(repeated).toEqual([]);
    });

    test(`${id} cli.md lists every --skill topic (${doc.language})`, () => {
      const topics = SKILL_TOPICS;
      const markdown = readFileSync(join(repo, doc.file), "utf8");
      const globals = markdown.split(/^### /m)[0]!;
      for (const opt of GLOBAL_OPTIONS) {
        expect(globals, doc.file + " / " + opt.name).toMatch(new RegExp(opt.name + "(?![a-zA-Z0-9-])"));
      }
      const list = topics.map((topic) => `\`${topic}\``).join(", ");
      expect(topics.length).toBeGreaterThan(0);
      expect(markdown).toContain(`Topics: ${list}`);
      const docs = section(markdown, editionBin, "docs");
      expect(docs).toBeDefined();
      if (!docs) return;
      expect(docs).toContain(list);
    });
  }
}
