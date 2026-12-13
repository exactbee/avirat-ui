import { useId, useRef, type ComponentPropsWithRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { useControllable } from "../lib/hooks";

/* ---------------- Accordion (native <details>) ---------------- */

export type AccordionItemProps = AgentProps &
  Omit<ComponentPropsWithRef<"details">, "title"> & {
    title: ReactNode;
    /** The mark before the question, e.g. "Q". */
    mark?: ReactNode;
    /** Items sharing a name are exclusive: opening one closes the others (native `<details name>`). */
    name?: string;
  };

/**
 * One FAQ-style item built on `<details>`: keyboard, find-in-page and screen readers work
 * natively, and the content animates open via `::details-content` where supported.
 */
export function AccordionItem(props: AccordionItemProps) {
  const [agent, { title, mark, className, children, onToggle, ...rest }] = splitAgentProps(props);
  return (
    <details
      {...rest}
      {...agentAttrs("accordion-item", agent)}
      className={cx("av-accordion", className)}
      onToggle={(e) => {
        e.currentTarget.dataset.state = e.currentTarget.open ? "open" : "closed";
        onToggle?.(e);
      }}
    >
      <summary>
        {mark && (
          <span className="av-accordion__mark" aria-hidden="true">
            {mark}
          </span>
        )}
        <span>{title}</span>
        <span className="av-accordion__icon" aria-hidden="true">
          +
        </span>
      </summary>
      <div className="av-accordion__body">{children}</div>
    </details>
  );
}

export type AccordionProps = AgentProps & {
  items: Array<{ id?: string; title: ReactNode; content: ReactNode; defaultOpen?: boolean }>;
  /** Only one item open at a time. */
  exclusive?: boolean;
  mark?: ReactNode;
  className?: string;
};

export function Accordion(props: AccordionProps) {
  const [agent, { items, exclusive, mark, className }] = splitAgentProps(props);
  const name = useId();
  return (
    <div className={cx("av-accordion-group", className)} {...agentAttrs("accordion", agent)}>
      {items.map((it, i) => (
        <AccordionItem key={it.id ?? i} agentId={it.id} title={it.title} mark={mark} name={exclusive ? name : undefined} open={it.defaultOpen || undefined}>
          {it.content}
        </AccordionItem>
      ))}
    </div>
  );
}

/* ---------------- Tabs (WAI-ARIA tabs pattern) ---------------- */

export type TabItem = { value: string; label: ReactNode; content: ReactNode; disabled?: boolean };
export type TabsProps = AgentProps & {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
  /** The accessible name of the tab list. */
  label: string;
  variant?: "pill" | "line";
  orientation?: "horizontal" | "vertical";
  /** Automatic: arrow keys select. Manual: arrow keys move focus, Enter or Space selects. */
  activation?: "automatic" | "manual";
  className?: string;
};

export function Tabs(props: TabsProps) {
  const [agent, { items, value, defaultValue, onValueChange, label, variant = "pill", orientation = "horizontal", activation = "automatic", className }] = splitAgentProps(props);
  const [current, setCurrent] = useControllable(value, defaultValue ?? items.find((i) => !i.disabled)?.value ?? "", onValueChange);
  const base = useId();
  const refs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const enabled = items.filter((i) => !i.disabled);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const prev = orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
    const next = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl" && orientation === "horizontal";
    let target: TabItem | undefined;
    const pos = enabled.findIndex((i) => i.value === items[idx]!.value);
    if (e.key === (rtl ? prev : next)) target = enabled[(pos + 1) % enabled.length];
    else if (e.key === (rtl ? next : prev)) target = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === "Home") target = enabled[0];
    else if (e.key === "End") target = enabled[enabled.length - 1];
    else if (activation === "manual" && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      setCurrent(items[idx]!.value);
      return;
    }
    if (!target) return;
    e.preventDefault();
    refs.current.get(target.value)?.focus();
    if (activation === "automatic") setCurrent(target.value);
  };

  return (
    <div
      className={cx("av-tabs", variant === "line" && "av-tabs--line", className)}
      {...agentAttrs("tabs", agent, current)}
      style={orientation === "vertical" ? { flexDirection: "row" } : undefined}
    >
      <div role="tablist" aria-label={label} aria-orientation={orientation} className="av-tabs__list" style={orientation === "vertical" ? { flexDirection: "column" } : undefined}>
        {items.map((it, i) => {
          const selected = it.value === current;
          return (
            <button
              key={it.value}
              ref={(el) => {
                if (el) refs.current.set(it.value, el);
                else refs.current.delete(it.value);
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${it.value}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${it.value}`}
              tabIndex={selected ? 0 : -1}
              disabled={it.disabled}
              data-av="tab"
              data-agent-id={it.value}
              className="av-tabs__tab"
              onClick={() => setCurrent(it.value)}
              onKeyDown={(e) => onKey(e, i)}
            >
              {it.label}
            </button>
          );
        })}
      </div>
      {items.map((it) => (
        <div
          key={it.value}
          role="tabpanel"
          id={`${base}-panel-${it.value}`}
          aria-labelledby={`${base}-tab-${it.value}`}
          hidden={it.value !== current}
          tabIndex={0}
          className="av-tabs__panel"
          style={orientation === "vertical" ? { flex: 1 } : undefined}
        >
          {it.content}
        </div>
      ))}
    </div>
  );
}
