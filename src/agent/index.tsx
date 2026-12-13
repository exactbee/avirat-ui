/**
 * Agent accessibility for Avirat UI.
 *
 * 1. Every component renders stable data attributes (see lib/agent.ts).
 * 2. Forms can become WebMCP tools declaratively (<Form toolName=...>).
 * 3. This module adds the imperative side: `useAgentTool` (Google Chrome Labs'
 *    `use-webmcp-tool` hook, which handles feature detection and cleanup) and
 *    <AgentInspector>, which lets an agent list what is on screen and, if you
 *    allow it, press or fill elements by their agent id.
 *
 * WebMCP is in early preview (Chromium 146+ behind a flag). Everything here is a
 * no-op in browsers without `document.modelContext`.
 */
import { useEffect } from "react";
import { useWebMCP } from "use-webmcp-tool";

export { useWebMCP as useAgentTool };
export type { WebMCPOptions as AgentToolOptions, WebMCPState as AgentToolState } from "use-webmcp-tool";

export type DescribedElement = {
  agentId: string | null;
  component: string | null;
  role: string | null;
  name: string;
  description: string | null;
  state: string | null;
  value?: string;
  disabled: boolean;
  visible: boolean;
};

/** The accessible name, approximated the way assistive tech would compute it. */
function accessibleName(el: Element): string {
  const labelledby = el.getAttribute("aria-labelledby");
  if (labelledby) {
    return labelledby
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent?.trim() ?? "")
      .join(" ")
      .trim();
  }
  const aria = el.getAttribute("aria-label");
  if (aria) return aria;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const lbl = el.labels?.[0]?.textContent?.trim();
    if (lbl) return lbl;
    if ("placeholder" in el && el.placeholder) return el.placeholder;
  }
  return (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
}

const ROLE_BY_TAG: Record<string, string> = {
  BUTTON: "button", A: "link", SELECT: "combobox", TEXTAREA: "textbox", DIALOG: "dialog", FORM: "form", NAV: "navigation", TABLE: "table", DETAILS: "group",
};

/** Describes one element in a compact, agent-friendly shape. */
export function describeElement(el: Element): DescribedElement {
  const h = el as HTMLElement;
  let role = el.getAttribute("role") ?? ROLE_BY_TAG[el.tagName] ?? null;
  if (!role && el instanceof HTMLInputElement) role = el.type === "checkbox" ? "checkbox" : el.type === "radio" ? "radio" : el.type === "range" ? "slider" : "textbox";
  const ctl = el.matches("input,select,textarea") ? el : el.querySelector("input,select,textarea");
  const value =
    ctl instanceof HTMLInputElement && (ctl.type === "checkbox" || ctl.type === "radio")
      ? String(ctl.checked)
      : ctl instanceof HTMLInputElement || ctl instanceof HTMLTextAreaElement || ctl instanceof HTMLSelectElement
        ? ctl.value
        : undefined;
  return {
    agentId: el.getAttribute("data-agent-id"),
    component: el.getAttribute("data-av"),
    role,
    name: accessibleName(ctl && !el.getAttribute("aria-label") ? ctl : el),
    description: el.getAttribute("data-agent-description"),
    state: el.getAttribute("data-state") ?? el.getAttribute("aria-expanded") ?? null,
    value: ctl && (ctl as HTMLInputElement).type === "password" ? "[hidden]" : value,
    disabled: h.matches(":disabled, [aria-disabled='true']") || Boolean(ctl?.matches(":disabled")),
    visible: typeof h.checkVisibility === "function" ? h.checkVisibility() : !h.hidden,
  };
}

/** Lists every element with a data-agent-id (or every Avirat component when `all`). */
export function describeUI(root: ParentNode = document, all = false): DescribedElement[] {
  return Array.from(root.querySelectorAll(all ? "[data-av]" : "[data-agent-id]")).map(describeElement);
}

export type AgentInspectorProps = {
  /** Limit what agents can see to this element (defaults to the whole document). */
  root?: () => ParentNode | null;
  /**
   * Also register `press-ui-element` and `fill-ui-field`. Only allow this where every
   * labelled element is safe for an agent to use without asking the user first.
   */
  allowActions?: boolean;
  /** Prefix for tool names when a page has more than one inspector. */
  prefix?: string;
  /**
   * Also expose a read-only `window.__avirat` bridge, so test runners and browser agents
   * without WebMCP can read the labelled UI with one `page.evaluate`. Default: true.
   */
  exposeGlobal?: boolean;
};

export interface AviratBridge {
  version: string;
  /** Every labelled element (or every Avirat component with `{ all: true }`). */
  describe(options?: { all?: boolean; includeHidden?: boolean }): DescribedElement[];
  /** One element by its agent id, or null. */
  find(agentId: string): DescribedElement | null;
  /** How many of each Avirat component are on the page. */
  inventory(): Record<string, number>;
  /** The page's theme and light/dark mode. */
  appearance(): { theme: string | null; mode: string | null; resolvedMode: string | null; motion: string | null };
}

declare global {
  interface Window {
    __avirat?: AviratBridge;
  }
}

/** Installs the read-only `window.__avirat` bridge. Returns a function that removes it. */
export function exposeAgentBridge(root: () => ParentNode = () => document): () => void {
  if (typeof window === "undefined") return () => {};
  const bridge: AviratBridge = {
    version: "0.1.0",
    describe: ({ all = false, includeHidden = false } = {}) => describeUI(root(), all).filter((d) => includeHidden || d.visible),
    find: (id) => {
      const el = root().querySelector(`[data-agent-id="${CSS.escape(id)}"]`);
      return el ? describeElement(el) : null;
    },
    inventory: () => {
      const out: Record<string, number> = {};
      root().querySelectorAll("[data-av]").forEach((el) => {
        const k = el.getAttribute("data-av")!;
        out[k] = (out[k] ?? 0) + 1;
      });
      return out;
    },
    appearance: () => {
      const r = root().querySelector("[data-av='root']") ?? document.documentElement;
      return { theme: r.getAttribute("data-theme"), mode: r.getAttribute("data-mode"), resolvedMode: r.getAttribute("data-resolved-mode"), motion: r.getAttribute("data-motion") };
    },
  };
  window.__avirat = bridge;
  return () => {
    if (window.__avirat === bridge) delete window.__avirat;
  };
}

/** Registers read-only (and optionally action) WebMCP tools that expose the labelled UI to agents. */
export function AgentInspector({ root, allowActions = false, prefix = "", exposeGlobal = true }: AgentInspectorProps) {
  const scope = () => root?.() ?? document;
  useEffect(() => (exposeGlobal ? exposeAgentBridge(scope) : undefined), [exposeGlobal]); // eslint-disable-line react-hooks/exhaustive-deps
  const find = (id: string) => scope().querySelector<HTMLElement>(`[data-agent-id="${CSS.escape(id)}"]`);

  useWebMCP({
    name: `${prefix}list-ui-elements`,
    description: "Lists the labelled controls and regions on the page with their role, name, state and value, so you can decide what to use.",
    inputSchema: { type: "object", properties: { includeHidden: { type: "boolean", description: "Include elements that are not currently visible." } } },
    annotations: { readOnlyHint: true },
    execute: ({ includeHidden }: { includeHidden?: boolean }) => describeUI(scope()).filter((d) => includeHidden || d.visible),
  });

  useWebMCP({
    name: `${prefix}press-ui-element`,
    description: "Presses a button, link, tab, menu item or checkbox on the page by its agent id from list-ui-elements.",
    enabled: allowActions,
    inputSchema: {
      type: "object",
      required: ["agentId"],
      properties: { agentId: { type: "string", description: "The agentId value returned by list-ui-elements." } },
    },
    execute: async ({ agentId }: { agentId: string }) => {
      const el = find(agentId);
      if (!el) return { error: `No element with agent id "${agentId}". Call list-ui-elements to see what exists.` };
      const target = el.matches("button,a,input,[role]") ? el : el.querySelector<HTMLElement>("button,a,input,summary,[role='tab']") ?? el;
      if (target.matches(":disabled,[aria-disabled='true']")) return { error: `"${agentId}" is disabled right now.` };
      target.focus();
      target.click();
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      return { ok: true, element: describeElement(el) };
    },
  });

  useWebMCP({
    name: `${prefix}fill-ui-field`,
    description: "Types a value into a text field, chooses a select option or sets a slider, by its agent id. It does not submit forms.",
    enabled: allowActions,
    inputSchema: {
      type: "object",
      required: ["agentId", "value"],
      properties: {
        agentId: { type: "string", description: "The agentId value returned by list-ui-elements." },
        value: { type: "string", description: "The text to enter, or the option value to choose." },
      },
    },
    execute: ({ agentId, value }: { agentId: string; value: string }) => {
      const el = find(agentId);
      const ctl = el?.matches("input,select,textarea") ? el : el?.querySelector<HTMLElement>("input,select,textarea");
      if (!ctl) return { error: `No field with agent id "${agentId}".` };
      if ((ctl as HTMLInputElement).type === "password") return { error: "Password fields are for the user to fill." };
      const proto = Object.getPrototypeOf(ctl) as object;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      setter?.call(ctl, value); // goes through React's value tracker
      ctl.dispatchEvent(new Event("input", { bubbles: true }));
      ctl.dispatchEvent(new Event("change", { bubbles: true }));
      return { ok: true, element: describeElement(el!) };
    },
  });

  return null;
}

export { createAgentDriver, resolveTarget, type AgentStep, type AgentTarget, type AgentStepReport, type AgentStepStatus, type AgentDriverOptions } from "./driver";
export { AgentPlayground, type AgentPlaygroundProps } from "./playground";
