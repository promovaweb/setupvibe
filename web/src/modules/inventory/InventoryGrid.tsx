/**
 * Table of the items of the Inventory (spec 0034, FR-001 and the CRUD
 * contract): mark, ID, name, status, installed version and pinned version.
 * The whole row is the link to the detail of the item.
 */
import { useMemo } from "react";
import { DataGrid, type GridColumn, type GridSelection } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem } from "../../lib/types.ts";
import { toneOf } from "./model.ts";

interface InventoryGridProps {
  items: readonly InventoryItem[];
  activeId?: string;
  href(item: InventoryItem): string;
  selection: GridSelection;
}

/** A version in one cell: a Git commit pinned as a version shows its first seven characters, with the whole hash in the title. */
function version(value: string | null | undefined) {
  if (!value) return "—";
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

export function InventoryGrid({ items, activeId, href, selection }: InventoryGridProps) {
  const { t } = useI18n();
  const columns = useMemo<GridColumn<InventoryItem>[]>(
    () => [
      { id: "id", header: t("inv.c.id"), accessorKey: "id", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.id}</span> },
      { id: "name", header: t("inv.c.name"), accessorKey: "name", wide: true },
      {
        id: "status",
        header: t("inv.status"),
        accessorKey: "status",
        cell: (cell) => (
          <span className="whitespace-nowrap">
            <StatusBadge tone={toneOf(cell.row.original.status)}>{t(`status.${cell.row.original.status}`)}</StatusBadge>
          </span>
        ),
      },
      { id: "installed", header: t("inv.installedVersion"), accessorFn: (item) => item.installed ?? "", cell: (cell) => version(cell.row.original.installed), numeric: true, wide: true },
      { id: "pinned", header: t("inv.pinned"), accessorKey: "version", cell: (cell) => version(cell.row.original.version), numeric: true, wide: true },
    ],
    [t],
  );
  return <DataGrid label={t("inv.items")} columns={columns} rows={items} rowId={(item) => item.id} activeId={activeId} href={href} link="id" selection={selection} />;
}
