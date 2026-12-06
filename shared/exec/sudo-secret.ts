/**
 * Sudo password handed over by the service (spec 0036, FR-003, FR-004 and
 * FR-007).
 *
 * When the web confirms an operation that needs root on an edition whose
 * service runs as an ordinary user, the service starts the command with the
 * password on an inherited pipe and sets `SETUPVIBE_SUDO_FD` to the number of
 * that descriptor (3). The variable carries only the number, never the
 * password. `loadSudoSecret()`, called once at start, reads the descriptor to
 * the end, closes it and removes the variable, so nothing the command spawns
 * inherits either. The password then lives only in this module's memory and
 * goes to sudo on stdin (`sudo -S -k -p ''`), one line before the input of the
 * step.
 *
 * Without the variable (every run from the terminal, the CLI and the TUI)
 * nothing is read and the runner keeps `sudo -n`.
 */
import { closeSync, readFileSync } from "node:fs";

/** Environment variable with the number of the descriptor that holds the password. */
export const SUDO_FD_ENV = "SETUPVIBE_SUDO_FD";

/** sudo options used with the password: read it from stdin, ignore and never create a timestamp, empty prompt. */
export const SUDO_SECRET_FLAGS: readonly string[] = Object.freeze(["-S", "-k", "-p", ""]);

let secret: string | undefined;
let checked = false;

/** Reads a descriptor to the end and closes it. */
function readFd(fd: number): string {
  try {
    return readFileSync(fd, "utf8");
  } finally {
    try {
      closeSync(fd);
    } catch {
      // Already closed.
    }
  }
}

/**
 * Loads the password from the descriptor named by `SETUPVIBE_SUDO_FD`.
 * Descriptors 0 to 2 are refused: the password never comes from stdin,
 * stdout or stderr. The variable is removed whether or not it was valid.
 *
 * @returns true when a password was loaded
 */
export function loadSudoSecret(env: Record<string, string | undefined> = process.env, read: (fd: number) => string = readFd): boolean {
  const raw = env[SUDO_FD_ENV];
  if (raw === undefined) return false;
  delete env[SUDO_FD_ENV];
  if (!/^\d+$/.test(raw)) return false;
  const fd = Number.parseInt(raw, 10);
  if (fd < 3) return false;
  let text: string;
  try {
    text = read(fd);
  } catch {
    return false;
  }
  const line = text.replace(/\r?\n$/, "");
  if (!line || /[\r\n\0]/.test(line)) return false;
  secret = line;
  checked = false;
  return true;
}

/** The loaded password, when there is one. */
export function sudoSecret(): string | undefined {
  return secret;
}

/** Forgets the password. */
export function clearSudoSecret(): void {
  secret = undefined;
  checked = false;
}

function passwordless(): boolean {
  if (!Bun.which("sudo")) return false;
  return Bun.spawnSync(["sudo", "-n", "true"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" }).exitCode === 0;
}

/**
 * The password to feed sudo, after checking once that sudo really asks for
 * one: with a NOPASSWD rule `sudo -S -k` would not read the line and it would
 * reach the stdin of the command, so the password is dropped instead.
 *
 * @param probe exit code of `sudo -n true`, replaceable in tests
 */
export function activeSudoSecret(probe: () => number = () => (passwordless() ? 0 : 1)): string | undefined {
  if (secret === undefined) return undefined;
  if (!checked) {
    checked = true;
    if (probe() === 0) secret = undefined;
  }
  return secret;
}
