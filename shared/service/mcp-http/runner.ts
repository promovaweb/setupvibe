/**
 * The CLI runner of the MCP over HTTP (spec 0032, FR-004, FR-007 and
 * NFR-003).
 *
 * The stdio tools run `setupvibe <edition> <command> ... --json` through a
 * function they receive (`runCli`). Over HTTP that function is this
 * adapter, which goes through the operations of spec 0031 with the actor
 * `mcp`:
 *
 * - a call with `--dry-run` runs the preview and records a `plan`
 *   operation (`planned`, or `failed` when the preview failed);
 * - a call of a command that changes the machine (an entry of
 *   `machineCommands` of the edition that is not read-only) records a `run`
 *   operation with `plan_id` null: the confirmation is the `dry_run` and
 *   `confirm` contract of the tool, as in stdio. Only one runs at a time:
 *   with a `running` operation in `service.db` (web, API or MCP) or a
 *   terminal run holding `run.lock`, the call answers exit code 30
 *   `LOCKED` without running;
 * - any other call (reads such as `system` or `list`) runs without a record.
 *
 * During a call with a `progressToken`, `notifications/progress` goes out
 * every 15 s with the elapsed seconds and the last event of the command. A
 * client that disconnects does not stop the command: it ends and stays
 * recorded, and the API shows its result.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { withEdition, type EditionId } from "../../core/app/edition.ts";
import { ExitCode } from "../../core/app/exit-codes.ts";
import { root } from "../../core/cli/commands.ts";
import type { Command } from "../../core/cli/registry.ts";
import { lastEnvelope, type CliRun } from "../../mcp/tools.ts";
import { processAlive } from "../../state/lock.ts";
import { statePath } from "../../state/store.ts";
import type { ServiceLog } from "../log.ts";
import { auditOperation } from "../api/audit.ts";
import type { Executor } from "../api/runtime.ts";
import { machineCommands } from "../api/operations/catalog.ts";
import { isEnvelope, operationActor, parseLine } from "../api/operations/runner.ts";
import { appendEvent, createPlan, finishRun, startRun } from "../api/operations/store.ts";

/** Interval of notifications/progress during a tool call. */
export const PROGRESS_MS = 15_000;

/** Actor recorded for the MCP over HTTP. */
export const MCP_ACTOR = "mcp";
/** Commands that run without waiting for the single-run operation lock. */
const CONCURRENT_COMMANDS = new Set(["ansible playbook cancel"]);

/** What a tool call carries into the runner. */
export interface CallContext {
  ip: string;
  progressToken?: string | number;
  sendNotification?: (notification: { method: "notifications/progress"; params: { progressToken: string | number; progress: number; message?: string } }) => Promise<void>;
}

/** Context of the tool call being run, set by the HTTP handler. */
export const callContext = new AsyncLocalStorage<CallContext>();

export interface RunnerDeps {
  edition: EditionId;
  db(): Database;
  /** Current time in ms. */
  now(): number;
  log?: ServiceLog;
  executor: Executor;
  progressMs?: number;
  /** Topic hub of the API (spec 0031), so the web sees the MCP runs live. */
  hub?: { publish(topic: string, data: unknown): void };
}

/** A command line split into the command path, its arguments and options. */
export interface SplitArgv {
  command: string[];
  args: string[];
  options: Record<string, string | true>;
  dryRun: boolean;
}

/**
 * Splits `[edition, ...command, ...rest]` by the command tree of the
 * edition: the longest command path, positional arguments, and options
 * (`--name value` when the option takes a value, `--name=value`, `--flag`).
 * `--dry-run` and `--json` are not kept as options.
 */
export function splitArgv(edition: EditionId, argv: readonly string[]): SplitArgv {
  return withEdition(edition, () => {
    const rest = argv.slice(argv[0] === edition ? 1 : 0);
    const command: string[] = [];
    let node: Command | undefined = root;
    while (rest.length && node?.subcommands?.some((c) => c.name === rest[0])) {
      node = node.subcommands!.find((c) => c.name === rest[0]);
      command.push(rest.shift()!);
    }
    const args: string[] = [];
    const options: Record<string, string | true> = {};
    let dryRun = false;
    for (let i = 0; i < rest.length; i++) {
      const token = rest[i]!;
      if (!token.startsWith("--")) {
        args.push(token);
        continue;
      }
      const eq = token.indexOf("=");
      const name = eq > 0 ? token.slice(0, eq) : token;
      if (name === "--dry-run") dryRun = true;
      if (name === "--dry-run" || name === "--json") continue;
      if (eq > 0) options[name] = token.slice(eq + 1);
      else if (node?.options?.find((o) => o.name === name)?.argument && i + 1 < rest.length) options[name] = rest[++i]!;
      else options[name] = true;
    }
    return { command, args, options, dryRun };
  });
}

/** A terminal run holding run.lock, when there is one. */
function terminalRun(): number | undefined {
  try {
    const path = statePath("run.lock");
    if (!existsSync(path)) return undefined;
    const pid = Number.parseInt(readFileSync(path, "utf8"), 10);
    return pid && pid !== process.pid && processAlive(pid) ? pid : undefined;
  } catch {
    return undefined;
  }
}

/** The running operation in service.db, when there is one. */
function runningOperation(db: Database): string | undefined {
  return (db.query("SELECT id FROM operations WHERE mode = 'run' AND status = 'running' LIMIT 1").get() as { id: string } | null)?.id;
}

/** Text of the last event of a command, for the progress message. */
function eventText(event: Record<string, unknown>): string {
  const parts = [event.id, event.item, event.status, event.message].filter((p) => typeof p === "string" && p);
  return parts.join(" ").slice(0, 200);
}

/** The runCli of the tools over HTTP. */
export function operationRunner(deps: RunnerDeps): (args: string[]) => Promise<CliRun> {
  const interval = deps.progressMs ?? PROGRESS_MS;

  const execute = async (argv: string[], onEvent?: (event: Record<string, unknown>) => void) => {
    const handle = operationActor.run(MCP_ACTOR, () => deps.executor([...argv, "--json"], (line) => {
      const parsed = parseLine(line);
      if (parsed && !isEnvelope(parsed)) onEvent?.(parsed);
    }));
    const end = await handle.done;
    return { exitCode: end.exitCode, envelope: lastEnvelope(end.stdout) };
  };

  /** Sends progress while `work` runs, when the call asked for it. */
  const withProgress = async <T>(work: (onEvent: (event: Record<string, unknown>) => void) => Promise<T>): Promise<T> => {
    const ctx = callContext.getStore();
    let last = "";
    const onEvent = (event: Record<string, unknown>) => {
      const text = eventText(event);
      if (text) last = text;
    };
    if (ctx?.progressToken === undefined || !ctx.sendNotification) return work(onEvent);
    const started = deps.now();
    const token = ctx.progressToken;
    const send = ctx.sendNotification;
    const timer = setInterval(() => {
      // A closed connection only drops the notification; the command goes on.
      void send({ method: "notifications/progress", params: { progressToken: token, progress: (deps.now() - started) / 1000, ...(last ? { message: last } : {}) } }).catch(() => {});
    }, interval);
    try {
      return await work(onEvent);
    } finally {
      clearInterval(timer);
    }
  };

  return async (argv) => {
    const ip = callContext.getStore()?.ip ?? "";
    const split = splitArgv(deps.edition, argv);
    const record = { edition: deps.edition, command: split.command, args: split.args, options: split.options, actor: MCP_ACTOR };
    const db = deps.db();

    if (split.dryRun) {
      const run = await withProgress((onEvent) => execute(argv, onEvent));
      const ok = run.exitCode === 0 && run.envelope?.ok === true;
      const saved = createPlan(db, {
        ...record,
        status: ok ? "planned" : "failed",
        plan: ok ? { preview: true, ...(run.envelope?.data !== undefined ? { data: run.envelope.data } : {}) } : null,
        ...(ok ? {} : { result: run.envelope ?? null }),
        exitCode: run.exitCode,
      }, deps.now());
      auditOperation(deps.log, "operation_planned", { id: saved.id, command: split.command, status: saved.status, actor: MCP_ACTOR, ip });
      return run;
    }

    const entry = machineCommands(deps.edition).find((e) => e.path.join(" ") === split.command.join(" "));
    if (!entry || entry.readOnly || CONCURRENT_COMMANDS.has(split.command.join(" "))) return withProgress((onEvent) => execute(argv, onEvent));

    // Check and record in the same tick: no other call of this process can start in between.
    const running = runningOperation(db) ?? (terminalRun() ? "terminal" : undefined);
    if (running) {
      auditOperation(deps.log, "operation_refused", { command: split.command, status: "locked", actor: MCP_ACTOR, ip, code: ExitCode.LOCKED });
      const message = running === "terminal" ? "A SetupVibe run started in the terminal holds the run lock; wait for it." : "Another operation is running; wait for it or cancel it in the web interface.";
      return { exitCode: ExitCode.LOCKED, envelope: { ok: false, error: { code: ExitCode.LOCKED, name: "LOCKED", message, running } } };
    }
    const op = startRun(db, { ...record, planId: null }, deps.now());
    auditOperation(deps.log, "operation_started", { id: op.id, command: split.command, status: "running", actor: MCP_ACTOR, ip });
    let seq = 0;
    let run: CliRun;
    try {
      run = await withProgress((onEvent) =>
        execute(argv, (event) => {
          onEvent(event);
          seq += 1;
          try {
            appendEvent(db, op.id, seq, event, deps.now());
          } catch {
            // The database closed under a stopping service.
          }
          deps.hub?.publish("operations", { id: op.id, seq, status: "running", event });
        }),
      );
    } catch (error) {
      run = { exitCode: ExitCode.GENERIC_ERROR, envelope: { ok: false, error: { code: ExitCode.GENERIC_ERROR, name: "GENERIC_ERROR", message: error instanceof Error ? error.message : String(error) } } };
    }
    const status = run.exitCode === 130 ? "cancelled" : run.exitCode === 0 ? "succeeded" : "failed";
    try {
      finishRun(db, op.id, { status, exitCode: run.exitCode, result: run.envelope ?? null }, deps.now());
    } catch {
      // The database closed under a stopping service.
    }
    auditOperation(deps.log, "operation_finished", { id: op.id, command: split.command, status, actor: MCP_ACTOR, ip, code: run.exitCode });
    deps.hub?.publish("operations", { id: op.id, seq: seq + 1, status, exit_code: run.exitCode, result: run.envelope ?? null });
    return run;
  };
}
