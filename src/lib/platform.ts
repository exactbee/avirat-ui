/**
 * Feature detection for the modern platform features Avirat UI builds on.
 * Each component uses the native feature when present and a small fallback otherwise
 * (Modern Web Guidance: progressive enhancement, no polyfill bundles).
 */
const isBrowser = typeof window !== "undefined" && typeof document !== "undefined";

function cssSupports(rule: string): boolean {
  return isBrowser && typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports(rule);
}

export const supports = {
  get popover(): boolean {
    // "popover" alone isn't enough: some DOMs (happy-dom, older engines) reflect the
    // attribute without implementing showPopover.
    return isBrowser && typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype && typeof (HTMLElement.prototype as { showPopover?: unknown }).showPopover === "function";
  },
  get popoverHint(): boolean {
    if (!isBrowser || !supports.popover) return false;
    const el = document.createElement("div");
    el.setAttribute("popover", "hint");
    return (el as HTMLElement & { popover?: string }).popover === "hint";
  },
  get anchorPositioning(): boolean {
    return cssSupports("position-area: block-end");
  },
  get dialog(): boolean {
    return isBrowser && typeof HTMLDialogElement !== "undefined" && "showModal" in HTMLDialogElement.prototype;
  },
  get webmcp(): boolean {
    return isBrowser && "modelContext" in document;
  },
};

let anchorCounter = 0;
/** A unique CSS dashed-ident for anchor-name / position-anchor. */
export function newAnchorName(prefix = "av"): string {
  anchorCounter += 1;
  return `--${prefix}-anchor-${anchorCounter}`;
}

export type Placement = "top" | "bottom" | "start" | "end";

const AREA: Record<Placement, string> = {
  top: "block-start",
  bottom: "block-end span-inline-end",
  start: "inline-start",
  end: "inline-end",
};

/**
 * Tethers `content` to `trigger`. Uses CSS anchor positioning where supported,
 * otherwise positions with fixed coordinates computed from the trigger's box.
 */
export function tether(trigger: HTMLElement, content: HTMLElement, placement: Placement = "bottom", gap = 8): void {
  for (const p of ["position", "inset", "top", "left", "margin", "max-inline-size", "max-block-size", "overflow"]) content.style.removeProperty(p);
  if (supports.anchorPositioning) {
    let name = trigger.style.getPropertyValue("anchor-name");
    if (!name) {
      name = newAnchorName();
      trigger.style.setProperty("anchor-name", name);
    }
    content.style.setProperty("position-anchor", name);
    content.style.setProperty("position-area", AREA[placement]);
    // When no fallback position fits (a wide panel on a phone), anchor positioning lets the
    // panel spill off the screen. Check once it has laid out, and pin it inside if it did.
    requestAnimationFrame(() => keepInView(content));
    return;
  }
  content.style.setProperty("max-inline-size", `${window.innerWidth - 16}px`);
  const r = trigger.getBoundingClientRect();
  const c = content.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let top = 0;
  let left = 0;
  if (placement === "top") { top = r.top - c.height - gap; left = r.left + r.width / 2 - c.width / 2; }
  else if (placement === "bottom") { top = r.bottom + gap; left = r.left; }
  else if (placement === "start") { top = r.top + r.height / 2 - c.height / 2; left = r.left - c.width - gap; }
  else { top = r.top + r.height / 2 - c.height / 2; left = r.right + gap; }
  // Flip when it would leave the viewport.
  if (placement === "bottom" && top + c.height > vh && r.top - c.height - gap > 0) top = r.top - c.height - gap;
  if (placement === "top" && top < 0) top = r.bottom + gap;
  left = Math.max(8, Math.min(left, vw - c.width - 8));
  top = Math.max(8, Math.min(top, vh - c.height - 8));
  Object.assign(content.style, { position: "fixed", margin: "0", inset: "auto", top: `${top}px`, left: `${left}px` });
}

/** Moves an open, anchored panel back inside the viewport if any edge of it is outside. */
export function keepInView(content: HTMLElement, margin = 8): void {
  if (typeof window === "undefined") return;
  const c = content.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!c.width || (c.left >= 0 && c.right <= vw && c.top >= 0 && c.bottom <= vh)) return;
  const width = Math.min(c.width, vw - 2 * margin);
  const left = Math.max(margin, Math.min(c.left, vw - margin - width));
  const top = Math.max(margin, Math.min(c.top, vh - margin - Math.min(c.height, vh - 2 * margin)));
  content.style.removeProperty("position-anchor");
  content.style.removeProperty("position-area");
  Object.assign(content.style, { position: "fixed", margin: "0", inset: "auto", top: `${top}px`, left: `${left}px`, maxInlineSize: `${vw - 2 * margin}px`, maxBlockSize: `${vh - 2 * margin}px`, overflow: "auto" });
}

export type Box = { left: number; top: number; right: number; bottom: number };
export type PanelPlacement =
  | { mode: "sheet"; maxHeight: number }
  | { mode: "float"; left: number; top: number; width: number; maxHeight: number; flipped: boolean };

/**
 * Where a panel opened from a button should go so that it never leaves the screen.
 * Below `sheetBelow` pixels of viewport width it becomes a bottom sheet. Otherwise it
 * hangs under the button, lined up with the button's end edge (or its start edge when
 * that fits better), is clamped inside the viewport, and flips above the button when
 * there's more room there. Pure, so it can be tested without a browser.
 */
export function placePanel(
  anchor: Box,
  panel: { width: number; height: number },
  view: { width: number; height: number },
  opts: { gap?: number; margin?: number; sheetBelow?: number; rtl?: boolean } = {},
): PanelPlacement {
  const { gap = 8, margin = 8, sheetBelow = 640, rtl = false } = opts;
  if (view.width < sheetBelow) return { mode: "sheet", maxHeight: Math.round(Math.min(view.height * 0.8, view.height - 2 * margin)) };
  const width = Math.min(panel.width, view.width - 2 * margin);
  const endAligned = rtl ? anchor.left : anchor.right - width;
  const startAligned = rtl ? anchor.right - width : anchor.left;
  let left = endAligned;
  if (left < margin || left + width > view.width - margin) left = startAligned;
  left = Math.max(margin, Math.min(left, view.width - margin - width));
  const below = view.height - anchor.bottom - gap - margin;
  const above = anchor.top - gap - margin;
  const flipped = panel.height > below && above > below;
  const maxHeight = Math.max(120, flipped ? above : below);
  const top = flipped ? anchor.top - gap - Math.min(panel.height, maxHeight) : anchor.bottom + gap;
  return { mode: "float", left: Math.round(left), top: Math.round(Math.max(margin, top)), width: Math.round(width), maxHeight: Math.round(maxHeight), flipped };
}
