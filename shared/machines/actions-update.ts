/**
 * Debian and Ubuntu package updates on managed SSH machines (spec 0119,
 * FR-003, NFR-001, NFR-003, NFR-005, AC-008..AC-010).
 *
 * Refuses this machine and non-Debian/Ubuntu hosts (Arch/Omarchy). Runs
 * noninteractive `apt-get update` and `apt-get -y upgrade` with
 * `--force-confold` and `DPkg::Lock::Timeout=600` (never `dist-upgrade` or
 * package removals) and reports `/var/run/reboot-required`.
 */
import { currentEditionId } from "../core/app/edition.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import {
  ACTION_LIMIT,
  classifyRemoteFailure,
  isSelfMachine,
  nowIso,
  type ActionErrorReason,
  type MachineActionDeps,
} from "./actions.ts";
import { recordMachineRun, type RunFinalState, type RunLiveState } from "./runs.ts";
import { classifySshError, machineReasonHint, resolveTarget, sshRunnerOf } from "./ssh.ts";
import { cleanRemote, parseMarkedOutput, runOnMachines } from "./status.ts";
import { requireMachine } from "./store.ts";
import { parseSudoProbe, runElevated, SUDO_PROBE_LINES, sudoRefusal, type SudoMode } from "./sudo.ts";

export const UPDATE_DEADLINE_MS = 15 * 60_000;
const SUPPORTED_UPDATE_OS = new Set(["debian", "ubuntu"]);

/** Read-only probe for OS identity and sudo mode without modifying the host. */
export const UPDATE_PROBE_SCRIPT = `LC_ALL=C
export LC_ALL
osv() { sed -n "s/^$1=//p" /etc/os-release 2>/dev/null | head -n 1 | sed 's/^"//; s/"$//'; }
if [ -r /etc/os-release ]; then
  printf 'SV:os_id=%s\\n' "$(osv ID | tr 'A-Z' 'a-z')"
  printf 'SV:os_version=%s\\n' "$(osv VERSION_ID)"
  printf 'SV:os_name=%s\\n' "$(osv PRETTY_NAME)"
else
  printf 'SV:os_id=\\n'
fi
${SUDO_PROBE_LINES}
printf 'SV:END\\n'
`;

/**
 * `|| rc=$?` keeps `set -e` from leaving before the output is printed, and
 * `</dev/null` keeps a package from reading the rest of the script.
 *
 * Noninteractive upgrade script preserving local configs and waiting up to 600s for the apt lock.
 */
export const UPDATE_SCRIPT = `set -eu
export LC_ALL=C
export DEBIAN_FRONTEND=noninteractive
apt-get -o DPkg::Lock::Timeout=600 update </dev/null
rc=0
out=$(apt-get -o DPkg::Lock::Timeout=600 -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold -y upgrade </dev/null 2>&1) || rc=$?
printf '%s\\n' "$out"
upgraded=$(printf '%s\\n' "$out" | sed -n 's/^\\([0-9][0-9]*\\) upgraded,.*/\\1/p' | tail -n 1)
printf 'SV:upgraded=%s\\n' "\${upgraded:-0}"
if [ -f /var/run/reboot-required ]; then
  printf 'SV:reboot_required=yes\\n'
else
  printf 'SV:reboot_required=no\\n'
fi
printf 'SV:END\\n'
exit "$rc"
`;

export interface MachineUpdatePlanEntry {
  machine: string;
  address: string;
  user: string;
  system: { id: string | null; version: string | null; name: string | null } | null;
  pendingUpdates: number | null;
  sudo: SudoMode;
  action: "update" | "refuse";
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
}

export interface MachineUpdatePlan {
  machines: MachineUpdatePlanEntry[];
}

export interface MachineUpdateResult {
  machine: string;
  state: RunFinalState;
  code: number;
  upgraded: number | null;
  rebootRequired: boolean;
  reason: ActionErrorReason | null;
  message: string;
  hint: string | null;
  runWarning?: string;
}

/** The end of what a command printed, without the markers of the script. */
const lastLines = (text: string) => text.split("\n").filter((l) => l.trim() && !l.startsWith("SV:")).slice(-3).join("\n");

const APT_LOCK_PATTERN = /Could not get lock|Unable to acquire the dpkg frontend lock|Unable to lock directory|Lock::Timeout|dpkg frontend lock/i;

/** Builds a non-mutating update plan for the selected machines. */
export async function planMachineUpdate(
  names: readonly string[],
  deps: MachineActionDeps = {},
): Promise<MachineUpdatePlan> {
  const machines = names.map((n) => requireMachine(n, deps));
  const edition = currentEditionId();

  const entries = await runOnMachines(
    machines,
    async (m, signal): Promise<MachineUpdatePlanEntry> => {
      const pending = typeof m.lastState?.updates === "number" ? m.lastState.updates : null;

      if (isSelfMachine(m, deps)) {
        return {
          machine: m.name,
          address: m.address,
          user: m.user,
          system: null,
          pendingUpdates: pending,
          sudo: "none",
          action: "refuse",
          reason: "self-machine",
          message: `${m.name} is this machine and cannot be updated remotely through machines update.`,
          hint: `Run locally instead: ${manifest.bin} ${edition} update`,
        };
      }

      try {
        const target = await resolveTarget(m.name, deps, { remoteCommand: ["sh", "-s"] });
        const res = await sshRunnerOf(deps)({
          argv: target.argv,
          stdin: UPDATE_PROBE_SCRIPT,
          timeoutMs: 15_000,
          signal,
        });
        if (res.code !== 0) {
          const kind = classifySshError(res.stderr, res.code, { batchMode: true });
          return {
            machine: m.name,
            address: m.address,
            user: m.user,
            system: null,
            pendingUpdates: pending,
            sudo: "none",
            action: "refuse",
            reason: kind.reason,
            message: cleanRemote(res.stderr.trim() || `Probe exited with code ${res.code}.`, { maxLength: 500 }),
            hint: machineReasonHint(kind.reason, m),
          };
        }

        const { fields } = parseMarkedOutput(res.stdout);
        const osId = (fields.get("os_id") ?? "").trim().toLowerCase() || null;
        const osVersion = (fields.get("os_version") ?? "").trim() || null;
        const osName = (fields.get("os_name") ?? "").trim() || null;
        const system = { id: osId, version: osVersion, name: osName };
        const mode = parseSudoProbe(res.stdout);

        if (!osId || !SUPPORTED_UPDATE_OS.has(osId)) {
          return {
            machine: m.name,
            address: m.address,
            user: m.user,
            system,
            pendingUpdates: pending,
            sudo: mode,
            action: "refuse",
            reason: "unsupported-system",
            message: `Package updates are only supported on Debian and Ubuntu (found ${osId ?? "unknown"}).`,
            hint: `Update this machine interactively in a terminal: ${manifest.bin} ${edition} machines ssh ${m.name}`,
          };
        }

        if (mode === "none") {
          return {
            machine: m.name,
            address: m.address,
            user: m.user,
            system,
            pendingUpdates: pending,
            sudo: mode,
            action: "refuse",
            reason: "sudo",
            message: `${m.user} on ${m.name} cannot use sudo.`,
            hint: `Use root or grant sudo to ${m.user} on ${m.name}.`,
          };
        }

        if (mode === "password" && !deps.interactive) {
          const refusal = sudoRefusal(m.name, "update");
          return {
            machine: m.name,
            address: m.address,
            user: m.user,
            system,
            pendingUpdates: pending,
            sudo: mode,
            action: "refuse",
            reason: "sudo",
            message: refusal.message,
            hint: String(refusal.details?.command ?? ""),
          };
        }

        return {
          machine: m.name,
          address: m.address,
          user: m.user,
          system,
          pendingUpdates: pending,
          sudo: mode,
          action: "update",
          reason: null,
          message: `Upgrade packages on ${osName ?? osId} with apt-get upgrade (${mode}).`,
          hint: null,
        };
      } catch (e) {
        const reason = ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed";
        return {
          machine: m.name,
          address: m.address,
          user: m.user,
          system: null,
          pendingUpdates: pending,
          sudo: "none",
          action: "refuse",
          reason,
          message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 }),
          hint: reason === "identity-unknown" || reason === "identity-changed" ? machineReasonHint(reason, m) : null,
        };
      }
    },
    {
      limit: ACTION_LIMIT,
      deadlineMs: 20_000,
      signal: deps.signal,
      onTimeout: (m): MachineUpdatePlanEntry => ({
        machine: m.name,
        address: m.address,
        user: m.user,
        system: null,
        pendingUpdates: null,
        sudo: "none",
        action: "refuse",
        reason: "timeout",
        message: `${m.name} did not answer the update probe in time.`,
        hint: null,
      }),
      onCancel: (m): MachineUpdatePlanEntry => ({
        machine: m.name,
        address: m.address,
        user: m.user,
        system: null,
        pendingUpdates: null,
        sudo: "none",
        action: "refuse",
        reason: "failed",
        message: "Cancelled.",
        hint: null,
      }),
    },
    { clock: deps.clock },
  );

  return { machines: entries };
}

export interface ExecuteUpdateOptions {
  passwords?: Map<string, string>;
  onStateChange?: (machine: string, state: RunLiveState) => void;
  onProgress?: (result: MachineUpdateResult) => void;
}

/** Executes a planned package update across machines. */
export async function executeMachineUpdate(
  plan: MachineUpdatePlan,
  options: ExecuteUpdateOptions = {},
  deps: MachineActionDeps = {},
): Promise<MachineUpdateResult[]> {
  const origin = deps.origin ?? "cli";
  const edition = currentEditionId();
  const secrets = [...(options.passwords?.values() ?? [])].filter(Boolean);

  for (const entry of plan.machines) {
    options.onStateChange?.(entry.machine, "queued");
  }

  const recorded = new Set<string>();
  const recordAndReturn = (result: MachineUpdateResult, startedAt: string): MachineUpdateResult => {
    if (recorded.has(result.machine)) return result;
    recorded.add(result.machine);
    const rec = recordMachineRun(
      {
        machine: result.machine,
        action: "update",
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
            code: entry.reason === "sudo" ? ExitCode.SUDO_PASSWORD : ExitCode.USAGE,
            upgraded: null,
            rebootRequired: false,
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
        UPDATE_SCRIPT,
        { password: pw, timeoutMs: UPDATE_DEADLINE_MS, signal },
        deps,
      );

      if (signal.aborted) {
        const isTimeout = signal.reason === "deadline";
        return recordAndReturn(
          {
            machine: entry.machine,
            state: isTimeout ? "timeout" : "cancelled",
            code: isTimeout ? 124 : ExitCode.INTERRUPTED,
            upgraded: null,
            rebootRequired: false,
            reason: isTimeout ? "timeout" : null,
            message: isTimeout ? "Package update timed out." : "Cancelled.",
            hint: null,
          },
          startedAt,
        );
      }

      const combined = `${res.stdout}\n${res.stderr}`;
      if (APT_LOCK_PATTERN.test(combined) && res.code !== 0) {
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "failed",
            code: res.code,
            upgraded: null,
            rebootRequired: false,
            reason: "apt-busy",
            message: `apt is busy on ${entry.machine}: the dpkg/apt lock was not released within 600 s.`,
            hint: `Wait for the other package operation on ${entry.machine} to finish and retry.`,
          },
          startedAt,
        );
      }

      if (res.code === 0) {
        const { fields } = parseMarkedOutput(res.stdout);
        const upgraded = Number(fields.get("upgraded") ?? "0");
        const rebootRequired = fields.get("reboot_required") === "yes";
        const message = rebootRequired
          ? `Upgraded ${Number.isFinite(upgraded) ? upgraded : 0} package(s); reboot required.`
          : `Upgraded ${Number.isFinite(upgraded) ? upgraded : 0} package(s); no reboot required.`;
        return recordAndReturn(
          {
            machine: entry.machine,
            state: "ok",
            code: 0,
            upgraded: Number.isFinite(upgraded) ? upgraded : 0,
            rebootRequired,
            reason: null,
            message,
            hint: rebootRequired ? `Reboot with: ${manifest.bin} ${edition} machines reboot ${entry.machine} --confirm-name ${entry.machine}` : null,
          },
          startedAt,
        );
      }

      const kind = classifyRemoteFailure(res, true);
      return recordAndReturn(
        {
          machine: entry.machine,
          state: kind.status === "refused" ? "refused" : "failed",
          code: res.code,
          upgraded: null,
          rebootRequired: false,
          reason: kind.reason,
          message: cleanRemote(res.stderr.trim() || lastLines(res.stdout) || `Update failed with exit code ${res.code}.`, { maxLength: 500, secrets }),
          hint: kind.reason === "failed" ? null : machineReasonHint(kind.reason, machine),
        },
        startedAt,
      );
    },
    {
      limit: ACTION_LIMIT,
      deadlineMs: UPDATE_DEADLINE_MS,
      signal: deps.signal,
      onTimeout: (entry) =>
        recordAndReturn(
          {
            machine: entry.machine,
            state: "timeout",
            code: 124,
            upgraded: null,
            rebootRequired: false,
            reason: "timeout",
            message: "Package update timed out.",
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
            upgraded: null,
            rebootRequired: false,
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
            upgraded: null,
            rebootRequired: false,
            reason: ((e as AppError)?.details?.reason as ActionErrorReason | undefined) ?? "failed",
            message: cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500, secrets }),
            hint: null,
          },
          nowIso(deps),
        ),
    },
    { clock: deps.clock },
  );
}
