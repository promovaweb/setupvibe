/**
 * Version choice of the languages installed by mise (spec 0077, PR #1):
 * `languages list`, `languages versions <item>` and `languages set <item> <choice>`.
 *
 * | Command | What it does | Network |
 * | --- | --- | --- |
 * | `languages list` | each language item with its choice, the recommended version and the version this machine has or will get | no |
 * | `languages versions <item>` | the stable lines mise knows for the item, newest first, each with its newest patch | yes (`mise ls-remote`) |
 * | `languages set <item> <choice>` | stores the choice in settings.json (`languages.<edition>.<item>`) after checking it with mise | yes, except for `recommended` |
 *
 * A choice is `recommended`, `latest`, `line:<line>` (`line:22`, `line:3.12`)
 * or `exact:<version>`. Only `recommended` keeps the version pinned and tested
 * in the inventory. Setting a choice installs nothing: `install` or `update`
 * of the item brings the version, and the output says which command to run.
 * The TUI item screen and the web item page run this same command.
 */
import { manifest } from "../core/app/manifest.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { color } from "../core/cli/format.ts";
import type { Command, Result } from "../core/cli/registry.ts";
import { ChoiceError, formatChoice, languageItems, languageRows, lineDepth, miseTool, parseChoice, resolveChoice, versionLines, writeChoice, type LanguageChoice } from "../languages.ts";
import { languageDeps, machine, type Machine } from "./inventory.ts";

const isResult = (m: Machine | Result): m is Result => "text" in m;

/** Choice forms accepted by `set`, for the help and the usage errors. */
const CHOICE_FORMS = "recommended, latest, line:<line> (line:22, line:3.12) or exact:<version>";

/** Parses the choice typed by the person; undefined when it has no known form. */
export function typedChoice(text: string): LanguageChoice | undefined {
  const raw = text.trim();
  if (raw === "recommended") return { policy: "recommended" };
  const parsed = parseChoice(raw);
  return parsed.policy === "recommended" ? undefined : parsed;
}

/** The language item `id` of this machine, or the usage Result that lists the accepted ids. */
function languageItem(m: Machine, id: string | undefined) {
  const items = languageItems(m.base, m.system);
  const item = items.find((i) => i.id === id);
  if (item) return item;
  return { code: ExitCode.NOT_FOUND, data: { error: `Not a language item installed by mise here: ${id ?? ""}.`, items: items.map((i) => i.id) }, text: `✗ Not a language item installed by mise here: ${id ?? ""}. Items: ${items.map((i) => i.id).join(", ")}.` } satisfies Result;
}

const listCommand: Command = {
  name: "list",
  description: "Show each language installed by mise with its version choice, the recommended version and the version this machine has or will get.",
  exitCodes: [ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} languages list`, `${manifest.bin} languages list --json`],
  run: async () => {
    const m = machine(false);
    if (isResult(m)) return m;
    const rows = languageRows(m.base, manifest.edition, m.system, m.selection);
    return {
      data: { languages: rows },
      text: () =>
        rows
          .map((r) => `  ${r.id.padEnd(10)} ${r.choice.padEnd(18)} ${r.effective.padEnd(12)} ${color.dim(`recommended ${r.recommended}`)}${r.pinned ? "" : color.warn("  no pinned hash")}`)
          .join("\n"),
    };
  },
};

const versionsCommand: Command = {
  name: "versions",
  description: "Show the stable lines mise knows for one language, newest first, each with its newest patch.",
  arguments: [{ name: "item", description: "Language item id, as languages list shows it.", required: true }],
  options: [{ name: "--limit", argument: { name: "n" }, description: "Lines to show (default 12)." }],
  exitCodes: [ExitCode.NOT_FOUND, ExitCode.NETWORK_OR_API, ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} languages versions node`, `${manifest.bin} languages versions python --json`],
  run: async (ctx) => {
    const m = machine(false);
    if (isResult(m)) return m;
    const item = languageItem(m, ctx.args[0]);
    if ("code" in item) return item;
    const tool = miseTool(item, m.system)!;
    let all: string[];
    try {
      all = await languageDeps.query(m.system).lsRemote(tool);
    } catch (e) {
      return { code: ExitCode.NETWORK_OR_API, data: { error: (e as Error).message }, text: `✗ ${(e as Error).message}` };
    }
    const limit = Math.max(1, Number.parseInt(String(ctx.options.limit ?? "12"), 10) || 12);
    const lines = versionLines(all, lineDepth(item.id)).slice(0, limit);
    return {
      data: { id: item.id, tool, recommended: item.version, lines },
      text: () => [`${item.name} (${tool}) · recommended ${item.version}`, ...lines.map((l) => `  line:${l.line.padEnd(8)} ${l.latest}`)].join("\n"),
    };
  },
};

const setCommand: Command = {
  name: "set",
  description: "Choose the version of one language: recommended, latest, one line or one exact version. Installs nothing; install or update brings it.",
  arguments: [
    { name: "item", description: "Language item id, as languages list shows it.", required: true },
    { name: "choice", description: `The choice: ${CHOICE_FORMS}.`, required: true },
  ],
  exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.NETWORK_OR_API, ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} languages set node line:22`, `${manifest.bin} languages set python exact:3.12.7`, `${manifest.bin} languages set go latest`, `${manifest.bin} languages set node recommended`],
  run: async (ctx) => {
    const m = machine(false);
    if (isResult(m)) return m;
    const item = languageItem(m, ctx.args[0]);
    if ("code" in item) return item;
    const choice = typedChoice(ctx.args[1] ?? "");
    if (!choice) return { code: ExitCode.USAGE, data: { error: `Unknown choice: ${ctx.args[1] ?? ""}.`, accepted: CHOICE_FORMS }, text: `✗ Unknown choice: ${ctx.args[1] ?? ""}. Use ${CHOICE_FORMS}.` };
    let version = item.version;
    try {
      // Checked with mise before it is stored: a line without stable versions or an unknown exact version is refused here, not at install time.
      version = (await resolveChoice(item, miseTool(item, m.system)!, choice, languageDeps.query(m.system))).version;
    } catch (e) {
      const usage = e instanceof ChoiceError;
      return { code: usage ? ExitCode.USAGE : ExitCode.NETWORK_OR_API, data: { error: (e as Error).message }, text: `✗ ${(e as Error).message}` };
    }
    const file = writeChoice(manifest.edition, item.id, choice);
    const installed = m.selection.find((s) => s.id === item.id)?.version;
    const next = installed ? (installed === version ? undefined : `${manifest.bin} ${manifest.edition} update ${item.id}`) : `${manifest.bin} ${manifest.edition} install ${item.id}`;
    const pinned = choice.policy === "recommended";
    return {
      data: { id: item.id, choice: formatChoice(choice), version, recommended: item.version, pinned, settings: file, ...(installed ? { installed } : {}), ...(next ? { next } : {}) },
      text: () =>
        [
          `${color.ok("✓")} ${item.name}: ${formatChoice(choice)} → ${version}${pinned ? "" : color.warn(" (no pinned hash in the inventory)")}`,
          next ? `  Next: ${next}` : `  ${color.dim("Already installed at this version.")}`,
        ].join("\n"),
    };
  },
};

/** `languages`, for the editions that install languages with mise (not Windows nor WSL). */
export const languagesCommand: Command = {
  name: "languages",
  description: "Choose the version of the languages installed by mise (Node.js, Python, Go, Ruby, PHP, Rust, .NET...).",
  subcommands: [listCommand, versionsCommand, setCommand],
  examples: [`${manifest.bin} languages list`, `${manifest.bin} languages versions node`, `${manifest.bin} languages set node line:22`],
};
