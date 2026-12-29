/**
 * Managed SSH machines table with multi-selection switches (spec 0118, T058, AC-036).
 *
 * Uses `DataGrid flush` inside a `Panel` with mandatory ID column (`name`) and
 * full-row links to `/machines/:name`. Omits columns that are empty across all
 * rows, and renders stacked cards below the `lg` breakpoint to avoid clipping.
 */
import { useMemo } from "react";
import { Server } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn, type GridSelection } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { Switch } from "../ui/switch.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedMachine } from "../../lib/types.ts";
import { machineStateBadge } from "../../modules/machines/model.ts";
import "../../modules/machines/messages.ts";

export interface MachinesTableProps {
  machines: ManagedMachine[];
  selected?: ReadonlySet<string>;
  onSelectChange?: (next: Set<string>) => void;
}

export function MachinesTable({ machines, selected, onSelectChange }: MachinesTableProps) {
  const { t, language } = useI18n();
  const hasTags = machines.some((m) => m.tags.length > 0);
  const hasChecked = machines.some((m) => Boolean(m.lastCheckedAt));

  const selection: GridSelection | undefined =
    selected && onSelectChange
      ? {
          selected,
          onChange: onSelectChange,
          rowLabel: (id) => `${t("mach.title")}: ${id}`,
          allLabel: t("mach.title"),
        }
      : undefined;

  const columns = useMemo<GridColumn<ManagedMachine>[]>(() => {
    const list: GridColumn<ManagedMachine>[] = [
      {
        id: "id",
        header: t("mach.col.id"),
        accessorKey: "name",
        nowrap: true,
        cell: (cell) => <span className="num font-mono text-sm font-medium text-ink">{cell.row.original.name}</span>,
      },
      {
        id: "address",
        header: t("mach.col.address"),
        accessorFn: (m) => `${m.user}@${m.address}:${m.port}`,
        grow: true,
        cell: (cell) => {
          const m = cell.row.original;
          return (
            <span className="font-mono text-xs text-ink-2">
              {m.user}@{m.address}
              {m.port !== 22 ? `:${m.port}` : ""}
            </span>
          );
        },
      },
      {
        id: "state",
        header: t("mach.col.state"),
        accessorFn: (m) => t(machineStateBadge(m).key),
        nowrap: true,
        cell: (cell) => {
          const m = cell.row.original;
          const badge = machineStateBadge(m);
          return (
            <span className="flex flex-wrap items-center gap-1.5">
              <StatusBadge tone={badge.tone}>{t(badge.key)}</StatusBadge>
              {m.lastState?.tailscale?.state === "Running" ? (
                <StatusBadge tone="ok">{t("mach.tailscaleShort")}</StatusBadge>
              ) : null}
            </span>
          );
        },
      },
    ];

    if (hasTags) {
      list.push({
        id: "tags",
        header: t("mach.col.tags"),
        accessorFn: (m) => m.tags.join(", ") || "—",
        cell: (cell) => (
          <span className="font-mono text-xs text-ink-2">
            {cell.row.original.tags.join(", ") || "—"}
          </span>
        ),
      });
    }

    if (hasChecked) {
      list.push({
        id: "checked",
        header: t("mach.col.checked"),
        accessorFn: (m) => (m.lastCheckedAt ? dateTime(m.lastCheckedAt, language) : t("mach.state.never")),
        nowrap: true,
        cell: (cell) => {
          const m = cell.row.original;
          return (
            <span className="text-sm text-ink-2">
              {m.lastCheckedAt ? dateTime(m.lastCheckedAt, language) : t("mach.state.never")}
            </span>
          );
        },
      });
    }

    return list;
  }, [t, language, hasTags, hasChecked]);

  const toggleOne = (name: string, nextChecked: boolean) => {
    if (!selected || !onSelectChange) return;
    const copy = new Set(selected);
    if (nextChecked) copy.add(name);
    else copy.delete(name);
    onSelectChange(copy);
  };

  return (
    <Panel aria-labelledby="sv-mach-list-table">
      <PanelHeader id="sv-mach-list-table" title={t("mach.title")} icon={Server} />

      <div className="hidden lg:block">
        <DataGrid
          flush
          label={t("mach.title")}
          columns={columns}
          rows={machines}
          rowId={(m) => m.name}
          href={(m) => `/machines/${encodeURIComponent(m.name)}`}
          link="id"
          selection={selection}
        />
      </div>

      <ul className="flex flex-col divide-y divide-rule lg:hidden">
        {machines.map((m) => {
          const badge = machineStateBadge(m);
          return (
            <li key={m.name} className="relative flex items-start gap-3 p-4">
              {selected && onSelectChange ? (
                <div className="relative z-10 pt-0.5">
                  <Switch
                    size="sm"
                    checked={selected.has(m.name)}
                    onCheckedChange={(checked) => toggleOne(m.name, checked)}
                    aria-label={`${t("mach.title")}: ${m.name}`}
                  />
                </div>
              ) : null}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/machines/${encodeURIComponent(m.name)}`}
                      className="font-mono text-sm font-medium text-ink after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-focus"
                    >
                      {m.name}
                    </Link>
                    <p className="truncate font-mono text-xs text-ink-2">
                      {m.user}@{m.address}
                      {m.port !== 22 ? `:${m.port}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone={badge.tone}>{t(badge.key)}</StatusBadge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-2">
                  {m.lastState?.tailscale?.state === "Running" ? (
                    <StatusBadge tone="ok">{t("mach.tailscaleShort")}</StatusBadge>
                  ) : null}
                  {m.tags.length > 0 ? <span className="font-mono">{m.tags.join(", ")}</span> : null}
                  {m.lastCheckedAt ? <span>{dateTime(m.lastCheckedAt, language)}</span> : null}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
