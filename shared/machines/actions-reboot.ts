/**
 * Safe machine reboot with typed confirmation, Swarm manager/quorum protection
 * and optional wait-for-return with host identity verification
 * (spec 0119, FR-004, FR-008, NFR-002..NFR-004, AC-011..AC-013).
 */
import { readFileSync } from "node:fs";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { listNodes, type NodesListResult, type SwarmNodeSummary } from "../docker/nodes.ts";
import { DockerClient } from "../service/sources/docker.ts";
import {
  ACTION_LIMIT,
  classifyRemoteFailure,
  isSelfMachine,
  nowIso,
  type ActionErrorReason,
  type MachineActionDeps,
} from "./actions.ts";
import { recordMachineRun, type RunFinalState, type RunLiveState } from "./runs.ts";
import { classifySshError, machineReasonHint, resolveTarget, shellQuote, sshRunnerOf } from "./ssh.ts";
import { cleanRemote, runOnMachines, systemClock } from "./status.ts";
import { normalizeAddress, requireMachine, type Machine } from "./store.ts";
import { runElevated, sudoMode, sudoRefusal, type SudoMode } from "./sudo.ts";

/** Maximum wait time for a rebooted machine to come back (AC-013: 10 min). */
export const REBOOT_WAIT_DEADLINE_MS = 10 * 60_000;
export const REBOOT_POLL_INTERVAL_MS = 5_000;

/** The boot id of this machine, or empty where the kernel does not tell it. */
export function localBootId(): string {
  try {
    return readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim();
  } catch {
    return "";
  }
}

const BOOT_ID_LINE = "boot=$(cat /proc/sys/kernel/random/boot_id 2>/dev/null || true)";

/**
 * Restarts the machine after two readings of its boot id: the one of this
 * machine is refused there, whatever name or address led to it, and the id
 * printed tells later a machine that came back from one that never left.
 */
export function buildRebootScript(localId: string): string {
  return [
    BOOT_ID_LINE,
    ...(localId ? [`if [ "$boot" = ${shellQuote(localId)} ]; then printf 'SV:FAIL=self\\n'; exit 3; fi`] : []),
    "printf 'SV:boot=%s\\n' \"$boot\"",
    "systemctl reboot",
    "",
  ].join("\n");
}

const BACK_SCRIPT = `${BOOT_ID_LINE}\nprintf 'SV:boot=%s\\nSV:BACK\\n' "$boot"\n`;
const bootIdOf = (stdout: string) => /^SV:boot=(\S+)\s*$/m.exec(stdout)?.[1] ?? null;

export interface RebootDeps extends MachineActionDeps {
  /** Boot id of this machine; tests pass their own. */
  localBootId?: () => string;
  listSwarmNodes?: () => Promise<NodesListResult>;
}

/**
 * Verifies that `--confirm-name` lists every target machine name (in any
 * order). Refuses with exit 2 if any name is missing or mismatched.
 */
export function checkRebootConfirmNames(targets: readonly string[], confirmNameRaw: string | undefined): void {
  const expected = new Set(targets);
  const provided = new Set(
    (confirmNameRaw ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const missing = [...expected].filter((n) => !provided.has(n));
  if (!confirmNameRaw || missing.length > 0 || provided.size !== expected.size) {
    throw error.usage(
      `Refusing to reboot without typed confirmation for every target. Pass --confirm-name ${[...expected].join(",")}.`,
      { option: "--confirm-name", expected: [...expected], missing },
    );
  }
}

function stripPort(addr: string | null | undefined): string {
  if (!addr) return "";
  return addr.replace(/:\d+$/, "");
}

function matchSwarmNode(machine: Machine, nodes: readonly SwarmNodeSummary[]): SwarmNodeSummary | undefined {
  const swarmLinks = machine.links.filter((l) => l.kind === "swarm");
  for (const link of swarmLinks) {
    const byId = nodes.find((n) => n.id === link.nodeId);
    if (byId) return byId;
  }
  const addr = normalizeAddress(machine.address);
  return nodes.find(
    (n) => (n.addr && normalizeAddress(stripPort(n.addr)) === addr) || normalizeAddress(n.hostname) === normalizeAddress(machine.name),
  );
}

function hasManagerLinkHint(machine: Machine): boolean {
  if (machine.lastState?.swarmRole === "worker") return false;
  if (machine.lastState?.swarmRole === "manager") return true;
  if (machine.tags.includes("swarm-manager")) return true;
  return machine.links.some((l) => l.kind === "swarm");
}

/**
 * Checks Swarm manager quorum safety before rebooting. Refuses rebooting all
 * managers or losing quorum; when Swarm nodes cannot be read, treats each
 * Swarm-linked manager machine as a manager and allows at most one per request.
 */
export async function checkSwarmRebootSafety(
  machines: readonly Machine[],
  deps: RebootDeps = {},
): Promise<{ swarmReadable: boolean; managersInTargets: string[] }> {
  let nodesResult: NodesListResult | null = null;
  try {
    nodesResult = deps.listSwarmNodes ? await deps.listSwarmNodes() : await listNodes(new DockerClient());
  } catch {
    nodesResult = null;
  }

  if (nodesResult?.available && nodesResult.nodes.length > 0) {
    const allManagers = nodesResult.nodes.filter((n) => n.role === "manager");
    const reachableManagers = allManagers.filter((n) => n.reachability === "reachable");
    const targetedManagerNodes = new Map<string, string>();
    for (const m of machines) {
      const node = matchSwarmNode(m, nodesResult.nodes);
      if (node && node.role === "manager") {
        targetedManagerNodes.set(node.id, m.name);
      }
    }
    const managersInTargets = [...targetedManagerNodes.values()];
    if (allManagers.length > 0 && managersInTargets.length > 0) {
      if (targetedManagerNodes.size >= allManagers.length) {
        throw error.usage(
          `Refusing to reboot all Swarm managers at once (${managersInTargets.join(", ")}). Reboot one manager at a time to keep the cluster available.`,
          { reason: "swarm-quorum", managers: managersInTargets },
        );
      }
      const targetedReachable = reachableManagers.filter((n) => targetedManagerNodes.has(n.id)).length;
      const remainingReachable = reachableManagers.length - targetedReachable;
      const quorumNeeded = Math.floor(allManagers.length / 2) + 1;
      if (remainingReachable < quorumNeeded) {
        throw error.usage(
          `Refusing to reboot ${managersInTargets.join(", ")}: only ${remainingReachable} of ${allManagers.length} Swarm managers would remain reachable (quorum needs ${quorumNeeded}). Reboot one manager at a time.`,
          { reason: "swarm-quorum", managers: managersInTargets, remainingReachable, quorumNeeded },
        );
      }
    }
    // A target that was a manager in its last reading and matches no node (the list has another address) still counts.
    const unmatched = machines.filter((m) => !matchSwarmNode(m, nodesResult!.nodes) && hasManagerLinkHint(m)).map((m) => m.name);
    const every = [...managersInTargets, ...unmatched];
    if (unmatched.length && every.length > 1) {
      throw error.usage(
        `Refusing to reboot ${every.join(", ")}: ${unmatched.join(", ")} looks like a Swarm manager and matches no node of the list. Reboot one manager at a time.`,
        { reason: "swarm-quorum", managers: every },
      );
    }
    return { swarmReadable: true, managersInTargets: every };
  }

  // Swarm nodes unreadable: treat each target with a manager link as a manager; allow at most one.
  const linkedManagers = machines.filter(hasManagerLinkHint).map((m) => m.name);
  if (linkedManagers.length > 1) {
    throw error.usage(
      `Cannot read Swarm nodes from this machine, and ${linkedManagers.length} targets have Swarm manager links (${linkedManagers.join(", ")}). Reboot at most one manager per request.`,
      { reason: "swarm-quorum", managers: linkedManagers },
    );
  }
  return { swarmReadable: false, managersInTargets: linkedManagers };
}

export interface MachineRebootPlanEntry {
  machine: string;
  address: string;
  user: string;
  sudo: SudoMode;
  isSwarmManager: boolean;
  action: "reboot" | "refuse";
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
}

export interface MachineRebootPlan {
  swarmReadable: boolean;
  machines: MachineRebootPlanEntry[];
}

export interface MachineRebootResult {
  machine: string;
  state: RunFinalState;
  rebootState: "reboot-requested" | "back" | "not-back" | "refused" | "failed" | "cancelled";
  code: number;
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
  runWarning?: string;
}

/** Validates self-machine, Swarm quorum and sudo mode for a reboot request. */
export async function planMachineReboot(
  names: readonly string[],
  deps: RebootDeps = {},
): Promise<MachineRebootPlan> {
  if (!names.length) {
    throw error.usage("Specify at least one machine to reboot.", { argument: "names" });
  }
  const machines = names.map((n) => requireMachine(n, deps));

  for (const m of machines) {
    if (isSelfMachine(m, deps)) {
      throw error.usage(
        `Refusing to reboot ${m.name}: it is this machine. Rebooting it through SetupVibe would interrupt the running service.`,
        { machine: m.name, reason: "self-machine" },
      );
    }
  }

  const swarm = await checkSwarmRebootSafety(machines, deps);
  const managerSet = new Set(swarm.managersInTargets);

  const entries: MachineRebootPlanEntry[] = [];
  for (const m of machines) {
    try {
      const mode = await sudoMode(m.name, deps);
      if (mode === "none") {
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          sudo: mode,
          isSwarmManager: managerSet.has(m.name),
          action: "refuse",
          reason: "sudo",
          message: `${m.user} on ${m.name} cannot use sudo to reboot.`,
          hint: `Use root or grant sudo to ${m.user} on ${m.name}.`,
        });
      } else if (mode === "password" && !deps.interactive) {
        const refusal = sudoRefusal(m.name, "reboot");
        entries.push({
          machine: m.name,
          address: m.address,
          user: m.user,
          sudo: mode,
          isSwarmManager: managerSet.has(m.name),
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
          sudo: mode,
          isSwarmManager: managerSet.has(m.name),
          action: "reboot",
          reason: null,
          message: `Reboot ${m.name} via systemctl reboot (${mode}).`,
          hint: null,
        });
      }
    } catch (e) {
      const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed";
      entries.push({
        machine: m.name,
        address: m.address,
        user: m.user,
        sudo: "none",
        isSwarmManager: managerSet.has(m.name),
        action: "refuse",
        reason,
        message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }),
        hint: reason === "identity-unknown" || reason === "identity-changed" ? machineReasonHint(reason, m) : null,
      });
    }
  }

  return { swarmReadable: swarm.swarmReadable, machines: entries };
}

export interface ExecuteRebootOptions {
  wait?: boolean;
  passwords?: Map<string, string>;
  onStateChange?: (machine: string, state: RunLiveState) => void;
  onProgress?: (result: MachineRebootResult) => void;
}

/** Reboots planned machines and optionally waits up to 10 minutes for return with same host identity. */
export async function executeMachineReboot(
  plan: MachineRebootPlan,
  options: ExecuteRebootOptions = {},
  deps: RebootDeps = {},
): Promise<MachineRebootResult[]> {
  const origin = deps.origin ?? "cli";
  const clock = deps.clock ?? systemClock;
  const wait = options.wait === true;
  const deadlineMs = wait ? REBOOT_WAIT_DEADLINE_MS + 30_000 : 60_000;
  const secrets = [...(options.passwords?.values() ?? [])].filter(Boolean);

  for (const entry of plan.machines) {
    options.onStateChange?.(entry.machine, "queued");
  }

  const recorded = new Set<string>();
  const recordAndReturn = (result: MachineRebootResult, startedAt: string): MachineRebootResult => {
    if (recorded.has(result.machine)) return result;
    recorded.add(result.machine);
    const rec = recordMachineRun(
      {
        machine: result.machine,
        action: "reboot",
        origin,
        startedAt,
        finishedAt: nowIso(deps),
        code: result.code,
        state: result.state,
        summary: result.message,
        secrets,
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
      const startedAt = nowIso(deps);
      if (entry.action === "refuse") {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "refused",
            rebootState: "refused",
            code: entry.reason === "sudo" ? ExitCode.SUDO_PASSWORD : ExitCode.USAGE,
            reason: entry.reason,
            message: entry.message,
            hint: entry.hint,
          },
          startedAt,
        );
      }

      options.onStateChange?.(entry.machine, "running");
      const machine = requireMachine(entry.machine, deps);
      const pw = options.passwords?.get(entry.machine);

      const res = await runElevated(
        entry.machine,
        entry.sudo,
        buildRebootScript((deps.localBootId ?? localBootId)()),
        { password: pw, timeoutMs: 30_000, signal },
        deps,
      );

      if (/^SV:FAIL=self\s*$/m.test(res.stdout)) {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "refused",
            rebootState: "refused",
            code: ExitCode.USAGE,
            reason: "self-machine",
            message: `${entry.machine} is this machine; it was not restarted.`,
            hint: null,
          },
          startedAt,
        );
      }
      const bootBefore = bootIdOf(res.stdout);

      // SSH commonly disconnects with exit 255 as the remote machine reboots (S-003).
      const accepted = res.code === 0 || (res.code === 255 && !/REMOTE HOST IDENTIFICATION HAS CHANGED|Host key verification failed|Permission denied|Connection timed out|Connection refused|No route to host|Could not resolve hostname|Operation timed out|Network is unreachable/i.test(res.stderr));
      if (!accepted) {
        const kind = classifyRemoteFailure(res, true);
        return recordAndReturn(
          {
            machine: entry.machine,
            state: kind.status === "refused" ? "refused" : "failed",
            rebootState: kind.status === "refused" ? "refused" : "failed",
            code: res.code,
            reason: kind.reason,
            message: cleanRemote(res.stderr.trim() || `Reboot command failed with code ${res.code}.`, { maxLength: 500, secrets }),
            hint: kind.reason === "failed" ? null : machineReasonHint(kind.reason, machine),
          },
          startedAt,
        );
      }

      if (!wait) {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "ok",
            rebootState: "reboot-requested",
            code: 0,
            reason: null,
            message: `Reboot requested on ${entry.machine}.`,
            hint: null,
          },
          startedAt,
        );
      }

      // Wait for machine to come back with the exact same verified host identity.
      const waitStart = clock.now().getTime();
      let lastReason: ActionErrorReason = "unreachable";
      let lastDetail = "Host has not answered yet.";
      let wentDown = false;

      while (!signal.aborted) {
        const elapsed = clock.now().getTime() - waitStart;
        if (elapsed >= REBOOT_WAIT_DEADLINE_MS) {
          return recordAndReturn(
            {
              machine: entry.machine,
              state: "timeout",
              rebootState: "not-back",
              code: 124,
              reason: "not-back",
              message: `${entry.machine} did not come back within 10 minutes (last reason: ${lastReason}: ${lastDetail}).`,
              hint: machineReasonHint(lastReason === "not-back" ? "unreachable" : (lastReason as any), machine),
            },
            startedAt,
          );
        }

        try {
          await clock.sleep(REBOOT_POLL_INTERVAL_MS, signal);
        } catch {
          break;
        }
        if (signal.aborted) break;

        try {
          const target = await resolveTarget(entry.machine, deps, { remoteCommand: ["sh", "-s"] });
          const probe = await sshRunnerOf(deps)({
            argv: target.argv,
            stdin: BACK_SCRIPT,
            timeoutMs: 10_000,
            signal,
          });
          const bootNow = bootIdOf(probe.stdout);
          const answered = probe.code === 0 && probe.stdout.includes("SV:BACK");
          // Still the same boot, or no boot id and no fall seen yet: the restart is on its way.
          if (answered && (bootBefore && bootNow ? bootNow === bootBefore : !wentDown)) {
            lastReason = "not-back";
            lastDetail = "the machine is still up from before the restart";
            continue;
          }
          if (answered) {
            return recordAndReturn(
              {
                machine: entry.machine,
                state: "ok",
                rebootState: "back",
                code: 0,
                reason: null,
                message: `${entry.machine} is back online with the same SSH identity.`,
                hint: null,
              },
              startedAt,
            );
          }
          const kind = classifySshError(probe.stderr, probe.code, { batchMode: true });
          if (kind.reason === "identity-changed") {
            return recordAndReturn(
              {
                machine: entry.machine,
                state: "refused",
                rebootState: "refused",
                code: ExitCode.NETWORK_OR_API,
                reason: "identity-changed",
                message: machineReasonHint("identity-changed", machine),
                hint: machineReasonHint("identity-changed", machine),
              },
              startedAt,
            );
          }
          wentDown = true;
          lastReason = kind.reason;
          lastDetail = cleanRemote(probe.stderr.trim() || `SSH exit ${probe.code}`, { maxLength: 200 });
        } catch (e) {
          const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "unreachable";
          if (reason === "identity-changed") {
            return recordAndReturn(
              {
                machine: entry.machine,
                state: "refused",
                rebootState: "refused",
                code: ExitCode.NETWORK_OR_API,
                reason: "identity-changed",
                message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }),
                hint: machineReasonHint("identity-changed", machine),
              },
              startedAt,
            );
          }
          lastReason = reason;
          lastDetail = cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 200 });
        }
      }

      const isTimeout = signal.reason === "deadline";
      return recordAndReturn(
        {
          machine: entry.machine,
          state: isTimeout ? "timeout" : "cancelled",
          rebootState: isTimeout ? "not-back" : "cancelled",
          code: isTimeout ? 124 : ExitCode.INTERRUPTED,
          reason: isTimeout ? "not-back" : null,
          message: isTimeout
            ? `${entry.machine} did not come back within 10 minutes (last reason: ${lastReason}).`
            : "Cancelled.",
          hint: null,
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
            rebootState: "not-back",
            code: 124,
            reason: "not-back",
            message: `${entry.machine} did not come back within 10 minutes.`,
            hint: null,
          },
          nowIso(deps),
        ),
      onCancel: (entry) =>
        recordAndReturn(
          {
            machine: entry.machine,
            state: "cancelled",
            rebootState: "cancelled",
            code: ExitCode.INTERRUPTED,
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
            rebootState: "failed",
            code: e instanceof AppError ? e.code : ExitCode.GENERIC_ERROR,
            reason: ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed",
            message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500, secrets }),
            hint: null,
          },
          nowIso(deps),
        ),
    },
    { clock },
  );
}
