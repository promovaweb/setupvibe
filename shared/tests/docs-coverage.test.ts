/**
 * Documentation coverage.
 *
 * The first block requires 100% in every edition and language, measured by
 * `shared/docs/coverage.ts` (the same meter as `bun run docs:coverage`).
 *
 * The second block tests the meter itself. It writes, in a temporary folder,
 * a manual generated from the code facts that meets every rule, checks that
 * it measures 100%, then removes one fact at a time and checks that the meter
 * reports exactly that fact, with file and item.
 */
import { afterAll, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DOCS_LANGUAGES, EDITIONS, type DocsLanguage, type EditionId } from "../core/app/edition.ts";
import { exitCodeDescriptions } from "../core/app/exit-codes.ts";
import { GLOBAL_OPTIONS, SKILL_TOPICS } from "../core/cli/registry.ts";
import { SETTINGS_SCHEMA } from "../core/config/settings.ts";
import { editionFacts, measureEdition, type CoverageItem } from "../docs/coverage.ts";
import { COMMAND_MAPS, DOC_FILES, DOC_FOLDERS, DOC_LABELS, docFolder } from "../docs/folders.ts";

for (const id of EDITIONS) {
  for (const language of DOCS_LANGUAGES) {
    // SPECSFY: SPEC-0019 AC-006 US-002 FR-002
    // SPECSFY: SPEC-0020 AC-003 US-001 FR-001 NFR-001
    // SPECSFY: SPEC-0025 AC-001 US-001 FR-001 NFR-001
    test(`${id} documentation coverage is 100% (${language})`, () => {
      const report = measureEdition(id, language);
      const shown = report.missing.slice(0, 40).map((item) => `${item.file} · ${item.kind}: ${item.item}`);
      expect({ edition: id, language, percent: report.percent, missing: shown }).toEqual({ edition: id, language, percent: 100, missing: [] });
    });
  }
}

// ---------------------------------------------------------------------------
// Meter self-test on a generated manual
// ---------------------------------------------------------------------------

const SAMPLE: EditionId = "omarchy";
const roots: string[] = [];

afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true });
});

/** Writes a complete manual of one edition, in both languages, built from the code facts. */
function writeCompleteManual(id: EditionId): string {
  const root = mkdtempSync(join(tmpdir(), "sv-docs-coverage-"));
  roots.push(root);
  const facts = editionFacts(id);
  const put = (file: string, text: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  };

  for (const language of DOCS_LANGUAGES) {
    const labels = DOC_LABELS[language];
    const folder = docFolder(id, language);
    const cli = [
      "# CLI",
      "",
      "## Global",
      "",
      ...GLOBAL_OPTIONS.map((opt) => `- \`${opt.name}\``),
      "",
      `Topics: ${SKILL_TOPICS.map((topic) => `\`${topic}\``).join(", ")}.`,
      "",
      "## Commands",
      "",
    ];
    for (const command of facts.commands) {
      cli.push(`### \`${command.bin} ${command.path}\``, "", "Purpose.", "");
      for (const label of labels.command) {
        cli.push(`#### ${label}`, "");
        if (label === labels.command[1]) {
          cli.push("| Name | Description |", "| --- | --- |");
          for (const arg of command.arguments) cli.push(`| \`${arg}\` | – |`);
          for (const opt of command.options) cli.push(`| \`${opt}\` | – |`);
          cli.push("");
        } else if (label === labels.command[5]) {
          cli.push(command.exitCodes.map((code) => `\`${code}\``).join(", ") || "–", "");
        } else if (label === labels.command[7]) {
          for (let i = 1; i <= 5; i++) cli.push("```bash", `${command.bin} ${command.path} ${i}`, "```", "");
        } else cli.push("–", "");
      }
    }

    const config = [
      "# Configuration",
      "",
      "| Key | Type | Default | Values |",
      "| --- | --- | --- | --- |",
      ...SETTINGS_SCHEMA.map((def) => `| \`${def.key}\` | ${def.type} | \`${def.default}\` | ${(def.values ?? []).map((v) => `\`${v}\``).join(", ") || "–"} |`),
      "",
      ...facts.env.map((name) => `- \`${name}\``),
      "",
    ];

    const exit = ["# Exit codes", "", "| Code | Name | Meaning |", "| --- | --- | --- |", ...exitCodeDescriptions.map((e) => `| ${e.code} | \`${e.name}\` | – |`), ""];

    const mcp = ["# MCP", ""];
    const mcpSection = (heading: string, fields: string[]) => {
      mcp.push(`### ${heading}`, "");
      for (const label of labels.mcp.slice(0, -1)) mcp.push(`**${label}.** ${label === labels.mcp[1] ? fields.map((f) => `\`${f}\``).join(", ") || "–" : "–"}`, "");
      mcp.push(`**${labels.mcp[labels.mcp.length - 1]}.**`, "", ...[1, 2, 3, 4, 5].map((i) => `- example ${i}`), "");
    };
    for (const tool of facts.tools) mcpSection(`Tool \`${tool.name}\``, tool.fields);
    for (const uri of facts.resources) mcpSection(`Resource \`${uri}\``, []);
    for (const name of facts.prompts) mcpSection(`Prompt \`${name}\``, []);

    const tui = [
      "# TUI",
      "",
      "| Module | Id | Keys |",
      "| --- | --- | --- |",
      ...facts.screens.map((s) => `| ${s.titles[language]} | \`${s.id}\` | ${s.keys.map((k) => `\`${k}\``).join(" ") || "–"} |`),
      "",
      ...facts.globalKeys.map((k) => `- \`${k}\``),
      "",
    ];

    const files: Record<string, string> = {
      "cli.md": cli.join("\n"),
      "configuration.md": config.join("\n"),
      "exit-codes.md": exit.join("\n"),
      "mcp.md": mcp.join("\n"),
      "tui.md": tui.join("\n"),
    };
    for (const name of DOC_FILES) put(`${folder}/${name}`, files[name] ?? `# ${name}\n`);
    put(COMMAND_MAPS[language], ["# Map", "", ...facts.commands.map((c) => `### \`${c.path}\``), ""].join("\n"));
  }
  return root;
}

/** Applies a text change to one generated file and returns the new missing list. */
function mutate(root: string, language: DocsLanguage, file: string, change: (text: string) => string): CoverageItem[] {
  const path = join(root, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
  return measureEdition(SAMPLE, language, { docsRoot: root }).missing;
}

// SPECSFY: SPEC-0025 AC-004 US-002 FR-002
test("the meter measures 100% on a complete manual", () => {
  const root = writeCompleteManual(SAMPLE);
  for (const language of DOCS_LANGUAGES) {
    const report = measureEdition(SAMPLE, language, { docsRoot: root });
    expect(report.missing.slice(0, 10)).toEqual([]);
    expect(report.percent).toBe(100);
    expect(report.total).toBeGreaterThan(500);
  }
});

// SPECSFY: SPEC-0025 AC-005 US-002 FR-002
test("the meter reports a missing option with its command and file", () => {
  const root = writeCompleteManual(SAMPLE);
  const command = editionFacts(SAMPLE).commands.find((c) => c.options.length > 0 && c.path.includes(" "))!;
  const option = command.options[0]!;
  const file = `${DOC_FOLDERS[SAMPLE]}/cli.md`;
  const missing = mutate(root, "pt-BR", file, (text) => {
    const start = text.indexOf(`### \`${command.bin} ${command.path}\`\n`);
    const end = text.indexOf("\n### ", start + 1);
    const section = text.slice(start, end).replace(`| \`${option}\` | – |\n`, () => "");
    return text.slice(0, start) + section + text.slice(end);
  });
  expect(missing).toEqual([{ kind: "option", file, item: `${command.path} ${option}` }]);
});

// SPECSFY: SPEC-0025 AC-005 US-002 FR-002
test("the meter reports a missing command in the manual and in the map", () => {
  const root = writeCompleteManual(SAMPLE);
  const command = editionFacts(SAMPLE).commands.find((c) => c.path === "doctor")!;
  const file = `${DOC_FOLDERS[SAMPLE]}/en/cli.md`;
  mutate(root, "en", COMMAND_MAPS.en, (text) => text.replace("### `doctor`\n", () => ""));
  const missing = mutate(root, "en", file, (text) => text.replace(`### \`${command.bin} doctor\`\n`, () => "### `removed`\n"));
  const kinds = missing.filter((item) => item.item.startsWith("doctor")).map((item) => item.kind);
  expect(kinds).toContain("command");
  expect(missing).toContainEqual({ kind: "map", file: COMMAND_MAPS.en, item: "doctor" });
  expect(missing.some((item) => item.kind === "parity-heading")).toBe(true);
});

// SPECSFY: SPEC-0019 AC-006 US-002 FR-002
// SPECSFY: SPEC-0025 AC-006 US-002 FR-002
test("the meter reports repeated examples, a missing exit code and a missing settings value", () => {
  const root = writeCompleteManual(SAMPLE);
  const facts = editionFacts(SAMPLE);
  const command = facts.commands.find((c) => c.exitCodes.length > 0)!;
  const code = command.exitCodes[0]!;
  const file = `${DOC_FOLDERS[SAMPLE]}/cli.md`;
  const missing = mutate(root, "pt-BR", file, (text) => {
    const start = text.indexOf(`### \`${command.bin} ${command.path}\`\n`);
    const end = text.indexOf("\n### ", start + 1);
    const section = text
      .slice(start, end)
      .replace(`\`${code}\``, () => "–")
      .replace(`${command.bin} ${command.path} 2\n`, () => `${command.bin} ${command.path} 1\n`);
    return text.slice(0, start) + section + text.slice(end);
  });
  expect(missing).toContainEqual({ kind: "command-exit-code", file, item: `${command.path} ${code}` });
  expect(missing).toContainEqual({ kind: "examples", file, item: `${command.path} (4 distinct of 5)` });

  const configFile = `${DOC_FOLDERS[SAMPLE]}/configuration.md`;
  const after = mutate(root, "pt-BR", configFile, (text) => text.replace("`day`, ", () => ""));
  expect(after).toContainEqual({ kind: "setting-value", file: configFile, item: "tui.theme: day" });
});

// SPECSFY: SPEC-0025 AC-006 US-002 FR-002
test("the meter reports a missing MCP field, TUI key and environment variable", () => {
  const root = writeCompleteManual(SAMPLE);
  const facts = editionFacts(SAMPLE);
  const tool = facts.tools.find((t) => t.fields.includes("operation"))!;
  const mcpFile = `${DOC_FOLDERS[SAMPLE]}/mcp.md`;
  const field = tool.fields[tool.fields.length - 1]!;
  const mcpMissing = mutate(root, "pt-BR", mcpFile, (text) => {
    const start = text.indexOf(`### Tool \`${tool.name}\``);
    const end = text.indexOf("\n### ", start + 1);
    return text.slice(0, start) + text.slice(start, end).replaceAll(`\`${field}\``, () => "x") + text.slice(end);
  });
  expect(mcpMissing).toContainEqual({ kind: "mcp-field", file: mcpFile, item: `${tool.name}.${field}` });

  const tuiFile = `${DOC_FOLDERS[SAMPLE]}/tui.md`;
  const tuiMissing = mutate(root, "pt-BR", tuiFile, (text) => text.replace(/^(\| Doctor \| `doctor` \| .*)`f` /m, (_, head: string) => head));
  expect(tuiMissing).toContainEqual({ kind: "tui-key", file: tuiFile, item: "doctor f" });

  const configFile = `${DOC_FOLDERS[SAMPLE]}/configuration.md`;
  const env = facts.env[0]!;
  const envMissing = mutate(root, "pt-BR", configFile, (text) => text.replace(`- \`${env}\`\n`, () => ""));
  expect(envMissing).toContainEqual({ kind: "env", file: configFile, item: env });
});

// SPECSFY: SPEC-0025 AC-006 US-002 FR-002
test("the meter counts a missing folder as 0%", () => {
  const root = writeCompleteManual(SAMPLE);
  rmSync(join(root, DOC_FOLDERS[SAMPLE]), { recursive: true, force: true });
  for (const language of DOCS_LANGUAGES) {
    const report = measureEdition(SAMPLE, language, { docsRoot: root });
    expect(report.covered).toBe(0);
    expect(report.percent).toBe(0);
    expect(report.missing.length).toBe(report.total);
  }
});
