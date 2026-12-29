/**
 * Local SSH keys table for `/machines/keys` (spec 0118, T059, AC-037).
 *
 * Lists public/private key metadata from `~/.ssh` without ever reading private
 * key bytes. Omits columns empty across all rows and switches to stacked cards
 * below `lg`.
 */
import { useMemo } from "react";
import { KeyRound } from "lucide-react";
import { DataGrid, type GridColumn } from "../data/DataGrid.tsx";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { CopyCommand } from "../ui/copy.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedLocalKey } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface LocalKeysTableProps {
  keys: ManagedLocalKey[];
}

export function LocalKeysTable({ keys }: LocalKeysTableProps) {
  const { t } = useI18n();
  const hasMachines = keys.some((k) => k.machines.length > 0);

  const columns = useMemo<GridColumn<ManagedLocalKey>[]>(() => {
    const list: GridColumn<ManagedLocalKey>[] = [
      {
        id: "name",
        header: t("mach.keys.col.name"),
        accessorKey: "name",
        nowrap: true,
        cell: (cell) => <span className="font-mono text-sm font-medium text-ink">{cell.row.original.name}</span>,
      },
      {
        id: "type",
        header: t("mach.keys.col.type"),
        accessorKey: "type",
        nowrap: true,
        cell: (cell) => <span className="font-mono text-xs text-ink-2">{cell.row.original.type}</span>,
      },
      {
        id: "fingerprint",
        header: t("mach.keys.col.fingerprint"),
        accessorKey: "fingerprint",
        grow: true,
        cell: (cell) => (
          <code className="block max-w-64 truncate font-mono text-xs text-ink-2" title={cell.row.original.fingerprint}>
            {cell.row.original.fingerprint}
          </code>
        ),
      },
      {
        id: "protection",
        header: t("mach.keys.col.protection"),
        accessorFn: (k) =>
          k.publicOnly
            ? t("mach.keys.publicOnly")
            : k.hasPassphrase
              ? t("mach.keys.protected")
              : t("mach.keys.unprotected"),
        nowrap: true,
        cell: (cell) => {
          const k = cell.row.original;
          if (k.publicOnly) return <StatusBadge tone="warn">{t("mach.keys.publicOnly")}</StatusBadge>;
          return (
            <StatusBadge tone={k.hasPassphrase ? "ok" : "off"}>
              {k.hasPassphrase ? t("mach.keys.protected") : t("mach.keys.unprotected")}
            </StatusBadge>
          );
        },
      },
      {
        id: "agent",
        header: t("mach.keys.col.agent"),
        accessorFn: (k) => (k.inAgent ? t("mach.keys.inAgent") : t("mach.keys.outAgent")),
        nowrap: true,
        cell: (cell) => {
          const k = cell.row.original;
          return (
            <StatusBadge tone={k.inAgent ? "ok" : "off"}>
              {k.inAgent ? t("mach.keys.inAgent") : t("mach.keys.outAgent")}
            </StatusBadge>
          );
        },
      },
    ];

    if (hasMachines) {
      list.push({
        id: "machines",
        header: t("mach.keys.col.machines"),
        accessorFn: (k) => k.machines.join(", ") || "—",
        cell: (cell) => (
          <span className="font-mono text-xs text-ink-2">{cell.row.original.machines.join(", ") || "—"}</span>
        ),
      });
    }

    return list;
  }, [t, hasMachines]);

  return (
    <Panel aria-labelledby="sv-mach-keys-table">
      <PanelHeader id="sv-mach-keys-table" title={t("mach.keys.title")} icon={KeyRound} />

      <div className="hidden lg:block">
        <DataGrid flush label={t("mach.keys.title")} columns={columns} rows={keys} rowId={(k) => k.name} />
      </div>

      <ul className="flex flex-col divide-y divide-rule lg:hidden">
        {keys.map((k) => (
          <li key={k.name} className="flex flex-col gap-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-mono text-sm font-medium text-ink">{k.name}</span>
                <span className="ml-2 font-mono text-xs text-muted">{k.type}</span>
              </div>
              {k.publicOnly ? (
                <StatusBadge tone="warn">{t("mach.keys.publicOnly")}</StatusBadge>
              ) : (
                <StatusBadge tone={k.inAgent ? "ok" : "off"}>
                  {k.inAgent ? t("mach.keys.inAgent") : t("mach.keys.outAgent")}
                </StatusBadge>
              )}
            </div>
            <CopyCommand command={k.fingerprint} label={k.name} />
            {k.machines.length > 0 ? (
              <p className="font-mono text-xs text-muted">{k.machines.join(", ")}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
