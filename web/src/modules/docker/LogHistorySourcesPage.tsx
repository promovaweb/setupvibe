/**
 * Docker local log history sources list (`/docker/logs/history`, spec 0115,
 * AC-018, AC-020, T029).
 *
 * Displays the sensitive-data warning, global disk usage meter against the cap,
 * and a full-width DataGrid (including the `ID` column) of configured sources.
 * Clicking a row opens `/docker/logs/history/:kind/:ref` with no query string.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { Ellipsis, History, Lock, Pencil, Play, Plus, RefreshCw, Settings, Square, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, GridSkeleton, type GridColumn } from "../../components/data/DataGrid.tsx";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { DropdownMenu, ErrorNote, Panel, PanelHeader, toneOf } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { bytes, dateTime, shortDate } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { DockerLogHistorySource, DockerLogHistorySourcesData } from "../../lib/types.ts";
import { LogHistoryClearDialog, LogHistoryDisableDialog, LogHistoryEnableDialog, SensitiveDataNotice } from "./LogHistoryDialogs.tsx";
import { logHistorySourceHref } from "./routes.ts";
import "./log-history-messages.ts";

type ReadState =
  | { state: "loading" }
  | { state: "ready"; data: DockerLogHistorySourcesData }
  | { state: "off" }
  | { state: "error"; message?: string };

export function LogHistorySourcesPage() {
  const { t, language } = useI18n();
  const { session } = useApp();
  const listId = useId();
  const enabled = session?.dockerEnabled ?? false;

  const [reading, setReading] = useState<ReadState>({ state: "loading" });
  const [turn, setTurn] = useState(0);
  const [enabling, setEnabling] = useState(false);
  const [editing, setEditing] = useState<DockerLogHistorySource>();
  const [disabling, setDisabling] = useState<DockerLogHistorySource>();
  const [clearing, setClearing] = useState<DockerLogHistorySource>();

  useEffect(() => {
    if (!enabled) {
      setReading({ state: "off" });
      return;
    }
    let stale = false;
    setReading((current) => (current.state === "ready" ? current : { state: "loading" }));
    api.dockerLogHistorySources().then(
      (data) => {
        if (!stale) setReading({ state: "ready", data });
      },
      (error: unknown) => {
        if (stale) return;
        const code = error instanceof ApiError ? error.code : "";
        setReading(
          code === "docker_disabled"
            ? { state: "off" }
            : { state: "error", message: error instanceof ApiError ? error.message : undefined },
        );
      },
    );
    return () => {
      stale = true;
    };
  }, [enabled, turn]);

  const columns = useMemo<GridColumn<DockerLogHistorySource>[]>(
    () => [
      {
        id: "id",
        header: t("dk.lh.col.id"),
        accessorKey: "id",
        nowrap: true,
        cell: (c) => <span className="font-mono text-xs text-ink-2">#{c.row.original.id}</span>,
      },
      {
        id: "source_key",
        header: t("dk.lh.col.source"),
        accessorKey: "source_key",
        grow: true,
        cell: (c) => (
          <div className="min-w-0">
            <span title={c.row.original.source_key} className="block truncate font-medium">
              {c.row.original.source_key}
            </span>
            {c.row.original.last_error ? (
              <span className="block truncate text-xs text-error" title={c.row.original.last_error}>
                {c.row.original.last_error}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: "kind",
        header: t("dk.lh.kind"),
        accessorKey: "kind",
        nowrap: true,
        cell: (c) => t(`dk.lh.kind.${c.row.original.kind}`),
      },
      {
        id: "enabled",
        header: t("dk.c.state"),
        accessorKey: "enabled",
        nowrap: true,
        cell: (c) => (
          <StatusBadge tone={c.row.original.enabled ? "ok" : "off"}>
            {t(c.row.original.enabled ? "dk.lh.status.enabled" : "dk.lh.status.disabled")}
          </StatusBadge>
        ),
      },
      {
        id: "retention_days",
        header: t("dk.lh.retention"),
        accessorKey: "retention_days",
        nowrap: true,
        cell: (c) => <span className="num">{t("dk.lh.retentionDays", { days: c.row.original.retention_days })}</span>,
      },
      {
        id: "last_collected_at",
        header: t("dk.lh.lastCollected"),
        accessorKey: "last_collected_at",
        wide: true,
        nowrap: true,
        cell: (c) => {
          const iso = c.row.original.last_collected_at;
          const text = shortDate(iso ?? undefined, language);
          return text ? <time dateTime={iso ?? undefined} title={dateTime(iso ?? undefined, language)}>{text}</time> : "—";
        },
      },
      {
        id: "total_bytes",
        header: t("dk.lh.size"),
        accessorKey: "total_bytes",
        nowrap: true,
        cell: (c) => <span className="num">{bytes(c.row.original.total_bytes, language)}</span>,
      },
    ],
    [t, language],
  );

  const data = reading.state === "ready" ? reading.data : undefined;
  const sources = data?.sources ?? [];
  const activeCount = sources.filter((item) => item.enabled).length;
  const usagePercent = data && data.max_bytes > 0 ? Math.min(100, Math.round((data.total_bytes / data.max_bytes) * 100)) : 0;

  return (
    <div data-layout="fluid" className="flex min-w-0 flex-1 flex-col gap-gutter">
      <PageHeader
        title={t("dk.lh.title")}
        description={t("dk.lh.sub")}
        icon={History}
        actions={
          enabled && reading.state !== "off" ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => setEnabling(true)}>
                <Plus size={16} aria-hidden="true" />
                {t("dk.lh.enableAction")}
              </Button>
              <Button onClick={() => setTurn((v) => v + 1)}>
                <RefreshCw size={16} aria-hidden="true" />
                <ActionText>{t("mod.reload")}</ActionText>
              </Button>
            </div>
          ) : undefined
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
        <GridSkeleton columns={6} />
      ) : reading.state === "error" ? (
        <ErrorNote message={t("dk.lh.error")} hint={reading.message} retryLabel={t("app.retry")} onRetry={() => setTurn((v) => v + 1)} />
      ) : (
        <>
          <SensitiveDataNotice warning={data?.sensitive_data_warning} />

          <SummaryStrip
            label={t("dk.lh.usage")}
            style={enter(1)}
            className="enter-rise"
            figures={[
              { label: t("dk.lh.sources"), value: sources.length },
              { label: t("dk.lh.activeSources"), value: activeCount },
              { label: t("dk.lh.usage"), value: bytes(data?.total_bytes ?? 0, language) },
              { label: t("dk.lh.cap"), value: `${data?.max_mb ?? 500} MB` },
            ]}
          >
            <MeterRow
              bare
              label={t("dk.lh.usage")}
              meterLabel={t("dk.lh.usage")}
              value={t("dk.lh.usageSummary", {
                used: bytes(data?.total_bytes ?? 0, language),
                max: `${data?.max_mb ?? 500} MB`,
                percent: usagePercent,
              })}
              percent={usagePercent}
              tone={toneOf(usagePercent)}
            />
          </SummaryStrip>

          {sources.length ? (
            <Panel aria-labelledby={listId} style={enter(2)} className="enter-rise flex h-auto min-w-0 flex-1 flex-col">
              <PanelHeader id={listId} title={t("dk.lh.sources")} icon={History} />
              <DataGrid
                flush
                label={t("dk.lh.sources")}
                columns={columns}
                rows={sources}
                rowId={(row) => `${row.kind}:${row.source_key}`}
                href={(row) => logHistorySourceHref(row.kind, row.source_key)}
                link="source_key"
                actionsLabel={t("mod.actions")}
                actions={(row) => (
                  <DropdownMenu
                    label={t("mod.actionsOf", { name: row.source_key })}
                    trigger={<Ellipsis size={16} aria-hidden="true" />}
                    items={[
                      {
                        label: row.enabled ? t("dk.lh.editAction") : t("dk.lh.enableAction"),
                        icon: row.enabled ? Pencil : Play,
                        onSelect: () => setEditing(row),
                      },
                      ...(row.enabled
                        ? [{ label: t("dk.lh.disableAction"), icon: Square, onSelect: () => setDisabling(row) }]
                        : []),
                      { label: t("dk.lh.clearAction"), icon: Trash2, onSelect: () => setClearing(row) },
                    ]}
                  />
                )}
              />
            </Panel>
          ) : (
            <EmptyNote
              className="max-w-none"
              icon={History}
              title={t("dk.lh.emptyTitle")}
              body={t("dk.lh.emptyBody")}
              action={
                <Button variant="primary" onClick={() => setEnabling(true)}>
                  <Plus size={16} aria-hidden="true" />
                  {t("dk.lh.enableAction")}
                </Button>
              }
            />
          )}
        </>
      )}

      {enabling ? (
        <LogHistoryEnableDialog
          onClose={(changed) => {
            setEnabling(false);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {editing ? (
        <LogHistoryEnableDialog
          fixedKind={editing.kind}
          fixedRef={editing.source_key}
          initialRetention={editing.retention_days}
          onClose={(changed) => {
            setEditing(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {disabling ? (
        <LogHistoryDisableDialog
          kind={disabling.kind}
          sourceKey={disabling.source_key}
          onClose={(changed) => {
            setDisabling(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}

      {clearing ? (
        <LogHistoryClearDialog
          kind={clearing.kind}
          sourceKey={clearing.source_key}
          onClose={(changed) => {
            setClearing(undefined);
            if (changed) setTurn((v) => v + 1);
          }}
        />
      ) : null}
    </div>
  );
}
