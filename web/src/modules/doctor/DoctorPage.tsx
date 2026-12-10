/**
 * Doctor of the web (spec 0034, US-003): the findings of `doctor`, with the
 * count of each level in one strip and two tabs since spec 0046 (FR-004):
 * To fix (`/doctor`), problems before warnings in one list, and In order
 * (`/doctor?tab=ok`). A finding shows
 * its text, the command that fixes it, to copy, and the word "safe" when
 * `doctor --fix` applies it by itself. "Apply safe fixes" runs
 * `doctor --fix` through the operation dialog and reads the findings again;
 * "Check again" only reads.
 *
 * Keys, as in the TUI: `f` applies the safe fixes and `u` checks again.
 */
import { useEffect, useState } from "react";
import { Check, ChevronDown, CircleAlert, CircleCheck, CircleX, RefreshCw, Wrench, type LucideIcon } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { useUrlState } from "../../lib/url.ts";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useFindingText } from "./findingText.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { Finding } from "../../lib/types.ts";

const GROUPS: ReadonlyArray<{ level: Finding["level"]; title: string; tone: Tone; word: string; icon: LucideIcon }> = [
  { level: "fail", title: "doctor.problems", tone: "error", word: "doctor.w.fail", icon: CircleX },
  { level: "warn", title: "doctor.warnings", tone: "warn", word: "doctor.w.warn", icon: CircleAlert },
  { level: "ok", title: "doctor.ok", tone: "ok", word: "doctor.w.ok", icon: CircleCheck },
];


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
  const text = useFindingText();
  const findings = data.data?.findings ?? [];
  const safe = findings.filter((finding) => finding.safe && finding.level !== "ok").length;
  const inOrder = findings.filter((finding) => finding.level === "ok");
  // Problems before warnings, in one list.
  const toFix = [...findings.filter((finding) => finding.level === "fail"), ...findings.filter((finding) => finding.level === "warn")];
  const url = useUrlState();
  const base = useTabsId();
  const tab = url.get("tab") === "ok" ? "ok" : "fix";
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
        {/* One band of the result, then two tabs (spec 0046, FR-004): what to fix, problems before warnings in one list, and what is in order. */}
        <SummaryStrip
          label={t("doctor.summary")}
          style={enter(1)}
          className="enter-rise"
          figures={GROUPS.map((group) => ({ label: t(group.title), icon: group.icon, value: findings.filter((finding) => finding.level === group.level).length, tone: group.tone === "error" && findings.some((finding) => finding.level === "fail") ? "error" : group.tone === "warn" && findings.some((finding) => finding.level === "warn") ? "warn" : undefined }))}
        >
          <div className="flex flex-col gap-2">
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
        </SummaryStrip>
        <Tabs
          base={base}
          marker="data-page-tabs"
          label={t("tab.doctor")}
          value={tab}
          items={[
            { id: "fix", label: t("doctor.t.fix"), icon: conceptIcon("fix"), href: url.href({ tab: null }), count: toFix.length },
            { id: "ok", label: t("doctor.ok"), icon: conceptIcon("ok"), href: url.href({ tab: "ok" }), count: inOrder.length },
          ]}
        />
        <TabPanel base={base} value={tab}>
          <Panel style={enter(2)} className="enter-rise h-auto">
            {tab === "ok" ? (
              inOrder.length ? (
                // One state for the whole list, said by its tab: each line is a check and the text, with no pill repeated.
                <ul data-ok-list="" className="grid gap-x-8 gap-y-2 p-4 text-sm sm:grid-cols-2 2xl:grid-cols-3">
                  {inOrder.map((finding) => (
                    <li key={finding.id} data-finding="" data-level="ok" className="flex min-w-0 items-start gap-2">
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
              )
            ) : toFix.length ? (
              <ul className="flex flex-col">
                {toFix.map((finding) => {
                  const group = GROUPS.find((entry) => entry.level === finding.level)!;
                  return (
                    <li key={finding.id} data-finding="" data-level={finding.level} className="flex flex-col gap-2 border-b border-rule px-4 py-3 last:border-b-0">
                      <span className="flex flex-wrap items-start gap-x-3 gap-y-1">
                        <StatusBadge tone={group.tone} className="mt-0.5">
                          {t(group.word)}
                        </StatusBadge>
                        <span className="min-w-0 flex-1 basis-48 break-words">{text(finding, "text")}</span>
                        {finding.safe ? (
                          <span className="mt-0.5 inline-flex items-center gap-1 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs font-medium text-ink-2">
                            {(() => {
                              const SafeIcon = conceptIcon("safe");
                              return <SafeIcon size={12} aria-hidden="true" className="shrink-0 text-ok" />;
                            })()}
                            {t("doctor.safe")}
                          </span>
                        ) : null}
                      </span>
                      {finding.fix ? <FixHint finding={finding} hint={text(finding, "fix")} /> : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="flex items-center gap-2 p-4 text-sm text-ink-2">
                <CircleCheck size={15} aria-hidden="true" className="text-ok" />
                {t("doctor.none.fail")} {t("doctor.none.warn")}
              </p>
            )}
          </Panel>
        </TabPanel>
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
