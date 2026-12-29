/**
 * The three boards under the machine list (spec 0122, FR-004, FR-009,
 * AC-004, AC-005): "O que fazer agora", "Atividade recente" and "Como
 * funciona", on the whole width and useful even with one machine.
 *
 * "O que fazer agora" groups the next steps of the core, from the most
 * urgent, with three names and the count of the rest; its button opens the
 * page that resolves the group (the batch pages with the machines marked in
 * the history state) or the plan of a status read. With every machine in
 * order it says so and offers a new reading, so it is never empty.
 * "Atividade recente" reads the last five runs and fails alone, with its own
 * retry. "Como funciona" marks the four steps already done and answers the
 * common questions in details/summary.
 */
import { Check, CircleDashed, History, ListTodo, Route } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { StepIcon } from "../../components/machines/NextStepButton.tsx";
import { Button } from "../../components/ui/button.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineRun, ManagedMachine } from "../../lib/types.ts";
import { groupTarget, relativeTime, stepGroups, type StepGroup, type StepTarget } from "./model.ts";
import "./messages.ts";

export interface MachinesOverviewProps {
  machines: readonly ManagedMachine[];
  /** The last runs; undefined while they load. */
  runs?: readonly MachineRun[];
  runsFailed?: boolean;
  onRetryRuns?: () => void;
  /** Opens a page or the plan of a status read. */
  onTarget(target: StepTarget): void;
}

const SHOWN = 3;

function Board({ id, title, sub, icon, children, step, className }: { id: string; title: string; sub: string; icon: typeof Route; children: ReactNode; step: number; className?: string }) {
  return (
    <Panel aria-labelledby={id} style={enter(step)} className={cn("enter-rise flex min-w-0 flex-col", className)}>
      <PanelHeader id={id} title={title} icon={icon} />
      <p className="px-4 pt-1 text-sm text-ink-2">{sub}</p>
      <div className="flex flex-1 flex-col gap-3 p-4">{children}</div>
    </Panel>
  );
}

function Todo({ machines, onTarget }: Pick<MachinesOverviewProps, "machines" | "onTarget">) {
  const { t } = useI18n();
  const groups = stepGroups(machines);
  const count = (n: number) => t(n === 1 ? "mach.todo.count.one" : "mach.todo.count.many", { n });
  const label = (group: StepGroup) => {
    const n = group.names.length;
    if (n > 1 && group.id === "updates") return t("mach.todo.btn.updates", { n: count(n) });
    if (n > 1 && group.id === "tailscale") return t("mach.todo.btn.tailscale", { n: count(n) });
    if (n > 1 && (group.id === "never-read" || group.id === "unreachable")) return t("mach.todo.btn.status", { n: count(n) });
    return t("mach.todo.btn.open", { step: t(`mach.step.${group.id}`), name: group.names[0]! });
  };

  if (!groups.length) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-ok">
          <Check size={16} aria-hidden="true" />
          {t("mach.todo.allOk")}
        </p>
        <p className="text-sm leading-relaxed text-ink-2">{t("mach.todo.allOkBody")}</p>
        <Button type="button" variant="outline" onClick={() => onTarget({ kind: "status", names: machines.map((m) => m.name) })}>
          {t("mach.step.never-read")}
        </Button>
      </div>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-rule">
      {groups.map((group) => {
        const shown = group.names.slice(0, SHOWN);
        const rest = group.names.length - shown.length;
        return (
          <li key={group.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <div className="flex items-start gap-2">
              <StepIcon step={group} className="mt-0.5" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-sm font-semibold text-ink">
                  {t(`mach.todo.${group.id}`)} <span className="num font-normal text-ink-2">· {count(group.names.length)}</span>
                </p>
                <p className="text-sm text-ink-2">{t(`mach.todo.${group.id}.why`)}</p>
                <p className="truncate font-mono text-xs text-ink">
                  {shown.join(", ")}
                  {rest > 0 ? <span className="font-sans text-ink-2"> {t("mach.todo.more", { n: rest })}</span> : null}
                </p>
              </div>
            </div>
            <div className="pl-6">
              <Button type="button" variant="outline" className="h-8 px-2.5 text-xs" onClick={() => onTarget(groupTarget(group.id, group.names))}>
                {label(group)}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const RUN_TONE: Record<string, "ok" | "warn" | "error" | "off"> = { ok: "ok", failed: "error", refused: "warn", skipped: "off", cancelled: "off" };

function Recent({ runs, runsFailed, onRetryRuns }: Pick<MachinesOverviewProps, "runs" | "runsFailed" | "onRetryRuns">) {
  const { t, language } = useI18n();
  let body: ReactNode;
  if (runsFailed) body = <ErrorNote message={t("mach.recent.error")} retryLabel={t("app.retry")} onRetry={onRetryRuns} />;
  else if (!runs)
    body = (
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  else if (!runs.length)
    body = (
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-ink">{t("mach.recent.emptyTitle")}</p>
        <p className="text-sm text-ink-2">{t("mach.recent.emptyBody")}</p>
      </div>
    );
  else
    body = (
      <ul className="flex flex-col divide-y divide-rule">
        {runs.map((run) => (
          <li key={run.id} className="flex flex-col gap-1 py-2.5 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-xs font-medium text-ink">{run.machine}</span>
              <span className="text-xs text-ink-2">{t(`mach.runs.action.${run.action}`)}</span>
              <StatusBadge tone={RUN_TONE[run.state] ?? "off"}>{t(`mach.runs.state.${run.state}`)}</StatusBadge>
              <time dateTime={run.startedAt} className="ml-auto text-xs text-ink-2">
                {relativeTime(run.startedAt, language)}
              </time>
            </div>
            <p className="truncate text-sm text-ink-2" title={run.summary}>
              {run.summary}
            </p>
          </li>
        ))}
      </ul>
    );
  return (
    <>
      {body}
      <Link href="/machines/runs" className="mt-auto self-start text-sm font-medium text-ink underline decoration-rule underline-offset-2 hover:decoration-accent">
        {t("mach.recent.all")}
      </Link>
    </>
  );
}

const FAQ = ["secret", "identity", "home", "remove"] as const;

type StepState = "done" | "progress" | "todo";

function stepStatus(doneCount: number, total: number): { state: StepState; count?: string } {
  if (total > 0 && doneCount === total) return { state: "done" };
  if (doneCount > 0) return { state: "progress", count: `${doneCount}/${total}` };
  return { state: "todo" };
}

function How({ machines, runs }: Pick<MachinesOverviewProps, "machines" | "runs">) {
  const { t } = useI18n();
  const total = machines.length;
  const trusted = machines.filter((m) => Boolean(m.hostFingerprint)).length;
  const read = machines.filter((m) => Boolean(m.lastCheckedAt)).length;
  const trustStep = stepStatus(trusted, total);
  const readStep = stepStatus(read, total);
  const steps: ReadonlyArray<{ key: "add" | "trust" | "read" | "act"; state: StepState; done?: number }> = [
    { key: "add", state: total > 0 ? "done" : "todo" },
    { key: "trust", state: trustStep.state, done: trustStep.state === "progress" ? trusted : undefined },
    { key: "read", state: readStep.state, done: readStep.state === "progress" ? read : undefined },
    { key: "act", state: Boolean(runs?.length) ? "done" : "todo" },
  ];
  const stateLabel = (state: StepState) => (state === "done" ? t("mach.how.done") : state === "progress" ? t("mach.how.inProgress") : t("mach.how.todo"));
  return (
    <>
      <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-1">
        {steps.map(({ key, state, done }, index) => (
          <li key={key} data-step-state={state} className="flex gap-2.5">
            <span
              aria-hidden="true"
              className={cn(
                "num flex size-6 shrink-0 items-center justify-center rounded-full border text-xs",
                state === "done" ? "border-ok-line bg-ok-soft text-ok" : state === "progress" ? "border-warn-line bg-warn-soft text-warn" : "border-rule text-ink-2",
              )}
            >
              {state === "done" ? <Check size={13} /> : index + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold text-ink">
                <span>{t(`mach.how.${key}`)}</span>
                {done !== undefined ? <span className="num text-xs font-medium text-warn">{t("mach.how.count", { done, total })}</span> : null}
                <span className="sr-only">({stateLabel(state)})</span>
              </span>
              <span className="text-sm text-ink-2">{t(`mach.how.${key}.body`)}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-col border-t border-rule pt-3">
        <p className="pb-1 text-xs font-semibold tracking-wide text-ink-2 uppercase">{t("mach.how.faq")}</p>
        <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2 2xl:grid-cols-1">
          {FAQ.map((key) => (
            <details key={key} className="group border-b border-rule last:border-b-0">
              <summary className="cursor-pointer list-none py-2 text-sm font-medium text-ink marker:hidden hover:text-accent focus-visible:outline-2 focus-visible:outline-focus">{t(`mach.help.faq.${key}.q`)}</summary>
              <p className="pb-3 text-sm leading-relaxed text-ink-2">{t(`mach.help.faq.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}

export function MachinesOverview({ machines, runs, runsFailed, onRetryRuns, onTarget }: MachinesOverviewProps) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-1 items-stretch gap-gutter lg:grid-cols-2 2xl:grid-cols-3">
      <Board id="sv-mach-todo" title={t("mach.todo.title")} sub={t("mach.todo.sub")} icon={ListTodo} step={3}>
        <Todo machines={machines} onTarget={onTarget} />
      </Board>
      <Board id="sv-mach-recent" title={t("mach.recent.title")} sub={t("mach.recent.sub")} icon={History} step={4}>
        <Recent runs={runs} runsFailed={runsFailed} onRetryRuns={onRetryRuns} />
      </Board>
      <Board id="sv-mach-how" title={t("mach.how.title")} sub={t("mach.how.sub")} icon={CircleDashed} step={5} className="lg:col-span-2 2xl:col-span-1">
        <How machines={machines} runs={runs} />
      </Board>
    </div>
  );
}
