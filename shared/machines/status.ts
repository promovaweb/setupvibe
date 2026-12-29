/**
 * State of the managed machines (spec 0118, FR-010, FR-015, AC-019 to
 * AC-021, AC-043).
 *
 * One fixed POSIX script goes on the stdin of `sh -s`, without sudo, and
 * prints one `SV:<field>=<value>` line per field. A field the system does
 * not report comes as `?<reason>` and becomes null with the reason. Every
 * value is third party text: control sequences are removed, secrets are
 * masked and each field is cut at 512 characters (error messages at 500).
 *
 * `runOnMachines` is the bounded pool shared with the Tailscale install and
 * with spec 0119: at most `limit` tasks at the same time, a deadline per
 * task on an injectable clock, and a cancel signal that aborts the open
 * sessions and returns what finished until then.
 */
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { classifySshError, machineReasonHint, resolveTarget, sanitizeRemoteText, sshRunnerOf, type MachineErrorReason, type SshDeps } from "./ssh.ts";
import { requireMachine, updateMachineState } from "./store.ts";

/** At most eight reads at the same time (NFR-004, DEC-015). */
export const STATUS_LIMIT = 8;
/** Fifteen seconds per machine (NFR-004, DEC-015). */
export const STATUS_DEADLINE_MS = 15_000;

/* ------------------------------------------------------------------ Clock */

/** Time source of the pools; tests inject a fake one (AC-043). */
export interface Clock {
  now(): Date;
  /** Resolves after `ms`; rejects when `signal` aborts first. */
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const systemClock: Clock = {
  now: () => new Date(),
  sleep: (ms, signal) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(timer);
        reject(signal?.reason);
      };
      signal?.addEventListener("abort", onAbort, { once: true });
    }),
};

/* ------------------------------------------------------------------- Pool */

export interface PoolOptions<T, R> {
  limit: number;
  deadlineMs: number;
  /** Cancel: aborts every open task and starts no other one. */
  signal?: AbortSignal;
  /** Result of a task that passed its deadline. */
  onTimeout: (item: T) => R;
  /** Result of a task cancelled or never started. */
  onCancel: (item: T) => R;
  /** Result of a task that threw while not aborted; without it the error goes up. */
  onError?: (item: T, e: unknown) => R;
  /**
   * When true, an aborted task is awaited and its own result is used, so it
   * can clean up first (the install deletes its entry key). The fallbacks
   * apply only when it throws.
   */
  settle?: boolean;
  onProgress?: (item: T, result: R) => void;
}

/** Why a pool aborted a task, in `signal.reason`. */
export type AbortCause = "deadline" | "cancel";

/**
 * Runs `task` over `items` with at most `limit` at the same time, a
 * deadline per item and a cancel signal. Results keep the order of
 * `items`; a slow or failing item never holds the others.
 */
export async function runOnMachines<T, R>(
  items: readonly T[],
  task: (item: T, signal: AbortSignal) => Promise<R>,
  options: PoolOptions<T, R>,
  deps: { clock?: Clock } = {},
): Promise<R[]> {
  const clock = deps.clock ?? systemClock;
  const results: Array<R | undefined> = new Array(items.length).fill(undefined);
  const done: boolean[] = new Array(items.length).fill(false);
  const outer = options.signal;
  let next = 0;

  const runOne = (item: T) =>
    new Promise<R>((resolve, reject) => {
      const ctl = new AbortController();
      const timer = new AbortController();
      let settled = false;
      const finish = (value: R) => {
        if (settled) return;
        settled = true;
        timer.abort();
        outer?.removeEventListener("abort", onOuter);
        resolve(value);
      };
      const fail = (e: unknown) => {
        if (settled) return;
        settled = true;
        timer.abort();
        outer?.removeEventListener("abort", onOuter);
        reject(e);
      };
      const fallback = () => (ctl.signal.reason === "deadline" ? options.onTimeout(item) : options.onCancel(item));
      const onOuter = () => {
        ctl.abort("cancel" satisfies AbortCause);
        if (!options.settle) finish(options.onCancel(item));
      };
      if (outer) outer.addEventListener("abort", onOuter, { once: true });
      clock.sleep(options.deadlineMs, timer.signal).then(
        () => {
          ctl.abort("deadline" satisfies AbortCause);
          if (!options.settle) finish(options.onTimeout(item));
        },
        () => {},
      );
      let pending: Promise<R>;
      try {
        pending = task(item, ctl.signal);
      } catch (e) {
        pending = Promise.reject(e);
      }
      pending.then(finish, (e) => {
        if (ctl.signal.aborted) return finish(fallback());
        if (options.onError) return finish(options.onError(item, e));
        fail(e);
      });
    });

  const worker = async () => {
    while (!outer?.aborted) {
      const index = next++;
      if (index >= items.length) return;
      const result = await runOne(items[index]!);
      results[index] = result;
      done[index] = true;
      options.onProgress?.(items[index]!, result);
    }
  };

  const count = Math.max(1, Math.min(options.limit, items.length));
  await Promise.all(Array.from({ length: count }, worker));
  return items.map((item, i) => (done[i] ? (results[i] as R) : options.onCancel(item)));
}

/* --------------------------------------------------------------- Script */

/**
 * The fixed read: no sudo, no write, `?<reason>` for what the system does
 * not report. `timeout` bounds the slow parts when the system has it.
 */
export const STATUS_SCRIPT = `LC_ALL=C
export LC_ALL
sv() { printf 'SV:%s=%s\\n' "$1" "$(printf '%s' "$2" | tr -d '\\r\\n')"; }
t() { if command -v timeout >/dev/null 2>&1; then timeout "$@"; else shift; "$@"; fi; }
osv() { sed -n "s/^$1=//p" /etc/os-release 2>/dev/null | head -n 1 | sed 's/^"//; s/"$//'; }
if [ -r /etc/os-release ]; then
  sv os_id "$(osv ID)"
  sv os_version "$(osv VERSION_ID)"
  sv os_name "$(osv PRETTY_NAME)"
  c=$(osv VERSION_CODENAME)
  [ -n "$c" ] || c=$(osv UBUNTU_CODENAME)
  sv os_codename "$c"
else
  sv os_id "?no-os-release"
fi
sv kernel "$(uname -r 2>/dev/null)"
if [ -r /proc/uptime ]; then sv uptime "$(cut -d' ' -f1 /proc/uptime)"; else sv uptime "?no-proc"; fi
c=$(getconf _NPROCESSORS_ONLN 2>/dev/null || nproc 2>/dev/null)
if [ -n "$c" ]; then sv cores "$c"; else sv cores "?unknown"; fi
if [ -r /proc/loadavg ]; then sv load "$(cut -d' ' -f1-3 /proc/loadavg)"; else sv load "?no-proc"; fi
if [ -r /proc/meminfo ]; then
  sv mem_total_kb "$(awk '/^MemTotal:/{print $2}' /proc/meminfo)"
  sv mem_available_kb "$(awk '/^MemAvailable:/{print $2}' /proc/meminfo)"
else
  sv mem_total_kb "?no-proc"
  sv mem_available_kb "?no-proc"
fi
d=$(df -Pk / 2>/dev/null | awk 'NR==2{print $2" "$3" "$4}')
if [ -n "$d" ]; then
  set -- $d
  sv disk_total_kb "$1"
  sv disk_used_kb "$2"
  sv disk_available_kb "$3"
else
  sv disk_total_kb "?df-failed"
  sv disk_used_kb "?df-failed"
  sv disk_available_kb "?df-failed"
fi
if command -v apt-get >/dev/null 2>&1; then
  if u=$(t 10 apt-get -s -o Debug::NoLocking=1 upgrade 2>/dev/null); then
    sv updates "$(printf '%s\\n' "$u" | grep -c '^Inst ')"
  else
    sv updates "?apt-busy"
  fi
elif command -v checkupdates >/dev/null 2>&1; then
  u=$(t 10 checkupdates 2>/dev/null)
  r=$?
  if [ "$r" -eq 0 ]; then sv updates "$(printf '%s\\n' "$u" | grep -c .)"
  elif [ "$r" -eq 2 ]; then sv updates "0"
  else sv updates "?checkupdates-failed"; fi
elif command -v pacman >/dev/null 2>&1; then
  sv updates "?pacman-contrib-missing"
else
  sv updates "?no-package-manager"
fi
if command -v docker >/dev/null 2>&1; then
  sv docker "$(docker --version 2>/dev/null)"
  if s=$(t 5 docker info --format '{{.Swarm.LocalNodeState}}' 2>/dev/null); then sv swarm "$s"; else sv swarm "?docker-unreachable"; fi
else
  sv docker ""
  sv swarm ""
fi
if command -v tailscale >/dev/null 2>&1; then
  sv tailscale "$(tailscale version 2>/dev/null | head -n 1)"
  j=$(t 5 tailscale status --json --peers=false 2>/dev/null || t 5 tailscale status --json 2>/dev/null)
  if [ -n "$j" ]; then printf 'SV:TS_BEGIN\\n%s\\nSV:TS_END\\n' "$j"; fi
else
  sv tailscale ""
fi
printf 'SV:END\\n'
`;

/* ---------------------------------------------------------------- Parsing */

export type MachineStatusKind = "up" | "down" | "refused" | "failed" | "cancelled";

export interface TailscaleState {
  installed: boolean;
  state: string | null;
  nodeId: string | null;
  version: string | null;
  ips: string[];
  dnsName: string | null;
  tailnet: string | null;
}

export interface MachineStatus {
  machine: string;
  status: MachineStatusKind;
  reason: MachineErrorReason | null;
  message: string | null;
  hint: string | null;
  checkedAt: string;
  system: { id: string | null; version: string | null; name: string | null; codename: string | null } | null;
  kernel: string | null;
  uptimeSeconds: number | null;
  cpu: { cores: number | null; load: number[] | null } | null;
  memory: { totalKb: number; availableKb: number } | null;
  disk: { totalKb: number; usedKb: number; availableKb: number } | null;
  updates: number | null;
  docker: { installed: boolean; version: string | null } | null;
  swarm: string | null;
  tailscale: TailscaleState | null;
  /** Field name to the reason it is null. */
  missing: Record<string, string>;
}

const REASONS: Record<string, string> = {
  "no-os-release": "/etc/os-release is not readable",
  "no-proc": "/proc is not available on this system",
  unknown: "the system did not report it",
  "df-failed": "df did not answer for /",
  "apt-busy": "apt is busy or did not answer (another installation may hold the lock)",
  "checkupdates-failed": "checkupdates failed",
  "pacman-contrib-missing": "checkupdates needs the pacman-contrib package",
  "no-package-manager": "no known package manager",
  "docker-unreachable": "the Docker daemon did not answer this user",
};

/** Masks values marked as secrets in text that came from a machine. */
function maskMarked(text: string): string {
  return text.replace(/\b(password|passwd|passphrase|senha|secret|token)(\s*[=:]\s*)\S+/gi, "$1$2••••");
}

/** Cleans a field or a message from a machine (FR-015). */
export function cleanRemote(text: string, options: { maxLength?: number; secrets?: readonly string[] } = {}): string {
  return sanitizeRemoteText(maskMarked(text), options);
}

/** Lines `SV:key=value`, the JSON between `SV:<name>_BEGIN` and `SV:<name>_END`. */
export function parseMarkedOutput(stdout: string): { fields: Map<string, string>; blocks: Map<string, string>; ended: boolean } {
  const fields = new Map<string, string>();
  const blocks = new Map<string, string>();
  let block: string | null = null;
  let buffer: string[] = [];
  let ended = false;
  for (const line of stdout.split(/\r?\n/)) {
    if (block) {
      if (line === `SV:${block}_END`) {
        blocks.set(block, buffer.join("\n").slice(0, 1_048_576));
        block = null;
        buffer = [];
      } else buffer.push(line);
      continue;
    }
    const begin = /^SV:([A-Z_]+)_BEGIN$/.exec(line);
    if (begin) {
      block = begin[1]!;
      continue;
    }
    if (line === "SV:END") {
      ended = true;
      continue;
    }
    const field = /^SV:([a-z_]+)=(.*)$/.exec(line);
    if (field && !fields.has(field[1]!)) fields.set(field[1]!, field[2]!);
  }
  return { fields, blocks, ended };
}

/** Reads `tailscale status --json`: state, node ID, addresses and tailnet. */
export function parseTailscaleStatus(json: string | undefined): Omit<TailscaleState, "installed" | "version"> | null {
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Record<string, any>;
    const self = (raw.Self ?? {}) as Record<string, any>;
    const dns = cleanRemote(String(self.DNSName ?? "")).replace(/\.$/, "");
    const suffix = cleanRemote(String(raw.CurrentTailnet?.MagicDNSSuffix ?? "")) || (dns.includes(".") ? dns.slice(dns.indexOf(".") + 1) : "");
    return {
      state: raw.BackendState ? cleanRemote(String(raw.BackendState), { maxLength: 64 }) : null,
      nodeId: self.ID ? cleanRemote(String(self.ID), { maxLength: 128 }) : null,
      ips: Array.isArray(self.TailscaleIPs) ? self.TailscaleIPs.map((ip: unknown) => cleanRemote(String(ip), { maxLength: 64 })).filter(Boolean) : [],
      dnsName: dns || null,
      tailnet: suffix ? suffix.toLowerCase() : null,
    };
  } catch {
    return null;
  }
}

const num = (raw: string | undefined) => {
  if (raw === undefined || raw === "" || raw.startsWith("?")) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
};

/** Turns the output of the fixed script into the fields of FR-010. */
export function parseStatusOutput(stdout: string, checkedAt: string): MachineStatus & { status: "up" } {
  const { fields, blocks } = parseMarkedOutput(stdout);
  const missing: Record<string, string> = {};
  const text = (key: string, field = key): string | null => {
    const raw = fields.get(key);
    if (raw === undefined) {
      missing[field] ??= REASONS.unknown!;
      return null;
    }
    if (raw.startsWith("?")) {
      missing[field] ??= REASONS[raw.slice(1)] ?? cleanRemote(raw.slice(1), { maxLength: 120 });
      return null;
    }
    const clean = cleanRemote(raw);
    return clean || null;
  };
  const number = (key: string, field = key): number | null => {
    const raw = fields.get(key);
    if (raw === undefined || raw.startsWith("?")) {
      text(key, field);
      return null;
    }
    const value = num(raw);
    if (value === null) missing[field] ??= REASONS.unknown!;
    return value;
  };

  const osId = text("os_id", "system");
  const system = osId === null && missing.system ? null : { id: osId, version: text("os_version", "system"), name: text("os_name", "system"), codename: text("os_codename", "system") };
  const uptime = number("uptime", "uptimeSeconds");
  const cores = number("cores", "cpu");
  const loadRaw = text("load", "cpu");
  const load = loadRaw ? loadRaw.split(/\s+/).map(Number).filter((n) => Number.isFinite(n)) : null;
  const memTotal = number("mem_total_kb", "memory");
  const memAvail = number("mem_available_kb", "memory");
  const diskTotal = number("disk_total_kb", "disk");
  const diskUsed = number("disk_used_kb", "disk");
  const diskAvail = number("disk_available_kb", "disk");
  const updates = number("updates");

  const dockerRaw = fields.get("docker");
  const docker = dockerRaw === undefined
    ? null
    : { installed: dockerRaw !== "", version: dockerRaw ? (/version ([^,\s]+)/i.exec(dockerRaw)?.[1] ?? cleanRemote(dockerRaw, { maxLength: 64 })) : null };
  const swarmRaw = fields.get("swarm");
  const swarm = swarmRaw === undefined || swarmRaw === "" ? null : text("swarm");

  const tsVersion = fields.get("tailscale");
  let tailscale: TailscaleState | null = null;
  if (tsVersion !== undefined) {
    const parsed = parseTailscaleStatus(blocks.get("TS"));
    tailscale = {
      installed: tsVersion !== "",
      version: tsVersion ? cleanRemote(tsVersion, { maxLength: 64 }) : null,
      state: parsed?.state ?? null,
      nodeId: parsed?.nodeId ?? null,
      ips: parsed?.ips ?? [],
      dnsName: parsed?.dnsName ?? null,
      tailnet: parsed?.tailnet ?? null,
    };
    if (tailscale.installed && !parsed) missing.tailscale = "tailscale status did not answer";
  }

  return {
    machine: "",
    status: "up",
    reason: null,
    message: null,
    hint: null,
    checkedAt,
    system,
    kernel: text("kernel"),
    uptimeSeconds: uptime === null ? null : Math.floor(uptime),
    cpu: cores === null && load === null ? null : { cores, load },
    memory: memTotal === null || memAvail === null ? null : { totalKb: memTotal, availableKb: memAvail },
    disk: diskTotal === null || diskUsed === null || diskAvail === null ? null : { totalKb: diskTotal, usedKb: diskUsed, availableKb: diskAvail },
    updates,
    docker,
    swarm,
    tailscale,
    missing,
  };
}

/* ----------------------------------------------------------------- Reading */

export interface StatusDeps extends SshDeps {
  clock?: Clock;
  signal?: AbortSignal;
  onProgress?: (status: MachineStatus) => void;
}

const empty = (machine: string, checkedAt: string, status: MachineStatusKind, reason: MachineErrorReason | null, message: string | null, hint: string | null): MachineStatus => ({
  machine,
  status,
  reason,
  message,
  hint,
  checkedAt,
  system: null,
  kernel: null,
  uptimeSeconds: null,
  cpu: null,
  memory: null,
  disk: null,
  updates: null,
  docker: null,
  swarm: null,
  tailscale: null,
  missing: {},
});

const nowOf = (deps: StatusDeps) => (deps.clock?.now() ?? deps.now?.() ?? new Date()).toISOString();

/** The error of an AppError thrown by `resolveTarget` and friends, as a status. */
export function statusFromError(machine: string, e: unknown, checkedAt: string): MachineStatus {
  const reason = ((e as AppError)?.details?.reason as MachineErrorReason | undefined) ?? "failed";
  const status: MachineStatusKind = reason === "unreachable" ? "down" : reason === "failed" ? "failed" : "refused";
  const message = cleanRemote(e instanceof Error ? e.message : String(e), { maxLength: 500 });
  return empty(machine, checkedAt, status, reason, message, null);
}

/** Reads one machine with the fixed script and keeps the last state. */
export async function readMachineStatus(name: string, deps: StatusDeps = {}): Promise<MachineStatus> {
  const machine = requireMachine(name, deps);
  const checkedAt = nowOf(deps);
  let status: MachineStatus;
  try {
    const target = await resolveTarget(name, deps, { remoteCommand: ["sh", "-s"] });
    const res = await sshRunnerOf(deps)({ argv: target.argv, stdin: STATUS_SCRIPT, timeoutMs: STATUS_DEADLINE_MS, signal: deps.signal });
    if (deps.signal?.aborted) return empty(machine.name, checkedAt, "cancelled", null, null, null);
    if (res.timedOut) {
      status = empty(machine.name, checkedAt, "down", "unreachable", `${machine.name} did not answer in ${STATUS_DEADLINE_MS / 1000} s.`, machineReasonHint("unreachable", machine));
    } else if (res.code === 0 && /(^|\n)SV:END(\r?\n|$)/.test(res.stdout)) {
      status = { ...parseStatusOutput(res.stdout, checkedAt), machine: machine.name };
    } else {
      const kind = classifySshError(res.stderr, res.code, { batchMode: true });
      const message = cleanRemote(res.stderr.trim() || `The status script exited with code ${res.code}.`, { maxLength: 500 });
      status = empty(machine.name, checkedAt, kind.status, kind.reason, message, machineReasonHint(kind.reason, machine));
    }
  } catch (e) {
    if (deps.signal?.aborted) return empty(machine.name, checkedAt, "cancelled", null, null, null);
    status = statusFromError(machine.name, e, checkedAt);
    if (status.reason) status.hint = machineReasonHint(status.reason, machine);
  }
  saveStatus(status, deps);
  return status;
}

function saveStatus(status: MachineStatus, deps: StatusDeps): void {
  const { machine: _machine, ...state } = status;
  updateMachineState(status.machine, state as Record<string, unknown>, status.checkedAt, deps);
}

/**
 * Reads several machines: eight at a time, 15 s each. A machine that does
 * not answer is `down`; cancelling returns the machines read until then.
 */
export async function readStatuses(names: readonly string[], deps: StatusDeps = {}): Promise<MachineStatus[]> {
  const machines = names.map((n) => requireMachine(n, deps));
  return runOnMachines(
    machines.map((m) => m.name),
    (name, signal) => readMachineStatus(name, { ...deps, signal }),
    {
      limit: STATUS_LIMIT,
      deadlineMs: STATUS_DEADLINE_MS,
      signal: deps.signal,
      onTimeout: (name) => {
        const machine = requireMachine(name, deps);
        const status = empty(name, nowOf(deps), "down", "unreachable", `${name} did not answer in ${STATUS_DEADLINE_MS / 1000} s.`, machineReasonHint("unreachable", machine));
        saveStatus(status, deps);
        return status;
      },
      onCancel: (name) => empty(name, nowOf(deps), "cancelled", null, "The read was cancelled.", null),
      onError: (name, e) => statusFromError(name, e, nowOf(deps)),
      onProgress: (_name, status) => deps.onProgress?.(status),
    },
    { clock: deps.clock },
  );
}

/** 0 when every machine was read, 130 when the batch was cancelled, 10 otherwise. */
export function statusExitCode(results: readonly Pick<MachineStatus, "status">[]): ExitCode {
  if (results.some((r) => r.status === "cancelled")) return ExitCode.INTERRUPTED;
  return results.every((r) => r.status === "up") ? ExitCode.SUCCESS : ExitCode.PARTIAL;
}
