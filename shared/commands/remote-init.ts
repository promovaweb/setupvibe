/** Bootstrap a headless Debian or Ubuntu machine, keeping home-directory writes unprivileged. */
import { readFileSync, mkdtempSync, chmodSync, copyFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { edition } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import { confirm } from "../core/cli/input.ts";
import { resolveAnswers, readAnswersFile } from "../auto/answers.ts";
import { detectSystem, unsupportedReason } from "../system/detect.ts";
import { currentUserName } from "../system/user.ts";
import { realRunner, isRoot, type Runner } from "../exec/runner.ts";
import type { Inventory } from "../inventory.ts";
import { accountPassword, PASSWORD_STDIN } from "../users/password.ts";
import type { LinuxAccount } from "../users/accounts.ts";
import { createAccountStep, inspectHome, installKeyStep, lookupAccount, publicKey, validateRemoteName, verifyAccountSudo } from "../init/remote-account.ts";
import { pairRemote } from "../init/remote-network.ts";
import { remotePackages, checkSshServer } from "../init/remote-packages.ts";
import { applyRemote, inventoryItem, prepareEnvironment, workPath, type GitIdentity } from "../init/remote-environment.ts";
import { selfArgv } from "./auto.ts";
import { DRY_RUN_OPTION, ensureSudo } from "./execute.ts";

const value = (name: string, arg: string, description: string) => ({ name, argument: { name: arg }, description });
const options = [
  value("--user", "login", "Working login (required for root). Existing accounts retain their password and sudo policy."),
  value("--ssh-key", "key-or-file", "One OpenSSH public key or its file."),
  PASSWORD_STDIN,
  { name: "--nopasswd", description: "Create a new key-only account with passwordless sudo. Never changes an existing sudo policy." },
  value("--git-name", "name", "Default Git name when the account has none."),
  value("--git-email", "email", "Default Git email when the account has none."),
  value("--config", "file", "Read the working user, SSH public key and Git identity from an answers file."),
  { name: "--yes", description: "Confirm adoption of the selected working user." },
  { name: "--non-interactive", description: "Use supplied answers without prompting." },
  { name: "--work-environment", description: "Prepare files as the current UID after the system phase.", hidden: true },
  DRY_RUN_OPTION,
];

function answersFor(ctx: Context) {
  let file = {};
  if (typeof ctx.options.config === "string") {
    try {
      file = readAnswersFile(ctx.options.config);
      if (!file || Array.isArray(file) || Object.keys(file).some(k => /password|secret|token|authkey/i.test(k))) throw Error();
    } catch { throw error.usage("Cannot read the answers file. Supply valid JSON without credentials."); }
  }
  const answers = resolveAnswers(ctx.options, process.env, file);
  for (const field of [answers.user, answers.sshKey, answers.gitName, answers.gitEmail]) {
    if (field !== undefined && (typeof field !== "string" || field.includes("\0"))) throw error.usage("Invalid Remote answer.");
  }
  return answers;
}

/** Re-enter the CLI with a clean environment. Directory and binary ownership always stay separate. */
async function userDoctor(runner: Runner, account: LinuxAccount, git: GitIdentity): Promise<Result> {
  const asUser = isRoot() ? ["runuser", "-u", account.name, "--"] : [];
  let self = selfArgv().map(path => resolve(path));
  let temp: string | undefined;
  try {
    if (asUser.length && self.length === 1 && (await runner.exec({ argv: [...asUser, "test", "-x", self[0]!] })).code) {
      temp = mkdtempSync("/run/setupvibe-remote-");
      const bin = join(temp, "setupvibe");
      copyFileSync(self[0]!, bin);
      chmodSync(bin, 0o755);
      chmodSync(temp, 0o711);
      self = [bin];
    }
    const args = [...self, "remote", "init", "--work-environment", "--json", "--non-interactive"];
    if (git.name) args.push("--git-name=" + git.name);
    if (git.email) args.push("--git-email=" + git.email);
    const child = await runner.exec({ argv: [...asUser, "env", "-i", "HOME=" + account.home,
      "USER=" + account.name, "LOGNAME=" + account.name, "LANG=C.UTF-8", "PATH=" + workPath(account.home),
      "sh", "-c", 'cd "$HOME" && exec "$@"', "setupvibe", ...args] });
    let result;
    try { result = JSON.parse(child.stdout); } catch { throw error.config("Cannot start the working-user phase. Check access to the SetupVibe executable."); }
    if (!result?.ok) {
      const doctor = result?.data;
      const reportedFindings = child.code === ExitCode.CONFIG && doctor?.ok === false
        && Array.isArray(doctor.runtime) && Array.isArray(doctor.findings);
      if (!reportedFindings) throw new AppError((child.code || ExitCode.PARTIAL) as ExitCode, result?.error?.message ?? "The working-user phase failed.");
    }
    return { code: child.code as ExitCode, data: result.data, text: "" };
  } finally { if (temp) rmSync(temp, { recursive: true, force: true }); }
}

async function run(ctx: Context): Promise<Result> {
  const inventory = edition().inventory as Inventory;
  const detected = detectSystem(inventory.systems);
  const system = detected.id;
  if (edition().id !== "remote" || process.platform !== "linux" || (system !== "debian" && system !== "ubuntu") || !detected.headless || !detected.distro) {
    throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, "Remote init requires a headless Debian or Ubuntu system.");
  }
  const reason = detected.unsupportedReason ?? unsupportedReason(system, detected.version, detected.arch, ["debian", "ubuntu"]);
  if (reason) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, reason);
  const answers = answersFor(ctx);
  const root = isRoot();
  const dry = Boolean(ctx.options["dry-run"]);
  const interactive = ctx.interactive && !ctx.json && !ctx.options["non-interactive"];
  const current = currentUserName();
  const name = answers.user ?? (root ? (interactive ? prompt("Working login:")?.trim() : undefined) : current);
  if (!name) throw new AppError(ExitCode.ROOT, "Specify the non-root working login with --user.");
  validateRemoteName(name);
  if (!root && name !== current) throw error.permission("A regular user can only prepare their own account.");
  const real = realRunner({ verbose: false });
  const runner: Runner = { dryRun: false, exec: cmd => real.exec({ ...cmd, unsetEnv: [...(cmd.unsetEnv ?? []), "TAILSCALE_AUTHKEY"] }) };
  let account = await lookupAccount(runner, name);
  if (account) inspectHome(account);
  if (!root && !account) throw error.permission("The current account must be a regular Linux login.");
  const git: GitIdentity = { name: answers.gitName, email: answers.gitEmail };
  if (ctx.options["work-environment"]) {
    if (root || dry || !account) throw error.usage("The internal environment phase requires the working user's own session.");
    return prepareEnvironment(ctx, runner, inventory, account, system, git);
  }
  const key = publicKey(answers.sshKey);
  const nopasswd = Boolean(ctx.options.nopasswd);
  if (nopasswd && ctx.options["password-stdin"]) throw error.usage("Choose either --password-stdin or --nopasswd.");
  if (!account && nopasswd && !key) throw error.usage("--nopasswd requires an SSH public key.");
  if (!account && !nopasswd && !interactive && !ctx.options["password-stdin"] && !dry) throw error.usage("Provide --password-stdin, or choose --nopasswd with --ssh-key for a new key-only account.");
  const home = account?.home ?? "/home/" + name;
  inventoryItem(inventory, "starship");
  inventoryItem(inventory, "mise");
  const packages = await remotePackages(inventory, system, detected.distro, runner);
  const steps = [...packages.steps.map(s => s.description),
    account ? "Adopt the login and verify its existing sudo policy" : (nopasswd ? "Create a login with passwordless sudo" : "Create a login with password-authenticated sudo"),
    ...(key ? ["Install the SSH public key"] : []), ...packages.network.map(s => s.description),
    "Check the SSH listener and preserve the current sshd configuration",
    "Start or check tailscaled and report pairing status", "Install mise and Starship, apply Zsh and Git settings", "Run doctor as the working user"];
  const packageStatus = { alreadyInstalled: packages.installed, toInstall: packages.missing };
  const skipped = "Packages already installed: " + (packages.installed.join(", ") || "none");
  if (dry) return { data: { dryRun: true, system, user: name, home, packages: packageStatus, steps }, text: ["Remote init preview for " + name + " (" + home + ")", skipped, ...steps.map(s => "- " + s)].join("\n") };
  if (!root) {
    if (!Bun.which("sudo")) throw new AppError(ExitCode.SUDO_PASSWORD, "Have the administrator install sudo or run remote init --user " + name + ".");
    const blocked = ensureSudo(interactive);
    if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, blocked);
  }
  if (root && account && interactive && !ctx.options.yes) {
    const groups = await runner.exec({ argv: ["id", "-nG", name] });
    if (!await confirm("Adopt " + name + " (UID " + account.uid + ", " + home + ", groups " + groups.stdout.trim() + ")?")) throw error.interrupted("Account adoption cancelled.");
  }
  let password: string | undefined;
  if (!account && !nopasswd) {
    try { password = await accountPassword({ ...ctx, interactive }); }
    catch (e) { if (e instanceof AppError) throw e; throw error.usage((e as Error).message); }
  }
  const progress = ctx.json ? undefined : ctx.stderr;
  progress?.(skipped);
  await applyRemote(packages.steps, runner, progress);
  if (key && (await runner.exec({ argv: ["ssh-keygen", "-lf", "-"], input: key + "\n" })).code) throw error.usage("OpenSSH rejected the public key.");
  if (!account) {
    await applyRemote([createAccountStep(name, password)], runner, progress);
    password = undefined;
    account = await lookupAccount(runner, name);
    if (!account) throw error.config("The new login is unavailable through NSS.");
    inspectHome(account);
  }
  if (root) await verifyAccountSudo(runner, name);
  if (key) await applyRemote([installKeyStep(account, key, root)], runner, progress);
  if (interactive) {
    for (const field of ["name", "email"] as const) {
      const probe = ["git", "config", "--global", "--get", "user." + field];
      const result = await runner.exec({ argv: root ? ["runuser", "-u", name, "--", ...probe] : probe });
      if (result.code === 1 && !git[field]) git[field] = prompt("Git " + field + " (empty to skip):")?.trim() || undefined;
    }
  }
  await applyRemote(packages.network, runner, progress);
  if (!["/usr/bin/zsh", "/bin/zsh"].includes(account.shell)) {
    await applyRemote([{ id: "login-shell", description: "Set the working user's login shell to Zsh", commands: [{ argv: ["usermod", "--shell", "/bin/zsh", "--", name], sudo: true }] }], runner, progress);
  }
  const systemd = readFileSync("/proc/1/comm", "utf8").trim() === "systemd";
  const ssh = await checkSshServer(packages.missing.includes("openssh-server"), systemd, runner);
  let networkError: AppError | undefined;
  const pairing = await pairRemote(runner, systemd, answers.tailscaleAuthKey, interactive ? ctx.stderr : undefined).catch(cause => {
    networkError = cause instanceof AppError ? cause : new AppError(ExitCode.PARTIAL, "Could not check Tailscale enrollment.");
    return { state: "failed", next: networkError.message };
  });
  const doctor = await userDoctor(runner, account, git);
  const next = "Log in as " + name + " and run setupvibe remote doctor.";
  return { code: networkError?.code ?? doctor.code, data: { user: name, home, system, packages: packageStatus, ssh, tailscale: pairing, doctor: doctor.data, next },
    text: ["Remote base prepared for " + name + ".", "OpenSSH: " + ssh.state, ssh.next, "Tailscale: " + pairing.state, pairing.next,
      doctor.code ? "Doctor reported a failure." : "Doctor completed.", next].filter(Boolean).join("\n") };
}

export const remoteInitCommand: Command = {
  name: "init", description: "Prepare the Remote base on headless Debian or Ubuntu.", options,
  examples: ["setupvibe init --user dev --ssh-key dev.pub --dry-run", "setupvibe init --user dev --ssh-key dev.pub --password-stdin"],
  exitCodes: [ExitCode.PARTIAL, ExitCode.UNSUPPORTED_SYSTEM, ExitCode.ROOT, ExitCode.SUDO_PASSWORD, ExitCode.CONFIG, ExitCode.PERMISSION, ExitCode.INTERRUPTED, ExitCode.LOCKED, ExitCode.NETWORK_OR_API],
  run,
};
