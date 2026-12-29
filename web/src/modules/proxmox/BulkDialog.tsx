/**
 * An action on a group of Proxmox (spec 0108, T031): start, shut down, stop,
 * restart or suspend the machines of a selection.
 *
 * The dialog first reads who the selection reaches (`bulk/selection`): the
 * machines that get the request, the ones that stay out with the reason, the
 * choices of the run and, for everything that is not a start, the count typed
 * again. The count is part of the operation, so it is only planned when the
 * person confirms, and runs at once when the plan has the same machines. When
 * the machines changed, here or in the service (409 `plan_mismatch`), nothing
 * is sent: the dialog says which ones and reads the selection again.
 *
 * While it runs, each machine shows its state with a symbol, a color and a
 * word, and a live region tells the totals without reading the list again. A
 * run where some failed ends as a failure, with the ones that failed and the
 * ones that did not start.
 */
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation, type OperationState } from "../../components/operation/useOperation.ts";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { OperationRequest, ProxmoxBulkAction, ProxmoxBulkPlan, ProxmoxBulkResult, ProxmoxGroupSelector } from "../../lib/types.ts";
import { BULK_DEFAULTS, bulkRequest, shownCommand, guestStates, machine, mismatchOf, PARALLEL_MAX, planOf, resultOf, type BulkChoices, type ReadGroups } from "./groups.ts";
import { GroupGuestState, GroupMachines, GroupMismatch, GroupTyped, groupFailure } from "./GroupParts.tsx";
import { guestStateKey } from "./model.ts";
import { useNodeResource } from "./NodeRegion.tsx";

interface BulkDialogProps {
  connection: string;
  action: ProxmoxBulkAction;
  selector: ProxmoxGroupSelector;
  /** How many machines were marked, for the title until the plan says how many get the request. */
  marked: number;
  read?: ReadGroups;
  /** True when something was sent. */
  onClose(changed: boolean): void;
}

/** The query of a selection: lists go with commas. */
export function selectionQuery(action: ProxmoxBulkAction, selector: ProxmoxGroupSelector): Record<string, string> {
  return {
    action,
    ...(selector.tags?.length ? { tag: selector.tags.join(",") } : {}),
    ...(selector.pool ? { pool: selector.pool } : {}),
    ...(selector.node ? { node: selector.node } : {}),
    ...(selector.type ? { type: selector.type } : {}),
    ...(selector.vmids?.length ? { vmid: selector.vmids.join(",") } : {}),
  };
}

const same = (a: readonly number[], b: readonly number[]) => [...a].sort((x, y) => x - y).join(",") === [...b].sort((x, y) => x - y).join(",");

export const bulkTitle = (action: ProxmoxBulkAction, n: number, t: ReturnType<typeof useI18n>["t"]) => t(n === 1 ? `pve.gr.t.${action}One` : `pve.gr.t.${action}`, { n });

/** What a plan says before the confirmation: who gets the request and who stays out. */
export function BulkPlanBody({ plan }: { plan: ProxmoxBulkPlan }) {
  const { t } = useI18n();
  return (
    <>
      <p>{t(`pve.gr.what.${plan.action}`)}</p>
      {plan.targets.length ? (
        <GroupMachines
          label={t("pve.gr.get")}
          rows={plan.targets.map((target) => ({
            key: target.vmid,
            title: machine(target),
            meta: [target.node, t(guestStateKey(target.status)), target.protection ? t("pve.gr.protected") : null, target.ha ? t("pve.gr.ha") : null].filter(Boolean).join(" · "),
          }))}
        />
      ) : (
        <p className="rounded-md border border-rule bg-well px-3 py-2 text-sm">{t("pve.gr.nobody")}</p>
      )}
      <GroupMachines label={t("pve.gr.out")} rows={plan.excluded.map((entry) => ({ key: entry.vmid, title: machine(entry), meta: entry.node, end: <span className="text-sm text-ink-2">{t(`pve.gr.reason.${plan.action === "start" && entry.status === "paused" ? "paused" : entry.reason}`)}</span> }))} />
    </>
  );
}

/** The choices of a run: how many at once, whether to stop at the first error and, for a shutdown, how long to wait. */
export function BulkChoicesFields({ action, choices, onChange }: { action: ProxmoxBulkAction; choices: BulkChoices; onChange(next: BulkChoices): void }) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t("pve.gr.parallel")} help={t("pve.gr.parallelHelp")} reserve={false} className="min-w-0">
        {(tie) => (
          <Select {...tie} value={String(choices.parallel)} onChange={(event) => onChange({ ...choices, parallel: Number(event.target.value) })}>
            {Array.from({ length: PARALLEL_MAX }, (_, index) => index + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {action === "shutdown" ? (
        <Field label={t("pve.gr.timeout")} help={t("pve.gr.timeoutHelp")} reserve={false} className="min-w-0">
          {(tie) => <Input {...tie} inputMode="numeric" value={choices.timeout} onChange={(event) => onChange({ ...choices, timeout: event.target.value.replace(/\D/g, "") })} />}
        </Field>
      ) : null}
      <SwitchRow className="sm:col-span-2" label={t("pve.gr.stopOnError")} help={t("pve.gr.stopOnErrorHelp")} checked={choices.stopOnError} onCheckedChange={(stopOnError) => onChange({ ...choices, stopOnError })} />
    </div>
  );
}

/** Each machine of the run with its state. */
export function BulkProgress({ rows }: { rows: ReturnType<typeof guestStates> }) {
  const { t } = useI18n();
  const count = (state: string) => rows.filter((row) => row.state === state).length;
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-ink-2">{t("pve.gr.progress")}</h3>
      <ul aria-label={t("pve.gr.progress")} className="flex max-h-72 flex-col overflow-y-auto rounded-md border border-rule">
        {rows.map((row) => (
          <li key={row.vmid} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-rule px-3 py-2 text-sm last:border-b-0">
            <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
              <span className="font-medium wrap-anywhere">{machine(row)}</span>
              <span className="text-ink-2">{row.node}</span>
              {row.state === "failed" && row.reason ? <span className="text-error wrap-anywhere">{row.reason}</span> : null}
            </span>
            <GroupGuestState state={row.state} />
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">
        {t("pve.gr.live", { ok: count("ok"), running: count("running"), failed: count("failed") })}
      </p>
    </div>
  );
}

/** The end of a run where some machines failed. */
export function BulkFailure({ plan, results }: { plan: ProxmoxBulkPlan; results: readonly ProxmoxBulkResult[] }) {
  const { t } = useI18n();
  const targets = new Set(plan.targets.map((target) => target.vmid));
  const failed = results.filter((entry) => entry.status === "failed");
  const skipped = results.filter((entry) => entry.status === "skipped" && targets.has(entry.vmid));
  const ok = results.filter((entry) => entry.status === "ok");
  return (
    <div role="alert" data-result="error" className="flex flex-col gap-3 rounded-lg border border-error-line bg-error-soft px-4 py-3">
      <p className="flex items-start gap-2 font-semibold text-error">
        <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        {t("pve.gr.partial", { failed: failed.length, total: plan.targets.length })}
      </p>
      <GroupMachines label={t("pve.gr.failedList")} rows={failed.map((entry) => ({ key: entry.vmid, title: machine(entry), meta: entry.error ?? entry.exitStatus ?? undefined, end: <GroupGuestState state="failed" /> }))} />
      <GroupMachines label={t("pve.gr.skippedList")} rows={skipped.map((entry) => ({ key: entry.vmid, title: machine(entry), meta: entry.node, end: <GroupGuestState state="skipped" /> }))} />
      <GroupMachines label={t("pve.gr.okList")} rows={ok.map((entry) => ({ key: entry.vmid, title: machine(entry), meta: entry.node, end: <GroupGuestState state="ok" /> }))} />
    </div>
  );
}

/** Plans the operation with the count and, when the machines are the same, runs it; the state goes up to the dialog. */
function BulkSend({ request, targets, onState }: { request: OperationRequest; targets: readonly number[]; onState(op: OperationState): void }) {
  const op = useOperation(request);
  const plan = planOf<ProxmoxBulkPlan>(op.planned);
  const matches = plan ? same(plan.targets.map((target) => target.vmid), targets) : false;
  const sent = useRef(false);
  useEffect(() => {
    if (op.phase === "plan" && matches && !sent.current) {
      sent.current = true;
      op.confirm();
    }
  }, [op, matches]);
  useEffect(() => onState(op), [op.phase, op.planned, op.view, op.events.length, op.error, op.seconds]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function BulkDialog({ connection, action, selector, marked, read = api.proxmoxGroupsRead, onClose }: BulkDialogProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const [turn, setTurn] = useState(0);
  const [choices, setChoices] = useState(BULK_DEFAULTS);
  const [typed, setTyped] = useState("");
  const [sending, setSending] = useState<number>();
  const [op, setOp] = useState<OperationState>();
  const preview = useNodeResource(() => read(connection, "bulk/selection", selectionQuery(action, selector)), [connection, action, turn]);
  const plan = preview.data?.plan;
  const targets = plan?.targets.map((target) => target.vmid) ?? [];
  const count = targets.length;
  const title = bulkTitle(action, count || marked, t);

  const sentPlan = planOf<ProxmoxBulkPlan>(op?.planned);
  const planMismatch = sentPlan && op?.phase === "plan" && !same(sentPlan.targets.map((target) => target.vmid), targets) ? { planned: targets, now: sentPlan.targets.map((target) => target.vmid) } : undefined;
  const serverMismatch = op?.phase === "error" ? mismatchOf(op.error) : undefined;
  const mismatch = planMismatch ?? serverMismatch;
  const running = op?.phase === "starting" || op?.phase === "running" || (sending !== undefined && !op) || (op?.phase === "planning") || (op?.phase === "plan" && !mismatch);
  const ended = op?.phase === "done";
  const results = resultOf<{ results?: ProxmoxBulkResult[] }>(op?.view)?.results;
  const succeeded = ended && op?.view?.status === "succeeded";
  const shown = sentPlan ?? plan;

  const replan = () => {
    setSending(undefined);
    setOp(undefined);
    setTyped("");
    setTurn((value) => value + 1);
  };
  const close = () => {
    if (!running) onClose(sending !== undefined && !mismatch && op?.phase !== "refused");
  };
  const confirm = () => {
    setOp(undefined);
    setSending((value) => (value ?? 0) + 1);
  };
  const ready = count > 0 && (action === "start" || typed.trim() === String(count));

  const footer = running ? (
    <Button disabled>
      <LoaderCircle size={16} aria-hidden="true" className="spinner" />
      {t("op.runningLabel")}
    </Button>
  ) : mismatch ? (
    <>
      <Button onClick={close}>{t("op.close")}</Button>
      <Button variant="primary" onClick={replan}>
        <RefreshCw size={16} aria-hidden="true" />
        {t("pve.gr.replan")}
      </Button>
    </>
  ) : sending === undefined && plan && count ? (
    <>
      <Button onClick={close}>{t("op.cancel")}</Button>
      <Button variant={action === "start" ? "primary" : "danger"} disabled={!ready} onClick={confirm}>
        {action === "start" ? <Play size={16} aria-hidden="true" /> : <TriangleAlert size={16} aria-hidden="true" />}
        {t(`pve.gr.act.${action}`)}
      </Button>
    </>
  ) : (
    <Button variant="primary" onClick={close}>
      {t("op.close")}
    </Button>
  );

  const failure = preview.failed ? groupFailure(preview.failure, t) : undefined;
  const refusedMessage = op?.phase === "refused" ? op.planned?.result?.error?.message : undefined;

  return (
    <Dialog variant="wide" role={action === "start" ? "dialog" : "alertdialog"} title={title} onClose={close} footer={footer}>
      <div className="flex flex-col gap-4 wrap-anywhere">
        {sending !== undefined && plan ? <BulkSend key={sending} request={bulkRequest(connection, action, selector, choices, action === "start" ? undefined : typed.trim())} targets={targets} onState={setOp} /> : null}

        {!plan && preview.failed ? (
          <ErrorNote message={failure!.title} hint={failure!.hint} retryLabel={t("app.retry")} onRetry={preview.reload} />
        ) : !plan ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : mismatch ? (
          <GroupMismatch {...mismatch} />
        ) : sending === undefined ? (
          <>
            <BulkPlanBody plan={plan} />
            {count ? <BulkChoicesFields action={action} choices={choices} onChange={setChoices} /> : null}
            {count ? (
              <section className="flex flex-col gap-1">
                <h3 className="text-sm font-medium text-ink-2">{t("op.command")}</h3>
                <CopyCommand command={commandLine(system?.edition ?? "", shownCommand(bulkRequest(connection, action, selector, choices, action === "start" ? undefined : String(count))))} label={t("op.command")} />
              </section>
            ) : null}
            {count && action !== "start" ? <GroupTyped label={t("pve.gr.typeCount", { n: count })} value={typed} onChange={setTyped} /> : null}
          </>
        ) : op?.phase === "refused" ? (
          <div role="alert" className="rounded-lg border border-error-line bg-error-soft px-4 py-3">
            <p className="font-semibold text-error">{t("op.refused")}</p>
            {refusedMessage ? <p>{refusedMessage}</p> : null}
          </div>
        ) : op?.phase === "error" || op?.phase === "busy" ? (
          <ErrorNote message={t(op.phase === "busy" ? "op.busy" : "op.error")} hint={op.error?.message || undefined} retryLabel={t("app.retry")} onRetry={replan} />
        ) : ended && !succeeded && results?.length && shown ? (
          <>
            <BulkFailure plan={shown} results={results} />
            <p className="text-sm text-ink-2">{t("op.seeLogs")}</p>
          </>
        ) : ended && !succeeded ? (
          <div role="alert" data-result="error" className="flex flex-col gap-1 rounded-lg border border-error-line bg-error-soft px-4 py-3">
            <p className="font-semibold text-error">{t("pve.sg.failed")}</p>
            {op?.view?.result?.error?.message ? <p>{op.view.result.error.message}</p> : null}
          </div>
        ) : shown ? (
          <>
            {succeeded ? (
              <p role="status" data-result="ok" className={cn("rounded-lg border border-ok-line bg-ok-soft px-4 py-3 font-semibold text-ok")}>
                {t(shown.targets.length === 1 ? "pve.gr.doneOne" : "pve.gr.doneAll", { n: shown.targets.length })}
              </p>
            ) : null}
            <BulkProgress rows={guestStates(shown, op?.events ?? [], results)} />
          </>
        ) : null}
      </div>
    </Dialog>
  );
}
