/**
 * Spec 0043, FR-002: the examples of the help name the edition once, and it
 * is the edition of the command. A source example may name any edition
 * (`setupvibe server service status`); shown under another edition, the
 * help and the `--skill` text replace it with the current one instead of
 * putting the current one in front of it.
 */
import "../../main.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import "../../omarchy/src/edition.ts";
import { describe, expect, test } from "bun:test";
import { EDITIONS, withEdition, type EditionId } from "../core/app/edition";
import { qualifyExample } from "../core/app/manifest";
import { root } from "../core/cli/commands";
import { renderHelp } from "../core/cli/help";
import { skillText } from "../core/skill/index";
import type { Command } from "../core/cli/registry";

const EDITION_WORD = new RegExp(`^setupvibe (${EDITIONS.join("|")})\\b`);
const strip = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, "");

/** Every command of the tree with its path, for one edition. */
function walk(command: Command, path: string[] = [], out: Array<{ path: string[]; command: Command }> = []) {
  for (const sub of command.subcommands ?? []) {
    out.push({ path: [...path, sub.name], command: sub });
    walk(sub, [...path, sub.name], out);
  }
  return out;
}

/** What is wrong with one shown example: a repeated edition or one other than the command's. */
function problem(line: string, id: EditionId, path: string[]): string | undefined {
  const words = line.trim().split(/\s+/);
  if (words[0] !== "setupvibe") return undefined;
  if (path[0] === "edition") return (EDITIONS as readonly string[]).includes(words[1] ?? "") ? `edition in a command without edition: ${line}` : undefined;
  if (words[1] !== id) return `edition ${words[1]} instead of ${id}: ${line}`;
  if ((EDITIONS as readonly string[]).includes(words[2] ?? "")) return `edition repeated: ${line}`;
  return undefined;
}

describe("SPEC-0043 FR-002: examples of the help", () => {
  // SPECSFY: SPEC-0043 AC-004 US-002 FR-002
  test("AC-004: linux service --help shows each example with linux once", () => {
    const help = strip(withEdition("linux", () => renderHelp(root, ["service"], root.subcommands!.find((c) => c.name === "service")!)));
    const section = help.split("Examples")[1]!.split("Exit codes")[0]!;
    const lines = section.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("setupvibe"));
    expect(lines).toEqual(["setupvibe linux service install --dry-run", "setupvibe linux service status", "setupvibe linux service url"]);
  });

  // SPECSFY: SPEC-0043 AC-005 US-002 FR-002
  test("AC-005: the whole tree, in every edition, shows no repeated edition and no edition other than the command's, in --help and in --skill", () => {
    const problems: string[] = [];
    for (const id of EDITIONS) {
      withEdition(id, () => {
        for (const { path, command } of walk(root)) {
          if (!command.examples?.length) continue;
          const help = strip(renderHelp(root, path, command));
          const shown = (help.split("\nExamples")[1] ?? "").split("\nExit codes")[0]!.split("\n");
          for (const line of shown) {
            const found = problem(line, id, path);
            if (found) problems.push(`${id} ${path.join(" ")} --help: ${found}`);
          }
        }
        for (const line of strip(skillText(root, "reference")).split("\n")) {
          const words = line.trim().split(/\s+/);
          if (words[0] === "setupvibe" && (EDITIONS as readonly string[]).includes(words[1] ?? "") && (EDITIONS as readonly string[]).includes(words[2] ?? "")) problems.push(`${id} --skill: edition repeated: ${line.trim()}`);
        }
      });
    }
    expect(problems).toEqual([]);
  });

  // SPECSFY: SPEC-0043 AC-006 US-002 FR-002
  test("AC-006: qualifyExample replaces a named edition, adds the edition to a bare example and leaves commands without edition alone", () => {
    withEdition("linux", () => {
      expect(qualifyExample("setupvibe server service status", ["service", "status"])).toBe("setupvibe linux service status");
      expect(qualifyExample("setupvibe linux service install --dry-run", ["service", "install"])).toBe("setupvibe linux service install --dry-run");
      expect(qualifyExample("setupvibe doctor --json", ["doctor"])).toBe("setupvibe linux doctor --json");
      expect(qualifyExample("setupvibe edition set server", ["edition", "set"])).toBe("setupvibe edition set server");
      expect(qualifyExample("printf %s x | setupvibe server user create dev --password-stdin", ["user", "create"])).toBe("printf %s x | setupvibe linux user create dev --password-stdin");
    });
    expect(EDITION_WORD.test("setupvibe server x")).toBe(true);
  });
});
