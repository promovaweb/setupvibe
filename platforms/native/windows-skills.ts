/** Liga o catálogo de skills e o passthrough do Vercel ao npx do Node nativo. */
import { delimiter, dirname } from "node:path";
import desktop from "../../desktop/inventory.json" with { type: "json" };
import { error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { ecosystemSkillCommand } from "../../shared/commands/ecosystem.ts";
import type { Command, Context } from "../../shared/core/cli/registry.ts";
import { fetchVercel, operateSkills, vercelArgs, type Agent, type Scope, type SkillAction } from "../../shared/ecosystem/skills.ts";
import { statePath } from "../../shared/state/store.ts";

import type { Host } from "./host.ts";
import { npmCli } from "./windows.ts";

export function windowsNpxLauncher(host: Host) {
  const node = host.which("node");
  const cli = npmCli(host, "npx");
  if (!node || !cli) throw error.notFound("Prepare Node e npx com setupvibe windows install node.");
  // Usar o script JS evita reinterpretar argumentos da pessoa por cmd.exe.
  return [node, cli];
}

export function windowsSkillCommand(getHost: (ctx: Context) => Host): Command {
  return { ...ecosystemSkillCommand, subcommands: ecosystemSkillCommand.subcommands!.map(cmd => ({
    ...cmd, run: async (ctx: Context) => {
      const host = getHost(ctx);
      const version = desktop.items.find(i => i.id === "skills")!.version;
      const fetchRequired = ["install", "update", "vercel"].includes(cmd.name);
      let launcher: string[] = ["node", "npx-cli.js"];
      if (fetchRequired && (!ctx.options["dry-run"] || host.which("npx.cmd") && host.which("node"))) launcher = windowsNpxLauncher(host);
      const env = { PATH: [dirname(launcher[0]!), process.env.PATH].filter(Boolean).join(delimiter) };
      if (cmd.name === "vercel") {
        const argv = [...launcher, "--yes", `--package=skills@${version}`, "--", "skills", ...ctx.args];
        const proc = Bun.spawn(argv, { env: { ...process.env, ...env }, stdin: ctx.interactive && !ctx.json ? "inherit" : "ignore",
          stdout: ctx.json ? "pipe" : "inherit", stderr: "inherit" });
        const output = ctx.json ? await new Response(proc.stdout as ReadableStream).text() : undefined;
        const exitCode = await proc.exited;
        return { code: exitCode ? ExitCode.PARTIAL : ExitCode.SUCCESS, data: { exitCode, output }, text: "" };
      }
      return operateSkills({ action: cmd.name as SkillAction, id: ctx.args[0], agent: (ctx.options.agent ?? "codex") as Agent,
        scope: (ctx.options.scope ?? "project") as Scope, dryRun: !!ctx.options["dry-run"] }, {
        edition: "windows", system: host.detected, project: process.cwd(), home: host.home, state: statePath(),
        claudeHome: process.env.CLAUDE_CONFIG_DIR, cliVersion: version, launcher,
        fetch: (skill, path) => fetchVercel([...launcher, ...vercelArgs(skill, version)], skill, path, env),
      });
    },
  })) };
}
