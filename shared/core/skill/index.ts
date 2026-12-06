/**
 * Documentation embedded in the binary (`--skill`).
 *
 * The files in `desktop/docs/` or `server/docs/` enter the executable as text
 * at build time, registered by the edition entry point. An AI
 * agent can run `<bin> --skill` and receive the whole documentation without
 * access to the repository: overview, CLI, TUI, MCP, configuration, exit
 * codes and the inventory, generated from the embedded inventory.json. The CLI section ends with the reference generated from the command
 * registry, so it never drifts from what the parser accepts.
 */
import { docsLanguage, edition, type DocsLanguage } from "../app/edition.ts";
import { manifest, commandPrefix, qualifyExample } from "../app/manifest.ts";
import { exitCodeDescriptions } from "../app/exit-codes.ts";
import { GLOBAL_OPTIONS, SKILL_TOPICS, type Command, type OptionDefinition } from "../cli/registry.ts";
import { inventoryMarkdown, type Inventory } from "../../inventory.ts";

/** Topics accepted by `--skill <topic>` and by the MCP tool/resource `skill`. */
export { SKILL_TOPICS };
export type SkillTopic = (typeof SKILL_TOPICS)[number];

/**
 * Removes the screenshot lines of the Markdown sources: a terminal or an agent
 * reading `--skill` cannot show the image, and its relative path means
 * nothing outside the repository. A line holding only images goes away with
 * the blank line that follows it.
 */
export function withoutImages(text: string): string {
  return text.replace(/^[ \t]*(?:!\[[^\]\n]*\]\([^)\n]*\)[ \t]*)+(?:\r?\n(?:[ \t]*\r?\n)?|$)/gm, "");
}

function substitute(text: string): string {
  return withoutImages(text)
    .replaceAll("{{bin}}", `${manifest.bin} ${manifest.edition}`)
    .replaceAll("{{title}}", manifest.title)
    .replaceAll("{{version}}", manifest.version)
    .replaceAll("{{BIN}}", manifest.envPrefix);
}

function optionAsMarkdown(o: OptionDefinition): string {
  const names = [...(o.aliases ?? []), o.name].map((n) => `\`${n}\``).join(", ");
  const arg = o.argument ? ` \`${o.argument.optional ? `[${o.argument.name}]` : `<${o.argument.name}>`}\`` : "";
  const values = o.argument?.values ? ` Values: ${o.argument.values.join(", ")}.` : "";
  return `- ${names}${arg}: ${o.required ? "Required. " : ""}${o.description}${values}`;
}

/** Command reference in Markdown, generated from the registry. */
export function commandReference(root: Command): string {
  const lines: string[] = ["## Reference generated from the command registry", ""];
  lines.push("### Global options", "");
  for (const o of GLOBAL_OPTIONS.filter((x) => !x.hidden)) lines.push(optionAsMarkdown(o));
  lines.push("");

  const visit = (c: Command, path: string[]) => {
    if (c.hidden) return;
    const name = [commandPrefix(path), ...path].join(" ");
    lines.push(`### \`${name}\``, "", c.description, "");
    if (c.longDescription) lines.push(c.longDescription.replace(/\n/g, " "), "");
    if (c.arguments?.length) {
      lines.push("Arguments:", "");
      for (const a of c.arguments) {
        const mark = a.required ? `<${a.name}>` : `[${a.name}]`;
        lines.push(`- \`${mark}\`: ${a.description}${a.values ? ` Values: ${a.values.join(", ")}.` : ""}`);
      }
      lines.push("");
    }
    if (c.options?.filter((o) => !o.hidden).length) {
      lines.push("Options:", "");
      for (const o of c.options.filter((x) => !x.hidden)) lines.push(optionAsMarkdown(o));
      lines.push("");
    }
    if (c.exitCodes?.length) {
      const names = exitCodeDescriptions.filter((d) => c.exitCodes?.includes(d.code)).map((d) => `${d.code} (${d.name})`);
      lines.push(`Exit codes besides 0, 1 and 2: ${names.join(", ")}.`, "");
    }
    if (c.interactive) lines.push("Requires an interactive terminal or `--stdin`/`--yes` as applicable.", "");
    if (c.examples?.length) {
      lines.push("Examples:", "", "```bash");
      for (const e of c.examples) lines.push(qualifyExample(e, path));
      lines.push("```", "");
    }
    for (const s of c.subcommands ?? []) visit(s, [...path, s.name]);
  };
  for (const s of root.subcommands ?? []) visit(s, [s.name]);
  return lines.join("\n");
}

/** Returns the requested section or the whole documentation. */
export function skillText(root: Command, topic?: string, language: DocsLanguage = docsLanguage()): string {
  const { overview, cli: cliDoc, tui: tuiDoc, mcp: mcpDoc, config: configDoc, exitCodes: exitCodesDoc, troubleshooting, migration } = edition().docs[language];
  const sections: Record<SkillTopic, () => string> = {
    reference: () => commandReference(root),
    cli: () => `${substitute(cliDoc)}\n\n${commandReference(root)}`,
    tui: () => substitute(tuiDoc),
    mcp: () => substitute(mcpDoc),
    config: () => substitute(configDoc),
    "exit-codes": () => substitute(exitCodesDoc),
    troubleshooting: () => substitute(troubleshooting),
    migration: () => substitute(migration),
    inventory: () => inventoryMarkdown(edition().inventory as Inventory, language),
  };
  if (topic) {
    const fn = sections[topic as SkillTopic];
    if (!fn) throw new Error(`Unknown topic: ${topic}. Accepted: ${SKILL_TOPICS.join(", ")}.`);
    return fn().trimEnd();
  }
  const header =
    `<!-- Embedded documentation of ${manifest.bin} v${manifest.version}. Generated by "${manifest.bin} ${manifest.edition} --skill". -->\n\n` +
    substitute(overview);
  return [header, ...SKILL_TOPICS.filter((t) => t !== "reference").map((t) => sections[t]())].join("\n\n---\n\n").trimEnd();
}
