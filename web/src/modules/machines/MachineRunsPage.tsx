/**
 * Single-machine action history page (`/machines/:name/runs`, spec 0119, T044, AC-028).
 *
 * Preserves 403/503 vs 404 distinction when reading the machine and renders
 * its action runs with a local action filter (never in the URL).
 */
import { useEffect, useState } from "react";
import { ArrowLeft, History, RefreshCw, Server, ShieldAlert, TriangleAlert } from "lucide-react";
import { Link, useParams } from "wouter";
import { MachineRunsTable } from "../../components/machines/MachineRunsTable.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Select } from "../../components/ui/field.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineRun } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { readErrorKind } from "./model.ts";
import "./messages.ts";

const ACTIONS = ["update", "reboot", "remote-init", "ansible-inventory", "ssh", "run"] as const;

export function MachineRunsPage() {
  const { t } = useI18n();
  const { name: rawName } = useParams<{ name: string }>();
  const name = decodeSegment(rawName);
  const [actionFilter, setActionFilter] = useState("");
  const [turn, setTurn] = useState(0);
  const [state, setState] = useState<{
    runs?: MachineRun[];
    loading: boolean;
    errorKind: "forbidden" | "not-found" | "unavailable" | null;
  }>({ loading: true, errorKind: null });

  useEffect(() => {
    let stale = false;
    setState((prev) => ({ runs: prev.runs, loading: true, errorKind: null }));
    api.machineRunsOf(name, actionFilter ? { action: actionFilter } : undefined).then(
      (res) => {
        if (!stale) setState({ runs: res.runs, loading: false, errorKind: null });
      },
      (err) => {
        if (!stale) setState({ loading: false, errorKind: readErrorKind(err) });
      },
    );
    return () => {
      stale = true;
    };
  }, [name, actionFilter, turn]);

  const reload = () => setTurn((v) => v + 1);
  const runs = state.runs ?? [];

  const filterControl = (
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
  );

  return (
    <>
      <PageHeader
        title={t("mach.runs.machineTitle", { name })}
        description={t("mach.runs.machineSub")}
        icon={History}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mach.runs.reload")}</ActionText>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/machines/${encodeURIComponent(name)}`}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("mach.act.backMachine")}</ActionText>
              </Link>
            </Button>
          </div>
        }
      />

      {state.loading ? (
        <Skeleton className="h-48 w-full" />
      ) : state.errorKind === "forbidden" ? (
        <EmptyNote
          className="max-w-none"
          icon={ShieldAlert}
          title={t("mach.forbiddenTitle")}
          body={t("mach.forbiddenBody")}
        />
      ) : state.errorKind === "unavailable" ? (
        <EmptyNote
          className="max-w-none"
          icon={TriangleAlert}
          title={t("mach.unavailableTitle")}
          body={t("mach.unavailableBody")}
          action={
            <Button type="button" variant="outline" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              {t("app.retry")}
            </Button>
          }
        />
      ) : state.errorKind === "not-found" ? (
        <EmptyNote
          className="max-w-none"
          icon={Server}
          title={t("mach.notFoundTitle")}
          body={t("mach.notFoundBody", { name })}
          action={
            <Button variant="primary" asChild>
              <Link href="/machines">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("mach.backList")}
              </Link>
            </Button>
          }
        />
      ) : runs.length > 0 ? (
        <div style={enter(1)} className="enter-rise min-w-0">
          <MachineRunsTable runs={runs} singleMachine headerActions={filterControl} />
        </div>
      ) : (
        <div style={enter(1)} className="enter-rise flex flex-col gap-3">
          <div className="flex justify-end">{filterControl}</div>
          <EmptyNote
            className="max-w-none"
            icon={History}
            title={t("mach.runs.emptyTitle")}
            body={t("mach.runs.emptyBody")}
          />
        </div>
      )}
    </>
  );
}
