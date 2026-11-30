/** Oferece os verbos comuns da edição WSL por meio do adaptador do host. */
import { executeVirtual, wslCommands } from "../shared/commands/virtualization.ts";
import type { Command } from "../shared/core/cli/registry.ts";
import { ExitCode } from "../shared/core/app/exit-codes.ts";
import { DRY_RUN_OPTION } from "../shared/commands/execute.ts";

const list: Command = {
  name: "list",
  description: "Lista as distribuições instaladas no host Windows.",
  options: [{ name: "--available", description: "Lista as imagens oferecidas para instalação." }],
  run: ctx => executeVirtual("wsl", ["distro", "list"], [], { available: ctx.options.available }),
};
const check: Command = {
  name: "check",
  description: "Verifica se o subsistema Windows está pronto para executar distribuições.",
  run: async () => {
    const result = await executeVirtual("wsl", ["doctor"]);
    return { ...result, code: (result.data as { ready: boolean }).ready ? ExitCode.SUCCESS : ExitCode.PARTIAL };
  },
};

/** O dry-run apenas consulta o host. A execução usa o mesmo init oferecido pela TUI. */
export const wslHostCommands: Command[] = [...wslCommands.map((command): Command => {
  if (command.name !== "init") return command;
  return {
    ...command, options: [...(command.options ?? []), DRY_RUN_OPTION],
    run: async ctx => {
      if (!ctx.options["dry-run"]) return command.run!(ctx);
      const system = await executeVirtual("wsl", ["doctor"]);
      const name = ctx.args[0] ?? "Debian";
      const steps = ["Verificar virtualização e reinício pendente", "Habilitar WSL 2 se necessário", `Criar ou adotar a distribuição ${name}`];
      return { data: { edition: "wsl", dryRun: true, name, system: system.data, steps }, text: steps.join("\n") };
    },
  };
}), list, check];
