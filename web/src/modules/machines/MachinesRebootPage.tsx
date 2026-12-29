/**
 * Multi-machine safe reboot page (`/machines/reboot`, spec 0119, T044, AC-027).
 *
 * Requires typing every target machine name via `TypedNamesField`, includes
 * `confirm-name` in both the plan and confirmed operation with identical
 * `command`/`args`/`options`, never sends `sudo_secret`, displays Swarm quorum
 * and self-machine refusals clearly before the button, and reports the exact
 * `rebootState` returned by the API without promising a machine is back.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ListChecks, Power, RefreshCw, ShieldAlert, Terminal, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { TypedNamesField, allNamesMatch } from "../../components/machines/TypedNamesField.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { readHistoryState } from "../../lib/location.ts";
import type { MachineRebootPlanData, MachineRebootResultEntry } from "../../lib/types.ts";
import { extractPlanData, followToEnd, runStateTone } from "./model.ts";
import "./messages.ts";

const REBOOT_STATE_TONE = {
  "reboot-requested": "ok",
  back: "ok",
  "not-back": "error",
  refused: "warn",
  failed: "error",
  cancelled: "off",
} as const;

export function MachinesRebootPage({ fixedMachine }: { fixedMachine?: string } = {}) {
  const { t } = useI18n();
  const state = readHistoryState();
  const initialSelected = fixedMachine
    ? [fixedMachine]
    : Array.isArray(state?.selected)
      ? state.selected.filter((x): x is string => typeof x === "string")
      : [];

  // Without a selection nothing is planned: rebooting every machine is never the default.
  const targets = useRef(initialSelected).current;
  const [waitForReturn, setWaitForReturn] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlan] = useState<MachineRebootPlanData | null>(null);
  const [refusalMsg, setRefusalMsg] = useState<string | null>(null);
  const [results, setResults] = useState<MachineRebootResultEntry[] | undefined>(undefined);
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const gone = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    gone.current = controller;
    return () => controller.abort();
  }, []);

  const buildRequest = useCallback(
    (names: string[], wait: boolean) => ({
      command: ["machines", "reboot"] as string[],
      args: names,
      options: {
        "confirm-name": names.join(","),
        ...(wait ? { wait: true as const } : {}),
      } as Record<string, string | true>,
    }),
    [],
  );

  const loadPlan = useCallback(
    async (wait = waitForReturn) => {
      setLoading(true);
      setErrorMsg(null);
      setRefusalMsg(null);
      setResults(undefined);
      try {
        const names = targets;
        if (names.length === 0) {
          setPlan(null);
          return;
        }
        const planned = await api.plan(buildRequest(names, wait));
        setPlanId(planned.id);
        const extracted = extractPlanData<MachineRebootPlanData>(planned);
        if (planned.status === "failed") {
          setPlan(null);
          setRefusalMsg(planned.result?.error?.message || t("mach.reb.refusedTitle"));
        } else if (extracted && Array.isArray(extracted.machines)) {
          setPlan(extracted);
        } else {
          setPlan(null);
          setErrorMsg(t("mach.unavailableBody"));
        }
      } catch (e) {
        // No plan came back: only a plan the command refused is a refusal for safety.
        setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
        setPlan(null);
      } finally {
        setLoading(false);
      }
    },
    [targets, waitForReturn, buildRequest, t],
  );

  useEffect(() => {
    void loadPlan(waitForReturn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waitForReturn]);

  const actionable = plan?.machines.filter((m) => m.action === "reboot") ?? [];
  const namesToType = actionable.map((m) => m.machine);
  const canConfirm =
    Boolean(planId) &&
    !refusalMsg &&
    actionable.length > 0 &&
    !results &&
    !running &&
    allNamesMatch(namesToType, typed);

  const confirmReboot = async () => {
    if (!canConfirm || !planId) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const started = await api.run(buildRequest(targets, waitForReturn), planId);
      const finished = await followToEnd(started, gone.current.signal);
      if (gone.current.signal.aborted) return;
      const answered = (finished.result?.data as { results?: MachineRebootResultEntry[] } | undefined)?.results;
      if (Array.isArray(answered) && answered.length > 0) {
        setResults(answered);
      } else if (finished.status === "failed") {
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
  const byName = new Map((results ?? []).map((r) => [r.machine, r]));

  return (
    <>
      <PageHeader
        title={fixedMachine ? t("mach.reb.singleTitle", { name: fixedMachine }) : t("mach.reb.title")}
        description={fixedMachine ? t("mach.reb.singleSub") : t("mach.reb.sub")}
        icon={Power}
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
        <Skeleton className="h-56 max-w-xl" />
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
      ) : targets.length === 0 ? (
        <EmptyNote
          className="max-w-none"
          icon={Power}
          title={t("mach.reb.noSelectionTitle")}
          body={t("mach.reb.noSelectionBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">{t("mach.backList")}</Link>
            </Button>
          }
        />
      ) : (
        <div style={enter(1)} className="enter-rise flex max-w-xl flex-col gap-4">
          {refusalMsg ? (
            <Alert variant="warning" role="alert">
              <AlertDescription className="flex items-start gap-2">
                <ShieldAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <div className="flex flex-col gap-1">
                  <strong className="font-medium text-ink">{t("mach.reb.refusedTitle")}</strong>
                  <span>{refusalMsg}</span>
                </div>
              </AlertDescription>
            </Alert>
          ) : null}

          {running || results ? (
            <Alert variant="default" role="status">
              <AlertDescription>
                {running ? t("mach.reb.running", { count: String(actionable.length) }) : t("mach.reb.done")}
              </AlertDescription>
            </Alert>
          ) : null}

          {plan ? (
            <Panel aria-labelledby="sv-mach-reb-plan">
              <PanelHeader id="sv-mach-reb-plan" title={t("mach.reb.planTitle")} icon={ListChecks} />
              <ul className="flex flex-col divide-y divide-rule" aria-live="polite">
                {plan.machines.map((entry) => {
                  const res = byName.get(entry.machine);
                  const showCli =
                    (entry.reason === "sudo" || entry.sudo === "password" || res?.reason === "sudo") &&
                    Boolean(res?.hint || entry.hint);

                  return (
                    <li key={entry.machine} className="flex flex-col gap-2.5 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-sm font-semibold text-ink">{entry.machine}</span>
                          <span className="ml-2 font-mono text-xs text-muted">{entry.address}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {entry.isSwarmManager ? (
                            <StatusBadge tone="warn">{t("mach.reb.swarmManager")}</StatusBadge>
                          ) : null}
                          {res ? (
                            <StatusBadge tone={REBOOT_STATE_TONE[res.rebootState] ?? runStateTone(res.state)}>
                              {t(`mach.reb.state.${res.rebootState}`)}
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone={entry.action === "reboot" ? "ok" : "warn"}>
                              {t(`mach.reb.action.${entry.action}`)}
                            </StatusBadge>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-ink-2">{res ? res.message : entry.message}</p>
                      {showCli ? (
                        <div className="flex flex-col gap-2 rounded-md border border-rule bg-well p-3">
                          <div className="flex items-center gap-2 text-sm font-medium text-ink">
                            <Terminal size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                            <span>{t("mach.ts.sudoTerminalTitle")}</span>
                          </div>
                          <p className="text-sm text-ink-2">{t("mach.ts.sudoTerminalDesc")}</p>
                          <CopyCommand command={(res?.hint || entry.hint)!} />
                        </div>
                      ) : res?.hint || entry.hint ? (
                        <p className="font-mono text-xs text-ink-2">{res?.hint || entry.hint}</p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          {!results && !refusalMsg ? (
            <Panel aria-labelledby="sv-mach-reb-confirm">
              <PanelHeader id="sv-mach-reb-confirm" title={t("mach.reb.confirmTitle")} icon={Power} />
              <div className="flex flex-col gap-4 p-4">
                <p className="text-sm text-ink-2">{t("mach.reb.confirmDesc")}</p>

                <SwitchRow
                  label={t("mach.reb.waitLabel")}
                  help={t("mach.reb.waitHelp")}
                  checked={waitForReturn}
                  onCheckedChange={setWaitForReturn}
                  disabled={Boolean(refusalMsg) || running}
                />

                {namesToType.length > 0 ? (
                  <TypedNamesField
                    names={namesToType}
                    values={typed}
                    onChange={(name, value) => setTyped((prev) => ({ ...prev, [name]: value }))}
                    disabled={Boolean(refusalMsg) || running}
                  />
                ) : null}

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <Button
                    type="button"
                    variant="danger"
                    disabled={!canConfirm}
                    busy={running}
                    onClick={() => void confirmReboot()}
                  >
                    <Power size={16} aria-hidden="true" />
                    {t("mach.reb.confirmBtn")}
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}
        </div>
      )}
    </>
  );
}
