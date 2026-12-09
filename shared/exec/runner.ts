/**
 * Command execution.
 *
 * Everything that changes the machine is described as a list of `Step`s and
 * executed by a `Runner`. The real runner spawns processes, adding `sudo -n`
 * to privileged commands when SetupVibe is not root, or `sudo -S -k -p `
 * with the password first on stdin when the service handed one over (spec
 * 0036, `sudo-secret.ts`). The dry-run runner only
 * records what would run, which backs `--dry-run` and the tests.
 *
 * Steps never build shell strings: each command is an argv array, so values
 * such as user names and keys are never interpreted by a shell.
 */
import { networkEnv } from "./network.ts";
import { activeSudoSecret, SUDO_SECRET_FLAGS } from "./sudo-secret.ts";

/** One command, as an argv array. */
export interface Cmd {
  argv: string[];
  /** Needs root: prefixed with `sudo -n` when SetupVibe is not root. */
  sudo?: boolean;
  /** Extra environment variables. */
  env?: Record<string, string>;
  /** Data written to stdin. */
  input?: string;
  /** A failure of this command does not fail the step. */
  optional?: boolean;
  /** Extra attempts after a failure, with a growing wait; for network commands. */
  retries?: number;
  /** Environment variables removed for this command, such as PSModulePath. */
  unsetEnv?: string[];
  /** Time limit in milliseconds; DEFAULT_TIMEOUT_MS when omitted. */
  timeoutMs?: number;
  /**
   * No Windows, envia o argv sem as aspas e os escapes do Bun. Necessário para
   * `cmd /s /c`, que não entende `\"` e quebraria comandos com aspas internas.
   */
  verbatim?: boolean;
}

/** Environment of a command: the process environment, the defaults, the command's own, minus `unsetEnv`. */
export function commandEnv(cmd: Cmd, base: Record<string, string | undefined> = process.env): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = { ...base, ...NON_INTERACTIVE_ENV, ...networkEnv(base), ...cmd.env };
  for (const key of cmd.unsetEnv ?? []) {
    for (const k of Object.keys(env)) if (k.toLowerCase() === key.toLowerCase()) delete env[k];
  }
  return env;
}

/** A unit of work with a description and its commands. */
export interface Step {
  id: string;
  description: string;
  commands: Cmd[];
  /** When this command succeeds, the step is already done and is skipped. */
  skipIf?: Cmd;
  /**
   * Work done in code after the commands, such as a verified download.
   * Not called in dry runs; `actionDescription` is shown instead.
   */
  action?: (runner: Runner) => Promise<void>;
  actionDescription?: string;
  /** The action runs sudo commands itself (so the sudo check covers it). */
  actionSudo?: boolean;
  /** As etapas seguintes dependem do sucesso desta operação. */
  stopOnFailure?: boolean;
}

/** True when a plan runs anything through sudo. */
export function planNeedsSudo(steps: Step[]): boolean {
  return steps.some((s) => s.actionSudo || s.skipIf?.sudo || s.commands.some((c) => c.sudo));
}

export interface CmdResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface StepResult {
  id: string;
  status: "ok" | "skip" | "fail";
  durationMs: number;
  message?: string;
}

export interface Runner {
  readonly dryRun: boolean;
  exec(cmd: Cmd): Promise<CmdResult>;
}

/** Environment that keeps package managers and installers from asking questions. */
export const NON_INTERACTIVE_ENV: Record<string, string> = {
  DEBIAN_FRONTEND: "noninteractive",
  NEEDRESTART_MODE: "a",
  NONINTERACTIVE: "1",
  CI: "1",
};

/** True when the process runs as root on Unix. */
export function isRoot(): boolean {
  return typeof process.getuid === "function" && process.getuid() === 0;
}

/**
 * argv actually executed: `sudo -n` when needed, or `sudo -S -k -p ` when
 * the password goes on stdin (`secret`).
 */
export function finalArgv(cmd: Cmd, root: boolean, secret = false): string[] {
  if (!cmd.sudo || root || process.platform === "win32") return cmd.argv;
  // sudo drops the environment: pass the non-interactive, proxy, CA and cache settings explicitly.
  const envArgs = Object.entries({ ...NON_INTERACTIVE_ENV, ...networkEnv(), ...cmd.env }).map(([k, v]) => `${k}=${v}`);
  return ["sudo", ...(secret ? SUDO_SECRET_FLAGS : ["-n"]), "env", ...envArgs, ...cmd.argv];
}

/**
 * argv and stdin of one command. With a sudo password (spec 0036) and a
 * privileged command, sudo reads the first line of stdin byte by byte and
 * leaves the rest, the input of the step, to the command.
 */
export function spawnPlan(cmd: Cmd, root: boolean, secret: string | undefined): { argv: string[]; input: string | undefined } {
  const elevated = Boolean(cmd.sudo) && !root && process.platform !== "win32";
  if (!elevated || secret === undefined) return { argv: finalArgv(cmd, root), input: cmd.input };
  return { argv: finalArgv(cmd, root, true), input: `${secret}\n${cmd.input ?? ""}` };
}

/** Human-readable form of a command, for plans and logs. */
export function describeCmd(cmd: Cmd): string {
  const quote = (a: string) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replaceAll("'", "'\\''")}'`);
  return `${cmd.sudo ? "sudo " : ""}${cmd.argv.map(quote).join(" ")}`;
}

/** Runner that spawns processes. */
export function realRunner(options: { verbose?: boolean } = {}): Runner {
  const root = isRoot();
  const verbose = options.verbose ?? process.env.SETUPVIBE_VERBOSE === "1";
  return {
    dryRun: false,
    async exec(cmd) {
      const plan = spawnPlan(cmd, root, cmd.sudo && !root ? activeSudoSecret() : undefined);
      const proc = Bun.spawn(plan.argv, {
        env: commandEnv(cmd),
        windowsVerbatimArguments: cmd.verbatim === true,
        stdin: plan.input === undefined ? "ignore" : new Response(plan.input),
        stdout: "pipe",
        stderr: "pipe",
      });
      const timeoutMs = cmd.timeoutMs ?? DEFAULT_TIMEOUT_MS;
      if (verbose) process.stderr.write(`$ ${describeCmd(cmd)}\n`);
      const out = collect(proc.stdout, verbose);
      const err = collect(proc.stderr, verbose);
      const drained = Promise.all([out.done, err.done]).then(() => ({}), (error: unknown) => ({ error }));
      let deadline: ReturnType<typeof setTimeout> | undefined;
      let drainTimer: ReturnType<typeof setTimeout> | undefined;
      const limit = new Promise<undefined>(resolve => {
        deadline = setTimeout(() => resolve(undefined), timeoutMs);
      });
      try {
        const exitCode = await Promise.race([proc.exited, limit]);
        if (exitCode === undefined) {
          proc.kill("SIGKILL");
          return { code: 124, stdout: out.text(), stderr: `${err.text()}\ntimed out after ${timeoutMs} ms` };
        }
        // brew or pkg can exit while an app it started keeps the pipes open.
        // Drain the output available now and close only our own readers.
        const result = await Promise.race([drained, limit, new Promise<undefined>(resolve => {
          drainTimer = setTimeout(() => resolve(undefined), 250);
        })]);
        if (result && "error" in result) throw result.error;
        return { code: exitCode, stdout: out.text(), stderr: err.text() };
      } finally {
        clearTimeout(deadline);
        clearTimeout(drainTimer);
        out.close();
        err.close();
      }
    },
  };
}

/** Time limit of a command unless it sets its own: 30 minutes. */
export const DEFAULT_TIMEOUT_MS = 30 * 60_000;

/**
 * Reads a stream as it arrives, echoing it to stderr in verbose runs, so the
 * output so far is kept even when the command times out.
 */
function collect(stream: ReadableStream<Uint8Array>, echo: boolean) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  const done = (async () => {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const part = decoder.decode(chunk.value, { stream: true });
      text += part;
      if (echo) process.stderr.write(part);
    }
    text += decoder.decode();
  })();
  return { done, text: () => text, close: () => { void reader.cancel().catch(() => {}); } };
}

/**
 * Runner that records commands without running them.
 *
 * @param answers optional canned results, matched by the described command
 */
export function dryRunner(answers: Record<string, Partial<CmdResult>> = {}): Runner & { calls: Cmd[] } {
  const calls: Cmd[] = [];
  return {
    dryRun: true,
    calls,
    async exec(cmd) {
      calls.push(cmd);
      const answer = answers[describeCmd(cmd)];
      return { code: answer?.code ?? 0, stdout: answer?.stdout ?? "", stderr: answer?.stderr ?? "" };
    },
  };
}

/** Wait before retry number `attempt` (1-based), in milliseconds: 2 s, 4 s, 8 s. */
export function retryDelayMs(attempt: number): number {
  return 1000 * 2 ** attempt;
}

/** Runs a command, retrying network commands with a growing wait. */
export async function execWithRetries(cmd: Cmd, runner: Runner, sleep: (ms: number) => Promise<void> = (ms) => Bun.sleep(ms)): Promise<CmdResult> {
  let result = await runner.exec(cmd);
  for (let attempt = 1; result.code !== 0 && attempt <= (cmd.retries ?? 0) && !runner.dryRun; attempt++) {
    await sleep(retryDelayMs(attempt));
    result = await runner.exec(cmd);
  }
  return result;
}

/**
 * Runs steps in order. A failed step does not stop the next ones; the caller
 * decides the exit code from the results.
 */
/**
 * Short text of a failed command for the log and the summary: the last three
 * lines, preceded by the first line that names the real error (and any
 * accompanying guidance such as `help:` or `trust_policy_excludes`) when it
 * comes earlier. Build tools such as mise/aube end with a generic footer
 * ("Investigation guide...", "Version:", "Run with --verbose"), while the real
 * cause (`refusing to add ...`, `trust downgrade for ...`, `aube install
 * failed: ...`, `configure: error`) sits further up (spec 0069).
 */
export function failureOutput(text: string): string {
  const lines = text.replace(/\x1b\[[0-9;]*m/g, "").trim().split("\n").map((l) => l.trim()).filter(Boolean);
  const tail = lines.slice(-3);
  const notFooter = (l: string) => !/(Version: |Run with --verbose)/.test(l);
  const cause =
    lines.find((l) => /(refusing to add |trust downgrade for )/i.test(l) && notFooter(l)) ??
    lines.find((l) => /aube install failed:/i.test(l) && notFooter(l)) ??
    lines.find((l) => /(configure: error|fatal error|error:|not met|not found)/i.test(l) && notFooter(l));
  const guidance =
    lines.find((l) => /^help:\s/i.test(l) && l !== cause && notFooter(l)) ??
    lines.find((l) => /(trust_policy_excludes|allow_low_downloads)/i.test(l) && l !== cause && notFooter(l));
  const lead = [cause, guidance].filter((l): l is string => typeof l === "string" && !tail.includes(l));
  return [...(lead.length ? [...lead, "…"] : []), ...tail].join(" ");
}

export async function runSteps(steps: Step[], runner: Runner, onStep?: (r: StepResult) => void): Promise<StepResult[]> {
  const results: StepResult[] = [];
  for (const step of steps) {
    const started = Date.now();
    let result: StepResult;
    if (step.skipIf && !runner.dryRun && (await runner.exec(step.skipIf)).code === 0) {
      result = { id: step.id, status: "skip", durationMs: Date.now() - started, message: "already done" };
    } else {
      let failure: string | undefined;
      for (const cmd of step.commands) {
        const r = await execWithRetries(cmd, runner);
        if (r.code !== 0 && !cmd.optional) {
          failure = `${describeCmd(cmd)} exited with ${r.code}: ${failureOutput([r.stderr, r.stdout].filter(Boolean).join("\n"))}`;
          break;
        }
      }
      if (!failure && step.action && !runner.dryRun) {
        try {
          await step.action(runner);
        } catch (e) {
          failure = e instanceof Error ? e.message : String(e);
        }
      }
      result = { id: step.id, status: failure ? "fail" : "ok", durationMs: Date.now() - started, ...(failure ? { message: failure } : {}) };
    }
    results.push(result);
    onStep?.(result);
    if (step.stopOnFailure && result.status === "fail") break;
  }
  return results;
}
