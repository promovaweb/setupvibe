/**
 * Plan, confirmation and result of a change in the access of Proxmox (spec
 * 0101), on the dialog of the storages. `AccessOperation` is a command of the
 * operations, with one more confirmation when the change touches the access of
 * this connection. `AccessCreation` is a new user or token, by its own route:
 * the password goes only there, and the secret of a token comes only in its
 * answer, which lives in the state of this dialog and goes away with it.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy } from "lucide-react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Button } from "../../components/ui/button.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { accessPlan, accessWarnings, changesNothing, type AccessPlan } from "./access.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

/** The two calls of a creation; the stories give their own. */
export interface AccessCalls {
  user: typeof api.createProxmoxUser;
  token: typeof api.createProxmoxToken;
}
export const CALLS: AccessCalls = { user: api.createProxmoxUser, token: api.createProxmoxToken };
export const ACCESS_WORDS = { allow: "pve.ac.allow", allowHelp: "pve.ac.allowHelp", nothing: "pve.ac.nothing" };

const endOf = (phase: StoragePhase): StorageEnd => (phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled");

/** The warnings of a plan in one note and, when it is about the access of this connection, why it waits. */
export function AccessNotices({ warning, needsAllowSelf }: Pick<AccessPlan, "warning" | "needsAllowSelf">) {
  const { t } = useI18n();
  const lines = [...accessWarnings(warning, t), ...(needsAllowSelf ? [t("pve.ac.allowWhy")] : [])];
  if (!lines.length) return null;
  return (
    <PlanWarning>
      {lines.map((line) => (
        <span key={line} className="block">
          {line}
        </span>
      ))}
    </PlanWarning>
  );
}

interface AccessOperationProps {
  title: string;
  request: OperationRequest;
  body(plan: AccessPlan): ReactNode;
  /** What to show for a refused plan, when its message has a better form. */
  refusal?(message: string): ReactNode;
  done: string;
  destructive?: boolean;
  onEnd(end: StorageEnd): void;
}

export function AccessOperation({ title, request, body, refusal, done, destructive, onEnd }: AccessOperationProps) {
  const { t } = useI18n();
  const [allow, setAllow] = useState(false);
  const ask: OperationRequest = allow ? { ...request, options: { ...request.options, "allow-self": true } } : request;
  const op = useOperation(ask);
  const plan = accessPlan(op.planned);
  const asked = Boolean(plan?.needsAllowSelf);
  // The confirmation is part of the request, so turning it asks another plan: what was read stays on the screen.
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && asked;
  const phase: StoragePhase =
    op.phase === "plan" || replanning ? (changesNothing(plan) ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  const unchanged = (op.view?.result?.data as { changed?: boolean } | null | undefined)?.changed === false;
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      words={ACCESS_WORDS}
      command={ask}
      message={answered}
      done={unchanged ? t("pve.ac.nothing") : done}
      destructive={destructive}
      force={asked ? { on: allow, onChange: setAllow } : undefined}
      replanning={replanning}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(endOf(phase))}
    >
      {phase === "refused" ? refusal?.(answered ?? "") : phase === "plan" && plan ? (
        <>
          <AccessNotices {...plan} />
          {body(plan)}
        </>
      ) : undefined}
    </StorageOperationView>
  );
}

interface AccessCreationProps<A extends { plan: unknown }> {
  title: string;
  /** Asks the plan or creates; the one that creates takes the password with it. */
  send(dryRun: boolean): Promise<A>;
  command: OperationRequest;
  body(plan: A["plan"]): ReactNode;
  done: string;
  more?: string;
  /** What the creation answered. */
  result?(answer: A): ReactNode;
  next?(answer: A): ReactNode;
  /** The answer has a value that exists once. */
  once?: boolean;
  /** The service refused a field: the form shows it there. False when it has no such field. */
  onField(field: string, message: string): boolean;
  onEnd(end: StorageEnd): void;
}

export function AccessCreation<A extends { plan: unknown }>({ title, send, command, body, done, more, result, next, once, onField, onEnd }: AccessCreationProps<A>) {
  const { t } = useI18n();
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<StoragePhase>("planning");
  const [plan, setPlan] = useState<A["plan"]>();
  const [answer, setAnswer] = useState<A>();
  const [message, setMessage] = useState<string>();
  const latest = useRef({ send, onField });
  latest.current = { send, onField };

  const refused = (cause: unknown, otherwise: "error" | "failed") => {
    const known = cause instanceof ApiError ? cause : undefined;
    const field = known?.details?.field;
    if (typeof field === "string" && latest.current.onField(field, known!.message)) return;
    setMessage(known ? (known.code === "session_required" ? t("pve.ac.session") : known.message) : "");
    setPhase(otherwise === "error" && known && known.status >= 400 && known.status < 500 ? "refused" : otherwise);
  };
  useEffect(() => {
    let stale = false;
    setPhase("planning");
    latest.current.send(true).then(
      (planned) => {
        if (stale) return;
        setPlan(planned.plan);
        setPhase("plan");
      },
      (cause) => {
        if (!stale) refused(cause, "error");
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  const confirm = () => {
    setPhase("working");
    send(false).then(
      (created) => {
        setAnswer(created);
        setPhase("done");
      },
      (cause) => refused(cause, "failed"),
    );
  };
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      words={ACCESS_WORDS}
      command={command}
      message={message}
      done={done}
      more={more}
      result={answer ? result?.(answer) : undefined}
      next={answer ? next?.(answer) : undefined}
      once={once}
      onConfirm={confirm}
      onRetry={() => setTurn((value) => value + 1)}
      onClose={() => onEnd(endOf(phase))}
    >
      {phase === "plan" && plan ? body(plan) : undefined}
    </StorageOperationView>
  );
}

/** The one time the secret of a token is on the page. */
export function TokenSecret({ value }: { value: string }) {
  const { t } = useI18n();
  const [said, setSaid] = useState<"copied" | "copyFailed">();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setSaid("copied");
    } catch {
      setSaid("copyFailed");
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{t("pve.ac.secret")}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 basis-64 rounded-sm border border-rule bg-paper px-3 py-2 font-mono text-sm break-all text-ink select-all">{value}</code>
        <Button onClick={() => void copy()}>
          <Copy size={16} aria-hidden="true" />
          {t("pve.ac.copy")}
        </Button>
      </div>
      <p className="font-medium text-warn">{t("pve.ac.secretOnce")}</p>
      {said ? <p className="text-sm text-ink-2">{t(`pve.ac.${said}`)}</p> : null}
    </div>
  );
}
