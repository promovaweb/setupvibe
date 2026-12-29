/**
 * Data of the Machines screen of the TUI (spec 0118, T060): the registered
 * `machines` command run in this process, the keys of DEC-010, the reading
 * of the answers and the summary of the Home card. Nothing here draws.
 *
 * The TUI runs the same command as the CLI, never a shell path of its own.
 * A run gets the terminal (`interactive`) only when the screen handed it
 * over: creating a key with `ssh-keygen` and installing a key on a machine
 * that takes only a password, where `ssh` itself asks for it. The sudo
 * password of a machine reaches the command only through `promptSecret`,
 * from the map the screen gives for that one run; it is never an option, an
 * argument or a line of the plan.
 *
 * `machinesTuiDeps` replaces the command and its dependencies (database,
 * SSH runner, clock, Tailscale client) in the tests.
 */
import { createMachinesCommand, type MachinesCommandDeps } from "../commands/machines.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Result } from "../core/cli/registry.ts";
import { NEXT_STEP_IDS, type NextStep, type NextStepId, type NextStepLevel } from "../machines/next-step.ts";
import { listMachines, type Machine, type MachineLink } from "../machines/store.ts";
import { plainText } from "./model.ts";

type Row = Record<string, any>;

/** A run of the command: the words after `machines`, the arguments and the options. */
export interface MachinesRequest {
  path: string[];
  args: string[];
  options: Record<string, string | boolean>;
}

/** What the screen gives one run. */
export interface MachinesHooks {
  /** A line of progress of the command (`✓ web-1 up`). */
  onProgress?: (line: string) => void;
  /** Sudo password of each machine that asks for one, for this run only. */
  sudo?: ReadonlyMap<string, string>;
  /** The screen is suspended: the command may use the terminal. */
  terminal?: boolean;
  /** Password of the new account of `remote-init --password-stdin`, for this run only (spec 0119). */
  account?: string;
  /** The screen asks the passwords itself: a plan does not refuse a machine whose sudo asks for one. */
  prompts?: boolean;
}

/** Runs the registered `machines` command in this process. */
export async function runMachinesCommand(request: MachinesRequest, hooks: MachinesHooks = {}): Promise<Result> {
  const sudo = hooks.sudo;
  const account = hooks.account;
  const deps: MachinesCommandDeps = {
    ...machinesTuiDeps.command,
    // Every action of this screen is recorded with origin tui (spec 0119, FR-007).
    origin: "tui",
    ...(hooks.terminal || sudo || account || hooks.prompts ? { interactive: true } : {}),
    // The command asks `sudo password for <user>@<machine>` and `Account password for <user> on <machine>`:
    // the answers come from what the screen typed for this run, never from a prompt of the terminal.
    ...(sudo || account || hooks.prompts
      ? {
          promptSecret: async (label: string) => {
            if (label.startsWith("Account password for ")) return account ?? "";
            return [...(sudo ?? [])].find(([name]) => label.endsWith(`@${name}`))?.[1] ?? "";
          },
        }
      : {}),
  };
  let command: Command = createMachinesCommand(deps);
  for (const name of request.path) {
    const next = command.subcommands?.find((one) => one.name === name);
    if (!next) throw new AppError(ExitCode.USAGE, `Unknown command machines ${request.path.join(" ")}.`);
    command = next;
  }
  return command.run!({
    args: request.args,
    options: request.options,
    json: false,
    path: ["machines", ...request.path],
    interactive: false,
    stdout: () => {},
    stderr: (text) => {
      for (const line of text.split("\n")) if (line.trim()) hooks.onProgress?.(line);
    },
  });
}

/** Replaceable parts, for tests. */
export const machinesTuiDeps = {
  run: runMachinesCommand as (request: MachinesRequest, hooks?: MachinesHooks) => Promise<Result>,
  command: {} as MachinesCommandDeps,
};

/** For tests: whether a typed sudo password waits in memory. */
export const machinesTuiProbe = { holdsValue: (): boolean => false };

/** Keys of DEC-010 of specs 0118 and 0119. `E`, `L`, `T`, `P` and `M` stay global. */
export const MACHINES_KEYS = {
  add: "n", import: "i", edit: "e", remove: "R", trust: "c", status: "u", mark: "space", markAll: "a",
  tailscale: "t", address: "w", installKey: "k", detail: "enter", go: "g", newKey: "n", removeKey: "X",
  // Spec 0119, DEC-010: the daily actions on the List.
  terminal: "s", command: "x", update: "U", reboot: "B", remoteInit: "I", inventory: "G", history: "h",
} as const;

/** Text of a third party: no control sequence, one line, at most `max` characters. */
export function safe(value: unknown, max = 512): string {
  const text = plainText(String(value ?? "")).replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** Why a run failed: the message and the reason of the command, or that it could not start. */
export interface Failure {
  reason: string;
  message: string;
  code?: number;
}

export function failureOf(e: unknown): Failure {
  if (e instanceof AppError) {
    const reason = typeof e.details?.reason === "string" ? e.details.reason : e.code === ExitCode.SUDO_PASSWORD ? "sudo" : "failed";
    return { reason, message: safe(e.message), code: e.code };
  }
  return { reason: "start", message: safe(e instanceof Error ? e.message : e) };
}

/* ---------------------------------------------------------------- State */

export type StateKind = "up" | "down" | "changed" | "unknown" | "access" | "error" | "never";

/** State of a machine, from the last saved reading and its host identity. */
export function stateOf(m: Pick<Machine, "lastState" | "hostFingerprint">): StateKind {
  const s = (m.lastState ?? {}) as Row;
  if (s.reason === "identity-changed") return "changed";
  if (s.status === "down" || s.reason === "unreachable") return "down";
  if (!m.hostFingerprint || s.reason === "identity-unknown") return "unknown";
  if (!m.lastState) return "never";
  if (s.status === "up") return "up";
  if (s.reason === "access" || s.reason === "needs-key" || s.reason === "needs-agent" || s.reason === "sudo") return "access";
  return "error";
}

/** Symbol and tone of each state: symbol, color and word, never only color. */
export const STATE_LOOK: Record<StateKind, { symbol: string; tone: "ok" | "warn" | "error" | "dim" }> = {
  up: { symbol: "●", tone: "ok" },
  down: { symbol: "✗", tone: "error" },
  changed: { symbol: "!", tone: "error" },
  unknown: { symbol: "○", tone: "warn" },
  access: { symbol: "!", tone: "warn" },
  error: { symbol: "✗", tone: "error" },
  never: { symbol: "○", tone: "dim" },
};

/** The node of Tailscale is connected in the last reading, or the machine came from the tailnet. */
export const withTailscale = (m: Machine) => (m.lastState as Row | null)?.tailscale?.state === "Running";

/** Counts of the summary: the ones that answer, do not answer, have no identity and have Tailscale. */
export function summaryOf(machines: readonly Machine[]) {
  const states = machines.map(stateOf);
  return {
    total: machines.length,
    up: states.filter((s) => s === "up").length,
    down: states.filter((s) => s === "down" || s === "error" || s === "access").length,
    noIdentity: states.filter((s) => s === "unknown" || s === "changed").length,
    tailscale: machines.filter(withTailscale).length,
  };
}

/** The Home card: the saved list only, never a connection. */
export function machinesHomeSummary(): ReturnType<typeof summaryOf> | undefined {
  try {
    return summaryOf(listMachines());
  } catch {
    return undefined;
  }
}

/* ---------------------------------------------------------------- Links */

/** Module of the TUI each link opens with `g`. */
export const LINK_MODULE: Record<MachineLink["kind"], string> = { swarm: "docker", ansible: "ansible", proxmox: "proxmox", tailscale: "tailscale" };

/** What a link shows: the node, the host or the VM it points to. */
export function linkText(link: MachineLink): string {
  if (link.kind === "ansible") return [link.project, link.environment, link.host].map((v) => safe(v, 40)).join(" / ");
  if (link.kind === "proxmox") return [link.connection, link.node, String(link.vmid)].map((v) => safe(v, 40)).join(" / ");
  return safe(link.nodeId, 64);
}

/* --------------------------------------------------------------- Answers */

/** A line of progress of `status` or `tailscale install`: the mark, the machine and the word. */
export function progressOf(line: string): { machine: string; mark: string; word: string } | undefined {
  const m = /^\s*([✓✗!\-↷])\s+([a-z0-9][a-z0-9-]*)\s+(\S+)/.exec(plainText(line));
  return m ? { mark: m[1]!, machine: m[2]!, word: m[3]! } : undefined;
}

/** A machine as the screen receives it: the store row plus the `nextStep` of `machines list` and `machines show` (spec 0122, FR-002). */
export type TuiMachine = Machine & { nextStep?: NextStep };

/** Read of the list: the machines, or why it could not be read. */
export interface ListRead {
  loading: boolean;
  machines?: TuiMachine[];
  failure?: Failure;
}

/* ------------------------------------------------------------ Next step */

/** The step the command delivered, or undefined when it is missing or unknown: the screen translates it and never computes another one. */
export function nextStepOf(machine: { nextStep?: NextStep | null } | null | undefined): NextStep | undefined {
  const step = machine?.nextStep;
  if (!step || typeof step !== "object") return undefined;
  if (!(NEXT_STEP_IDS as readonly string[]).includes(step.id)) return undefined;
  if (step.level !== "error" && step.level !== "warn" && step.level !== "info" && step.level !== "ok") return undefined;
  return { id: step.id, level: step.level, command: typeof step.command === "string" ? step.command : "" };
}

/** Symbol and tone of each level of a next step: symbol, color and word, never only color. */
export const NEXT_STEP_LOOK: Record<NextStepLevel, { symbol: string; tone: "ok" | "warn" | "error" | "accent" }> = {
  error: { symbol: "✗", tone: "error" },
  warn: { symbol: "!", tone: "warn" },
  info: { symbol: "→", tone: "accent" },
  ok: { symbol: "✓", tone: "ok" },
};

/** The key of this screen that resolves each step (DEC-010): the same action the CLI command of the step names. */
export const NEXT_STEP_KEY: Record<NextStepId, string> = {
  "identity-changed": MACHINES_KEYS.trust,
  "identity-unknown": MACHINES_KEYS.trust,
  "needs-key": MACHINES_KEYS.installKey,
  "never-read": MACHINES_KEYS.status,
  unreachable: MACHINES_KEYS.status,
  "access-failed": MACHINES_KEYS.detail,
  "disk-full": MACHINES_KEYS.terminal,
  updates: MACHINES_KEYS.update,
  tailscale: MACHINES_KEYS.tailscale,
  ok: MACHINES_KEYS.status,
};

/** How the key of a step is named on screen: `enter` is a word, the rest are the key itself. */
export function nextStepKeyLabel(id: NextStepId): string {
  const key = NEXT_STEP_KEY[id];
  return key === "return" || key === "enter" ? "Enter" : key;
}
