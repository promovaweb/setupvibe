/**
 * All-machines action history view (`/machines/runs`, spec 0119, T044, AC-028).
 *
 * Lists recorded action summaries from newest to oldest with local filters
 * (never placed in the URL query string), a compact SummaryStrip, and full-row
 * links to `/machines/:name/runs`.
 */
import { useMemo, useState } from "react";
import { History, RefreshCw } from "lucide-react";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { MachineRunsTable } from "../../components/machines/MachineRunsTable.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Select } from "../../components/ui/field.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./messages.ts";

const ACTIONS = ["update", "reboot", "remote-init", "ansible-inventory", "ssh", "run"] as const;

export function MachinesRunsView() {
  const { t } = useI18n();
  const [machineFilter, setMachineFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  const data = useResource(
    () =>
      api.machineRuns({
        ...(machineFilter ? { machine: machineFilter } : {}),
        ...(actionFilter ? { action: actionFilter } : {}),
      }),
    [machineFilter, actionFilter],
  );
  const machinesData = useResource(() => api.machines(), []);

  const runs = data.data?.runs ?? [];
  const machines = machinesData.data?.machines ?? [];

  const counts = useMemo(() => {
    let ok = 0;
    let fail = 0;
    for (const r of runs) {
      if (r.state === "ok") ok += 1;
      else if (r.state === "failed" || r.state === "timeout" || r.state === "refused") fail += 1;
    }
    return { total: runs.length, ok, fail };
  }, [runs]);

  const filterControls = (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-muted">
        <span>{t("mach.runs.filterMachine")}</span>
        <Select
          aria-label={t("mach.runs.filterMachine")}
          value={machineFilter}
          onChange={(e) => setMachineFilter(e.target.value)}
          className="h-8 text-xs"
        >
          <option value="">{t("mach.runs.allMachines")}</option>
          {machines.map((m) => (
            <option key={m.name} value={m.name}>
              {m.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted">
        <span>{t("mach.runs.filterAction")}</span>
        <Select
          aria-label={t("mach.runs.filterAction")}
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-8 text-xs"
        >
          <option value="">{t("mach.runs.allActions")}</option>
          {ACTIONS.map((a) => (
            <option key={a} value={a}>
              {t(`mach.runs.action.${a}`)}
            </option>
          ))}
        </Select>
      </label>
    </div>
  );

  return (
    <>
      <PageHeader
        title={t("mach.runs.title")}
        description={t("mach.runs.sub")}
        icon={History}
        actions={
          <Button type="button" variant="outline" onClick={data.reload}>
            <RefreshCw size={16} aria-hidden="true" />
            <ActionText>{t("mach.runs.reload")}</ActionText>
          </Button>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={Boolean(data.data)}
        skeleton={
          <div aria-hidden="true" className="flex flex-col gap-4">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        }
        error={t("mach.runs.error")}
        onRetry={data.reload}
      >
        <div data-layout="fluid" className="flex flex-col gap-gutter">
          <SummaryStrip
            label={t("strip.label", { name: t("mach.runs.title") })}
            style={enter(1)}
            className="enter-rise"
            figures={[
              { label: t("mach.runs.sumTotal"), icon: conceptIcon("history"), value: counts.total },
              { label: t("mach.runs.sumOk"), icon: conceptIcon("ok"), value: counts.ok, tone: "ok" },
              {
                label: t("mach.runs.sumFail"),
                icon: conceptIcon("error"),
                value: counts.fail,
                tone: counts.fail > 0 ? "error" : undefined,
              },
            ]}
          />

          <div style={enter(2)} className="enter-rise min-w-0">
            {runs.length > 0 ? (
              <MachineRunsTable runs={runs} headerActions={filterControls} />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex justify-end">{filterControls}</div>
                <EmptyNote
                  className="max-w-none"
                  icon={History}
                  title={t("mach.runs.emptyTitle")}
                  body={t("mach.runs.emptyBody")}
                />
              </div>
            )}
          </div>
        </div>
      </RegionState>
    </>
  );
}
