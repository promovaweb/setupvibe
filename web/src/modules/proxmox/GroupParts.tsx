/**
 * Pieces the screens of the groups of Proxmox share (spec 0108): the state of a
 * guest in an action on a group, said with a symbol, a color and a word; the
 * field of what is typed again before acting; a list of machines; the words of
 * a forbidden read; and the plan of a whole operation of the groups, on the
 * dialog of the storages.
 */
import { useState, type ReactNode } from "react";
import { CircleDashed, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest, OperationView } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { mismatchOf, planOf, shownCommand, type GuestState } from "./groups.ts";
import { failureKey, failureKind } from "./model.ts";
import type { Translate } from "./network.ts";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

/** The state of one guest: queued and not started are quiet, running moves, done and failed carry their color. */
export function GroupGuestState({ state }: { state: GuestState }) {
  const { t } = useI18n();
  const word = t(`pve.gr.s.${state}`);
  if (state === "running") {
    return (
      <span data-state="running" className="inline-flex w-fit items-center gap-1 rounded-sm border border-accent px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-accent">
        <LoaderCircle size={12} aria-hidden="true" className="spinner" />
        {word}
      </span>
    );
  }
  if (state === "queued") {
    return (
      <span data-state="queued" className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
        <CircleDashed size={12} aria-hidden="true" />
        {word}
      </span>
    );
  }
  return <StatusBadge tone={state === "ok" ? "ok" : state === "failed" ? "error" : "off"}>{word}</StatusBadge>;
}

/** What is typed again before an action that cannot be undone: a count or a name. */
export function GroupTyped({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  return (
    <Field label={label} reserve={false}>
      {(tie) => <Input {...tie} autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

/** One machine per line, with what is said of it at the end. */
export function GroupMachines({ label, rows }: { label: string; rows: ReadonlyArray<{ key: string | number; title: string; meta?: ReactNode; end?: ReactNode }> }) {
  if (!rows.length) return null;
  return (
    <Section title={label}>
      <ul aria-label={label} className="flex max-h-64 flex-col overflow-y-auto rounded-md border border-rule">
        {rows.map((row) => (
          <li key={row.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-rule px-3 py-2 text-sm last:border-b-0">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="font-medium wrap-anywhere">{row.title}</span>
              {row.meta ? <span className="text-ink-2">{row.meta}</span> : null}
            </span>
            {row.end}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Why a read of the groups failed, with the privilege a token lacks in the words of the page. */
export function groupFailure(cause: unknown, t: Translate, of: "pools" | "tags" = "pools"): { title: string; hint?: string } {
  const forbidden = cause instanceof ApiError && (cause.status === 403 || cause.details?.kind === "forbidden");
  if (forbidden) {
    const given = cause.details?.privilege;
    const privilege = typeof given === "string" ? given.replace(" on ", t("pve.gr.on")) : t("pve.gr.forbiddenDefault");
    return { title: t(of === "pools" ? "pve.gr.forbidden" : "pve.gr.forbiddenTags", { privilege }) };
  }
  const key = failureKey(failureKind(cause));
  return { title: t(key), hint: key === "pve.err.other" ? undefined : t(`${key}.fix`) };
}

/** The machines changed since the plan: which ones, and the way back to a new plan. */
export function GroupMismatch({ planned, now, onReplan }: { planned: readonly number[]; now: readonly number[]; /** Without it, the dialog itself offers the new plan. */ onReplan?(): void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-lg border border-warn-line bg-warn-soft px-4 py-3">
      <p className="font-semibold text-warn">{t("pve.gr.mismatch")}</p>
      <p>{t("pve.gr.mismatchBody", { planned: planned.join(", ") || "—", now: now.join(", ") || "—" })}</p>
      <p className="text-sm text-ink-2">{t("pve.gr.mismatchHint")}</p>
      {onReplan ? (
        <Button className="self-start" onClick={onReplan}>
          <RefreshCw size={16} aria-hidden="true" />
          {t("pve.gr.replan")}
        </Button>
      ) : null}
    </div>
  );
}

export interface GroupOperationProps<P> {
  title: string;
  request: OperationRequest;
  body(plan: P): ReactNode;
  /** The plan changes nothing. */
  nothing?(plan: P): boolean;
  /** The text of a plan that changes nothing. */
  nothingKey?: string;
  /** The text typed before the button turns on; the request already carries it. */
  typed?: { label: string; expected: string };
  /** A switch the plan asks for, which adds an option and plans again. */
  toggle?: { option: string; label: string; help: string; needed(plan: P): boolean };
  /** A refusal with a better form than its message. */
  refusal?(message: string | undefined): ReactNode;
  done(plan: P | undefined, view: OperationView | undefined): string;
  /** The text of the button that confirms. */
  action?: string;
  destructive?: boolean;
  onEnd(end: StorageEnd): void;
}

/** Plan, confirmation, progress and result of one change of the groups. */
export function GroupOperation<P>({ title, request, body, nothing, nothingKey = "pve.sg.nothing", typed, toggle, refusal, done, action, destructive, onEnd }: GroupOperationProps<P>) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [on, setOn] = useState(false);
  const ask: OperationRequest = toggle && on ? { ...request, options: { ...request.options, [toggle.option]: true } } : request;
  const op = useOperation(ask);
  const plan = planOf<P>(op.planned);
  const replanning = op.phase === "planning" && op.planned?.status === "planned";
  const mismatch = op.phase === "error" ? mismatchOf(op.error) : undefined;
  const asked = toggle !== undefined && plan !== undefined && (on || toggle.needed(plan));
  const phase: StoragePhase =
    op.phase === "plan" || replanning ? (plan && nothing?.(plan) ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : mismatch ? "refused"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  const words = { allow: toggle?.label ?? "pve.sg.allow", allowHelp: toggle?.help ?? "pve.sg.allowHelp", nothing: nothingKey };
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      command={shownCommand(ask)}
      message={answered}
      done={done(plan, op.view)}
      destructive={destructive}
      action={action}
      words={words}
      force={asked ? { on, onChange: setOn } : undefined}
      replanning={replanning}
      gate={typed ? { ready: name.trim() === typed.expected, field: <GroupTyped label={typed.label} value={name} onChange={setName} /> } : undefined}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled")}
    >
      {mismatch ? <GroupMismatch {...mismatch} onReplan={op.retry} /> : phase === "refused" ? refusal?.(answered) : phase === "plan" && plan ? body(plan) : undefined}
    </StorageOperationView>
  );
}
