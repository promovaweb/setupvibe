/** Comandos das edições do SetupVibe para contas e permissões do Linux. */
import { publicKey as readSshKey } from "../users/ssh-key.ts";
import { manifest } from "../core/app/manifest.ts";
import { edition } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { AppError } from "../core/app/errors.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import type { Inventory, System } from "../inventory.ts";
import { detectSystem } from "../system/detect.ts";
import { accountPassword, PASSWORD_STDIN } from "../users/password.ts";
import { listAccounts, readAccountDetails } from "../users/accounts.ts";
import { nopasswdStep, removeNopasswdStep, userCreatePlan, userSudoPlan, validateUserOptions } from "../users/create.ts";
import { readState, writeState } from "../state/store.ts";
import { DRY_RUN_OPTION, executePlan } from "./execute.ts";

const withLinux = (run: (ctx: Context, system: System) => Result | Promise<Result>) => (ctx: Context) => {
  const detected = detectSystem((edition().inventory as Inventory).systems);
  if (process.platform !== "linux" || !detected.system || detected.unsupportedReason) {
    const error = detected.unsupportedReason ?? "User management requires Linux.";
    return { code: ExitCode.UNSUPPORTED_SYSTEM, data: { error }, text: error };
  }
  return run(ctx, detected.system);
};

const nameArg = { name: "name", description: "Linux account name.", required: true };
const noPassword = { name: "--nopasswd", description: "Grant sudo without a password." };
const mutationCodes = [ExitCode.USAGE, ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM, ExitCode.SUDO_PASSWORD];
const usage = (err: unknown) => {
  if (err instanceof AppError) throw err;
  const error = err instanceof Error ? err.message : String(err);
  return { code: ExitCode.USAGE, data: { error }, text: error };
};

const listCommand: Command = {
  name: "list",
  description: "List Linux accounts from NSS or inspect one account by name.",
  arguments: [{ ...nameArg, required: false }],
  exitCodes: [ExitCode.NOT_FOUND, ExitCode.UNSUPPORTED_SYSTEM],
  run: withLinux(async ctx => {
    const users = await listAccounts();
    if (ctx.args.length) {
      const user = users.find(account => account.name === ctx.args[0]);
      if (!user) throw new AppError(ExitCode.NOT_FOUND, "Account not found in NSS.");
      const { password: passwordStatus, ...details } = await readAccountDetails(user.name, new AbortController().signal);
      const account = { ...user, ...details, passwordStatus };
      const text = Object.entries(account).map(([label, value]) => {
        const display = Array.isArray(value) ? value.join(", ") || "none" : value ?? "unavailable";
        return `${label}\t${String(display).replace(/[\x00-\x1f\x7f-\x9f]/g, " ")}`;
      }).join("\n");
      return { data: { account }, text };
    }
    return { data: { users }, text: ["USER\tUID\tGID\tHOME\tSHELL", ...users.map((u) => [u.name, u.uid, u.gid, u.home, u.shell].join("\t"))].join("\n") };
  }),
};

/** A administração de outras contas preserva o usuário de trabalho da instalação. */
function recordMode(name: string, nopasswd: boolean, firstAdmin: boolean): void {
  const config = readState<Record<string, unknown>>("config.json", {});
  if (config.user === name || (firstAdmin && !config.user)) writeState("config.json", { ...config, user: name, nopasswd });
}

/** A TUI fornece o segredo diretamente pela função de leitura, fora das options do CLI. */
export function createLinuxAccount(ctx: Context, getPassword = accountPassword) {
  return withLinux(async (ctx, system) => {
    const name = ctx.args[0] ?? (ctx.interactive && !ctx.json ? (prompt("Linux user name:") ?? "").trim() : "");
    const nopasswd = Boolean(ctx.options.nopasswd);
    const admin = Boolean(ctx.options.sudo) || nopasswd;
    let steps;
    try {
      const options = { name, system, sshKey: readSshKey(ctx.options["ssh-key"] as string | undefined), sudo: admin, nopasswd };
      validateUserOptions(options);
      const password = ctx.options["dry-run"] ? undefined : await getPassword(ctx);
      steps = userCreatePlan({ ...options, password });
    } catch (error) { return usage(error); }
    const result = await executePlan(ctx, "user-create", steps, { user: name });
    if (ctx.options["dry-run"] || result.code !== ExitCode.SUCCESS) return result;
    if (admin) recordMode(name, nopasswd, true);
    const next = `Log in as ${name} with the new account password.`;
    const before = result.text;
    return { ...result, data: { ...(result.data as object), next }, text: () => `${typeof before === "function" ? before() : before}\n${next}` };
  })(ctx);
}

export const createCommand: Command = {
  name: "create",
  description: "Create a Linux account, optionally with sudo or an SSH public key.",
  arguments: [{ ...nameArg, required: false }],
  options: [
    { name: "--ssh-key", argument: { name: "key-or-file" }, description: "SSH public key or file." },
    { name: "--sudo", description: "Grant ordinary sudo." }, noPassword, PASSWORD_STDIN, DRY_RUN_OPTION,
  ],
  exitCodes: [...mutationCodes, ExitCode.INTERRUPTED],
  examples: [`${manifest.bin} user create ana`, `${manifest.bin} user create deploy --sudo`],
  run: ctx => createLinuxAccount(ctx),
};

export const sudoCommand: Command = {
  name: "sudo",
  description: "Grant an existing Linux account sudo, with or without a password.",
  arguments: [nameArg],
  options: [noPassword, DRY_RUN_OPTION],
  exitCodes: mutationCodes,
  run: withLinux(async (ctx, system) => {
    const name = ctx.args[0]!;
    const nopasswd = Boolean(ctx.options.nopasswd);
    let steps;
    try { steps = userSudoPlan(name, system, nopasswd); } catch (error) { return usage(error); }
    const result = await executePlan(ctx, "user-sudo", steps, { user: name });
    if (!ctx.options["dry-run"] && result.code === ExitCode.SUCCESS) recordMode(name, nopasswd, false);
    return result;
  }),
};

const nopasswdCommand: Command = {
  name: "nopasswd",
  description: "Add or remove the SetupVibe passwordless sudo rule.",
  arguments: [nameArg],
  options: [{ name: "--remove", description: "Remove the rule." }, DRY_RUN_OPTION],
  exitCodes: mutationCodes,
  run: withLinux(async (ctx, system) => {
    const name = ctx.args[0]!;
    try { validateUserOptions({ name, system }); } catch (error) { return usage(error); }
    const remove = Boolean(ctx.options.remove);
    const step = remove ? removeNopasswdStep(name) : nopasswdStep(name);
    if (!remove) step.commands.unshift({ argv: ["id", "-u", name] });
    const result = await executePlan(ctx, "user-nopasswd", [step], { user: name });
    if (!ctx.options["dry-run"] && result.code === ExitCode.SUCCESS) recordMode(name, !remove, false);
    return result;
  }),
};

export const userCommand: Command = {
  name: "user",
  description: "List Linux accounts, create users and manage sudo.",
  subcommands: [listCommand, createCommand, sudoCommand, nopasswdCommand],
};
