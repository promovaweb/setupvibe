/**
 * Commands of the WSL edition: `doctor`, `init` and `distro` from the shared
 * virtualization table, plus `list` and `check` as the common verbs of every
 * edition. `init --dry-run` comes from the same plan as the execution.
 */
import { executeVirtual, wslCommands } from "../shared/commands/virtualization.ts";
import type { Command } from "../shared/core/cli/registry.ts";
import { ExitCode } from "../shared/core/app/exit-codes.ts";
import { manifest } from "../shared/core/app/manifest.ts";

const list: Command = {
  name: "list",
  description: "List the distributions registered on this Windows host.",
  options: [{ name: "--available", description: "List the images offered for installation." }],
  exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.UNSUPPORTED_SYSTEM],
  run: ctx => executeVirtual("wsl", ["distro", "list"], [], { available: ctx.options.available }),
};

const check: Command = {
  name: "check",
  description: "Check that Windows is ready to run WSL 2 distributions. Exits with 10 when it is not.",
  exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM],
  examples: [`${manifest.bin} check`],
  run: async () => {
    const result = await executeVirtual("wsl", ["doctor"]);
    return { ...result, code: (result.data as { ready: boolean }).ready ? ExitCode.SUCCESS : ExitCode.PARTIAL };
  },
};

/** Command tree of the WSL edition (W hosts the same `distro` commands through the `wsl` capability). */
export const wslHostCommands: Command[] = [...wslCommands, list, check];
