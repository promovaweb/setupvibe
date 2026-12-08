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
import { Check, ChevronDown, CircleAlert, CircleCheck, CircleX, ClipboardCheck, RefreshCw, Wrench, type LucideIcon } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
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
  const inOrder = findings.filter((finding) => finding.level === "ok");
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
              <ActionText>{t("doctor.again")}</ActionText>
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
          // The shape of the screen: the result across the page and the two cards of findings.
          <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
            <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-12">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-2.5 w-full" />
            </div>
            {[0, 1].map((cell) => (
              <div key={cell} data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-6">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ))}
          </div>
        }
        error={t("doctor.error")}
        onRetry={data.reload}
      >
        {/* Twelve columns (spec 0045, FR-002): the result across the page, problems beside warnings in cards of one height, and what is in order as one compact list. */}
        <div data-layout="fluid" className="grid gap-gutter xl:grid-cols-12">
          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise xl:col-span-12">
            <PanelHeader id={summaryId} title={t("doctor.summary")} icon={ClipboardCheck} />
            <div className="flex flex-col gap-3 p-4">
              {/* How the findings below split by level: a count of the same rows. */}
              <Distribution label={t("doctor.summary")} parts={GROUPS.map((group) => ({ key: group.level, label: t(group.word), value: findings.filter((finding) => finding.level === group.level).length, tone: group.tone }))} />
              {/* What a safe fix covers, one click away instead of a paragraph always on the card. */}
              <details className="group text-sm">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink [&::-webkit-details-marker]:hidden">
                  {t("doctor.safeWhat")}
                  <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
                </summary>
                <p className="measure pt-2 text-ink-2">{t("doctor.safeNote")}</p>
              </details>
            </div>
          </Panel>
          {GROUPS.filter((group) => group.level !== "ok").map((group, index) => {
            const entries = findings.filter((finding) => finding.level === group.level);
            const title = `${t(group.title)} (${entries.length})`;
            const id = `sv-doctor-${group.level}`;
            return (
              <Panel key={group.level} aria-labelledby={id} style={enter(2 + index)} className="enter-rise xl:col-span-6">
                <PanelHeader id={id} title={title} icon={group.icon} />
                {entries.length ? (
                  <ul className="flex flex-col gap-4 p-4">
                    {entries.map((finding) => (
                      <li key={finding.id} className="flex flex-col gap-2">
                        <span className="flex flex-wrap items-start gap-x-3 gap-y-1">
                          <StatusBadge tone={group.tone} className="mt-0.5">
                            {t(group.word)}
                          </StatusBadge>
                          <span className="min-w-0 flex-1 basis-48 break-words">{text(finding, "text")}</span>
                          {finding.safe ? <span className="mt-0.5 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs font-medium text-ink-2">{t("doctor.safe")}</span> : null}
                        </span>
                        {finding.fix ? <FixHint finding={finding} hint={text(finding, "fix")} /> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center gap-2 p-4 text-sm text-ink-2">
                    <CircleCheck size={15} aria-hidden="true" className="text-ok" />
                    {t(`doctor.none.${group.level}`)}
                  </p>
                )}
              </Panel>
            );
          })}
          <Panel aria-labelledby="sv-doctor-ok" style={enter(4)} className="enter-rise xl:col-span-12">
            <PanelHeader id="sv-doctor-ok" title={`${t("doctor.ok")} (${inOrder.length})`} icon={CircleCheck} />
            {inOrder.length ? (
              // One state for the whole list, said by its title: each line is a check and the text, with no pill repeated.
              <ul data-ok-list="" className="grid gap-x-8 gap-y-2 p-4 text-sm sm:grid-cols-2 2xl:grid-cols-3 3xl:grid-cols-4">
                {inOrder.map((finding) => (
                  <li key={finding.id} className="flex min-w-0 items-start gap-2">
                    <Check size={15} strokeWidth={2.5} aria-hidden="true" className="mt-0.5 shrink-0 text-ok" />
                    <span className="min-w-0 break-words">{text(finding, "text")}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 p-4 text-sm text-ink-2">
                <CircleCheck size={15} aria-hidden="true" className="text-muted" />
                {t("doctor.none.ok")}
              </p>
            )}
          </Panel>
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
