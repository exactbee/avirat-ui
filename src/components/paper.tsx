/**
 * Washi paper effects: grain and fibres, torn edges and ink that bleeds on hover.
 * All are CSS-only underneath; the components only add the classes and, for
 * InkBleed, track where the pointer is so the ink spreads from there.
 */
import { type ComponentPropsWithRef, type ElementType, type PointerEvent as ReactPointerEvent } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";

export type WashiPaperProps = AgentProps &
  ComponentPropsWithRef<"div"> & {
    /** How visible the grain and fibres are. Default: medium. */
    grain?: "soft" | "medium" | "strong";
    /** The paper colour under the grain. Default: the theme's paper. */
    tone?: "paper" | "surface" | "sand";
    as?: ElementType;
  };

/** A surface with soft washi grain and long paper fibres. Decoration only: text contrast is unchanged. */
export function WashiPaper(props: WashiPaperProps) {
  const [agent, { grain = "medium", tone = "paper", as: Tag = "div", className, ...rest }] = splitAgentProps(props);
  return (
    <Tag
      {...rest}
      {...agentAttrs("washi-paper", agent)}
      className={cx("av-washi", grain !== "medium" && `av-washi--${grain}`, tone !== "paper" && `av-washi--${tone}`, className)}
    />
  );
}

export type TornPaperProps = AgentProps &
  ComponentPropsWithRef<"div"> & {
    /** Which edges look torn. Default: bottom. */
    edge?: "top" | "bottom" | "both";
    tone?: "surface" | "sand" | "paper" | "blush" | "mint" | "marigold" | "periwinkle";
    /** Drop the hard ink shadow and keep only the outline. */
    flat?: boolean;
    /** Add washi grain to the paper. */
    washi?: boolean;
    as?: ElementType;
  };

/**
 * A card of torn paper. The ink outline and hard shadow follow the torn edge.
 * In Windows high-contrast mode it falls back to a plain bordered box.
 */
export function TornPaper(props: TornPaperProps) {
  const [agent, { edge = "bottom", tone = "surface", flat, washi, as: Tag = "div", className, children, ...rest }] = splitAgentProps(props);
  return (
    <Tag {...rest} {...agentAttrs("torn-paper", agent, edge)} className={cx("av-torn", `av-torn--${edge}`, flat && "av-torn--flat", className)}>
      <div className={cx("av-torn__paper", tone !== "surface" && `av-torn__paper--${tone}`, washi && "av-washi av-washi--soft")} style={washi ? { ["--av-washi-bg" as string]: `var(--av-${tone})` } : undefined}>
        {children}
      </div>
    </Tag>
  );
}

export type InkBleedProps = AgentProps &
  ComponentPropsWithRef<"div"> & {
    /** The ink colour. Default: accent. */
    color?: "accent" | "marigold" | "mint" | "periwinkle" | "ink";
    as?: ElementType;
  };

/** Sets the pointer position so the ink spreads from where the pointer entered. Use on any element with the av-ink-bleed class. */
export function trackInkBleed(e: ReactPointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--av-bleed-x", `${((e.clientX - r.left) / Math.max(1, r.width)) * 100}%`);
  el.style.setProperty("--av-bleed-y", `${((e.clientY - r.top) / Math.max(1, r.height)) * 100}%`);
}

/**
 * Ink spreads softly through the paper on hover and keyboard focus, from where the pointer entered.
 * For a button, add `className="av-ink-bleed"` and `onPointerEnter={trackInkBleed}` instead.
 */
export function InkBleed(props: InkBleedProps) {
  const [agent, { color = "accent", as: Tag = "div", className, onPointerEnter, ...rest }] = splitAgentProps(props);
  return (
    <Tag
      {...rest}
      {...agentAttrs("ink-bleed", agent)}
      onPointerEnter={(e: ReactPointerEvent<HTMLElement>) => {
        trackInkBleed(e);
        onPointerEnter?.(e as ReactPointerEvent<HTMLDivElement>);
      }}
      className={cx("av-ink-bleed", color !== "accent" && `av-ink-bleed--${color}`, className)}
    />
  );
}
