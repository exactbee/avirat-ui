import type { Column, Row, RowData, Table } from "@tanstack/react-table";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    /** Plain-text name, used for phones, CSV headers, agents and announcements. */
    label?: string;
    align?: "start" | "end" | "center";
    /** Adds a filter for this column to the Filters panel. */
    filter?: "text" | "select" | "range";
    /** Lets people edit this column's cells (needs onCellEdit on the grid). */
    editable?: boolean | ((row: TData) => boolean);
    /** The editor to show. Defaults to "number" for numbers, else "text". */
    editor?: "text" | "number" | "select";
    /** Choices for editor: "select". Filters use the column's own values. */
    options?: string[];
    /** Turns a value into plain text for CSV, phones and agents. */
    format?: (value: TValue) => string;
    /** Leave the column out of CSV exports. */
    exportable?: boolean;
  }
}

/** Ids of the columns the grid adds itself. */
export const SELECT_COL = "__select";
export const EXPAND_COL = "__expand";
export const isOwnColumn = (id: string) => id.startsWith("__");

/** The plain-text name of a column. */
export function columnLabel<T>(column: Column<T, unknown>): string {
  const meta = column.columnDef.meta;
  if (meta?.label) return meta.label;
  const h = column.columnDef.header;
  return typeof h === "string" ? h : column.id;
}

/** A cell's value as plain text, through the column's format when it has one. */
export function plainValue<T>(row: Row<T>, column: Column<T, unknown>): string {
  const v = row.getValue<unknown>(column.id);
  const fmt = column.columnDef.meta?.format as ((value: unknown) => string) | undefined;
  if (fmt) return fmt(v);
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

/** Every leaf (data) row in view order: filtered and sorted, through any grouping, ignoring pages and virtual scroll. */
export function leafRows<T>(table: Table<T>): Row<T>[] {
  const out: Row<T>[] = [];
  const walk = (rows: Row<T>[]) => {
    for (const r of rows) {
      if (r.getIsGrouped()) walk(r.subRows);
      else {
        out.push(r);
        if (r.subRows.length) walk(r.subRows);
      }
    }
  };
  walk(table.getSortedRowModel().rows);
  return out;
}

/** Columns that go into CSV and agent reads: visible, in display order, not the grid's own. */
export function dataColumns<T>(table: Table<T>) {
  return table.getVisibleLeafColumns().filter((c) => !isOwnColumn(c.id) && c.columnDef.meta?.exportable !== false);
}

function csvCell(text: string) {
  // Spreadsheets run cells that start with these as formulas; a leading ' keeps them as text.
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The whole view (every filtered, sorted row, not just the page on screen) as CSV text. */
export function toCsv<T>(table: Table<T>, options: { selectedOnly?: boolean; rows?: Row<T>[] } = {}): string {
  const cols = dataColumns(table);
  let rows = options.rows ?? leafRows(table);
  if (options.selectedOnly) rows = rows.filter((r) => r.getIsSelected());
  const lines = [cols.map((c) => csvCell(columnLabel(c))).join(",")];
  for (const r of rows) lines.push(cols.map((c) => csvCell(plainValue(r, c))).join(","));
  return lines.join("\r\n") + "\r\n";
}

/** Saves CSV text as a file in the browser. */
export function downloadCsv(csv: string, fileName: string) {
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  a.style.display = "none";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const nf = new Intl.NumberFormat();

/** The table's state as one plain sentence, for screen readers and agents. */
export function summarize<T>(table: Table<T>, opts: { caption: string; virtual: boolean; paged: boolean }): string {
  const s = table.getState();
  const total = table.getCoreRowModel().rows.length;
  const matching = leafRows(table).length;
  const parts: string[] = [];
  const filtered = Boolean(s.globalFilter) || s.columnFilters.length > 0;
  parts.push(filtered ? `${nf.format(matching)} of ${nf.format(total)} rows match` : `${nf.format(total)} rows`);
  const name = (id: string) => {
    const c = table.getColumn(id);
    return c ? columnLabel(c) : id;
  };
  if (s.sorting.length)
    parts.push("sorted by " + s.sorting.map((x) => `${name(x.id)} ${x.desc ? "descending" : "ascending"}`).join(", then "));
  const filters: string[] = [];
  if (s.globalFilter) filters.push(`search "${String(s.globalFilter)}"`);
  for (const f of s.columnFilters) {
    const v = f.value;
    if (Array.isArray(v)) {
      const [lo, hi] = v as [number | undefined, number | undefined];
      filters.push(`${name(f.id)} ${lo != null ? `from ${lo}` : ""}${lo != null && hi != null ? " " : ""}${hi != null ? `to ${hi}` : ""}`.trim());
    } else filters.push(`${name(f.id)} is "${String(v)}"`);
  }
  if (filters.length) parts.push("filtered by " + filters.join(", "));
  if (s.grouping.length) parts.push("grouped by " + s.grouping.map(name).join(", then "));
  if (opts.paged) parts.push(`page ${s.pagination.pageIndex + 1} of ${Math.max(1, table.getPageCount())}`);
  else if (opts.virtual) parts.push("all rows in one scrolling list");
  const sel = Object.keys(s.rowSelection).filter((k) => s.rowSelection[k]).length;
  if (sel) parts.push(`${nf.format(sel)} selected`);
  const hidden = table.getAllLeafColumns().filter((c) => !isOwnColumn(c.id) && !c.getIsVisible()).length;
  if (hidden) parts.push(`${hidden} column${hidden === 1 ? "" : "s"} hidden`);
  return `${opts.caption}: ${parts.join(", ")}.`;
}
