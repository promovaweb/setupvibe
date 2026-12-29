/**
 * Client of the operations (spec 0034, FR-017; contract of spec 0031).
 *
 * Every action that changes the machine is one command of the binary, run by
 * the service in three calls the page never skips: `plan` asks for the dry
 * run and gets the id of the plan; `run` confirms that plan by its id; and
 * `follow` reads the run again, with the events it reported so far. The live
 * topic `operations` brings each event as it happens; the page also reads the
 * run once a second, which covers a dropped connection.
 *
 * A secret (the password of a new account) is sent only with the confirmed
 * run, as `stdin_secret`. The request carries a function that hands it over
 * once (`oneTimeSecret`), so nothing in the page keeps a copy after the run
 * started.
 *
 * The sudo password (spec 0036) is typed in the dialog when the plan says
 * sudo asks one. It travels as `sudo_secret` of the confirmation, lives only
 * in the field until it is sent and is never written to the URL or to the
 * storage of the browser. A refused password (`sudo_denied`) keeps the plan,
 * so the secret of the command is held until the service accepts the run.
 */
import { api, ApiError } from "./api.ts";
import type { OperationMessage, OperationRequest, OperationView, PlanStep, RunEvent } from "./types.ts";

export const FOLLOW_MS = 1000;

/** Exit code of a command that needs sudo and has no terminal to ask the password. */
export const EXIT_SUDO = 13;

export const plan = (ask: OperationRequest): Promise<OperationView> => api.plan(withoutSecret(ask));
export const run = (ask: OperationRequest, planId: string, secret?: string, sudoSecret?: string): Promise<OperationView> => api.run(ask, planId, secret, sudoSecret);

/** True when the plan says the command needs root and the sudo of the service user asks a password (spec 0036). */
export const asksSudoPassword = (view: OperationView | undefined): boolean => Boolean(view?.plan?.sudo?.required && !view.plan.sudo.passwordless);

/** Why the service did not start a run because of the sudo password, from the error of the confirmation. */
export function sudoRefusal(error: unknown): { kind: "denied" | "limit"; wait?: number } | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403 && error.code === "sudo_denied") return { kind: "denied" };
  if (error.status === 429) return { kind: "limit", wait: error.retryAfter };
  return undefined;
}
export const follow = (id: string): Promise<OperationView> => api.follow(id);
/** Asks a run to stop; it may still be stopping when the answer comes. */
export const cancel = (id: string): Promise<OperationView> => api.cancel(id);

/** A secret that can be taken once: the first call answers it, the next ones undefined. */
export function oneTimeSecret(value: string): () => string | undefined {
  let held: string | undefined = value;
  return () => {
    const taken = held;
    held = undefined;
    return taken;
  };
}

/** The request without its secret. */
export function withoutSecret(ask: OperationRequest): OperationRequest {
  const { secret: _dropped, ...rest } = ask;
  return rest;
}

const quote = (word: string) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`);

/** The command a terminal would run for the request: `setupvibe <edition> install btop jq`. */
export function commandLine(edition: string, ask: OperationRequest): string {
  const options = Object.entries(ask.options ?? {}).flatMap(([name, value]) => (value === true ? [`--${name}`] : [`--${name}`, quote(value)]));
  const secret = ask.secret === undefined ? [] : ["--password-stdin"];
  return ["setupvibe", edition, ...ask.command, ...(ask.args ?? []).map(quote), ...options, ...(ask.fixed ?? []), ...secret].join(" ");
}

/** Steps of a plan; empty when the command has no preview. */
export function planSteps(view: OperationView | undefined): PlanStep[] {
  const steps = view?.plan?.data?.steps;
  return Array.isArray(steps) ? steps.filter((step) => step && typeof step.id === "string") : [];
}

/** True while the run may still report events. */
export const isRunning = (view: OperationView | undefined): boolean => view?.status === "running";

/** Events of a run in order, from `follow` and from the live topic, without repeats. */
export function mergeEvents(known: ReadonlyMap<number, RunEvent>, view?: OperationView, message?: OperationMessage): Map<number, RunEvent> {
  const next = new Map(known);
  for (const entry of view?.events ?? []) if (entry?.event) next.set(entry.seq, entry.event);
  if (message?.event) next.set(message.seq, message.event);
  return new Map([...next].sort(([a], [b]) => a - b));
}

/** Id of the operation that holds the machine, from a 409 `locked`; "terminal" for a run of the terminal. */
export function runningElsewhere(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.code !== "locked") return undefined;
  const running = error.details?.running;
  return typeof running === "string" ? running : "";
}
