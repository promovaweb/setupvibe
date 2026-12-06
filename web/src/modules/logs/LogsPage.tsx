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
import { useEffect, useMemo } from "react";
import { Link } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { dateTime, dayMonth } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { LogEvent, OperationMessage } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { parseRun, STRIP } from "./model.ts";

const TONES: Record<string, Tone> = { ok: "ok", fail: "error", skip: "off", start: "off", info: "off" };
type Row = LogEvent & { n: string };

export function LogsPage() {
  const { t, language } = useI18n();
  const url = useUrlState();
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
  const label = (run: (typeof runs)[number]) => (run.at ? `${dateTime(run.at, language)} · ${run.command}` : run.command);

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
      { id: "item", header: t("logs.c.item"), accessorKey: "item", wide: true, cell: (cell) => <span className="font-mono text-sm">{cell.row.original.item}</span> },
      { id: "action", header: t("logs.c.action"), accessorKey: "action" },
    ],
    [t],
  );

  return (
    <>
      <PageHeader title={t("tab.logs")} description={t("sub.logs")} actions={<Button onClick={reload}>{t("mod.reload")}</Button>} />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!data.data}
        skeleton={<GridSkeleton columns={4} />}
        error={t("logs.error")}
        onRetry={reload}
        empty={!runs.length}
        whenEmpty={
          <EmptyNote
            title={t("logs.none")}
            body={t("logs.noneBody")}
            action={
              <Link href="/inventory" className={buttonVariants({})}>
                {t("logs.openInventory")}
              </Link>
            }
          />
        }
      >
        <nav aria-label={t("logs.last")} className="flex gap-1 overflow-x-auto pb-1">
          {runs
            .slice(0, STRIP)
            .reverse()
            .map((run) => (
              <Link
                key={run.file}
                href={url.href({ run: run.file })}
                aria-label={label(run)}
                title={label(run)}
                aria-current={run.file === current ? "true" : undefined}
                className={cn(
                  "num flex min-w-12 flex-1 flex-col items-center gap-0.5 border-t-2 border-rule px-1 pt-1.5 pb-1 text-xs text-ink-2 no-underline transition-colors duration-(--dur-micro) hover:border-muted hover:text-ink",
                  run.file === current && "border-accent font-semibold text-ink hover:border-accent",
                )}
              >
                <span aria-hidden="true">{run.at ? dayMonth(run.at, language) : "·"}</span>
                <span aria-hidden="true" className="font-mono">
                  {run.command}
                </span>
              </Link>
            ))}
        </nav>
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <nav aria-label={t("logs.runs")} className="flex max-h-[32rem] w-full shrink-0 flex-col overflow-y-auto lg:w-72">
            {runs.map((run) => (
              <Link
                key={run.file}
                href={url.href({ run: run.file })}
                aria-current={run.file === current ? "true" : undefined}
                className={cn("flex items-baseline justify-between gap-3 rounded-sm px-3 py-2 text-sm text-ink no-underline hover:bg-paper-2", run.file === current && "bg-paper-3 font-semibold hover:bg-paper-3")}
              >
                <span className="num min-w-0 truncate">{run.at ? dateTime(run.at, language) : run.file}</span>
                <span className="shrink-0 font-mono whitespace-nowrap text-ink-2">{run.command}</span>
              </Link>
            ))}
          </nav>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {data.data?.failed ? (
              <p role="status" className="text-sm text-error">
                {t(data.data.failed === 1 ? "logs.failedOne" : "logs.failedMany", { n: data.data.failed })}
              </p>
            ) : null}
            {rows.length ? (
              <DataGrid label={t("logs.events")} columns={columns} rows={rows} rowId={(row) => row.n} detail={(row) => (row.status === "fail" && row.message ? <span className="font-mono text-sm break-words text-error">{row.message}</span> : null)} />
            ) : (
              <EmptyNote title={t("logs.noEvents")} />
            )}
          </div>
        </div>
      </RegionState>
    </>
  );
}
