/**
 * The grid's toolbar menus (Filters, Sort, Columns). A button opens a panel in the top
 * layer (popover API), so no scrolling box, transform or stacking order can clip it.
 * Its position is worked out from the button and the viewport by placePanel: it hangs
 * under the button, clamped inside the screen, flips above when there's more room
 * there, and becomes a bottom sheet on phones. Without the popover API it falls back to
 * a fixed panel with the same placement, outside-click and Escape handling.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Icon, type IconName } from "../components/actions";
import { cx } from "../lib/cx";
import { placePanel, supports, type PanelPlacement } from "../lib/platform";

export type GridMenuProps = {
  /** The button's text. On narrow grids only the icon shows; the text stays as its name. */
  label: string;
  icon?: IconName;
  /** A small count on the button, e.g. how many filters are on. */
  badge?: number;
  /** The panel's title, also its accessible name. */
  title: string;
  /** How wide the panel would like to be, in CSS pixels. */
  width?: number;
  className?: string;
  /** Name for tests and agents: data-grid-menu="filters" on both button and panel. */
  name: string;
  children: ReactNode;
};

export function GridMenu({ label, icon, badge, title, width = 360, className, name, children }: GridMenuProps) {
  const id = useId();
  const panelId = `${id}-panel`;
  const titleId = `${id}-title`;
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [native, setNative] = useState(false);
  const [place, setPlace] = useState<PanelPlacement | null>(null);
  useEffect(() => setNative(supports.popover), []);

  const position = useCallback(() => {
    const b = btn.current;
    const p = panel.current;
    if (!b || !p || typeof window === "undefined") return;
    const r = b.getBoundingClientRect();
    const rtl = getComputedStyle(b).direction === "rtl";
    // measure the panel's natural height at the width it will get
    const naturalH = p.scrollHeight || p.getBoundingClientRect().height;
    setPlace(placePanel(r, { width, height: naturalH }, { width: window.innerWidth, height: window.innerHeight }, { rtl }));
  }, [width]);

  const show = useCallback(() => {
    const p = panel.current as (HTMLDivElement & { showPopover?: () => void }) | null;
    if (!p) return;
    if (native && !p.matches(":popover-open")) p.showPopover?.();
    setOpen(true);
  }, [native]);
  const hide = useCallback(
    (returnFocus = false) => {
      const p = panel.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
      if (native && p?.matches(":popover-open")) p.hidePopover?.();
      setOpen(false);
      setPlace(null);
      if (returnFocus) btn.current?.focus();
    },
    [native],
  );

  // the browser's own light dismiss and Escape (native) → React state
  useEffect(() => {
    const p = panel.current;
    if (!p || !native) return;
    const onToggle = (e: Event) => {
      const next = (e as Event & { newState?: string }).newState === "open";
      setOpen(next);
      if (!next) setPlace(null);
    };
    p.addEventListener("toggle", onToggle);
    return () => p.removeEventListener("toggle", onToggle);
  }, [native]);

  // fallback: outside press and Escape close it
  useEffect(() => {
    if (native || !open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide(true);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [native, open, hide]);

  // place it when it opens, and again whenever the page moves under it
  useLayoutEffect(() => {
    if (!open) return;
    position();
    panel.current?.focus({ preventScroll: true });
    const again = () => position();
    window.addEventListener("resize", again);
    window.addEventListener("scroll", again, true);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(again) : null;
    if (ro && panel.current) ro.observe(panel.current.firstElementChild ?? panel.current);
    return () => {
      window.removeEventListener("resize", again);
      window.removeEventListener("scroll", again, true);
      ro?.disconnect();
    };
  }, [open, position]);

  const style: CSSProperties | undefined =
    place?.mode === "float"
      ? { position: "fixed", inset: "auto", margin: 0, left: place.left, top: place.top, inlineSize: place.width, maxBlockSize: place.maxHeight }
      : place?.mode === "sheet"
        ? { maxBlockSize: place.maxHeight }
        : undefined;

  return (
    <div className={cx("av-grid__menu", className)} data-open={open || undefined}>
      <button
        ref={btn}
        type="button"
        className="av-btn av-btn--ghost av-btn--sm av-grid__menu-btn"
        aria-label={badge ? `${label}, ${badge} on` : undefined}
        title={label}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="dialog"
        data-grid-menu={name}
        onClick={() => (open ? hide() : show())}
      >
        {icon && <Icon name={icon} />}
        <span className="av-grid__menu-text">{label}</span>
        {badge ? (
          <span className="av-grid__badge" aria-hidden="true">
            {badge}
          </span>
        ) : null}
      </button>
      <div
        ref={panel}
        id={panelId}
        role="dialog"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="av-grid__panel"
        data-grid-menu={name}
        data-placement={place ? (place.mode === "sheet" ? "sheet" : place.flipped ? "above" : "below") : undefined}
        style={style}
        {...(native ? { popover: "manual" as const } : { hidden: !open })}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            hide(true);
          }
        }}
      >
        <div className="av-grid__panel-inner">
          <div className="av-grid__panel-head">
            <h4 id={titleId} className="av-grid__panel-title">
              {title}
            </h4>
            <button type="button" className="av-btn av-btn--ghost av-btn--sm" onClick={() => hide(true)}>
              Done
            </button>
          </div>
          {children}
        </div>
      </div>
      {native && open && <OutsideClose panel={panel} btn={btn} onClose={() => hide()} />}
    </div>
  );
}

/** popover="manual" has no light dismiss of its own, so close on a press outside. */
function OutsideClose({ panel, btn, onClose }: { panel: React.RefObject<HTMLDivElement | null>; btn: React.RefObject<HTMLButtonElement | null>; onClose: () => void }) {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) onClose();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [panel, btn, onClose]);
  return null;
}
