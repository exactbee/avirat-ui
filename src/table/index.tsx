/**
 * @exactbee/avirat-ui/table — DataGrid, a themed, accessible data grid built on TanStack Table,
 * with TanStack Virtual for long lists.
 *
 *   bun add @tanstack/react-table@8 @tanstack/react-virtual@3
 *   import { DataGrid, createColumnHelper } from "@exactbee/avirat-ui/table";
 *
 * Both TanStack packages are optional peer dependencies: apps that never import this entry
 * don't need them. For small, static tables, `DataTable` and `Table` in the main entry
 * need nothing extra.
 */
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getFacetedMinMaxValues,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFilteredRowModel,
  getGroupedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Cell,
  type Column,
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnOrderState,
  type ColumnPinningState,
  type ColumnSizingState,
  type ExpandedState,
  type GroupingState,
  type Header,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type Table as TanTable,
  type VisibilityState,
} from "@tanstack/react-table";
import {
  measureElement as measureVirtualElement,
  useVirtualizer,
} from "@tanstack/react-virtual";
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import { useWebMCP } from "use-webmcp-tool";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { Button, Icon } from "../components/actions";
import { GridMenu } from "./menu";
import { Input, Segmented, Select, Slider } from "../components/forms";
import { Empty, Skeleton } from "../components/display";
import { Pagination } from "../components/navigation";
import {
  columnLabel,
  dataColumns,
  downloadCsv,
  EXPAND_COL,
  isOwnColumn,
  leafRows,
  plainValue,
  SELECT_COL,
  summarize,
  toCsv,
} from "./helpers";

export {
  createColumnHelper,
  type ColumnDef,
  type Row,
  type Table as TanStackTable,
} from "@tanstack/react-table";
export {
  toCsv,
  downloadCsv,
  summarize,
  leafRows,
  columnLabel,
  plainValue,
} from "./helpers";

/* ---------------- Types ---------------- */

export type DataGridState = {
  sorting: SortingState;
  columnFilters: ColumnFiltersState;
  globalFilter: string;
  pagination: PaginationState;
  columnVisibility: VisibilityState;
  columnOrder: ColumnOrderState;
  columnPinning: ColumnPinningState;
  columnSizing: ColumnSizingState;
  rowSelection: RowSelectionState;
  expanded: ExpandedState;
  grouping: GroupingState;
};

export type { GridRowRecord, GridSnapshot, GridBridge } from "./types";
import type { GridBridge, GridRowRecord, GridSnapshot } from "./types";

export type DataGridHandle<T> = GridBridge & { table: TanTable<T> };

export type DataGridProps<T> = AgentProps & {
  data: T[];
  columns: ColumnDef<T, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** A stable id for each row. Selection, editing and agents rely on it. */
  getRowId: (row: T, index: number) => string;
  /** The grid's name, shown above it and used as its accessible name. */
  caption: string;
  description?: ReactNode;
  /**
   * Virtual scrolling draws only the rows in view, so thousands of rows stay fast.
   * "auto" (default) turns it on above `virtualThreshold` rows; true or false forces it.
   * With it on, every row sits in one scrolling list instead of pages.
   */
  virtualize?: boolean | "auto";
  /** Row count above which "auto" switches virtual scrolling on. Default 100. */
  virtualThreshold?: number;
  /** Height of the scrolling area. Default min(70vh, 640px). */
  height?: number | string;
  /** Estimated row height in px, before rows are measured. Default 49 (37 when compact). */
  rowHeight?: number;
  /** Rows drawn above and below the visible window. Default 8. */
  overscan?: number;
  /** Rows per page when not virtual. Default 25. */
  pageSize?: number;
  pageSizes?: number[];
  selectable?: boolean;
  onSelectionChange?: (ids: string[]) => void;
  /** Extra content under a row, shown with its expand button. */
  renderDetail?: (row: T) => ReactNode;
  /** Nested rows (a tree). */
  getSubRows?: (row: T) => T[] | undefined;
  /** Shows a "Group by" picker for columns with enableGrouping: true or a select filter. */
  groupable?: boolean;
  /** Called when someone saves an edited cell. Update your data here. Without it, nothing is editable. */
  onCellEdit?: (
    rowId: string,
    columnId: string,
    value: string | number,
    row: T,
  ) => void | Promise<void>;
  /** Show the Export CSV button. Default true. */
  csv?: boolean;
  exportFileName?: string;
  loading?: boolean;
  /** Shown in place of the rows, with a Retry button when onRetry is set. */
  error?: ReactNode;
  onRetry?: () => void;
  empty?: ReactNode;
  /** Your own buttons, shown before the Filter and View menus (keep it to one or two). */
  toolbar?: ReactNode;
  /** Buttons for the selected rows. While any row is selected, a slim bar with these takes the toolbar's place. */
  bulkActions?: (selected: { ids: string[]; rows: T[] }) => ReactNode;
  /** Start with compact rows. People can switch row height in the View menu. */
  compact?: boolean;
  striped?: boolean;
  /** On narrow screens: keep the scrolling table (default) or stack each row as a card. Cards need virtual scroll off. */
  phoneLayout?: "scroll" | "cards";
  initialState?: Partial<DataGridState>;
  onStateChange?: (state: DataGridState) => void;
  /** Register WebMCP tools named `<agentId>-read-rows`, `-sort`, `-filter` and `-show-row`. Default true when agentId is set. */
  agentTools?: boolean;
  /** Imperative access: the TanStack table, scrollToRow, rows and csv. */
  handleRef?: Ref<DataGridHandle<T>>;
};

type Item<T> = { kind: "row" | "detail"; row: Row<T> };
type Pos = { r: number; c: number };

const DEFAULT_PAGE_SIZES = [10, 25, 50, 100];
const nf = new Intl.NumberFormat();

/* ---------------- Component ---------------- */

/**
 * A data grid for hundreds to tens of thousands of rows: multi-column sort, search and
 * column filters, pages or virtual scroll, column visibility, resizing, reordering and
 * pinning, row selection, expandable rows, grouping with totals, inline editing and CSV.
 * Keyboard: arrow keys move between cells, Home/End and Ctrl+Home/End jump, Page Up/Down
 * move ten rows, Enter or F2 edits, Space selects, Alt+←/→ resizes a column and
 * Alt+Shift+←/→ moves it.
 */
export function DataGrid<T>(props: DataGridProps<T>) {
  const [agent, p] = splitAgentProps(props);
  const {
    data,
    columns: userColumns,
    getRowId,
    caption,
    description,
    virtualize = "auto",
    virtualThreshold = 100,
    height = "min(70vh, 640px)",
    compact,
    striped,
    overscan = 8,
    pageSizes = DEFAULT_PAGE_SIZES,
    selectable,
    renderDetail,
    getSubRows,
    groupable,
    onCellEdit,
    csv = true,
    exportFileName,
    loading,
    error,
    onRetry,
    empty,
    toolbar,
    bulkActions,
    phoneLayout = "scroll",
    initialState = {},
    agentTools = true,
  } = p;
  const [dense, setDense] = useState(Boolean(compact));
  const rowHeight = p.rowHeight ?? (dense ? 37 : 49);
  const uid = useId();
  const captionId = `${uid}-caption`;
  const helpId = `${uid}-help`;

  /* ----- state, all in the table (never in the DOM), so virtual scroll can't lose it ----- */
  const [sorting, setSorting] = useState<SortingState>(
    initialState.sorting ?? [],
  );
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(
    initialState.columnFilters ?? [],
  );
  const [globalFilter, setGlobalFilter] = useState<string>(
    initialState.globalFilter ?? "",
  );
  const [pagination, setPagination] = useState<PaginationState>(
    initialState.pagination ?? { pageIndex: 0, pageSize: p.pageSize ?? 25 },
  );
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    initialState.columnVisibility ?? {},
  );
  const [columnOrder, setColumnOrder] = useState<ColumnOrderState>(
    initialState.columnOrder ?? [],
  );
  const [userPinning, setUserPinning] = useState<ColumnPinningState>(
    initialState.columnPinning ?? { left: [], right: [] },
  );
  const [columnSizing, setColumnSizing] = useState<ColumnSizingState>(
    initialState.columnSizing ?? {},
  );
  const [rowSelection, setRowSelection] = useState<RowSelectionState>(
    initialState.rowSelection ?? {},
  );
  const [expanded, setExpanded] = useState<ExpandedState>(
    initialState.expanded ?? {},
  );
  const [grouping, setGrouping] = useState<GroupingState>(
    initialState.grouping ?? [],
  );
  const [printing, setPrinting] = useState(false);
  const [editing, setEditing] = useState<{
    rowId: string;
    colId: string;
    draft: string;
  } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const expandable = Boolean(renderDetail || getSubRows);

  /* ----- columns: the grid's own select and expand columns, plus filter functions from meta ----- */
  const columns = useMemo<ColumnDef<T, any>[]>(() => {
    // eslint-disable-line @typescript-eslint/no-explicit-any
    const own: ColumnDef<T, any>[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (selectable)
      own.push({
        id: SELECT_COL,
        size: 52,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        enableGrouping: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        meta: { label: "Selected", exportable: false },
      });
    if (expandable)
      own.push({
        id: EXPAND_COL,
        size: 52,
        enableSorting: false,
        enableHiding: false,
        enableResizing: false,
        enableGrouping: false,
        enableColumnFilter: false,
        enableGlobalFilter: false,
        meta: { label: "Expand", exportable: false },
      });
    const withFilters = userColumns.map((c) => {
      const kind = c.meta?.filter;
      if (!kind || c.filterFn) return c;
      return {
        ...c,
        filterFn:
          kind === "range"
            ? "inNumberRange"
            : kind === "select"
              ? "equalsString"
              : "includesString",
      } as ColumnDef<T, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    });
    return [...own, ...withFilters];
  }, [userColumns, selectable, expandable]);

  const ownLeft = useMemo(
    () =>
      [selectable && SELECT_COL, expandable && EXPAND_COL].filter(
        Boolean,
      ) as string[],
    [selectable, expandable],
  );
  const columnPinning = useMemo<ColumnPinningState>(
    () => ({
      left: [
        ...ownLeft,
        ...(userPinning.left ?? []).filter((id) => !ownLeft.includes(id)),
      ],
      right: userPinning.right ?? [],
    }),
    [ownLeft, userPinning],
  );

  const coreCount = data.length;
  const virtualWanted =
    virtualize === "auto" ? coreCount > virtualThreshold : virtualize;
  const virtual = virtualWanted && !printing;
  const paged = !virtualWanted && !printing;

  const table = useReactTable<T>({
    data,
    columns,
    getRowId: (row, i) => getRowId(row, i),
    getSubRows,
    state: {
      sorting,
      columnFilters,
      globalFilter,
      pagination,
      columnVisibility,
      columnOrder,
      columnPinning,
      columnSizing,
      rowSelection,
      expanded,
      grouping,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: (u) =>
      setGlobalFilter((old) =>
        String((typeof u === "function" ? u(old) : u) ?? ""),
      ),
    onPaginationChange: setPagination,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnPinningChange: (u) =>
      setUserPinning((old) => (typeof u === "function" ? u(old) : u)),
    onColumnSizingChange: setColumnSizing,
    onRowSelectionChange: setRowSelection,
    onExpandedChange: setExpanded,
    onGroupingChange: setGrouping,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedMinMaxValues: getFacetedMinMaxValues(),
    ...(paged ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    getRowCanExpand: renderDetail ? () => true : undefined,
    enableRowSelection: Boolean(selectable),
    enableMultiSort: true,
    isMultiSortEvent: (e) => Boolean((e as MouseEvent).shiftKey),
    columnResizeMode: "onChange",
    defaultColumn: {
      size: 160,
      minSize: 64,
      maxSize: 640,
      // The first click sorts A to Z or low to high, for every column.
      sortDescFirst: false,
      cell: (ctx) => {
        const v = ctx.getValue();
        const fmt = ctx.column.columnDef.meta?.format as
          | ((value: unknown) => string)
          | undefined;
        if (fmt) return fmt(v);
        return v == null
          ? ""
          : v instanceof Date
            ? v.toLocaleDateString()
            : String(v);
      },
    },
    // Editing a cell or loading more data must not throw people back to page 1 or close rows.
    autoResetPageIndex: false,
    autoResetExpanded: false,
  });

  // Keep the page in range when filters shrink the list.
  const pageCount = paged ? Math.max(1, table.getPageCount()) : 1;
  useEffect(() => {
    if (paged && pagination.pageIndex > pageCount - 1)
      setPagination((s) => ({ ...s, pageIndex: pageCount - 1 }));
  }, [paged, pageCount, pagination.pageIndex]);

  /* ----- print: draw every row, then go back to virtual scroll ----- */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  /* ----- rows to draw ----- */
  const rows = table.getRowModel().rows;
  const items = useMemo<Item<T>[]>(() => {
    const out: Item<T>[] = [];
    for (const row of rows) {
      out.push({ kind: "row", row });
      if (renderDetail && !row.getIsGrouped() && row.getIsExpanded())
        out.push({ kind: "detail", row });
    }
    return out;
  }, [rows, renderDetail, expanded]); // eslint-disable-line react-hooks/exhaustive-deps

  const cols = [
    ...table.getLeftVisibleLeafColumns(),
    ...table.getCenterVisibleLeafColumns(),
    ...table.getRightVisibleLeafColumns(),
  ];
  const headerById = useMemo(() => {
    const m = new Map<string, Header<T, unknown>>();
    for (const h of table.getLeafHeaders()) m.set(h.column.id, h);
    return m;
  }, [table, columns, columnVisibility, columnOrder, columnPinning, grouping]); // eslint-disable-line react-hooks/exhaustive-deps
  const sizesTotal = cols.reduce((s, c) => s + c.getSize(), 0);
  const dataCols = cols.filter((c) => !isOwnColumn(c.id));

  /* ----- virtual scroll ----- */
  const scrollRef = useRef<HTMLDivElement>(null);

  /* ----- widths ----- */
  // A fixed-layout table that is narrower than its box would share the spare room out
  // among every column, so dragging one edge would seem to do nothing. Instead the table
  // is exactly as wide as its columns, and only the last unpinned column takes up any
  // spare room, so every other column is exactly the width it says.
  const [boxWidth, setBoxWidth] = useState(0);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const read = () => setBoxWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fillerId = [...cols]
    .reverse()
    .find((c) => !c.getIsPinned() && !isOwnColumn(c.id))?.id;
  const spare = boxWidth > 0 ? Math.max(0, boxWidth - sizesTotal) : 0;
  const widthOf = (c: Column<T, unknown>) =>
    c.getSize() + (c.id === fillerId ? spare : 0);
  const totalWidth = sizesTotal + spare;
  const tbodyRef = useRef<HTMLTableSectionElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  useLayoutEffect(() => {
    const top = tbodyRef.current?.offsetTop ?? 0;
    if (top !== scrollMargin) setScrollMargin(top);
  });
  const estimate = useCallback(
    (i: number) => (items[i]?.kind === "detail" ? 160 : rowHeight),
    [items, rowHeight],
  );
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: virtual ? items.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: estimate,
    overscan,
    scrollMargin,
    getItemKey: (i) => {
      const it = items[i];
      return it ? `${it.kind}:${it.row.id}` : i;
    },
    initialRect: { width: 1024, height: 640 },
    // Rows with wrapped text or details differ in height: measure each one, falling back to the estimate.
    measureElement: (el, entry, inst) =>
      measureVirtualElement(el, entry, inst) ||
      estimate(Number(el.getAttribute("data-index"))),
  });
  const vItems = virtual ? virtualizer.getVirtualItems() : [];
  // Before the browser has measured the scroll box (first paint, server render, test DOMs),
  // draw one screenful around the row last asked for, with spacers for the rest.
  const windowAt = useRef(0);
  let drawn: Array<{ item: Item<T>; index: number }>;
  let padTop = 0;
  let padBottom = 0;
  if (!virtual) drawn = items.map((item, index) => ({ item, index }));
  else if (vItems.length) {
    drawn = vItems.flatMap((v) =>
      items[v.index] ? [{ item: items[v.index]!, index: v.index }] : [],
    );
    padTop = vItems[0]!.start - scrollMargin;
    padBottom =
      virtualizer.getTotalSize() -
      (vItems[vItems.length - 1]!.end - scrollMargin);
  } else {
    const n = Math.ceil(640 / rowHeight) + overscan;
    const from = Math.max(
      0,
      Math.min(items.length - n, windowAt.current - Math.floor(n / 2)),
    );
    drawn = items
      .slice(from, from + n)
      .map((item, i) => ({ item, index: from + i }));
    padTop = from * rowHeight;
    padBottom = Math.max(0, (items.length - from - drawn.length) * rowHeight);
  }

  /* ----- roving focus (grid pattern) ----- */
  const [active, setActive] = useState<Pos>({ r: 0, c: 0 });
  const focusPending = useRef(0);
  const maxR = items.length;
  const maxC = Math.max(0, cols.length - 1);
  const clampPos = (pos: Pos): Pos => ({
    r: Math.max(0, Math.min(maxR, pos.r)),
    c: Math.max(0, Math.min(maxC, pos.c)),
  });
  const act = clampPos(active);
  const drawnRs = new Set(drawn.map((d) => d.index + 1));
  const tabR =
    act.r === 0 || drawnRs.has(act.r)
      ? act.r
      : (drawn[0]?.index ?? -1) + 1 || 0;
  const tabPos: Pos = { r: tabR, c: act.c };

  const focusCell = useCallback(
    (pos: Pos) => {
      const root = scrollRef.current;
      if (!root) return false;
      const cell =
        root.querySelector<HTMLElement>(`[data-nav="${pos.r}:${pos.c}"]`) ??
        root.querySelector<HTMLElement>(`[data-nav^="${pos.r}:"]`);
      if (!cell) return false;
      const target =
        cell.querySelector<HTMLElement>("[data-grid-editor]") ??
        cell.querySelector<HTMLElement>("[data-grid-control]") ??
        cell;
      target.focus({ preventScroll: !virtual });
      if (!virtual)
        cell.scrollIntoView?.({ block: "nearest", inline: "nearest" });
      return true;
    },
    [virtual],
  );

  useEffect(() => {
    if (!focusPending.current) return;
    if (focusCell(act)) focusPending.current = 0;
    else if (--focusPending.current > 0) {
      const id = requestAnimationFrame(() => setActive((a) => ({ ...a })));
      return () => cancelAnimationFrame(id);
    }
  });

  const moveTo = (pos: Pos) => {
    const next = clampPos(pos);
    if (virtual && next.r > 0) {
      windowAt.current = next.r - 1;
      virtualizer.scrollToIndex(next.r - 1, { align: "auto" });
    }
    focusPending.current = 6;
    setActive(next);
  };

  /* ----- editing ----- */
  const canEdit = (row: Row<T>, column: Column<T, unknown>) => {
    const e = column.columnDef.meta?.editable;
    if (!onCellEdit || !e || row.getIsGrouped()) return false;
    return typeof e === "function" ? e(row.original) : e;
  };
  const startEdit = (row: Row<T>, column: Column<T, unknown>) => {
    if (!canEdit(row, column)) return false;
    const v = row.getValue<unknown>(column.id);
    setEditing({
      rowId: row.id,
      colId: column.id,
      draft: v == null ? "" : String(v),
    });
    focusPending.current = 6;
    return true;
  };
  const commitEdit = async () => {
    if (!editing || !onCellEdit) return;
    const row = table.getRow(editing.rowId, true);
    const column = table.getColumn(editing.colId);
    if (!row || !column) return setEditing(null);
    const kind =
      column.columnDef.meta?.editor ??
      (typeof row.getValue(column.id) === "number" ? "number" : "text");
    const raw = editing.draft;
    const value = kind === "number" ? Number(raw) : raw;
    if (kind === "number" && (raw.trim() === "" || Number.isNaN(value))) {
      setAnnouncement(`${columnLabel(column)} needs a number.`);
      return;
    }
    setEditing(null);
    focusPending.current = 6;
    await onCellEdit(editing.rowId, editing.colId, value, row.original);
    setAnnouncement(`Saved ${columnLabel(column)}.`);
  };
  const cancelEdit = () => {
    setEditing(null);
    focusPending.current = 6;
  };

  /* ----- columns: move and resize ----- */
  const moveColumn = (id: string, dir: -1 | 1) => {
    const order = table.getState().columnOrder.length
      ? [...table.getState().columnOrder]
      : table.getAllLeafColumns().map((c) => c.id);
    const movable = order.filter((x) => !isOwnColumn(x));
    const i = movable.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= movable.length) return;
    [movable[i], movable[j]] = [movable[j]!, movable[i]!];
    setColumnOrder([...order.filter(isOwnColumn), ...movable]);
    const col = table.getColumn(id);
    setAnnouncement(
      `${col ? columnLabel(col) : id} moved ${dir < 0 ? "left" : "right"}.`,
    );
  };
  const dropColumn = (id: string, onto: string) => {
    if (id === onto) return;
    const order = table.getState().columnOrder.length
      ? [...table.getState().columnOrder]
      : table.getAllLeafColumns().map((c) => c.id);
    const movable = order.filter((x) => !isOwnColumn(x) && x !== id);
    movable.splice(movable.indexOf(onto), 0, id);
    setColumnOrder([...order.filter(isOwnColumn), ...movable]);
  };
  const resizeColumn = (column: Column<T, unknown>, delta: number) => {
    const min = column.columnDef.minSize ?? 64;
    const max = column.columnDef.maxSize ?? 640;
    const size = Math.max(min, Math.min(max, column.getSize() + delta));
    setColumnSizing((s) => ({ ...s, [column.id]: size }));
    setAnnouncement(`${columnLabel(column)} is ${size} pixels wide.`);
  };
  const pinColumn = (id: string, side: false | "left" | "right") => {
    table.getColumn(id)?.pin(side);
  };

  /* ----- labels ----- */
  const rowLabel = (row: Row<T>) => {
    const first =
      dataCols[0] ?? table.getAllLeafColumns().find((c) => !isOwnColumn(c.id));
    return first ? plainValue(row, first) || row.id : row.id;
  };

  /* ----- summary + announcements ----- */
  const summary = useMemo(
    () => summarize(table, { caption, virtual, paged }),
    [
      table,
      caption,
      virtual,
      paged,
      data,
      sorting,
      columnFilters,
      globalFilter,
      grouping,
      pagination,
      rowSelection,
      columnVisibility,
    ], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const t = setTimeout(
      () => setAnnouncement(summary.replace(`${caption}: `, "")),
      450,
    );
    return () => clearTimeout(t);
  }, [
    sorting,
    columnFilters,
    globalFilter,
    grouping,
    pagination.pageIndex,
    pagination.pageSize,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((k) => rowSelection[k]),
    [rowSelection],
  );
  const onSelectionChange = p.onSelectionChange;
  const firstSel = useRef(true);
  useEffect(() => {
    if (firstSel.current) {
      firstSel.current = false;
      return;
    }
    onSelectionChange?.(selectedIds);
  }, [selectedIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const onStateChange = p.onStateChange;
  useEffect(() => {
    onStateChange?.({
      sorting,
      columnFilters,
      globalFilter,
      pagination,
      columnVisibility,
      columnOrder,
      columnPinning: userPinning,
      columnSizing,
      rowSelection,
      expanded,
      grouping,
    });
  }, [
    sorting,
    columnFilters,
    globalFilter,
    pagination,
    columnVisibility,
    columnOrder,
    userPinning,
    columnSizing,
    rowSelection,
    expanded,
    grouping,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ----- bridge for agents and tests: full counts and any row, not just the drawn ones ----- */
  const matching = useMemo(() => leafRows(table).length, [summary]); // eslint-disable-line react-hooks/exhaustive-deps
  const gridState: GridSnapshot["state"] =
    loading && !data.length
      ? "loading"
      : error
        ? "error"
        : matching === 0
          ? "empty"
          : "ready";
  const latest = useRef({
    table,
    virtual,
    paged,
    items,
    gridState,
    summary,
    drawn: drawn.length,
  });
  latest.current = {
    table,
    virtual,
    paged,
    items,
    gridState,
    summary,
    drawn: drawn.length,
  };

  const resolveColumn = (name: string) => {
    const t = latest.current.table;
    const lower = name.trim().toLowerCase();
    return t
      .getAllLeafColumns()
      .find(
        (c) =>
          !isOwnColumn(c.id) &&
          (c.id.toLowerCase() === lower ||
            columnLabel(c).toLowerCase() === lower),
      );
  };

  const bridge = useMemo<GridBridge>(() => {
    const snapshot = (): GridSnapshot => {
      const {
        table: t,
        virtual: v,
        paged: pg,
        gridState: gs,
        summary: sm,
        drawn: dr,
      } = latest.current;
      const s = t.getState();
      const nameOf = (id: string) => {
        const c = t.getColumn(id);
        return c ? columnLabel(c) : id;
      };
      return {
        summary: sm,
        total: t.getCoreRowModel().rows.length,
        matching: leafRows(t).length,
        rendered: dr,
        virtual: v,
        page: pg ? s.pagination.pageIndex + 1 : null,
        pages: pg ? Math.max(1, t.getPageCount()) : null,
        pageSize: pg ? s.pagination.pageSize : null,
        sort: s.sorting.map((x) => ({
          column: x.id,
          direction: x.desc ? "descending" : "ascending",
        })),
        search: String(s.globalFilter ?? ""),
        filters: s.columnFilters.map((f) => ({ column: f.id, value: f.value })),
        grouping: [...s.grouping],
        selected: Object.keys(s.rowSelection).filter((k) => s.rowSelection[k]),
        columns: t
          .getAllLeafColumns()
          .filter((c) => !isOwnColumn(c.id))
          .map((c) => ({
            id: c.id,
            label: nameOf(c.id),
            visible: c.getIsVisible(),
            pinned: c.getIsPinned(),
          })),
        state: gs,
      };
    };
    const readRows = ({
      offset = 0,
      limit = 50,
    }: { offset?: number; limit?: number } = {}): GridRowRecord[] => {
      const t = latest.current.table;
      const cs = dataColumns(t);
      return leafRows(t)
        .slice(
          Math.max(0, offset),
          Math.max(0, offset) + Math.max(0, Math.min(limit, 500)),
        )
        .map((r, i) => ({
          id: r.id,
          index: offset + i,
          values: Object.fromEntries(cs.map((c) => [c.id, plainValue(r, c)])),
        }));
    };
    const scrollToRow = async (
      rowId: string,
      { focus = false }: { focus?: boolean } = {},
    ) => {
      const t = latest.current.table;
      let row: Row<T> | undefined;
      try {
        row = t.getRow(rowId, true);
      } catch {
        row = undefined;
      }
      if (!row || !leafRows(t).some((r) => r.id === rowId)) return false;
      // Open any group or parent that hides it.
      const parents = row.getParentRows();
      if (t.getState().grouping.length) {
        t.setExpanded((old) => {
          const next: Record<string, boolean> = old === true ? {} : { ...old };
          for (const g of t.getRowModel().flatRows)
            if (g.getIsGrouped() && g.getLeafRows().some((l) => l.id === rowId))
              next[g.id] = true;
          return old === true ? true : next;
        });
      }
      if (parents.length)
        t.setExpanded((old) =>
          old === true
            ? true
            : {
                ...old,
                ...Object.fromEntries(parents.map((x) => [x.id, true])),
              },
        );
      if (latest.current.paged) {
        const flat = t.getPrePaginationRowModel().rows;
        const i = flat.findIndex((r) => r.id === rowId);
        if (i >= 0)
          t.setPageIndex(Math.floor(i / t.getState().pagination.pageSize));
      }
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => setTimeout(r, 0));
      const { items: its, virtual: v } = latest.current;
      const idx = its.findIndex((x) => x.kind === "row" && x.row.id === rowId);
      if (idx < 0) return false;
      if (v) {
        windowAt.current = idx;
        virtualizer.scrollToIndex(idx, { align: "center" });
        setActive((a) => ({ ...a }));
        await new Promise((r) => setTimeout(r, 0));
      }
      if (focus) {
        focusPending.current = 6;
        setActive((a) => ({ r: idx + 1, c: a.c }));
      } else if (!v)
        scrollRef.current
          ?.querySelector(`[data-row-id="${CSS.escape(rowId)}"]`)
          ?.scrollIntoView?.({ block: "nearest" });
      return true;
    };
    return {
      state: snapshot,
      rows: readRows,
      scrollToRow,
      csv: () => toCsv(latest.current.table),
    };
  }, [virtualizer]);

  useImperativeHandle(p.handleRef, () => ({ ...bridge, table }), [
    bridge,
    table,
  ]);

  useEffect(() => {
    if (!agent.agentId || typeof window === "undefined") return;
    const id = agent.agentId;
    window.__aviratGrids ??= {};
    window.__aviratGrids[id] = bridge;
    return () => {
      if (window.__aviratGrids?.[id] === bridge)
        delete window.__aviratGrids[id];
    };
  }, [agent.agentId, bridge]);

  const toolsOn = Boolean(agent.agentId) && agentTools;
  const prefix = agent.agentId ?? "grid";
  useWebMCP({
    name: `${prefix}-read-rows`,
    description: `Reads the "${caption}" table: a summary of its state (rows, sort, filters, page, selection) and the rows of the whole current view as text, in order. Use offset and limit to read further.`,
    enabled: toolsOn,
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        offset: {
          type: "number",
          description:
            "First row to return, counting from 0 in the current filtered and sorted view.",
        },
        limit: {
          type: "number",
          description: "How many rows to return, up to 500. Default 50.",
        },
      },
    },
    execute: (args: { offset?: number; limit?: number }) => ({
      ...bridge.state(),
      rows: bridge.rows(args),
    }),
  });
  useWebMCP({
    name: `${prefix}-sort`,
    description: `Sorts the "${caption}" table. Give columns by id or label, most important first. An empty list clears the sort. Only changes the view.`,
    enabled: toolsOn,
    inputSchema: {
      type: "object",
      required: ["by"],
      properties: {
        by: {
          type: "array",
          items: {
            type: "object",
            required: ["column"],
            properties: {
              column: { type: "string" },
              direction: { type: "string", enum: ["ascending", "descending"] },
            },
          },
        },
      },
    },
    execute: ({
      by,
    }: {
      by: Array<{ column: string; direction?: string }>;
    }) => {
      const next: SortingState = [];
      for (const b of by ?? []) {
        const c = resolveColumn(b.column);
        if (!c)
          throw new Error(
            `No column "${b.column}". Columns: ${bridge
              .state()
              .columns.map((x) => x.label)
              .join(", ")}.`,
          );
        if (!c.getCanSort())
          throw new Error(`"${columnLabel(c)}" can't be sorted.`);
        next.push({ id: c.id, desc: b.direction === "descending" });
      }
      latest.current.table.setSorting(next);
      return { ok: true };
    },
  });
  useWebMCP({
    name: `${prefix}-filter`,
    description: `Filters the "${caption}" table. Use search for a text search across columns; column with value (exact or contains, by the column's filter) or min/max to filter one column; clear to remove every filter. Only changes the view.`,
    enabled: toolsOn,
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string" },
        column: { type: "string", description: "Column id or label." },
        value: { type: "string" },
        min: { type: "number" },
        max: { type: "number" },
        clear: { type: "boolean" },
      },
    },
    execute: (a: {
      search?: string;
      column?: string;
      value?: string;
      min?: number;
      max?: number;
      clear?: boolean;
    }) => {
      const t = latest.current.table;
      if (a.clear) {
        t.setGlobalFilter("");
        t.setColumnFilters([]);
      }
      if (a.search != null) t.setGlobalFilter(a.search);
      if (a.column) {
        const c = resolveColumn(a.column);
        if (!c) throw new Error(`No column "${a.column}".`);
        if (a.min != null || a.max != null) c.setFilterValue([a.min, a.max]);
        else c.setFilterValue(a.value || undefined);
      }
      return { ok: true };
    },
  });
  useWebMCP({
    name: `${prefix}-show-row`,
    description: `Brings one row of the "${caption}" table into view by its id (changing page or scrolling as needed) and returns it.`,
    enabled: toolsOn,
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      required: ["rowId"],
      properties: { rowId: { type: "string" } },
    },
    execute: async ({ rowId }: { rowId: string }) => {
      const ok = await bridge.scrollToRow(rowId);
      if (!ok)
        throw new Error(
          `No row "${rowId}" in the current view. Clear filters or read rows first.`,
        );
      return {
        ok: true,
        row: bridge.rows({
          offset: leafRows(latest.current.table).findIndex(
            (r) => r.id === rowId,
          ),
          limit: 1,
        })[0],
      };
    },
  });

  /* ----- keyboard ----- */
  const onKeyDown = (e: ReactKeyboardEvent<HTMLTableElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-grid-editor]")) return;
    const navEl = t.closest<HTMLElement>("[data-nav]");
    if (!navEl) return;
    const [r0, c0] = navEl.getAttribute("data-nav")!.split(":").map(Number) as [
      number,
      number,
    ];
    const pos = { r: r0, c: navEl.hasAttribute("data-span") ? act.c : c0 };
    const ctrl = e.ctrlKey || e.metaKey;
    const column = cols[pos.c];
    const item = pos.r > 0 ? items[pos.r - 1] : undefined;

    if (
      pos.r === 0 &&
      e.altKey &&
      column &&
      !isOwnColumn(column.id) &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
      e.preventDefault();
      const dir = e.key === "ArrowLeft" ? -1 : 1;
      if (e.shiftKey) {
        moveColumn(column.id, dir);
        moveTo({ r: 0, c: pos.c + dir });
      } else if (column.getCanResize()) resizeColumn(column, dir * 16);
      return;
    }
    const page = 10;
    const moves: Record<string, () => Pos> = {
      ArrowDown: () => ({ r: pos.r + 1, c: pos.c }),
      ArrowUp: () => ({ r: pos.r - 1, c: pos.c }),
      ArrowRight: () => ({ r: pos.r, c: pos.c + 1 }),
      ArrowLeft: () => ({ r: pos.r, c: pos.c - 1 }),
      Home: () => (ctrl ? { r: 0, c: 0 } : { r: pos.r, c: 0 }),
      End: () => (ctrl ? { r: maxR, c: maxC } : { r: pos.r, c: maxC }),
      PageDown: () => ({ r: pos.r + page, c: pos.c }),
      PageUp: () => ({ r: pos.r - page, c: pos.c }),
    };
    const mv = moves[e.key];
    if (mv) {
      if (
        t.matches("input[type='checkbox']") &&
        (e.key === "ArrowLeft" || e.key === "ArrowRight")
      ) {
        // fine: checkboxes ignore left/right
      }
      e.preventDefault();
      moveTo(mv());
      return;
    }
    if (
      (e.key === "Enter" || e.key === "F2") &&
      item?.kind === "row" &&
      column &&
      !t.closest("[data-grid-control]")
    ) {
      if (startEdit(item.row, column)) e.preventDefault();
      return;
    }
    if (
      e.key === " " &&
      item?.kind === "row" &&
      selectable &&
      !t.closest("[data-grid-control]")
    ) {
      e.preventDefault();
      item.row.toggleSelected();
    }
  };

  const onFocusCapture = (e: React.FocusEvent<HTMLTableElement>) => {
    const navEl = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]");
    if (!navEl) return;
    const [r, c] = navEl.getAttribute("data-nav")!.split(":").map(Number) as [
      number,
      number,
    ];
    const next = { r, c: navEl.hasAttribute("data-span") ? act.c : c };
    if (next.r !== act.r || next.c !== act.c) setActive(next);
  };

  /* ----- drag to reorder ----- */
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  /* ----- cell rendering ----- */
  const pinStyle = (column: Column<T, unknown>): CSSProperties | undefined => {
    const side = column.getIsPinned();
    if (!side || printing) return undefined;
    return side === "left"
      ? { position: "sticky", insetInlineStart: column.getStart("left") }
      : { position: "sticky", insetInlineEnd: column.getAfter("right") };
  };
  const pinAttrs = (column: Column<T, unknown>) => {
    const side = column.getIsPinned();
    if (!side) return {};
    return {
      "data-pinned": side,
      "data-pin-edge":
        (side === "left"
          ? column.getIsLastColumn("left")
          : column.getIsFirstColumn("right")) || undefined,
    };
  };
  const ctlTab = (r: number, c: number) =>
    tabPos.r === r && tabPos.c === c ? 0 : -1;

  const renderHeader = (column: Column<T, unknown>, c: number) => {
    const header = headerById.get(column.id);
    const tab = ctlTab(0, c);
    const label = columnLabel(column);
    const common = {
      scope: "col" as const,
      "data-col-id": column.id,
      "data-nav": `0:${c}`,
      "aria-colindex": c + 1,
      style: {
        inlineSize: widthOf(column),
        textAlign: column.columnDef.meta?.align,
        ...pinStyle(column),
      } as CSSProperties,
      ...pinAttrs(column),
    };
    if (column.id === SELECT_COL) {
      const all = table.getIsAllRowsSelected();
      const some = table.getIsSomeRowsSelected();
      return (
        <th key={column.id} {...common} tabIndex={-1}>
          <label className="av-check av-grid__check">
            <input
              type="checkbox"
              data-grid-control
              tabIndex={tab}
              aria-label={`Select all ${nf.format(matching)} matching rows`}
              checked={all}
              ref={(el) => {
                if (el) el.indeterminate = some && !all;
              }}
              onChange={table.getToggleAllRowsSelectedHandler()}
            />
          </label>
        </th>
      );
    }
    if (column.id === EXPAND_COL)
      return (
        <th key={column.id} {...common} tabIndex={tab}>
          <span className="av-visually-hidden">Expand</span>
        </th>
      );
    const sorted = column.getIsSorted();
    const sortIndex = column.getSortIndex();
    const canSort = column.getCanSort();
    const multi = sorting.length > 1 && sorted;
    const content =
      header && !header.isPlaceholder
        ? flexRender(column.columnDef.header, header.getContext())
        : label;
    return (
      <th
        key={column.id}
        {...common}
        tabIndex={canSort ? -1 : tab}
        aria-sort={
          canSort
            ? sortIndex === 0 && sorted
              ? sorted === "desc"
                ? "descending"
                : "ascending"
              : "none"
            : undefined
        }
        data-dragging={dragging === column.id || undefined}
        data-drop-target={dropTarget === column.id || undefined}
        onDragOver={(e) => {
          if (!dragging || dragging === column.id) return;
          e.preventDefault();
          setDropTarget(column.id);
        }}
        onDragLeave={() => setDropTarget((d) => (d === column.id ? null : d))}
        onDrop={(e) => {
          e.preventDefault();
          if (dragging) dropColumn(dragging, column.id);
          setDragging(null);
          setDropTarget(null);
        }}
      >
        <span className="av-grid__th">
          <span
            className="av-grid__grip"
            draggable
            aria-hidden="true"
            title="Drag to move"
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", column.id);
              setDragging(column.id);
            }}
            onDragEnd={() => {
              setDragging(null);
              setDropTarget(null);
            }}
          >
            ⠿
          </span>
          {canSort ? (
            <button
              type="button"
              className="av-table__sort"
              data-grid-control
              tabIndex={tab}
              data-dir={
                sorted
                  ? sorted === "desc"
                    ? "descending"
                    : "ascending"
                  : "none"
              }
              onClick={column.getToggleSortingHandler()}
              title="Click to sort. Shift+click to sort by more than one column."
            >
              {content}
              {multi && (
                <>
                  <span className="av-grid__sort-index" aria-hidden="true">
                    {sortIndex + 1}
                  </span>
                  <span className="av-visually-hidden">{`, sort ${sortIndex + 1}, ${sorted === "desc" ? "descending" : "ascending"}`}</span>
                </>
              )}
            </button>
          ) : (
            content
          )}
        </span>
        {column.getCanResize() && header && (
          <span
            className="av-grid__resizer"
            aria-hidden="true"
            data-resizing={column.getIsResizing() || undefined}
            title="Drag to resize. Double-click to reset."
            onMouseDown={header.getResizeHandler()}
            onTouchStart={header.getResizeHandler()}
            onDoubleClick={() => column.resetSize()}
          />
        )}
      </th>
    );
  };

  const renderCell = (
    row: Row<T>,
    cell: Cell<T, unknown> | undefined,
    column: Column<T, unknown>,
    r: number,
    c: number,
  ) => {
    const tab = ctlTab(r, c);
    const meta = column.columnDef.meta;
    const common = {
      "data-col-id": column.id,
      "data-nav": `${r}:${c}`,
      "aria-colindex": c + 1,
      "data-label": columnLabel(column),
      style: { textAlign: meta?.align, ...pinStyle(column) } as CSSProperties,
      ...pinAttrs(column),
    };
    if (column.id === SELECT_COL)
      return (
        <td key={column.id} {...common} tabIndex={-1}>
          <label className="av-check av-grid__check">
            <input
              type="checkbox"
              data-grid-control
              tabIndex={tab}
              aria-label={`Select ${rowLabel(row)}`}
              checked={row.getIsSelected()}
              ref={(el) => {
                if (el)
                  el.indeterminate =
                    row.getIsSomeSelected() && !row.getIsSelected();
              }}
              onChange={row.getToggleSelectedHandler()}
            />
          </label>
        </td>
      );
    if (column.id === EXPAND_COL) {
      const can = row.getCanExpand() && !row.getIsGrouped();
      return (
        <td key={column.id} {...common} tabIndex={can ? -1 : tab}>
          {can && (
            <button
              type="button"
              className="av-grid__toggle"
              data-grid-control
              tabIndex={tab}
              aria-expanded={row.getIsExpanded()}
              aria-label={`${row.getIsExpanded() ? "Hide" : "Show"} ${renderDetail ? "details" : "rows"} for ${rowLabel(row)}`}
              onClick={row.getToggleExpandedHandler()}
            >
              <span aria-hidden="true">›</span>
            </button>
          )}
        </td>
      );
    }
    if (!cell) return <td key={column.id} {...common} tabIndex={tab} />;
    if (editing && editing.rowId === row.id && editing.colId === column.id) {
      const kind =
        meta?.editor ??
        (typeof row.getValue(column.id) === "number" ? "number" : "text");
      const editorProps = {
        "data-grid-editor": true,
        "aria-label": `${columnLabel(column)} for ${rowLabel(row)}`,
        autoFocus: true,
        onKeyDown: (e: ReactKeyboardEvent<HTMLElement>) => {
          e.stopPropagation();
          if (e.key === "Enter") {
            e.preventDefault();
            void commitEdit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelEdit();
          }
        },
        onBlur: () => void commitEdit(),
      };
      return (
        <td key={column.id} {...common} tabIndex={-1} data-editing>
          {kind === "select" ? (
            <Select
              {...editorProps}
              className="av-grid__editor"
              value={editing.draft}
              onChange={(e) =>
                setEditing({ ...editing, draft: e.currentTarget.value })
              }
              options={(meta?.options ?? []).map((o) => ({
                value: o,
                label: o,
              }))}
            />
          ) : (
            <Input
              {...editorProps}
              className="av-grid__editor"
              type={kind === "number" ? "number" : "text"}
              value={editing.draft}
              onChange={(e) =>
                setEditing({ ...editing, draft: e.currentTarget.value })
              }
            />
          )}
        </td>
      );
    }
    const editable = canEdit(row, column);
    if (cell.getIsGrouped())
      return (
        <td
          key={column.id}
          {...common}
          tabIndex={-1}
          className="av-grid__group-cell"
        >
          <button
            type="button"
            className="av-grid__toggle av-grid__toggle--group"
            data-grid-control
            tabIndex={tab}
            aria-expanded={row.getIsExpanded()}
            onClick={row.getToggleExpandedHandler()}
          >
            <span aria-hidden="true">›</span>
            <span>{flexRender(column.columnDef.cell, cell.getContext())}</span>
            <span className="av-grid__count">
              ({nf.format(row.subRows.length)})
            </span>
          </button>
        </td>
      );
    const content = cell.getIsAggregated()
      ? flexRender(
          column.columnDef.aggregatedCell ??
            ((ctx) => {
              const v = ctx.getValue();
              return meta?.format
                ? meta.format(v)
                : typeof v === "number"
                  ? nf.format(v)
                  : String(v ?? "");
            }),
          cell.getContext(),
        )
      : cell.getIsPlaceholder()
        ? null
        : flexRender(column.columnDef.cell, cell.getContext());
    return (
      <td
        key={column.id}
        {...common}
        tabIndex={tab}
        aria-readonly={onCellEdit ? !editable : undefined}
        data-editable={editable || undefined}
        title={editable ? "Double-click or press Enter to edit" : undefined}
        onDoubleClick={editable ? () => startEdit(row, column) : undefined}
      >
        {content}
      </td>
    );
  };

  /* ----- toolbar pieces ----- */
  const filterable = dataCols.length
    ? table
        .getAllLeafColumns()
        .filter(
          (c) =>
            !isOwnColumn(c.id) && c.columnDef.meta?.filter && c.getCanFilter(),
        )
    : [];
  const sortables = table
    .getAllLeafColumns()
    .filter((c) => !isOwnColumn(c.id) && c.getCanSort());
  const groupables = table
    .getAllLeafColumns()
    .filter(
      (c) =>
        !isOwnColumn(c.id) &&
        c.getCanGroup() &&
        (c.columnDef.enableGrouping === true ||
          c.columnDef.meta?.filter === "select"),
    );
  const activeFilters = columnFilters.filter(
    (f) =>
      f.value != null &&
      !(Array.isArray(f.value) && f.value.every((x) => x == null || x === "")),
  );
  const filtered = Boolean(globalFilter) || activeFilters.length > 0;
  const clearFilters = () => {
    table.setGlobalFilter("");
    table.setColumnFilters([]);
  };
  const exportNow = () => {
    downloadCsv(
      toCsv(table),
      exportFileName ??
        caption
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, ""),
    );
    setAnnouncement(`Exported ${nf.format(matching)} rows as CSV.`);
  };

  const exportSelected = () => {
    const rows = table.getSelectedRowModel().flatRows;
    downloadCsv(
      toCsv(table, { rows }),
      `${
        exportFileName ??
        caption
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
      }-selected`,
    );
    setAnnouncement(`Exported ${nf.format(rows.length)} selected rows as CSV.`);
  };
  const bulkMode = Boolean(selectable) && selectedIds.length > 0;

  const filterLabel = (f: { id: string; value: unknown }) => {
    const c = table.getColumn(f.id);
    const name = c ? columnLabel(c) : f.id;
    if (Array.isArray(f.value)) {
      const [lo, hi] = f.value as [unknown, unknown];
      return `${name}: ${lo ?? "…"} to ${hi ?? "…"}`;
    }
    return `${name}: ${String(f.value)}`;
  };

  const colCount = cols.length;
  const rowCount = items.length + 1;
  const isTree = Boolean(getSubRows) || grouping.length > 0;
  const showCards = phoneLayout === "cards" && !virtual;
  const busy = Boolean(loading);

  const bodyState = (() => {
    if (loading && !data.length)
      return Array.from({ length: 6 }, (_, i) => (
        <tr key={`sk${i}`} aria-hidden="true" className="av-grid__skeleton">
          {cols.map((c) => (
            <td key={c.id}>
              <Skeleton width="70%" height={14} />
            </td>
          ))}
        </tr>
      ));
    if (error)
      return (
        <tr>
          <td
            colSpan={colCount}
            data-nav="1:0"
            data-span
            tabIndex={ctlTab(1, 0)}
          >
            <div className="av-grid__message av-grid__spanned" role="alert">
              <strong>Couldn’t load {caption.toLowerCase()}.</strong>{" "}
              <span>{error}</span>
              {onRetry && (
                <Button size="sm" onClick={onRetry}>
                  Try again
                </Button>
              )}
            </div>
          </td>
        </tr>
      );
    if (!items.length)
      return (
        <tr>
          <td
            colSpan={colCount}
            data-nav="1:0"
            data-span
            tabIndex={ctlTab(1, 0)}
          >
            <div className="av-grid__spanned">
              {empty ?? (
                <Empty
                  title={filtered ? "No rows match" : "No rows yet"}
                  action={
                    filtered ? (
                      <Button size="sm" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </div>
          </td>
        </tr>
      );
    return null;
  })();

  const rangeLabel = () => {
    if (!paged)
      return `${nf.format(matching)} ${matching === 1 ? "row" : "rows"}${virtual ? ", scroll to see them all" : ""}`;
    const start = pagination.pageIndex * pagination.pageSize + 1;
    const end = Math.min(
      start + pagination.pageSize - 1,
      table.getPrePaginationRowModel().rows.length,
    );
    const n = table.getPrePaginationRowModel().rows.length;
    return n
      ? `Rows ${nf.format(start)}–${nf.format(end)} of ${nf.format(n)}`
      : "No rows";
  };

  const attrs = agentAttrs("data-grid", agent, gridState);

  return (
    <div
      {...attrs}
      data-agent-description={
        agent.agentDescription
          ? `${agent.agentDescription}. ${summary}`
          : summary
      }
      role="region"
      aria-labelledby={captionId}
      style={
        boxWidth
          ? ({ "--av-grid-box": `${boxWidth}px` } as CSSProperties)
          : undefined
      }
      className={cx(
        "av-grid",
        dense && "av-grid--compact",
        showCards && "av-grid--cards",
        printing && "av-grid--printing",
      )}
      data-rows={matching}
      data-total={coreCount}
      data-virtual={virtual || undefined}
      data-page={paged ? pagination.pageIndex + 1 : undefined}
      data-pages={paged ? pageCount : undefined}
      data-sort={
        sorting.map((s) => `${s.id}:${s.desc ? "desc" : "asc"}`).join(",") ||
        undefined
      }
      data-selected={selectedIds.length || undefined}
    >
      <div className="av-grid__head">
        <div>
          <h3 id={captionId} className="av-grid__caption">
            {caption}
          </h3>
          {description && <p className="av-grid__description">{description}</p>}
        </div>
        <p id={helpId} className="av-visually-hidden">
          Arrow keys move between cells. Enter on a header sorts; Shift+Enter
          adds a sort.{" "}
          {onCellEdit ? "Enter or F2 edits a cell; Escape cancels. " : ""}
          {selectable ? "Space selects a row. " : ""}Alt+Left or Right resizes a
          column; Alt+Shift+Left or Right moves it.
        </p>
      </div>

      {bulkMode ? (
        <div
          className="av-grid__toolbar av-grid__toolbar--bulk"
          role="toolbar"
          aria-label={`Actions for ${nf.format(selectedIds.length)} selected rows`}
        >
          <p className="av-grid__bulk-count" aria-live="polite">
            <strong>{nf.format(selectedIds.length)}</strong> selected
          </p>
          <div className="av-grid__tools">
            {bulkActions?.({ ids: selectedIds, rows: table.getSelectedRowModel().flatRows.map((r) => r.original) })}
            {csv && (
              <Button size="sm" variant="ghost" onClick={exportSelected}>
                <Icon name="download" /> Export selected
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                table.resetRowSelection();
                setAnnouncement("Selection cleared.");
                requestAnimationFrame(() => document.getElementById(`${uid}-q`)?.focus());
              }}
            >
              <Icon name="close" /> Clear selection
            </Button>
          </div>
        </div>
      ) : (
        <div className="av-grid__toolbar">
          <div className="av-grid__search">
            <label htmlFor={`${uid}-q`} className="av-visually-hidden">
              Search {caption}
            </label>
            <span className="av-grid__search-icon" aria-hidden="true">
              <Icon name="search" />
            </span>
            <Input
              id={`${uid}-q`}
              type="search"
              placeholder={`Search ${nf.format(coreCount)} rows`}
              value={globalFilter}
              onChange={(e) => table.setGlobalFilter(e.currentTarget.value)}
            />
          </div>
          <div className="av-grid__tools">
            {toolbar}
            {filterable.length > 0 && (
              <GridMenu
                name="filters"
                title="Filter rows"
                icon="filter"
                label="Filter"
                badge={activeFilters.length || undefined}
              >
              <div
                className="av-grid__panel-body"
                role="group"
                aria-label="Column filters"
              >
                {filterable.map((c) => {
                  const kind = c.columnDef.meta!.filter!;
                  const id = `${uid}-f-${c.id}`;
                  const label = columnLabel(c);
                  if (kind === "select") {
                    const values = Array.from(c.getFacetedUniqueValues().keys())
                      .map(String)
                      .sort((a, b) => a.localeCompare(b));
                    return (
                      <div key={c.id} className="av-grid__field">
                        <label htmlFor={id}>{label}</label>
                        <Select
                          id={id}
                          value={String(c.getFilterValue() ?? "")}
                          onChange={(e) =>
                            c.setFilterValue(e.currentTarget.value || undefined)
                          }
                          options={[
                            { value: "", label: "Any" },
                            ...values.map((v) => ({ value: v, label: v })),
                          ]}
                        />
                      </div>
                    );
                  }
                  if (kind === "range") {
                    const [lo, hi] =
                      (c.getFilterValue() as [
                        number | undefined,
                        number | undefined,
                      ]) ?? [];
                    const [min, max] = c.getFacetedMinMaxValues() ?? [
                      undefined,
                      undefined,
                    ];
                    const set = (i: 0 | 1, v: string) => {
                      const next: [number | undefined, number | undefined] = [
                        lo,
                        hi,
                      ];
                      next[i] = v === "" ? undefined : Number(v);
                      c.setFilterValue(
                        next[0] == null && next[1] == null ? undefined : next,
                      );
                    };
                    return (
                      <fieldset
                        key={c.id}
                        className="av-grid__field av-grid__range"
                      >
                        <legend>{label}</legend>
                        <label
                          htmlFor={`${id}-lo`}
                          className="av-visually-hidden"
                        >{`${label} from`}</label>
                        <Input
                          id={`${id}-lo`}
                          type="number"
                          inputMode="decimal"
                          placeholder={min != null ? `From ${min}` : "From"}
                          value={lo ?? ""}
                          onChange={(e) => set(0, e.currentTarget.value)}
                        />
                        <label
                          htmlFor={`${id}-hi`}
                          className="av-visually-hidden"
                        >{`${label} to`}</label>
                        <Input
                          id={`${id}-hi`}
                          type="number"
                          inputMode="decimal"
                          placeholder={max != null ? `To ${max}` : "To"}
                          value={hi ?? ""}
                          onChange={(e) => set(1, e.currentTarget.value)}
                        />
                      </fieldset>
                    );
                  }
                  return (
                    <div key={c.id} className="av-grid__field">
                      <label htmlFor={id}>{label}</label>
                      <Input
                        id={id}
                        type="search"
                        value={String(c.getFilterValue() ?? "")}
                        onChange={(e) =>
                          c.setFilterValue(e.currentTarget.value || undefined)
                        }
                      />
                    </div>
                  );
                })}
              </div>
              {activeFilters.length > 0 && (
                <Button size="sm" variant="ghost" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
              </GridMenu>
            )}
            <GridMenu name="view" title="View" icon="sliders" label="View" width={440}>
              <fieldset className="av-grid__section av-grid__density">
                <legend>Row height</legend>
                <Segmented
                  name={`${uid}-density`}
                  label="Row height"
                  value={dense ? "compact" : "comfortable"}
                  onValueChange={(v) => setDense(v === "compact")}
                  options={[
                    { value: "comfortable", label: "Comfortable" },
                    { value: "compact", label: "Compact" },
                  ]}
                />
              </fieldset>
              {sortables.length > 0 && (
                <section className="av-grid__section" aria-labelledby={`${uid}-sort-h`}>
                  <h5 id={`${uid}-sort-h`} className="av-grid__section-title">
                    Sort
                  </h5>
                  <p className="av-grid__hint">Or click a column header. Shift+click adds another column.</p>
              <div
                className="av-grid__section-body"
                role="group"
                aria-label="Sort order"
              >
                {[0, 1].map((level) => {
                  const cur = sorting[level];
                  if (level === 1 && !sorting[0]) return null;
                  const name = level === 0 ? "Sort by" : "Then by";
                  const setLevel = (idv: string, desc: boolean) => {
                    // keep the levels before this one and after it; clearing the first level clears all
                    if (!idv && level === 0) return table.setSorting([]);
                    const before = sorting.slice(0, level);
                    const after = sorting
                      .slice(level + 1)
                      .filter((x) => x.id !== idv);
                    table.setSorting([
                      ...before,
                      ...(idv ? [{ id: idv, desc }] : []),
                      ...after,
                    ]);
                  };
                  return (
                    <div key={level} className="av-grid__sort-row">
                      <div className="av-grid__field">
                        <label htmlFor={`${uid}-sort-${level}`}>{name}</label>
                        <Select
                          id={`${uid}-sort-${level}`}
                          value={cur?.id ?? ""}
                          onChange={(e) =>
                            setLevel(e.currentTarget.value, cur?.desc ?? false)
                          }
                          options={[
                            {
                              value: "",
                              label:
                                level === 0 ? "No sorting" : "Nothing else",
                            },
                            ...sortables
                              .filter(
                                (c) => level === 0 || c.id !== sorting[0]?.id,
                              )
                              .map((c) => ({
                                value: c.id,
                                label: columnLabel(c),
                              })),
                          ]}
                        />
                      </div>
                      <div className="av-grid__field">
                        <label htmlFor={`${uid}-dir-${level}`}>Order</label>
                        <Select
                          id={`${uid}-dir-${level}`}
                          value={cur?.desc ? "desc" : "asc"}
                          disabled={!cur}
                          onChange={(e) =>
                            cur &&
                            setLevel(cur.id, e.currentTarget.value === "desc")
                          }
                          options={[
                            { value: "asc", label: "Ascending" },
                            { value: "desc", label: "Descending" },
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
                </section>
              )}
              {groupable && groupables.length > 0 && (
                <section className="av-grid__section av-grid__field">
              <label htmlFor={`${uid}-group`}>Group by</label>
              <Select
                id={`${uid}-group`}
                value={grouping[0] ?? ""}
                onChange={(e) => {
                  table.setGrouping(
                    e.currentTarget.value ? [e.currentTarget.value] : [],
                  );
                  table.setExpanded({});
                }}
                options={[
                  { value: "", label: "Nothing" },
                  ...groupables.map((c) => ({
                    value: c.id,
                    label: columnLabel(c),
                  })),
                ]}
              />
                </section>
              )}
              <section className="av-grid__section" aria-labelledby={`${uid}-cols-h`}>
                <h5 id={`${uid}-cols-h`} className="av-grid__section-title">
                  Columns
                </h5>
            <div className="av-grid__section-body" role="group" aria-label="Columns">
              <p className="av-grid__hint">
                Tick to show a column. Open a column to pin, move or resize it, or drag its edge in the header.
              </p>
              <ul className="av-grid__col-list">
                {table
                  .getAllLeafColumns()
                  .filter((c) => !isOwnColumn(c.id))
                  .sort((a, b) => a.getIndex() - b.getIndex())
                  .map((c, i, all) => {
                    const label = columnLabel(c);
                    const pinned = c.getIsPinned();
                    const size = c.getSize();
                    return (
                      <li key={c.id} className="av-grid__col">
                        <label className="av-check">
                          <input
                            type="checkbox"
                            checked={c.getIsVisible()}
                            disabled={!c.getCanHide()}
                            onChange={c.getToggleVisibilityHandler()}
                          />
                          <span>{label}</span>
                        </label>
                        <details className="av-grid__col-more">
                          <summary aria-label={`Adjust ${label}`}>
                            <span aria-hidden="true">{pinned ? "Pinned · " : ""}{size}px</span>
                            <Icon name="chevronDown" />
                          </summary>
                          <div className="av-grid__col-more-body">
                        <span className="av-grid__col-actions">
                          <label
                            htmlFor={`${uid}-pin-${c.id}`}
                            className="av-visually-hidden"
                          >{`Pin ${label}`}</label>
                          <Select
                            id={`${uid}-pin-${c.id}`}
                            className="av-grid__pin"
                            value={pinned || ""}
                            onChange={(e) =>
                              pinColumn(
                                c.id,
                                (e.currentTarget.value || false) as
                                  | false
                                  | "left"
                                  | "right",
                              )
                            }
                            options={[
                              { value: "", label: "Not pinned" },
                              { value: "left", label: "Pin left" },
                              { value: "right", label: "Pin right" },
                            ]}
                          />
                          <button
                            type="button"
                            className="av-icon-btn av-icon-btn--plain"
                            aria-label={`Move ${label} left`}
                            disabled={i === 0}
                            onClick={() => moveColumn(c.id, -1)}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            className="av-icon-btn av-icon-btn--plain"
                            aria-label={`Move ${label} right`}
                            disabled={i === all.length - 1}
                            onClick={() => moveColumn(c.id, 1)}
                          >
                            →
                          </button>
                        </span>
                        {c.getCanResize() && (
                          <span className="av-grid__width">
                            <label htmlFor={`${uid}-w-${c.id}`}>Width</label>
                            <button
                              type="button"
                              className="av-icon-btn av-icon-btn--plain"
                              aria-label={`Make ${label} narrower`}
                              disabled={size <= (c.columnDef.minSize ?? 64)}
                              onClick={() => resizeColumn(c, -16)}
                            >
                              −
                            </button>
                            <Slider
                              id={`${uid}-w-${c.id}`}
                              className="av-grid__width-slider"
                              min={c.columnDef.minSize ?? 64}
                              max={c.columnDef.maxSize ?? 640}
                              step={8}
                              value={size}
                              formatValue={(v) => `${v} pixels`}
                              onValueChange={(v) =>
                                resizeColumn(c, v - c.getSize())
                              }
                            />
                            <button
                              type="button"
                              className="av-icon-btn av-icon-btn--plain"
                              aria-label={`Make ${label} wider`}
                              disabled={size >= (c.columnDef.maxSize ?? 640)}
                              onClick={() => resizeColumn(c, 16)}
                            >
                              +
                            </button>
                            <output
                              htmlFor={`${uid}-w-${c.id}`}
                              className="av-grid__width-value"
                            >
                              {size}px
                            </output>
                          </span>
                        )}
                          </div>
                        </details>
                      </li>
                    );
                  })}
              </ul>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  table.resetColumnVisibility();
                  table.resetColumnOrder();
                  table.resetColumnSizing();
                  setUserPinning({ left: [], right: [] });
                }}
              >
                Reset columns
              </Button>
            </div>
              </section>
              {csv && (
                <Button size="sm" variant="secondary" onClick={exportNow} disabled={!matching}>
                  <Icon name="download" /> Export {nf.format(matching)} rows as CSV
                </Button>
              )}
            </GridMenu>
          </div>
        </div>
      )}

      {activeFilters.length > 0 && (
        <ul className="av-grid__chips" aria-label="Active filters">
          {activeFilters.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="av-grid__chip"
                aria-label={`Remove filter ${filterLabel(f)}`}
                onClick={() => table.getColumn(f.id)?.setFilterValue(undefined)}
              >
                {filterLabel(f)} <Icon name="close" />
              </button>
            </li>
          ))}
          <li>
            <Button size="sm" variant="link" onClick={clearFilters}>
              Clear all
            </Button>
          </li>
        </ul>
      )}

      <div
        ref={scrollRef}
        className="av-grid__scroll"
        style={{ maxBlockSize: printing ? "none" : height }}
        data-av-scroll
      >
        {busy && data.length > 0 && (
          <div className="av-grid__loading-bar" aria-hidden="true" />
        )}
        <table
          role={isTree ? "treegrid" : "grid"}
          className={cx(
            "av-table",
            "av-grid__table",
            dense && "av-table--compact",
            striped && "av-table--striped",
          )}
          aria-labelledby={captionId}
          aria-describedby={helpId}
          aria-rowcount={rowCount}
          aria-colcount={colCount}
          aria-busy={busy || undefined}
          aria-multiselectable={selectable || undefined}
          aria-readonly={onCellEdit ? undefined : true}
          style={{
            inlineSize: totalWidth,
            minInlineSize: boxWidth > 0 ? undefined : "100%",
          }}
          onKeyDown={onKeyDown}
          onFocus={onFocusCapture}
        >
          <colgroup>
            {cols.map((c) => (
              <col key={c.id} style={{ inlineSize: widthOf(c) }} />
            ))}
          </colgroup>
          <thead>
            <tr aria-rowindex={1}>{cols.map((c, i) => renderHeader(c, i))}</tr>
          </thead>
          <tbody ref={tbodyRef}>
            {bodyState}
            {!bodyState && padTop > 0 && (
              <tr aria-hidden="true" className="av-grid__spacer">
                <td
                  colSpan={colCount}
                  style={{ blockSize: padTop, padding: 0, border: 0 }}
                />
              </tr>
            )}
            {!bodyState &&
              drawn.map(({ item, index }) => {
                const r = index + 1;
                const row = item.row;
                const measure = virtual
                  ? virtualizer.measureElement
                  : undefined;
                if (item.kind === "detail")
                  return (
                    <tr
                      key={`d:${row.id}`}
                      ref={measure}
                      data-index={index}
                      aria-rowindex={r + 1}
                      className="av-grid__detail"
                      data-detail-for={row.id}
                    >
                      <td
                        colSpan={colCount}
                        data-nav={`${r}:0`}
                        data-span
                        tabIndex={tabPos.r === r ? 0 : -1}
                      >
                        <div className="av-grid__spanned">
                          {renderDetail!(row.original)}
                        </div>
                      </td>
                    </tr>
                  );
                const cellsById = new Map(
                  row.getVisibleCells().map((x) => [x.column.id, x]),
                );
                return (
                  <tr
                    key={row.id}
                    ref={measure}
                    data-index={index}
                    data-row-id={row.id}
                    aria-rowindex={r + 1}
                    aria-selected={selectable ? row.getIsSelected() : undefined}
                    aria-expanded={
                      isTree && (row.getIsGrouped() || row.getCanExpand())
                        ? row.getIsExpanded()
                        : undefined
                    }
                    aria-level={isTree ? row.depth + 1 : undefined}
                    data-selected={row.getIsSelected() || undefined}
                    data-group={row.getIsGrouped() || undefined}
                    data-depth={row.depth || undefined}
                    className={cx(row.getIsGrouped() && "av-grid__group")}
                    style={
                      row.depth && !row.getIsGrouped()
                        ? ({ "--av-grid-depth": row.depth } as CSSProperties)
                        : undefined
                    }
                  >
                    {cols.map((c, ci) =>
                      renderCell(row, cellsById.get(c.id), c, r, ci),
                    )}
                  </tr>
                );
              })}
            {!bodyState && padBottom > 0 && (
              <tr aria-hidden="true" className="av-grid__spacer">
                <td
                  colSpan={colCount}
                  style={{ blockSize: padBottom, padding: 0, border: 0 }}
                />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="av-grid__footer">
        <p className="av-grid__status">{rangeLabel()}</p>
        {paged && (
          <div className="av-grid__paging">
            <div className="av-grid__inline-field">
              <label htmlFor={`${uid}-size`}>Rows per page</label>
              <Select
                id={`${uid}-size`}
                value={String(pagination.pageSize)}
                onChange={(e) =>
                  table.setPagination({
                    pageIndex: 0,
                    pageSize: Number(e.currentTarget.value),
                  })
                }
                options={pageSizes.map((n) => ({
                  value: String(n),
                  label: String(n),
                }))}
              />
            </div>
            {pageCount > 1 && (
              <Pagination
                page={pagination.pageIndex + 1}
                totalPages={pageCount}
                onPageChange={(n) => table.setPageIndex(n - 1)}
                label={`${caption} pages`}
              />
            )}
          </div>
        )}
      </div>
      <p
        className="av-visually-hidden"
        aria-live="polite"
        aria-atomic="true"
        data-grid-announcer
      >
        {announcement}
      </p>
    </div>
  );
}
