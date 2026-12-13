// Plain types for DataGrid snapshots, with no TanStack imports, so @exactbee/avirat-ui/testing can use them.

/** One row as plain text, keyed by column id. What agents and tests read. */
export type GridRowRecord = { id: string; index: number; values: Record<string, string> };

/** What `window.__aviratGrids[agentId].state()` and the read tool return. */
export type GridSnapshot = {
  summary: string;
  total: number;
  matching: number;
  /** Rows drawn in the page right now (virtual scroll draws a window, not every row). */
  rendered: number;
  virtual: boolean;
  page: number | null;
  pages: number | null;
  pageSize: number | null;
  sort: Array<{ column: string; direction: "ascending" | "descending" }>;
  search: string;
  filters: Array<{ column: string; value: unknown }>;
  grouping: string[];
  selected: string[];
  columns: Array<{ id: string; label: string; visible: boolean; pinned: false | "left" | "right" }>;
  state: "loading" | "error" | "empty" | "ready";
};

export interface GridBridge {
  state(): GridSnapshot;
  /** Rows of the whole current view (filters and sort applied), not just the drawn ones. */
  rows(options?: { offset?: number; limit?: number }): GridRowRecord[];
  /** Brings a row into view (changing page or scrolling, expanding groups). Resolves false if no such row. */
  scrollToRow(rowId: string, options?: { focus?: boolean }): Promise<boolean>;
  /** The whole view as CSV text. */
  csv(): string;
}

declare global {
  interface Window {
    __aviratGrids?: Record<string, GridBridge>;
  }
}
