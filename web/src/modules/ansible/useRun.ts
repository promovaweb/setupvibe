/**
 * One run followed from its address (spec 0110, NFR-003). The history is the
 * source, read again each second while the run goes on, so a reload or
 * another tab continues from where it is; the operation behind it, when there
 * is one, brings each task as it happens. A reading that fails keeps the last.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api.ts";
import { live } from "../../lib/live.ts";
import { cancel, follow, isRunning, mergeEvents, plan, run as start } from "../../lib/operations.ts";
import type { AnsibleEvent, AnsibleRun, OperationMessage, RunEvent } from "../../lib/types.ts";
import { useScreenState } from "../../lib/url.ts";
import { refusalOf, type AnsibleCalls, type Refusal } from "./ansible.ts";
import { fromOperation, operationOf } from "./runs.ts";

const AGAIN_MS = 1000;
/** How many times the list of operations is asked for the one behind the run: one of a terminal is never there. */
const LOOKS = 3;

export interface FollowedRun {
  run?: AnsibleRun;
  /** The newest of what the history and the operation know. */
  events: AnsibleEvent[];
  /** Why there is nothing to show. */
  refusal?: Refusal;
  /** The last reading failed, and what is shown is the one before. */
  stale: boolean;
  /** Id of the operation of the service, when it is behind the run. */
  operation?: string;
  reload(): void;
}

export function useRun(calls: AnsibleCalls, id: string): FollowedRun {
  const [run, setRun] = useState<AnsibleRun>();
  const [refusal, setRefusal] = useState<Refusal>();
  const [stale, setStale] = useState(false);
  const [operation, setOperation] = useState<string>();
  const [heard, setHeard] = useState<ReadonlyMap<number, RunEvent>>(new Map());
  const [turn, setTurn] = useState(0);
  const looks = useRef(0);
  const reload = useCallback(() => setTurn((value) => value + 1), []);

  useEffect(() => {
    let left = false;
    let timer: ReturnType<typeof setTimeout>;
    let known: AnsibleRun | undefined;
    const read = async () => {
      try {
        known = (await calls.run(id)).run;
        if (left) return;
        setRun(known);
        setRefusal(undefined);
        setStale(false);
      } catch (cause) {
        if (left) return;
        setRefusal(refusalOf(cause));
        setStale(true);
        // Without a first reading the page says why, with the way to try again.
        if (!known) return;
      }
      if (known?.status === "running") timer = setTimeout(read, AGAIN_MS);
    };
    void read();
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [calls, id, turn]);

  const running = run?.status === "running";
  // Each reading of a run that goes on is a chance to find its operation.
  useEffect(() => {
    if (!run || !running || operation || looks.current >= LOOKS) return;
    looks.current += 1;
    let left = false;
    api.operations().then(
      (list) => {
        if (!left) setOperation((found) => found ?? operationOf(run, Array.isArray(list) ? list : [])?.id);
      },
      () => undefined,
    );
    return () => {
      left = true;
    };
  }, [run, running, operation]);

  useEffect(() => {
    if (!operation || !running) return;
    let left = false;
    let last: unknown;
    const catchUp = () => follow(operation).then((view) => !left && setHeard((events) => mergeEvents(events, view)), () => undefined);
    const onLive = () => {
      const message = live.getSnapshot().topics.operations;
      const data = message?.data as OperationMessage | undefined;
      if (!data || message === last) return;
      last = message;
      if (data.id !== operation) return;
      setHeard((events) => mergeEvents(events, undefined, data));
      if (data.status !== "running") reload();
    };
    const release = live.hold(["operations"]);
    const stop = live.subscribe(onLive);
    void catchUp();
    onLive();
    // A dropped connection loses events: this brings them.
    const timer = setInterval(catchUp, AGAIN_MS * 2);
    return () => {
      left = true;
      release();
      stop();
      clearInterval(timer);
    };
  }, [operation, running, reload]);

  const events = useMemo(() => {
    const kept = run?.events ?? [];
    if (!running) return kept;
    const fresh = fromOperation(heard.values());
    return fresh.length > kept.length ? fresh : kept;
  }, [run, running, heard]);
  return { run, events, refusal: run ? undefined : refusal, stale: stale && run !== undefined, operation, reload };
}

const CANCEL_WAIT_MS = 30_000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface Cancelling {
  /** The run was asked to stop and has not ended yet. */
  asked: boolean;
  error?: Refusal;
  cancel(): void;
}
/** Asks a run to stop: its operation when there is one, or the command that also stops a run of a terminal. The request is kept in the state of the screen, so a reload still says it. */
export function useCancel({ run, operation, reload }: Pick<FollowedRun, "run" | "operation" | "reload">): Cancelling {
  const screen = useScreenState();
  const [error, setError] = useState<Refusal>();
  const id = run?.id ?? "";
  const byCommand = async () => {
    const ask = { command: ["ansible", "playbook", "cancel"], args: [id], options: {} };
    const planned = await plan(ask);
    if (planned.status !== "planned") throw planned.result?.error ?? {};
    let view = await start(ask, planned.id);
    const until = Date.now() + CANCEL_WAIT_MS;
    while (isRunning(view) && Date.now() < until) {
      await pause(AGAIN_MS);
      view = await follow(view.id);
    }
    if (view.status === "failed") throw view.result?.error ?? {};
  };
  return {
    asked: screen.get("cancelling") === "yes" && run?.status === "running",
    error,
    cancel: () => {
      setError(undefined);
      screen.set({ cancelling: "yes" });
      (operation ? cancel(operation) : byCommand()).then(reload, (cause) => {
        const why = refusalOf(cause);
        // It ended before the request arrived: the next reading says how.
        if (why.code !== "not_running") {
          screen.set({ cancelling: null });
          setError(why);
        }
        reload();
      });
    },
  };
}
