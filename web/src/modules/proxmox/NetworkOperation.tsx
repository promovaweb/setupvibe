/**
 * Plan, confirmation, progress and result of a change in the network of a
 * node (spec 0099). It is not the operation dialog of the other actions
 * because the plan carries what the person has to read (the difference, the
 * present and the new values) and because a change that touches the management
 * interface waits for one more confirmation. The states and the calls are the
 * same, by `useOperation`.
 *
 * With `locked` (apply and discard) there are two plans: the first one gives
 * the digest of the difference and the second one carries it as `expect`, so
 * the service runs only what was shown.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleCheck, CircleX, LoaderCircle, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation, type OperationState } from "../../components/operation/useOperation.ts";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { OperationRequest, OperationView } from "../../lib/types.ts";
import { changesNothing, isStale, networkOutcome, networkPlan, type NetworkPlan } from "./network.ts";

export interface NetworkAsk {
  title: string;
  node: string;
  request: OperationRequest;
  /** Apply and discard: only the difference that was shown may run. */
  locked?: boolean;
  /** The interface the node is reached by was not identified: the change may be of it. */
  managementUnknown?: boolean;
  /** A removal: red confirmation and the alert role. */
  destructive?: boolean;
  /** What the person reads before confirming. */
  body(plan: NetworkPlan): ReactNode;
  /** Sentence of a run that worked, and the lines under it. */
  done: string;
  lines?(view: OperationView): string[];
}

interface NetworkOperationProps {
  ask: NetworkAsk;
  /** `changed` is true when a run was started, here or before the plan was read again. */
  onClose(changed: boolean, view?: OperationView): void;
}

export function NetworkOperation({ ask, onClose }: NetworkOperationProps) {
  // Reading again starts over: another plan, another digest and the confirmation off.
  const [turn, setTurn] = useState(0);
  const ran = useRef(false);
  return (
    <Attempt
      key={turn}
      ask={ask}
      onAgain={(changed) => {
        ran.current ||= changed;
        setTurn((value) => value + 1);
      }}
      onClose={(changed, view) => onClose(changed || ran.current, view)}
    />
  );
}

function Attempt({ ask, onAgain, onClose }: NetworkOperationProps & { onAgain(changed: boolean): void }) {
  const [expect, setExpect] = useState<string>();
  const [allow, setAllow] = useState(false);
  const { request, locked } = ask;
  const sent = useMemo<OperationRequest>(
    () => ({ ...request, options: { ...request.options, ...(expect ? { expect } : {}), ...(allow ? { "allow-management": true as const } : {}) } }),
    [request, expect, allow],
  );
  const op = useOperation(sent);
  const digest = locked && op.phase === "plan" ? networkPlan(op.planned)?.pendingDigest : undefined;
  useEffect(() => {
    if (digest) setExpect((current) => current ?? digest);
  }, [digest]);
  return <NetworkOperationView ask={{ ...ask, request: sent }} op={op} expect={expect} allow={allow} onAllow={setAllow} onAgain={useCallback(() => onAgain(op.phase === "done"), [onAgain, op.phase])} onClose={onClose} />;
}

interface NetworkOperationViewProps extends NetworkOperationProps {
  op: OperationState;
  /** Digest the second plan carries. */
  expect?: string;
  allow?: boolean;
  onAllow?(allow: boolean): void;
  onAgain?(): void;
}

/** The dialog at a given state of the operation; the stories give each one. */
export function NetworkOperationView({ ask, op, expect, allow = false, onAllow, onAgain, onClose }: NetworkOperationViewProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const { node, locked, destructive } = ask;
  const command = commandLine(system?.edition ?? "", ask.request);
  const plan = networkPlan(op.planned);
  const nothing = changesNothing(plan);
  // The first of the two plans only gives the digest: it is never the one to confirm.
  const first = op.phase === "plan" && Boolean(locked && !nothing && plan?.pendingDigest && !expect);
  const moved = op.phase === "plan" && Boolean(locked && expect && plan?.pendingDigest !== expect);
  // The extra confirmation is part of the request, so turning it asks another plan: what was read stays on the screen.
  const asked = Boolean(plan?.touchesManagement && onAllow && (allow || ask.request.options?.["allow-management"] !== true));
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && asked;
  const planning = (op.phase === "planning" && !replanning) || first;
  const reading = (op.phase === "plan" && !first && !moved) || replanning;
  const working = op.phase === "starting" || op.phase === "running";
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";
  const stale = isStale(op.view);
  const outcome = networkOutcome(op.view);
  const again = Boolean(onAgain && (moved || (locked && op.phase === "done" && !succeeded)));
  const close = () => {
    if (!working) onClose(op.phase === "done", op.view);
  };

  const footer = working ? (
    <Button disabled>
      <LoaderCircle size={16} aria-hidden="true" className="spinner" />
      {t("op.runningLabel")}
    </Button>
  ) : planning ? (
    <Button onClick={close}>{t("op.cancel")}</Button>
  ) : reading && !nothing ? (
    <>
      <Button onClick={close}>{t("op.cancel")}</Button>
      <Button variant={destructive ? "danger" : "primary"} disabled={replanning || (asked && !allow)} onClick={() => op.confirm()}>
        {destructive ? <TriangleAlert size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {t(destructive ? "op.confirmRemoval" : "op.confirm")}
      </Button>
    </>
  ) : (
    <>
      <Button variant={again ? "outline" : "primary"} onClick={close}>
        {t("op.close")}
      </Button>
      {again ? (
        <Button variant="primary" onClick={onAgain}>
          <RefreshCw size={16} aria-hidden="true" />
          {t("pve.nw.again")}
        </Button>
      ) : null}
    </>
  );

  return (
    <Dialog variant="wide" role={destructive ? "alertdialog" : "dialog"} title={ask.title} onClose={close} footer={footer}>
      <div className="flex flex-col gap-4 wrap-anywhere">
        {planning ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {reading ? (
          nothing ? (
            <p>{t("pve.nw.nothing")}</p>
          ) : (
            <>
              {plan ? ask.body(plan) : <p>{t("op.noPreview")}</p>}
              {asked ? (
                <div className="flex flex-col gap-3 rounded-md border border-warn-line bg-warn-soft px-3 py-2.5">
                  <p className="flex items-start gap-2 text-sm text-warn">
                    <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                    {t(ask.managementUnknown ? "pve.nw.maybeTouches" : "pve.nw.touches", { node })}
                  </p>
                  <SwitchRow label={t("pve.nw.allow")} help={t("pve.nw.allowHelp")} checked={allow} onCheckedChange={onAllow} />
                </div>
              ) : null}
              <section className="flex flex-col gap-1">
                <h3 className="text-sm font-medium text-ink-2">{t("op.command")}</h3>
                <CopyCommand command={command} label={t("op.command")} />
              </section>
            </>
          )
        ) : null}

        {moved ? <Stale node={node} /> : null}

        {working ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-ink-2">
              <span role="status" className="flex items-center gap-2 font-medium text-ink">
                <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
                {t("op.running")}
              </span>
              <span className="num">{t("op.seconds", { s: op.seconds })}</span>
            </div>
            {/* The task of Proxmox, as soon as the command says it. */}
            {op.events.flatMap((event) => (event.message?.startsWith("Task ") ? [event.message.slice("Task ".length)] : [])).map((upid) => (
              <p key={upid} className="font-mono text-xs text-ink-2">
                {upid}
              </p>
            ))}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {op.phase === "done" && stale ? <Stale node={node} /> : null}
        {op.phase === "done" && !stale ? (
          <div role="status" data-result={succeeded ? "ok" : "error"} className={cn("flex flex-col gap-3 rounded-lg border px-4 py-3", succeeded ? "border-ok-line bg-ok-soft" : "border-error-line bg-error-soft")}>
            <p className={cn("flex items-start gap-2 font-semibold", succeeded ? "text-ok" : "text-error")}>
              {succeeded ? <CircleCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" /> : <CircleX size={18} aria-hidden="true" className="mt-0.5 shrink-0" />}
              {succeeded
                ? outcome.changed === false
                  ? t("pve.nw.unchanged")
                  : ask.done
                : op.view?.status === "cancelled"
                  ? t("op.cancelled")
                  : op.view?.status === "interrupted"
                    ? t("op.interrupted")
                    : t("op.failed", { code: op.view?.exit_code ?? op.view?.result?.error?.code ?? "?" })}
            </p>
            {succeeded && op.view && outcome.changed !== false ? ask.lines?.(op.view).map((line) => <p key={line}>{line}</p>) : null}
            {outcome.upid ? (
              <div className="flex flex-col gap-0.5 text-sm">
                <span>{t("pve.r.task", { status: outcome.exitStatus ?? t("pve.r.taskRunning") })}</span>
                <span className="font-mono text-xs text-ink-2">{outcome.upid}</span>
              </div>
            ) : null}
            {!succeeded && op.view?.result?.error?.message ? <p>{op.view.result.error.message}</p> : null}
            {succeeded ? null : <p className="text-sm text-ink-2">{t("op.seeLogs")}</p>}
          </div>
        ) : null}

        {op.phase === "refused" ? (
          <div role="alert" className="flex flex-col gap-3 rounded-lg border border-error-line bg-error-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-error">
              <CircleX size={18} aria-hidden="true" className="shrink-0" />
              {t("op.refused")}
            </p>
            {op.planned?.result?.error?.message ? <p>{op.planned.result.error.message}</p> : null}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {op.phase === "busy" ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="font-medium">{t("op.busy")}</p>
            <p className="text-ink-2">{t("pve.jr.busy")}</p>
            <Button onClick={op.retry}>{t("app.retry")}</Button>
          </div>
        ) : null}

        {op.phase === "error" ? <ErrorNote message={t("op.error")} hint={op.error?.message || undefined} retryLabel={t("app.retry")} onRetry={op.retry} /> : null}
      </div>
    </Dialog>
  );
}

function Stale({ node }: { node: string }) {
  const { t } = useI18n();
  return (
    <Alert variant="warning" role="alert">
      <TriangleAlert aria-hidden="true" />
      <AlertDescription>{t("pve.nw.stale", { node })}</AlertDescription>
    </Alert>
  );
}

/** A consequence the person reads before the plan. */
export function PlanWarning({ children }: { children: ReactNode }) {
  return (
    <Alert variant="warning" role="note">
      <TriangleAlert aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
