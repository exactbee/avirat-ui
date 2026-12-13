/**
 * <AgentPlayground>: a live stage where an agent uses your components while you
 * watch. It runs a script of steps with createAgentDriver, through the same
 * agent ids and accessible names that a browser agent or a Playwright test uses,
 * and writes each step to a log that screen readers announce.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createAgentDriver, type AgentStep, type AgentStepReport } from "./driver";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { Segmented } from "../components/forms";

export type AgentPlaygroundProps = AgentProps & {
  /** The steps the agent takes. */
  steps: AgentStep[];
  /** The UI the agent works on. */
  children: ReactNode;
  title?: ReactNode;
  /** Called before each run, e.g. to reset the form on the stage. */
  onReset?: () => void;
  /** 1 is a calm pace a person can follow. Default: 1. */
  speed?: number;
  /** The label on the agent's cursor. Default: "Agent". */
  cursorLabel?: string;
};

type Row = { step: AgentStep; state: "pending" | "running" | "done" | "failed"; message: string };

const describeStep = (s: AgentStep): string => {
  const t = (x: AgentStep & { target?: unknown }) =>
    typeof x.target === "string" ? x.target : x.target && typeof x.target === "object" ? `${(x.target as { component: string }).component}` : "";
  switch (s.do) {
    case "say":
      return s.text;
    case "click":
      return s.note ?? `Press ${t(s)}`;
    case "fill":
      return s.note ?? `Fill ${t(s)} with "${s.value}"`;
    case "press":
      return s.note ?? `Press ${s.key}`;
    case "check":
      return s.note ?? `Check ${t(s)}`;
    case "waitFor":
      return s.note ?? `Wait for ${t(s)}`;
    case "wait":
      return `Wait`;
  }
};

const ICON: Record<Row["state"], string> = { pending: "○", running: "✱", done: "✓", failed: "✕" };

/** A live stage where an agent runs a script of steps on your components while people watch, with a step log screen readers announce. */
export function AgentPlayground(props: AgentPlaygroundProps) {
  const [agent, { steps, children, title = "Agent playground", onReset, speed: initialSpeed = 1, cursorLabel = "Agent" }] = splitAgentProps(props);
  const stage = useRef<HTMLDivElement>(null);
  const ctrl = useRef<AbortController | null>(null);
  const [rows, setRows] = useState<Row[]>(() => steps.map((step) => ({ step, state: "pending", message: describeStep(step) })));
  const [status, setStatus] = useState<"idle" | "running" | "done" | "failed" | "stopped">("idle");
  const [speed, setSpeed] = useState(initialSpeed);
  const logId = useId();
  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => setRows(steps.map((step) => ({ step, state: "pending", message: describeStep(step) }))), [steps]);

  const run = async () => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    onReset?.();
    setRows(steps.map((step) => ({ step, state: "pending", message: describeStep(step) })));
    setStatus("running");
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const driver = createAgentDriver({
      root: stage.current ?? document,
      speed,
      cursorLabel,
      signal: c.signal,
      onStep: (r: AgentStepReport) =>
        setRows((prev) => prev.map((row, i) => (i === r.index ? { ...row, state: r.status, message: r.message || row.message } : row))),
    });
    try {
      const out = await driver.run(steps);
      setStatus(out.some((r) => r.status === "failed") ? "failed" : "done");
    } catch {
      setStatus("stopped");
      setRows((prev) => prev.map((row) => (row.state === "running" ? { ...row, state: "pending" } : row)));
    }
  };

  const stop = () => ctrl.current?.abort();
  const summary = { idle: "Ready", running: "The agent is working", done: "All steps passed", failed: "A step failed", stopped: "Stopped" }[status];

  return (
    <section className="av-playground__wrap" {...agentAttrs("agent-playground", agent, status)} aria-label={typeof title === "string" ? title : "Agent playground"}>
      <div className="av-playground">
        <div className="av-playground__stage" ref={stage} data-av-stage="">
          {children}
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <div className="av-playground__controls">
            {status === "running" ? (
              <button type="button" className="av-btn av-btn--dark" onClick={stop} data-testid="playground-stop" data-agent-id="playground-stop">
                Stop the agent
              </button>
            ) : (
              <button type="button" className="av-btn av-btn--primary" onClick={run} data-testid="playground-run" data-agent-id="playground-run">
                {status === "idle" ? "Watch the agent" : "Run again"}
              </button>
            )}
            <Segmented
              name={`${logId}-speed`}
              label="Speed"
              value={String(speed)}
              onValueChange={(v) => setSpeed(Number(v))}
              options={[
                { value: "0.6", label: "Slow" },
                { value: "1", label: "Calm" },
                { value: "2.5", label: "Fast" },
              ]}
              agentId="playground-speed"
              agentDescription="How fast the agent moves: slow, calm or fast"
            />
          </div>
          <p role="status" style={{ margin: 0, fontWeight: 900 }}>
            {summary}
          </p>
          <div role="log" aria-live="polite" aria-label="What the agent did" id={logId}>
          <ol className="av-playground__log">
            {rows.map((r, i) => (
              <li key={i} data-state={r.state} aria-current={r.state === "running" ? "step" : undefined}>
                <span aria-hidden="true">{ICON[r.state]}</span>
                <span>
                  <span className="av-visually-hidden">{`Step ${i + 1}, ${r.state}: `}</span>
                  {r.message}
                </span>
              </li>
            ))}
          </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
