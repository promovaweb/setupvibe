/**
 * Operations through the API (spec 0031, FR-006, FR-007 and FR-010).
 *
 * `POST /api/v1/operations` takes `{ command, args, options, dry_run,
 * confirm, plan_id }` (64 KiB at most):
 *
 * 1. Without `confirm` it plans: the command runs with `--dry-run --json`
 *    when the edition registers `--dry-run` for it, and the answer is 201
 *    with the plan id, valid for 10 minutes. A command without `--dry-run`
 *    gets a plan that only names the argv it will run.
 * 2. With `confirm: true` and the `plan_id` of an unexpired plan for the
 *    same command, arguments and options, it starts the real run (202).
 *    The plan is consumed by that run only. `dry_run: false` without the
 *    confirmation is refused with `plan_required`.
 *
 * The command must be in the catalog derived from the parity table of
 * `shared/parity.ts` (403 `command_not_allowed` otherwise), and Docker
 * actions need the Docker access (403 `docker_disabled`). `user create`
 * takes the password in `stdin_secret` on the confirmed run, only with a
 * session (403 `session_required` with the API key): the API adds
 * `--password-stdin` and writes the secret to the stdin of the process; it
 * is never stored in `operations`, `operation_events`, the log, the audit
 * or an answer (FR-011). A real run is refused with 409 `locked` while
 * another one runs, started here, by the MCP over HTTP (a `running` row of
 * `operations`) or in the terminal (`run.lock`).
 *
 * The plan carries `plan.sudo: { required, passwordless }` (spec 0036). On
 * the confirmed run a browser session may send `sudo_secret`, the sudo
 * password: it is checked once before the plan is consumed (403
 * `sudo_denied`, plan kept; 429 after five failures per session or IP),
 * handed to the command on its own channel and followed by `sudo -k`; with
 * the service as root, or a plan without sudo, it is ignored with
 * `notices: ["sudo_secret_ignored"]`. Like `stdin_secret`, it is never
 * stored, logged or returned.
 *
 * `GET /api/v1/operations` lists the newest 50, `GET /api/v1/operations/:id`
 * returns one with its events and `DELETE /api/v1/operations/:id` cancels
 * the running one with SIGINT. Each step writes an operation event in the
 * service log and each run event is published on the `operations` topic.
 * `submitOperation` is the same path for the MCP tools of spec 0032.
 *
 * The run of an operation of `SELECTION_TIED` (the actions on a group of
 * Proxmox and its tags, spec 0108) acts only on the guests of its plan: the
 * service plans again with those vmids before the run, and refuses with 409
 * `plan_mismatch` when the list is another, even with the same count, or 400
 * `invalid_argument` when the plan has no guest. The plan stays, until it
 * expires.
 *
 * A run of `VERSION_TIED` (the Swarm changes of spec 0114) takes the version
 * of the node or of the Swarm read in its plan, after a new plan found the
 * same one; a change in between is refused with 409 `plan_mismatch`.
 *
 * `runInService` is an operation of a route that gets a file in its body (spec
 * 0104): the service itself does the work, because no command can receive it,
 * in the same turn, with the same record, events, audit and cancellation.
 */
import { existsSync, readFileSync } from "node:fs";
import { z } from "zod";
import { AppError } from "../../../core/app/errors.ts";
import { ExitCode } from "../../../core/app/exit-codes.ts";
import { processAlive } from "../../../state/lock.ts";
import { statePath } from "../../../state/store.ts";
import { getCredential } from "../../auth/store.ts";
import { clientIp } from "../../auth/rate-limit.ts";
import { HttpError, readJson, type RouteContext } from "../../router.ts";
import { actorOf } from "../actor.ts";
import { auditOperation } from "../audit.ts";
import { ApiError, apiError } from "../errors.ts";
import { Answer, type ApiRoute, type ApiRuntime } from "../runtime.ts";
import { plannedGuests, plannedVersion, SELECTION_TIED, validateOperation, VERSION_TIED, type ValidOperation } from "./catalog.ts";
import { isEnvelope, lastEnvelope, operationActor, parseLine, RunSlot } from "./runner.ts";
import { operationSchema } from "./schema.ts";
import { planSudo, SUDO_SECRET_MAX, SudoLimiter, sudoDeps } from "./sudo.ts";
import { appendEvent, closePlan, createPlan, finishRun, getOperation, listOperations, startRun, type Operation } from "./store.ts";
import { refreshInstalled } from "../routes/system.ts";

/** Body limit of the operation requests. */
export const OPERATION_BODY_LIMIT = 64 * 1024;
/** Time DELETE waits for the command to end. */
export const CANCEL_WAIT_MS = 5000;
/** Time DELETE waits for an Ansible command to stop cleanly (spec 0110). */
export const ANSIBLE_CANCEL_WAIT_MS = 15_000;
/** Operations that run without holding or waiting for the single-run slot. */
const CONCURRENT_OPERATIONS = new Set(["ansible playbook cancel"]);

/**
 * Operations whose run carries the digest of its plan in `--expect` (spec
 * 0113), so what changed after the plan is refused. The other commands take it
 * from the request.
 */
const TIED_OPERATIONS = new Set(["ansible galaxy install", "ansible galaxy upgrade", "ansible galaxy remove", "ansible lint fix", "ansible template apply"]);

/** Digest to send with the run of a plan; undefined when the request already has one or the command is not tied. */
function planDigest(op: ValidOperation, plan: unknown): string | undefined {
  if (!TIED_OPERATIONS.has(op.command.join(" ")) || op.options["--expect"] !== undefined) return undefined;
  const digest = (plan as { data?: { digest?: unknown } } | null)?.data?.digest;
  return typeof digest === "string" ? digest : undefined;
}

const slots = new WeakMap<ApiRuntime, RunSlot>();
const slotOf = (runtime: ApiRuntime) => {
  let slot = slots.get(runtime);
  if (!slot) slots.set(runtime, (slot = new RunSlot()));
  return slot;
};

const sudoLimiters = new WeakMap<ApiRuntime, SudoLimiter>();
const sudoLimiterOf = (runtime: ApiRuntime) => {
  let limiter = sudoLimiters.get(runtime);
  if (!limiter) sudoLimiters.set(runtime, (limiter = new SudoLimiter(runtime.now)));
  return limiter;
};

/** Stops the command running for this runtime (service stop). */
export function stopOperations(runtime: ApiRuntime): void {
  slots.get(runtime)?.stop();
}

/** A live terminal run holding run.lock, when there is one. */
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

/** Actor of a request: session, key:<public prefix of the stored key> or mcp. */
export function actorFor(ctx: RouteContext, runtime: ApiRuntime): string {
  return actorOf(ctx.principal, () => getCredential(runtime.db(), "api_key")?.prefix);
}

/** Public view of an operation. */
function view(op: Operation) {
  return {
    id: op.id,
    mode: op.mode,
    status: op.status,
    command: op.command,
    args: op.args,
    options: op.options,
    actor: op.actor,
    plan_id: op.plan_id,
    plan: op.plan,
    result: op.result,
    exit_code: op.exit_code,
    created_at: op.created_at,
    started_at: op.started_at,
    finished_at: op.finished_at,
    expires_at: op.expires_at,
    ...(op.events ? { events: op.events } : {}),
  };
}

export interface SubmitInput {
  command: unknown;
  args?: unknown;
  options?: unknown;
  dry_run?: unknown;
  confirm?: unknown;
  plan_id?: unknown;
  /** Secret for the stdin of the command (user create); only on the confirmed run, only with a session. */
  stdin_secret?: unknown;
  /** Sudo password (spec 0036); only on the confirmed run, only with a session. */
  sudo_secret?: unknown;
}

/** Longest secret accepted in stdin_secret. */
export const STDIN_SECRET_MAX = 4096;

export interface SubmitContext {
  actor: string;
  ip: string;
  /** True when the request came with a session (stdin_secret and sudo_secret need one). */
  session?: boolean;
  /** Key of the session in the sudo password limiter (spec 0036). */
  sessionKey?: string;
  /** Run without a plan (the MCP over HTTP of spec 0032, which confirms in its own protocol). */
  skipPlan?: boolean;
}

/** Checks the body fields that are not part of the command. */
function checkFlags(input: SubmitInput): { confirm: boolean; dryRun: boolean | undefined; planId?: string; secret?: string; sudoSecret?: string } {
  const secret = input.stdin_secret;
  const sudoSecret = input.sudo_secret;
  if (sudoSecret !== undefined && (typeof sudoSecret !== "string" || sudoSecret === "" || sudoSecret.length > SUDO_SECRET_MAX || /[\r\n\0]/.test(sudoSecret))) throw apiError("usage", `sudo_secret takes one line of 1 to ${SUDO_SECRET_MAX} characters.`, { field: "sudo_secret" });
  // The message never repeats the value.
  if (secret !== undefined && (typeof secret !== "string" || secret === "" || secret.length > STDIN_SECRET_MAX || /[\r\n\0]/.test(secret))) throw apiError("usage", `stdin_secret takes one line of 1 to ${STDIN_SECRET_MAX} characters.`, { field: "stdin_secret" });
  if (input.confirm !== undefined && typeof input.confirm !== "boolean") throw apiError("usage", "confirm takes true or false.", { field: "confirm" });
  if (input.dry_run !== undefined && typeof input.dry_run !== "boolean") throw apiError("usage", "dry_run takes true or false.", { field: "dry_run" });
  if (input.plan_id !== undefined && (typeof input.plan_id !== "string" || !/^[0-9a-f-]{36}$/.test(input.plan_id))) throw apiError("usage", "plan_id takes the id of a plan.", { field: "plan_id" });
  return { confirm: input.confirm === true, dryRun: input.dry_run as boolean | undefined, planId: input.plan_id as string | undefined, ...(typeof secret === "string" ? { secret } : {}), ...(typeof sudoSecret === "string" ? { sudoSecret } : {}) };
}

/** Plans an operation: the --dry-run preview, or the argv when there is none. */
async function planOperation(runtime: ApiRuntime, op: ValidOperation, who: SubmitContext) {
  let plan: unknown = { argv: ["setupvibe", ...op.argv(false)], preview: false };
  let status: "planned" | "failed" = "planned";
  let result: unknown;
  let exitCode: number | undefined;
  if (op.entry.dryRun) {
    const handle = operationActor.run(who.actor, () => runtime.executor(op.argv(true), () => {}));
    const end = await handle.done;
    const envelope = lastEnvelope(end.stdout);
    exitCode = end.exitCode;
    if (end.exitCode === 0 && envelope?.ok === true) plan = { preview: true, ...(envelope.data !== undefined ? { data: envelope.data } : {}) };
    else {
      status = "failed";
      result = envelope ?? null;
      plan = null;
    }
  }
  if (plan) plan = { ...(plan as Record<string, unknown>), sudo: planSudo(op.command, plan) };
  const saved = createPlan(runtime.db(), { edition: runtime.edition, command: op.command, args: op.args, options: op.options, actor: who.actor, plan, status, result, exitCode }, runtime.now());
  auditOperation(runtime.log, "operation_planned", { id: saved.id, command: op.command, status, actor: who.actor, ip: who.ip });
  return { status: 201 as const, data: { id: saved.id, status, plan: saved.plan, ...(result !== undefined ? { result } : {}), expires_at: saved.expires_at } };
}

/** A run of service.db still marked running (this API, the MCP over HTTP or another process of the service). */
function runningRow(runtime: ApiRuntime): string | undefined {
  return (runtime.db().query("SELECT id FROM operations WHERE mode = 'run' AND status = 'running' ORDER BY created_at LIMIT 1").get() as { id: string } | null)?.id;
}

/** Refuses a run while another one goes on. */
function requireFree(runtime: ApiRuntime): void {
  const running = slotOf(runtime).running()?.id ?? runningRow(runtime);
  if (running) throw apiError("locked", "Another operation is running; wait for it or cancel it.", { running });
  if (terminalRun()) throw apiError("locked", "A SetupVibe run started in the terminal holds the run lock.", { running: "terminal" });
}

/** Records a run, and gives what registers its events and its end. */
function beginRun(runtime: ApiRuntime, op: Pick<ValidOperation, "command" | "args" | "options">, who: SubmitContext, planId: string | null) {
  const db = runtime.db();
  const record = startRun(db, { edition: runtime.edition, command: op.command, args: op.args, options: op.options, actor: who.actor, planId }, runtime.now());
  auditOperation(runtime.log, "operation_started", { id: record.id, command: op.command, status: "running", actor: who.actor, ip: who.ip });
  let seq = 0;
  return {
    record,
    event(data: Record<string, unknown>) {
      seq += 1;
      try {
        appendEvent(db, record.id, seq, data, runtime.now());
      } catch {
        // The database closed under a stopping service.
      }
      runtime.hub.publish("operations", { id: record.id, seq, status: "running", event: data });
    },
    finish(status: "cancelled" | "succeeded" | "failed", exitCode: number, result: unknown) {
      try {
        finishRun(db, record.id, { status, exitCode, result }, runtime.now());
      } catch {
        // The database closed under a stopping service.
      }
      auditOperation(runtime.log, "operation_finished", { id: record.id, command: op.command, status, actor: who.actor, ip: who.ip, code: exitCode });
      runtime.hub.publish("operations", { id: record.id, seq: seq + 1, status, exit_code: exitCode, result });
    },
  };
}

/** What the work of `runInService` receives. */
export interface ServiceRun {
  /** Aborted by DELETE, by the end of the service or by `cancel`. */
  signal: AbortSignal;
  cancel(): void;
  event(data: Record<string, unknown>): void;
}

/**
 * Does the work of an operation in this process and answers with the operation
 * already ended: the request has the body, so there is no answer before it.
 * A failure of the work is the one of the operation, as in a command.
 *
 * @throws ApiError `locked`, before the work starts
 */
export async function runInService(runtime: ApiRuntime, op: Pick<ValidOperation, "command" | "args" | "options">, who: SubmitContext, work: (run: ServiceRun) => Promise<unknown>): Promise<Answer> {
  try {
    requireFree(runtime);
  } catch (error) {
    if (error instanceof ApiError) auditOperation(runtime.log, "operation_refused", { command: op.command, status: error.code, actor: who.actor, ip: who.ip, code: error.status });
    throw error;
  }
  const { record, event, finish } = beginRun(runtime, op, who, null);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const done = (async () => {
    try {
      const data = await work({ signal: controller.signal, cancel, event });
      finish("succeeded", ExitCode.SUCCESS, { ok: true, data });
      return { exitCode: ExitCode.SUCCESS, stdout: "" };
    } catch (e) {
      const failure = controller.signal.aborted
        ? new AppError(ExitCode.INTERRUPTED, "The operation was cancelled.")
        : e instanceof AppError ? e : new AppError(ExitCode.GENERIC_ERROR, "Internal error.");
      finish(controller.signal.aborted ? "cancelled" : "failed", failure.code, { ok: false, error: failure.toJSON() });
      return { exitCode: failure.code, stdout: "" };
    }
  })();
  slotOf(runtime).take(record.id, op.command.join(" "), { done, kill: cancel }, done);
  await done;
  return new Answer(201, view(getOperation(runtime.db(), record.id) ?? record));
}

/**
 * Starts a confirmed run; `secret` goes to the stdin of the command and
 * `sudoSecret` to its sudo channel, and nowhere else.
 */
function runOperation(runtime: ApiRuntime, op: ValidOperation, who: SubmitContext, planId: string | null, secret?: string, sudoSecret?: string, notices: string[] = [], expect?: string, guests?: readonly number[], pinned?: readonly string[]) {
  const concurrent = CONCURRENT_OPERATIONS.has(op.command.join(" "));
  if (!concurrent) requireFree(runtime);
  if (planId && !closePlan(runtime.db(), planId, "consumed")) throw apiError("plan_mismatch", "This plan was already used.", { field: "plan_id" });
  const { record, event, finish } = beginRun(runtime, op, who, planId);
  let cancelled = false;
  const handle = operationActor.run(who.actor, () => runtime.executor(op.argv(false, expect, guests, pinned), (line) => {
    const parsed = parseLine(line);
    // Lines of the indented envelope are not events; an empty object is not one either.
    if (!parsed || isEnvelope(parsed) || !Object.keys(parsed).length) return;
    event(parsed);
  }, secret === undefined ? undefined : `${secret}\n`, sudoSecret));
  const done = handle.done.then((end) => {
    // The password is not kept between operations: close any sudo timestamp of the service user.
    if (sudoSecret !== undefined) sudoDeps.forget();
    const envelope = lastEnvelope(end.stdout) ?? null;
    const status = cancelled || end.exitCode === 130 ? "cancelled" : end.exitCode === 0 ? "succeeded" : "failed";
    finish(status, end.exitCode, envelope);
    if (op.command[0] === "upgrade" && status === "succeeded") void refreshInstalled(runtime.edition);
  });
  if (!concurrent) {
    slotOf(runtime).take(record.id, op.command.join(" "), { done: handle.done, kill: (signal) => ((cancelled = true), handle.kill(signal)) }, done);
  }
  return { status: 202 as const, data: { ...view(record), ...(notices.length ? { notices } : {}) } };
}

/**
 * The guests a run of `SELECTION_TIED` acts on: the ones of its plan, after a
 * new plan with them found the same list. Undefined for another command.
 *
 * @throws ApiError invalid_argument (a plan without guests) or plan_mismatch (the selection changed); the plan is kept
 */
async function tiedGuests(runtime: ApiRuntime, op: ValidOperation, who: SubmitContext, planned: unknown): Promise<number[] | undefined> {
  if (!SELECTION_TIED[op.command.join(" ")]) return undefined;
  const guests = plannedGuests(op.command, planned);
  if (!guests) throw apiError("plan_mismatch", "This plan has no list of guests; plan the operation again.", { field: "plan_id" });
  if (!guests.length) throw apiError("invalid_argument", "The plan has no guest to change, so nothing runs.", { field: "plan_id" });
  requireFree(runtime);
  const handle = operationActor.run(who.actor, () => runtime.executor(op.argv(true), () => {}));
  const end = await handle.done;
  const envelope = lastEnvelope(end.stdout);
  const now = end.exitCode === 0 && envelope?.ok === true ? plannedGuests(op.command, { data: envelope.data }) : undefined;
  const same = (list: readonly number[]) => [...list].sort((a, b) => a - b).join(",");
  if (!now || same(now) !== same(guests)) {
    const reason = now ? `the plan had ${guests.join(", ")}, and now it has ${now.join(", ") || "none"}` : String((envelope?.error as { message?: unknown } | undefined)?.message ?? "the new plan failed");
    throw apiError("plan_mismatch", `The selection changed since the plan: ${reason}. Plan the operation again.`, { field: "plan_id", planned: guests, ...(now ? { now } : {}) });
  }
  return guests;
}

/**
 * The version option a run of `VERSION_TIED` takes: the one its plan read,
 * after a new plan found the object at the same version (spec 0114, NFR-002).
 * Undefined for another command.
 *
 * @throws ApiError plan_mismatch (a plan without the version, or the object changed); the plan is kept and nothing reaches the Engine
 */
async function tiedVersion(runtime: ApiRuntime, op: ValidOperation, who: SubmitContext, planned: unknown): Promise<string[] | undefined> {
  const option = VERSION_TIED[op.command.join(" ")];
  if (!option) return undefined;
  const version = plannedVersion(op.command, planned);
  if (version === undefined) throw apiError("plan_mismatch", "This plan has no version of the object; plan the operation again.", { field: "plan_id" });
  requireFree(runtime);
  const handle = operationActor.run(who.actor, () => runtime.executor(op.argv(true), () => {}));
  const end = await handle.done;
  const envelope = lastEnvelope(end.stdout);
  const now = end.exitCode === 0 && envelope?.ok === true ? plannedVersion(op.command, { data: envelope.data }) : undefined;
  if (now !== version) {
    const reason = now === undefined ? String((envelope?.error as { message?: unknown } | undefined)?.message ?? "the new plan failed") : `the plan read version ${version}, and now it is ${now}`;
    throw apiError("plan_mismatch", `The object changed since the plan: ${reason}. Plan the operation again.`, { field: "plan_id", planned: version, ...(now === undefined ? {} : { now }) });
  }
  return [option, String(version)];
}

/**
 * Decides what to do with `sudo_secret` on a confirmed run: ignored (with a
 * notice) when the service is root, the plan runs nothing through sudo or
 * sudo needs no password; otherwise checked once, after the limiter.
 *
 * @returns the password to hand to the command, or undefined
 * @throws ApiError too_many_attempts (429) or sudo_denied (403); the plan is untouched
 */
async function resolveSudo(runtime: ApiRuntime, who: SubmitContext, planned: unknown, secret: string | undefined, notices: string[]): Promise<string | undefined> {
  if (secret === undefined) return undefined;
  const need = (planned && typeof planned === "object" ? (planned as { sudo?: { required?: unknown } }).sudo : undefined) ?? undefined;
  if (sudoDeps.isRoot() || need?.required === false || sudoDeps.passwordless()) {
    notices.push("sudo_secret_ignored");
    return undefined;
  }
  const limiter = sudoLimiterOf(runtime);
  const session = who.sessionKey ?? who.actor;
  const wait = limiter.retryAfter(session, who.ip);
  if (wait > 0) throw apiError("too_many_attempts", "Too many wrong sudo passwords. Try again later.", { field: "sudo_secret" }, { "Retry-After": String(wait) });
  if (!(await sudoDeps.validate(secret))) {
    limiter.fail(session, who.ip);
    throw apiError("sudo_denied", "sudo did not accept the password.", { field: "sudo_secret" });
  }
  return secret;
}

/**
 * Plans or runs one operation.
 *
 * @throws ApiError with the codes of section 10 (the refusal is already in the log)
 */
export async function submitOperation(runtime: ApiRuntime, input: SubmitInput, who: SubmitContext): Promise<{ status: 201 | 202; data: unknown }> {
  let command: unknown = input.command;
  try {
    const flags = checkFlags(input);
    const op = validateOperation(runtime.edition, input);
    command = op.command;
    if (op.command[0] === "docker" && !runtime.dockerEnabled()) throw apiError("docker_disabled", "The Docker access is turned off in the settings.");
    if (flags.secret !== undefined) {
      if (!who.session) throw apiError("session_required", "stdin_secret is accepted only from a signed-in session, not with the API key.", { field: "stdin_secret" });
      if (!op.entry.stdinSecret) throw apiError("usage", "This command does not read a secret from stdin.", { field: "stdin_secret" });
      if (!flags.confirm) throw apiError("usage", "Send stdin_secret only with the confirmed run, not with the plan.", { field: "stdin_secret" });
    }
    if (flags.sudoSecret !== undefined) {
      if (!who.session) throw apiError("session_required", "sudo_secret is accepted only from a signed-in session, not with the API key or the MCP.", { field: "sudo_secret" });
      if (!flags.confirm) throw apiError("usage", "Send sudo_secret only with the confirmed run, not with the plan.", { field: "sudo_secret" });
      // The machines commands use sudo on the other machines, never here: the password of this one has no use there (spec 0119).
      if (op.command[0] === "machines") throw apiError("usage", "sudo_secret is the password of this machine, and the machines commands never use it. A machine whose sudo asks for a password is handled in a terminal, with the CLI or the TUI.", { field: "sudo_secret" });
    }
    if (flags.confirm && op.entry.stdinSecret && flags.secret === undefined) throw apiError("usage", "This command needs the secret in stdin_secret on the confirmed run.", { field: "stdin_secret" });
    if (who.skipPlan && flags.confirm) {
      const notices: string[] = [];
      const sudoSecret = await resolveSudo(runtime, who, undefined, flags.sudoSecret, notices);
      return runOperation(runtime, op, who, null, flags.secret, sudoSecret, notices);
    }
    if (!flags.confirm) {
      if (flags.dryRun === false) throw apiError("plan_required", "A real run needs confirm: true with the plan_id of a plan.", { field: "confirm" });
      return await planOperation(runtime, op, who);
    }
    if (!flags.planId) throw apiError("plan_required", "A confirmed run needs the plan_id of a plan made with dry_run.", { field: "plan_id" });
    const plan = getOperation(runtime.db(), flags.planId, false);
    if (!plan || plan.mode !== "plan" || plan.edition !== runtime.edition) throw apiError("plan_mismatch", "No plan with this id.", { field: "plan_id" });
    if (plan.status !== "planned") throw apiError("plan_mismatch", plan.status === "expired" ? "This plan expired." : "This plan was already used or failed.", { field: "plan_id" });
    if (Date.parse(plan.expires_at ?? "") <= runtime.now()) {
      closePlan(runtime.db(), plan.id, "expired");
      throw apiError("plan_expired", "This plan expired; plan the operation again.", { field: "plan_id" });
    }
    if (JSON.stringify({ command: plan.command, args: plan.args, options: plan.options }) !== op.key) throw apiError("plan_mismatch", "The plan was made for another command, arguments or options.", { field: "plan_id" });
    const notices: string[] = [];
    const sudoSecret = await resolveSudo(runtime, who, plan.plan, flags.sudoSecret, notices);
    const guests = await tiedGuests(runtime, op, who, plan.plan);
    const pinned = await tiedVersion(runtime, op, who, plan.plan);
    return runOperation(runtime, op, who, plan.id, flags.secret, sudoSecret, notices, planDigest(op, plan.plan), guests, pinned);
  } catch (error) {
    if (error instanceof ApiError) auditOperation(runtime.log, "operation_refused", { command, status: error.code, actor: who.actor, ip: who.ip, code: error.status });
    throw error;
  }
}

/** Reads the request body with the 64 KiB limit. */
async function readOperationBody(ctx: RouteContext): Promise<SubmitInput> {
  let body: unknown;
  try {
    body = await readJson(ctx.request, OPERATION_BODY_LIMIT);
  } catch (error) {
    if (error instanceof HttpError && error.status === 413) throw apiError("body_too_large", `The body exceeds ${OPERATION_BODY_LIMIT / 1024} KiB.`);
    if (error instanceof HttpError) throw apiError("usage", "Send a JSON object.", { field: "body" });
    throw error;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw apiError("usage", "Send a JSON object.", { field: "body" });
  const known = new Set(["command", "args", "options", "dry_run", "confirm", "plan_id", "stdin_secret", "sudo_secret"]);
  const extra = Object.keys(body).find((k) => !known.has(k));
  if (extra) throw apiError("usage", "Unknown field in the body.", { field: extra.length <= 40 ? extra : "body" });
  return body as SubmitInput;
}

export { operationSchema };

export const operationBodySchema = z.object({
  command: z.array(z.string()).describe("Command path of the catalog, such as [\"install\"]."),
  args: z.array(z.string()).optional(),
  options: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string()).describe("Only for an option that takes several values, such as ssh-key, ip and ip6 of proxmox guest cloudinit set, ports and members of proxmox network create and set, or tag, vmid and storage of proxmox pool, tag and bulk.")])).optional(),
  dry_run: z.boolean().optional().describe("Plan only (the default without confirm)."),
  confirm: z.boolean().optional().describe("Run the plan named by plan_id."),
  plan_id: z.string().optional(),
  stdin_secret: z.string().max(STDIN_SECRET_MAX).optional().describe("Password for user create, read by --password-stdin; only on the confirmed run and only with a session. Never stored nor returned."),
  sudo_secret: z.string().max(SUDO_SECRET_MAX).optional().describe("Sudo password of the service user (spec 0036), when plan.sudo says sudo asks for one; only on the confirmed run and only with a session. Checked once (403 sudo_denied, 429 after five failures), handed to sudo on stdin, never stored nor returned."),
});

export const operationRoutes: ApiRoute[] = [
  {
    method: "POST",
    path: "/api/v1/operations",
    summary: "Plan an operation of the catalog (dry run) or run a confirmed plan.",
    tag: "operations",
    body: operationBodySchema,
    data: z.union([z.object({ id: z.string(), status: z.string(), plan: z.unknown(), expires_at: z.string().nullable() }), operationSchema]),
    success: 201,
    errors: [400, 403, 409, 413, 429],
    handler: async ({ ctx, runtime }) => {
      // The plan of a command may wait for another server (a Proxmox that is down takes 10 s): no idle limit here.
      ctx.server?.timeout(ctx.request, 0);
      const body = await readOperationBody(ctx).catch((error) => {
        if (error instanceof ApiError) auditOperation(runtime.log, "operation_refused", { command: undefined, status: error.code, actor: actorFor(ctx, runtime), ip: ctx.ip, code: error.status });
        throw error;
      });
      const principal = ctx.principal as { kind?: string; sessionId?: number } | undefined;
      const session = principal?.kind === "session";
      const answer = await submitOperation(runtime, body, { actor: actorFor(ctx, runtime), ip: clientIp(ctx.request, ctx.ip), session, ...(session ? { sessionKey: `session:${principal?.sessionId ?? ""}` } : {}) });
      return new Answer(answer.status, answer.data);
    },
  },
  {
    method: "GET",
    path: "/api/v1/operations",
    summary: "The newest 50 operations, without events.",
    tag: "operations",
    data: z.array(operationSchema),
    handler: ({ runtime }) => listOperations(runtime.db()).map(view),
  },
  {
    method: "GET",
    path: "/api/v1/operations/:id",
    summary: "One operation with its events.",
    tag: "operations",
    data: operationSchema,
    errors: [404],
    handler: ({ runtime, params }) => {
      const op = getOperation(runtime.db(), params.id ?? "");
      if (!op) throw apiError("not_found", "No operation with this id.");
      return view(op);
    },
  },
  {
    method: "DELETE",
    path: "/api/v1/operations/:id",
    summary: "Cancel the running operation with SIGINT.",
    tag: "operations",
    data: operationSchema,
    errors: [404, 409],
    handler: async ({ ctx, runtime, params }) => {
      ctx.server?.timeout(ctx.request, 0);
      const id = params.id ?? "";
      const op = getOperation(runtime.db(), id, false);
      if (!op) throw apiError("not_found", "No operation with this id.");
      const end = slotOf(runtime).cancel(id);
      if (!end) throw apiError("not_running", "This operation is not running.");
      const waitMs = op.command[0] === "ansible" ? ANSIBLE_CANCEL_WAIT_MS : CANCEL_WAIT_MS;
      await Promise.race([end, Bun.sleep(waitMs)]);
      const current = getOperation(runtime.db(), id, false) ?? op;
      return current.status === "running" ? new Answer(202, view(current)) : view(current);
    },
  },
];
