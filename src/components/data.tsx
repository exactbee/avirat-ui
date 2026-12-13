import { useId, useMemo, useRef, useState, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { useControllable } from "../lib/hooks";
import { Pagination } from "./navigation";
import { Input } from "./forms";
import { Empty } from "./display";

/* ---------------- Table (static) ---------------- */

export type TableProps = AgentProps &
  ComponentPropsWithRef<"table"> & {
    caption?: ReactNode;
    compact?: boolean;
    striped?: boolean;
    /** Rows become label/value cards on phones. Cells need data-label. */
    stackOnPhone?: boolean;
  };

/** A styled `<table>` inside its own scroll box, so wide tables never scroll the page. */
export function Table(props: TableProps) {
  const [agent, { caption, compact, striped, stackOnPhone, className, children, ...rest }] = splitAgentProps(props);
  return (
    <div className="av-table-wrap" role="region" aria-label={typeof caption === "string" ? caption : undefined} tabIndex={0}>
      <table
        {...rest}
        {...agentAttrs("table", agent)}
        className={cx("av-table", compact && "av-table--compact", striped && "av-table--striped", stackOnPhone && "av-table--stack", className)}
      >
        {caption && <caption className="av-table__caption">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

/* ---------------- DataTable ---------------- */

export type Column<Row> = {
  key: string;
  header: ReactNode;
  /** Value used for sorting and filtering. Defaults to row[key]. */
  accessor?: (row: Row) => string | number | Date | null | undefined;
  cell?: (row: Row) => ReactNode;
  sortable?: boolean;
  align?: "start" | "end" | "center";
  /** Plain-text header for the stacked phone layout and for agents. */
  label?: string;
};

export type SortState = { key: string; dir: "ascending" | "descending" } | null;

export type DataTableProps<Row> = AgentProps & {
  rows: Row[];
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  caption: string;
  /** Show a filter box that searches every column. */
  filterable?: boolean;
  filterPlaceholder?: string;
  pageSize?: number;
  selectable?: boolean;
  selected?: string[];
  onSelectedChange?: (keys: string[]) => void;
  sort?: SortState;
  onSortChange?: (s: SortState) => void;
  toolbar?: ReactNode;
  empty?: ReactNode;
  compact?: boolean;
  striped?: boolean;
};

function valueOf<Row>(row: Row, col: Column<Row>) {
  return col.accessor ? col.accessor(row) : (row as Record<string, unknown>)[col.key];
}

/**
 * Sorting (aria-sort), filtering, paging and row selection on a real `<table>`.
 * Every row carries data-agent-id = rowKey, so agents can point at a row precisely.
 */
export function DataTable<Row>(props: DataTableProps<Row>) {
  const [agent, p] = splitAgentProps(props);
  const { rows, columns, rowKey, caption, filterable, filterPlaceholder = "Filter rows", pageSize = 10, selectable, toolbar, empty, compact, striped } = p;
  const [sort, setSort] = useControllable<SortState>(p.sort, null, p.onSortChange);
  const [selected, setSelected] = useControllable<string[]>(p.selected, [], p.onSelectedChange);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const filterId = useId();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => columns.some((c) => String(valueOf(r, c) ?? "").toLowerCase().includes(q)));
  }, [rows, columns, query]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    const out = [...filtered].sort((a, b) => {
      const va = valueOf(a, col);
      const vb = valueOf(b, col);
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "number" && typeof vb === "number") return va - vb;
      if (va instanceof Date && vb instanceof Date) return va.getTime() - vb.getTime();
      return coll.compare(String(va), String(vb));
    });
    return sort.dir === "descending" ? out.reverse() : out;
  }, [filtered, sort, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, totalPages);
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize);
  const visibleKeys = visible.map(rowKey);
  const allOnPage = visibleKeys.length > 0 && visibleKeys.every((k) => selected.includes(k));
  const someOnPage = visibleKeys.some((k) => selected.includes(k));

  const cycleSort = (key: string) => {
    if (!sort || sort.key !== key) setSort({ key, dir: "ascending" });
    else if (sort.dir === "ascending") setSort({ key, dir: "descending" });
    else setSort(null);
  };

  return (
    <div {...agentAttrs("data-table", agent)} data-rows={sorted.length}>
      {(filterable || toolbar) && (
        <div className="av-table__toolbar">
          {filterable && (
            <div style={{ flex: "1 1 240px", maxInlineSize: 360 }}>
              <label htmlFor={filterId} className="av-visually-hidden">
                {filterPlaceholder}
              </label>
              <Input
                id={filterId}
                type="search"
                placeholder={filterPlaceholder}
                value={query}
                onChange={(e) => {
                  setQuery(e.currentTarget.value);
                  setPage(1);
                }}
              />
            </div>
          )}
          {toolbar}
        </div>
      )}
      <p className="av-visually-hidden" aria-live="polite">
        {query ? `${sorted.length} of ${rows.length} rows match.` : ""}
      </p>
      <Table caption={caption} compact={compact} striped={striped} stackOnPhone aria-rowcount={sorted.length + 1}>
        <thead>
          <tr>
            {selectable && (
              <th scope="col" style={{ inlineSize: 52 }}>
                <label className="av-check" style={{ minBlockSize: 0 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all rows on this page"
                    checked={allOnPage}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPage && !allOnPage;
                    }}
                    onChange={() =>
                      setSelected(allOnPage ? selected.filter((k) => !visibleKeys.includes(k)) : Array.from(new Set([...selected, ...visibleKeys])))
                    }
                  />
                </label>
              </th>
            )}
            {columns.map((c) => {
              const dir = sort?.key === c.key ? sort.dir : "none";
              return (
                <th key={c.key} scope="col" aria-sort={c.sortable ? dir : undefined} style={{ textAlign: c.align }}>
                  {c.sortable ? (
                    <button type="button" className="av-table__sort" data-dir={dir} onClick={() => cycleSort(c.key)}>
                      {c.header}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 && (
            <tr>
              <td colSpan={columns.length + (selectable ? 1 : 0)}>{empty ?? <Empty title="No rows match" />}</td>
            </tr>
          )}
          {visible.map((r) => {
            const k = rowKey(r);
            const isSel = selected.includes(k);
            return (
              <tr key={k} data-agent-id={k} data-selected={isSel || undefined}>
                {selectable && (
                  <td data-label="Selected">
                    <label className="av-check" style={{ minBlockSize: 0 }}>
                      <input
                        type="checkbox"
                        aria-label={`Select row ${k}`}
                        checked={isSel}
                        onChange={() => setSelected(isSel ? selected.filter((x) => x !== k) : [...selected, k])}
                      />
                    </label>
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} data-label={c.label ?? (typeof c.header === "string" ? c.header : c.key)} style={{ textAlign: c.align }}>
                    {c.cell ? c.cell(r) : String(valueOf(r, c) ?? "")}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </Table>
      {totalPages > 1 && (
        <div style={{ marginBlockStart: 16 }}>
          <Pagination page={current} totalPages={totalPages} onPageChange={setPage} label={`${caption} pages`} />
        </div>
      )}
    </div>
  );
}

/* ---------------- Tree (WAI-ARIA tree view) ---------------- */

export type TreeNode = { id: string; label: ReactNode; children?: TreeNode[] };

export function Tree(props: AgentProps & {
  nodes: TreeNode[];
  label: string;
  selected?: string;
  onSelect?: (id: string) => void;
  defaultExpanded?: string[];
}) {
  const [agent, { nodes, label, selected, onSelect, defaultExpanded = [] }] = splitAgentProps(props);
  const [expanded, setExpanded] = useState<Set<string>>(new Set(defaultExpanded));
  const [sel, setSel] = useControllable<string | undefined>(selected, undefined, (v) => v && onSelect?.(v));
  const [focusId, setFocusId] = useState<string | undefined>(nodes[0]?.id);
  const rootRef = useRef<HTMLUListElement>(null);

  const visible: Array<{ node: TreeNode; parent?: string }> = [];
  const walk = (ns: TreeNode[], parent?: string) =>
    ns.forEach((n) => {
      visible.push({ node: n, parent });
      if (n.children && expanded.has(n.id)) walk(n.children, n.id);
    });
  walk(nodes);

  const focus = (id: string) => {
    setFocusId(id);
    requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.focus());
  };
  const toggle = (id: string, open?: boolean) =>
    setExpanded((s) => {
      const n = new Set(s);
      (open ?? !n.has(id)) ? n.add(id) : n.delete(id);
      return n;
    });

  const onKey = (e: KeyboardEvent, node: TreeNode, parent?: string) => {
    const i = visible.findIndex((v) => v.node.id === node.id);
    const has = Boolean(node.children?.length);
    const open = expanded.has(node.id);
    const map: Record<string, () => void> = {
      ArrowDown: () => visible[i + 1] && focus(visible[i + 1]!.node.id),
      ArrowUp: () => visible[i - 1] && focus(visible[i - 1]!.node.id),
      ArrowRight: () => (has && !open ? toggle(node.id, true) : has && focus(node.children![0]!.id)),
      ArrowLeft: () => (has && open ? toggle(node.id, false) : parent && focus(parent)),
      Home: () => focus(visible[0]!.node.id),
      End: () => focus(visible[visible.length - 1]!.node.id),
      Enter: () => setSel(node.id),
      " ": () => setSel(node.id),
    };
    if (map[e.key]) {
      e.preventDefault();
      e.stopPropagation();
      map[e.key]!();
    }
  };

  const render = (ns: TreeNode[], level: number, parent?: string): ReactNode =>
    ns.map((n, idx) => {
      const has = Boolean(n.children?.length);
      const open = expanded.has(n.id);
      return (
        <li
          key={n.id}
          role="treeitem"
          data-node={n.id}
          data-agent-id={n.id}
          aria-level={level}
          aria-setsize={ns.length}
          aria-posinset={idx + 1}
          aria-expanded={has ? open : undefined}
          aria-selected={sel === n.id}
          tabIndex={focusId === n.id ? 0 : -1}
          onKeyDown={(e) => onKey(e, n, parent)}
          onFocus={(e) => {
            e.stopPropagation();
            setFocusId(n.id);
          }}
        >
          <div
            className="av-tree__row"
            onClick={(e) => {
              e.stopPropagation();
              setSel(n.id);
              if (has) toggle(n.id);
              setFocusId(n.id);
            }}
          >
            <span className="av-tree__toggle" aria-hidden="true">
              {has ? "›" : ""}
            </span>
            {n.label}
          </div>
          {has && open && <ul role="group">{render(n.children!, level + 1, n.id)}</ul>}
        </li>
      );
    });

  return (
    <ul ref={rootRef} role="tree" aria-label={label} className="av-tree" {...agentAttrs("tree", agent)}>
      {render(nodes, 1)}
    </ul>
  );
}

/* ---------------- Carousel (CSS scroll-snap) ---------------- */

export function Carousel(props: AgentProps & { label: string; slides: ReactNode[]; slideSize?: string; className?: string }) {
  const [agent, { label, slides, slideSize = "85%", className }] = splitAgentProps(props);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const slide = el.firstElementChild as HTMLElement | null;
    el.scrollBy({ left: dir * (slide?.offsetWidth ?? el.clientWidth) * (getComputedStyle(el).direction === "rtl" ? -1 : 1) });
  };
  return (
    <section aria-roledescription="carousel" aria-label={label} className={cx("av-carousel", className)} {...agentAttrs("carousel", agent, String(index))}>
      <div
        ref={track}
        className="av-carousel__track"
        style={{ ["--av-slide-size" as string]: slideSize }}
        onScroll={(e) => {
          const el = e.currentTarget;
          const w = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
          setIndex(Math.round(Math.abs(el.scrollLeft) / w));
        }}
      >
        {slides.map((s, i) => (
          <div key={i} className="av-carousel__slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>
            {s}
          </div>
        ))}
      </div>
      <div className="av-carousel__nav">
        <span className="av-field__hint" aria-live="polite" style={{ marginInlineEnd: "auto", alignSelf: "center" }}>
          {index + 1} / {slides.length}
        </span>
        <button type="button" className="av-icon-btn" aria-label="Previous slide" onClick={() => go(-1)} disabled={index === 0}>
          ←
        </button>
        <button type="button" className="av-icon-btn" aria-label="Next slide" onClick={() => go(1)} disabled={index >= slides.length - 1}>
          →
        </button>
      </div>
    </section>
  );
}
