import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { mergeRefs, useControllable, useIsoLayoutEffect } from "../lib/hooks";
import { supports, tether, type Placement } from "../lib/platform";

type TriggerEl = ReactElement<HTMLAttributes<HTMLElement> & { ref?: Ref<HTMLElement> }>;

/* ======================================================================
   Dialog — native <dialog>: top layer, focus trap, inert page, Esc and
   focus return are the browser's. `closedby="any"` adds light dismiss.
   ====================================================================== */

export type DialogProps = AgentProps & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** An element that opens the dialog when pressed, usually a Button. */
  trigger?: TriggerEl;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Modal (default) makes the rest of the page inert. */
  modal?: boolean;
  /** Close on backdrop click as well as Esc. Turn off for forms that would lose data. */
  dismissible?: boolean;
  size?: "md" | "lg";
  closeLabel?: string;
  className?: string;
  /** For Drawer. */
  variant?: "dialog" | "drawer";
  side?: "start" | "end" | "top" | "bottom";
};

export function Dialog(props: DialogProps) {
  const [agent, p] = splitAgentProps(props);
  const {
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    trigger,
    title,
    description,
    children,
    footer,
    modal = true,
    dismissible = true,
    size = "md",
    closeLabel = "Close",
    className,
    variant = "dialog",
    side = "end",
  } = p;
  const [open, setOpen] = useControllable(openProp, defaultOpen, onOpenChange);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el || !supports.dialog) return;
    if (open && !el.open) {
      if (modal) el.showModal();
      else el.show();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, modal]);

  const supportsClosedBy = typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;

  const trig =
    trigger && isValidElement(trigger)
      ? cloneElement(trigger, {
          "aria-haspopup": "dialog",
          "aria-expanded": open,
          onClick: (e: React.MouseEvent<HTMLElement>) => {
            trigger.props.onClick?.(e);
            if (!e.defaultPrevented) setOpen(true);
          },
        } as Partial<HTMLAttributes<HTMLElement>>)
      : null;

  const isDrawer = variant === "drawer";
  return (
    <>
      {trig}
      <dialog
        ref={ref}
        {...agentAttrs(isDrawer ? "drawer" : "dialog", agent, open ? "open" : "closed")}
        {...{ closedby: dismissible ? "any" : "closerequest" }}
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        data-modal={modal}
        className={cx(isDrawer ? cx("av-drawer", `av-drawer--${side}`) : cx("av-dialog", size === "lg" && "av-dialog--lg"), className)}
        onClose={() => open && setOpen(false)}
        onClick={(e) => {
          // Light-dismiss fallback for browsers without closedby: a click on the backdrop
          // lands on the <dialog> itself.
          if (!dismissible || supportsClosedBy || e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside) setOpen(false);
        }}
      >
        <>
            <header className="av-dialog__header">
              <h2 id={titleId} className="av-dialog__title">
                {title}
              </h2>
              <button type="button" className="av-icon-btn" aria-label={closeLabel} onClick={() => setOpen(false)} data-av="dialog-close">
                ×
              </button>
            </header>
            <div className="av-dialog__body">
              {description && (
                <p id={descId} style={{ margin: 0 }}>
                  {description}
                </p>
              )}
              {children}
            </div>
            {footer && <footer className="av-dialog__footer">{footer}</footer>}
        </>
      </dialog>
    </>
  );
}

export type DrawerProps = Omit<DialogProps, "variant">;
/** A side sheet built on the same native `<dialog>` as Dialog. */
export function Drawer(props: DrawerProps) {
  return <Dialog {...props} variant="drawer" />;
}

/** Closes the nearest dialog from inside its content, e.g. a Cancel button. */
export function DialogClose({ children }: { children: TriggerEl }) {
  return cloneElement(children, {
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      children.props.onClick?.(e);
      (e.currentTarget.closest("dialog") as HTMLDialogElement | null)?.close();
    },
  } as Partial<HTMLAttributes<HTMLElement>>);
}

/* ======================================================================
   Popover primitive — popover API + anchor positioning, with fallbacks.
   ====================================================================== */

type PopoverMode = "auto" | "manual" | "hint";

function usePopoverCore(mode: PopoverMode, placement: Placement, onOpenChange?: (o: boolean) => void) {
  const contentRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const [open, setOpenState] = useState(false);
  const native = typeof window !== "undefined" && supports.popover;
  const realMode: PopoverMode = mode === "hint" && !supports.popoverHint ? "manual" : mode;

  const sync = useCallback(
    (o: boolean) => {
      setOpenState(o);
      onOpenChange?.(o);
    },
    [onOpenChange],
  );

  const show = useCallback(() => {
    const c = contentRef.current;
    const t = triggerRef.current;
    if (!c) return;
    if (native) {
      if (!c.matches(":popover-open")) c.showPopover?.();
    } else {
      sync(true);
    }
    if (t) requestAnimationFrame(() => tether(t, c, placement));
  }, [native, placement, sync]);

  const hide = useCallback(() => {
    const c = contentRef.current;
    if (!c) return;
    if (native) {
      if (c.matches(":popover-open")) c.hidePopover?.();
    } else sync(false);
  }, [native, sync]);

  const toggle = useCallback(() => (open ? hide() : show()), [open, hide, show]);

  // Native: mirror the browser's open state (light dismiss, Esc) into React.
  useEffect(() => {
    const c = contentRef.current;
    if (!c || !native) return;
    const onToggle = (e: Event) => {
      const next = (e as ToggleEvent).newState === "open";
      sync(next);
      if (next && triggerRef.current) tether(triggerRef.current, c, placement);
    };
    c.addEventListener("toggle", onToggle);
    return () => c.removeEventListener("toggle", onToggle);
  }, [native, placement, sync]);

  // Fallback: outside click and Esc close.
  useEffect(() => {
    if (native || !open || realMode === "manual") return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!contentRef.current?.contains(t) && !triggerRef.current?.contains(t)) hide();
    };
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && (hide(), triggerRef.current?.focus());
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [native, open, realMode, hide]);

  const contentProps = native
    ? ({ popover: realMode } as Record<string, unknown>)
    : ({ hidden: !open, "data-fallback-open": open || undefined } as Record<string, unknown>);

  return { open, show, hide, toggle, contentRef, triggerRef, contentProps, native };
}

export type PopoverProps = AgentProps & {
  trigger: TriggerEl;
  children: ReactNode;
  placement?: Placement;
  /** Accessible name for the popover when it has no heading. */
  label?: string;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/** A light-dismiss panel anchored to its trigger (popover="auto" + CSS anchor positioning). */
export function Popover(props: PopoverProps) {
  const [agent, { trigger, children, placement = "bottom", label, onOpenChange, className }] = splitAgentProps(props);
  const id = useId();
  const core = usePopoverCore("auto", placement, onOpenChange);
  const trig = cloneElement(trigger, {
    ref: mergeRefs(trigger.props.ref, (el: HTMLElement | null) => { core.triggerRef.current = el; }),
    "aria-expanded": core.open,
    "aria-controls": id,
    "aria-haspopup": "dialog",
    ...(core.native
      ? { popoverTarget: id }
      : {
          onClick: (e: React.MouseEvent<HTMLElement>) => {
            trigger.props.onClick?.(e);
            core.toggle();
          },
        }),
  } as unknown as Partial<HTMLAttributes<HTMLElement>>);
  return (
    <>
      {trig}
      <div
        id={id}
        ref={(el) => {
          core.contentRef.current = el;
        }}
        role="dialog"
        aria-label={label}
        {...core.contentProps}
        {...agentAttrs("popover", agent, core.open ? "open" : "closed")}
        className={cx("av-popover", className)}
      >
        {children}
      </div>
    </>
  );
}

/* ======================================================================
   Tooltip — popover="hint" (or manual), shown on hover and focus,
   dismissed with Esc (WCAG 1.4.13), described via aria-describedby.
   ====================================================================== */

export type TooltipProps = {
  content: ReactNode;
  children: TriggerEl;
  placement?: Placement;
  delay?: number;
};

export function Tooltip({ content, children, placement = "top", delay = 300 }: TooltipProps) {
  const id = useId();
  const core = usePopoverCore("hint", placement);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const schedule = (fn: () => void, ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!core.open) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && core.hide();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [core.open, core.hide]);

  const p = children.props;
  const trig = cloneElement(children, {
    ref: mergeRefs(p.ref, (el: HTMLElement | null) => { core.triggerRef.current = el; }),
    "aria-describedby": cx(p["aria-describedby"], id) || undefined,
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => (p.onPointerEnter?.(e), schedule(core.show, delay)),
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => (p.onPointerLeave?.(e), schedule(core.hide, 100)),
    onFocus: (e: React.FocusEvent<HTMLElement>) => (p.onFocus?.(e), schedule(core.show, 0)),
    onBlur: (e: React.FocusEvent<HTMLElement>) => (p.onBlur?.(e), schedule(core.hide, 0)),
  } as unknown as Partial<HTMLAttributes<HTMLElement>>);
  return (
    <>
      {trig}
      <div
        id={id}
        role="tooltip"
        ref={(el) => {
          core.contentRef.current = el;
        }}
        {...core.contentProps}
        data-av="tooltip"
        className="av-tooltip"
        onPointerEnter={() => clearTimeout(timer.current)}
        onPointerLeave={() => schedule(core.hide, 100)}
      >
        {content}
      </div>
    </>
  );
}

/* ======================================================================
   DropdownMenu — WAI-ARIA menu button on top of popover="auto".
   ====================================================================== */

export type MenuItem =
  | {
      type?: "item";
      id?: string;
      label: ReactNode;
      /** Plain text used for type-ahead when label isn't a string. */
      textValue?: string;
      onSelect?: () => void;
      href?: string;
      shortcut?: string;
      icon?: ReactNode;
      danger?: boolean;
      disabled?: boolean;
    }
  | { type: "separator" }
  | { type: "label"; label: ReactNode };

export type DropdownMenuProps = AgentProps & {
  trigger: TriggerEl;
  items: MenuItem[];
  /** The menu's accessible name. */
  label: string;
  placement?: Placement;
};

export function DropdownMenu(props: DropdownMenuProps) {
  const [agent, { trigger, items, label, placement = "bottom" }] = splitAgentProps(props);
  const id = useId();
  const core = usePopoverCore("auto", placement);
  const listRef = useRef<HTMLDivElement | null>(null);
  const typed = useRef({ text: "", at: 0 });

  const itemsEls = () => Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
  const focusAt = (i: number) => {
    const els = itemsEls();
    if (!els.length) return;
    els[(i + els.length) % els.length]?.focus();
  };

  useEffect(() => {
    if (core.open) requestAnimationFrame(() => focusAt(0));
  }, [core.open]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const els = itemsEls();
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") (e.preventDefault(), focusAt(i + 1));
    else if (e.key === "ArrowUp") (e.preventDefault(), focusAt(i - 1));
    else if (e.key === "Home") (e.preventDefault(), focusAt(0));
    else if (e.key === "End") (e.preventDefault(), focusAt(els.length - 1));
    else if (e.key === "Tab") core.hide();
    else if (e.key === "Escape" && !core.native) (core.hide(), core.triggerRef.current?.focus());
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now();
      typed.current.text = (now - typed.current.at > 600 ? "" : typed.current.text) + e.key.toLowerCase();
      typed.current.at = now;
      const hit = els.findIndex((el) => (el.dataset.text ?? el.textContent ?? "").trim().toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) focusAt(hit);
    }
  };

  const select = (it: Extract<MenuItem, { label: ReactNode; type?: "item" }>) => {
    if (it.disabled) return;
    it.onSelect?.();
    core.hide();
    core.triggerRef.current?.focus();
  };

  const trig = cloneElement(trigger, {
    ref: mergeRefs(trigger.props.ref, (el: HTMLElement | null) => { core.triggerRef.current = el; }),
    "aria-haspopup": "menu",
    "aria-expanded": core.open,
    "aria-controls": id,
    ...(core.native ? { popoverTarget: id } : { onClick: () => core.toggle() }),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      trigger.props.onKeyDown?.(e);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        core.show();
        requestAnimationFrame(() => focusAt(e.key === "ArrowUp" ? -1 : 0));
      }
    },
  } as unknown as Partial<HTMLAttributes<HTMLElement>>);

  return (
    <>
      {trig}
      <div
        id={id}
        ref={(el) => {
          core.contentRef.current = el;
          listRef.current = el;
        }}
        role="menu"
        aria-label={label}
        {...core.contentProps}
        {...agentAttrs("menu", agent, core.open ? "open" : "closed")}
        className="av-menu"
        onKeyDown={onKey}
      >
        {items.map((it, i) => {
          if (it.type === "separator") return <div key={i} role="separator" className="av-menu__sep" />;
          if (it.type === "label")
            return (
              <div key={i} role="presentation" className="av-menu__label">
                {it.label}
              </div>
            );
          const common = {
            role: "menuitem",
            tabIndex: -1,
            "aria-disabled": it.disabled || undefined,
            "data-agent-id": it.id,
            "data-text": it.textValue ?? (typeof it.label === "string" ? it.label : undefined),
            className: cx("av-menu__item", it.danger && "av-menu__item--danger"),
          };
          const body = (
            <>
              {it.icon && <span aria-hidden="true">{it.icon}</span>}
              <span>{it.label}</span>
              {it.shortcut && (
                <span className="av-menu__shortcut" aria-hidden="true">
                  {it.shortcut}
                </span>
              )}
            </>
          );
          return it.href ? (
            <a key={i} href={it.disabled ? undefined : it.href} {...common} onClick={() => select(it)}>
              {body}
            </a>
          ) : (
            <button key={i} type="button" {...common} aria-keyshortcuts={it.shortcut} onClick={() => select(it)}>
              {body}
            </button>
          );
        })}
      </div>
    </>
  );
}

/* ======================================================================
   Toast — a top-layer region (popover="manual") so toasts sit above
   open dialogs; an always-present live region announces them.
   ====================================================================== */

export type ToastTone = "neutral" | "success" | "danger" | "info" | "warning";
export type ToastOptions = {
  title?: ReactNode;
  description?: ReactNode;
  tone?: ToastTone;
  /** ms; 0 keeps it until dismissed. Defaults to 5000 (danger: 0). */
  duration?: number;
  action?: { label: string; onClick: () => void };
};
type ToastEntry = ToastOptions & { id: number };

interface ToastApi {
  toast: (o: ToastOptions | string) => number;
  dismiss: (id: number) => void;
}
const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

let toastSeq = 0;
function textOf(n: ReactNode): string {
  return typeof n === "string" || typeof n === "number" ? String(n) : "";
}

export function ToastProvider({ children, label = "Notifications" }: { children: ReactNode; label?: string }) {
  const [items, setItems] = useState<ToastEntry[]>([]);
  const [announce, setAnnounce] = useState({ polite: "", assertive: "" });
  const regionRef = useRef<HTMLElement | null>(null);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setItems((xs) => xs.filter((x) => x.id !== id));
  }, []);

  const arm = useCallback(
    (t: ToastEntry) => {
      const ms = t.duration ?? (t.tone === "danger" ? 0 : 5000);
      if (ms > 0) timers.current.set(t.id, setTimeout(() => dismiss(t.id), ms));
    },
    [dismiss],
  );

  const toast = useCallback(
    (o: ToastOptions | string) => {
      const opts: ToastOptions = typeof o === "string" ? { title: o } : o;
      const entry = { ...opts, id: ++toastSeq };
      setItems((xs) => [...xs, entry]);
      const text = [textOf(opts.title), textOf(opts.description)].filter(Boolean).join(". ");
      setAnnounce((a) => (opts.tone === "danger" ? { ...a, assertive: text } : { ...a, polite: text }));
      arm(entry);
      return entry.id;
    },
    [arm],
  );

  // Keep the region in the top layer, re-shown so it stacks above any newly opened dialog.
  useEffect(() => {
    const el = regionRef.current as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!el || !supports.popover) return;
    if (items.length) {
      if (el.matches(":popover-open")) el.hidePopover?.();
      el.showPopover?.();
    } else if (el.matches(":popover-open")) el.hidePopover?.();
  }, [items.length]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="av-visually-hidden" aria-live="polite" role="status">
        {announce.polite}
      </div>
      <div className="av-visually-hidden" aria-live="assertive" role="alert">
        {announce.assertive}
      </div>
      <section
        ref={(el) => {
          regionRef.current = el;
        }}
        aria-label={label}
        className="av-toaster"
        data-av="toaster"
        {...(supports.popover ? { popover: "manual" } : { style: { display: items.length ? "flex" : "none" } })}
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cx("av-toast", t.tone && t.tone !== "neutral" && `av-toast--${t.tone}`)}
            data-av="toast"
            data-state={t.tone ?? "neutral"}
            onPointerEnter={() => clearTimeout(timers.current.get(t.id))}
            onPointerLeave={() => arm(t)}
            onFocus={() => clearTimeout(timers.current.get(t.id))}
            onBlur={() => arm(t)}
          >
            <div className="av-toast__content">
              {t.title && <span className="av-toast__title">{t.title}</span>}
              {t.description && <span>{t.description}</span>}
            </div>
            {t.action && (
              <button
                type="button"
                className="av-btn av-btn--sm"
                onClick={() => {
                  t.action!.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="av-icon-btn av-icon-btn--plain" aria-label="Dismiss notification" onClick={() => dismiss(t.id)}>
              ×
            </button>
          </div>
        ))}
      </section>
    </ToastContext.Provider>
  );
}
