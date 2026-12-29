/**
 * Logs of the web (`/logs`, spec 0034, US-004; spec 0111): full-width list of
 * all runs that changed the machine, newest first, in a `DataGrid` where the
 * entire row opens the dedicated run page (`/logs/:run`). A run that ends
 * while the page is open arrives through the `operations` topic and enters the
 * list without a reload.
 *
 * Key: `u` reads again.
 */
import { useEffect, useId, useMemo } from "react";
import { FileClock, History, Package, RefreshCw, ScrollText } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { OperationMessage } from "../../lib/types.ts";
import { parseRun, type RunName } from "./model.ts";

addWebMessages({
  "pt-BR": {
    "logs.c.date": "Data",
    "logs.c.command": "Comando",
    "logs.c.file": "Arquivo",
  },
  en: {
    "logs.c.date": "Date",
    "logs.c.command": "Command",
    "logs.c.file": "File",
  },
});

export function LogsPage() {
  const { t, language } = useI18n();
  const runsId = useId();
  const data = useResource(() => api.logs(), []);
  const { reload } = data;

  // A run that ended is a new log.
  const pushed = useTopic<OperationMessage>("operations");
  const ended = pushed && pushed.data.status !== "running" ? `${pushed.data.id}:${pushed.data.seq}` : undefined;
  useEffect(() => {
    if (ended) reload();
  }, [ended, reload]);

  const runs = useMemo(() => (data.data?.runs ?? []).map(parseRun), [data.data?.runs]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reload]);

  const columns = useMemo<GridColumn<RunName>[]>(
    () => [
      {
        id: "at",
        header: t("logs.c.date"),
        accessorFn: (run) => run.at ?? run.file,
        nowrap: true,
        cell: (cell) => {
          const run = cell.row.original;
          return (
            <span className="num inline-flex items-center gap-1.5">
              <FileClock size={13} aria-hidden="true" className="shrink-0 text-muted" />
              <span>{run.at ? dateTime(run.at, language) : run.file}</span>
            </span>
          );
        },
      },
      {
        id: "command",
        header: t("logs.c.command"),
        accessorKey: "command",
        grow: true,
        cell: (cell) => <span className="font-mono text-sm">{cell.row.original.command}</span>,
      },
      {
        id: "file",
        header: t("logs.c.file"),
        accessorKey: "file",
        wide: true,
        cell: (cell) => <span className="font-mono text-xs text-ink-2">{cell.row.original.file}</span>,
      },
    ],
    [t, language],
  );

  return (
    <>
      <PageHeader
        title={t("tab.logs")}
        description={t("sub.logs")}
        actions={
          <Button onClick={reload}>
            <RefreshCw size={16} aria-hidden="true" />
            <ActionText>{t("mod.reload")}</ActionText>
          </Button>
        }
      />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!data.data}
        skeleton={<GridSkeleton columns={3} rows={8} />}
        error={t("logs.error")}
        onRetry={reload}
        empty={!runs.length}
        whenEmpty={
          <EmptyNote
            icon={ScrollText}
            title={t("logs.none")}
            body={t("logs.noneBody")}
            action={
              <Link href="/inventory" className={buttonVariants({ className: "no-underline" })}>
                <Package size={16} aria-hidden="true" />
                {t("logs.openInventory")}
              </Link>
            }
          />
        }
      >
        <Panel aria-labelledby={runsId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-col">
          <PanelHeader id={runsId} title={t("logs.runs")} icon={History} />
          <DataGrid
            flush
            label={t("logs.runs")}
            columns={columns}
            rows={runs}
            rowId={(run) => run.file}
            href={(run) => `/logs/${encodeURIComponent(run.file)}`}
            link="at"
          />
        </Panel>
      </RegionState>
    </>
  );
}
