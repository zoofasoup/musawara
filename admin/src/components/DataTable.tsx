// The site's table: tinted header, hairline rows, numbers right-aligned in tabular figures, a row you can click, an empty row.
// Columns say what to show; the table decides how. Wide tables scroll inside their own box; `hideBelow` drops secondary
// columns on narrow screens. Optional: sortable headers (`sort` + `onSort`, order with lib/tableSort), a totals row (a
// column's `total`), rows that open into child rows (`subRows`, drawn with `DataTableRow` so they share the columns),
// `compact` spacing for dense numbers and `bare` inside a card that already has a frame. The sales data-grid is separate.

import type { CSSProperties, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "../context/LangContext";
import { cn } from "@/lib/utils";
import type { SortState } from "@/lib/tableSort";

export type Column<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Numbers and money: right-aligned, tabular figures, never wrapped. */
  numeric?: boolean;
  /** Hide this column below the given breakpoint. */
  hideBelow?: "sm" | "md" | "lg" | "xl";
  className?: string;
  /** The header sorts by this column (the table needs `sort` and `onSort`). */
  sortable?: boolean;
  /** This column's cell in the totals row; any column with a total adds the row. */
  total?: ReactNode;
};

const HIDE = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" } as const;

const cellCls = <T,>(c: Column<T>, compact?: boolean) =>
  cn(compact ? "px-3 py-2.5" : "px-4 py-3", c.numeric && "tnum whitespace-nowrap text-right", c.hideBelow && HIDE[c.hideBelow], c.className);

/** One body row with the table's columns: DataTable draws its rows with it, and `subRows` uses it for child rows. */
export function DataTableRow<T>({ columns, row, onClick, compact, className, style }: { columns: Column<T>[]; row: T; onClick?: () => void; compact?: boolean; className?: string; style?: CSSProperties }) {
  return (
    <tr onClick={onClick} style={style} className={cn("text-ink", onClick && "cursor-pointer hover:bg-surface2/50", className)}>
      {columns.map((c) => <td key={c.key} className={cellCls(c, compact)}>{c.cell(row)}</td>)}
    </tr>
  );
}

export function DataTable<T>({ columns, rows, getKey, onRowClick, empty = "Nothing to show.", sort, onSort, subRows, compact, bare, className }: {
  columns: Column<T>[];
  rows: T[];
  getKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
  sort?: SortState;
  onSort?: (key: string) => void;
  /** Rows drawn right under a row (expanded children); return `DataTableRow`s or full-width `<tr>`s. */
  subRows?: (row: T) => ReactNode;
  compact?: boolean;
  bare?: boolean;
  className?: string;
}) {
  const t = useT();
  const label = (h: ReactNode) => (typeof h === "string" ? t(h) : h);
  const hasTotals = columns.some((c) => c.total !== undefined);
  return (
    <div className={cn("overflow-x-auto", !bare && "rounded-2xl border border-border/70 bg-surface shadow-[var(--shadow-soft)]", className)}>
      <table className="w-full min-w-[22rem] text-left text-sm">
        <thead className="bg-surface2 text-xs text-muted">
          <tr>
            {columns.map((c) => {
              const sortable = c.sortable && onSort;
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={sortable ? (active ? (sort!.dir === 1 ? "ascending" : "descending") : "none") : undefined}
                  className={cn(compact ? "px-3 py-2" : "px-4 py-2.5", "font-medium", c.numeric && "text-right", c.hideBelow && HIDE[c.hideBelow])}
                >
                  {sortable ? (
                    <Button variant="ghost" onClick={() => onSort(c.key)} className={cn("-mx-1 h-auto gap-1 px-1 py-0 text-xs font-medium hover:bg-transparent hover:text-ink2", active ? "text-ink2" : "text-muted")}>
                      {label(c.header)}
                      <span aria-hidden className={cn("w-2", !active && "opacity-0")}>{active && sort!.dir === 1 ? "↑" : "↓"}</span>
                    </Button>
                  ) : label(c.header)}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((r) => {
            const key = getKey(r);
            const row = <DataTableRow key={key} columns={columns} row={r} compact={compact} onClick={onRowClick ? () => onRowClick(r) : undefined} />;
            if (!subRows) return row;
            return [row, <SubRows key={`${key}-sub`}>{subRows(r)}</SubRows>];
          })}
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-xs text-muted">{label(empty)}</td></tr>
          )}
        </tbody>
        {hasTotals && rows.length > 0 && (
          <tfoot className="border-t border-border/70 bg-surface2/50 text-sm font-medium text-ink">
            <tr>{columns.map((c) => <td key={c.key} className={cellCls(c, compact)}>{c.total}</td>)}</tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

const SubRows = ({ children }: { children: ReactNode }) => <>{children}</>;
