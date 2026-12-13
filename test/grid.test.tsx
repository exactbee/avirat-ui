import { afterEach, beforeAll, describe, expect, mock, test } from "bun:test";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createRef, useState } from "react";
import { AviratRoot } from "../src";
import { createColumnHelper, DataGrid, toCsv, type DataGridHandle, type DataGridProps } from "../src/table";
import { axeViolations } from "./helpers";

type Invoice = { id: string; client: string; city: string; status: string; amount: number; hours: number; note: string };

const cities = ["Pune", "Mumbai", "Bengaluru", "Delhi", "Ahmedabad"];
const statuses = ["Paid", "Due", "Overdue"];
function makeRows(n: number): Invoice[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `INV-${String(i + 1).padStart(5, "0")}`,
    client: `Client ${String.fromCharCode(65 + (i % 26))}`,
    city: cities[i % cities.length]!,
    status: statuses[i % statuses.length]!,
    amount: 1000 + ((i * 7919) % 90000),
    hours: (i % 40) + 1,
    note: i === 3 ? '=HYPERLINK("http://x")' : i === 4 ? 'Says "hi", then leaves' : "",
  }));
}

const h = createColumnHelper<Invoice>();
const columns = [
  h.accessor("id", { header: "Invoice", meta: { label: "Invoice" } }),
  h.accessor("client", { header: "Client", meta: { filter: "text" }, enableGrouping: true }),
  h.accessor("city", { header: "City", meta: { filter: "select" } }),
  h.accessor("status", { header: "Status", meta: { filter: "select", editable: true, editor: "select", options: statuses } }),
  h.accessor("amount", { header: "Amount", meta: { filter: "range", align: "end", editable: true, format: (v) => `₹${v}` }, aggregationFn: "sum" }),
  h.accessor("hours", { header: "Hours", meta: { align: "end" }, aggregationFn: "sum" }),
  h.accessor("note", { header: "Note" }),
];

function Grid(props: Partial<DataGridProps<Invoice>> & { rows?: number }) {
  const { rows = 50, ...rest } = props;
  return (
    <AviratRoot applyToDocument={false}>
      <DataGrid<Invoice> data={makeRows(rows)} columns={columns} getRowId={(r) => r.id} caption="Invoices" agentId="invoices" {...rest} />
    </AviratRoot>
  );
}
/** Opens a column's own settings (pin, move, width) in the View menu. */
function openColumn(label: string) {
  const summary = screen.getByLabelText(`Adjust ${label}`);
  (summary.parentElement as HTMLDetailsElement).open = true;
}
/** Opens a toolbar menu (Filter, View) by its button. */
function openMenu(name: string) {
  const btn = document.querySelector<HTMLButtonElement>(`button[data-grid-menu="${name}"]`)!;
  if (btn.getAttribute("aria-expanded") !== "true") fireEvent.click(btn);
  return document.querySelector<HTMLElement>(`[role="dialog"][data-grid-menu="${name}"]`)!;
}
const root = () => screen.getByTestId("invoices");
const grid = () => root().querySelector<HTMLTableElement>("table")!;
const bodyRows = () => Array.from(grid().querySelectorAll<HTMLTableRowElement>("tbody tr[data-row-id]"));

const tools = new Map<string, { execute: (a: unknown, o: unknown) => Promise<{ content: Array<{ text: string }>; isError?: boolean }> }>();
beforeAll(() => {
  (document as unknown as { modelContext: unknown }).modelContext = {
    registerTool: (tool: { name: string }, { signal }: { signal: AbortSignal }) => {
      tools.set(tool.name, tool as never);
      signal.addEventListener("abort", () => tools.delete(tool.name));
    },
  };
});
afterEach(() => cleanup());
const call = async (name: string, args: unknown) => {
  const t = tools.get(name);
  if (!t) throw new Error(`no tool ${name}`);
  let res!: { content: Array<{ text: string }>; isError?: boolean };
  await act(async () => {
    res = await t.execute(args, { signal: new AbortController().signal });
  });
  if (res.isError) return { ...res, json: null, message: res.content[0]?.text };
  return { ...res, json: res.content[0]?.text ? JSON.parse(res.content[0].text) : null };
};

describe("DataGrid: small tables use pages", () => {
  test("50 rows: pages of 25, full ARIA counts, no axe violations", async () => {
    const { container } = render(<Grid rows={50} />);
    expect(root().getAttribute("data-virtual")).toBeNull();
    expect(root().getAttribute("data-pages")).toBe("2");
    expect(bodyRows().length).toBe(25);
    expect(grid().getAttribute("aria-rowcount")).toBe("26");
    expect(bodyRows()[0]!.getAttribute("aria-rowindex")).toBe("2");
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(bodyRows()[0]!.getAttribute("data-row-id")).toBe("INV-00026");
    expect(root().getAttribute("data-page")).toBe("2");
  });
});

describe("DataGrid: virtual scroll by default for big tables", () => {
  test("5,000 rows: on by default, draws a window, still reports every row", async () => {
    const handle = createRef<DataGridHandle<Invoice>>();
    render(<Grid rows={5000} handleRef={handle} />);
    expect(root().getAttribute("data-virtual")).toBe("true");
    expect(root().getAttribute("data-total")).toBe("5000");
    expect(grid().getAttribute("aria-rowcount")).toBe("5001");
    const drawn = bodyRows();
    expect(drawn.length).toBeGreaterThan(0);
    expect(drawn.length).toBeLessThan(200);
    // aria-rowindex is the row's place in the full list, so screen readers know the true size.
    drawn.forEach((tr, i) => expect(tr.getAttribute("aria-rowindex")).toBe(String(i + 2)));
    const s = window.__aviratGrids!.invoices!.state();
    expect(s.total).toBe(5000);
    expect(s.matching).toBe(5000);
    expect(s.virtual).toBe(true);
    expect(s.rendered).toBe(drawn.length);
    expect(s.summary).toContain("5,000 rows");
    expect(root().getAttribute("data-agent-description")).toContain("all rows in one scrolling list");
    // agents and tests can read any row, drawn or not
    const tail = window.__aviratGrids!.invoices!.rows({ offset: 4995, limit: 10 });
    expect(tail.map((r) => r.id)).toEqual(["INV-04996", "INV-04997", "INV-04998", "INV-04999", "INV-05000"]);
    expect(handle.current!.table.getCoreRowModel().rows.length).toBe(5000);
  });

  test("threshold and override: 100 rows stay paged, virtualize forces either way", () => {
    render(<Grid rows={100} />);
    expect(root().getAttribute("data-virtual")).toBeNull();
    cleanup();
    render(<Grid rows={101} />);
    expect(root().getAttribute("data-virtual")).toBe("true");
    cleanup();
    render(<Grid rows={5000} virtualize={false} />);
    expect(root().getAttribute("data-virtual")).toBeNull();
    expect(root().getAttribute("data-pages")).toBe("200");
    cleanup();
    render(<Grid rows={20} virtualize virtualThreshold={10} />);
    expect(root().getAttribute("data-virtual")).toBe("true");
  });

  test("selection lives in table state, so it survives scrolling, paging and filtering", async () => {
    const onSel = mock((ids: string[]) => ids);
    render(<Grid rows={5000} selectable onSelectionChange={onSel} />);
    const first = bodyRows()[0]!;
    fireEvent.click(within(first).getByRole("checkbox"));
    expect(root().getAttribute("data-selected")).toBe("1");
    await act(async () => {
      await window.__aviratGrids!.invoices!.scrollToRow("INV-04000");
    });
    await act(async () => {
      await window.__aviratGrids!.invoices!.scrollToRow("INV-00001");
    });
    expect(within(bodyRows()[0]!).getByRole("checkbox")).toHaveProperty("checked", true);
    expect(onSel).toHaveBeenLastCalledWith(["INV-00001"]);
    // while rows are selected the toolbar is a slim bar of actions; clearing brings the search back
    expect(screen.getByRole("toolbar", { name: "Actions for 1 selected rows" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Search 5,000 rows")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    // select all = every matching row, not just the drawn ones
    fireEvent.change(screen.getByPlaceholderText("Search 5,000 rows"), { target: { value: "Pune" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Select all 1,000 matching rows/ }));
    expect(window.__aviratGrids!.invoices!.state().selected.length).toBe(1000);
  });

  test("print draws every row, then returns to virtual scroll", () => {
    render(<Grid rows={600} />);
    expect(bodyRows().length).toBeLessThan(200);
    act(() => {
      window.dispatchEvent(new Event("beforeprint"));
    });
    expect(bodyRows().length).toBe(600);
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(bodyRows().length).toBeLessThan(200);
  });
});

describe("DataGrid: sorting, filters and grouping", () => {
  test("multi-column sort: click, then Shift+click; aria-sort on the main column only", () => {
    render(<Grid rows={30} />);
    const header = (name: string) => grid().querySelector<HTMLElement>(`th[data-col-id="${name}"]`)!;
    fireEvent.click(within(header("city")).getByRole("button"));
    fireEvent.click(within(header("amount")).getByRole("button"), { shiftKey: true });
    expect(root().getAttribute("data-sort")).toBe("city:asc,amount:asc");
    expect(header("city").getAttribute("aria-sort")).toBe("ascending");
    expect(header("amount").getAttribute("aria-sort")).toBe("none");
    expect(header("amount").textContent).toContain("sort 2, ascending");
    const cityCells = bodyRows().map((r) => r.querySelector('[data-col-id="city"]')!.textContent);
    expect(cityCells.slice(0, 3)).toEqual(["Ahmedabad", "Ahmedabad", "Ahmedabad"]);
    const amounts = bodyRows()
      .filter((r) => r.querySelector('[data-col-id="city"]')!.textContent === "Ahmedabad")
      .map((r) => Number(r.querySelector('[data-col-id="amount"]')!.textContent!.slice(1)));
    expect([...amounts].sort((a, b) => a - b)).toEqual(amounts);
  });

  test("search, column filters, chips and the screen-reader announcement", async () => {
    render(<Grid rows={300} />);
    fireEvent.change(screen.getByPlaceholderText("Search 300 rows"), { target: { value: "Client B" } });
    expect(root().getAttribute("data-rows")).toBe(String(window.__aviratGrids!.invoices!.state().matching));
    openMenu("filters");
    fireEvent.change(within(screen.getByRole("group", { name: "Column filters" })).getByLabelText("City"), { target: { value: "Pune" } });
    fireEvent.change(screen.getByLabelText("Amount from"), { target: { value: "50000" } });
    const s = window.__aviratGrids!.invoices!.state();
    const all = window.__aviratGrids!.invoices!.rows({ limit: 500 });
    expect(all.every((r) => r.values.city === "Pune" && Number(r.values.amount!.slice(1)) >= 50000 && r.values.client!.includes("Client B"))).toBe(true);
    expect(all.length).toBe(s.matching);
    expect(screen.getByRole("list", { name: "Active filters" }).textContent).toContain("City: Pune");
    await waitFor(() => expect(document.querySelector("[data-grid-announcer]")!.textContent).toContain("match"), { timeout: 1500 });
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(window.__aviratGrids!.invoices!.state().matching).toBe(300);
  });

  test("no matches shows an empty state with Clear filters", () => {
    render(<Grid rows={40} />);
    fireEvent.change(screen.getByPlaceholderText("Search 40 rows"), { target: { value: "zzz-nothing" } });
    expect(root().getAttribute("data-state")).toBe("empty");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(root().getAttribute("data-state")).toBe("ready");
  });

  test("group by client with totals, as a treegrid", () => {
    render(<Grid rows={52} groupable />);
    fireEvent.change(screen.getByLabelText("Group by"), { target: { value: "client" } });
    expect(screen.getByRole("treegrid")).toBeTruthy();
    const groups = grid().querySelectorAll("tbody tr[data-group]");
    expect(groups.length).toBe(25); // first page of 26 groups
    const a = groups[0]!;
    expect(a.textContent).toContain("Client A");
    expect(a.textContent).toContain("(2)");
    expect(a.getAttribute("aria-expanded")).toBe("false");
    const rows = makeRows(52).filter((r) => r.client === "Client A");
    expect(a.querySelector('[data-col-id="hours"]')!.textContent).toBe(String(rows.reduce((t, r) => t + r.hours, 0)));
    fireEvent.click(within(a as HTMLElement).getByRole("button", { expanded: false }));
    expect(grid().querySelectorAll('tbody tr[aria-level="2"]').length).toBe(2);
  });
});

describe("DataGrid: columns", () => {
  test("hide, pin and move columns from the Columns panel", () => {
    render(<Grid rows={20} />);
    const headers = () => Array.from(grid().querySelectorAll("thead th")).map((th) => th.getAttribute("data-col-id"));
    openMenu("view");
    openColumn("Amount");
    openColumn("City");
    fireEvent.click(screen.getByRole("checkbox", { name: "Note" }));
    expect(headers()).not.toContain("note");
    fireEvent.change(screen.getByLabelText("Pin Amount"), { target: { value: "left" } });
    expect(headers()[0]).toBe("amount");
    expect(grid().querySelector('th[data-col-id="amount"]')!.getAttribute("data-pinned")).toBe("left");
    fireEvent.click(screen.getByRole("button", { name: "Move City right" }));
    expect(headers().indexOf("status")).toBeLessThan(headers().indexOf("city"));
    expect(window.__aviratGrids!.invoices!.state().summary).toContain("1 column hidden");
  });

  test("Alt+Arrow resizes and Alt+Shift+Arrow moves a column from its header", () => {
    render(<Grid rows={10} />);
    const th = grid().querySelector<HTMLElement>('th[data-col-id="client"]')!;
    const btn = within(th).getByRole("button");
    btn.focus();
    fireEvent.keyDown(btn, { key: "ArrowRight", altKey: true });
    expect(th.style.inlineSize).toBe("176px");
    fireEvent.keyDown(btn, { key: "ArrowLeft", altKey: true, shiftKey: true });
    const ids = Array.from(grid().querySelectorAll("thead th")).map((x) => x.getAttribute("data-col-id"));
    expect(ids.indexOf("client")).toBeLessThan(ids.indexOf("id"));
  });
});

describe("DataGrid: keyboard and editing", () => {
  test("arrow keys move one cell at a time with a single tab stop", async () => {
    render(<Grid rows={30} />);
    const tabStops = () => grid().querySelectorAll('[tabindex="0"]');
    expect(tabStops().length).toBe(1);
    const cell = (r: number, c: number) => grid().querySelector<HTMLElement>(`[data-nav="${r}:${c}"]`)!;
    cell(1, 0).focus();
    fireEvent.keyDown(cell(1, 0), { key: "ArrowDown" });
    await new Promise((r) => setTimeout(r, 50));
    if (process.env.GRID_DEBUG) console.log("ACTIVE", document.activeElement?.tagName, document.activeElement?.getAttribute("data-nav"), document.activeElement?.className);
    await waitFor(() => expect(document.activeElement).toBe(cell(2, 0)));
    fireEvent.keyDown(cell(2, 0), { key: "ArrowRight" });
    await waitFor(() => expect(document.activeElement).toBe(cell(2, 1)));
    fireEvent.keyDown(cell(2, 1), { key: "End", ctrlKey: true });
    await waitFor(() => expect(document.activeElement?.closest("[data-nav]")?.getAttribute("data-nav")).toBe("25:6"));
    expect(tabStops().length).toBe(1);
  });

  test("keyboard focus follows into rows that virtual scroll hasn't drawn yet", async () => {
    render(<Grid rows={3000} />);
    const first = grid().querySelector<HTMLElement>('[data-nav="1:0"]')!;
    first.focus();
    fireEvent.keyDown(first, { key: "End", ctrlKey: true });
    await waitFor(() => expect(document.activeElement?.closest("[data-nav]")?.getAttribute("data-nav")).toBe("3000:6"), { timeout: 2000 });
    expect(document.activeElement?.closest("tr")?.getAttribute("aria-rowindex")).toBe("3001");
  });

  test("Enter edits, Enter saves through onCellEdit, Escape cancels", async () => {
    function Editable() {
      const [rows, setRows] = useState(makeRows(20));
      return (
        <AviratRoot applyToDocument={false}>
          <DataGrid<Invoice>
            data={rows}
            columns={columns}
            getRowId={(r) => r.id}
            caption="Invoices"
            agentId="invoices"
            onCellEdit={(id, col, value) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [col]: value } : r)))}
          />
        </AviratRoot>
      );
    }
    render(<Editable />);
    const amount = () => bodyRows()[0]!.querySelector<HTMLElement>('[data-col-id="amount"]')!;
    amount().focus();
    fireEvent.keyDown(amount(), { key: "Enter" });
    const input = within(amount()).getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "4242" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(amount().textContent).toBe("₹4242"));
    expect(window.__aviratGrids!.invoices!.rows({ limit: 1 })[0]!.values.amount).toBe("₹4242");
    // read-only cells say so
    expect(bodyRows()[0]!.querySelector('[data-col-id="id"]')!.getAttribute("aria-readonly")).toBe("true");
    fireEvent.doubleClick(amount());
    const again = within(amount()).getByRole("spinbutton");
    fireEvent.change(again, { target: { value: "1" } });
    fireEvent.keyDown(again, { key: "Escape" });
    await waitFor(() => expect(amount().textContent).toBe("₹4242"));
  });

  test("expandable rows show details under the row", () => {
    render(<Grid rows={10} renderDetail={(r) => <p>Details for {r.id}</p>} />);
    const btn = screen.getByRole("button", { name: "Show details for INV-00001" });
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Details for INV-00001")).toBeTruthy();
    expect(grid().getAttribute("aria-rowcount")).toBe("12");
  });
});

describe("DataGrid: CSV, states and agents", () => {
  test("CSV exports the whole filtered view, safely", () => {
    const handle = createRef<DataGridHandle<Invoice>>();
    render(<Grid rows={2000} handleRef={handle} />);
    const csv = toCsv(handle.current!.table);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe("Invoice,Client,City,Status,Amount,Hours,Note");
    expect(lines.length).toBe(2001);
    expect(lines[4]).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(lines[5]).toContain(`"Says ""hi"", then leaves"`);
    fireEvent.change(screen.getByPlaceholderText("Search 2,000 rows"), { target: { value: "Mumbai" } });
    expect(window.__aviratGrids!.invoices!.csv().trim().split("\r\n").length).toBe(401);
  });

  test("loading, error and retry", () => {
    const retry = mock(() => {});
    render(<Grid rows={0} loading />);
    expect(root().getAttribute("data-state")).toBe("loading");
    expect(grid().getAttribute("aria-busy")).toBe("true");
    cleanup();
    render(<Grid rows={10} error="The server didn’t answer." onRetry={retry} />);
    expect(root().getAttribute("data-state")).toBe("error");
    expect(screen.getByRole("alert").textContent).toContain("The server didn’t answer.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });

  test("WebMCP tools read, sort, filter and bring any row into view", async () => {
    render(<Grid rows={4000} />);
    await waitFor(() => expect(tools.has("invoices-read-rows")).toBe(true));
    const read = await call("invoices-read-rows", { offset: 3998, limit: 5 });
    if (read.isError) throw new Error(String((read as { message?: string }).message));
    expect(read.json.total).toBe(4000);
    expect(read.json.rows.map((r: { id: string }) => r.id)).toEqual(["INV-03999", "INV-04000"]);
    await call("invoices-sort", { by: [{ column: "Amount", direction: "descending" }] });
    expect(root().getAttribute("data-sort")).toBe("amount:desc");
    const bad = await call("invoices-sort", { by: [{ column: "Nope" }] });
    expect(bad.isError).toBe(true);
    await call("invoices-filter", { column: "city", value: "Delhi" });
    expect(window.__aviratGrids!.invoices!.state().matching).toBe(800);
    await call("invoices-filter", { clear: true });
    const shown = await call("invoices-show-row", { rowId: "INV-03500" });
    expect(shown.json.row.id).toBe("INV-03500");
    const describe = window.__aviratGrids!.invoices!.state();
    expect(describe.sort).toEqual([{ column: "amount", direction: "descending" }]);
  });

  test("no axe violations with selection, grouping and virtual scroll", async () => {
    const { container } = render(<Grid rows={400} selectable groupable renderDetail={(r) => <p>{r.note || "No note"}</p>} />);
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("DataGrid: toolbar menus", () => {
  test("menus start closed, open from their button, and close with Escape, Done or a press outside", () => {
    render(<Grid rows={20} />);
    const btn = document.querySelector<HTMLButtonElement>('button[data-grid-menu="filters"]')!;
    const panel = document.querySelector<HTMLElement>('[role="dialog"][data-grid-menu="filters"]')!;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(panel.hidden).toBe(true);
    fireEvent.click(btn);
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(panel.hidden).toBe(false);
    expect(panel.getAttribute("aria-labelledby")).toBeTruthy();
    expect(screen.getByRole("dialog", { name: "Filter rows" })).toBe(panel);
    expect(panel.getAttribute("data-placement")).toBe("below");
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(btn);
    fireEvent.click(btn);
    fireEvent.click(within(panel).getByRole("button", { name: "Done" }));
    expect(panel.hidden).toBe(true);
    fireEvent.click(btn);
    fireEvent.pointerDown(document.body);
    expect(panel.hidden).toBe(true);
  });

  test("on a phone-sized screen a menu opens as a bottom sheet", () => {
    const w = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 375 });
    try {
      render(<Grid rows={20} />);
      expect(openMenu("view").getAttribute("data-placement")).toBe("sheet");
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: w });
    }
  });

  test("the Sort menu sorts by one column, then another, without a keyboard modifier", () => {
    render(<Grid rows={30} />);
    const panel = openMenu("view");
    fireEvent.change(within(panel).getByLabelText("Sort by"), { target: { value: "city" } });
    expect(root().getAttribute("data-sort")).toBe("city:asc");
    fireEvent.change(within(panel).getAllByLabelText("Order")[0]!, { target: { value: "desc" } });
    expect(root().getAttribute("data-sort")).toBe("city:desc");
    fireEvent.change(within(panel).getByLabelText("Then by"), { target: { value: "amount" } });
    expect(root().getAttribute("data-sort")).toBe("city:desc,amount:asc");
    fireEvent.change(within(panel).getByLabelText("Sort by"), { target: { value: "" } });
    expect(root().getAttribute("data-sort")).toBeNull();
  });
});

describe("DataGrid: column widths", () => {
  test("the Columns menu resizes a column with its slider and its narrower and wider buttons", () => {
    render(<Grid rows={10} />);
    const th = () => grid().querySelector<HTMLElement>('th[data-col-id="client"]')!;
    const panel = openMenu("view");
    openColumn("Client");
    expect(th().style.inlineSize).toBe("160px");
    fireEvent.click(within(panel).getByRole("button", { name: "Make Client wider" }));
    expect(th().style.inlineSize).toBe("176px");
    fireEvent.click(within(panel).getByRole("button", { name: "Make Client narrower" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Make Client narrower" }));
    expect(th().style.inlineSize).toBe("144px");
    const clientSlider = panel.querySelector<HTMLInputElement>(`input[type="range"][id$="-w-client"]`)!;
    fireEvent.change(clientSlider, { target: { value: "320" } });
    expect(th().style.inlineSize).toBe("320px");
    expect(clientSlider.getAttribute("aria-valuetext")).toBe("320 pixels");
    expect(window.__aviratGrids!.invoices!.state().state).toBeDefined();
  });

  test("every column keeps its own width; only the last unpinned column takes spare room", () => {
    const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get() {
        return (this as HTMLElement).hasAttribute("data-av-scroll") ? 2000 : 0;
      },
    });
    try {
      render(<Grid rows={10} />);
      const w = (id: string) => grid().querySelector<HTMLElement>(`th[data-col-id="${id}"]`)!.style.inlineSize;
      expect(w("client")).toBe("160px");
      expect(w("city")).toBe("160px");
      expect(w("note")).toBe(`${2000 - 160 * 6}px`);
      expect(grid().style.inlineSize).toBe("2000px");
      const btn = within(grid().querySelector<HTMLElement>('th[data-col-id="client"]')!).getByRole("button");
      btn.focus();
      fireEvent.keyDown(btn, { key: "ArrowLeft", altKey: true });
      expect(w("client")).toBe("144px"); // shrinking a column really shrinks it
      expect(w("note")).toBe(`${2000 - 160 * 5 - 144}px`);
    } finally {
      if (desc) Object.defineProperty(HTMLElement.prototype, "clientWidth", desc);
    }
  });
});

describe("DataGrid: a calm toolbar", () => {
  test("one row: search, then just the Filter and View buttons", () => {
    render(<Grid rows={20} />);
    const bar = root().querySelector(".av-grid__toolbar")!;
    const outside = (el: Element) => !el.closest('[role="dialog"]');
    const buttons = Array.from(bar.querySelectorAll("button")).filter(outside).map((b) => b.getAttribute("aria-label") ?? b.textContent?.trim());
    expect(buttons).toEqual(["Filter", "View"]);
    expect(Array.from(bar.querySelectorAll("select")).filter(outside)).toEqual([]);
    expect(screen.queryByRole("list", { name: "Active filters" })).toBeNull();
  });

  test("the Filter button counts active filters, and chips show only when filters are on", () => {
    render(<Grid rows={20} />);
    const panel = openMenu("filters");
    fireEvent.change(within(panel).getByLabelText("City"), { target: { value: "Pune" } });
    expect(document.querySelector('button[data-grid-menu="filters"]')!.getAttribute("aria-label")).toBe("Filter, 1 on");
    expect(screen.getByRole("list", { name: "Active filters" }).textContent).toContain("City: Pune");
    fireEvent.click(screen.getByRole("button", { name: "Remove filter City: Pune" }));
    expect(screen.queryByRole("list", { name: "Active filters" })).toBeNull();
  });

  test("selected rows swap the toolbar for a slim bar with your actions", () => {
    const onArchive = mock((ids: string[]) => ids);
    render(
      <Grid
        rows={20}
        selectable
        bulkActions={({ ids, rows }) => (
          <button type="button" onClick={() => onArchive(ids)}>
            Archive {rows.length}
          </button>
        )}
      />,
    );
    fireEvent.click(within(bodyRows()[0]!).getByRole("checkbox"));
    fireEvent.click(within(bodyRows()[1]!).getByRole("checkbox"));
    const bar = screen.getByRole("toolbar", { name: "Actions for 2 selected rows" });
    fireEvent.click(within(bar).getByRole("button", { name: "Archive 2" }));
    expect(onArchive).toHaveBeenCalledWith(["INV-00001", "INV-00002"]);
    expect(within(bar).getByRole("button", { name: "Export selected" })).toBeTruthy();
    fireEvent.click(within(bar).getByRole("button", { name: "Clear selection" }));
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.getByPlaceholderText("Search 20 rows")).toBeTruthy();
  });

  test("row height switches between comfortable and compact in the View menu", () => {
    render(<Grid rows={20} />);
    const panel = openMenu("view");
    expect(root().className).not.toContain("av-grid--compact");
    fireEvent.click(within(panel).getByRole("radio", { name: "Compact" }));
    expect(root().className).toContain("av-grid--compact");
  });
});
