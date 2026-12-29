/** The state of a run and of a machine in it, always as symbol, colour and word (spec 0110, NFR-001). */
import { LoaderCircle } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleHostStatus, AnsibleRunSummary } from "../../lib/types.ts";
import { HOST_TONES, RUN_TONES, stateOf } from "./runs.ts";

export function RunBadge({ run, cancelling }: { run: Pick<AnsibleRunSummary, "status" | "hosts">; cancelling?: boolean }) {
  const { t } = useI18n();
  const state = stateOf(run);
  if (state !== "running") return <StatusBadge tone={RUN_TONES[state]}>{t(`ans.s.${state}`)}</StatusBadge>;
  return (
    <span data-state="running" className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule bg-accent-soft px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink">
      <LoaderCircle size={12} strokeWidth={2.5} aria-hidden="true" className="spinner" />
      {t(cancelling ? "ans.s.cancelling" : "ans.s.running")}
    </span>
  );
}

export function HostBadge({ status, simulated }: { status: AnsibleHostStatus; simulated?: boolean }) {
  const { t } = useI18n();
  return <StatusBadge tone={HOST_TONES[status]}>{t(simulated && status === "changed" ? "ans.h.wouldChange" : `ans.h.${status}`)}</StatusBadge>;
}
