import { basename } from "node:path";
import { output } from "./cli/output.ts";
import { runCli, printErrorJson } from "./cli/index.ts";
import { readSettings, getPath } from "./config/settings.ts";
import { AppError } from "./app/errors.ts";
import { edition, FALLBACK_EDITION, isEdition, selectEdition, type EditionId } from "./app/edition.ts";
import { ExitCode } from "./app/exit-codes.ts";
import { commandOf, doctorPreview, HELP_VERSION_FLAGS, metadataOnly, startup } from "../startup.ts";
import { EDITION_REQUIRED, platformEdition, savedEdition } from "../commands/edition.ts";
import { hasService } from "../commands/service.ts";
import { loadSudoSecret } from "../exec/sudo-secret.ts";

/** Bun uses an internal script path in compiled binaries; argv0 keeps the invoked name. */
export function legacyServerInvocation(argv0 = process.argv0): boolean {
  return basename(argv0) === "setupvibe-server";
}

function fail(argv: string[], error: AppError): number {
  let json = argv.includes("--json");
  try {
    json ||= getPath(readSettings(), "output.format") === "json";
  } catch {
    // Still report the original error if settings are unreadable.
  }
  if (json) printErrorJson("setupvibe", error);
  else process.stderr.write(`✗ ${error.message}\n`);
  return error.code;
}

/** Linux stack commands that the WSL edition sends to the Remote edition inside the distribution. */
export const WSL_LINUX_COMMANDS = ["auto", "install", "update", "remove", "skill", "shell", "user"];

/**
 * Turns the global `--service` option into `service run` on the editions
 * with the service (spec 0029); elsewhere argv stays and the parser refuses
 * the unknown option with USAGE.
 */
export function rewriteServiceOption(argv: readonly string[], id: EditionId): string[] {
  const end = argv.indexOf("--");
  const at = argv.indexOf("--service");
  if (at < 0 || (end >= 0 && at > end) || !hasService(id)) return [...argv];
  return ["service", "run", ...argv.filter((_, i) => i !== at)];
}

/** Dispatches before parsing the edition-specific command tree. */
export async function dispatch(argv: string[], sourceEdition?: EditionId): Promise<number> {
  const explicit = isEdition(argv[0]) ? argv[0] : undefined;
  if (explicit) argv.shift();
  const legacy = legacyServerInvocation() ? "server" : undefined;
  const command = commandOf(argv);
  const tty = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const tui = command === "tui" || (argv.length === 0 && tty);
  let saved: EditionId | undefined;
  try {
    saved = savedEdition(doctorPreview(argv));
  } catch (error) {
    if (!explicit && !legacy && !sourceEdition && !metadataOnly(argv)) {
      return fail(argv, new AppError(ExitCode.CONFIG, `Cannot read the saved edition: ${(error as Error).message}`));
    }
  }
  const implicit = saved ? undefined : platformEdition();
  const selected = explicit ?? legacy ?? sourceEdition ?? saved ?? (tui ? undefined : implicit);
  const chooseEdition = !selected && tui && !metadataOnly(argv);
  const common = command === "edition" || (command === "mcp" && !argv.includes("install")) || command === "completion"
    || (argv.length === 0 && !tty) || metadataOnly(argv, HELP_VERSION_FLAGS);
  if (!selected && !chooseEdition && !common) return fail(argv, new AppError(ExitCode.EDITION_REQUIRED, EDITION_REQUIRED));
  if (!selected && command === "tui" && !tty && !metadataOnly(argv)) {
    return fail(argv, new AppError(ExitCode.NO_TTY, "The TUI needs an interactive terminal."));
  }
  selectEdition(selected ?? FALLBACK_EDITION);
  if (selected) argv.splice(0, argv.length, ...rewriteServiceOption(argv, selected));
  if (saved && selected === saved && !explicit && !legacy && !sourceEdition && !tui && !metadataOnly(argv, HELP_VERSION_FLAGS) && command !== "edition" && command !== "mcp") {
    output.stderr(`Using saved edition: ${saved}.\n`);
  }
  try {
    await startup(argv, edition().id, { chooseEdition, common: !selected && common });
    if (selected === "wsl" && command && WSL_LINUX_COMMANDS.includes(command) && !metadataOnly(argv)) {
      throw new AppError(ExitCode.USAGE, `The WSL edition manages distributions from the Windows host. To work on the Linux stack, run setupvibe remote ${command} inside the distribution.`,
        { edition: "wsl", target: "windows", nextAction: `setupvibe remote ${command}` });
    }
  } catch (error) {
    if (error instanceof AppError) return fail(argv, error);
    throw error;
  }

  const code = await runCli(argv.length ? argv : tty ? ["tui"] : ["--help"], { chooseEdition, mcpEdition: explicit ?? legacy ?? sourceEdition });
  return !argv.length && !tty ? ExitCode.USAGE : code;
}

export async function run(argv: string[], sourceEdition?: EditionId): Promise<never> {
  // The sudo password of a web operation (spec 0036): read the inherited descriptor once, before anything spawns.
  loadSudoSecret();
  process.on("SIGINT", () => process.exit(ExitCode.INTERRUPTED));
  process.exit(await dispatch(argv, sourceEdition));
}
