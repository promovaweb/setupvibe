/**
 * Multi-machine package update page (`/machines/update`, spec 0119, T044, AC-027).
 *
 * Plans and runs `machines update` with identical `command`, `args` and
 * `options` (`{ yes: true }`), never sending `sudo_secret`. Shows per-machine
 * plan, CLI command for machines requiring terminal sudo confirmation, isolated
 * per-machine results, and reboot-required indicators with link to Reboot.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, ListChecks, Play, Power, RefreshCw, Terminal, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { readHistoryState } from "../../lib/location.ts";
import type { MachineUpdatePlanData, MachineUpdateResultEntry } from "../../lib/types.ts";
import { extractPlanData, followToEnd, runStateTone } from "./model.ts";
import "./messages.ts";

export function UpdatePlanList({
  plan,
  results,
}: {
  plan: MachineUpdatePlanData;
  results?: MachineUpdateResultEntry[];
}) {
  const { t } = useI18n();
  const byName = new Map((results ?? []).map((r) => [r.machine, r]));

  return (
    <Panel aria-labelledby="sv-mach-upd-list">
      <PanelHeader id="sv-mach-upd-list" title={t("mach.upd.planTitle")} icon={ListChecks} />
      <ul className="flex flex-col divide-y divide-rule" aria-live="polite">
        {plan.machines.map((entry) => {
          const res = byName.get(entry.machine);
          const showCli =
            (entry.reason === "sudo" || entry.sudo === "password" || res?.reason === "sudo") &&
            Boolean(res?.hint || entry.hint);
          const systemLabel = entry.system
            ? entry.system.name || [entry.system.id, entry.system.version].filter(Boolean).join(" ")
            : "—";

          return (
            <li key={entry.machine} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-mono text-sm font-semibold text-ink">{entry.machine}</span>
                  <span className="ml-2 font-mono text-xs text-muted">{entry.address}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {res ? (
                    <StatusBadge tone={runStateTone(res.state)}>
                      {t(`mach.runs.state.${res.state}`)}
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone={entry.action === "update" ? "ok" : "warn"}>
                      {t(`mach.upd.action.${entry.action}`)}
                    </StatusBadge>
                  )}
                  {res?.rebootRequired ? (
                    <StatusBadge tone="warn">{t("mach.upd.rebootRequired")}</StatusBadge>
                  ) : null}
                </div>
              </div>

              <p className="text-sm text-ink-2">{res ? res.message : entry.message}</p>

              <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-muted">{t("mach.detail.system")}</dt>
                  <dd className="font-mono text-ink">{systemLabel}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t("mach.upd.pending")}</dt>
                  <dd className="font-mono text-ink">
                    {res && res.upgraded !== null
                      ? t("mach.upd.upgraded", { n: String(res.upgraded) })
                      : entry.pendingUpdates === null
                        ? t("mach.upd.pendingUnknown")
                        : String(entry.pendingUpdates)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">sudo</dt>
                  <dd className="text-ink">{t(`mach.ts.sudo.${entry.sudo}`)}</dd>
                </div>
              </dl>

              {showCli ? (
                <div className="flex flex-col gap-2 rounded-md border border-rule bg-well p-3">
                  <div className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Terminal size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                    <span>{t("mach.ts.sudoTerminalTitle")}</span>
                  </div>
                  <p className="text-sm text-ink-2">{t("mach.ts.sudoTerminalDesc")}</p>
                  <CopyCommand command={(res?.hint || entry.hint)!} />
                </div>
              ) : res?.rebootRequired ? (
                <div>
                  <Button variant="outline" asChild>
                    <Link href={`/machines/${encodeURIComponent(entry.machine)}/reboot`}>
                      <Power size={15} aria-hidden="true" />
                      {t("mach.upd.rebootNow")}
                    </Link>
                  </Button>
                </div>
              ) : res?.hint || entry.hint ? (
                <p className="font-mono text-xs text-ink-2">{res?.hint || entry.hint}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function MachinesUpdatePage({ fixedMachine }: { fixedMachine?: string } = {}) {
  const { t } = useI18n();
  const state = readHistoryState();
  const initialSelected = fixedMachine
    ? [fixedMachine]
    : Array.isArray(state?.selected)
      ? state.selected.filter((x): x is string => typeof x === "string")
      : [];

  const [targets, setTargets] = useState<string[]>(initialSelected);
  const [loading, setLoading] = useState(true);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlan] = useState<MachineUpdatePlanData | null>(null);
  const [results, setResults] = useState<MachineUpdateResultEntry[] | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState<"all" | "partial" | null>(null);
  const gone = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    gone.current = controller;
    return () => controller.abort();
  }, []);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setDone(null);
    setResults(undefined);
    try {
      let names = targets;
      if (names.length === 0 && !fixedMachine) {
        const listed = await api.machines();
        names = listed.machines.map((m) => m.name);
        setTargets(names);
      }
      if (names.length === 0) {
        setPlan(null);
        return;
      }
      const planned = await api.plan({
        command: ["machines", "update"],
        args: names,
        options: { yes: true },
      });
      setPlanId(planned.id);
      const extracted = extractPlanData<MachineUpdatePlanData>(planned);
      if (extracted && Array.isArray(extracted.machines)) {
        setPlan(extracted);
      } else if (planned.status === "failed") {
        setErrorMsg(planned.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setLoading(false);
    }
  }, [targets, fixedMachine, t]);

  useEffect(() => {
    void loadPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actionableCount = plan?.machines.filter((m) => m.action === "update").length ?? 0;

  const confirmUpdate = async () => {
    if (!planId || targets.length === 0) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const started = await api.run(
        { command: ["machines", "update"], args: targets, options: { yes: true } },
        planId,
      );
      const finished = await followToEnd(started, gone.current.signal);
      if (gone.current.signal.aborted) return;
      const answered = (finished.result?.data as { results?: MachineUpdateResultEntry[] } | undefined)?.results;
      if (Array.isArray(answered) && answered.length > 0) {
        setResults(answered);
        setDone(answered.every((entry) => entry.state === "ok") ? "all" : "partial");
      } else if (finished.status === "succeeded") {
        setDone("all");
      } else {
        setErrorMsg(finished.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setRunning(false);
    }
  };

  const backHref = fixedMachine ? `/machines/${encodeURIComponent(fixedMachine)}` : "/machines";
  const backLabel = fixedMachine ? t("mach.act.backMachine") : t("mach.backList");

  return (
    <>
      <PageHeader
        title={fixedMachine ? t("mach.upd.singleTitle", { name: fixedMachine }) : t("mach.upd.title")}
        description={fixedMachine ? t("mach.upd.singleSub") : t("mach.upd.sub")}
        icon={Download}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {plan && actionableCount > 0 && !results && !done ? (
              <Button type="button" variant="primary" busy={running} onClick={() => void confirmUpdate()}>
                <Play size={16} aria-hidden="true" />
                {t("mach.upd.confirmBtn")} ({actionableCount})
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => void loadPlan()} disabled={loading || running}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("mach.act.planBtn")}
            </Button>
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {backLabel}
              </Link>
            </Button>
          </div>
        }
      />

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : errorMsg ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={errorMsg}
          action={
            <Button type="button" variant="outline" onClick={() => void loadPlan()}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : !plan || targets.length === 0 ? (
        <EmptyNote
          className="max-w-none"
          icon={Download}
          title={t("mach.upd.noSelectionTitle")}
          body={t("mach.upd.noSelectionBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">{t("mach.backList")}</Link>
            </Button>
          }
        />
      ) : (
        <div style={enter(1)} className="enter-rise flex flex-col gap-4">
          {running || done ? (
            <Alert variant={done === "partial" ? "warning" : "default"} role="status">
              <AlertDescription>
                {running
                  ? t("mach.upd.running", { count: String(actionableCount) })
                  : t(done === "all" ? "mach.upd.doneAll" : "mach.upd.donePartial")}
              </AlertDescription>
            </Alert>
          ) : actionableCount === 0 ? (
            <Alert variant="warning" role="status">
              <AlertDescription>{t("mach.upd.nothingActionable")}</AlertDescription>
            </Alert>
          ) : null}
          <UpdatePlanList plan={plan} results={results} />
        </div>
      )}
    </>
  );
}
