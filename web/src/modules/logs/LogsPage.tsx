/**
 * Logs of the web (spec 0034, US-004): the runs that changed the machine.
 * A strip with the last sixteen, the list of all of them, newest first, and
 * the events of the chosen run (`?run=`), with the error under the event
 * that failed. A run that ends while the page is open arrives through the
 * `operations` topic and enters the list without a reload.
 *
 * Keys, as in the TUI: `j` and `k` move to the next and the previous run,
 * `u` reads again.
 */
import { useEffect, useId, useMemo } from "react";
import { FileClock, History, ListTree, Package, RefreshCw, ScrollText, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { Distribution, type PartTone } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { LogEvent, OperationMessage } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { parseRun } from "./model.ts";

const TONES: Record<string, Tone> = { ok: "ok", fail: "error", skip: "off", start: "off", info: "off" };
/** Order and colour of the states in the summary of a run. */
const PARTS: ReadonlyArray<[status: string, tone: PartTone]> = [
  ["ok", "ok"],
  ["fail", "error"],
  ["skip", "off"],
  ["start", "accent"],
  ["info", "accent"],
];
type Row = LogEvent & { n: string };

/** The screen while the runs are read: the list of runs beside the events. */
function LogsSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter lg:grid-cols-[18rem_minmax(0,1fr)] 3xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div data-skeleton-cell="" className="flex flex-col gap-2 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-28" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-2.5 w-full" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

export function LogsPage() {
  const { t, language } = useI18n();
  const url = useUrlState();
  const summaryId = useId();
  const runsId = useId();
  const chosen = url.get("run") ?? undefined;
  const data = useResource(() => api.logs(chosen), [chosen]);
  const { reload } = data;

  // A run that ended is a new log.
  const pushed = useTopic<OperationMessage>("operations");
  const ended = pushed && pushed.data.status !== "running" ? `${pushed.data.id}:${pushed.data.seq}` : undefined;
  useEffect(() => {
    if (ended) reload();
  }, [ended, reload]);

  const runs = useMemo(() => (data.data?.runs ?? []).map(parseRun), [data.data?.runs]);
  const current = data.data?.run ?? null;
  const rows = useMemo<Row[]>(() => (data.data?.events ?? []).map((event, index) => ({ ...event, n: String(index) })), [data.data?.events]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      const index = runs.findIndex((run) => run.file === current);
      if (event.key === "j" && runs[index + 1]) url.set({ run: runs[index + 1]!.file }, { replace: true });
      else if (event.key === "k" && runs[index - 1]) url.set({ run: runs[index - 1]!.file }, { replace: true });
      else if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const columns = useMemo<GridColumn<Row>[]>(
    () => [
      { id: "time", header: t("logs.c.time"), accessorKey: "time", cell: (cell) => <span className="num">{cell.row.original.time}</span> },
      { id: "status", header: t("inv.status"), accessorKey: "status", cell: (cell) => <StatusBadge tone={TONES[cell.row.original.status] ?? "off"}>{t(`op.step.${cell.row.original.status}`)}</StatusBadge> },
      { id: "item", header: t("logs.c.item"), accessorKey: "item", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.item}</span> },
      { id: "action", header: t("logs.c.action"), accessorKey: "action", grow: true },
    ],
    [t],
  );

  return (
    <>
      <PageHeader title={t("tab.logs")} description={t("sub.logs")} actions={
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
        skeleton={<LogsSkeleton />}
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
        {/* The runs beside the events of the chosen one, in two cards of the same height (spec 0045, FR-001 and FR-006): the list holds every run, so no second strip repeats the latest ones. */}
        <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter lg:grid-cols-[18rem_minmax(0,1fr)] 3xl:grid-cols-[22rem_minmax(0,1fr)]">
          <Panel aria-labelledby={runsId} className="flex min-w-0 flex-col overflow-hidden">
            <PanelHeader id={runsId} title={t("logs.runs")} icon={History} />
            <nav aria-label={t("logs.runs")} className="flex max-h-[32rem] w-full flex-col gap-0.5 overflow-y-auto p-2 pt-3 lg:max-h-[calc(100dvh-13rem)]">
              {runs.map((run) => (
                <Link
                  key={run.file}
                  href={url.href({ run: run.file })}
                  aria-current={run.file === current ? "true" : undefined}
                  className={cn("flex flex-col gap-0.5 rounded-md px-3 py-2 text-sm text-ink no-underline transition-colors duration-(--dur-micro) hover:bg-well active:bg-paper-2", run.file === current && "bg-accent-soft font-semibold hover:bg-accent-soft")}
                >
                  <span className="num flex items-center gap-1.5">
                    <FileClock size={13} aria-hidden="true" className="shrink-0 text-muted" />
                    <span className="truncate">{run.at ? dateTime(run.at, language) : run.file}</span>
                  </span>
                  <span className="font-mono text-xs font-normal text-ink-2">{run.command}</span>
                </Link>
              ))}
            </nav>
          </Panel>
          <Panel aria-labelledby={summaryId} className="flex min-w-0 flex-col">
            <PanelHeader id={summaryId} title={t("logs.summary")} icon={FileClock}>
              {data.data?.failed ? (
                <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-error">
                  <TriangleAlert size={14} aria-hidden="true" />
                  {t(data.data.failed === 1 ? "logs.failedOne" : "logs.failedMany", { n: data.data.failed })}
                </p>
              ) : null}
            </PanelHeader>
            {rows.length ? (
              <>
                <div className="p-4 pb-1">
                  {/* How the events of the run below split by state: a count of the same rows. */}
                  <Distribution label={t("logs.summary")} parts={PARTS.map(([status, tone]) => ({ key: status, label: t(`op.step.${status}`), value: rows.filter((row) => row.status === status).length, tone })).filter((part) => part.value > 0 || part.key === "ok" || part.key === "fail")} />
                </div>
                <DataGrid flush label={t("logs.events")} columns={columns} rows={rows} rowId={(row) => row.n} detail={(row) => (row.status === "fail" && row.message ? <span className="font-mono text-sm break-words text-error">{row.message}</span> : null)} />
              </>
            ) : (
              <EmptyNote
                framed={false}
                className="p-4"
                icon={ListTree}
                title={t("logs.noEvents")}
                body={t("logs.noEventsWhy")}
                action={
                  <Button onClick={reload}>
                    <RefreshCw size={16} aria-hidden="true" />
                    {t("mod.reload")}
                  </Button>
                }
              />
            )}
          </Panel>
        </div>
      </RegionState>
    </>
  );
}
