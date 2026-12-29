/**
 * Multi-machine Tailscale install page (`/machines/tailscale`, spec 0118, T059, AC-037).
 *
 * Reads selected machine names from history state (never query strings), builds
 * the per-machine plan via `POST /api/v1/operations` (`dry_run: true`), shows
 * each machine's plan/refusal independently, and runs the confirmed installation.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, KeyRound, Network, Play, RefreshCw, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { MachinePlan } from "../../components/machines/MachinePlan.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { readHistoryState } from "../../lib/location.ts";
import { followToEnd } from "./model.ts";
import type { MachineInstallPlanData, MachineInstallResultEntry, OperationView } from "../../lib/types.ts";
import "./messages.ts";

function extractInstallPlan(view: OperationView): MachineInstallPlanData | null {
  const raw = (view.plan as { data?: Record<string, unknown> } | null)?.data;
  if (!raw) return null;
  const layer1 = (raw.plan && typeof raw.plan === "object" ? raw.plan : raw) as Record<string, unknown>;
  const layer2 = (layer1.plan && typeof layer1.plan === "object" ? layer1.plan : layer1) as MachineInstallPlanData;
  return layer2 && Array.isArray(layer2.machines) ? layer2 : null;
}

export function MachinesTailscalePage() {
  const { t } = useI18n();
  const state = readHistoryState();
  const initialSelected = Array.isArray(state?.selected)
    ? (state.selected.filter((x): x is string => typeof x === "string"))
    : [];

  const [targets, setTargets] = useState<string[]>(initialSelected);
  const [loading, setLoading] = useState(true);
  const [planId, setPlanId] = useState<string | null>(null);
  const [plan, setPlan] = useState<MachineInstallPlanData | null>(null);
  const [results, setResults] = useState<MachineInstallResultEntry[] | undefined>(undefined);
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
      if (names.length === 0) {
        const listed = await api.machines();
        names = listed.machines.map((m) => m.name);
        setTargets(names);
      }
      if (names.length === 0) {
        setPlan(null);
        return;
      }
      const planned = await api.plan({
        command: ["machines", "tailscale", "install"],
        args: names,
        options: { yes: true },
      });
      setPlanId(planned.id);
      const extracted = extractInstallPlan(planned);
      if (extracted) {
        setPlan(extracted);
      } else if (planned.status === "failed") {
        setErrorMsg(planned.result?.error?.message || t("mach.unavailableBody"));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setLoading(false);
    }
  }, [targets, t]);

  useEffect(() => {
    void loadPlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actionableCount = plan?.machines.filter((m) => m.action === "install" || m.action === "enter").length ?? 0;

  const confirmInstall = async () => {
    if (!planId || targets.length === 0) return;
    setRunning(true);
    setErrorMsg(null);
    try {
      const started = await api.run(
        { command: ["machines", "tailscale", "install"], args: targets, options: { yes: true } },
        planId,
      );
      const finished = await followToEnd(started, gone.current.signal);
      if (gone.current.signal.aborted) return;
      const answered = (finished.result?.data as { results?: MachineInstallResultEntry[] } | undefined)?.results;
      if (Array.isArray(answered) && answered.length > 0) {
        setResults(answered);
        setDone(answered.every((entry) => entry.status === "connected" || entry.status === "skipped") ? "all" : "partial");
      } else if (finished.status === "succeeded") setDone("all");
      else setErrorMsg(finished.result?.error?.message || t("mach.unavailableBody"));
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : t("mach.unavailableBody"));
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("mach.ts.title")}
        description={t("mach.ts.sub")}
        icon={Network}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {plan && plan.credential.available && actionableCount > 0 && !results && !done ? (
              <Button type="button" variant="primary" busy={running} onClick={() => void confirmInstall()}>
                <Play size={16} aria-hidden="true" />
                {t("mach.ts.confirmBtn")} ({actionableCount})
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => void loadPlan()} disabled={loading || running}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("mach.ts.planBtn")}
            </Button>
            <Button variant="outline" asChild>
              <Link href="/machines">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.backList")}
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
          icon={Network}
          title={t("mach.ts.noSelectionTitle")}
          body={t("mach.ts.noSelectionBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">{t("mach.backList")}</Link>
            </Button>
          }
        />
      ) : !plan.credential.available ? (
        <EmptyNote
          className="max-w-none"
          icon={KeyRound}
          title={t("mach.ts.noCredTitle")}
          body={plan.credential.reason ?? t("mach.ts.noCredBody")}
          action={
            <Button variant="primary" asChild>
              <Link href="/tailscale/credential/connect">
                <KeyRound size={16} aria-hidden="true" />
                {t("mach.ts.connectCred")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div style={enter(1)} className="enter-rise flex flex-col gap-4">
          {running || done ? (
            <Alert variant={done === "partial" ? "warning" : "default"} role="status">
              <AlertDescription>
                {running ? t("mach.ts.installing", { count: String(actionableCount) }) : t(done === "all" ? "mach.ts.installDone" : "mach.ts.installPartial")}
              </AlertDescription>
            </Alert>
          ) : null}
          <MachinePlan plan={plan} results={results} />
        </div>
      )}
    </>
  );
}
