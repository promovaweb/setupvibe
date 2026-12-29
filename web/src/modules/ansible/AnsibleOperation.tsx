/**
 * A command of Ansible from the plan to the result (spec 0109, T040), by
 * `useOperation`. What edits a file goes with `locked`: a first plan gives the
 * digest and a second one carries it as `expect`, so the run writes only what
 * was shown. When the files changed in between, the person reads again.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useOperation, type OperationState } from "../../components/operation/useOperation.ts";
import type { AnsibleFileChange, OperationRequest, OperationView } from "../../lib/types.ts";
import { hasChanged, planData, refusalOf, resultData, type AnsibleData, type Refusal } from "./ansible.ts";
import { WriteDialog, type Explained, type WritePhase } from "./WriteDialog.tsx";

export interface AnsibleAsk {
  title: string;
  request: OperationRequest;
  /** The command edits files: only the difference that was shown may run. */
  locked?: boolean;
  destructive?: boolean;
  /** What the person reads before the difference. */
  body?: ReactNode | ((data: AnsibleData | undefined) => ReactNode);
  /** The notes of the plan are told by `body`, in the language of the page. */
  ownNotes?: boolean;
  gate?: { ready: boolean; field: ReactNode };
  confirmLabel?: string;
  /** Sentence of the end; it may count what came, such as the machines that answered. */
  done: string | ((data: AnsibleData | undefined) => string);
  /** What comes under it has the next step, so closing is not the main button. */
  leads?: boolean;
  /** What comes under it. */
  result?(data: AnsibleData | undefined): ReactNode;
  /** The run ended as a failure, but this result still tells something, such as one machine that did not answer. */
  partial?(data: AnsibleData | undefined): boolean;
  /** Words of its own for what was refused or failed; `data` is what the run brought until then. */
  explain?(refusal: Refusal | undefined, data: AnsibleData | undefined): Explained | undefined;
  /** The differences of the plan, when they are not in its `files`. */
  files?(data: AnsibleData | undefined): AnsibleFileChange[] | undefined;
  /** The plan has nothing to do: this is said in the place of the confirmation. */
  nothing?(data: AnsibleData | undefined): string | undefined;
}

interface AnsibleOperationProps {
  ask: AnsibleAsk;
  onBack?(): void;
  /** `changed` is true when a run was started. */
  onClose(changed: boolean, view?: OperationView): void;
}

export function AnsibleOperation({ ask, onBack, onClose }: AnsibleOperationProps) {
  const [expect, setExpect] = useState<string>();
  const ran = useRef(false);
  const { request, locked } = ask;
  const key = JSON.stringify(request);
  // The request is written where it is used: only what it says makes another one.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sent = useMemo<OperationRequest>(() => (expect ? { ...request, options: { ...request.options, expect } } : request), [key, expect]);
  const op = useOperation(sent);
  const data = planData(op.planned);
  const digest = locked && op.phase === "plan" && data?.files?.length ? data.digest : undefined;
  useEffect(() => {
    if (digest) setExpect((current) => current ?? digest);
  }, [digest]);
  return (
    <AnsibleOperationView
      ask={{ ...ask, request: sent }}
      op={op}
      expect={expect}
      onBack={onBack}
      onAgain={() => {
        // Without the digest the command is asked again, and the plan brings the one of now.
        ran.current = true;
        setExpect(undefined);
        // Without `locked` the request is the same, so the plan has to be asked for.
        if (!locked) op.retry();
      }}
      onClose={(changed, view) => onClose(changed || ran.current, view)}
    />
  );
}

/** The dialog at a given state of the operation; the stories give each one. */
export function AnsibleOperationView({ ask, op, expect, onAgain, onBack, onClose }: AnsibleOperationProps & { op: OperationState; expect?: string; onAgain?(): void }) {
  const plan = planData(op.planned);
  const end = resultData(op.view);
  const phase = phaseOf(ask, op, expect);
  const refusal = refusalIn(op);
  return (
    <WriteDialog
      title={ask.title}
      phase={phase}
      nothing={ask.nothing?.(plan)}
      files={(ask.files ? ask.files(plan) : plan?.files)?.filter((file) => typeof file.diff === "string")}
      notes={ask.ownNotes ? undefined : plan?.notes}
      request={ask.request}
      destructive={ask.destructive}
      gate={ask.gate}
      confirmLabel={ask.confirmLabel}
      leads={ask.leads}
      done={typeof ask.done === "function" ? ask.done(end) : ask.done}
      result={phase === "done" || phase === "partial" ? ask.result?.(end) : undefined}
      refusal={refusal}
      explain={ask.explain?.(refusal, end)}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onAgain={onAgain}
      onBack={onBack}
      onClose={() => onClose(op.phase === "done", op.view)}
    >
      {typeof ask.body === "function" ? ask.body(plan) : ask.body}
    </WriteDialog>
  );
}

function refusalIn(op: OperationState): Refusal | undefined {
  if (op.phase === "error") return op.error && refusalOf(op.error);
  if (op.phase === "refused") return refusalOf(op.planned?.result?.error);
  return op.view?.result?.error ? refusalOf(op.view.result.error) : undefined;
}

function phaseOf(ask: AnsibleAsk, op: OperationState, expect: string | undefined): WritePhase {
  const data = planData(op.planned);
  switch (op.phase) {
    case "plan":
      if (ask.nothing?.(data)) return "nothing";
      if (!ask.locked) return "plan";
      if (data?.files?.length === 0) return "nothing";
      // The first of the two plans only gives the digest: it is never the one to confirm.
      if (expect === undefined) return "planning";
      return data?.digest === expect ? "plan" : "stale";
    case "refused": return hasChanged(refusalIn(op)) ? "stale" : "refused";
    case "starting":
    case "running": return "working";
    case "done":
      if (op.view?.status === "succeeded") return "done";
      if (hasChanged(refusalIn(op))) return "stale";
      return ask.partial?.(resultData(op.view)) ? "partial" : "failed";
    default: return op.phase;
  }
}
