/**
 * Run of a backup job now (spec 0096, T033): the plan by node, the progress
 * and how each node ended. It is not the operation dialog of the other
 * actions because the plan and the outcome have one line per node, and the
 * lines have to stay on a run that fails in part. The states and the calls are
 * the same, by `useOperation`.
 */
import type { ReactNode } from "react";
import { CircleCheck, CircleX, LoaderCircle, Play, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation, type OperationState } from "../../components/operation/useOperation.ts";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Meter, Skeleton } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { ProxmoxBackupJob, ProxmoxGuest, ProxmoxJobRunPlan } from "../../lib/types.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, guestNames, jobRunPlan, jobRunRequest, jobRunResults, jobRunWarnings, retentionText, startedNodes } from "./model.ts";

interface JobRunDialogProps {
  connection: string;
  job: Pick<ProxmoxBackupJob, "id">;
  /** Guests of the server, which give the name to the ones that stay out. */
  guests: readonly Pick<ProxmoxGuest, "vmid" | "name">[];
  onClose(changed: boolean): void;
}

/** One node: its name, how it is and, under them, its machines and what it answered. */
function NodeLine({ node, badge, names, children }: { node: string; badge?: ReactNode; names: string; children?: ReactNode }) {
  return (
    <li className="flex flex-col gap-0.5 border-b border-rule px-3 py-2.5 last:border-b-0">
      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="font-medium">{node}</span>
        {badge}
      </span>
      <span className="text-sm text-ink-2">{names}</span>
      {children}
    </li>
  );
}

const NODES = "flex flex-col rounded-md border border-rule bg-raised";

export function JobRunDialog(props: JobRunDialogProps) {
  const op = useOperation(jobRunRequest(props.connection, props.job.id));
  return <JobRunView {...props} op={op} />;
}

/** The dialog at a given state of the operation; the stories give each one. */
export function JobRunView({ connection, job, guests, onClose, op }: JobRunDialogProps & { op: OperationState }) {
  const { t } = useI18n();
  const { system } = useApp();
  const command = commandLine(system?.edition ?? "", jobRunRequest(connection, job.id));
  const plan = jobRunPlan(op.planned);
  const results = jobRunResults(op.view);
  const working = op.phase === "starting" || op.phase === "running";
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";
  const close = () => {
    if (!working) onClose(op.phase === "done");
  };
  const nameOf = (vmid: number) => plan?.runs.flatMap((run) => run.guests).find((guest) => guest.vmid === vmid)?.name ?? guests.find((guest) => guest.vmid === vmid)?.name ?? null;
  const named = (vmids: readonly number[]) => guestNames(vmids.map((vmid) => ({ vmid, name: nameOf(vmid) })), t, 30);

  const footer =
    op.phase === "plan" ? (
      <>
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button variant="primary" onClick={() => op.confirm()}>
          <Play size={16} aria-hidden="true" />
          {t("op.confirm")}
        </Button>
      </>
    ) : working ? (
      <Button disabled>
        <LoaderCircle size={16} aria-hidden="true" className="spinner" />
        {t("op.runningLabel")}
      </Button>
    ) : op.phase === "planning" ? (
      <Button onClick={close}>{t("op.cancel")}</Button>
    ) : (
      <Button variant="primary" onClick={close}>
        {t("op.close")}
      </Button>
    );

  const failed = results.filter((run) => !run.ok);
  const only = results.length === 1 ? results[0]!.node : undefined;
  const headline = succeeded
    ? only
      ? t("pve.jr.doneOne", { node: only })
      : t("pve.jr.done")
    : failed.length
      ? only
        ? t("pve.jr.failedOne", { node: only })
        : t("pve.jr.failed", { n: failed.length, m: results.length })
      : op.view?.status === "cancelled"
        ? t("op.cancelled")
        : op.view?.status === "interrupted"
          ? t("op.interrupted")
          : t("op.failed", { code: op.view?.exit_code ?? op.view?.result?.error?.code ?? "?" });

  return (
    <Dialog variant="wide" title={t("pve.jr.title")} onClose={close} footer={footer}>
      <div className="flex flex-col gap-4 wrap-anywhere">
        <p className="text-sm text-ink-2">{job.id}</p>

        {op.phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : null}

        {op.phase === "plan" ? (
          <>
            {plan ? <PlanBody plan={plan} guests={guests} names={named} /> : <p>{t("op.noPreview")}</p>}
            <section className="flex flex-col gap-1">
              <h3 className="text-sm font-medium text-ink-2">{t("op.command")}</h3>
              <CopyCommand command={command} label={t("op.command")} />
            </section>
            <p className="text-sm text-ink-2">{t("op.untouched")}</p>
          </>
        ) : null}

        {working ? <Progress op={op} plan={plan} names={named} /> : null}

        {op.phase === "done" ? (
          <div role="status" data-result={succeeded ? "ok" : "error"} className="flex flex-col gap-3">
            <p className={cn("flex items-start gap-2 font-semibold", succeeded ? "text-ok" : "text-error")}>
              {succeeded ? <CircleCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" /> : <CircleX size={18} aria-hidden="true" className="mt-0.5 shrink-0" />}
              {headline}
            </p>
            {results.length ? (
              <ul aria-label={t("pve.jr.results")} className={NODES}>
                {results.map((run) => (
                  <NodeLine key={run.node} node={run.node} names={named(run.vmids)} badge={<StatusBadge tone={run.ok ? "ok" : "error"}>{t(run.ok ? "op.step.ok" : "op.step.fail")}</StatusBadge>}>
                    <span className={cn("text-sm", !run.ok && "text-error")}>{run.ok ? t("pve.r.task", { status: run.message }) : run.message}</span>
                    {run.upid ? <span className="font-mono text-xs text-ink-2">{run.upid}</span> : null}
                  </NodeLine>
                ))}
              </ul>
            ) : op.view?.result?.error?.message ? (
              <p>{op.view.result.error.message}</p>
            ) : null}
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

type Names = (vmids: readonly number[]) => string;

/** What will run: the warnings, the machines of each node and how their backup is made. */
function PlanBody({ plan, guests, names }: { plan: ProxmoxJobRunPlan; guests: JobRunDialogProps["guests"]; names: Names }) {
  const { t } = useI18n();
  const known = (group: string, values: readonly string[], value: string | null) => (value && values.includes(value) ? t(`${group}.${value}`) : value);
  const options = Object.entries(plan.options).map(([name, value]) => `${name}=${Array.isArray(value) ? value.join(" ") : value}`);
  return (
    <>
      {jobRunWarnings(plan, guests, t).map((warning) => (
        <Alert key={warning} variant="warning" role="note">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      ))}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t("pve.jr.byNode")}</h3>
        <ul aria-label={t("pve.jr.byNode")} className={NODES}>
          {plan.runs.map((run) => (
            <NodeLine key={run.node} node={run.node} names={names(run.vmids)} />
          ))}
        </ul>
        {plan.runs.length > 1 ? <p className="text-sm text-ink-2">{t("pve.jr.oneByOne")}</p> : null}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t("pve.jr.with")}</h3>
        <Facts
          rows={[
            [t("pve.storage"), plan.storage ?? t("pve.jr.storageDefault")],
            [t("pve.bk.mode"), known("pve.bk.mode", BACKUP_MODES, plan.mode)],
            [t("pve.bk.compress"), known("pve.bk.compress", BACKUP_COMPRESSIONS, plan.compress)],
            [t("pve.jb.retention"), retentionText(plan.retention, t)],
            ...(plan.notesTemplate ? [[t("pve.jb.notes"), plan.notesTemplate] as const] : []),
            ...(options.length
              ? [
                  [
                    t("pve.jr.options"),
                    <ul className="flex flex-col font-mono">
                      {options.map((option) => (
                        <li key={option}>{option}</li>
                      ))}
                    </ul>,
                  ] as const,
                ]
              : []),
          ]}
        />
      </section>
    </>
  );
}

/** The nodes while the job runs: they go one after the other, so the last one with a task is the one in progress. */
function Progress({ op, plan, names }: { op: OperationState; plan: ProxmoxJobRunPlan | undefined; names: Names }) {
  const { t } = useI18n();
  const nodes = plan?.runs.map((run) => run.node) ?? [];
  const current = nodes.indexOf(startedNodes(op.events, nodes).at(-1) ?? "");
  const ended = Math.max(0, current);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-ink-2">
        <span role="status" className="flex items-center gap-2 font-medium text-ink">
          <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
          {t("op.running")}
        </span>
        <span className="num flex items-center gap-3">
          {nodes.length ? <span>{t("pve.jr.nodesOf", { n: ended, m: nodes.length })}</span> : null}
          <span>{t("op.seconds", { s: op.seconds })}</span>
        </span>
      </div>
      <Meter value={nodes.length ? (ended / nodes.length) * 100 : 0} label={t("op.progress")} className="h-2" />
      {plan ? (
        <ul aria-label={t("pve.jr.byNode")} aria-live="polite" className={NODES}>
          {plan.runs.map((run, index) => (
            <NodeLine
              key={run.node}
              node={run.node}
              names={names(run.vmids)}
              badge={
                <span className={cn("flex items-center gap-1.5 text-sm", index === current ? "font-medium" : "text-ink-2")}>
                  {index === current ? <LoaderCircle size={14} aria-hidden="true" className="spinner" /> : null}
                  {/* How a node ended is only known at the end of the run. */}
                  {t(index === current ? "op.step.start" : index < current ? "pve.jr.ended" : "pve.jr.waiting")}
                </span>
              }
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
