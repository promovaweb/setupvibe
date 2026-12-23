/**
 * State of one operation, from the plan to the result (spec 0034, FR-017).
 *
 *   planning → plan → starting → running → done
 *
 * `refused` is a plan the command refused, `busy` is another run holding the
 * machine and `error` is a call that failed. While the run is `running` the
 * hook listens to the `operations` topic and reads the run again each
 * second; the first one to bring the end closes it.
 *
 * Spec 0036: when the plan says sudo asks a password, `asksSudo` is true
 * and `confirm` takes the password typed in the dialog. A refused password
 * or the limit of attempts brings the phase back to `plan`, on the same
 * plan, with `sudoIssue`. A run that ends with code 13 without a password
 * sent asks a new plan and the password with it (`sudoAgain`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../lib/api.ts";
import { live } from "../../lib/live.ts";
import { asksSudoPassword, EXIT_SUDO, follow, FOLLOW_MS, isRunning, mergeEvents, plan, run, runningElsewhere, sudoRefusal, withoutSecret } from "../../lib/operations.ts";
import type { OperationMessage, OperationRequest, OperationView, RunEvent } from "../../lib/types.ts";

export type OperationPhase = "planning" | "plan" | "refused" | "busy" | "starting" | "running" | "done" | "error";

export interface OperationState {
  phase: OperationPhase;
  /** The plan the service answered. */
  planned?: OperationView;
  /** The run, once confirmed. */
  view?: OperationView;
  events: RunEvent[];
  /** Whole seconds since the run started. */
  seconds: number;
  /** Id of the run holding the machine: an operation id, or "terminal". */
  busyWith?: string;
  error?: ApiError;
  /** The dialog must ask the sudo password before confirming. */
  asksSudo: boolean;
  /** Why the last password did not start the run; `seq` changes at each refusal. */
  sudoIssue?: { kind: "denied" | "limit"; until?: number; seq: number };
  /** The plan was asked again because the run ended asking the sudo password. */
  sudoAgain: boolean;
  confirm(sudoSecret?: string): void;
  /** Follows another run (the one that holds the machine) in this dialog. */
  watch(id: string): void;
  retry(): void;
}

export function useOperation(ask: OperationRequest): OperationState {
  const request = useRef(ask);
  const requestKey = JSON.stringify({
    command: ask.command,
    args: ask.args ?? [],
    options: ask.options ?? {},
    fixed: ask.fixed ?? [],
  });
  const lastKey = useRef(requestKey);
  if (lastKey.current !== requestKey) {
    lastKey.current = requestKey;
    request.current = ask;
  }
  const [phase, setPhase] = useState<OperationPhase>("planning");
  const [planned, setPlanned] = useState<OperationView>();
  const [view, setView] = useState<OperationView>();
  const [events, setEvents] = useState<ReadonlyMap<number, RunEvent>>(new Map());
  const [seconds, setSeconds] = useState(0);
  const [busyWith, setBusyWith] = useState<string>();
  const [error, setError] = useState<ApiError>();
  const [turn, setTurn] = useState(0);
  const [sudoIssue, setSudoIssue] = useState<OperationState["sudoIssue"]>();
  const [sudoAgain, setSudoAgain] = useState(false);
  /** The secret of the command, taken once and held only until the service accepts the run. */
  const held = useRef<string | undefined>(undefined);
  const sentSudo = useRef(false);
  const hadSecret = useRef(ask.secret !== undefined);

  const failed = useCallback((cause: unknown) => {
    const elsewhere = runningElsewhere(cause);
    if (elsewhere !== undefined) {
      setBusyWith(elsewhere);
      setPhase("busy");
      return;
    }
    setError(cause instanceof ApiError ? cause : new ApiError(0, "network", ""));
    setPhase("error");
  }, []);

  // The plan: asked once when the dialog opens and again on retry.
  useEffect(() => {
    let stale = false;
    setPhase("planning");
    setError(undefined);
    plan(request.current).then(
      (answer) => {
        if (stale) return;
        setPlanned(answer);
        setPhase(answer.status === "planned" ? "plan" : "refused");
      },
      (cause) => {
        if (!stale) failed(cause);
      },
    );
    return () => {
      stale = true;
    };
  }, [turn, failed, requestKey]);

  const settle = useCallback((next: OperationView) => {
    setView(next);
    setEvents((known) => mergeEvents(known, next));
    if (!isRunning(next)) setPhase("done");
  }, []);

  const confirm = useCallback(
    (sudoSecret?: string) => {
      if (!planned) return;
      setPhase("starting");
      setSudoIssue(undefined);
      const sent = request.current;
      held.current ??= sent.secret?.();
      request.current = withoutSecret(sent);
      sentSudo.current = sudoSecret !== undefined;
      run(request.current, planned.id, held.current, sudoSecret).then(
        (answer) => {
          // The secrets left the page with this call and are not kept after it.
          held.current = undefined;
          setSeconds(0);
          setView(answer);
          setPhase(isRunning(answer) ? "running" : "done");
        },
        (cause) => {
          const refusal = sudoRefusal(cause);
          if (!refusal) {
            held.current = undefined;
            failed(cause);
            return;
          }
          // The plan is still valid: back to the field, with the reason.
          setSudoIssue((last) => ({ kind: refusal.kind, until: refusal.wait ? Date.now() + refusal.wait * 1000 : undefined, seq: (last?.seq ?? 0) + 1 }));
          setPhase("plan");
        },
      );
    },
    [planned, failed],
  );

  // A run that stopped because sudo asked a password nobody sent: plan again and ask it.
  // With a secret of the command already spent, the form has to be sent again instead.
  const exit = view?.exit_code ?? view?.result?.error?.code;
  useEffect(() => {
    if (phase !== "done" || view?.status !== "failed" || exit !== EXIT_SUDO || sentSudo.current || hadSecret.current || sudoAgain) return;
    setSudoAgain(true);
    setView(undefined);
    setEvents(new Map());
    setTurn((value) => value + 1);
  }, [phase, view, exit, sudoAgain]);

  const watch = useCallback(
    (id: string) => {
      setBusyWith(undefined);
      setEvents(new Map());
      setSeconds(0);
      setPhase("running");
      setView({ id, status: "running" });
      follow(id).then(settle, failed);
    },
    [settle, failed],
  );

  const id = view?.id;
  useEffect(() => {
    if (phase !== "running" || !id) return;
    let stale = false;
    let last: unknown;
    const onLive = () => {
      const message = live.getSnapshot().topics.operations;
      if (!message || message === last) return;
      last = message;
      const data = message.data as OperationMessage;
      if (!data || data.id !== id) return;
      setEvents((known) => mergeEvents(known, undefined, data));
      if (data.status !== "running") setView((current) => ({ ...(current ?? { id }), id, status: data.status, exit_code: data.exit_code ?? null, result: data.result ?? null }));
      if (data.status !== "running") setPhase("done");
    };
    const stop = live.subscribe(onLive);
    // The socket may have answered between the start of the run and this effect (a busy machine):
    // read the message already in the store now instead of waiting for the next follow (FOLLOW_MS).
    onLive();
    const started = Date.now();
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - started) / 1000));
      follow(id).then(
        (next) => {
          if (!stale) settle(next);
        },
        () => undefined,
      );
    }, FOLLOW_MS);
    return () => {
      stale = true;
      stop();
      clearInterval(timer);
    };
  }, [phase, id, settle]);

  return {
    phase,
    planned,
    view,
    events: [...events.values()],
    seconds,
    busyWith,
    error,
    asksSudo: asksSudoPassword(planned) || sudoAgain,
    sudoIssue,
    sudoAgain,
    confirm,
    watch,
    retry: () => setTurn((value) => value + 1),
  };
}
