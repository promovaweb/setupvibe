/** Install the inventory and shell files under the working user's UID. */
import { join } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context, Result } from "../core/cli/registry.ts";
import { manifest } from "../core/app/manifest.ts";
import { doctorCommand } from "../commands/maintenance.ts";
import { runSteps, type Runner, type Step } from "../exec/runner.ts";
import { itemSteps, miseSteps, miseShims, miseCmd } from "../install/methods.ts";
import type { Inventory } from "../inventory.ts";
import { shellSteps, agentAliasesEnabled, applyBlock } from "../shell/config.ts";
import { readState, writeState } from "../state/store.ts";
import { acquireLock } from "../state/lock.ts";
import type { LinuxAccount } from "../users/accounts.ts";

export type RemoteSystem = "debian" | "ubuntu";
export type GitIdentity = { name?: string; email?: string };

export async function applyRemote(steps: Step[], runner: Runner, progress?: (message: string) => void) {
  for (const step of steps) {
    progress?.(step.description);
    const [result] = await runSteps([step], runner);
    if (result?.status === "fail") {
      const detail = ["create-user", "ssh-key", "git-identity"].includes(step.id) ? "" : " " + result.message;
      throw new AppError(ExitCode.PARTIAL, "Failed at " + step.id + "." + detail);
    }
  }
}

export function inventoryItem(inventory: Inventory, id: string) {
  const item = inventory.items.find(i => i.id === id);
  if (!item) throw error.config("Remote inventory is missing " + id + ".");
  return item;
}

export function workPath(home: string) {
  return [join(home, ".local", "bin"), miseShims(home), "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":");
}

/** sshd runs a remote command via zsh -c, which reads .zshenv and skips .zshrc. */
export function remoteSshPathStep(home: string): Step {
  const body = [
    "if [[ ! -o interactive ]]; then",
    '  path=( "${(@)path:#"$HOME/.local/bin"}" )',
    '  path=( "$HOME/.local/bin" "$HOME/.local/share/mise/shims" "${(@)path:#"$HOME/.local/share/mise/shims"}" )',
    "fi",
  ].join("\n");
  return {
    id: "remote-ssh-path", description: "Set the working user's PATH for non-interactive Zsh sessions",
    commands: [], action: async () => applyBlock(join(home, ".zshenv"), body, home),
  };
}

export async function prepareEnvironment(ctx: Context, runner: Runner, inventory: Inventory, account: LinuxAccount, system: RemoteSystem, git: GitIdentity): Promise<Result> {
  if (process.getuid?.() !== account.uid || !account.uid || process.env.HOME !== account.home) throw error.permission("Run the user phase with the working user's UID and HOME.");
  const release = acquireLock();
  if (!release) throw new AppError(ExitCode.LOCKED, "Another SetupVibe run owns the working user's lock.");
  try {
    const config = readState<Record<string, unknown>>("config.json", {});
    const home = account.home;
    const arch = process.arch;
    const mise = miseSteps(inventoryItem(inventory, "mise"), system, arch, home);
    const starship = itemSteps(inventoryItem(inventory, "starship"), system, { arch, home, inventory });
    const shell = shellSteps({ system, edition: "remote", home, user: account.name, zsh: true, tmux: false, starship: true, agentAliases: agentAliasesEnabled(config) })
      .filter(step => step.id !== "login-shell");
    const gitCommands = [];
    for (const key of ["name", "email"] as const) {
      const current = await runner.exec({ argv: ["git", "config", "--global", "--get", "user." + key] });
      if (current.code === 1 && git[key]) gitCommands.push({ argv: ["git", "config", "--global", "user." + key, git[key]!] });
      else if (current.code !== 0 && current.code !== 1) throw error.config("Cannot read the working user's Git identity.");
    }
    const verify = [
      [miseCmd(home), "--version"], ["git", "--version"], ["zsh", "--version"],
      ["starship", "--version"], ["tailscale", "version"],
    ].map(argv => ({ argv, env: { PATH: workPath(home) } }));
    await applyRemote([...mise, ...starship, ...shell, remoteSshPathStep(home),
      { id: "git-identity", description: "Fill missing Git identity fields", commands: gitCommands },
      { id: "base-check", description: "Verify Remote tools as the working user", commands: verify },
    ], runner, ctx.json ? undefined : ctx.stderr);
    writeState("config.json", { ...config, user: account.name, edition: "remote", system,
      init: { done: true, at: new Date().toISOString(), version: manifest.version, system, prerequisites: inventory.items.filter(i => i.initOnly).map(i => i.id) },
    });
    return await doctorCommand.run!({ ...ctx, options: {}, path: ["doctor"] });
  } finally { release(); }
}
