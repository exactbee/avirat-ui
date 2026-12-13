/**
 * @exactbee/avirat-ui/testing — helpers for testing Avirat UI pages with Playwright
 * (or any runner with a Playwright-like `page`). No runtime dependency on Playwright:
 * pass your own `page` object.
 *
 * Every component carries:
 *   data-av="<component>"   what it is            → page.locator('[data-av="dialog"]')
 *   data-testid="<id>"      your agentId          → page.getByTestId("checkout")
 *   data-agent-id="<id>"    the same id, for agents
 *   data-state="<state>"    open, closed, checked, loading, sorted...
 * Prefer roles and names first (page.getByRole("button", { name: "Save" })), then
 * test ids, then data-av. This module adds the parts roles can't express.
 */

import type {} from "../agent";
import type { GridRowRecord, GridSnapshot } from "../table/types";

// Structural types so this file doesn't import Playwright.
export interface LocatorLike {
  first(): LocatorLike;
  nth(i: number): LocatorLike;
  filter(options: { hasText?: string | RegExp }): LocatorLike;
  locator(selector: string): LocatorLike;
  getAttribute(name: string): Promise<string | null>;
  count(): Promise<number>;
}
export interface PageLike {
  locator(selector: string): LocatorLike;
  evaluate<R, A = undefined>(fn: (arg: A) => R | Promise<R>, arg?: A): Promise<R>;
  setViewportSize?(size: { width: number; height: number }): Promise<void>;
}

/** Standard viewports for responsive checks. */
export const viewports = {
  phone: { width: 375, height: 812 },
  smallPhone: { width: 320, height: 640 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1280, height: 800 },
  desktop: { width: 1920, height: 1080 },
} as const;
export type ViewportName = keyof typeof viewports;

const attr = (v: string) => v.replace(/["\\]/g, "\\$&");

/** Locators for Avirat components. */
export function av<L extends LocatorLike>(page: { locator(selector: string): L; evaluate: PageLike["evaluate"] }) {
  return {
    /** All instances of one component: av(page).component("dialog"). Narrow with { name }. */
    component(name: string, options?: { name?: string | RegExp }): L {
      const loc = page.locator(`[data-av="${attr(name)}"]`);
      return options?.name ? (loc.filter({ hasText: options.name }) as L) : loc;
    },
    /** An element by the agentId you gave it. Same as page.getByTestId(id). */
    byId(id: string): L {
      return page.locator(`[data-agent-id="${attr(id)}"]`);
    },
    /** The element's data-state ("open", "checked", "loading"...). */
    state(locator: LocatorLike) {
      return locator.getAttribute("data-state");
    },
    /** The read-only snapshot an agent sees (needs <AgentInspector /> on the page). */
    snapshot(options?: { all?: boolean; includeHidden?: boolean }) {
      return page.evaluate((o) => window.__avirat?.describe(o) ?? null, options);
    },
    /** How many of each component are on the page. */
    inventory() {
      return page.evaluate(() => window.__avirat?.inventory() ?? null);
    },
    /** Theme and light/dark mode currently showing. */
    appearance() {
      return page.evaluate(() => window.__avirat?.appearance() ?? null);
    },
  };
}

export interface LayoutIssue {
  kind: "page-overflow" | "element-overflow" | "small-target";
  selector: string;
  detail: string;
}

/**
 * Runs in the browser: finds horizontal page overflow, Avirat components that stick out
 * of the viewport, and interactive targets smaller than `minTarget` px (WCAG 2.5.8 asks for 24).
 * Elements inside a horizontal scroller (tables, tab lists, carousels) are allowed to overflow.
 */
export function checkLayout(page: PageLike, options: { minTarget?: number } = {}): Promise<LayoutIssue[]> {
  return page.evaluate(({ minTarget }) => {
    const issues: Array<{ kind: "page-overflow" | "element-overflow" | "small-target"; selector: string; detail: string }> = [];
    const vw = document.documentElement.clientWidth;
    const name = (el: Element) => {
      const av = el.getAttribute("data-av");
      const id = el.getAttribute("data-agent-id");
      return `${el.tagName.toLowerCase()}${av ? `[data-av="${av}"]` : ""}${id ? `[data-agent-id="${id}"]` : ""}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`;
    };
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
      }
      return false;
    };
    const visible = (el: Element) => {
      const h = el as HTMLElement;
      if (typeof h.checkVisibility === "function" && !h.checkVisibility()) return false;
      const r = h.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    if (document.documentElement.scrollWidth > vw + 1) {
      issues.push({ kind: "page-overflow", selector: "html", detail: `page is ${document.documentElement.scrollWidth}px wide in a ${vw}px viewport` });
    }
    document.querySelectorAll("[data-av]").forEach((el) => {
      if (!visible(el) || inScroller(el)) return;
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 || r.left < -1) issues.push({ kind: "element-overflow", selector: name(el), detail: `spans ${Math.round(r.left)}–${Math.round(r.right)}px in a ${vw}px viewport` });
    });
    document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=option], [role=menuitem], [role=checkbox], [role=switch], [role=radio]").forEach((el) => {
      if (!visible(el)) return;
      const t = el as HTMLElement;
      // Inline text links and visually hidden native inputs inside a styled label are exempt.
      if (t.tagName === "A" && getComputedStyle(t).display === "inline") return;
      if (t.tagName === "INPUT" && (t.closest("label") || getComputedStyle(t).opacity === "0")) return;
      const r = t.getBoundingClientRect();
      if (r.width < minTarget || r.height < minTarget) issues.push({ kind: "small-target", selector: name(t), detail: `${Math.round(r.width)}×${Math.round(r.height)}px` });
    });
    return issues;
  }, { minTarget: options.minTarget ?? 24 });
}

/** Sets the colour mode on the page's AviratRoot without a re-render (for visual tests). */
export function setColorMode(page: PageLike, mode: "light" | "dark" | "system") {
  return page.evaluate((m) => {
    document.querySelectorAll("[data-av='root']").forEach((el) => el.setAttribute("data-mode", m));
    document.documentElement.setAttribute("data-mode", m);
  }, mode);
}

/**
 * Turns animations on ("system", following the device) or off ("reduce") for the whole page.
 * Use "reduce" before screenshots so petals, lanterns and transitions don't make them flaky.
 */
export function setMotion(page: PageLike, motion: "system" | "reduce") {
  return page.evaluate((m) => {
    document.querySelectorAll("[data-av='root']").forEach((el) => el.setAttribute("data-motion", m));
    document.documentElement.setAttribute("data-motion", m);
  }, motion);
}

/** Sets a theme by name on the page: washi, pastel, sky, sakura, summer, autumn, snow, or a custom one. */
export function setTheme(page: PageLike, theme: string) {
  return page.evaluate((t) => {
    document.querySelectorAll("[data-av='root']").forEach((el) => el.setAttribute("data-theme", t));
    document.documentElement.setAttribute("data-theme", t);
  }, theme);
}

/**
 * Helpers for a DataGrid from @exactbee/avirat-ui/table. Virtual scroll draws only the rows in view,
 * so read counts and rows through these (they see the whole view), and call scrollToRow
 * before you click or check a row that may not be drawn yet.
 *
 *   const g = dataGrid(page, "invoices");
 *   expect((await g.state()).matching).toBe(1200);
 *   await g.scrollToRow("INV-04000");
 *   await g.cell("INV-04000", "amount").dblclick();
 */
export function dataGrid<L extends LocatorLike>(page: { locator(selector: string): L; evaluate: PageLike["evaluate"] }, agentId: string) {
  const root = page.locator(`[data-av="data-grid"][data-agent-id="${attr(agentId)}"]`);
  return {
    root,
    /** A drawn row by its id. Call scrollToRow first if it may be off screen. */
    row(rowId: string): L {
      return page.locator(`[data-agent-id="${attr(agentId)}"] tr[data-row-id="${attr(rowId)}"]`);
    },
    cell(rowId: string, columnId: string): L {
      return page.locator(`[data-agent-id="${attr(agentId)}"] tr[data-row-id="${attr(rowId)}"] > [data-col-id="${attr(columnId)}"]`);
    },
    header(columnId: string): L {
      return page.locator(`[data-agent-id="${attr(agentId)}"] thead th[data-col-id="${attr(columnId)}"]`);
    },
    /** Counts, sort, filters, page, selection and columns for the whole grid. */
    state(): Promise<GridSnapshot | null> {
      return page.evaluate((id) => window.__aviratGrids?.[id]?.state() ?? null, agentId);
    },
    /** Rows of the whole current view as text, whether drawn or not. */
    rows(options: { offset?: number; limit?: number } = {}): Promise<GridRowRecord[] | null> {
      return page.evaluate(([id, o]) => window.__aviratGrids?.[id]?.rows(o) ?? null, [agentId, options] as const);
    },
    /** Pages or scrolls until the row is drawn. Resolves false if no such row is in the view. */
    scrollToRow(rowId: string, options: { focus?: boolean } = {}): Promise<boolean> {
      return page.evaluate(([id, r, o]) => window.__aviratGrids?.[id]?.scrollToRow(r, o) ?? Promise.resolve(false), [agentId, rowId, options] as const);
    },
    /** The whole view as CSV text. */
    csv(): Promise<string | null> {
      return page.evaluate((id) => window.__aviratGrids?.[id]?.csv() ?? null, agentId);
    },
  };
}
