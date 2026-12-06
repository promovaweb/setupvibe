/**
 * Process exit codes.
 *
 * The CLI, the TUI and the MCP server always exit with one of these codes.
 * Zero means success. Each failure family gets a fixed number so scripts and
 * agents can react without parsing the message. The table is also published
 * in `--help`, `--skill`, the OpenCLI description and the MCP resource
 * `exit-codes`, always from this single source.
 */

/** Exit code enumeration. */
export const ExitCode = {
  /** Operation completed. */
  SUCCESS: 0,
  /** Unexpected failure without a specific classification. */
  GENERIC_ERROR: 1,
  /** Invalid arguments, options or subcommand. */
  USAGE: 2,
  /** settings.json missing, invalid or unknown key. */
  CONFIG: 3,
  /** credentials.json unreadable, master key missing or credential not found. */
  CREDENTIALS: 4,
  /** Network failure or unexpected API response. */
  NETWORK_OR_API: 5,
  /** Requested resource does not exist (file, record, screen, tool). */
  NOT_FOUND: 6,
  /** Permission denied while reading or writing the file system. */
  PERMISSION: 7,
  /** The TUI requires an interactive terminal and stdin or stdout is not a TTY. */
  NO_TTY: 8,
  /** The MCP server failed to start or lost the stdio transport. */
  MCP: 9,
  /** Some inventory items failed; the others were installed. */
  PARTIAL: 10,
  /** Operating system, version or architecture not supported. */
  UNSUPPORTED_SYSTEM: 11,
  /** Running as root without `--user`. */
  ROOT: 12,
  /** sudo asks for a password in a non-interactive run. */
  SUDO_PASSWORD: 13,
  /** Not enough free disk space. */
  DISK_SPACE: 14,
  /** No edition was given and this user has no saved choice. */
  EDITION_REQUIRED: 15,
  /** A restart is needed before the remaining steps. */
  REBOOT_PENDING: 20,
  /** Another SetupVibe run holds the lock. */
  LOCKED: 30,
  /** User input cancelled or process interrupted (Ctrl+C). */
  INTERRUPTED: 130,
} as const;

export type ExitCode = (typeof ExitCode)[keyof typeof ExitCode];

/** Description of each code, in documentation order. */
export const exitCodeDescriptions: ReadonlyArray<{ code: ExitCode; name: string; description: string }> =
  Object.freeze([
    { code: ExitCode.SUCCESS, name: "SUCCESS", description: "Operation completed." },
    { code: ExitCode.GENERIC_ERROR, name: "GENERIC_ERROR", description: "Unexpected failure without a specific classification." },
    { code: ExitCode.USAGE, name: "USAGE", description: "Invalid arguments, options or subcommand." },
    { code: ExitCode.CONFIG, name: "CONFIG", description: "settings.json missing, invalid or unknown key." },
    { code: ExitCode.CREDENTIALS, name: "CREDENTIALS", description: "credentials.json unreadable, master key missing or credential not found." },
    { code: ExitCode.NETWORK_OR_API, name: "NETWORK_OR_API", description: "Network failure or unexpected API response." },
    { code: ExitCode.NOT_FOUND, name: "NOT_FOUND", description: "Requested resource does not exist." },
    { code: ExitCode.PERMISSION, name: "PERMISSION", description: "Permission denied on the file system." },
    { code: ExitCode.NO_TTY, name: "NO_TTY", description: "The TUI requires an interactive terminal (TTY)." },
    { code: ExitCode.MCP, name: "MCP", description: "The MCP server failed to start or lost the stdio transport." },
    { code: ExitCode.PARTIAL, name: "PARTIAL", description: "Some inventory items failed; the others were installed." },
    { code: ExitCode.UNSUPPORTED_SYSTEM, name: "UNSUPPORTED_SYSTEM", description: "Operating system, version or architecture not supported." },
    { code: ExitCode.ROOT, name: "ROOT", description: "Running as root without --user." },
    { code: ExitCode.SUDO_PASSWORD, name: "SUDO_PASSWORD", description: "sudo asks for a password in a non-interactive run." },
    { code: ExitCode.DISK_SPACE, name: "DISK_SPACE", description: "Not enough free disk space." },
    { code: ExitCode.EDITION_REQUIRED, name: "EDITION_REQUIRED", description: "Pass the edition as the first argument (remote, macos, windows, wsl, omarchy, desktop or server), or save one with setupvibe edition set." },
    { code: ExitCode.REBOOT_PENDING, name: "REBOOT_PENDING", description: "A restart is needed before the remaining steps." },
    { code: ExitCode.LOCKED, name: "LOCKED", description: "Another SetupVibe run holds the lock." },
    { code: ExitCode.INTERRUPTED, name: "INTERRUPTED", description: "Input cancelled or process interrupted." },
  ]);

/** Returns the symbolic name of a code. */
export function exitCodeName(code: number): string {
  return exitCodeDescriptions.find((item) => item.code === code)?.name ?? "UNKNOWN";
}
