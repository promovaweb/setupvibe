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
import { useEffect, useState } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { Finding } from "../../lib/types.ts";

const GROUPS: ReadonlyArray<{ level: Finding["level"]; title: string; tone: Tone; word: string }> = [
  { level: "fail", title: "doctor.problems", tone: "error", word: "doctor.w.fail" },
  { level: "warn", title: "doctor.warnings", tone: "warn", word: "doctor.w.warn" },
  { level: "ok", title: "doctor.ok", tone: "ok", word: "doctor.w.ok" },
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
  if (hint && hint !== finding.fix) return <p className="break-words text-ink-2 sm:pl-6">{hint}</p>;
  return <CopyCommand command={finding.fix ?? ""} label={t("doctor.fix")} className="sm:pl-6" />;
}

export function DoctorPage() {
  const { t } = useI18n();
  const data = useResource(api.doctor, []);
  const [ask, setAsk] = useState<OperationAsk>();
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
              {t("doctor.again")}
            </Button>
            <Button variant="primary" disabled={!safe} onClick={fix}>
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
        <div className="flex max-w-4xl flex-col gap-8">
          {GROUPS.map((group) => {
            const entries = findings.filter((finding) => finding.level === group.level);
            const title = `${t(group.title)} (${entries.length})`;
            const id = `sv-doctor-${group.level}`;
            return (
              <section key={group.level} aria-labelledby={id} className="flex flex-col gap-2">
                <h2 id={id} className="text-lg font-semibold">
                  {title}
                </h2>
                {entries.length ? (
                  <ul className="flex flex-col border-t border-rule">
                    {entries.map((finding) => (
                      <li key={finding.id} className="flex flex-col gap-2 border-b border-rule py-3">
                        <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <StatusBadge tone={group.tone}>{t(group.word)}</StatusBadge>
                          <span className="min-w-0 flex-1 break-words">{text(finding, "text")}</span>
                          {finding.safe && finding.level !== "ok" ? <span className="rounded-sm border border-ok px-1.5 text-sm text-ok">{t("doctor.safe")}</span> : null}
                        </span>
                        {finding.fix && finding.level !== "ok" ? <FixHint finding={finding} hint={text(finding, "fix")} /> : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-ink-2">{t(`doctor.none.${group.level}`)}</p>
                )}
              </section>
            );
          })}
          <p className="max-w-prose text-sm text-ink-2">{t("doctor.safeNote")}</p>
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
