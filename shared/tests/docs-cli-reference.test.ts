/** Confere os manuais e os mapas bilíngues contra o registro usado pelo parser. */
import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { EDITIONS, withEdition } from "../core/app/edition.ts";
import { root } from "../core/cli/commands.ts";
import { GLOBAL_OPTIONS, SKILL_TOPICS, type Command } from "../core/cli/registry.ts";
import { COMMAND_MAPS, DOC_LABELS, docFolder, editionBin } from "../docs/folders.ts";

const repo = join(import.meta.dir, "..", "..");

/** Public command paths; hidden commands and their subtrees stay out, as in `--opencli`. */
function commandPaths(parent: Command, prefix: string[] = []): { path: string; command: Command }[] {
  return (parent.subcommands ?? []).filter((command) => !command.hidden).flatMap((command) => {
    const path = [...prefix, command.name];
    return [{ path: path.join(" "), command }, ...commandPaths(command, path)];
  });
}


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

/** Map line of a command: its `###` entry or its row in the availability table. */
function inMap(lines: readonly string[], path: string): boolean {
  return lines.some((line) => line.trimEnd() === "### `" + path + "`" || line.startsWith("| `" + path + "` |") || line.startsWith("| [`" + path + "`]"));
}

/** Reads a manual, or fails the test with the path when it does not exist yet. */
function readManual(file: string): string {
  expect(existsSync(join(repo, file)), file + " exists").toBe(true);
  return readFileSync(join(repo, file), "utf8");
}

for (const id of EDITIONS) {
  const bin = editionBin(id);
  const commands = withEdition(id, () => commandPaths(root));
  for (const language of ["pt-BR", "en"] as const) {
    const labels = DOC_LABELS[language].command;
    const doc = { language, file: docFolder(id, language) + "/cli.md", map: COMMAND_MAPS[language], examples: "#### " + labels[7], labels: labels.slice(0, 7) };
    // SPECSFY: SPEC-0014 AC-004 US-002 FR-002 NFR-001
    // SPECSFY: SPEC-0020 AC-003 US-001 FR-001 NFR-001
    // SPECSFY: SPEC-0021 AC-001 US-001 FR-001 NFR-001
    // SPECSFY: SPEC-0025 AC-002 US-001 FR-001 NFR-001
    test(`${id} cli.md documents every public command (${doc.language})`, () => {
      const mapLines = readFileSync(join(repo, doc.map), "utf8").split("\n");
      const markdown = readManual(doc.file);
      const missing: string[] = [];
      const incomplete: string[] = [];
      const short: string[] = [];
      const repeated: string[] = [];

      for (const { path, command } of commands) {
        expect(inMap(mapLines, path), doc.map + " / " + path).toBe(true);
        const commandBin = path.startsWith("edition") ? "setupvibe" : bin;
        const body = section(markdown, commandBin, path);
        if (!body) {
          missing.push(path);
          continue;
        }
        const params = body.split("#### " + doc.labels[1] + "\n")[1]?.split("\n#### ")[0] ?? "";
        for (const opt of withEdition(id, () => command.options ?? []).filter((option) => !option.hidden)) {
          expect(params, doc.file + " / " + path + " / " + opt.name).toMatch(new RegExp(opt.name + "(?![a-zA-Z0-9-])"));
        }
        const absent = doc.labels.filter((label) => !body.split("\n").some((line) => line.trim() === `#### ${label}`));
        if (absent.length) {
          incomplete.push(`${path} (${absent.join(", ")})`);
          continue;
        }
        const blocks = examples(body, doc.examples).filter((block) => block.includes(commandBin));
        if (blocks.length < 5) short.push(`${path} (${blocks.length})`);
        else if (new Set(blocks).size < 5) repeated.push(path);
      }

      expect(missing).toEqual([]);
      expect(incomplete).toEqual([]);
      expect(short).toEqual([]);
      expect(repeated).toEqual([]);
    });

    // SPECSFY: SPEC-0014 AC-004 US-002 FR-002 NFR-001
    // SPECSFY: SPEC-0025 AC-002 US-001 FR-001 NFR-001
    test(`${id} cli.md lists every --skill topic (${doc.language})`, () => {
      const topics = SKILL_TOPICS;
      const markdown = readManual(doc.file);
      const globals = markdown.split(/^### /m)[0]!;
      for (const opt of GLOBAL_OPTIONS) {
        expect(globals, doc.file + " / " + opt.name).toMatch(new RegExp(opt.name + "(?![a-zA-Z0-9-])"));
      }
      const list = topics.map((topic) => `\`${topic}\``).join(", ");
      expect(topics.length).toBeGreaterThan(0);
      expect(markdown).toContain(`Topics: ${list}`);
      const docs = section(markdown, bin, "docs");
      expect(docs).toBeDefined();
      if (!docs) return;
      expect(docs).toContain(list);
    });
  }
}
