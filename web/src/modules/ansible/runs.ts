/**
 * What a run of Ansible says (spec 0110, T035): its state in words of the
 * page, the task of now, the totals of each machine, the difference of a file
 * as text and which operation of the service is behind it.
 */
import type { Tone } from "../../components/state/StatusBadge.tsx";
import type { AnsibleDiff, AnsibleEvent, AnsibleHostResult, AnsibleHostStatus, AnsibleHostSummary, AnsibleRunSummary, OperationView, RunEvent } from "../../lib/types.ts";
import type { Target } from "./ansible.ts";

/* ------------------------------------------------------------------- State */

export type RunState = AnsibleRunSummary["status"] | "partial";
export const RUN_TONES: Record<Exclude<RunState, "running">, Tone> = { succeeded: "ok", partial: "warn", failed: "error", cancelled: "off", timed_out: "error", interrupted: "warn" };
export const HOST_TONES: Record<AnsibleHostStatus, Tone> = { ok: "ok", changed: "ok", failed: "error", unreachable: "error", skipped: "off" };
export const HOST_ORDER: readonly AnsibleHostStatus[] = ["failed", "unreachable", "changed", "ok", "skipped"];

const down = (host: AnsibleHostSummary) => host.status === "failed" || host.status === "unreachable";
export const failedHosts = (hosts: Record<string, AnsibleHostSummary>) => Object.keys(hosts).filter((name) => down(hosts[name]!));
/** A run that failed on some of the machines only is told apart from one that failed on all of them. */
export function stateOf(run: Pick<AnsibleRunSummary, "status" | "hosts">): RunState {
  const failed = failedHosts(run.hosts).length;
  return run.status === "failed" && failed > 0 && failed < Object.keys(run.hosts).length ? "partial" : run.status;
}
/** The machines in the order they need attention: the ones that failed first. */
export const inOrder = (hosts: Record<string, AnsibleHostSummary>) =>
  Object.entries(hosts).sort(([a, one], [b, other]) => Number(down(other)) - Number(down(one)) || (down(one) ? 0 : HOST_ORDER.indexOf(one.status) - HOST_ORDER.indexOf(other.status)) || a.localeCompare(b));
/** How many machines are in each state. */
export function countStates(hosts: Record<string, AnsibleHostSummary>): Record<AnsibleHostStatus, number> {
  const count: Record<AnsibleHostStatus, number> = { ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0 };
  for (const host of Object.values(hosts)) count[host.status] += 1;
  return count;
}

/** Who started it, in words: the service writes `session`, `mcp` and `key:<prefix>`; from the terminal it is the user of the machine. */
export function actorName(actor: string, t: (key: string) => string): string {
  const [kind, prefix] = actor.split(":");
  return kind === "session" || kind === "mcp" ? t(`ans.hi.actor.${kind}`) : kind === "key" ? [t("ans.hi.actor.key"), prefix].filter(Boolean).join(" ") : actor;
}

/** The end of the id: the first part of two runs of the same day is the same. */
export const shortId = (id: string) => id.slice(-8);

/** A time in seconds, minutes and hours; the units are the same in both languages. */
export function duration(milliseconds: number): string {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
  return `${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`;
}
export const lasted = (run: Pick<AnsibleRunSummary, "startedAt" | "finishedAt">, now = Date.now()) => duration((run.finishedAt ? Date.parse(run.finishedAt) : now) - Date.parse(run.startedAt));

/* ------------------------------------------------------------------ Events */

/** One task of the run with what it did on each machine so far. */
export interface TaskStep {
  number: number;
  task: string;
  play: string;
  results: AnsibleHostResult[];
}
export function stepsOf(events: readonly AnsibleEvent[]): TaskStep[] {
  const steps: TaskStep[] = [];
  let play = "";
  for (const event of events) {
    if (event.type === "play_start") play = event.play;
    else if (event.type === "task_start") steps.push({ number: steps.length + 1, task: event.task, play, results: [] });
    else if (event.type === "host_result") {
      // A result with no start before it, such as the first line that a cut history kept, is still a task.
      const step = steps.findLast((entry) => entry.task === event.task) ?? steps[steps.push({ number: steps.length + 1, task: event.task, play, results: [] }) - 1]!;
      step.results.push(event);
    }
  }
  return steps;
}

/** The totals of each machine from what came so far, by the rule of the service (`summarizeHosts`). */
export function hostsOf(events: readonly AnsibleEvent[]): Record<string, AnsibleHostSummary> {
  const hosts: Record<string, AnsibleHostSummary> = {};
  for (const event of events) {
    if (event.type !== "host_result") continue;
    const host = (hosts[event.host] ??= { ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok", failedTask: null, message: null });
    if (event.status === "failed" && event.ignored) continue;
    host[event.status] += 1;
    if (event.status === "changed") {
      host.ok += 1;
      if (host.status === "ok") host.status = "changed";
    } else if (event.status === "failed" || event.status === "unreachable") {
      Object.assign(host, { status: event.status, failedTask: event.task, message: event.message ?? event.stderr ?? null });
    }
  }
  return hosts;
}

const HOST_STATUS: ReadonlySet<unknown> = new Set(HOST_ORDER);
/** The events of an operation, live, in the shape of the ones of the history. */
export function fromOperation(events: Iterable<RunEvent>): AnsibleEvent[] {
  const list: AnsibleEvent[] = [];
  for (const event of events) {
    if (event.play && !event.host) list.push({ type: "play_start", play: event.play });
    else if (event.status === "start" && event.task) list.push({ type: "task_start", task: event.task });
    else if (event.host && event.task && HOST_STATUS.has(event.hostStatus)) list.push({ type: "host_result", host: event.host, task: event.task, status: event.hostStatus!, changed: event.changed === true, message: event.message ?? null, diff: event.diff ?? null, durationMs: event.durationMs ?? null });
  }
  return list;
}

/* -------------------------------------------------------------- Difference */

const text = (value: unknown) => (typeof value === "string" ? value : value === undefined || value === null ? "" : JSON.stringify(value, null, 2));
const linesOf = (value: string) => (value === "" ? [] : value.replace(/\n$/, "").split("\n"));
const CONTEXT = 3;

/** Both texts line by line: what goes, what comes and up to three lines around it. */
export function lineDiff(before: string, after: string): string {
  const old = linesOf(before);
  const next = linesOf(after);
  // Longest common part; the service cuts each text at 4096 characters, so the table stays small.
  const table = Array.from({ length: old.length + 1 }, () => new Uint16Array(next.length + 1));
  for (let i = old.length - 1; i >= 0; i--) for (let j = next.length - 1; j >= 0; j--) table[i]![j] = old[i] === next[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
  const lines: string[] = [];
  let i = 0;
  let j = 0;
  while (i < old.length || j < next.length) {
    if (i < old.length && j < next.length && old[i] === next[j]) {
      lines.push(` ${old[i]}`);
      i += 1;
      j += 1;
    } else if (i < old.length && (j >= next.length || table[i + 1]![j]! >= table[i]![j + 1]!)) lines.push(`-${old[i++]}`);
    else lines.push(`+${next[j++]}`);
  }
  const near = lines.map((_, index) => lines.slice(Math.max(0, index - CONTEXT), index + CONTEXT + 1).some((line) => !line.startsWith(" ")));
  return lines.flatMap((line, index) => (near[index] ? [line] : near[index - 1] ? ["@@"] : [])).join("\n").replace(/\n@@$/, "");
}

export interface ShownDiff {
  path: string;
  action: "create" | "update" | "delete";
  diff: string;
}
/** The differences of a result as files to show; what did not change a line stays out. */
export const diffsOf = (result: Pick<AnsibleHostResult, "diff" | "task">): ShownDiff[] =>
  (Array.isArray(result.diff) ? result.diff : []).flatMap((entry: AnsibleDiff) => {
    const before = text(entry.before);
    const after = text(entry.after);
    const diff = entry.prepared ? text(entry.prepared) : lineDiff(before, after);
    return diff ? [{ path: entry.after_header || entry.before_header || result.task, action: entry.prepared || (before && after) ? "update" : before ? "delete" : "create", diff } as ShownDiff] : [];
  });

/* --------------------------------------------------------------- Operation */

const START_GAP_MS = 60_000;
/** The operation of the service behind a run that goes on; none for one started in a terminal or by another agent. */
export function operationOf(run: AnsibleRunSummary, operations: readonly OperationView[]): OperationView | undefined {
  return operations.find((operation) => {
    const [module, group, action] = operation.command ?? [];
    if (module !== "ansible" || operation.status !== "running" || operation.mode === "plan") return false;
    if (operation.started_at && Math.abs(Date.parse(operation.started_at) - Date.parse(run.startedAt)) > START_GAP_MS) return false;
    const first = operation.args?.[0];
    if (group === "playbook" && action === "retry") return run.parentRunId !== null && first === run.parentRunId;
    // The service keeps the options with the name the command takes, `--project`.
    const option = (name: string) => operation.options?.[`--${name}`] ?? operation.options?.[name];
    const environment = option("env");
    const here = option("project") === run.project && (environment === undefined || environment === run.environment);
    if (group === "adhoc") return here && run.kind === "adhoc" && first === run.options.pattern;
    return group === "playbook" && here && run.kind === (action === "simulate" ? "simulate" : action) && first === run.target;
  });
}

/** What a run about to start will look like in the history. */
export interface Expected {
  target: Target;
  kind: AnsibleRunSummary["kind"];
  file: string;
}
/** The run that was not there before and is what was asked for. */
export const newRun = (runs: readonly AnsibleRunSummary[], known: ReadonlySet<string>, { target, kind, file }: Expected) =>
  runs.find((run) => !known.has(run.id) && run.project === target.project && run.environment === target.environment && run.kind === kind && run.target === file);
