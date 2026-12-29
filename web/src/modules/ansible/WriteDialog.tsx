/**
 * The dialog of every change of Ansible (spec 0109, T040): what will change in
 * the files, the confirmation, the progress and the result. It only draws a
 * phase: `AnsibleOperation` brings the ones of a command and `SecretSend` the
 * ones of the route that takes a value.
 */
import type { ReactNode } from "react";
import { CircleCheck, CircleX, LoaderCircle, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFileChange, OperationRequest } from "../../lib/types.ts";
import { installOf, refusalText, shownCommand, type Refusal } from "./ansible.ts";
import { AnsibleMissing, FileDifference, Section } from "./parts.tsx";

/** `stale` is a file that changed since the plan, and `partial` a run that worked for some of the machines. */
export type WritePhase = "planning" | "plan" | "nothing" | "stale" | "refused" | "busy" | "error" | "working" | "done" | "partial" | "failed";

/** A refusal or a failure in words of its own. */
export interface Explained {
  title: string;
  help: ReactNode;
  /** Trying the same again may work, as with the network. */
  again?: boolean;
}

export interface WriteDialogProps {
  title: string;
  phase: WritePhase;
  /** Difference of each file. */
  files?: readonly AnsibleFileChange[];
  /** What the service says about the change. */
  notes?: readonly string[];
  /** What the person reads before the difference. */
  children?: ReactNode;
  /** The command a terminal would run; none for what goes by a route of its own. */
  request?: OperationRequest;
  destructive?: boolean;
  /** Something the person still has to do before confirming. */
  gate?: { ready: boolean; field: ReactNode };
  confirmLabel?: string;
  /** Sentence of a run that worked, or that worked in part. */
  done: string;
  result?: ReactNode;
  refusal?: Refusal;
  /** A refusal with words of its own: the ones of the service go under them, and then what to do. */
  explain?: Explained;
  /** The result has the next step, so closing is not the main button. */
  leads?: boolean;
  /** What a plan with nothing to do says. */
  nothing?: string;
  seconds?: number;
  onConfirm?(): void;
  /** Asks the same again, after a call that failed. */
  onRetry?(): void;
  /** Makes the plan again, from what the files have now. */
  onAgain?(): void;
  /** Back to the form, when there is one. */
  onBack?(): void;
  onClose(): void;
}

export function WriteDialog({ title, phase, files = [], notes = [], children, request, destructive, gate, confirmLabel, done, result, refusal, explain, nothing, leads, seconds, onConfirm, onRetry, onAgain, onBack, onClose }: WriteDialogProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const command = request && shownCommand(system?.edition ?? "", request);
  const working = phase === "working";
  const install = installOf(refusal);
  const why = refusalText(refusal ?? {}, t);
  const close = () => {
    if (!working) onClose();
  };
  const equivalent = command ? (
    <Section title={t("op.command")}>
      <CopyCommand command={command} label={t("op.command")} />
    </Section>
  ) : null;

  const footer = working ? (
    <Button disabled>
      <LoaderCircle size={16} aria-hidden="true" className="spinner" />
      {t("op.runningLabel")}
    </Button>
  ) : phase === "plan" ? (
    <>
      <Button onClick={onBack ?? close}>{t(onBack ? "ans.f.back" : "op.cancel")}</Button>
      <Button variant={destructive ? "danger" : "primary"} disabled={gate ? !gate.ready : false} onClick={onConfirm}>
        {destructive ? <TriangleAlert size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {confirmLabel ?? t("op.confirm")}
      </Button>
    </>
  ) : phase === "stale" ? (
    <>
      <Button onClick={close}>{t("op.close")}</Button>
      <Button variant="primary" onClick={onAgain}>
        <RefreshCw size={16} aria-hidden="true" />
        {t("ans.reload")}
      </Button>
    </>
  ) : phase === "planning" ? (
    <Button onClick={close}>{t("op.cancel")}</Button>
  ) : (
    <>
      {onBack && phase !== "done" && phase !== "partial" ? <Button onClick={onBack}>{t("ans.f.back")}</Button> : null}
      <Button variant={(leads && phase === "done") || explain?.again ? "outline" : "primary"} onClick={close}>
        {t("op.close")}
      </Button>
    </>
  );

  return (
    <Dialog variant="wide" secret role={destructive ? "alertdialog" : "dialog"} title={title} onClose={close} footer={footer}>
      <div className="flex flex-col gap-4 wrap-anywhere">
        {phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {phase === "nothing" ? <p>{nothing ?? t("ans.w.nothing")}</p> : null}

        {phase === "plan" ? (
          <>
            {children}
            {files.map((file) => (
              <FileDifference key={file.path} file={file} />
            ))}
            {notes.length ? (
              <Alert variant="warning" role="note" aria-label={t("ans.w.notes")}>
                <TriangleAlert aria-hidden="true" />
                <AlertDescription className="flex flex-col gap-1">
                  {notes.map((note) => (
                    <p key={note}>{note}</p>
                  ))}
                </AlertDescription>
              </Alert>
            ) : null}
            {gate?.field}
            {equivalent}
          </>
        ) : null}

        {working ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-ink-2">
              <span role="status" className="flex items-center gap-2 font-medium text-ink">
                <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
                {t("op.running")}
              </span>
              {seconds === undefined ? null : <span className="num">{t("op.seconds", { s: seconds })}</span>}
            </div>
            {command ? <CopyCommand command={command} label={t("op.command")} /> : null}
          </div>
        ) : null}

        {phase === "stale" ? (
          <Alert variant="warning" role="alert">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>
              <p className="font-medium">{t("ans.w.stale")}</p>
              <p>{t("ans.w.staleHint")}</p>
            </AlertDescription>
          </Alert>
        ) : null}

        {phase === "done" || phase === "partial" ? (
          <>
            <Outcome tone={phase === "done" ? "ok" : "warn"} role="status" title={done} />
            {result}
          </>
        ) : null}

        {explain && (phase === "failed" || phase === "refused" || phase === "error") ? (
          <>
            <Outcome tone="error" role="alert" title={explain.title}>
              {refusal?.message ? <p className="text-sm">{refusal.message}</p> : null}
              {explain.help}
            </Outcome>
            {explain.again && onRetry ? (
              <Button variant="primary" className="self-start" onClick={onRetry}>
                <RefreshCw size={16} aria-hidden="true" />
                {t("app.retry")}
              </Button>
            ) : null}
          </>
        ) : null}

        {!explain && (phase === "failed" || phase === "refused") ? (
          <>
            {install ? (
              <AnsibleMissing install={install} />
            ) : (
              <Outcome tone="error" role="alert" title={refusal?.message || refusal?.details || refusal?.code ? why.title : t("ans.w.failed")}>
                {why.detail ? <p className="text-sm">{why.detail}</p> : null}
              </Outcome>
            )}
            {result}
          </>
        ) : null}

        {phase === "busy" ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="font-medium">{t("op.busy")}</p>
            <p className="text-ink-2">{t("ans.w.busyHint")}</p>
            <Button onClick={onRetry}>{t("app.retry")}</Button>
          </div>
        ) : null}

        {phase === "error" && !explain ? <ErrorNote message={refusal?.details || refusal?.message ? why.title : t("op.error")} retryLabel={onRetry ? t("app.retry") : undefined} onRetry={onRetry} /> : null}
      </div>
    </Dialog>
  );
}

const TONES = { ok: ["border-ok-line bg-ok-soft", "text-ok", CircleCheck], warn: ["border-warn-line bg-warn-soft", "text-warn", TriangleAlert], error: ["border-error-line bg-error-soft", "text-error", CircleX] } as const;
export function Outcome({ tone, role, title, children }: { tone: keyof typeof TONES; role: "status" | "alert"; title: string; children?: ReactNode }) {
  const [box, text, Icon] = TONES[tone];
  return (
    <div role={role} data-result={tone} className={cn("flex flex-col gap-2 rounded-lg border px-4 py-3", box)}>
      <p className={cn("flex items-start gap-2 font-semibold", text)}>
        <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        {title}
      </p>
      {children}
    </div>
  );
}
