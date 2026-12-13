/**
 * Calm motion: slow, soft movement that never gets in the way.
 *
 * Every piece here turns itself off when the device asks for reduced motion or
 * AviratRoot has motion="reduce": content then simply appears, with no movement.
 */
import { useEffect, useMemo, useRef, useState, type ComponentPropsWithRef, type ElementType } from "react";
import { flushSync } from "react-dom";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { useOptionalTheme, useReducedMotion } from "./navigation";
import { seasons, type Season } from "../tokens/tokens";

/* ---------------- Reveal ---------------- */

export type RevealProps = AgentProps &
  ComponentPropsWithRef<"div"> & {
    /** Wait this long after it scrolls into view, for gentle staggering. */
    delay?: number;
    /** Reveal again each time it scrolls back into view. Default: only once. */
    repeat?: boolean;
    as?: ElementType;
  };

/**
 * Content that rises gently into view as it scrolls in. It starts visible (so
 * server-rendered pages, crawlers and agents always see it) and only hides
 * itself after mounting if it is still below the fold.
 */
export function Reveal(props: RevealProps) {
  const [agent, { delay = 0, repeat = false, as: Tag = "div", className, style, ...rest }] = splitAgentProps(props);
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.top > (window.innerHeight || 0)) setShown(false);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setShown(true);
            if (!repeat) io.disconnect();
          } else if (repeat && e.boundingClientRect.top > 0) setShown(false);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, repeat]);
  return (
    <Tag
      ref={ref}
      {...rest}
      {...agentAttrs("reveal", agent, shown ? "shown" : "hidden")}
      className={cx("av-reveal", className)}
      style={{ ...style, ["--av-reveal-delay" as string]: `${delay}ms` }}
    />
  );
}

/* ---------------- Ink wipe ---------------- */

export type InkTransitionProps = AgentProps &
  ComponentPropsWithRef<"div"> & {
    /** Change this to play the brush wipe, e.g. the current tab or page. */
    transitionKey: string | number;
    as?: ElementType;
  };

/** Plays a brush-stroke wipe over its content whenever transitionKey changes. */
export function InkTransition(props: InkTransitionProps) {
  const [agent, { transitionKey, as: Tag = "div", className, onAnimationEnd, ...rest }] = splitAgentProps(props);
  const reduced = useReducedMotion();
  const first = useRef(true);
  const [wiping, setWiping] = useState(false);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    // Restart cleanly if a wipe is already playing.
    setWiping(false);
    const id = requestAnimationFrame(() => setWiping(true));
    return () => cancelAnimationFrame(id);
  }, [transitionKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Tag
      {...rest}
      {...agentAttrs("ink-transition", agent, wiping ? "wiping" : "idle")}
      className={cx("av-ink-wipe", className)}
      onAnimationEnd={(e: React.AnimationEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) setWiping(false);
        onAnimationEnd?.(e);
      }}
    />
  );
}

/**
 * Runs a state update inside a whole-page brush wipe, using the View Transitions API.
 * Falls back to a plain update when the browser lacks it or motion is reduced.
 */
export function startInkTransition(update: () => void): Promise<void> {
  const doc = typeof document !== "undefined" ? (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }) : null;
  const html = doc?.documentElement;
  const reduced =
    !doc ||
    html?.dataset.motion === "reduce" ||
    (typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!doc?.startViewTransition || reduced) {
    update();
    return Promise.resolve();
  }
  html!.classList.add("av-ink-transition");
  const vt = doc.startViewTransition(() => flushSync(update));
  return vt.finished.finally(() => html!.classList.remove("av-ink-transition"));
}

/* ---------------- Brush underline ---------------- */

export type BrushStrokeProps = AgentProps & {
  color?: "accent" | "marigold" | "mint" | "periwinkle" | "ink";
  /** Draw the stroke when it scrolls into view. Default: true. */
  animate?: boolean;
  className?: string;
};

/** A hand-drawn brush underline that paints itself in. Decorative: hidden from assistive tech. */
export function BrushStroke(props: BrushStrokeProps) {
  const [agent, { color = "accent", animate = true, className }] = splitAgentProps(props);
  const ref = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();
  const [drawn, setDrawn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || !animate || reduced || typeof IntersectionObserver === "undefined") return setDrawn(true);
    setDrawn(false);
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setDrawn(true), io.disconnect()));
    io.observe(el);
    return () => io.disconnect();
  }, [animate, reduced]);
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 300 14"
      preserveAspectRatio="none"
      {...agentAttrs("brush-stroke", agent, drawn ? "shown" : "hidden")}
      className={cx("av-brush", className)}
      style={{ ["--av-brush-color" as string]: `var(--av-${color})` }}
    >
      <path d="M3 9C40 4 80 3 120 6S210 11 250 7 290 4 297 6" pathLength={1} fill="none" stroke="currentColor" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
}

/* ---------------- Seasonal ambience ---------------- */

export type SeasonalAmbienceProps = AgentProps & {
  /** Which season to show. Default: the season of the current theme, or sakura. */
  season?: Season;
  /** How many petals, leaves or flakes. Default: 18. */
  count?: number;
  /** Show a small button to pause the movement (recommended: anything that moves for more than 5 seconds needs one). Default: true. */
  controls?: boolean;
  className?: string;
};

// Deterministic "random" numbers, so server and client render the same.
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Falling sakura petals, summer fireflies, autumn leaves or snow. Place inside a
 * positioned container. Decorative and hidden from assistive tech; it has a
 * pause button and disappears entirely when motion is reduced.
 */
export function SeasonalAmbience(props: SeasonalAmbienceProps) {
  const [agent, { season, count = 18, controls = true, className }] = splitAgentProps(props);
  const ctx = useOptionalTheme();
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const current = season ?? ((seasons as readonly string[]).includes(ctx?.resolvedTheme ?? "") ? (ctx!.resolvedTheme as Season) : "sakura");
  const bits = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        ["--x" as string]: `${Math.round(rand(i, 1) * 100)}%`,
        ["--s" as string]: `${8 + Math.round(rand(i, 2) * 10)}px`,
        ["--d" as string]: `${11 + Math.round(rand(i, 3) * 12)}s`,
        ["--delay" as string]: `${-Math.round(rand(i, 4) * 20)}s`,
        ["--sway" as string]: `${Math.round((rand(i, 5) - 0.5) * 120)}px`,
      })),
    [count],
  );
  const name = { sakura: "petals", summer: "fireflies", autumn: "leaves", snow: "snow" }[current];
  return (
    <div {...agentAttrs("seasonal-ambience", agent, reduced ? "off" : paused ? "paused" : "playing")} data-season={current} className={cx("av-ambience", className)}>
      {!reduced && (
        <div className="av-ambience__layer" aria-hidden="true">
          {bits.map((style, i) => (
            <span key={i} className="av-ambience__bit" style={style} />
          ))}
        </div>
      )}
      {controls && !reduced && (
        <button type="button" className="av-btn av-btn--sm av-ambience__toggle" aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? `Play ${name}` : `Pause ${name}`}
        </button>
      )}
    </div>
  );
}

/** A tiny helper for staggering a list of Reveal items. */
export function stagger(index: number, step = 80): number {
  return index * step;
}

