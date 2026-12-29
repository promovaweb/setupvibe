/**
 * Core daily actions on managed SSH machines (spec 0119, FR-001, FR-002,
 * FR-008, NFR-001..NFR-005): interactive SSH terminal and bounded batch
 * command execution with clean, limited output, deadlines and cancellation.
 *
 * Package updates, reboots, remote-init and Ansible inventory export live in
 * sibling `actions-*.ts` modules and are re-exported here.
 */
import { hostname, networkInterfaces } from "node:os";
import { currentEditionId } from "../core/app/edition.ts";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { maskSecrets } from "../state/log.ts";
import { recordMachineRun, type RunFinalState, type RunLiveState, type RunOrigin, type RunsDeps } from "./runs.ts";
import {
  classifySshError,
  machineReasonHint,
  resolveTarget,
  sshRunnerOf,
  type MachineErrorReason,
  type SshDeps,
} from "./ssh.ts";
import { cleanRemote, runOnMachines, type Clock } from "./status.ts";
import { normalizeAddress, requireMachine, type Machine } from "./store.ts";
import { runElevated, sudoMode, sudoRefusal, type SudoDeps, type SudoMode } from "./sudo.ts";

/** Maximum machines executing an action at the same time (NFR-004). */
export const ACTION_LIMIT = 8;
/** Default timeout in seconds for `machines run` (DEC-004). */
export const RUN_DEFAULT_TIMEOUT_SEC = 60;
export const RUN_MIN_TIMEOUT_SEC = 5;
export const RUN_MAX_TIMEOUT_SEC = 3600;
/** Maximum remote command length in bytes (Erros e casos-limite). */
export const RUN_MAX_COMMAND_BYTES = 8192;
/** Maximum stdout/stderr bytes kept per machine (DEC-004). */
export const RUN_MAX_OUTPUT_BYTES = 65_536;

export type ActionErrorReason =
  | MachineErrorReason
  | "timeout"
  | "apt-busy"
  | "not-back"
  | "swarm-quorum"
  | "unsupported-system"
  | "self-machine"
  | "already-installed"
  | "missing-curl";

export interface MachineActionDeps extends SudoDeps, RunsDeps {
  clock?: Clock;
  signal?: AbortSignal;
  origin?: RunOrigin;
  /** Injectable local IP/hostname list so tests never inspect host interfaces. */
  localAddresses?: () => string[];
}

export function nowIso(deps: { clock?: Clock; now?: () => Date }): string {
  return (deps.clock?.now() ?? deps.now?.() ?? new Date()).toISOString();
}

/* ----------------------------------------------------- Self-machine guard */

function hostLocalAddresses(): string[] {
  const out: string[] = [];
  const nets = networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const entry of list ?? []) {
      if (entry.address) out.push(entry.address);
    }
  }
  return out;
}

/**
 * True when `machine.address` points at this local machine: an address of its
 * interfaces, its host name, or that name inside a tailnet or `.local`.
 */
export function isSelfMachine(
  machine: Pick<Machine, "address">,
  deps: { localAddresses?: () => string[] } = {},
): boolean {
  const addr = normalizeAddress(machine.address);
  if (addr === "localhost" || addr === "127.0.0.1" || addr === "::1") return true;
  const own = normalizeAddress(hostname());
  if (own && (addr === own || (addr.startsWith(`${own}.`) && /^\.(local|[^.]+\.ts\.net)$/.test(addr.slice(own.length))))) return true;
  const locals = (deps.localAddresses ?? hostLocalAddresses)().map(normalizeAddress);
  return locals.includes(addr);
}

/**
 * Why a remote command failed. Only exit 255 is the `ssh` itself; any other
 * code belongs to the command, whose "Permission denied" says nothing about
 * the SSH access. With sudo, the text of sudo is still recognized.
 */
export function classifyRemoteFailure(res: { stderr: string; code: number }, elevated: boolean): ReturnType<typeof classifySshError> {
  const kind = classifySshError(res.stderr, res.code, { batchMode: true });
  if (res.code === 255 || (elevated && kind.reason === "sudo")) return kind;
  return { status: "failed", reason: "failed" };
}

/* ---------------------------------------------------- Output sanitization */

const ANSI_OSC = /\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g;
const ANSI_CSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g;
const ANSI_ESC = /\u001b[@-Z\\-_]/g;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;
const TSKEY_PATTERN = /tskey-[A-Za-z0-9_-]+/g;

function maskMarkedValues(text: string): string {
  return text.replace(/\b(password|passwd|passphrase|senha|secret|token)(\s*[=:]\s*)\S+/gi, "$1$2••••");
}

export interface CleanedOutput {
  text: string;
  truncatedBytes: number;
  binaryReplaced: boolean;
}

/**
 * Strips terminal escape sequences, replaces binary bytes, masks secrets,
 * and limits the output to `maxBytes` (64 KiB by default).
 */
export function cleanAndLimitOutput(
  raw: string,
  options: { maxBytes?: number; secrets?: readonly string[] } = {},
): CleanedOutput {
  const maxBytes = options.maxBytes ?? RUN_MAX_OUTPUT_BYTES;
  let text = raw.replace(ANSI_OSC, "").replace(ANSI_CSI, "").replace(ANSI_ESC, "");
  let binaryReplaced = false;
  if (text.includes("\u0000") || text.includes("\ufffd")) {
    binaryReplaced = true;
    text = text.replace(CONTROL_CHARS, "\ufffd");
  } else {
    text = text.replace(CONTROL_CHARS, "");
  }
  text = maskMarkedValues(text).replace(TSKEY_PATTERN, "tskey-••••");
  for (const secret of options.secrets ?? []) {
    if (secret && secret.length > 0) text = text.replaceAll(secret, "••••");
  }
  text = maskSecrets(text);

  const totalBytes = Buffer.byteLength(text, "utf8");
  if (totalBytes <= maxBytes) {
    return { text, truncatedBytes: 0, binaryReplaced };
  }
  let sliced = Buffer.from(text, "utf8").subarray(0, maxBytes).toString("utf8");
  while (sliced.length > 0 && Buffer.byteLength(sliced, "utf8") > maxBytes) {
    sliced = sliced.slice(0, -1);
  }
  const keptBytes = Buffer.byteLength(sliced, "utf8");
  return { text: sliced, truncatedBytes: Math.max(0, totalBytes - keptBytes), binaryReplaced };
}

/* ----------------------------------------------------- Interactive SSH */

export interface TerminalResult {
  machine: string;
  code: number;
  message: string | null;
  hint: string | null;
  runWarning?: string;
}

/**
 * Opens an interactive SSH terminal to one machine using `resolveTarget` and
 * `-t`. Refuses unknown/changed host identity and non-TTY sessions with exit 2.
 */
export async function openMachineTerminal(
  name: string,
  options: { remoteCommand?: string[] } = {},
  deps: MachineActionDeps = {},
): Promise<TerminalResult> {
  const machine = requireMachine(name, deps);
  const cliCmd = `${manifest.bin} ${currentEditionId()} machines ssh ${machine.name}`;
  if (!deps.interactive) {
    throw error.usage(
      `An interactive terminal is required to open SSH to ${machine.name}. Run from a terminal: ${cliCmd}`,
      { machine: machine.name, reason: "tty-required", command: cliCmd },
    );
  }

  let target;
  try {
    target = await resolveTarget(machine.name, deps, {
      batchMode: false,
      ...(options.remoteCommand?.length ? { remoteCommand: options.remoteCommand } : {}),
    });
  } catch (e) {
    if (e instanceof AppError) {
      const reason = e.details?.reason;
      if (reason === "identity-unknown" || reason === "identity-changed") {
        throw new AppError(ExitCode.USAGE, e.message, e.details);
      }
    }
    throw e;
  }

  const sep = target.argv.indexOf("--");
  const argv = [...target.argv.slice(0, sep), "-t", ...target.argv.slice(sep)];

  const startedAt = nowIso(deps);
  const res = await sshRunnerOf(deps)({ argv, interactive: true });
  const finishedAt = nowIso(deps);

  let message: string | null = null;
  let hint: string | null = null;
  if (res.code === 255) {
    const kind = classifySshError(res.stderr, res.code, { batchMode: false });
    hint = machineReasonHint(kind.reason, machine);
    message = cleanRemote(res.stderr.trim() || `SSH connection to ${machine.name} failed (exit 255).`, { maxLength: 500 });
  }

  const recorded = recordMachineRun(
    {
      machine: machine.name,
      action: "ssh",
      origin: deps.origin ?? "cli",
      startedAt,
      finishedAt,
      code: res.code,
      state: res.code === 0 ? "ok" : "failed",
      summary: res.code === 0 ? "Interactive SSH session closed." : (message ?? `SSH session exited with code ${res.code}.`),
      bestEffort: true,
    },
    deps,
  );

  return {
    machine: machine.name,
    code: res.code,
    message,
    hint,
    ...(recorded.warning ? { runWarning: recorded.warning } : {}),
  };
}

/* --------------------------------------------------- Batch command run */

export interface MachineRunPlanEntry {
  machine: string;
  address: string;
  user: string;
  port: number;
  sudo: SudoMode | "none-needed";
  action: "run" | "refuse";
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
}

export interface MachineRunPlan {
  command: string;
  sudo: boolean;
  timeoutSeconds: number;
  machines: MachineRunPlanEntry[];
}

export interface MachineRunResult {
  machine: string;
  state: RunFinalState;
  code: number;
  durationMs: number;
  stdout: string;
  stderr: string;
  stdoutTruncatedBytes: number;
  stderrTruncatedBytes: number;
  binaryReplaced: boolean;
  reason: ActionErrorReason | null;
  message: string | null;
  hint: string | null;
  runWarning?: string;
}

export function validateRunCommand(command: string): string {
  if (!command || !command.trim()) {
    throw error.usage("Command cannot be empty. Pass the remote command after --.", { argument: "command" });
  }
  if (Buffer.byteLength(command, "utf8") > RUN_MAX_COMMAND_BYTES) {
    throw error.usage(`Command exceeds the ${RUN_MAX_COMMAND_BYTES}-byte limit.`, { argument: "command" });
  }
  return command;
}

export function validateRunTimeout(timeoutSeconds: number | undefined): number {
  const value = timeoutSeconds ?? RUN_DEFAULT_TIMEOUT_SEC;
  if (!Number.isInteger(value) || value < RUN_MIN_TIMEOUT_SEC || value > RUN_MAX_TIMEOUT_SEC) {
    throw error.usage(
      `Invalid --timeout "${timeoutSeconds}". Use an integer between ${RUN_MIN_TIMEOUT_SEC} and ${RUN_MAX_TIMEOUT_SEC} seconds.`,
      { option: "--timeout" },
    );
  }
  return value;
}

/** Builds a non-mutating plan for `machines run` across the selected machines. */
export async function planMachineRun(
  names: readonly string[],
  command: string,
  options: { sudo?: boolean; timeoutSeconds?: number } = {},
  deps: MachineActionDeps = {},
): Promise<MachineRunPlan> {
  const validCommand = validateRunCommand(command);
  const timeoutSeconds = validateRunTimeout(options.timeoutSeconds);
  const useSudo = options.sudo === true;
  const machines = names.map((n) => requireMachine(n, deps));

  const entries: MachineRunPlanEntry[] = [];
  for (const m of machines) {
    try {
      await resolveTarget(m.name, deps, { remoteCommand: ["sh", "-s"] });
    } catch (e) {
      const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed";
      entries.push({
        machine: m.name,
        address: m.address,
        user: m.user,
        port: m.port,
        sudo: useSudo ? "none" : "none-needed",
        action: "refuse",
        reason,
        message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }),
        hint: reason === "identity-unknown" || reason === "identity-changed" ? machineReasonHint(reason, m) : null,
      });
      continue;
    }

    if (!useSudo) {
      entries.push({
        machine: m.name,
        address: m.address,
        user: m.user,
        port: m.port,
        sudo: "none-needed",
        action: "run",
        reason: null,
        message: `Run command as ${m.user}.`,
        hint: null,
      });
      continue;
    }

    try {
      const mode = await sudoMode(m.name, deps);
      if (mode === "none") {
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          sudo: mode,
          action: "refuse",
          reason: "sudo",
          message: `${m.user} on ${m.name} cannot use sudo.`,
          hint: `Use a user with sudo or run without --sudo.`,
        });
      } else if (mode === "password" && !deps.interactive) {
        const refusal = sudoRefusal(m.name, "run");
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          sudo: mode,
          action: "refuse",
          reason: "sudo",
          message: refusal.message,
          hint: String(refusal.details?.command ?? ""),
        });
      } else {
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          port: m.port,
          sudo: mode,
          action: "run",
          reason: null,
          message: `Run command with sudo (${mode}).`,
          hint: null,
        });
      }
    } catch (e) {
      const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed";
      entries.push({
        machine: m.name,
        address: m.address,
        user: m.user,
        port: m.port,
        sudo: "none",
        action: "refuse",
        reason,
        message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }),
        hint: null,
      });
    }
  }

  return { command: validCommand, sudo: useSudo, timeoutSeconds, machines: entries };
}

export interface ExecuteRunOptions {
  passwords?: Map<string, string>;
  secrets?: readonly string[];
  onStateChange?: (machine: string, state: RunLiveState) => void;
  onProgress?: (result: MachineRunResult) => void;
}

/** Executes a planned command across machines using `runOnMachines` (limit 8). */
export async function executeMachineRun(
  plan: MachineRunPlan,
  options: ExecuteRunOptions = {},
  deps: MachineActionDeps = {},
): Promise<MachineRunResult[]> {
  const origin = deps.origin ?? "cli";
  const deadlineMs = plan.timeoutSeconds * 1000;
  const extraSecrets = [...(options.secrets ?? [])];
  for (const pw of options.passwords?.values() ?? []) {
    if (pw) extraSecrets.push(pw);
  }

  for (const entry of plan.machines) {
    options.onStateChange?.(entry.machine, "queued");
  }

  const recorded = new Set<string>();
  const recordAndReturn = (result: MachineRunResult, startedAt: string): MachineRunResult => {
    if (recorded.has(result.machine)) return result;
    recorded.add(result.machine);
    const finishedAt = nowIso(deps);
    const summaryText =
      result.state === "ok"
        ? `Command exited 0 (${result.durationMs} ms).`
        : result.message ?? `Command finished with state ${result.state} (code ${result.code}).`;
    const rec = recordMachineRun(
      {
        machine: result.machine,
        action: "run",
        origin,
        startedAt,
        finishedAt,
        code: result.code,
        state: result.state,
        summary: summaryText,
        secrets: extraSecrets,
        bestEffort: true,
      },
      deps,
    );
    const final = rec.warning ? { ...result, runWarning: rec.warning } : result;
    options.onStateChange?.(final.machine, final.state);
    options.onProgress?.(final);
    return final;
  };

  return runOnMachines(
    plan.machines,
    async (entry, signal) => {
      const startedMs = (deps.clock?.now() ?? deps.now?.() ?? new Date()).getTime();
      const startedAt = new Date(startedMs).toISOString();

      if (entry.action === "refuse") {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "refused",
            code: entry.reason === "sudo" ? ExitCode.SUDO_PASSWORD : ExitCode.USAGE,
            durationMs: 0,
            stdout: "",
            stderr: "",
            stdoutTruncatedBytes: 0,
            stderrTruncatedBytes: 0,
            binaryReplaced: false,
            reason: entry.reason,
            message: entry.message,
            hint: entry.hint,
          },
          startedAt,
        );
      }

      options.onStateChange?.(entry.machine, "running");
      const machine = requireMachine(entry.machine, deps);
      const script = plan.command.endsWith("\n") ? plan.command : `${plan.command}\n`;

      let res;
      if (plan.sudo && entry.sudo !== "none-needed") {
        const pw = options.passwords?.get(entry.machine);
        res = await runElevated(
          entry.machine,
          entry.sudo,
          script,
          { password: pw, timeoutMs: deadlineMs, signal },
          deps,
        );
      } else {
        const target = await resolveTarget(entry.machine, deps, { remoteCommand: ["sh", "-s"] });
        res = await sshRunnerOf(deps)({
          argv: target.argv,
          stdin: script,
          timeoutMs: deadlineMs,
          signal,
        });
      }

      const durationMs = Math.max(0, (deps.clock?.now() ?? deps.now?.() ?? new Date()).getTime() - startedMs);
      if (signal.aborted) {
        const cause = signal.reason === "deadline" ? "timeout" : "cancelled";
        return recordAndReturn(
          {
            machine: entry.machine,
            state: cause,
            code: cause === "timeout" ? 124 : ExitCode.INTERRUPTED,
            durationMs,
            stdout: "",
            stderr: "",
            stdoutTruncatedBytes: 0,
            stderrTruncatedBytes: 0,
            binaryReplaced: false,
            reason: cause === "timeout" ? "timeout" : null,
            message: cause === "timeout" ? `Timed out after ${plan.timeoutSeconds} s.` : "Cancelled.",
            hint: null,
          },
          startedAt,
        );
      }

      const out = cleanAndLimitOutput(res.stdout, { secrets: extraSecrets });
      const err = cleanAndLimitOutput(res.stderr, { secrets: extraSecrets });
      const binaryReplaced = out.binaryReplaced || err.binaryReplaced;

      if (res.timedOut) {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "timeout",
            code: 124,
            durationMs,
            stdout: out.text,
            stderr: err.text,
            stdoutTruncatedBytes: out.truncatedBytes,
            stderrTruncatedBytes: err.truncatedBytes,
            binaryReplaced,
            reason: "timeout",
            message: `Timed out after ${plan.timeoutSeconds} s.`,
            hint: null,
          },
          startedAt,
        );
      }

      if (res.code === 0) {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "ok",
            code: 0,
            durationMs,
            stdout: out.text,
            stderr: err.text,
            stdoutTruncatedBytes: out.truncatedBytes,
            stderrTruncatedBytes: err.truncatedBytes,
            binaryReplaced,
            reason: null,
            message: null,
            hint: null,
          },
          startedAt,
        );
      }

      const kind = classifyRemoteFailure(res, plan.sudo);
      const message =
        res.code === 255
          ? `Connection lost while running command on ${entry.machine}.`
          : err.text.trim().slice(0, 500) || `Remote command exited with code ${res.code}.`;
      return recordAndReturn(
        {
          machine: entry.machine,
          state: kind.status === "refused" ? "refused" : "failed",
          code: res.code,
          durationMs,
          stdout: out.text,
          stderr: err.text,
          stdoutTruncatedBytes: out.truncatedBytes,
          stderrTruncatedBytes: err.truncatedBytes,
          binaryReplaced,
          reason: kind.reason,
          message,
          hint: kind.reason === "failed" ? null : machineReasonHint(kind.reason, machine),
        },
        startedAt,
      );
    },
    {
      limit: ACTION_LIMIT,
      deadlineMs,
      signal: deps.signal,
      onTimeout: (entry) =>
        recordAndReturn(
          {
            machine: entry.machine,
            state: "timeout",
            code: 124,
            durationMs: deadlineMs,
            stdout: "",
            stderr: "",
            stdoutTruncatedBytes: 0,
            stderrTruncatedBytes: 0,
            binaryReplaced: false,
            reason: "timeout",
            message: `Timed out after ${plan.timeoutSeconds} s.`,
            hint: null,
          },
          nowIso(deps),
        ),
      onCancel: (entry) =>
        recordAndReturn(
          {
            machine: entry.machine,
            state: "cancelled",
            code: ExitCode.INTERRUPTED,
            durationMs: 0,
            stdout: "",
            stderr: "",
            stdoutTruncatedBytes: 0,
            stderrTruncatedBytes: 0,
            binaryReplaced: false,
            reason: null,
            message: "Cancelled.",
            hint: null,
          },
          nowIso(deps),
        ),
      onError: (entry, e) =>
        recordAndReturn(
          {
            machine: entry.machine,
            state: "failed",
            code: e instanceof AppError ? e.code : ExitCode.GENERIC_ERROR,
            durationMs: 0,
            stdout: "",
            stderr: "",
            stdoutTruncatedBytes: 0,
            stderrTruncatedBytes: 0,
            binaryReplaced: false,
            reason: ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed",
            message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500, secrets: extraSecrets }),
            hint: null,
          },
          nowIso(deps),
        ),
    },
    { clock: deps.clock },
  );
}

export function batchExitCode(results: readonly { state: RunFinalState }[]): ExitCode {
  if (results.some((r) => r.state === "cancelled")) return ExitCode.INTERRUPTED;
  return results.every((r) => r.state === "ok" || r.state === "skipped") ? ExitCode.SUCCESS : ExitCode.PARTIAL;
}

export * from "./actions-update.ts";
export * from "./actions-reboot.ts";
export * from "./actions-remote-init.ts";
export * from "./actions-inventory.ts";
