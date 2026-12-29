/**
 * The check of a project with ansible-lint (spec 0113). It starts only by the
 * button, reads the files and changes none; what it finds comes by file. The
 * correction chooses the rules, shows the difference and only then writes.
 */
import { useEffect, useRef, useState } from "react";
import { Download, ListChecks, LoaderCircle, PackageX, ShieldCheck, Sparkles, WandSparkles } from "lucide-react";
import { Link } from "wouter";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleFileChange, AnsibleLintFinding, AnsibleLintReport, AnsibleLintResult, AnsibleLintSeverity } from "../../lib/types.ts";
import { Meta } from "../proxmox/Meta.tsx";
import { installOf, refusalOf, refusalText, resultData, type Refusal, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { OutLink, TEXT_LINK } from "./docs.tsx";
import { FormDialog } from "./form.tsx";
import { Notes } from "./Notes.tsx";
import { Section } from "./parts.tsx";
import { tabHref } from "./routes.ts";

const TONES: Record<AnsibleLintSeverity, Tone> = { error: "error", warning: "warn", note: "off" };
/** The rule without its variant: `name[missing]` is of `name`. */
const ruleOf = (finding: AnsibleLintFinding) => finding.rule.replace(/\[.*$/, "");

export function LintTab({ target, initial }: { target: Target; /** A result to start from, for the stories. */ initial?: AnsibleLintResult }) {
  const { t } = useI18n();
  const { project } = target;
  const [report, setReport] = useState(initial);
  const [turn, setTurn] = useState(0);
  const [running, setRunning] = useState(false);
  const [refusal, setRefusal] = useState<Refusal>();
  const [fixing, setFixing] = useState(false);
  const id = "sv-ans-lint";
  const start = () => {
    setRefusal(undefined);
    setTurn((value) => value + 1);
    setRunning(true);
  };
  const install = installOf(refusal);
  const totals = report?.totals;
  return (
    <>
      <Panel aria-labelledby={id} className="h-auto">
        <PanelHeader id={id} title={t("ans.lt.title", { name: project })} icon={ListChecks}>
          <div className="flex flex-wrap gap-2">
            {totals?.fixable && !running ? (
              <Button onClick={() => setFixing(true)}>
                <WandSparkles size={16} aria-hidden="true" />
                {t("ans.lt.fix")}
              </Button>
            ) : null}
            <Button variant={report ? "outline" : "primary"} busy={running} disabled={running} onClick={start}>
              {running ? null : <ListChecks size={16} aria-hidden="true" />}
              {t(report ? "ans.lt.again" : "ans.lt.run")}
            </Button>
          </div>
        </PanelHeader>
        <div className="flex flex-col gap-3 p-4 pt-2">
          <p className="measure text-sm text-ink-2">{t("ans.lt.intro")}</p>
          {running ? (
            <LintRun
              key={turn}
              project={project}
              onEnd={(result, failure) => {
                setRunning(false);
                if (result) setReport(result);
                setRefusal(failure);
              }}
            />
          ) : null}
        </div>
      </Panel>
      {running ? null : install ? (
        <EmptyNote
          icon={PackageX}
          title={t("ans.lt.missing")}
          className="max-w-none"
          body={
            <div className="flex flex-col gap-2">
              <p>{t("ans.lt.missingBody")}</p>
              <CopyCommand command={install} />
            </div>
          }
          action={
            <Button asChild className="pointer-coarse:min-h-11 pointer-coarse:min-w-11">
              <Link href="/inventory/ansible-lint">{t("ans.lt.inventory")}</Link>
            </Button>
          }
        />
      ) : refusal ? (
        <ErrorNote message={t(refusal.code === "locked" ? "ans.lt.busy" : "ans.lt.error")} hint={refusal.message && refusal.code !== "locked" ? refusalText(refusal, t).title : undefined} retryLabel={t("app.retry")} onRetry={start} />
      ) : null}
      {report && totals && !running && !refusal ? (
        <>
          <SummaryStrip
            label={t("ans.lt.summary")}
            figures={[
              { label: t("ans.lt.errors"), value: totals.error, tone: totals.error ? "error" : undefined },
              { label: t("ans.lt.warningsCount"), value: totals.warning, tone: totals.warning ? "warn" : undefined },
              { label: t("ans.lt.notes"), value: totals.note },
              { label: t("ans.lt.fixable"), value: totals.fixable },
              { label: t("ans.lt.profile"), value: report.profile.name ?? t("ans.lt.profile.all"), detail: report.profile.file ?? (report.profile.source === "default" ? t("ans.lt.profile.default") : undefined) },
            ]}
          />
          <Notes label={t("ans.lt.warnings")} items={report.warnings} />
          {totals.total === 0 ? (
            <EmptyNote icon={ShieldCheck} title={t("ans.lt.clean", { name: project })} body={t("ans.lt.cleanBody")} className="max-w-none" />
          ) : (
            report.files.map(({ file, findings }) => <LintFile key={file} target={target} file={file} findings={findings} />)
          )}
        </>
      ) : null}
      {fixing && report ? (
        <LintFixDialog
          project={project}
          report={report}
          onClose={(left) => {
            setFixing(false);
            // What stays was already checked by the correction, so the check does not run again.
            if (left) setReport({ ...report, ...left, ok: left.totals.error + left.totals.warning === 0 });
          }}
        />
      ) : null}
    </>
  );
}

/** The check going on. It only reads, so there is nothing to confirm: it starts by itself. */
function LintRun({ project, onEnd }: { project: string; onEnd(result: AnsibleLintResult | undefined, refusal: Refusal | undefined): void }) {
  const { t } = useI18n();
  const op = useOperation({ command: ["ansible", "lint", "run"], options: { project } });
  const asked = useRef<string>(undefined);
  const plan = op.phase === "plan" ? op.planned?.id : undefined;
  useEffect(() => {
    if (!plan || asked.current === plan) return;
    asked.current = plan;
    op.confirm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);
  const { phase } = op;
  useEffect(() => {
    if (phase === "busy") onEnd(undefined, { code: "locked" });
    else if (phase === "error") onEnd(undefined, refusalOf(op.error));
    else if (phase === "refused") onEnd(undefined, refusalOf(op.planned?.result?.error));
    else if (phase === "done") {
      const data = resultData(op.view);
      if (op.view?.status === "succeeded" && data?.totals) onEnd(data as unknown as AnsibleLintResult, undefined);
      else onEnd(undefined, refusalOf(op.view?.result?.error ?? {}));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
        <LoaderCircle size={16} aria-hidden="true" className="spinner" />
        {t("ans.lt.running")}
        {op.seconds ? <span aria-hidden="true" className="num font-normal text-ink-2">{t("op.seconds", { s: op.seconds })}</span> : null}
      </p>
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

function LintFile({ target, file, findings }: { target: Target; file: string; findings: readonly AnsibleLintFinding[] }) {
  const { t } = useI18n();
  const id = `sv-ans-lint-${file.replace(/[^\w-]/g, "-")}`;
  return (
    <Panel aria-labelledby={id} className="h-auto min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pt-4 pb-3">
        <h2 id={id} className="min-w-0 font-mono text-code font-semibold wrap-anywhere">{file}</h2>
        <span className="num text-sm text-ink-2">{findings.length === 1 ? t("ans.lt.countOne") : t("ans.lt.countMany", { n: findings.length })}</span>
      </div>
      <ul className="flex flex-col border-t border-rule">
        {findings.map((finding, index) => (
          <li key={index} className="grid grid-cols-1 gap-x-4 gap-y-1.5 border-b border-rule px-4 py-3 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
            <Meta className="num text-sm text-ink-2" items={[finding.line !== null && t("ans.lt.line", { line: finding.line }), finding.column !== null && t("ans.lt.column", { column: finding.column })]} />
            <div className="flex min-w-0 flex-col items-start gap-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <StatusBadge tone={TONES[finding.severity]}>{t(`ans.lt.sev.${finding.severity}`)}</StatusBadge>
                {finding.url ? <OutLink href={finding.url} className="font-mono text-code">{finding.rule}</OutLink> : <span className="font-mono text-code">{finding.rule}</span>}
              </div>
              <p lang="en" className="measure wrap-anywhere">{finding.text}</p>
              {finding.fixable ? (
                <p className="flex items-center gap-1.5 text-sm text-ink-2">
                  <Sparkles size={14} aria-hidden="true" />
                  {t("ans.lt.canFix")}
                </p>
              ) : null}
              {finding.missingCollection ? (
                <Link href={tabHref(target, "galaxy")} className={`${TEXT_LINK} inline-flex items-center gap-1.5 text-sm pointer-coarse:min-h-11`}>
                  <Download size={14} aria-hidden="true" />
                  {t("ans.lt.installCollection", { name: finding.missingCollection })}
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The rules of the correction, its plan and its end. */
export function LintFixDialog({ project, report, onClose }: { project: string; report: AnsibleLintReport; onClose(left?: AnsibleLintReport): void }) {
  const { t } = useI18n();
  const counts = new Map<string, number>();
  for (const { findings } of report.files) for (const finding of findings) if (finding.fixable) counts.set(ruleOf(finding), (counts.get(ruleOf(finding)) ?? 0) + 1);
  const rules = [...counts.keys()].sort();
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [planning, setPlanning] = useState(false);
  const chosen = rules.filter((rule) => !off.has(rule));
  const title = t("ans.lt.fixOf", { name: project });
  if (!planning) {
    return (
      <FormDialog title={title} ready={chosen.length > 0} onSubmit={() => setPlanning(true)} onClose={() => onClose()}>
        <p className="text-ink-2">{t("ans.lt.fixIntro")}</p>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-sm font-medium">{t("ans.lt.rules")}</legend>
          {rules.map((rule) => (
            <SwitchRow
              key={rule}
              label={rule}
              help={counts.get(rule) === 1 ? t("ans.lt.countOne") : t("ans.lt.countMany", { n: counts.get(rule)! })}
              checked={!off.has(rule)}
              onCheckedChange={(on) =>
                setOff((current) => {
                  const next = new Set(current);
                  if (on) next.delete(rule);
                  else next.add(rule);
                  return next;
                })
              }
            />
          ))}
        </fieldset>
        <p className="text-sm text-ink-2">{t("ans.lt.fixYaml")}</p>
      </FormDialog>
    );
  }
  return (
    <AnsibleOperation
      ask={{
        title,
        request: { command: ["ansible", "lint", "fix"], options: { project, ...(off.size ? { rule: chosen.join("\n") } : {}) } },
        confirmLabel: t("ans.lt.fix"),
        files: (data) => data?.changes as AnsibleFileChange[] | undefined,
        nothing: (data) => (data?.unchanged === true ? t("ans.lt.fixNothing") : undefined),
        body: (data) => {
          const leftOut = (data?.leftOut as Array<{ file: string; reason: string }> | undefined) ?? [];
          const remaining = (data?.remaining as AnsibleLintReport | undefined)?.totals.total ?? 0;
          return (
            <>
              <p className="font-medium">{remaining === 0 ? t("ans.lt.remainNone") : remaining === 1 ? t("ans.lt.remainOne") : t("ans.lt.remainMany", { n: remaining })}</p>
              {leftOut.length ? (
                <Section title={t("ans.lt.leftOut")}>
                  <ul className="flex flex-col gap-1">
                    {leftOut.map(({ file, reason }) => (
                      <li key={file} className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-mono text-code wrap-anywhere">{file}</span>
                        <span className="text-sm text-ink-2">{t(`ans.lt.leftOut.${reason}`)}</span>
                      </li>
                    ))}
                  </ul>
                </Section>
              ) : null}
              <Notes label={t("ans.lt.warnings")} items={(data?.warnings as string[] | undefined) ?? []} />
            </>
          );
        },
        done: t("ans.lt.fixed"),
        result: (data) => {
          const written = (data?.written as string[] | undefined) ?? [];
          return written.length ? <Meta className="font-mono text-code" items={written} /> : null;
        },
      }}
      onBack={() => setPlanning(false)}
      onClose={(changed, view) => onClose(changed && view?.status === "succeeded" ? (resultData(view)?.remaining as AnsibleLintReport | undefined) : undefined)}
    />
  );
}
