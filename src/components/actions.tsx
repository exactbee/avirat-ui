import type { ComponentPropsWithRef, ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";

export type ButtonVariant = "primary" | "secondary" | "marigold" | "mint" | "dark" | "danger" | "ghost" | "link";
export type ButtonSize = "sm" | "md" | "lg";

type ButtonOwnProps = AgentProps & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  /** Shows a spinner, sets aria-busy and blocks clicks while keeping focus. */
  loading?: boolean;
  /** Shown before the label. Decorative; give it no text. */
  icon?: ReactNode;
  /** Shown after the label, e.g. "→" for forward actions. */
  iconEnd?: ReactNode;
};

export type ButtonProps = ButtonOwnProps &
  (({ href?: undefined } & ComponentPropsWithRef<"button">) | ({ href: string } & ComponentPropsWithRef<"a">));

/**
 * Button. Renders a `<button>` (type="button" by default) or an `<a>` when `href` is set.
 * Native invoker attributes (`commandfor`, `command`, `popoverTarget`) pass straight through.
 */
export function Button(props: ButtonProps) {
  const [agent, rest] = splitAgentProps(props);
  const { variant = "secondary", size = "md", block, loading, icon, iconEnd, className, children, ...dom } = rest as ButtonOwnProps &
    ComponentPropsWithRef<"button"> & { href?: string };
  const cls = cx("av-btn", `av-btn--${variant}`, size !== "md" && `av-btn--${size}`, block && "av-btn--block", className);
  const inner = (
    <>
      {loading ? <span className="av-spinner" aria-hidden="true" /> : icon && <span aria-hidden="true">{icon}</span>}
      {children}
      {iconEnd && <span aria-hidden="true">{iconEnd}</span>}
    </>
  );
  const attrs = agentAttrs("button", agent, loading ? "loading" : undefined);
  if (typeof dom.href === "string") {
    const { ...a } = dom as unknown as ComponentPropsWithRef<"a">;
    return (
      <a {...a} {...attrs} className={cls} aria-busy={loading || undefined}>
        {inner}
      </a>
    );
  }
  const { type = "button", disabled, onClick, ...b } = dom as ComponentPropsWithRef<"button">;
  return (
    <button
      {...b}
      {...attrs}
      type={type}
      className={cls}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-loading={loading || undefined}
      onClick={(e) => {
        if (loading) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
    >
      {inner}
    </button>
  );
}

export type IconButtonProps = AgentProps &
  ComponentPropsWithRef<"button"> & {
    /** Required: the accessible name, since the button shows only an icon. */
    label: string;
    plain?: boolean;
  };

/** A square, icon-only button with a required accessible name. Its target is 44 x 44px. */
export function IconButton(props: IconButtonProps) {
  const [agent, { label, plain, className, children, type = "button", ...dom }] = splitAgentProps(props);
  return (
    <button
      {...dom}
      {...agentAttrs("icon-button", agent)}
      type={type}
      aria-label={label}
      title={dom.title ?? label}
      className={cx("av-icon-btn", plain && "av-icon-btn--plain", className)}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

export function ButtonGroup({ className, ...rest }: ComponentPropsWithRef<"div">) {
  return <div role="group" {...rest} data-av="button-group" className={cx("av-btn-group", className)} />;
}

export type SpinnerProps = ComponentPropsWithRef<"span"> & { size?: "md" | "lg"; label?: string };

/** A loading spinner with a status role. Pass `label` to change what screen readers hear. */
export function Spinner({ size = "md", label = "Loading", className, ...rest }: SpinnerProps) {
  return (
    <span role="status" data-av="spinner" {...rest} className={className}>
      <span className={cx("av-spinner", size === "lg" && "av-spinner--lg")} aria-hidden="true" />
      <span className="av-visually-hidden">{label}</span>
    </span>
  );
}

/** Simple stroke icons in the house style: 2px ink stroke, round joins. */
const ICON_PATHS = {
  close: "M6 6l12 12M18 6L6 18",
  check: "M4 12l5 5L20 6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  arrowLeft: "M19 12H5M11 6l-6 6 6 6",
  chevronDown: "M6 9l6 6 6-6",
  chevronRight: "M9 6l6 6-6 6",
  chevronLeft: "M15 6l-6 6 6 6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  menu: "M4 7h16M4 12h16M4 17h16",
  info: "M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  filter: "M4 5h16l-6 7.5V19l-4-2v-4.5L4 5z",
  sliders: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
} as const;
export type IconName = keyof typeof ICON_PATHS;

export function Icon({ name, label, className }: { name: IconName; label?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cx("av-icon", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}
