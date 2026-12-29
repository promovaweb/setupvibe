/**
 * The table of every list of the web (spec 0034, FR-002 and NFR-003), on
 * `@tanstack/react-table`: sorting by column, selection with a switch per
 * row and one for the visible rows, and the keyboard of a grid.
 *
 * Selection (spec 0044, FR-002): every on and off of the web is a Switch,
 * the rows of a grid included. A switch has no partial state, so the one of
 * the header is on only when every visible row is marked, and the counter
 * beside it ("3 de 84") tells a partial selection. Turning it on marks the
 * visible rows; turning it off clears them.
 *
 * Keyboard: the arrows move between rows, `Home` and `End` go to the ends,
 * `Enter` opens the row and the space bar marks it. One row at a time is in
 * the tab order. A row with `href` is a link: the cell of the `link` column
 * holds the anchor, and a click anywhere on the row follows it.
 *
 * A column marked `wide` hides under 40rem and one marked `detail` is
 * never in the table: both are in the detail of the row (RowDetail,
 * spec 0046, FR-009), so every grid that hides a column gives its rows an
 * address.
 *
 * The table scrolls sideways inside its own box, so a narrow screen never
 * scrolls the page. The lists of the product stay in the hundreds of rows,
 * so every row is rendered and the header stays fixed while the box scrolls.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { Skeleton } from "../ui/misc.tsx";
import { Switch } from "../ui/switch.tsx";

export type GridColumn<T> = ColumnDef<T, any> & {
  /** Right-aligned, tabular figures. */
  numeric?: boolean;
  /** Hidden below 40rem. */
  wide?: boolean;
  /** The one column that takes the width the others leave, such as the name. */
  grow?: boolean;
  /** Never breaks in two lines, such as a date. */
  nowrap?: boolean;
  /**
   * Lives only in the detail of the row, never in the table (spec 0046,
   * FR-008): what does not answer the task of the view, such as a hash or a
   * second wording of the state. A table keeps up to six data columns.
   */
  detail?: boolean;
};

export interface GridSelection {
  selected: ReadonlySet<string>;
  onChange(next: Set<string>): void;
  /** Accessible name of the switch of a row. */
  rowLabel(id: string): string;
  allLabel: string;
  /** Rows the switch of the header reaches; without it, every row. A row left out can still be marked by its own switch. */
  reach?(id: string): boolean;
}

interface DataGridProps<T> {
  label: string;
  columns: ReadonlyArray<GridColumn<T>>;
  rows: readonly T[];
  rowId(row: T): string;
  /** Row whose detail is open. */
  activeId?: string;
  /** Address of the row; the whole row follows it. */
  href?(row: T): string;
  /** Optional history state passed when following `href` (spec 0111). */
  linkState?(row: T): Record<string, unknown> | undefined;
  /** Id of the column whose cell holds the anchor of the row. */
  link?: string;
  selection?: GridSelection;
  /** Cell at the end of each row, for its menu of actions. */
  actions?(row: T): ReactNode;
  actionsLabel?: string;
  /** Extra line under a row, such as the error of a failed event. */
  detail?(row: T): ReactNode;
  /** Inside a Panel, under its title: the table brings no border, corner or surface of its own. */
  flush?: boolean;
  className?: string;
}


export function DataGrid<T>({ label, columns, rows, rowId, activeId, href, linkState, link, selection, actions, actionsLabel, detail, flush, className }: DataGridProps<T>) {
  const { t } = useI18n();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [, navigate] = useLocation();
  const body = useRef<HTMLTableSectionElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // The rows enter in sequence once. After that the table is settled: a row a filter or a live reading brings is simply there.
  useEffect(() => {
    const timer = setTimeout(() => root.current?.setAttribute("data-settled", ""), 900);
    return () => clearTimeout(timer);
  }, []);
  const [focused, setFocused] = useState<string>();
  const data = useMemo(() => [...rows], [rows]);
  const shown = useMemo(() => columns.filter((column) => !column.detail), [columns]);
  const table = useReactTable({
    data,
    columns: shown as ColumnDef<T, any>[],
    state: { sorting },
    onSortingChange: setSorting,
    getRowId: rowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const model = table.getRowModel().rows;
  const ids = model.map((row) => row.id);
  const tabStop = focused && ids.includes(focused) ? focused : activeId && ids.includes(activeId) ? activeId : ids[0];
  const reached = selection?.reach ? ids.filter((id) => selection.reach!(id)) : ids;
  const allMarked = !!selection && reached.length > 0 && reached.every((id) => selection.selected.has(id));
  const markedCount = selection ? ids.filter((id) => selection.selected.has(id)).length : 0;

  const toggle = (id: string) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    selection.onChange(next);
  };
  const toggleAll = () => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const id of reached) {
      if (allMarked) next.delete(id);
      else next.add(id);
    }
    selection.onChange(next);
  };

  const focusRow = (index: number) => {
    const row = body.current?.querySelectorAll<HTMLTableRowElement>("tr[data-row]")[Math.max(0, Math.min(ids.length - 1, index))];
    row?.focus();
  };
  const onKey = (event: KeyboardEvent<HTMLTableRowElement>, index: number, row: T, id: string) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowDown") focusRow(index + 1);
    else if (event.key === "ArrowUp") focusRow(index - 1);
    else if (event.key === "Home") focusRow(0);
    else if (event.key === "End") focusRow(ids.length - 1);
    else if (event.key === "Enter" && href) navigate(href(row), { state: linkState?.(row) });
    else if (event.key === " " && selection) toggle(id);
    else return;
    event.preventDefault();
  };

  const count = shown.length + (selection ? 1 : 0) + (actions ? 1 : 0);
  return (
    <div ref={root} data-flush={flush ? "" : undefined} className={cn("relative max-w-full overflow-x-auto", flush ? "mt-3 rounded-b-lg border-t border-rule" : "rounded-lg border border-rule bg-raised", className)}>
      <table role="grid" aria-label={label} aria-rowcount={ids.length + 1} className="w-full border-collapse text-left text-sm">
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id} className="border-b border-rule bg-well">
              {selection ? (
                <th scope="col" className="w-10 px-3 py-2 font-normal max-sm:px-1.5 @max-4xl:px-2">
                  <span className="flex items-center gap-2">
                    <Switch size="sm" aria-label={selection.allLabel} checked={allMarked} onCheckedChange={toggleAll} disabled={reached.length === 0} />
                    {/* Beside the switch only when the table has room for it (a container of 64rem or more): narrower, the columns keep the width and the count stays for a screen reader. */}
                    <span data-selection-count="" className="num text-xs whitespace-nowrap text-ink-2 max-sm:sr-only @max-5xl:sr-only">
                      {t("grid.count", { n: markedCount, m: ids.length })}
                    </span>
                  </span>
                </th>
              ) : null}
              {group.headers.map((header) => {
                const column = header.column.columnDef as GridColumn<T>;
                const sorted = header.column.getIsSorted();
                const title = flexRender(column.header, header.getContext());
                return (
                  <th
                    key={header.id}
                    scope="col"
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : header.column.getCanSort() ? "none" : undefined}
                    data-grow={column.grow ? "" : undefined}
                    className={cn("h-10 px-3 font-medium whitespace-nowrap text-ink-2 max-sm:px-1.5 @max-4xl:px-2", flush && "first:pl-4 last:pr-4", column.numeric && "text-right", column.wide && "hidden sm:table-cell", column.grow && "w-full")}
                  >
                    {header.column.getCanSort() ? (
                      // 32 px tall inside the 40 px header: the control height of app UI, with no change to the row (Hallmark sweep of spec 0042).
                      <button type="button" onClick={header.column.getToggleSortingHandler()} className={cn("inline-flex h-8 items-center gap-1 rounded-sm font-medium hover:text-ink active:text-ink", column.numeric && "flex-row-reverse")}>
                        {title}
                        {sorted === "asc" ? <ArrowUp size={14} aria-hidden="true" /> : sorted === "desc" ? <ArrowDown size={14} aria-hidden="true" /> : <ChevronsUpDown size={14} aria-hidden="true" className="text-muted" />}
                      </button>
                    ) : (
                      title
                    )}
                  </th>
                );
              })}
              {actions ? (
                <th scope="col" className="sticky right-0 w-12 border-l border-rule bg-well px-3">
                  <span className="sr-only">{actionsLabel}</span>
                </th>
              ) : null}
            </tr>
          ))}
        </thead>
        <tbody ref={body} className="rows-enter">
          {model.map((row, index) => {
            const marked = selection?.selected.has(row.id) ?? false;
            const active = row.id === activeId;
            const extra = detail?.(row.original);
            return [
              <tr
                key={row.id}
                data-row={row.id}
                tabIndex={row.id === tabStop ? 0 : -1}
                data-marked={marked ? "" : undefined}
                aria-selected={selection ? marked : undefined}
                aria-current={active ? "true" : undefined}
                onFocus={(event) => {
                  if (event.target === event.currentTarget) setFocused(row.id);
                }}
                onKeyDown={(event) => onKey(event, index, row.original, row.id)}
                onClick={(event) => {
                  if (!href || (event.target as HTMLElement).closest("a,button,input,label,[role=menu]")) return;
                  navigate(href(row.original), { state: linkState?.(row.original) });
                }}
                className={cn(
                  "border-b border-rule bg-raised outline-2 -outline-offset-2 outline-transparent transition-colors duration-(--dur-micro) last:border-b-0 focus-visible:outline-focus",
                  href && "cursor-pointer hover:bg-well active:bg-paper-2",
                  marked && !active && "bg-well",
                  active && "bg-accent-soft hover:bg-accent-soft",
                  extra && "border-b-0",
                )}
              >
                {selection ? (
                  <td className="w-10 px-3 max-sm:px-1.5 @max-4xl:px-2">
                    {/* The switch is 16px tall and its tap target 44px, through a pseudo-element: the row keeps its 40px. */}
                    <span className="flex min-h-10 items-center">
                      <Switch size="sm" aria-label={selection.rowLabel(row.id)} checked={marked} onCheckedChange={() => toggle(row.id)} />
                    </span>
                  </td>
                ) : null}
                {row.getVisibleCells().map((cell) => {
                  const column = cell.column.columnDef as GridColumn<T>;
                  const content = flexRender(column.cell, cell.getContext());
                  return (
                    <td key={cell.id} className={cn("h-10 px-3 py-1.5 align-middle max-sm:px-1.5 @max-4xl:px-2", flush && "first:pl-4 last:pr-4", column.numeric && "num text-right whitespace-nowrap", column.nowrap && "whitespace-nowrap", column.wide && "hidden sm:table-cell")}>
                      {href && cell.column.id === link ? (
                        <Link href={href(row.original)} state={linkState?.(row.original)} tabIndex={-1} className="font-medium text-ink no-underline hover:underline">
                          {content}
                        </Link>
                      ) : (
                        content
                      )}
                    </td>
                  );
                })}
                {actions ? <td className="sticky right-0 w-12 border-l border-rule bg-inherit px-1 text-right max-sm:px-0.5">{actions(row.original)}</td> : null}
              </tr>,
              extra ? (
                <tr key={`${row.id}-detail`} className="border-b border-rule last:border-b-0">
                  <td colSpan={count} className={cn("px-3 pb-2 text-sm", flush && "px-4")}>
                    {extra}
                  </td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Outline of a table that is loading: the real number of columns over a few rows. */
export function GridSkeleton({ columns, rows = 6 }: { columns: number; rows?: number }) {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-lg border border-rule bg-raised">
      <div className="h-10 border-b border-rule bg-well" />
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex h-10 items-center gap-4 border-b border-rule px-3 last:border-b-0">
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className={cn("h-3", column === 1 ? "flex-[2]" : "flex-1")} />
          ))}
        </div>
      ))}
    </div>
  );
}
