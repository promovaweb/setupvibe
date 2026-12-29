/**
 * Action history table for managed SSH machines (spec 0119, T044, AC-028).
 *
 * Uses `DataGrid flush` inside a `Panel` with mandatory ID column (`id`),
 * clean summary per machine, and full-row links to `/machines/:name/runs`
 * when viewing all machines. Renders stacked cards below `lg` to prevent
 * horizontal overflow at 390 px.
 */
import { useMemo } from "react";
import { History } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineRun } from "../../lib/types.ts";
import { formatRunDuration, runStateTone } from "../../modules/machines/model.ts";
import "../../modules/machines/messages.ts";

export interface MachineRunsTableProps {
  runs: MachineRun[];
  /** When true, omits the Machine column and row links (already on `/machines/:name/runs`). */
  singleMachine?: boolean;
  /** Optional header controls (e.g. local filters). */
  headerActions?: React.ReactNode;
}

export function MachineRunsTable({ runs, singleMachine = false, headerActions }: MachineRunsTableProps) {
  const { t, language } = useI18n();

  const actionLabel = (action: string) => {
    const key = `mach.runs.action.${action}`;
    const resolved = t(key);
    return resolved === key ? action : resolved;
  };

  const originLabel = (origin: string) => {
    const key = `mach.runs.origin.${origin}`;
    const resolved = t(key);
    return resolved === key ? origin : resolved;
  };

  const stateLabel = (state: string) => {
    const key = `mach.runs.state.${state}`;
    const resolved = t(key);
    return resolved === key ? state : resolved;
  };

  const columns = useMemo<GridColumn<MachineRun>[]>(() => {
    const list: GridColumn<MachineRun>[] = [
      {
        id: "id",
        header: t("mach.runs.col.id"),
        accessorFn: (r) => r.id.slice(0, 8),
        nowrap: true,
        cell: (cell) => (
          <span className="num font-mono text-xs text-ink" title={cell.row.original.id}>
            {cell.row.original.id.slice(0, 8)}
          </span>
        ),
      },
    ];

    if (!singleMachine) {
      list.push({
        id: "machine",
        header: t("mach.runs.col.machine"),
        accessorKey: "machine",
        nowrap: true,
        cell: (cell) => (
          <span className="font-mono text-sm font-medium text-ink">{cell.row.original.machine}</span>
        ),
      });
    }

    list.push(
      {
        id: "action",
        header: t("mach.runs.col.action"),
        accessorFn: (r) => actionLabel(r.action),
        nowrap: true,
        cell: (cell) => (
          <span className="text-sm text-ink">{actionLabel(cell.row.original.action)}</span>
        ),
      },
      {
        id: "state",
        header: t("mach.runs.col.state"),
        accessorFn: (r) => stateLabel(r.state),
        nowrap: true,
        cell: (cell) => {
          const r = cell.row.original;
          return (
            <StatusBadge tone={runStateTone(r.state)}>{stateLabel(r.state)}</StatusBadge>
          );
        },
      },
      {
        id: "summary",
        header: t("mach.runs.col.summary"),
        accessorKey: "summary",
        grow: true,
        cell: (cell) => (
          <span className="block max-w-md truncate text-sm text-ink-2" title={cell.row.original.summary}>
            {cell.row.original.summary || "—"}
          </span>
        ),
      },
      {
        id: "started",
        header: t("mach.runs.col.started"),
        accessorFn: (r) => dateTime(r.startedAt, language),
        nowrap: true,
        cell: (cell) => {
          const r = cell.row.original;
          return (
            <span className="text-xs text-ink-2" title={formatRunDuration(r.startedAt, r.finishedAt)}>
              {dateTime(r.startedAt, language)}
            </span>
          );
        },
      },
    );

    if (singleMachine) {
      list.push({
        id: "origin",
        header: t("mach.runs.col.origin"),
        accessorFn: (r) => originLabel(r.origin),
        nowrap: true,
        cell: (cell) => (
          <span className="font-mono text-xs text-muted">{originLabel(cell.row.original.origin)}</span>
        ),
      });
    }

    return list;
  }, [t, language, singleMachine]);

  return (
    <Panel aria-labelledby="sv-mach-runs-table">
      <PanelHeader id="sv-mach-runs-table" title={t("mach.runs.title")} icon={History}>
        {headerActions}
      </PanelHeader>

      <div className="hidden lg:block">
        <DataGrid
          flush
          label={t("mach.runs.title")}
          columns={columns}
          rows={runs}
          rowId={(r) => r.id}
          href={singleMachine ? undefined : (r) => `/machines/${encodeURIComponent(r.machine)}/runs`}
          link={singleMachine ? undefined : "id"}
        />
      </div>

      <ul className="flex flex-col divide-y divide-rule lg:hidden">
        {runs.map((r) => (
          <li key={r.id} className="relative flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {singleMachine ? (
                  <span className="text-sm font-medium text-ink">{actionLabel(r.action)}</span>
                ) : (
                  <Link
                    href={`/machines/${encodeURIComponent(r.machine)}/runs`}
                    className="inline-flex flex-wrap items-center gap-2 font-mono text-sm font-medium text-ink after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <span>{r.machine}</span>
                    <span className="font-sans text-xs font-normal text-ink-2">{actionLabel(r.action)}</span>
                  </Link>
                )}
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-xs text-muted">
                  <span>{r.id.slice(0, 8)}</span>
                  <span>{originLabel(r.origin)}</span>
                  <span>{dateTime(r.startedAt, language)}</span>
                </div>
              </div>
              <StatusBadge tone={runStateTone(r.state)}>{stateLabel(r.state)}</StatusBadge>
            </div>
            <p className="break-words text-sm text-ink-2">{r.summary || "—"}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
