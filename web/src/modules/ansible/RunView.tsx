/**
 * The body of a run (spec 0110, T036): the task of now and the totals while
 * it goes on, how it ended after that, each machine with the ones that failed
 * first, and what happened task by task with the differences. It only draws.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Ban, ChevronDown, CircleAlert, FileClock, Hourglass, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { AnsibleEvent, AnsibleHostResult, AnsibleHostSummary, AnsibleRunSummary } from "../../lib/types.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { FileDifference } from "./parts.tsx";
import { runHref } from "./routes.ts";
import { HostBadge } from "./RunBadges.tsx";
import { actorName, countStates, diffsOf, failedHosts, HOST_ORDER, HOST_TONES, hostsOf, inOrder, lasted, stateOf, stepsOf, type TaskStep } from "./runs.ts";
import { Outcome } from "./WriteDialog.tsx";

interface RunViewProps {
  run: AnsibleRunSummary;
  events: readonly AnsibleEvent[];
  cancelling?: boolean;
  stale?: boolean;
  /** What the service said about a cancel that did not work. */
  cancelError?: string;
}

export function RunView({ run, events, cancelling, stale, cancelError }: RunViewProps) {
  const { t, language } = useI18n();
  const running = run.status === "running";
  const steps = useMemo(() => stepsOf(events), [events]);
  // While it goes on the events are ahead of the totals of the history.
  const hosts = useMemo(() => {
    const counted = running ? hostsOf(events) : run.hosts;
    return Object.keys(counted).length ? counted : run.hosts;
  }, [running, events, run.hosts]);
  const simulated = run.kind === "simulate";
  return (
    <>
      {cancelError !== undefined ? (
        <Outcome tone="error" role="alert" title={t("ans.l.cancelError")}>
          {cancelError ? <p className="text-sm">{cancelError}</p> : null}
        </Outcome>
      ) : null}
      {stale ? (
        <Alert variant="warning" role="status">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{t("ans.l.stale")}</AlertDescription>
        </Alert>
      ) : null}
      {running ? <Progress run={run} steps={steps} hosts={hosts} cancelling={cancelling} /> : <End run={run} hosts={hosts} />}
      <Panel aria-labelledby="sv-ans-run-hosts" style={enter(2)} className="enter-rise h-auto">
        <PanelHeader id="sv-ans-run-hosts" title={t("ans.p.hosts")} icon={conceptIcon("host")} />
        {Object.keys(hosts).length ? (
          <ul aria-label={t("ans.l.result")} className="flex flex-col px-4 pt-2 pb-3">
            {inOrder(hosts).map(([name, host]) => (
              <HostLine key={name} name={name} host={host} simulated={simulated} />
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-ink-2">{t(running ? "ans.l.noHosts" : "ans.l.noHostsEnd")}</p>
        )}
      </Panel>
      <Panel aria-labelledby="sv-ans-run-events" style={enter(3)} className="enter-rise h-auto">
        <PanelHeader id="sv-ans-run-events" title={t("ans.l.events")} icon={FileClock} />
        <div className="flex flex-col px-4 pt-2 pb-3">
          {run.eventsTruncated ? (
            <Alert variant="warning" role="note" className="my-2">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{t("ans.l.truncated")}</AlertDescription>
            </Alert>
          ) : null}
          {steps.length ? steps.map((step) => <Step key={step.number} step={step} open={run.kind === "adhoc"} simulated={simulated} />) : <p className="py-2 text-sm text-ink-2">{t("ans.l.noEvents")}</p>}
        </div>
      </Panel>
      <Panel aria-labelledby="sv-ans-run-facts" style={enter(4)} className="enter-rise h-auto">
        <PanelHeader id="sv-ans-run-facts" title={t("ans.l.details")} icon={conceptIcon("details")} />
        <div className="p-4">
          <Facts columns rows={[["ID", <span className="font-mono text-code wrap-anywhere">{run.id}</span>], [t("ans.hi.started"), <span className="num">{dateTime(run.startedAt, language)}</span>], [t("ans.hi.actor"), actorName(run.actor, t)], ...askedWith(run, t), ...(run.parentRunId ? ([[t("ans.l.repeats"), <Link href={runHref(run, run.parentRunId)} className="text-ink underline decoration-rule underline-offset-2 hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{t("ans.l.previous")}</Link>]] as const) : [])]} />
        </div>
      </Panel>
    </>
  );
}

/** What the run was asked with, only what was filled in. */
function askedWith(run: AnsibleRunSummary, t: ReturnType<typeof useI18n>["t"]): Array<readonly [string, ReactNode]> {
  const { limit, tags, skipTags, vars, startAt, pattern, args } = run.options as { limit?: string; tags?: string[]; skipTags?: string[]; vars?: Record<string, string>; startAt?: string; pattern?: string; args?: string };
  const rows: Array<readonly [string, string | undefined]> = [
    [t("ans.r.where"), pattern],
    [t("ans.r.args"), args],
    [t("ans.r.limit"), limit],
    [t("ans.r.tags"), tags?.join(", ")],
    [t("ans.r.skipTags"), skipTags?.join(", ")],
    [t("ans.r.vars"), Object.entries(vars ?? {}).map(([name, value]) => `${name}=${value}`).join(", ")],
    [t("ans.r.startAt"), startAt],
  ];
  return rows.filter(([, value]) => value).map(([label, value]) => [label, <span className="font-mono text-code wrap-anywhere">{value}</span>] as const);
}

/** Machines in each state; a state with none stays out. */
function useFigures(hosts: Record<string, AnsibleHostSummary>, simulated: boolean) {
  const { t } = useI18n();
  const count = countStates(hosts);
  return HOST_ORDER.filter((status) => count[status]).map((status) => ({ label: t(simulated && status === "changed" ? "ans.h.wouldChange" : `ans.h.${status}`), value: count[status], tone: HOST_TONES[status] }));
}

function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** The task of now, big, and how many machines are in each state. Only the task is announced: a line for each machine would never stop talking. */
function Progress({ run, steps, hosts, cancelling }: { run: AnsibleRunSummary; steps: readonly TaskStep[]; hosts: Record<string, AnsibleHostSummary>; cancelling?: boolean }) {
  const { t } = useI18n();
  const now = useNow();
  const step = steps.at(-1);
  const figures = useFigures(hosts, run.kind === "simulate");
  return (
    <Panel aria-label={t("ans.l.progress")} style={enter(1)} className="enter-rise flex h-auto flex-col gap-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm text-ink-2">{step ? t("ans.l.task", { n: step.number }) : t("ans.l.now")}</p>
          <p className="font-display text-xl leading-tight font-bold wrap-anywhere">{step ? step.task : t("ans.l.preparing")}</p>
          {step?.play ? <p className="text-sm wrap-anywhere text-ink-2">{step.play}</p> : null}
        </div>
        <p className="num text-sm text-ink-2">{t("ans.l.elapsed", { time: lasted(run, now) })}</p>
        <p role="status" className="sr-only">
          {step ? t("ans.l.announce", { n: step.number, name: step.task }) : ""}
        </p>
      </div>
      {cancelling ? (
        <p className="flex items-start gap-2 text-sm">
          <Hourglass size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-2" />
          {t("ans.l.stopping")}
        </p>
      ) : null}
      {figures.length ? (
        <dl className="flex flex-wrap gap-x-8 gap-y-2 border-t border-rule pt-3">
          {figures.map((figure) => (
            <div key={figure.label} className="flex min-w-20 flex-col">
              <dt className="text-xs text-ink-2">{figure.label}</dt>
              <dd className="num text-figure leading-tight font-semibold">{figure.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </Panel>
  );
}

/** How it ended, in one sentence, and what that means. */
function End({ run, hosts }: { run: AnsibleRunSummary; hosts: Record<string, AnsibleHostSummary> }) {
  const { t } = useI18n();
  const state = stateOf({ status: run.status, hosts });
  const total = Object.keys(hosts).length;
  const good = total - failedHosts(hosts).length;
  const changed = Object.values(hosts).filter((host) => host.changed > 0).length;
  const figures = useFigures(hosts, run.kind === "simulate");
  const [title, body, tone]: [string, string, "ok" | "warn" | "error"] =
    state === "succeeded"
      ? [t(run.kind === "simulate" ? "ans.l.simulated" : "ans.l.done"), t(run.kind === "simulate" ? "ans.l.simulatedBody" : "ans.l.doneBody", { n: changed }), "ok"]
      : state === "partial"
        ? [good === 1 ? t("ans.l.partialOne", { total }) : t("ans.l.partial", { n: good, total }), t("ans.l.partialBody"), "warn"]
        : state === "failed"
          ? [t(total ? "ans.l.allFailed" : "ans.l.noStart"), t(total ? "ans.l.partialBody" : "ans.l.noStartBody"), "error"]
          : [t(`ans.l.${state}`), t(`ans.l.${state}Body`), state === "timed_out" ? "error" : "warn"];
  return (
    <div style={enter(1)} className="enter-rise flex flex-col gap-gutter">
      <Outcome tone={tone} role="status" title={title}>
        <p className="measure text-sm">{body}</p>
      </Outcome>
      <SummaryStrip label={t("ans.l.result")} figures={[...figures, { label: t("ans.hi.duration"), value: lasted(run) }]} />
    </div>
  );
}

function HostLine({ name, host, simulated }: { name: string; host: AnsibleHostSummary; simulated: boolean }) {
  const { t } = useI18n();
  const failed = host.failed + host.unreachable;
  return (
    <li className="flex flex-col gap-1 border-b border-rule py-2.5 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="min-w-32 font-mono text-code font-medium wrap-anywhere">{name}</span>
        <HostBadge status={host.status} simulated={simulated} />
        <Meta className="num text-sm text-ink-2 sm:ml-auto" items={[t("ans.l.counts", { ok: host.ok }), host.changed > 0 && t("ans.l.countsChanged", { n: host.changed }), host.skipped > 0 && t("ans.l.countsSkipped", { n: host.skipped }), failed > 0 && t("ans.l.countsFailed", { n: failed })]} />
      </div>
      {host.failedTask ? <p className="text-sm">{t("ans.l.stoppedAt", { task: host.failedTask })}</p> : null}
      {host.message ? <p className="font-mono text-xs wrap-anywhere whitespace-pre-wrap text-ink-2">{host.message}</p> : null}
    </li>
  );
}

const told = (result: AnsibleHostResult) => diffsOf(result).length > 0 || result.status === "failed" || result.status === "unreachable";
/** One task: closed when every machine only said it was right. */
function Step({ step, open, simulated }: { step: TaskStep; open: boolean; simulated: boolean }) {
  const { t } = useI18n();
  const count = HOST_ORDER.map((status) => [status, step.results.filter((result) => result.status === status).length] as const).filter(([, n]) => n > 0);
  return (
    <details className="group border-b border-rule last:border-b-0" open={open || step.results.some(told) || undefined}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-sm py-1.5 hover:bg-well focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
        <span className="num w-6 shrink-0 text-right text-sm text-ink-2">{step.number}</span>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <span className="min-w-0 wrap-anywhere">{step.task}</span>
          <Meta className="num text-sm text-ink-2" items={count.map(([status, n]) => <span className={HOST_TONES[status] === "error" ? "text-error" : undefined}>{`${t(simulated && status === "changed" ? "ans.h.wouldChange" : `ans.h.${status}`)}: ${n}`}</span>)} />
        </span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-ink-2 transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
      </summary>
      <ul className="flex flex-col gap-3 pt-1 pb-3 sm:pl-9">
        {[...step.results].sort((a, b) => HOST_ORDER.indexOf(a.status) - HOST_ORDER.indexOf(b.status) || a.host.localeCompare(b.host)).map((result, index) => (
          <StepResult key={`${result.host}-${index}`} result={result} simulated={simulated} />
        ))}
      </ul>
    </details>
  );
}

function StepResult({ result, simulated }: { result: AnsibleHostResult; simulated: boolean }) {
  const { t } = useI18n();
  const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
  return (
    <li className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-code">{result.host}</span>
        <HostBadge status={result.status} simulated={simulated} />
        {result.ignored ? (
          <span className="flex items-center gap-1 text-sm text-ink-2">
            <CircleAlert size={14} aria-hidden="true" />
            {t("ans.l.ignored")}
          </span>
        ) : null}
      </div>
      {result.noLog ? (
        <p className="flex items-center gap-1.5 text-sm text-ink-2">
          <Ban size={14} aria-hidden="true" />
          {t("ans.l.hidden")}
        </p>
      ) : null}
      {result.message ? <p className="font-mono text-xs wrap-anywhere whitespace-pre-wrap text-ink-2">{result.message}</p> : null}
      {output ? (
        <pre role="region" aria-label={t("ans.l.output", { host: result.host })} tabIndex={0} className="max-h-56 overflow-auto rounded-md border border-rule bg-paper px-3 py-2 font-mono text-xs leading-5 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          {output}
        </pre>
      ) : null}
      {diffsOf(result).map((file, index) => (
        <FileDifference key={`${file.path}-${index}`} file={file} />
      ))}
    </li>
  );
}
