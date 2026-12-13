import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type FormEvent,
  type ReactNode,
} from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { mergeRefs, useControllable } from "../lib/hooks";

/* ---------------- Field: label, hint and error wiring ---------------- */

interface FieldCtx {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
}
const FieldContext = createContext<FieldCtx | null>(null);
export const useField = () => useContext(FieldContext);

export type FieldProps = AgentProps & {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** Shows the Optional tag. Use it when most fields in the form are required. */
  optional?: boolean;
  /** Explains the value to AI agents (WebMCP `toolparamdescription`), e.g. "e.g. 12 rooms". */
  agentHint?: string;
  id?: string;
  className?: string;
  children: ReactNode;
};

/** Wraps one control with its label, hint and error, and wires their ids for assistive tech. */
export function Field(props: FieldProps) {
  const [agent, { label, hint, error, required, optional, agentHint, id, className, children }] = splitAgentProps(props);
  const auto = useId();
  const fid = id ?? `av-${auto}`;
  const hintId = hint ? `${fid}-hint` : undefined;
  const errId = error ? `${fid}-error` : undefined;
  const describedBy = [hintId, errId].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext.Provider value={{ id: fid, describedBy, invalid: Boolean(error), required }}>
      <div className={cx("av-field", className)} {...agentAttrs("field", agent, error ? "invalid" : undefined)} data-agent-hint={agentHint}>
        <label className="av-field__label" htmlFor={fid}>
          {label}
          {required && (
            <span className="av-req" aria-hidden="true">
              Required
            </span>
          )}
          {optional && <span className="av-opt">Optional</span>}
        </label>
        {hint && (
          <span id={hintId} className="av-field__hint">
            {hint}
          </span>
        )}
        <AgentHintContext.Provider value={agentHint}>{children}</AgentHintContext.Provider>
        {error && (
          <span id={errId} className="av-field__error" role="alert">
            {error}
          </span>
        )}
      </div>
    </FieldContext.Provider>
  );
}
const AgentHintContext = createContext<string | undefined>(undefined);

function useFieldProps<T extends { id?: string; required?: boolean; "aria-describedby"?: string; "aria-invalid"?: unknown }>(p: T) {
  const f = useField();
  const agentHint = useContext(AgentHintContext);
  if (!f) return { toolparamdescription: agentHint } as Record<string, unknown>;
  return {
    id: p.id ?? f.id,
    required: p.required ?? f.required,
    "aria-describedby": [p["aria-describedby"], f.describedBy].filter(Boolean).join(" ") || undefined,
    "aria-invalid": p["aria-invalid"] ?? (f.invalid || undefined),
    toolparamdescription: agentHint,
  } as Record<string, unknown>;
}

/* ---------------- Text inputs ---------------- */

export type InputProps = AgentProps & ComponentPropsWithRef<"input">;
export function Input(props: InputProps) {
  const [agent, { className, ...rest }] = splitAgentProps(props);
  const f = useFieldProps(rest);
  return <input {...rest} {...f} {...agentAttrs("input", agent)} className={cx("av-input", className)} />;
}

export type TextareaProps = AgentProps & ComponentPropsWithRef<"textarea">;
/** Grows with its content where `field-sizing: content` is supported. */
export function Textarea(props: TextareaProps) {
  const [agent, { className, ...rest }] = splitAgentProps(props);
  const f = useFieldProps(rest);
  return <textarea {...rest} {...f} {...agentAttrs("textarea", agent)} className={cx("av-textarea", className)} />;
}

export function InputGroup({ before, after, children }: { before?: ReactNode; after?: ReactNode; children: ReactNode }) {
  return (
    <div className="av-input-group" data-av="input-group">
      {before && <span className="av-input-addon">{before}</span>}
      {children}
      {after && <span className="av-input-addon">{after}</span>}
    </div>
  );
}

export type InputNumberProps = AgentProps &
  Omit<ComponentPropsWithRef<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
    value?: number;
    defaultValue?: number;
    onValueChange?: (v: number) => void;
    min?: number;
    max?: number;
    step?: number;
  };

/** A number field with − and + buttons. Arrow keys and typing work as in a native number input. */
export function InputNumber(props: InputNumberProps) {
  const [agent, { value, defaultValue = 0, onValueChange, min = -Infinity, max = Infinity, step = 1, className, ...rest }] = splitAgentProps(props);
  const [v, setV] = useControllable(value, defaultValue, onValueChange);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const f = useFieldProps(rest);
  const name = (rest["aria-label"] as string | undefined) ?? "value";
  return (
    <div className="av-input-group" {...agentAttrs("input-number", agent)}>
      <button type="button" className="av-input-addon" style={{ cursor: "pointer" }} aria-label={`Decrease ${name}`} onClick={() => setV(clamp(v - step))} disabled={v <= min}>
        −
      </button>
      <input
        {...rest}
        {...f}
        type="number"
        inputMode="decimal"
        className={cx("av-input", className)}
        style={{ textAlign: "center", fontVariantNumeric: "tabular-nums" }}
        value={Number.isFinite(v) ? v : ""}
        min={Number.isFinite(min) ? min : undefined}
        max={Number.isFinite(max) ? max : undefined}
        step={step}
        onChange={(e) => {
          const n = e.currentTarget.valueAsNumber;
          if (!Number.isNaN(n)) setV(clamp(n));
        }}
      />
      <button type="button" className="av-input-addon" style={{ cursor: "pointer" }} aria-label={`Increase ${name}`} onClick={() => setV(clamp(v + step))} disabled={v >= max}>
        +
      </button>
    </div>
  );
}

/* ---------------- Select ---------------- */

export type SelectOption = { value: string; label: ReactNode; disabled?: boolean };
export type SelectProps = AgentProps & ComponentPropsWithRef<"select"> & { options?: SelectOption[]; placeholder?: string };

/**
 * A real `<select>`. Where the browser supports `appearance: base-select` it gets the
 * fully styled Avirat picker; elsewhere it stays the native picker (Modern Web Guidance:
 * branded-select-styling). Forms, autofill and agents keep working either way.
 */
export function Select(props: SelectProps) {
  const [agent, { options, placeholder, className, children, ...rest }] = splitAgentProps(props);
  const f = useFieldProps(rest);
  return (
    <select {...rest} {...f} {...agentAttrs("select", agent)} className={cx("av-select", className)}>
      {placeholder && (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {options?.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
      {children}
    </select>
  );
}

/* ---------------- Checkbox / Radio / Switch ---------------- */

export type CheckboxProps = AgentProps & Omit<ComponentPropsWithRef<"input">, "type"> & { label: ReactNode; indeterminate?: boolean };
export function Checkbox(props: CheckboxProps) {
  const [agent, { label, indeterminate, className, ref, ...rest }] = splitAgentProps(props);
  const inner = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (inner.current) inner.current.indeterminate = Boolean(indeterminate);
  }, [indeterminate]);
  return (
    <label className={cx("av-check", className)} {...agentAttrs("checkbox", agent)}>
      <input {...rest} ref={mergeRefs(ref, inner)} type="checkbox" aria-checked={indeterminate ? "mixed" : undefined} />
      <span>{label}</span>
    </label>
  );
}

export type RadioGroupProps = AgentProps & {
  name: string;
  legend: ReactNode;
  options: Array<{ value: string; label: ReactNode; disabled?: boolean }>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
  orientation?: "vertical" | "horizontal";
  required?: boolean;
  agentHint?: string;
};

/** Native radios in a fieldset: arrow keys, form submission and autofill come for free. */
export function RadioGroup(props: RadioGroupProps) {
  const [agent, { name, legend, options, value, defaultValue, onValueChange, orientation = "vertical", required, agentHint }] = splitAgentProps(props);
  const [v, setV] = useControllable<string | undefined>(value, defaultValue, (x) => x !== undefined && onValueChange?.(x));
  return (
    <fieldset className={cx("av-choice-group", orientation === "horizontal" && "av-choice-group--row")} {...agentAttrs("radio-group", agent, v)} {...{ toolparamdescription: agentHint }}>
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.value} className="av-radio">
          <input type="radio" name={name} value={o.value} checked={v === o.value} disabled={o.disabled} required={required} onChange={() => setV(o.value)} />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export type SwitchProps = AgentProps & Omit<ComponentPropsWithRef<"input">, "type"> & { label: ReactNode };

/**
 * An on/off switch. It's a checkbox with role="switch", so it submits with forms. Where the
 * browser supports the `switch` attribute (Safari), the platform draws its own switch.
 */
export function Switch(props: SwitchProps) {
  const [agent, { label, className, ...rest }] = splitAgentProps(props);
  return (
    <label className={cx("av-switch", className)} {...agentAttrs("switch", agent)}>
      <input {...rest} type="checkbox" role="switch" {...{ switch: "" }} />
      <span>{label}</span>
    </label>
  );
}

/* ---------------- Slider ---------------- */

export type SliderProps = AgentProps &
  Omit<ComponentPropsWithRef<"input">, "type" | "value" | "defaultValue" | "onChange"> & {
    value?: number;
    defaultValue?: number;
    onValueChange?: (v: number) => void;
    min?: number;
    max?: number;
    step?: number;
    /** How the value is read out, e.g. (v) => `₹${v}`. */
    formatValue?: (v: number) => string;
  };

export function Slider(props: SliderProps) {
  const [agent, { value, defaultValue = 50, onValueChange, min = 0, max = 100, step = 1, formatValue, className, style, ...rest }] = splitAgentProps(props);
  const [v, setV] = useControllable(value, defaultValue, onValueChange);
  const f = useFieldProps(rest);
  const pct = ((v - min) / (max - min)) * 100;
  return (
    <input
      {...rest}
      {...f}
      {...agentAttrs("slider", agent)}
      type="range"
      min={min}
      max={max}
      step={step}
      value={v}
      aria-valuetext={formatValue?.(v)}
      onChange={(e) => setV(e.currentTarget.valueAsNumber)}
      className={cx("av-slider", className)}
      style={{ ["--av-fill" as string]: `${pct}%`, ...style }}
    />
  );
}

/* ---------------- Segmented ---------------- */

export function Segmented(props: AgentProps & {
  name: string;
  label: string;
  options: Array<{ value: string; label: ReactNode }>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
}) {
  const [agent, { name, label, options, value, defaultValue, onValueChange }] = splitAgentProps(props);
  const [v, setV] = useControllable(value, defaultValue ?? options[0]?.value ?? "", onValueChange);
  return (
    <div role="radiogroup" aria-label={label} className="av-segmented" {...agentAttrs("segmented", agent, v)}>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} value={o.value} checked={v === o.value} onChange={() => setV(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

/* ---------------- Rate ---------------- */

export function Rate(props: AgentProps & { name: string; label: string; count?: number; value?: number; defaultValue?: number; onValueChange?: (v: number) => void }) {
  const [agent, { name, label, count = 5, value, defaultValue = 0, onValueChange }] = splitAgentProps(props);
  const [v, setV] = useControllable(value, defaultValue, onValueChange);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? v;
  return (
    <fieldset className="av-rate" {...agentAttrs("rate", agent, String(v))} onPointerLeave={() => setHover(null)}>
      <legend className="av-visually-hidden">{label}</legend>
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <label key={n} data-on={n <= shown} onPointerEnter={() => setHover(n)}>
          <input type="radio" name={name} value={n} checked={v === n} onChange={() => setV(n)} />
          <span aria-hidden="true">★</span>
          <span className="av-visually-hidden">
            {n} {n === 1 ? "star" : "stars"}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/* ---------------- Form (with WebMCP) ---------------- */

type AgentSubmitEvent = SubmitEvent & { agentInvoked?: boolean; respondWith?: (p: Promise<unknown>) => void };

export type FormProps = AgentProps &
  Omit<ComponentPropsWithRef<"form">, "onSubmit"> & {
    /**
     * Exposes this form to AI agents as a WebMCP tool (declarative API). Browsers without
     * WebMCP ignore it. Use a specific verb, e.g. "request-quote".
     */
    toolName?: string;
    /** What the tool does and when to use it. Don't list the fields: the browser reads them from the form. */
    toolDescription?: string;
    /**
     * Let agents submit without the user pressing submit. Only for searches, filters and
     * other low-risk, reversible actions — never payments, deletes or messages to people.
     */
    toolAutoSubmit?: boolean;
    onSubmit?: (event: FormEvent<HTMLFormElement>, data: FormData) => void;
    /**
     * Called instead of a page navigation when an agent submits. Whatever it returns
     * (or the error text you return) goes back to the agent.
     */
    onAgentSubmit?: (data: FormData) => unknown | Promise<unknown>;
    /** Shown while an agent is filling this form. */
    agentBanner?: ReactNode;
  };

export function Form(props: FormProps) {
  const [agent, { toolName, toolDescription, toolAutoSubmit, onSubmit, onAgentSubmit, agentBanner, className, children, ref, ...rest }] = splitAgentProps(props);
  const formRef = useRef<HTMLFormElement>(null);
  const [agentActive, setAgentActive] = useState(false);

  useEffect(() => {
    if (!toolName || typeof document === "undefined") return;
    const mc = (document as Document & { modelContext?: EventTarget }).modelContext;
    const target: EventTarget = mc && "ontoolactivated" in mc ? mc : window;
    const on = (e: Event) => (e as Event & { toolName?: string }).toolName === toolName && setAgentActive(true);
    const off = (e: Event) => (e as Event & { toolName?: string }).toolName === toolName && setAgentActive(false);
    target.addEventListener("toolactivated", on);
    target.addEventListener("toolcancel", off);
    return () => {
      target.removeEventListener("toolactivated", on);
      target.removeEventListener("toolcancel", off);
    };
  }, [toolName]);

  const handle = (e: FormEvent<HTMLFormElement>) => {
    const native = e.nativeEvent as AgentSubmitEvent;
    const data = new FormData(e.currentTarget);
    if (native.agentInvoked && onAgentSubmit) {
      e.preventDefault();
      native.respondWith?.(Promise.resolve(onAgentSubmit(data)));
      setAgentActive(false);
      return;
    }
    onSubmit?.(e, data);
  };

  const toolAttrs: Record<string, string | undefined> = toolName
    ? { toolname: toolName, tooldescription: toolDescription, toolautosubmit: toolAutoSubmit ? "" : undefined }
    : {};

  return (
    <form
      {...rest}
      {...toolAttrs}
      {...agentAttrs("form", agent, agentActive ? "agent-active" : undefined)}
      ref={mergeRefs(ref, formRef)}
      className={cx("av-form", className)}
      data-agent-active={agentActive || undefined}
      onSubmit={handle}
    >
      {toolName && (
        <div className="av-agent-banner av-note av-note--info" role="status">
          {agentBanner ?? "An AI assistant is filling in this form. Check it before you submit."}
        </div>
      )}
      {children}
    </form>
  );
}

/** The design system's form table: sand label column, control column, stacks on phones. */
export function FormTable({ rows, className }: {
  rows: Array<{ label: ReactNode; required?: boolean; control: ReactNode; htmlFor?: string }>;
  className?: string;
}) {
  return (
    <div className={cx("av-form-table", className)} data-av="form-table">
      {rows.map((r, i) => (
        <div key={i} className="av-form-row">
          <label className="av-form-row__label" htmlFor={r.htmlFor}>
            {r.label}
            {r.required ? <span className="av-req">Required</span> : <span className="av-opt">Optional</span>}
          </label>
          <div className="av-form-row__control">{r.control}</div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Upload ---------------- */

export type UploadProps = AgentProps & {
  label?: ReactNode;
  hint?: ReactNode;
  accept?: string;
  multiple?: boolean;
  name?: string;
  maxSizeMB?: number;
  onFiles?: (files: File[]) => void;
};

/** A drop zone that is also a real file input, so keyboards, screen readers, forms and agents can use it. */
export function Upload(props: UploadProps) {
  const [agent, { label = "Drop files here or choose files", hint, accept, multiple, name, maxSizeMB, onFiles }] = splitAgentProps(props);
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const take = (list: FileList | null) => {
    if (!list) return;
    let arr = Array.from(list);
    if (maxSizeMB) {
      const big = arr.filter((f) => f.size > maxSizeMB * 1024 * 1024);
      setError(big.length ? `${big.map((f) => f.name).join(", ")} is over ${maxSizeMB} MB.` : null);
      arr = arr.filter((f) => f.size <= maxSizeMB * 1024 * 1024);
    }
    const next = multiple ? [...files, ...arr] : arr.slice(0, 1);
    setFiles(next);
    onFiles?.(next);
  };
  return (
    <div {...agentAttrs("upload", agent, files.length ? "has-files" : "empty")}>
      <label
        htmlFor={id}
        className="av-upload"
        data-dragging={drag || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          take(e.dataTransfer.files);
        }}
      >
        <span aria-hidden="true" style={{ fontSize: 28, fontWeight: 900 }}>
          ↑
        </span>
        <strong>{label}</strong>
        {hint && <span className="av-field__hint">{hint}</span>}
        <input ref={inputRef} id={id} type="file" name={name} accept={accept} multiple={multiple} onChange={(e) => take(e.currentTarget.files)} />
      </label>
      {error && (
        <p className="av-field__error" role="alert">
          {error}
        </p>
      )}
      {files.length > 0 && (
        <ul className="av-upload__list" aria-label="Chosen files">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="av-upload__file">
              <span>
                {f.name} <span className="av-field__hint">({Math.ceil(f.size / 1024)} KB)</span>
              </span>
              <button
                type="button"
                className="av-icon-btn av-icon-btn--plain"
                aria-label={`Remove ${f.name}`}
                onClick={() => {
                  const next = files.filter((_, j) => j !== i);
                  setFiles(next);
                  onFiles?.(next);
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
