# Data tables

Avirat UI has three tables. Pick the smallest one that does the job.

| | Import | For |
|---|---|---|
| `Table` | `@exactbee/avirat-ui` | A styled `<table>` you fill yourself. |
| `DataTable` | `@exactbee/avirat-ui` | Up to a few hundred rows: one-column sort, search, pages, selection. No extra packages. |
| `DataGrid` | `@exactbee/avirat-ui/table` | Hundreds to tens of thousands of rows, with every feature below. Built on TanStack Table and TanStack Virtual. |

## DataGrid

```sh
bun add @tanstack/react-table@8 @tanstack/react-virtual@3
```

Both are optional peer dependencies: apps that never import `@exactbee/avirat-ui/table` don't need them.

```tsx
import { DataGrid, createColumnHelper } from "@exactbee/avirat-ui/table";

type Invoice = { id: string; client: string; city: string; amount: number };
const col = createColumnHelper<Invoice>();
const columns = [
  col.accessor("id", { header: "Invoice" }),
  col.accessor("client", { header: "Client", meta: { filter: "text" }, enableGrouping: true }),
  col.accessor("city", { header: "City", meta: { filter: "select" } }),
  col.accessor("amount", {
    header: "Amount",
    aggregationFn: "sum",
    meta: { filter: "range", align: "end", editable: true, format: (v) => `₹${v.toLocaleString("en-IN")}` },
  }),
];

<DataGrid
  data={invoices}
  columns={columns}
  getRowId={(r) => r.id}
  caption="Invoices"
  agentId="invoices"
  selectable
  groupable
  renderDetail={(r) => <InvoiceLines id={r.id} />}
  onCellEdit={(id, column, value) => save(id, column, value)}
/>
```

### What it does

- **Sort** by one column, or Shift+click for more. The **View** menu does the same with no keyboard, for touch screens and the card layout. The main column carries `aria-sort`; the others say their order to screen readers.
- **Search** across columns, and **filter** columns by text, a list of values, or a number range (`meta.filter`). Active filters show as chips you can remove.
- **Pages or virtual scroll.** `virtualize="auto"` (the default) switches to virtual scroll above 100 rows (`virtualThreshold`). `true` or `false` forces it.
- **Columns:** show or hide, pin left or right, move (menu, drag, or Alt+Shift+←/→), and resize: drag the edge of a header (a thin line marks it, and it turns bold on hover), double-click it to reset, open a column in the View menu and use its width slider or the − and + buttons, or press Alt+←/→ on a header. Each column keeps exactly the width it's given; only the last unpinned column takes up any spare room.
- **A calm toolbar.** One row: the search box, then two quiet buttons. **Filter** shows how many filters are on; **View** holds row height (comfortable or compact), sort, group by, the column list and Export CSV. Your own `toolbar` buttons sit just before them. Active filters show as small chips under the toolbar only when some are on, with Clear all. On narrow screens the two buttons keep just their icons.
- **Bulk actions.** While rows are selected, a slim bar takes the toolbar's place: how many are selected, your `bulkActions({ ids, rows })` buttons, Export selected and Clear selection.
- **Menus stay on screen.** Filter and View open in the browser's top layer, so no scrolling box can cut them off. Each one hangs under its button, moves left or right to fit, flips above when there's more room there, and opens as a bottom sheet on screens under 640px wide. Escape, Done or a press outside closes it and puts focus back on its button.
- **Rows:** select (Space, checkboxes, select all matching), expand for details (`renderDetail`) or nested rows (`getSubRows`), group with totals (`groupable`, `aggregationFn`).
- **Edit** cells with `meta.editable` and `onCellEdit`: Enter or F2 or double-click to edit, Enter to save, Escape to cancel.
- **CSV:** Export CSV saves the whole filtered, sorted view, not just the rows on screen. Cells that start with `=`, `+`, `-` or `@` are written as text so spreadsheets don't run them.
- **States:** `loading`, `error` with `onRetry`, and an empty state with Clear filters.
- **Phones:** the toolbar stays one row: search plus the two icon buttons. The table scrolls sideways with its pinned columns, and details, errors and the empty state stay in view while it does. Or set `phoneLayout="cards"` to stack each row as a card (when virtual scroll is off).

### Virtual scroll, safely

Virtual scroll draws only the rows in view, so 50,000 rows scroll as smoothly as 50. What it keeps working:

- **Screen readers** hear the true size: `aria-rowcount` covers every row, and each drawn row carries its real `aria-rowindex`.
- **Keyboard focus** follows you into rows that weren't drawn yet (arrow keys, Page Up/Down, Ctrl+End).
- **Selection, edits, expanded rows and groups** live in the table's state, not the page, so scrolling never loses them.
- **Row heights** are measured as they draw, so wrapped text and detail panels don't overlap.
- **Header and pinned columns** stay put while you scroll either way.
- **Printing** draws every row of the current view, then goes back to virtual scroll.
- **Agents and tests** read counts and rows through the grid's own tools, not the page (see below).

One thing it changes: the browser's own Find (Ctrl+F or ⌘F) only searches rows that are drawn. Use the grid's search box, which searches every row.

### Agents and tests

With `agentId="invoices"` the grid:

- puts a one-line summary of its state on `data-agent-description` (rows, matches, sort, filters, grouping, page, selection, hidden columns), which `window.__avirat.describe()` and `list-ui-elements` return;
- sets `data-state` (`loading`, `error`, `empty`, `ready`), `data-rows`, `data-total`, `data-sort`, `data-page`, `data-pages` and `data-selected`;
- registers WebMCP tools `invoices-read-rows` (state plus any rows, with offset and limit), `invoices-sort`, `invoices-filter` and `invoices-show-row`. They only change the view, never the data. Turn them off with `agentTools={false}`;
- exposes `window.__aviratGrids.invoices` with `state()`, `rows()`, `scrollToRow()` and `csv()`.

In Playwright:

```ts
import { dataGrid } from "@exactbee/avirat-ui/testing";

const g = dataGrid(page, "invoices");
expect((await g.state())!.matching).toBe(5000);
await g.scrollToRow("INV-04000");
await g.cell("INV-04000", "amount").dblclick();
```

`handleRef` gives your own code the same calls plus the TanStack `table` instance.
