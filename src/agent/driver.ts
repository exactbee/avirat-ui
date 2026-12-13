/**
 * A small, visible agent driver. It runs a list of steps against the page the
 * same way a browser agent would: it finds elements by their agent id (or by
 * component and accessible name), shows a cursor moving to each one, clicks,
 * types and checks state, and reports every step as it goes.
 *
 * Use it for demos ("watch an agent fill this form"), for onboarding tours, or
 * as a readable smoke test. It never touches password fields.
 */
import { describeElement, type DescribedElement } from "./index";

/** Which element a step acts on: an agent id, or a component type plus its accessible name. */
export type AgentTarget = string | { component: string; name?: string | RegExp };

export type AgentStep =
  | { do: "say"; text: string }
  | { do: "click"; target: AgentTarget; note?: string }
  | { do: "fill"; target: AgentTarget; value: string; note?: string }
  | { do: "press"; key: string; target?: AgentTarget; note?: string }
  | { do: "check"; target: AgentTarget; expect: Partial<Pick<DescribedElement, "state" | "value" | "visible" | "disabled">> & { name?: string | RegExp }; note?: string }
  | { do: "wait"; ms: number }
  | { do: "waitFor"; target: AgentTarget; timeout?: number; note?: string };

export type AgentStepStatus = "running" | "done" | "failed";

export interface AgentStepReport {
  index: number;
  step: AgentStep;
  status: AgentStepStatus;
  /** A short sentence about what happened, for a log a person can read. */
  message: string;
  element?: DescribedElement;
}

export interface AgentDriverOptions {
  /** Where to look for elements. Default: the whole document. */
  root?: ParentNode;
  /** 1 is a calm, watchable pace; higher is faster. Ignored (instant) when motion is reduced. */
  speed?: number;
  /** Show the moving cursor. Default: true. */
  cursor?: boolean;
  /** The label on the cursor. Default: "Agent". */
  cursorLabel?: string;
  onStep?: (report: AgentStepReport) => void;
  signal?: AbortSignal;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Stopped", "AbortError"));
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), reject(new DOMException("Stopped", "AbortError"))), { once: true });
  });

function reducedMotion(): boolean {
  if (typeof document === "undefined") return true;
  if (document.documentElement.dataset.motion === "reduce") return true;
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const label = (t: AgentTarget) => (typeof t === "string" ? `"${t}"` : `the ${t.component}${t.name ? ` "${t.name}"` : ""}`);

/** Finds the element for a target, or null. */
export function resolveTarget(root: ParentNode, t: AgentTarget): HTMLElement | null {
  if (typeof t === "string") return root.querySelector<HTMLElement>(`[data-agent-id="${CSS.escape(t)}"]`);
  const all = Array.from(root.querySelectorAll<HTMLElement>(`[data-av="${CSS.escape(t.component)}"]`));
  if (!t.name) return all[0] ?? null;
  return (
    all.find((el) => {
      const n = describeElement(el).name;
      return typeof t.name === "string" ? n.toLowerCase().includes(t.name.toLowerCase()) : t.name!.test(n);
    }) ?? null
  );
}

function controlOf(el: HTMLElement): HTMLElement {
  if (el.matches("input,select,textarea,button,a,summary,[role]")) return el;
  return el.querySelector<HTMLElement>("input,select,textarea,button,a,summary,[role='tab'],[role='checkbox'],[role='switch']") ?? el;
}

function setValue(ctl: HTMLElement, value: string) {
  const proto = Object.getPrototypeOf(ctl) as object;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(ctl, value); // goes through React's value tracker
  ctl.dispatchEvent(new Event("input", { bubbles: true }));
}

function makeCursor(text: string) {
  const el = document.createElement("div");
  el.className = "av-agent-cursor";
  el.setAttribute("aria-hidden", "true");
  el.setAttribute("data-av", "agent-cursor");
  el.innerHTML =
    '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 2l7 18 2.6-7.4L19 10z" fill="var(--av-accent)" stroke="var(--av-ink)" stroke-width="2" stroke-linejoin="round"/></svg><span class="av-agent-cursor__tag"></span>';
  el.querySelector("span")!.textContent = text;
  document.body.appendChild(el);
  return el;
}

/** Creates a driver. Call `run(steps)`; it resolves with every step's report. */
export function createAgentDriver(options: AgentDriverOptions = {}) {
  const { root = document, speed = 1, cursor = true, cursorLabel = "Agent", onStep, signal } = options;
  let cursorEl: HTMLElement | null = null;
  let highlighted: HTMLElement | null = null;
  const pace = (ms: number) => (reducedMotion() ? 0 : ms / Math.max(0.1, speed));

  async function point(el: HTMLElement) {
    el.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
    await sleep(pace(260), signal);
    highlighted?.classList.remove("av-agent-target");
    highlighted = el;
    el.classList.add("av-agent-target");
    if (!cursor) return;
    cursorEl ??= makeCursor(cursorLabel);
    const r = el.getBoundingClientRect();
    cursorEl.style.setProperty("--x", `${Math.round(r.left + Math.min(r.width / 2, 40))}px`);
    cursorEl.style.setProperty("--y", `${Math.round(r.top + r.height / 2)}px`);
    await sleep(pace(650), signal);
  }

  async function waitFor(t: AgentTarget, timeout: number) {
    const end = Date.now() + timeout;
    for (;;) {
      const el = resolveTarget(root, t);
      if (el && describeElement(el).visible) return el;
      if (Date.now() > end) return null;
      await sleep(50, signal);
    }
  }

  async function runStep(step: AgentStep): Promise<Omit<AgentStepReport, "index" | "step">> {
    switch (step.do) {
      case "say":
        await sleep(pace(500), signal);
        return { status: "done", message: step.text };
      case "wait":
        await sleep(pace(step.ms), signal);
        return { status: "done", message: `Waited ${step.ms} ms` };
      case "waitFor": {
        const el = await waitFor(step.target, step.timeout ?? 3000);
        return el
          ? { status: "done", message: step.note ?? `Found ${label(step.target)}`, element: describeElement(el) }
          : { status: "failed", message: `Couldn't find ${label(step.target)} in time` };
      }
      case "click": {
        const el = await waitFor(step.target, 2000);
        if (!el) return { status: "failed", message: `Couldn't find ${label(step.target)}` };
        const ctl = controlOf(el);
        if (ctl.matches(":disabled,[aria-disabled='true']")) return { status: "failed", message: `${label(step.target)} is disabled`, element: describeElement(el) };
        await point(ctl);
        ctl.focus({ preventScroll: true });
        ctl.click();
        await sleep(pace(200), signal);
        return { status: "done", message: step.note ?? `Pressed ${describeElement(el).name || label(step.target)}`, element: describeElement(el) };
      }
      case "fill": {
        const el = await waitFor(step.target, 2000);
        const ctl = el && (el.matches("input,select,textarea") ? el : el.querySelector<HTMLElement>("input,select,textarea"));
        if (!el || !ctl) return { status: "failed", message: `No field ${label(step.target)}` };
        if ((ctl as HTMLInputElement).type === "password") return { status: "failed", message: "Password fields are for people to fill" };
        await point(ctl);
        ctl.focus({ preventScroll: true });
        if (ctl instanceof HTMLSelectElement || reducedMotion()) setValue(ctl, step.value);
        else for (let i = 1; i <= step.value.length; i++) (setValue(ctl, step.value.slice(0, i)), await sleep(pace(45), signal));
        ctl.dispatchEvent(new Event("change", { bubbles: true }));
        return { status: "done", message: step.note ?? `Filled ${describeElement(el).name || label(step.target)}`, element: describeElement(el) };
      }
      case "press": {
        const el = step.target ? await waitFor(step.target, 2000) : (document.activeElement as HTMLElement | null);
        if (!el) return { status: "failed", message: `Couldn't find ${step.target ? label(step.target) : "a focused element"}` };
        if (step.target) await point(controlOf(el));
        const t = step.target ? controlOf(el) : el;
        t.dispatchEvent(new KeyboardEvent("keydown", { key: step.key, bubbles: true, cancelable: true }));
        t.dispatchEvent(new KeyboardEvent("keyup", { key: step.key, bubbles: true }));
        await sleep(pace(200), signal);
        return { status: "done", message: step.note ?? `Pressed ${step.key}` };
      }
      case "check": {
        const el = await waitFor(step.target, 2000);
        if (!el) return { status: "failed", message: `Couldn't find ${label(step.target)}` };
        await point(el);
        const d = describeElement(el);
        const bad: string[] = [];
        for (const [k, want] of Object.entries(step.expect)) {
          const got = (d as unknown as Record<string, unknown>)[k];
          const ok = want instanceof RegExp ? want.test(String(got)) : k === "name" ? String(got).includes(String(want)) : got === want;
          if (!ok) bad.push(`${k} is ${JSON.stringify(got)}, expected ${want instanceof RegExp ? want : JSON.stringify(want)}`);
        }
        return bad.length
          ? { status: "failed", message: `Check failed for ${label(step.target)}: ${bad.join("; ")}`, element: d }
          : { status: "done", message: step.note ?? `Checked ${label(step.target)}`, element: d };
      }
    }
  }

  function cleanup() {
    highlighted?.classList.remove("av-agent-target");
    highlighted = null;
    cursorEl?.remove();
    cursorEl = null;
  }

  return {
    /** Runs the steps in order. Stops at the first failed step. */
    async run(steps: AgentStep[]): Promise<AgentStepReport[]> {
      const out: AgentStepReport[] = [];
      try {
        for (const [index, step] of steps.entries()) {
          onStep?.({ index, step, status: "running", message: "" });
          let r: Omit<AgentStepReport, "index" | "step">;
          try {
            r = await runStep(step);
          } catch (e) {
            if ((e as Error).name === "AbortError") throw e;
            r = { status: "failed", message: (e as Error).message };
          }
          const report = { index, step, ...r };
          out.push(report);
          onStep?.(report);
          if (r.status === "failed") break;
        }
      } finally {
        cleanup();
      }
      return out;
    },
    cleanup,
  };
}
