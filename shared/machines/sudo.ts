/**
 * sudo on the managed machines (spec 0118, FR-013, AC-027, AC-028;
 * contract `sudoMode` shared with spec 0119).
 *
 * The mode of a machine comes from a read-only probe: `root` runs the
 * steps as they are, `nopasswd` uses `sudo -n`, `password` needs the sudo
 * password and `none` refuses the machine with the reason `sudo`.
 *
 * The password is read only on a terminal of the CLI or the TUI, in a
 * hidden field, and lives only in memory. It goes as the first line of the
 * stdin of `ssh`, for `sudo -S -k -p ''` (`-k` ignores a cached timestamp,
 * so sudo always reads it). It never reaches argv, environment, database,
 * log or result.
 *
 * The script must not depend on sudo reading exactly that line. When the
 * policy does not ask (a `NOPASSWD` rule for `sh` only, a PAM module that
 * does not prompt), the line would stay on the stdin and the next shell
 * would run the password as a command. So the remote command is a fixed
 * reader under sudo: it reads lines until the marker `SVBEGIN-<nonce>`
 * and only then runs `exec sh -s` on the rest. A password line sudo did not
 * consume is read into a variable and dropped, never run nor printed. The
 * script itself still goes by the stdin of `sh -s` (AC-031); the reader is
 * the same text for every machine apart from the random nonce.
 */
import { randomBytes } from "node:crypto";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { readSecret } from "../core/cli/input.ts";
import { classifySshError, machineReasonHint, resolveTarget, sanitizeRemoteText, shellQuote, sshRunnerOf, type SshDeps, type SshRunResult } from "./ssh.ts";
import { requireMachine } from "./store.ts";

export type SudoMode = "root" | "nopasswd" | "password" | "none";

export const SUDO_MODES: readonly SudoMode[] = Object.freeze(["root", "nopasswd", "password", "none"]);

/**
 * The probe lines, also embedded in the Tailscale install probe. `sudo -n`
 * never asks; a refusal that names the sudoers policy means no sudo.
 */
export const SUDO_PROBE_LINES = `if [ "$(id -u)" = 0 ]; then printf 'SV_SUDO=root\\n'
elif ! command -v sudo >/dev/null 2>&1; then printf 'SV_SUDO=none\\n'
elif sudo -n sh -c 'exit 0' </dev/null >/dev/null 2>&1; then printf 'SV_SUDO=nopasswd\\n'
else
  sv_sudo_err=$(sudo -n sh -c 'exit 0' </dev/null 2>&1 >/dev/null)
  case $sv_sudo_err in
    *"not in the sudoers"*|*"not allowed"*|*"may not run sudo"*) printf 'SV_SUDO=none\\n' ;;
    *) printf 'SV_SUDO=password\\n' ;;
  esac
fi`;

/** The probe alone, sent to `sh -s` without sudo. */
export const SUDO_PROBE_SCRIPT = `${SUDO_PROBE_LINES}\n`;

/** Reads the mode from the probe output; anything unknown is `none`. */
export function parseSudoProbe(stdout: string): SudoMode {
  const match = /(?:^|\n)SV_SUDO=(root|nopasswd|password|none)\s*(?:\n|$)/.exec(stdout);
  return (match?.[1] as SudoMode | undefined) ?? "none";
}

const NONCE = /^[A-Za-z0-9]{6,64}$/;

/** A random nonce for the marker of one session. */
export function newNonce(): string {
  return randomBytes(8).toString("hex");
}

/** The marker line that starts the script after the password. */
export const markerOf = (nonce: string) => `SVBEGIN-${nonce}`;

/** The fixed reader run by sudo in the password mode. */
function readerOf(nonce: string): string {
  return `while IFS= read -r sv_line; do [ "$sv_line" = ${markerOf(nonce)} ] && exec sh -s; done; exit 97`;
}

/**
 * Remote command tokens for a mode. They are joined by `ssh` and parsed by
 * the login shell of the machine, so each token is already quoted.
 */
export function elevatedCommand(mode: SudoMode, nonce: string): string[] {
  switch (mode) {
    case "root":
      return ["sh", "-s"];
    case "nopasswd":
      return ["sudo", "-n", "sh", "-s"];
    case "password":
      if (!NONCE.test(nonce)) throw error.usage("Invalid session nonce.");
      return ["sudo", "-S", "-k", "-p", "''", "sh", "-c", shellQuote(readerOf(nonce))];
    case "none":
      throw new AppError(ExitCode.SUDO_PASSWORD, "This machine has no sudo for its SSH user: the step needs root.", { reason: "sudo" });
  }
}

/** Refuses a password that cannot travel as one line. */
export function validateSudoPassword(password: string): string {
  if (!password || /[\r\n\0]/.test(password)) throw error.usage("The sudo password must be one non-empty line.", { reason: "sudo" });
  return password;
}

/** The stdin of an elevated session: in the password mode, password, marker, then the script. */
export function elevatedStdin(mode: SudoMode, script: string, options: { password?: string; nonce?: string }): string {
  if (mode !== "password") return script;
  if (!options.password || !options.nonce) throw error.usage("The password mode needs the sudo password and the session nonce.", { reason: "sudo" });
  if (!NONCE.test(options.nonce)) throw error.usage("Invalid session nonce.");
  return `${validateSudoPassword(options.password)}\n${markerOf(options.nonce)}\n${script}`;
}

export interface SudoDeps extends SshDeps {
  /** Hidden field of the CLI or the TUI; `readSecret` by default. */
  promptSecret?: (label: string) => Promise<string>;
}

/** The command a person runs from a terminal when the web or the MCP refused the machine. */
export function terminalCommand(machine: string, action = "tailscale install"): string {
  return `${manifest.bin} ${currentEditionId()} machines ${action} ${machine}`;
}

/** Why a machine that asks for the sudo password is refused outside a terminal. */
export function sudoRefusal(machine: string, action = "tailscale install"): AppError {
  const command = terminalCommand(machine, action);
  return new AppError(ExitCode.SUDO_PASSWORD, `sudo on ${machine} asks for a password, which SetupVibe reads only on a terminal. Run from a terminal: ${command}`, {
    machine,
    reason: "sudo",
    command,
  });
}

/** Asks the sudo password of one machine in a hidden field, only on a terminal. */
export async function askSudoPassword(name: string, deps: SudoDeps & { action?: string } = {}): Promise<string> {
  const machine = requireMachine(name, deps);
  if (!deps.interactive) throw sudoRefusal(machine.name, deps.action);
  const ask = deps.promptSecret ?? readSecret;
  const value = await ask(`sudo password for ${machine.user}@${machine.name}`);
  return validateSudoPassword(value);
}

/** Reads the sudo mode of a machine with the probe, without sudo. */
export async function sudoMode(name: string, deps: SshDeps = {}): Promise<SudoMode> {
  const target = await resolveTarget(name, deps, { remoteCommand: ["sh", "-s"] });
  const res = await sshRunnerOf(deps)({ argv: target.argv, stdin: SUDO_PROBE_SCRIPT, timeoutMs: 15_000 });
  if (res.code !== 0) {
    const kind = classifySshError(res.stderr, res.code, { batchMode: true });
    throw new AppError(ExitCode.NETWORK_OR_API, machineReasonHint(kind.reason, target.machine), { machine: target.machine.name, reason: kind.reason });
  }
  return parseSudoProbe(res.stdout);
}

export interface ElevatedOptions {
  password?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  nonce?: string;
}

/** Runs a script as root on a machine in its sudo mode; refuses `none`. */
export async function runElevated(name: string, mode: SudoMode, script: string, options: ElevatedOptions, deps: SshDeps = {}): Promise<SshRunResult> {
  const machine = requireMachine(name, deps);
  if (mode === "none") {
    throw new AppError(ExitCode.SUDO_PASSWORD, `${machine.user} on ${machine.name} cannot use sudo, and the step needs root. Use the root user or give ${machine.user} sudo on the machine.`, {
      machine: machine.name,
      reason: "sudo",
    });
  }
  if (mode === "password" && !options.password) throw sudoRefusal(machine.name);
  const nonce = options.nonce ?? newNonce();
  const target = await resolveTarget(name, deps, { remoteCommand: elevatedCommand(mode, nonce) });
  return sshRunnerOf(deps)({
    argv: target.argv,
    stdin: elevatedStdin(mode, script, { password: options.password, nonce }),
    timeoutMs: options.timeoutMs ?? 60_000,
    signal: options.signal,
  });
}

/** True when the text of sudo says the user is not allowed at all. */
export const notInSudoers = (stderr: string) => /not in the sudoers|not allowed to (run|execute)|may not run sudo/i.test(stderr);

/**
 * Checks a sudo password with `sudo -S -k -p '' true`: the stdin carries
 * only the password line, so nothing else can be read as a second try.
 */
export async function verifySudoPassword(name: string, password: string, deps: SshDeps = {}): Promise<void> {
  validateSudoPassword(password);
  const target = await resolveTarget(name, deps, { remoteCommand: ["sudo", "-S", "-k", "-p", "''", "true"] });
  const res = await sshRunnerOf(deps)({ argv: target.argv, stdin: `${password}\n`, timeoutMs: 15_000 });
  if (res.code === 0) return;
  const clean = sanitizeRemoteText(res.stderr.trim(), { maxLength: 500, secrets: [password] });
  if (notInSudoers(res.stderr)) {
    throw new AppError(ExitCode.SUDO_PASSWORD, `${target.machine.user} on ${target.machine.name} cannot use sudo: ${clean}`, { machine: target.machine.name, reason: "sudo" });
  }
  const kind = classifySshError(res.stderr, res.code, { batchMode: true });
  if (kind.reason === "sudo" || /incorrect password|authentication failure/i.test(res.stderr)) {
    throw new AppError(ExitCode.SUDO_PASSWORD, `The sudo password for ${target.machine.name} was not accepted.`, { machine: target.machine.name, reason: "sudo" });
  }
  throw new AppError(ExitCode.NETWORK_OR_API, `${machineReasonHint(kind.reason, target.machine)} ${clean}`.trim(), { machine: target.machine.name, reason: kind.reason });
}
