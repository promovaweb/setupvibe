/**
 * Docker local log history source detail (`/docker/logs/history/:kind/:ref`,
 * spec 0115, AC-018, AC-019, AC-020, T029, T030).
 *
 * Shows source metadata, last collection error, recorded gaps, available UTC
 * days (each linking to `/docker/logs/history/:kind/:ref/:day`), and actions to
 * edit retention, disable (preserving saved files), or clear history with typed
 * confirmation.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, History, Lock, Pencil, Play, Plus, RefreshCw, ScrollText, Settings, Square, Trash2, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { bytes, dateTime, shortDate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerLogHistoryDay, DockerLogHistoryKind, DockerLogHistorySourceDetail } from "../../lib/types.ts";
import { GapNotice, LogHistoryClearDialog, LogHistoryDisableDialog, LogHistoryEnableDialog, SensitiveDataNotice } from "./LogHistoryDialogs.tsx";
import { logHistoryDayHref, logHistoryHref, logsHref, useLogHistoryParams } from "./routes.ts";
import "./log-history-messages.ts";

type ReadState =
  | { state: "loading" }
  | { state: "ready"; detail: DockerLogHistorySourceDetail }
  | { state: "not_found" }
  | { state: "off" }
  | { state: "error"; message?: string };

export function LogHistorySourcePage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const { kind, ref } = useLogHistoryParams();
  const enabled = session?.dockerEnabled ?? false;

  const summaryId = useId();
  const daysId = useId();

  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [dialog, setDialog] = useState<"edit" | "disable" | "clear">();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading((current) => (current.state === "ready" ? current : { state: "loading" }));
    api.dockerLogHistorySource(kind, ref).then(
      (detail) => {
        if (!stale) setReading({ state: "ready", detail });
      },
      (error: unknown) => {
        if (stale) return;
        const code = error instanceof ApiError ? error.code : "";
        const status = error instanceof ApiError ? error.status : 0;
        setReading(
          code === "docker_disabled"
            ? { state: "off" }
            : status === 404 || code === "not_found"
              ? { state: "not_found" }
              : { state: "error", message: error instanceof ApiError ? error.message : undefined },
        );
      },
    );
    return () => {
      stale = true;
    };
  }, [enabled, kind, ref, turn]);

  const source = reading.state === "ready" ? reading.detail.source : undefined;
  const days = reading.state === "ready" ? reading.detail.days : [];
  const gaps = reading.state === "ready" ? reading.detail.gaps : [];
  const displayName = source?.source_key ?? ref;

  const dayColumns = useMemo<GridColumn<DockerLogHistoryDay>[]>(
    () => [
      {
        id: "day",
        header: t("dk.lh.col.day"),
        accessorKey: "day",
        grow: true,
        nowrap: true,
        cell: (c) => <span className="font-mono font-medium">{c.row.original.day}</span>,
      },
      {
        id: "line_count",
        header: t("dk.lh.col.lines"),
        accessorKey: "line_count",
        nowrap: true,
        cell: (c) => <span className="num">{c.row.original.line_count.toLocaleString(language)}</span>,
      },
      {
        id: "size_bytes",
        header: t("dk.lh.size"),
        accessorKey: "size_bytes",
        nowrap: true,
        cell: (c) => <span className="num">{bytes(c.row.original.size_bytes, language)}</span>,
      },
      {
        id: "range",
        header: t("dk.lh.col.range"),
        accessorFn: (row) => row.first_ts ?? "",
        wide: true,
        nowrap: true,
        cell: (c) => {
          const first = shortDate(c.row.original.first_ts ?? undefined, language);
          const last = shortDate(c.row.original.last_ts ?? undefined, language);
          if (!first && !last) return "—";
          return (
            <span className="num text-xs text-ink-2">
              {first || "—"} – {last || "—"}
            </span>
          );
        },
      },
    ],
    [t, language],
  );

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
      <PageHeader
        title={displayName}
        icon={History}
        meta={
          source ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="ok">{t(`dk.lh.kind.${source.kind}`)}</StatusBadge>
              <StatusBadge tone={source.enabled ? "ok" : "off"}>
                {t(source.enabled ? "dk.lh.status.enabled" : "dk.lh.status.disabled")}
              </StatusBadge>
              <span className="font-mono text-xs text-ink-2">
                {t("dk.lh.retentionDays", { days: source.retention_days })}
              </span>
            </div>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={logHistoryHref()}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.lh.backToList")}
              </Link>
            </Button>
            {source ? (
              <>
                <Button variant="outline" asChild>
                  <Link href={logsHref(source.kind, source.target_id ?? source.source_key)}>
                    <ScrollText size={16} aria-hidden="true" />
                    <ActionText>{t("dk.lh.liveLogs")}</ActionText>
                  </Link>
                </Button>
                <Button type="button" variant="outline" onClick={() => setDialog("edit")}>
                  {source.enabled ? <Pencil size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {t(source.enabled ? "dk.lh.editAction" : "dk.lh.enableAction")}
                </Button>
                {source.enabled ? (
                  <Button type="button" variant="outline" onClick={() => setDialog("disable")}>
                    <Square size={16} aria-hidden="true" />
                    {t("dk.lh.disableAction")}
                  </Button>
                ) : null}
                <Button type="button" variant="danger" onClick={() => setDialog("clear")}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("dk.lh.clearAction")}
                </Button>
              </>
            ) : null}
            {enabled && reading.state !== "off" ? (
              <Button type="button" onClick={() => setTurn((v) => v + 1)}>
                <RefreshCw size={16} aria-hidden="true" />
                <ActionText>{t("mod.reload")}</ActionText>
              </Button>
            ) : null}
          </div>
        }
      />

      {!enabled || reading.state === "off" ? (
        <EmptyNote
          className="max-w-none"
          icon={Lock}
          title={t("dk.off")}
          body={t("module.dockerOffHint")}
          action={
            <Link href="/settings#acessos" data-hit className={buttonVariants({ className: "no-underline" })}>
              <Settings size={16} aria-hidden="true" />
              {t("module.openSettings")}
            </Link>
          }
        />
      ) : reading.state === "loading" ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-gutter">
          <div className="rounded-lg border border-rule bg-raised p-4">
            <Skeleton className="mb-3 h-5 w-40" />
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          </div>
          <GridSkeleton columns={4} />
        </div>
      ) : reading.state === "not_found" ? (
        <EmptyNote
          className="max-w-none"
          icon={History}
          title={t("dk.lh.notFoundTitle")}
          body={t("dk.lh.notFoundBody", { ref })}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => setDialog("edit")}>
                <Plus size={16} aria-hidden="true" />
                {t("dk.lh.enableAction")}
              </Button>
              <Link href={logHistoryHref()} data-hit className={buttonVariants({ className: "no-underline" })}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("dk.lh.backToList")}
              </Link>
            </div>
          }
        />
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.lh.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
      ) : source ? (
        <>
          <SensitiveDataNotice warning={reading.detail.sensitive_data_warning} />

          {source.last_error ? (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-error-line bg-error-soft px-3.5 py-2.5 text-sm text-error">
              <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold">{t("dk.lh.lastError")}: </span>
                <span className="break-words font-mono text-xs">{source.last_error}</span>
              </div>
            </div>
          ) : null}

          <Panel aria-labelledby={summaryId} style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id={summaryId} title={t("dk.lh.sourceSummary")} icon={History} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  [t("dk.lh.kind"), t(`dk.lh.kind.${source.kind}`)],
                  [t("dk.lh.retention"), t("dk.lh.retentionDays", { days: source.retention_days })],
                  [t("dk.lh.totalLines"), <span key="lines" className="num">{source.total_lines.toLocaleString(language)}</span>],
                  [t("dk.lh.size"), <span key="size" className="num">{bytes(source.total_bytes, language)}</span>],
                  [t("dk.lh.days"), <span key="days" className="num">{source.days_count}</span>],
                  [
                    t("dk.lh.lastCollected"),
                    source.last_collected_at ? (
                      <time key="lc" dateTime={source.last_collected_at}>
                        {dateTime(source.last_collected_at, language)}
                      </time>
                    ) : (
                      "—"
                    ),
                  ],
                ]}
              />
            </div>
          </Panel>

          <GapNotice gaps={gaps} />

          {days.length ? (
            <Panel aria-labelledby={daysId} style={enter(2)} className="enter-rise flex h-auto min-w-0 flex-1 flex-col">
              <PanelHeader id={daysId} title={t("dk.lh.days")} icon={CalendarDays} />
              <DataGrid
                flush
                label={t("dk.lh.days")}
                columns={dayColumns}
                rows={days}
                rowId={(row) => row.day}
                href={(row) => logHistoryDayHref(source.kind, source.source_key, row.day)}
                link="day"
              />
            </Panel>
          ) : (
            <EmptyNote className="max-w-none" icon={CalendarDays} title={t("dk.lh.noDaysTitle")} body={t("dk.lh.noDaysBody")} />
          )}
        </>
      ) : null}

      {dialog === "edit" ? (
        <LogHistoryEnableDialog
          fixedKind={source?.kind ?? kind}
          fixedRef={source?.source_key ?? ref}
          initialRetention={source?.retention_days ?? 7}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {dialog === "disable" && source ? (
        <LogHistoryDisableDialog
          kind={source.kind}
          sourceKey={source.source_key}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {dialog === "clear" && source ? (
        <LogHistoryClearDialog
          kind={source.kind}
          sourceKey={source.source_key}
          onClose={(changed) => {
            setDialog(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </div>
  );
}
