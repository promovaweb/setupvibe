/**
 * Machines list view (`/machines`, spec 0118, T058, AC-036).
 *
 * Displays the summary strip (responding, not responding, untrusted, with
 * Tailscale), multi-select `MachinesTable`, and primary actions: Add, Import,
 * Read status, and Install Tailscale on selected machines.
 *
 * Spec 0122 (FR-003, FR-004, FR-009, FR-010): the four figures sit on one
 * line with the distribution under them, each row carries the next step of
 * the core as a button, the three boards of `MachinesOverview` come under
 * the list and an empty list becomes the guided start of `MachinesStart`.
 * The web never computes a step: it translates the id of the core into the
 * page that resolves it (`stepTarget`, `groupTarget`).
 */
import { useState } from "react";
import { ArrowUpCircle, ChevronDown, Download, Network, Plus, Power, RefreshCw, Server, Waypoints } from "lucide-react";
import { Link } from "wouter";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { MachinesTable } from "../../components/machines/MachinesTable.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DropdownMenu, Skeleton } from "../../components/ui/misc.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { navigate } from "../../lib/location.ts";
import { MachinesOverview } from "./MachinesOverview.tsx";
import { MachinesStart } from "./MachinesStart.tsx";
import { machineSummary, stepTarget, type StepTarget } from "./model.ts";
import type { ManagedMachine } from "../../lib/types.ts";
import "./messages.ts";

function MachinesSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-24 w-full" />
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}

export function MachinesView() {
  const { t } = useI18n();
  const data = useResource(() => api.machines(), []);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [ask, setAsk] = useState<OperationAsk>();
  const runsRes = useResource(() => api.machineRuns({ limit: 5 }), []);

  const machines = data.data?.machines ?? [];
  const summary = machineSummary(machines);
  const selectedList = [...selected].filter((name) => machines.some((m) => m.name === name));

  const readStatus = () => {
    setAsk({
      title: t("mach.refresh"),
      request: selectedList.length
        ? { command: ["machines", "status"], args: selectedList }
        : { command: ["machines", "status"], options: { all: true } },
      done: t("mach.status.done"),
      expected: { 10: t("mach.status.done") },
    });
  };

  /** Opens the page of a step, or the plan of a status read: the plan shows before anything runs. */
  const goTo = (target: StepTarget) => {
    if (target.kind === "page") {
      navigate(target.path, target.selected ? { state: { selected: target.selected } } : undefined);
      return;
    }
    setAsk({ title: t("mach.refresh"), request: { command: ["machines", "status"], args: target.names }, done: t("mach.status.done"), expected: { 10: t("mach.status.done") } });
  };
  const onStep = (m: ManagedMachine) => {
    if (m.nextStep) goTo(stepTarget(m.nextStep, m.name));
  };

  const openBatch = (path: string) => {
    // A reboot takes only the marked machines; the other actions start with all of them.
    const targets = selectedList.length || path === "/machines/reboot" ? selectedList : machines.map((m) => m.name);
    navigate(path, { state: { selected: targets } });
  };

  return (
    <>
      <PageHeader
        title={t("mach.title")}
        description={t("mach.sub")}
        icon={Server}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {machines.length > 0 ? (
              <>
                <Button type="button" variant="outline" onClick={readStatus}>
                  <RefreshCw size={16} aria-hidden="true" />
                  <ActionText>{t("mach.refresh")}</ActionText>
                </Button>
                <DropdownMenu
                  label={t("mach.act.more")}
                  trigger={
                    <span className="inline-flex items-center gap-1.5">
                      <ActionText>
                        {selectedList.length > 0
                          ? `${t("mach.act.more")} (${selectedList.length})`
                          : t("mach.act.more")}
                      </ActionText>
                      <ChevronDown size={15} aria-hidden="true" />
                    </span>
                  }
                  items={[
                    {
                      label: t("mach.act.update"),
                      icon: ArrowUpCircle,
                      onSelect: () => openBatch("/machines/update"),
                    },
                    {
                      label: t("mach.act.reboot"),
                      icon: Power,
                      onSelect: () => openBatch("/machines/reboot"),
                    },
                    {
                      label: t("mach.act.ansible"),
                      icon: Waypoints,
                      onSelect: () => openBatch("/machines/ansible-inventory"),
                    },
                    {
                      label: t("mach.tailscale"),
                      icon: Network,
                      onSelect: () => openBatch("/machines/tailscale"),
                    },
                  ]}
                />
              </>
            ) : null}
            <Button variant="outline" asChild>
              <Link href="/machines/import">
                <Download size={16} aria-hidden="true" />
                <ActionText>{t("mach.import")}</ActionText>
              </Link>
            </Button>
            <Button variant="primary" asChild>
              <Link href="/machines/new">
                <Plus size={16} aria-hidden="true" />
                {t("mach.add")}
              </Link>
            </Button>
          </div>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={Boolean(data.data)}
        skeleton={<MachinesSkeleton />}
        error={t("mach.error")}
        onRetry={data.reload}
      >
        {machines.length > 0 ? (
          <div data-layout="fluid" className="flex flex-col gap-gutter">
            <SummaryStrip
              label={t("strip.label", { name: t("mach.title") })}
              style={enter(1)}
              className="enter-rise"
              figures={[
                { label: t("mach.sum.up"), icon: conceptIcon("ok"), value: summary.up, tone: "ok" },
                {
                  label: t("mach.sum.down"),
                  icon: conceptIcon("error"),
                  value: summary.down,
                  tone: summary.down > 0 ? "error" : undefined,
                },
                {
                  label: t("mach.sum.untrusted"),
                  icon: conceptIcon("warn"),
                  value: summary.untrusted,
                  tone: summary.untrusted > 0 ? "warn" : undefined,
                },
                { label: t("mach.sum.tailscale"), icon: conceptIcon("network"), value: summary.withTailscale },
              ]}
              after={
              <Distribution
                label={t("mach.title")}
                parts={[
                  { key: "up", label: t("mach.sum.up"), value: summary.up, tone: "ok" },
                  { key: "down", label: t("mach.sum.down"), value: summary.down, tone: "error" },
                  { key: "never", label: t("mach.state.never"), value: summary.total - summary.up - summary.down, tone: "off" },
                ]}
              />
              }
            />

            <div style={enter(2)} className="enter-rise min-w-0">
              <MachinesTable machines={machines} selected={selected} onSelectChange={setSelected} onStep={onStep} />
            </div>

            <MachinesOverview machines={machines} runs={runsRes.data?.runs} runsFailed={runsRes.failed && !runsRes.data} onRetryRuns={runsRes.reload} onTarget={goTo} />
          </div>
        ) : (
          <MachinesStart />
        )}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) {
              data.reload();
              runsRes.reload();
            }
          }}
        />
      ) : null}
    </>
  );
}
