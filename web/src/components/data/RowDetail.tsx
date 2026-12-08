/**
 * Detail of a row of a table (spec 0046, FR-009): every column of the row,
 * with its header as the label, in the side detail of the list. A column the
 * width hides (`wide`, under 40rem) or that lives only here (`detail`) is
 * always one click away, by mouse or keyboard: the row is a link to
 * `?row=<id>`, `Enter` opens it and `Esc` closes it.
 *
 * The value is the same cell the table draws, so the detail never words a
 * datum differently from the table.
 */
import type { ReactNode } from "react";
import type { GridColumn } from "./DataGrid.tsx";
import { DetailPanel, Facts } from "./DetailPanel.tsx";

/** The raw value of a column for a row: its accessor function or its key. */
function rawOf<T>(column: GridColumn<T>, row: T): unknown {
  const def = column as { accessorFn?: (row: T, index: number) => unknown; accessorKey?: string };
  if (def.accessorFn) return def.accessorFn(row, 0);
  if (def.accessorKey) return (row as Record<string, unknown>)[def.accessorKey];
  return undefined;
}

/** What the table shows in the cell of a column, outside the table. */
export function cellOf<T>(column: GridColumn<T>, row: T): ReactNode {
  const raw = rawOf(column, row);
  if (typeof column.cell === "function") return (column.cell as (context: unknown) => ReactNode)({ row: { original: row }, getValue: () => raw });
  return raw === null || raw === undefined ? undefined : String(raw);
}

/** The header of a column as text. */
export const headerOf = <T,>(column: GridColumn<T>) => (typeof column.header === "string" ? column.header : column.id ?? "");

interface RowDetailProps<T> {
  title: string;
  row: T;
  columns: ReadonlyArray<GridColumn<T>>;
  closeHref: string;
  closeLabel: string;
  footer?: ReactNode;
}

export function RowDetail<T>({ title, row, columns, closeHref, closeLabel, footer }: RowDetailProps<T>) {
  return (
    <DetailPanel title={title} closeHref={closeHref} closeLabel={closeLabel} footer={footer}>
      <Facts short rows={columns.map((column) => [headerOf(column), cellOf(column, row)] as const)} />
    </DetailPanel>
  );
}
