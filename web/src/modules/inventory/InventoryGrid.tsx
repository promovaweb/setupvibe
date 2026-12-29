/**
 * Table of the items of the Inventory (spec 0034, FR-001 and the CRUD
 * contract): mark, ID, name, status, installed version and pinned version.
 * The whole row opens the drawer of the item and its name is the link
 * (spec 0052); the last column holds
 * the buttons of the row (spec 0042, FR-004).
 */
import { useMemo } from "react";
import { DataGrid, type GridColumn, type GridSelection } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryItem } from "../../lib/types.ts";
import { RowActions } from "./RowActions.tsx";
import { toneOf, type Verb } from "./model.ts";

interface InventoryGridProps {
  items: readonly InventoryItem[];
  activeId?: string;
  /** The side detail is open: the name column steps out, since the panel heads with the name and the id says almost the same (Hallmark sweep of spec 0042). */
  narrow?: boolean;
  href(item: InventoryItem): string;
  linkState?(item: InventoryItem): Record<string, unknown> | undefined;
  selection: GridSelection;
  onAction(verb: Verb, ids: string[]): void;
  /** Inside the card of the list, under its header (spec 0046). */
  flush?: boolean;
}

/** A version in one cell: a Git commit pinned as a version shows its first seven characters, with the whole hash in the title. */
function version(value: string | null | undefined) {
  if (!value) return "—";
  return /^[0-9a-f]{40}$/.test(value) ? <span title={value}>{value.slice(0, 7)}</span> : value;
}

export function InventoryGrid({ items, activeId, narrow = false, href, linkState, selection, onAction, flush }: InventoryGridProps) {
  const { t } = useI18n();
  const columns = useMemo<GridColumn<InventoryItem>[]>(
    () => [
      // Beside the open detail the grid is narrow: the name leaves, and the installed version stays for a wide screen only (the detail shows it).
      { id: "id", header: t("inv.c.id"), accessorKey: "id", cell: (cell) => <span className="font-mono text-sm">{cell.row.original.id}</span> },
      ...(narrow ? [] : [{ id: "name", header: t("inv.c.name"), accessorKey: "name", wide: true, grow: true } as GridColumn<InventoryItem>]),
      {
        id: "status",
        header: t("inv.status"),
        accessorKey: "status",
        cell: (cell) => (
          // On a phone the longest status takes two lines inside its pill instead of going under the button of the row.
          <span className="whitespace-nowrap">
            <StatusBadge tone={toneOf(cell.row.original.status)} className="max-sm:h-auto max-sm:min-h-5 max-sm:py-px max-sm:text-left max-sm:leading-tight max-sm:whitespace-normal">{t(`status.${cell.row.original.status}`)}</StatusBadge>
          </span>
        ),
      },
      { id: "installed", header: t("inv.installedVersion"), accessorFn: (item) => item.installed ?? "", cell: (cell) => version(cell.row.original.installed), numeric: true, ...(narrow ? { detail: true } : { wide: true }) },
      { id: "pinned", header: t("inv.pinned"), accessorKey: "version", cell: (cell) => version(cell.row.original.version), numeric: true, wide: true },
    ],
    [t, narrow],
  );
  return (
    <DataGrid
      flush={flush}
      label={t("inv.items")}
      columns={columns}
      rows={items}
      rowId={(item) => item.id}
      activeId={activeId}
      href={href}
      linkState={linkState}
      link={narrow ? "id" : "name"}
      selection={selection}
      actions={(item) => <RowActions item={item} onAction={onAction} detailHref={href(item)} detailState={linkState?.(item)} />}
      actionsLabel={t("inv.rowActions")}
    />
  );
}
