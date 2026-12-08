/**
 * Plan, confirmation, progress and result of one command (spec 0034,
 * FR-017). It is the only way a module changes the machine: the dialog
 * opens on the plan the service answered, shows the steps and the command a
 * terminal would run, and starts nothing before the person confirms.
 *
 * A dialog and not a side panel because the confirmation must hold the
 * focus. `Esc` cancels a plan; it does not close a run in progress, which
 * goes on in the service whatever the page does. A removal uses the
 * `alertdialog` role and a red confirmation.
 */
import { Check, CircleCheck, CircleX, CornerDownRight, Flag, ListChecks, LoaderCircle, Play, ShieldCheck, Terminal, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "../../app/state.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine, EXIT_SUDO, planSteps } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, RunEvent } from "../../lib/types.ts";
import { Button } from "../ui/button.tsx";
import { CopyCommand } from "../ui/copy.tsx";
import { Dialog } from "../ui/dialog.tsx";
import { ErrorNote, Meter, Skeleton } from "../ui/misc.tsx";
import { SudoPasswordField } from "./SudoPasswordField.tsx";
import { useOperation } from "./useOperation.ts";

export interface OperationAsk {
  /** The action and its target: "Instalar btop, jq". */
  title: string;
  request: OperationRequest;
  /** Consequence the person must read before confirming. */
  warning?: string;
  /** True for a removal: red confirmation and the alert role. */
  destructive?: boolean;
  /** Sentence of a successful result; the default says the command finished. */
  done?: string;
  /** Lines taken from the answer of a successful run, such as the new state of a container. */
  summary?(view: OperationView): string[];
  /**
   * Exit codes that are an answer and not a failure, with the sentence of
   * each: `doctor --fix` leaves with 3 when findings remain after the fixes.
   */
  expected?: Record<number, string>;
}

interface OperationDialogProps {
  ask: OperationAsk;
  /** `changed` is true when a run was started, so the module reads its data again. */
  onClose(changed: boolean, view?: OperationView): void;
}

type StepState = "ok" | "fail" | "skip" | "start";

const LOOK: Record<StepState, { icon: typeof Check; tone: string; word: string }> = {
  ok: { icon: Check, tone: "text-ok", word: "op.step.ok" },
  fail: { icon: X, tone: "text-error", word: "op.step.fail" },
  skip: { icon: CornerDownRight, tone: "text-ink-2", word: "op.step.skip" },
  start: { icon: LoaderCircle, tone: "text-ink-2", word: "op.step.start" },
};

function StepLine({ state, text, message }: { state: StepState; text: string; message?: string }) {
  const { t } = useI18n();
  const look = LOOK[state] ?? LOOK.start;
  const Icon = look.icon;
  return (
    <li data-step-state={state === "start" ? "running" : state} className="row-in flex flex-col gap-0.5 border-b border-rule py-2 last:border-b-0">
      <span className="flex items-baseline gap-2">
        <span className={`inline-flex w-24 shrink-0 items-center gap-1.5 text-sm font-medium ${look.tone}`}>
          <Icon size={14} aria-hidden="true" className={cn("self-center", state === "start" && "motion-safe:animate-spin")} />
          {t(look.word)}
        </span>
        <span className="min-w-0 break-words">{text}</span>
      </span>
      {message ? <span className="pl-26 text-sm break-words text-error">{message}</span> : null}
    </li>
  );
}

const eventState = (event: RunEvent): StepState => (event.status === "ok" || event.status === "fail" || event.status === "skip" ? (event.status as StepState) : "start");
const eventText = (event: RunEvent) => [event.item, event.action].filter(Boolean).join(": ") || event.message || "";

/** The four phases every operation goes through, in order (spec 0044, FR-007). */
const RAIL: ReadonlyArray<{ id: "plan" | "confirm" | "run" | "result"; icon: LucideIcon; label: string }> = [
  { id: "plan", icon: ListChecks, label: "op.rail.plan" },
  { id: "confirm", icon: ShieldCheck, label: "op.rail.confirm" },
  { id: "run", icon: Play, label: "op.rail.run" },
  { id: "result", icon: Flag, label: "op.rail.result" },
];

/** Where the operation is: the phases behind are marked done, the current one is the step, the rest waits. */
function PhaseRail({ current }: { current: (typeof RAIL)[number]["id"] }) {
  const { t } = useI18n();
  const at = RAIL.findIndex((phase) => phase.id === current);
  return (
    <ol data-op-rail="" aria-label={t("op.rail")} className="flex gap-1 rounded-lg bg-well p-1 sm:grid sm:grid-cols-4">
      {RAIL.map((phase, index) => {
        const Icon = index < at ? Check : phase.icon;
        return (
          <li
            key={phase.id}
            data-op-phase={phase.id}
            data-phase-state={index < at ? "done" : index === at ? "current" : "ahead"}
            aria-current={index === at ? "step" : undefined}
            className={cn(
              "flex min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-2 transition-colors duration-(--dur-short) ease-out max-sm:min-w-9",
              index === at && "bg-raised font-semibold text-ink max-sm:flex-1",
              index < at && "text-ok",
            )}
          >
            <Icon size={15} aria-hidden="true" className="shrink-0" />
            <span className={cn("truncate", index !== at && "max-sm:sr-only")}>{t(phase.label)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Final lines of a run: the results of the command, or the events it reported. */
function outcomeLines(view: OperationView | undefined, events: readonly RunEvent[]): Array<{ state: StepState; text: string; message?: string }> {
  const results = view?.result?.data?.results;
  if (Array.isArray(results) && results.length) return results.map((entry) => ({ state: entry.status, text: entry.id, message: entry.status === "fail" ? entry.message : undefined }));
  return events.filter((event) => event.status !== "start" && event.status !== "info").map((event) => ({ state: eventState(event), text: eventText(event), message: event.status === "fail" ? event.message : undefined }));
}

export function OperationDialog({ ask, onClose }: OperationDialogProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const op = useOperation(ask.request);
  const edition = system?.edition ?? "";
  const command = commandLine(edition, ask.request);
  const steps = planSteps(op.planned);
  const working = op.phase === "starting" || op.phase === "running";
  const finished = op.events.filter((event) => event.status === "ok" || event.status === "fail" || event.status === "skip").length;
  const status = op.view?.status;
  const code = op.view?.exit_code ?? op.view?.result?.error?.code ?? op.planned?.result?.error?.code;
  const answered = op.phase === "done" && status === "failed" && code !== undefined && code !== null ? ask.expected?.[code] : undefined;
  const succeeded = op.phase === "done" && (status === "succeeded" || answered !== undefined);
  const close = () => {
    if (!working) onClose(op.phase === "done", op.view);
  };

  // Spec 0036: the sudo password lives here only until the confirmation sends it.
  const [password, setPassword] = useState("");
  const [missing, setMissing] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const until = op.sudoIssue?.kind === "limit" ? op.sudoIssue.until : undefined;
  const waiting = until !== undefined && until > now;
  useEffect(() => {
    if (until === undefined) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  const issue = op.sudoIssue?.seq;
  useEffect(() => {
    if (issue !== undefined) setFocusKey((value) => value + 1);
  }, [issue]);
  const left = until === undefined ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
  const sudoError = missing
    ? t("op.sudo.required")
    : op.sudoIssue?.kind === "denied"
      ? t("op.sudo.denied")
      : op.sudoIssue?.kind === "limit"
        ? waiting
          ? t("op.sudo.limit", { wait: left >= 60 ? t("op.sudo.minutes", { n: Math.ceil(left / 60) }) : t("op.sudo.secondsLeft", { n: left }) })
          : t("op.sudo.limitOver")
        : undefined;
  const confirm = () => {
    if (waiting) return;
    if (!op.asksSudo) return op.confirm();
    if (!password) {
      setMissing(true);
      setFocusKey((value) => value + 1);
      return;
    }
    const typed = password;
    // The field is emptied as the password leaves.
    setPassword("");
    setMissing(false);
    op.confirm(typed);
  };

  const rail = op.phase === "planning" || op.phase === "error" ? "plan" : op.phase === "plan" || op.phase === "busy" ? "confirm" : working ? "run" : "result";
  const footer =
    op.phase === "plan" ? (
      <>
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button variant={ask.destructive ? "danger" : "primary"} onClick={confirm} disabled={waiting}>
          {ask.destructive ? <TriangleAlert size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {t(ask.destructive ? "op.confirmRemoval" : "op.confirm")}
        </Button>
      </>
    ) : working ? (
      <Button disabled>
        <LoaderCircle size={16} aria-hidden="true" className="motion-safe:animate-spin" />
        {t("op.runningLabel")}
      </Button>
    ) : op.phase === "planning" ? (
      <Button onClick={close}>{t("op.cancel")}</Button>
    ) : (
      <Button variant="primary" onClick={close}>
        {t("op.close")}
      </Button>
    );

  return (
    <Dialog variant="wide" role={ask.destructive ? "alertdialog" : "dialog"} title={ask.title} onClose={close} footer={footer}>
      <div className="flex flex-col gap-4">
        <PhaseRail current={rail} />
        {op.phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {op.phase === "plan" ? (
          <>
            {ask.warning ? (
              <p role="note" className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-soft px-3 py-2 text-warn">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0">{ask.warning}</span>
              </p>
            ) : null}
            <section aria-label={t("op.plan")} className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <ListChecks size={14} aria-hidden="true" />
                {t("op.plan")}
              </h3>
              {steps.length ? (
                <ol className="flex flex-col">
                  {steps.map((step, index) => (
                    <li key={step.id} className="flex items-baseline gap-3 border-b border-rule py-2 break-words last:border-b-0">
                      <span aria-hidden="true" className="num flex size-5 shrink-0 items-center justify-center self-center rounded-full bg-well text-xs font-semibold text-ink-2">
                        {index + 1}
                      </span>
                      <span className="min-w-0">{step.description ?? step.id}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{t(op.planned?.plan?.preview === false ? "op.noPreview" : "op.nothing")}</p>
              )}
            </section>
            <section className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <Terminal size={14} aria-hidden="true" />
                {t("op.command")}
              </h3>
              <CopyCommand command={command} label={t("op.command")} />
            </section>
            <p className="text-sm text-ink-2">{t("op.untouched")}</p>
            {op.asksSudo ? (
              <SudoPasswordField
                value={password}
                onChange={(value) => {
                  setPassword(value);
                  setMissing(false);
                }}
                error={sudoError}
                focusKey={focusKey}
                again={op.sudoAgain}
                disabled={waiting}
                onSubmit={confirm}
              />
            ) : null}
          </>
        ) : null}

        {working ? (
          <div aria-live="polite" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4 text-sm text-ink-2">
              <span className="flex items-center gap-2 font-medium text-ink">
                <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
                {t("op.running")}
              </span>
              <span className="num flex items-center gap-3">
                {steps.length ? <span data-op-count="">{t("op.stepsOf", { n: Math.min(finished, steps.length), m: steps.length })}</span> : null}
                <span>{t("op.seconds", { s: op.seconds })}</span>
              </span>
            </div>
            <Meter value={steps.length ? Math.min(100, (finished / steps.length) * 100) : 0} label={t("op.progress")} className="h-2" />
            {op.events.length ? (
              <ul className="flex flex-col">
                {op.events.map((event, index) => (
                  <StepLine key={index} state={eventState(event)} text={eventText(event)} message={event.status === "fail" ? event.message : undefined} />
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">{t("op.waiting")}</p>
            )}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {op.phase === "done" ? (
          <div role="status" data-result={succeeded ? "ok" : "error"} className={`dialog-in flex flex-col gap-3 rounded-lg border px-4 py-3 ${succeeded ? "border-ok/30 bg-ok-soft" : "border-error/30 bg-error-soft"}`}>
            <p className={`flex items-center gap-2 font-semibold ${succeeded ? "text-ok" : "text-error"}`}>
              {succeeded ? <CircleCheck size={18} aria-hidden="true" className="shrink-0" /> : <CircleX size={18} aria-hidden="true" className="shrink-0" />}
              {succeeded ? (answered ?? ask.done ?? t("op.succeeded")) : status === "cancelled" ? t("op.cancelled") : status === "interrupted" ? t("op.interrupted") : t("op.failed", { code: code ?? "?" })}
            </p>
            {succeeded && op.view ? (ask.summary?.(op.view) ?? []).map((line) => <p key={line}>{line}</p>) : null}
            {op.view?.notices?.includes("sudo_secret_ignored") ? <p className="text-sm text-ink-2">{t("op.sudo.ignored")}</p> : null}
            {!succeeded && code === EXIT_SUDO ? <p>{t("op.sudo", { cmd: command })}</p> : !succeeded && op.view?.result?.error?.message ? <p className="break-words">{op.view.result.error.message}</p> : null}
            {outcomeLines(op.view, op.events).length ? (
              <ul className="flex flex-col">
                {outcomeLines(op.view, op.events).map((line, index) => (
                  <StepLine key={index} {...line} />
                ))}
              </ul>
            ) : null}
            {!succeeded ? <p className="text-sm text-ink-2">{t("op.seeLogs")}</p> : null}
          </div>
        ) : null}

        {op.phase === "refused" ? (
          <div role="alert" className="flex flex-col gap-3 rounded-lg border border-error/30 bg-error-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-error">
              <CircleX size={18} aria-hidden="true" className="shrink-0" />
              {t("op.refused")}
            </p>
            {code === EXIT_SUDO ? <p>{t("op.sudo", { cmd: command })}</p> : op.planned?.result?.error?.message ? <p className="break-words">{op.planned.result.error.message}</p> : null}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {op.phase === "busy" ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="font-medium">{t("op.busy")}</p>
            {op.busyWith && op.busyWith !== "terminal" ? <Button onClick={() => op.watch(op.busyWith!)}>{t("op.busyWatch")}</Button> : <p className="text-ink-2">{t("op.busyTerminal")}</p>}
          </div>
        ) : null}

        {op.phase === "error" ? <ErrorNote message={t("op.error")} hint={op.error?.message || undefined} retryLabel={t("app.retry")} onRetry={op.retry} /> : null}
      </div>
    </Dialog>
  );
}
