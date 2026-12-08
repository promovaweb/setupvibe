/**
 * Doctor of the web (spec 0034, US-003): the findings of `doctor` in three
 * groups (problems, warnings, in order), each with its count. A finding shows
 * its text, the command that fixes it, to copy, and the word "safe" when
 * `doctor --fix` applies it by itself. "Apply safe fixes" runs
 * `doctor --fix` through the operation dialog and reads the findings again;
 * "Check again" only reads.
 *
 * Keys, as in the TUI: `f` applies the safe fixes and `u` checks again.
 */
import { useEffect, useId, useState } from "react";
import { CircleAlert, CircleCheck, CircleX, ClipboardCheck, RefreshCw, Wrench, type LucideIcon } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { Finding } from "../../lib/types.ts";

const GROUPS: ReadonlyArray<{ level: Finding["level"]; title: string; tone: Tone; word: string; icon: LucideIcon }> = [
  { level: "fail", title: "doctor.problems", tone: "error", word: "doctor.w.fail", icon: CircleX },
  { level: "warn", title: "doctor.warnings", tone: "warn", word: "doctor.w.warn", icon: CircleAlert },
  { level: "ok", title: "doctor.ok", tone: "ok", word: "doctor.w.ok", icon: CircleCheck },
];

/** The text of a finding in the chosen language, or the one the command wrote. */
function useFindingText() {
  const { t } = useI18n();
  return (finding: Finding, part: "text" | "fix") => {
    const base = finding.id.replace(/-\d+$/, "");
    for (const key of part === "fix" ? [`finding.${finding.id}.fix`, `finding.${base}.fix`] : [`finding.${finding.id}.${finding.level}`, `finding.${base}.${finding.level}`]) {
      const translated = t(key, finding.params);
      if (translated !== key) return translated;
    }
    return part === "fix" ? (finding.fix ?? "") : finding.text;
  };
}

/**
 * How to fix a finding, as the TUI shows it: a translated hint is prose and
 * reads as text; a fix without translation is the command itself, to copy.
 */
function FixHint({ finding, hint }: { finding: Finding; hint: string }) {
  const { t } = useI18n();
  if (hint && hint !== finding.fix) return <p className="text-sm break-words text-ink-2">{hint}</p>;
  return <CopyCommand command={finding.fix ?? ""} label={t("doctor.fix")} />;
}

export function DoctorPage() {
  const { t } = useI18n();
  const data = useResource(api.doctor, []);
  const [ask, setAsk] = useState<OperationAsk>();
  const summaryId = useId();
  const text = useFindingText();
  const findings = data.data?.findings ?? [];
  const safe = findings.filter((finding) => finding.safe && finding.level !== "ok").length;
  const fix = () => setAsk({ title: t("doctor.applySafe"), request: { command: ["doctor"], options: { fix: true } }, expected: { 3: t("doctor.remain") } });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "f" && safe) fix();
      else if (event.key === "u") data.reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <PageHeader
        title={t("tab.doctor")}
        description={t("sub.doctor")}
        actions={
          <>
            <Button onClick={data.reload} busy={data.loading && !!data.data}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("doctor.again")}
            </Button>
            <Button variant="primary" disabled={!safe} onClick={fix}>
              <Wrench size={16} aria-hidden="true" />
              {t("doctor.applySafe")}
            </Button>
          </>
        }
      />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!data.data}
        skeleton={
          <div className="flex flex-col gap-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        }
        error={t("doctor.error")}
        onRetry={data.reload}
      >
        <div data-layout="fluid" className="gap-5 *:mb-5 *:break-inside-avoid xl:columns-2 3xl:columns-3">
          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise">
            <PanelHeader id={summaryId} title={t("doctor.summary")} icon={ClipboardCheck} />
            <div className="grid gap-x-8 gap-y-3 p-4 xl:grid-cols-2 xl:items-center">
              {/* How the findings below split by level: a count of the same rows. */}
              <Distribution label={t("doctor.summary")} parts={GROUPS.map((group) => ({ key: group.level, label: t(group.word), value: findings.filter((finding) => finding.level === group.level).length, tone: group.tone }))} />
              <p className="measure text-sm text-ink-2">{t("doctor.safeNote")}</p>
            </div>
          </Panel>
          {GROUPS.map((group, index) => {
            const entries = findings.filter((finding) => finding.level === group.level);
            const title = `${t(group.title)} (${entries.length})`;
            const id = `sv-doctor-${group.level}`;
            return (
              <Panel key={group.level} aria-labelledby={id} style={enter(2 + index)} className="enter-rise">
                <PanelHeader id={id} title={title} icon={group.icon} />
                {entries.length ? (
                  <ul className="flex flex-col">
                    {entries.map((finding) => (
                      <li key={finding.id} className="flex flex-col gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                        <span className="flex flex-wrap items-start gap-x-3 gap-y-1">
                          <StatusBadge tone={group.tone} className="mt-0.5">
                            {t(group.word)}
                          </StatusBadge>
                          <span className="min-w-0 flex-1 basis-48 break-words">{text(finding, "text")}</span>
                          {finding.safe && finding.level !== "ok" ? <span className="rounded-sm border border-ok/25 bg-ok-soft px-1.5 py-0.5 text-xs font-medium text-ok">{t("doctor.safe")}</span> : null}
                        </span>
                        {finding.fix && finding.level !== "ok" ? <FixHint finding={finding} hint={text(finding, "fix")} /> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-2 p-4 text-sm text-ink-2">
                    <CircleCheck size={15} aria-hidden="true" className={group.level === "ok" ? "text-muted" : "text-ok"} />
                    {t(`doctor.none.${group.level}`)}
                  </p>
                )}
              </Panel>
            );
          })}
        </div>
      </RegionState>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
