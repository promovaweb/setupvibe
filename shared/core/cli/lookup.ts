/**
 * Lookups in the command tree of one edition, for the MCP tools and the TUI
 * actions that run the CLI: whether a command exists there and which options
 * and arguments it accepts. Getters of a command (options, examples) read the
 * active edition, so every read happens inside `withEdition`.
 */
import { withEdition, type EditionId } from "../app/edition.ts";
import { root } from "./commands.ts";
import type { Command } from "./registry.ts";

function find(commands: readonly Command[] | undefined, path: readonly string[]): Command | undefined {
  const [head, ...rest] = path;
  const command = commands?.find((c) => c.name === head);
  return command && rest.length ? find(command.subcommands, rest) : command;
}

/** What the command at `path` of edition `id` accepts, or undefined when the edition has no such command. */
export function commandShape(id: EditionId, path: readonly string[]): { options: string[]; arguments: string[] } | undefined {
  return withEdition(id, () => {
    const command = find(root.subcommands, path);
    if (!command) return undefined;
    return { options: (command.options ?? []).map((o) => o.name), arguments: (command.arguments ?? []).map((a) => a.name) };
  });
}

/** True when edition `id` has the command at `path` and, when given, the option. */
export function commandAccepts(id: EditionId, path: readonly string[], option?: string): boolean {
  const shape = commandShape(id, path);
  return !!shape && (option === undefined || shape.options.includes(option));
}
