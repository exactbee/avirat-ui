import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { useControllable } from "../lib/hooks";
import { Dialog } from "./overlays";
import { Popover } from "./overlays";
import { useField } from "./forms";

/* ======================================================================
   Combobox / AutoComplete — WAI-ARIA combobox with listbox popup.
   ====================================================================== */

export type ComboOption = { value: string; label: string; disabled?: boolean };

export type ComboboxProps = AgentProps & {
  options: ComboOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (v: string | null) => void;
  placeholder?: string;
  /** Hidden input name, so the value submits with a form. */
  name?: string;
  /** Accessible name when the combobox isn't inside a Field. */
  "aria-label"?: string;
  emptyText?: string;
  /** Allow free text that isn't in the list (AutoComplete behaviour). */
  freeSolo?: boolean;
};

function highlight(label: string, q: string): ReactNode {
  if (!q) return label;
  const i = label.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return label;
  return (
    <>
      {label.slice(0, i)}
      <mark>{label.slice(i, i + q.length)}</mark>
      {label.slice(i + q.length)}
    </>
  );
}

export function Combobox(props: ComboboxProps) {
  const [agent, p] = splitAgentProps(props);
  const { options, placeholder, name, emptyText = "No matches", freeSolo } = p;
  const field = useField();
  const [value, setValue] = useControllable<string | null>(p.value, p.defaultValue ?? null, p.onValueChange);
  const selectedLabel = options.find((o) => o.value === value)?.label ?? (freeSolo ? value ?? "" : "");
  const [text, setText] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const base = useId();
  const listId = `${base}-list`;
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) setText(selectedLabel);
  }, [selectedLabel, open]);

  const filtered = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q || q === selectedLabel.toLowerCase()) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, text, selectedLabel]);

  const commit = (o: ComboOption) => {
    if (o.disabled) return;
    setValue(o.value);
    setText(o.label);
    setOpen(false);
    setActive(-1);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const move = (d: number) => {
      e.preventDefault();
      setOpen(true);
      if (!filtered.length) return;
      let i = active;
      for (let n = 0; n < filtered.length; n++) {
        i = (i + d + filtered.length) % filtered.length;
        if (!filtered[i]!.disabled) break;
      }
      setActive(i);
    };
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Enter" && open && active >= 0 && filtered[active]) {
      e.preventDefault();
      commit(filtered[active]!);
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else {
        setText("");
        setValue(null);
      }
    }
  };

  return (
    <div className="av-combobox" {...agentAttrs("combobox", agent, open ? "open" : "closed")}>
      <input
        ref={inputRef}
        id={field?.id}
        className="av-input"
        type="text"
        role="combobox"
        aria-label={p["aria-label"]}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `${base}-opt-${active}` : undefined}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        required={field?.required}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
          setOpen(true);
          setActive(-1);
          if (freeSolo) setValue(e.currentTarget.value || null);
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() =>
          setTimeout(() => {
            setOpen(false);
            if (!freeSolo) setText(selectedLabel);
          }, 120)
        }
        onKeyDown={onKey}
      />
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      <ul id={listId} role="listbox" className="av-combobox__list" hidden={!open} aria-label={p["aria-label"] ?? "Suggestions"}>
        {filtered.length === 0 && (
          <li role="presentation" className="av-command__empty">
            {emptyText}
          </li>
        )}
        {filtered.map((o, i) => (
          <li
            key={o.value}
            id={`${base}-opt-${i}`}
            role="option"
            aria-selected={i === active}
            aria-disabled={o.disabled || undefined}
            data-agent-id={o.value}
            className="av-combobox__option"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => commit(o)}
            onPointerMove={() => setActive(i)}
          >
            {o.value === value && <span aria-hidden="true">✓&nbsp;</span>}
            {highlight(o.label, text === selectedLabel ? "" : text)}
          </li>
        ))}
      </ul>
      <span className="av-visually-hidden" aria-live="polite">
        {open ? `${filtered.length} ${filtered.length === 1 ? "suggestion" : "suggestions"}` : ""}
      </span>
    </div>
  );
}
/** Ant Design calls a free-text combobox AutoComplete. */
export function AutoComplete(props: Omit<ComboboxProps, "freeSolo">) {
  return <Combobox {...props} freeSolo />;
}

/* ======================================================================
   Calendar — WAI-ARIA date grid. Dates are ISO strings (YYYY-MM-DD).
   ====================================================================== */

const pad = (n: number) => String(n).padStart(2, "0");
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISODate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addMonths = (d: Date, n: number) => {
  const t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return new Date(t.getFullYear(), t.getMonth(), Math.min(d.getDate(), last));
};

export type CalendarProps = AgentProps & {
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (iso: string) => void;
  min?: string;
  max?: string;
  isDisabled?: (iso: string) => boolean;
  /** 0 = Sunday, 1 = Monday. Defaults to Monday. */
  weekStartsOn?: 0 | 1;
  locale?: string;
  /** Focus the selected (or today's) date on mount. */
  autoFocus?: boolean;
};

export function Calendar(props: CalendarProps) {
  const [agent, p] = splitAgentProps(props);
  const { min, max, isDisabled, weekStartsOn = 1, locale, autoFocus } = p;
  const [value, setValue] = useControllable<string | null>(p.value, p.defaultValue ?? null, (v) => v && p.onValueChange?.(v));
  const today = toISODate(new Date());
  const [focus, setFocus] = useState<Date>(value ? fromISODate(value) : new Date());
  const gridRef = useRef<HTMLTableElement>(null);
  const titleId = useId();
  const moved = useRef(Boolean(autoFocus));

  useEffect(() => {
    if (!moved.current) return;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${toISODate(focus)}"]`)?.focus();
  }, [focus]);

  const disabled = (iso: string) => (min && iso < min) || (max && iso > max) || Boolean(isDisabled?.(iso));
  const first = new Date(focus.getFullYear(), focus.getMonth(), 1);
  const offset = (first.getDay() - weekStartsOn + 7) % 7;
  const start = addDays(first, -offset);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(focus);
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const fullFmt = new Intl.DateTimeFormat(locale, { dateStyle: "full" });

  const move = (d: Date) => {
    moved.current = true;
    setFocus(d);
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const k: Record<string, () => Date> = {
      ArrowRight: () => addDays(focus, rtl ? -1 : 1),
      ArrowLeft: () => addDays(focus, rtl ? 1 : -1),
      ArrowDown: () => addDays(focus, 7),
      ArrowUp: () => addDays(focus, -7),
      Home: () => addDays(focus, -((focus.getDay() - weekStartsOn + 7) % 7)),
      End: () => addDays(focus, 6 - ((focus.getDay() - weekStartsOn + 7) % 7)),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
    };
    if (k[e.key]) {
      e.preventDefault();
      move(k[e.key]!());
    }
  };

  return (
    <div className="av-calendar" {...agentAttrs("calendar", agent, value ?? undefined)}>
      <div className="av-calendar__head">
        <button type="button" className="av-icon-btn" aria-label="Previous month" onClick={() => move(addMonths(focus, -1))}>
          ←
        </button>
        <span id={titleId} className="av-calendar__title" aria-live="polite">
          {monthName}
        </span>
        <button type="button" className="av-icon-btn" aria-label="Next month" onClick={() => move(addMonths(focus, 1))}>
          →
        </button>
      </div>
      <table ref={gridRef} role="grid" aria-labelledby={titleId} className="av-calendar__grid">
        <thead>
          <tr>
            {weeks[0]!.map((d) => (
              <th key={d.getDay()} scope="col" abbr={new Intl.DateTimeFormat(locale, { weekday: "long" }).format(d)}>
                {dayFmt.format(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((d) => {
                const iso = toISODate(d);
                const isFocus = iso === toISODate(focus);
                const dis = Boolean(disabled(iso));
                return (
                  <td key={iso} role="gridcell" aria-selected={iso === value}>
                    <button
                      type="button"
                      className="av-calendar__day"
                      data-date={iso}
                      data-agent-id={iso}
                      data-outside={d.getMonth() !== focus.getMonth() || undefined}
                      data-today={iso === today || undefined}
                      data-selected={iso === value || undefined}
                      aria-current={iso === today ? "date" : undefined}
                      aria-label={fullFmt.format(d)}
                      tabIndex={isFocus ? 0 : -1}
                      disabled={dis}
                      onKeyDown={onKey}
                      onFocus={() => setFocus(d)}
                      onClick={() => {
                        setValue(iso);
                        setFocus(d);
                      }}
                    >
                      {d.getDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ======================================================================
   DatePicker — a real text field (typing works) plus a calendar popover.
   ====================================================================== */

export type DatePickerProps = Omit<CalendarProps, "autoFocus"> & { name?: string; placeholder?: string; label?: string };

export function DatePicker(props: DatePickerProps) {
  const [agent, p] = splitAgentProps(props);
  const field = useField();
  const [value, setValue] = useControllable<string | null>(p.value, p.defaultValue ?? null, (v) => v && p.onValueChange?.(v));
  const [text, setText] = useState(value ?? "");
  const [open, setOpen] = useState(false);
  useEffect(() => setText(value ?? ""), [value]);
  const fmt = value ? new Intl.DateTimeFormat(p.locale, { dateStyle: "long" }).format(fromISODate(value)) : "";
  return (
    <div className="av-input-group" {...agentAttrs("date-picker", agent, value ?? undefined)}>
      <input
        id={field?.id}
        className="av-input"
        name={p.name}
        type="text"
        inputMode="numeric"
        pattern="\d{4}-\d{2}-\d{2}"
        placeholder={p.placeholder ?? "YYYY-MM-DD"}
        aria-label={field ? undefined : p.label ?? "Date"}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        required={field?.required}
        {...{ toolparamdescription: "A date written as YYYY-MM-DD" }}
        value={text}
        onChange={(e) => {
          const t = e.currentTarget.value;
          setText(t);
          if (/^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(fromISODate(t).getTime())) setValue(t);
        }}
      />
      <Popover
        label="Choose a date"
        onOpenChange={setOpen}
        trigger={
          <button type="button" className="av-input-addon" style={{ cursor: "pointer" }} aria-label={value ? `Change date, ${fmt}` : "Choose a date"}>
            ▦
          </button>
        }
      >
        {open && (
          <Calendar
            value={value}
            min={p.min}
            max={p.max}
            isDisabled={p.isDisabled}
            weekStartsOn={p.weekStartsOn}
            locale={p.locale}
            autoFocus
            onValueChange={(iso) => {
              setValue(iso);
              (document.activeElement?.closest("[popover]") as HTMLElement & { hidePopover?: () => void } | null)?.hidePopover?.();
            }}
          />
        )}
      </Popover>
    </div>
  );
}

/* ======================================================================
   Command palette (⌘K) — dialog + combobox list, grouped commands.
   ====================================================================== */

export type Command = { id: string; label: string; group?: string; keywords?: string[]; shortcut?: string; onRun: () => void };

export function CommandPalette(props: AgentProps & {
  commands: Command[];
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  /** Bind ⌘K / Ctrl+K globally. */
  hotkey?: boolean;
  placeholder?: string;
  title?: string;
}) {
  const [agent, { commands, hotkey = true, placeholder = "Type a command or search", title = "Command menu" }] = splitAgentProps(props);
  const [open, setOpen] = useControllable(props.open, false, props.onOpenChange);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const base = useId();

  useEffect(() => {
    if (!hotkey) return;
    const on = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!open);
      }
    };
    document.addEventListener("keydown", on);
    return () => document.removeEventListener("keydown", on);
  }, [hotkey, open, setOpen]);

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
    }
  }, [open]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? commands.filter((c) => [c.label, c.group ?? "", ...(c.keywords ?? [])].some((t) => t.toLowerCase().includes(s))) : commands;
  }, [commands, q]);

  const run = (c: Command) => {
    setOpen(false);
    c.onRun();
  };

  let lastGroup: string | undefined;
  return (
    <Dialog open={open} onOpenChange={setOpen} title={title} {...agent} className="av-command-dialog">
      <div className="av-command" data-av="command-palette" style={{ margin: "calc(-1 * var(--av-space-5))" }}>
        <input
          className="av-input av-command__input"
          role="combobox"
          aria-label={placeholder}
          aria-expanded="true"
          aria-controls={`${base}-list`}
          aria-activedescendant={list[active] ? `${base}-${list[active]!.id}` : undefined}
          placeholder={placeholder}
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.currentTarget.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(a + 1, list.length - 1)));
            else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
            else if (e.key === "Enter" && list[active]) (e.preventDefault(), run(list[active]!));
          }}
        />
        <ul id={`${base}-list`} role="listbox" aria-label="Commands" className="av-command__list">
          {list.length === 0 && (
            <li role="presentation" className="av-command__empty">
              Nothing found for “{q}”.
            </li>
          )}
          {list.map((c, i) => {
            const header = c.group && c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <li key={c.id} role="presentation">
                {header && (
                  <div className="av-command__group" aria-hidden="true">
                    {header}
                  </div>
                )}
                <div
                  id={`${base}-${c.id}`}
                  role="option"
                  aria-selected={i === active}
                  data-agent-id={c.id}
                  className={cx("av-command__item")}
                  onPointerMove={() => setActive(i)}
                  onClick={() => run(c)}
                >
                  {c.label}
                  {c.shortcut && (
                    <kbd className="av-kbd" style={{ marginInlineStart: "auto" }}>
                      {c.shortcut}
                    </kbd>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
