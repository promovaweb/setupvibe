/**
 * Dedicated full-page detail of one log run (`/logs/:run`, spec 0111).
 *
 * Displays `PageHeader` with Back and Reload actions below the band, the
 * status distribution summary and the full-width events `DataGrid` (with the
 * error under any failed event). Keys `j` and `k` step to the next and
 * previous run, and `u` reloads.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import { ArrowLeft, FileClock, ListTree, RefreshCw, ScrollText, TriangleAlert } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge, type Tone } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { Distribution, type PartTone } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api, ApiError } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { LogEvent, OperationMessage } from "../../lib/types.ts";
import { decodeSegment } from "../../lib/url.ts";
import { parseRun } from "./model.ts";

addWebMessages({
  "pt-BR": {
    "logs.back": "Voltar",
    "logs.notFound": "Execução não encontrada",
    "logs.notFoundWhy": "Não existe log de execução chamado {run}.",
  },
  en: {
    "logs.back": "Back",
    "logs.notFound": "Run not found",
    "logs.notFoundWhy": "No run log named {run} exists.",
  },
});

const TONES: Record<string, Tone> = { ok: "ok", fail: "error", skip: "off", start: "off", info: "off" };
const PARTS: ReadonlyArray<[status: string, tone: PartTone]> = [
  ["ok", "ok"],
  ["fail", "error"],
  ["skip", "off"],
  ["start", "accent"],
  ["info", "accent"],
];
type Row = LogEvent & { n: string };

export function LogRunPage() {
  const { t, language } = useI18n();
  const [, navigate] = useLocation();
  const { run: rawRun } = useParams<{ run: string }>();
  const summaryId = useId();
  const chosen = decodeSegment(rawRun);
  const [notFound, setNotFound] = useState(false);

  const data = useResource(async () => {
    setNotFound(false);
    try {
      return await api.logs(chosen);
    } catch (error) {
      if (chosen && error instanceof ApiError && (error.status === 400 || error.status === 404)) setNotFound(true);
      throw error;
    }
  }, [chosen]);
  const { reload } = data;

  const pushed = useTopic<OperationMessage>("operations");
  const ended = pushed && pushed.data.status !== "running" ? `${pushed.data.id}:${pushed.data.seq}` : undefined;
  useEffect(() => {
    if (ended) reload();
  }, [ended, reload]);

  const runs = useMemo(() => (data.data?.runs ?? []).map(parseRun), [data.data?.runs]);
  const current = data.data?.run ?? chosen;
  const parsed = useMemo(() => parseRun(current), [current]);
  const rows = useMemo<Row[]>(() => (data.data?.events ?? []).map((event, index) => ({ ...event, n: String(index) })), [data.data?.events]);

  useLayoutEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      const index = runs.findIndex((run) => run.file === current);
      if (event.key === "j" && index >= 0 && runs[index + 1]) navigate(`/logs/${encodeURIComponent(runs[index + 1]!.file)}`, { replace: true });
      else if (event.key === "k" && index > 0 && runs[index - 1]) navigate(`/logs/${encodeURIComponent(runs[index - 1]!.file)}`, { replace: true });
      else if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runs, current, navigate, reload]);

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
      <PageHeader
        title={parsed.at ? dateTime(parsed.at, language) : chosen}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <code className="rounded-sm bg-well px-2 py-0.5 font-mono text-xs text-ink">{parsed.command}</code>
            <code className="font-mono text-xs text-muted">{chosen}</code>
          </div>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/logs">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("logs.back")}
              </Link>
            </Button>
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      {notFound ? (
        <EmptyNote
          className="max-w-none"
          icon={ScrollText}
          title={t("logs.notFound")}
          body={t("logs.notFoundWhy", { run: chosen })}
          action={
            <Button variant="primary" asChild>
              <Link href="/logs">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("logs.back")}
              </Link>
            </Button>
          }
        />
      ) : (
        <RegionState
          loading={data.loading}
          failed={data.failed}
          ready={!!data.data}
          skeleton={<GridSkeleton columns={4} rows={8} />}
          error={t("logs.error")}
          onRetry={reload}
        >
          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise flex h-auto min-w-0 flex-col">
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
                  <Distribution
                    label={t("logs.summary")}
                    parts={PARTS.map(([status, tone]) => ({
                      key: status,
                      label: t(`op.step.${status}`),
                      value: rows.filter((row) => row.status === status).length,
                      tone,
                    })).filter((part) => part.value > 0 || part.key === "ok" || part.key === "fail")}
                  />
                </div>
                <DataGrid
                  flush
                  label={t("logs.events")}
                  columns={columns}
                  rows={rows}
                  rowId={(row) => row.n}
                  detail={(row) => (row.status === "fail" && row.message ? <span className="font-mono text-sm break-words text-error">{row.message}</span> : null)}
                />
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
        </RegionState>
      )}
    </>
  );
}
