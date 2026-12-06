/**
 * The sudo password typed in the web (spec 0036, FR-001, FR-002, FR-006 and
 * FR-007).
 *
 * On the `remote`, `linux` and `omarchy` editions the service runs as an
 * ordinary user. When an operation needs root and that user's sudo asks for
 * a password, the plan says so (`plan.sudo`) and the confirmed run may carry
 * `sudo_secret`, only from a browser session. The service checks it once
 * with `sudo -S -k -p '' true` before consuming the plan; a wrong password
 * answers 403 `sudo_denied` and counts in a limiter of its own (5 failures
 * in 15 minutes per session and per IP, then 429), apart from the login, the
 * API key and the MCP. A good password goes to the command on fd 3 (see
 * `runner.ts`) and `sudo -k` runs when the operation ends. The value is never
 * stored, logged or returned.
 *
 * `sudoDeps` holds the calls to the system, replaceable in tests: the tests
 * never run the sudo of the machine.
 */
import { isRoot } from "../../../exec/runner.ts";
import { SUDO_SECRET_FLAGS } from "../../../exec/sudo-secret.ts";
import { McpFailureLimiter } from "../../mcp-http/limiter.ts";

/** Time limit of the password check. */
export const SUDO_CHECK_TIMEOUT_MS = 15_000;
/** Longest sudo password accepted. */
export const SUDO_SECRET_MAX = 4096;

/** Exit code of a sudo command, without a terminal; 127 when sudo is missing. */
async function sudo(args: string[], input?: string, timeoutMs = SUDO_CHECK_TIMEOUT_MS): Promise<number> {
  if (!Bun.which("sudo")) return 127;
  const child = Bun.spawn(["sudo", ...args], { stdin: input === undefined ? "ignore" : new TextEncoder().encode(input), stdout: "ignore", stderr: "ignore" });
  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  try {
    return await child.exited;
  } finally {
    clearTimeout(timer);
  }
}

/** System calls of this module. */
export const sudoDeps = {
  /** The service runs as root (the server edition): sudo is never needed. */
  isRoot: (): boolean => process.platform === "win32" || isRoot(),
  /** sudo works without a password, the same check as the TUI (`sudo -n true`). */
  passwordless: (): boolean => Bun.which("sudo") !== null && Bun.spawnSync(["sudo", "-n", "true"], { stdin: "ignore", stdout: "ignore", stderr: "ignore" }).exitCode === 0,
  /** Checks the password once; never leaves a timestamp (`-k`). */
  validate: async (secret: string): Promise<boolean> => (await sudo([...SUDO_SECRET_FLAGS, "true"], `${secret}\n`)) === 0,
  /** Closes any sudo timestamp of the service user. */
  forget: (): void => {
    void sudo(["-k"]).catch(() => {});
  },
};

/** Commands that run sudo themselves and have no --dry-run preview. */
const SUDO_WITHOUT_PREVIEW = new Set(["tailscale login"]);

/** `plan.sudo` of a plan: does it run anything through sudo, and would sudo ask for a password. */
export function planSudo(command: string[], preview: unknown): { required: boolean; passwordless: boolean } {
  const data = (preview && typeof preview === "object" ? (preview as { data?: unknown }).data : undefined) as { sudoRequired?: unknown; steps?: Array<{ commands?: unknown }> } | undefined;
  let required: boolean;
  if (typeof data?.sudoRequired === "boolean") required = data.sudoRequired;
  else if (Array.isArray(data?.steps)) required = data.steps.some((s) => Array.isArray(s.commands) && s.commands.some((c) => typeof c === "string" && c.startsWith("sudo ")));
  else required = SUDO_WITHOUT_PREVIEW.has(command.join(" "));
  if (sudoDeps.isRoot()) return { required, passwordless: true };
  return { required, passwordless: required ? sudoDeps.passwordless() : true };
}

/**
 * Failures of the sudo password, per session and per IP, in memory. A restart
 * clears the count; every check still costs a sudo authentication, which
 * PAM slows down on its own.
 */
export class SudoLimiter {
  private readonly bySession: McpFailureLimiter;
  private readonly byIp: McpFailureLimiter;

  constructor(now: () => number = Date.now) {
    this.bySession = new McpFailureLimiter(now);
    this.byIp = new McpFailureLimiter(now);
  }

  /** Seconds until this session and IP may try again, or 0. */
  retryAfter(session: string, ip: string): number {
    return Math.max(this.bySession.retryAfter(session), this.byIp.retryAfter(ip));
  }

  /** Records one wrong password. */
  fail(session: string, ip: string): void {
    this.bySession.fail(session);
    this.byIp.fail(ip);
  }
}
