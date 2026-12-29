/**
 * Dialogs and shared banners for Docker local log history (spec 0115,
 * AC-018, AC-019, AC-020, T030).
 *
 * Every mutation (enable/edit retention, disable, clear) runs through
 * `POST /api/v1/operations` via `useOperation`. Enable shows the sensitive-data
 * warning and validates retention (1..90 days) before planning; disable notes
 * that saved files remain preserved; clear requires typing the exact source
 * name (`--confirm-name`).
 */
import { useEffect, useState } from "react";
import { CircleCheck, CircleX, ListChecks, LoaderCircle, Play, RefreshCw, ShieldAlert, Terminal, Trash2, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine, planSteps } from "../../lib/operations.ts";
import type { DockerLogHistoryGap, DockerLogHistoryKind, OperationRequest } from "../../lib/types.ts";
import "./log-history-messages.ts";

/** Accessible banner reminding that saved logs may contain sensitive data. */
export function SensitiveDataNotice({ warning }: { warning?: string }) {
  const { t } = useI18n();
  return (
    <div
      role="note"
      aria-label={t("dk.lh.title")}
      className="flex items-start gap-2.5 rounded-lg border border-warn-line bg-warn-soft px-3.5 py-2.5 text-sm text-warn"
    >
      <ShieldAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <p className="min-w-0 break-words">{t("dk.lh.warning")}</p>
      {warning ? <span className="sr-only">{warning}</span> : null}
    </div>
  );
}

/** Plain words for the reason of a gap; a reason the screen does not know reads as the generic one. */
export function gapReasonText(t: (key: string) => string, reason: string): string {
  const key = `dk.lh.gapReason.${reason}`;
  const translated = t(key);
  return translated === key ? t("dk.lh.gapReason.unknown") : translated;
}

/** Human-friendly list of missing intervals (gaps) recorded during collection. */
export function GapNotice({ gaps }: { gaps: readonly DockerLogHistoryGap[] }) {
  const { t, language } = useI18n();
  if (!gaps.length) return null;

  const reasonText = (reason: string): string => gapReasonText(t, reason);

  return (
    <section
      aria-label={t("dk.lh.gapsTitle")}
      className="flex flex-col gap-2 rounded-lg border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn"
    >
      <div className="flex items-center gap-2 font-semibold">
        <TriangleAlert size={16} aria-hidden="true" className="shrink-0" />
        <span>{t("dk.lh.gapsTitle")}</span>
      </div>
      <p className="text-xs text-ink-2">{t("dk.lh.gapsNote")}</p>
      <ul className="flex flex-col gap-1 text-xs text-ink">
        {gaps.map((gap) => {
          const from = dateTime(gap.from_ts, language) || gap.from_ts;
          const to = dateTime(gap.to_ts, language) || gap.to_ts;
          return (
            <li key={gap.id} className="break-words">
              {t("dk.lh.gapItem", { from, to, reason: reasonText(gap.reason) })}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export interface LogHistoryOperationDialogProps {
  title: string;
  request: OperationRequest;
  note?: string;
  warning?: string;
  destructive?: boolean;
  onBack?(): void;
  onClose(changed: boolean): void;
}

export function LogHistoryOperationDialog({
  title,
  request,
  note,
  warning,
  destructive,
  onBack,
  onClose,
}: LogHistoryOperationDialogProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const op = useOperation(request);

  const edition = system?.edition ?? "";
  const command = commandLine(edition, request);
  const steps = planSteps(op.planned);
  const working = op.phase === "starting" || op.phase === "running";
  const isMismatch = op.phase === "error" && op.error?.status === 409 && op.error?.code === "plan_mismatch";
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";

  const close = () => {
    if (!working) onClose(op.phase === "done" && succeeded);
  };

  const footer =
    op.phase === "plan" ? (
      <>
        {onBack ? <Button onClick={onBack}>{t("dk.lh.dialog.backToForm")}</Button> : null}
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button
          variant={destructive ? "danger" : "primary"}
          onClick={() => op.confirm()}
        >
          {destructive ? <Trash2 size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {t(destructive ? "op.confirmRemoval" : "op.confirm")}
        </Button>
      </>
    ) : isMismatch ? (
      <>
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button
          variant="primary"
          onClick={() => op.retry()}
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t("dk.lh.dialog.planAgain")}
        </Button>
      </>
    ) : working ? (
      <Button disabled>
        <LoaderCircle size={16} aria-hidden="true" className="spinner" />
        {t("op.runningLabel")}
      </Button>
    ) : (
      <Button variant="primary" onClick={close}>
        {t("op.close")}
      </Button>
    );

  return (
    <Dialog
      variant="wide"
      role={destructive ? "alertdialog" : "dialog"}
      title={title}
      onClose={close}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        {op.phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : null}

        {op.phase === "plan" ? (
          <>
            {warning ? (
              <p role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0 break-words">{warning}</span>
              </p>
            ) : null}
            {note ? (
              <p role="note" className="rounded-md border border-rule bg-well px-3 py-2 text-sm text-ink-2">
                {note}
              </p>
            ) : null}
            <section aria-label={t("op.plan")} className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <ListChecks size={14} aria-hidden="true" />
                {t("op.plan")}
              </h3>
              {steps.length ? (
                <ol className="flex flex-col gap-1">
                  {steps.map((step, index) => (
                    <li key={step.id} className="flex items-baseline gap-2 text-sm">
                      <span className="num text-xs font-semibold text-ink-2">{index + 1}.</span>
                      <span className="min-w-0 break-words">{step.description ?? step.id}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-ink-2">{t("op.nothing")}</p>
              )}
            </section>
            <section className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <Terminal size={14} aria-hidden="true" />
                {t("op.command")}
              </h3>
              <CopyCommand command={command} label={t("op.command")} />
            </section>
          </>
        ) : null}

        {working ? (
          <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-ink-2">
            <LoaderCircle size={16} aria-hidden="true" className="spinner shrink-0" />
            <span>{t("op.running")}</span>
          </div>
        ) : null}

        {op.phase === "done" ? (
          <div
            role="status"
            data-result={succeeded ? "ok" : "error"}
            className={`flex flex-col gap-2 rounded-lg border px-4 py-3 ${
              succeeded ? "border-ok-line bg-ok-soft text-ok" : "border-error-line bg-error-soft text-error"
            }`}
          >
            <p className="flex items-center gap-2 font-semibold">
              {succeeded ? <CircleCheck size={18} aria-hidden="true" /> : <CircleX size={18} aria-hidden="true" />}
              {succeeded ? t("op.succeeded") : op.view?.result?.error?.message ?? t("op.failed", { code: op.view?.exit_code ?? "?" })}
            </p>
          </div>
        ) : null}

        {op.phase === "refused" ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-error-line bg-error-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-error">
              <CircleX size={18} aria-hidden="true" className="shrink-0" />
              {t("op.refused")}
            </p>
            {op.planned?.result?.error?.message ? <p className="text-sm break-words">{op.planned.result.error.message}</p> : null}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {isMismatch ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-warn-line bg-warn-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-warn">
              <TriangleAlert size={18} aria-hidden="true" className="shrink-0" />
              {t("dk.lh.dialog.planMismatch")}
            </p>
            {op.error?.message ? <p className="text-sm text-ink-2">{op.error.message}</p> : null}
          </div>
        ) : op.phase === "error" ? (
          <ErrorNote message={t("op.error")} hint={op.error?.message || undefined} retryLabel={t("app.retry")} onRetry={op.retry} />
        ) : null}
      </div>
    </Dialog>
  );
}

export interface LogHistoryEnableDialogProps {
  /** When set, edits retention of an existing source instead of choosing a new one. */
  fixedKind?: DockerLogHistoryKind;
  fixedRef?: string;
  initialRetention?: number;
  onClose(changed: boolean): void;
}

export function LogHistoryEnableDialog({
  fixedKind,
  fixedRef,
  initialRetention = 7,
  onClose,
}: LogHistoryEnableDialogProps) {
  const { t } = useI18n();
  const [kind, setKind] = useState<DockerLogHistoryKind>(fixedKind ?? "service");
  const [target, setTarget] = useState(fixedRef ?? "");
  const [retention, setRetention] = useState(String(initialRetention));
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [targetError, setTargetError] = useState<string>();
  const [retentionError, setRetentionError] = useState<string>();
  const [planned, setPlanned] = useState<OperationRequest>();

  useEffect(() => {
    if (fixedRef) return;
    let stale = false;
    const loader =
      kind === "service"
        ? api.dockerServices().then((rows) => rows.map((row) => row.name))
        : api.dockerContainers().then((rows) => rows.map((row) => row.name));
    loader
      .then((names) => {
        if (stale) return;
        setSuggestions(names);
        setTarget((current) => (current.trim() ? current : names[0] ?? ""));
      })
      .catch(() => {
        if (!stale) setSuggestions([]);
      });
    return () => {
      stale = true;
    };
  }, [fixedRef, kind]);

  const title = fixedRef ? t("dk.lh.dialog.editTitle", { name: fixedRef }) : t("dk.lh.dialog.enableTitle");

  if (planned) {
    return (
      <LogHistoryOperationDialog
        title={title}
        request={planned}
        warning={t("dk.lh.warning")}
        onBack={() => setPlanned(undefined)}
        onClose={onClose}
      />
    );
  }

  const submit = () => {
    const cleanTarget = (fixedRef ?? target).trim();
    const parsedDays = Number(retention.trim());
    let hasError = false;

    if (!cleanTarget) {
      setTargetError(t("dk.lh.dialog.targetRequired"));
      hasError = true;
    } else {
      setTargetError(undefined);
    }

    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 90) {
      setRetentionError(t("dk.lh.dialog.retentionRange"));
      hasError = true;
    } else {
      setRetentionError(undefined);
    }

    if (hasError) return;

    setPlanned({
      command: ["docker", "logs", "history", "enable"],
      args: [fixedKind ?? kind, cleanTarget],
      options: { "retention-days": String(parsedDays) },
    });
  };

  return (
    <Dialog
      variant="wide"
      title={title}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button variant="primary" onClick={submit}>
            <Play size={16} aria-hidden="true" />
            {t("dk.lh.dialog.plan")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <SensitiveDataNotice />

        {!fixedKind && !fixedRef ? (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">{t("dk.lh.dialog.kindLabel")}</span>
              <Segmented<DockerLogHistoryKind>
                label={t("dk.lh.dialog.kindLabel")}
                value={kind}
                onChange={(next) => {
                  setKind(next);
                  setTarget("");
                  setTargetError(undefined);
                }}
                options={[
                  { value: "service", label: t("dk.lh.kind.service") },
                  { value: "container", label: t("dk.lh.kind.container") },
                ]}
              />
            </div>

            <Field label={t("dk.lh.dialog.targetLabel")} help={t("dk.lh.dialog.targetHelp")} error={targetError}>
              {(props) => (
                <>
                  <Input
                    {...props}
                    list="sv-log-history-targets"
                    value={target}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(event) => {
                      setTarget(event.target.value);
                      if (targetError) setTargetError(undefined);
                    }}
                  />
                  {suggestions.length ? (
                    <datalist id="sv-log-history-targets">
                      {suggestions.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  ) : null}
                </>
              )}
            </Field>
          </>
        ) : null}

        <Field label={t("dk.lh.dialog.retentionLabel")} help={t("dk.lh.dialog.retentionHelp")} error={retentionError}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={1}
              max={90}
              step={1}
              value={retention}
              onChange={(event) => {
                setRetention(event.target.value);
                if (retentionError) setRetentionError(undefined);
              }}
            />
          )}
        </Field>
      </div>
    </Dialog>
  );
}

export interface LogHistoryDisableDialogProps {
  kind: DockerLogHistoryKind;
  sourceKey: string;
  onClose(changed: boolean): void;
}

export function LogHistoryDisableDialog({ kind, sourceKey, onClose }: LogHistoryDisableDialogProps) {
  const { t } = useI18n();
  return (
    <LogHistoryOperationDialog
      title={t("dk.lh.dialog.disableTitle", { name: sourceKey })}
      request={{ command: ["docker", "logs", "history", "disable"], args: [kind, sourceKey] }}
      note={t("dk.lh.dialog.disableNote")}
      onClose={onClose}
    />
  );
}

export interface LogHistoryClearDialogProps {
  kind: DockerLogHistoryKind;
  sourceKey: string;
  onClose(changed: boolean): void;
}

export function LogHistoryClearDialog({ kind, sourceKey, onClose }: LogHistoryClearDialogProps) {
  const { t } = useI18n();
  const [typedName, setTypedName] = useState("");
  const [planned, setPlanned] = useState<OperationRequest>();
  const title = t("dk.lh.dialog.clearTitle", { name: sourceKey });
  const warning = t("dk.lh.dialog.clearWarn", { name: sourceKey });

  // The typed name goes to the command as --confirm-name, so the command checks it too.
  if (planned) {
    return <LogHistoryOperationDialog title={title} request={planned} warning={warning} destructive onBack={() => setPlanned(undefined)} onClose={onClose} />;
  }

  const matches = typedName === sourceKey;
  const submit = () => {
    if (!matches) return;
    setPlanned({ command: ["docker", "logs", "history", "clear"], args: [kind, sourceKey], options: { "confirm-name": typedName } });
  };

  return (
    <Dialog
      variant="wide"
      role="alertdialog"
      title={title}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button variant="danger" disabled={!matches} onClick={submit}>
            <Trash2 size={16} aria-hidden="true" />
            {t("dk.lh.dialog.plan")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="min-w-0 break-words">{warning}</span>
        </p>
        <Field label={t("dk.lh.dialog.typeName", { name: sourceKey })} help={t("dk.lh.dialog.typeNameHelp")}>
          {(props) => (
            <Input
              {...props}
              value={typedName}
              placeholder={sourceKey}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setTypedName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submit();
              }}
            />
          )}
        </Field>
      </div>
    </Dialog>
  );
}
