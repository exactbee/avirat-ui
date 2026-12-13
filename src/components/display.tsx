import { useState, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { usePrefersReducedMotion } from "../lib/hooks";

export type Fill = "surface" | "accent" | "marigold" | "mint" | "periwinkle" | "blush" | "dark";

/* ---------------- Badge / Tag ---------------- */

export type BadgeProps = AgentProps & ComponentPropsWithRef<"span"> & { tone?: Fill; label?: boolean };

/** A small flat label. `label` makes it the UPPERCASE section-badge style. */
export function Badge(props: BadgeProps) {
  const [agent, { tone = "surface", label, className, ...rest }] = splitAgentProps(props);
  return (
    <span
      {...rest}
      {...agentAttrs("badge", agent)}
      className={cx("av-badge", tone !== "surface" && `av-badge--${tone}`, label && "av-badge--label", className)}
    />
  );
}

export type TagProps = BadgeProps & { onRemove?: () => void; removeLabel?: string };

/** A badge the user can remove. The remove button has its own accessible name. */
export function Tag({ onRemove, removeLabel, children, ...rest }: TagProps) {
  return (
    <Badge {...rest} data-av="tag">
      {children}
      {onRemove && (
        <button type="button" className="av-badge__close" onClick={onRemove} aria-label={removeLabel ?? `Remove ${String(children)}`}>
          ×
        </button>
      )}
    </Badge>
  );
}

/** Wraps any element with a count bubble, like a notification count. */
export function BadgeCount({ count, max = 99, children, label }: { count: number; max?: number; children: ReactNode; label?: string }) {
  const shown = count > max ? `${max}+` : String(count);
  return (
    <span className="av-badge-count" data-av="badge-count">
      {children}
      {count > 0 && (
        <span className="av-badge-count__value" aria-label={label ?? `${count} new`}>
          {shown}
        </span>
      )}
    </span>
  );
}

/* ---------------- Card ---------------- */

export type CardProps = AgentProps &
  ComponentPropsWithRef<"article"> & {
    variant?: "default" | "dark" | "flat" | "hero";
    /** Lifts on hover. Use it only when the whole card is a link or button. */
    lift?: boolean;
    as?: "article" | "section" | "div";
  };

export function Card(props: CardProps) {
  const [agent, { variant = "default", lift, as: Tag = "article", className, ...rest }] = splitAgentProps(props);
  return (
    <Tag
      {...(rest as ComponentPropsWithRef<"div">)}
      {...agentAttrs("card", agent)}
      className={cx("av-card", variant !== "default" && `av-card--${variant}`, lift && "av-lift", className)}
    />
  );
}
export function CardBar({ tone = "accent", className, ...rest }: ComponentPropsWithRef<"div"> & { tone?: "accent" | "marigold" | "sand" }) {
  return <div {...rest} className={cx("av-card__bar", tone !== "accent" && `av-card__bar--${tone}`, className)} />;
}
export function CardBody({ className, ...rest }: ComponentPropsWithRef<"div">) {
  return <div {...rest} className={cx("av-card__body", className)} />;
}
export function CardTitle({ className, as: H = "h3", ...rest }: ComponentPropsWithRef<"h3"> & { as?: "h2" | "h3" | "h4" }) {
  return <H {...rest} className={cx("av-card__title", className)} />;
}
export function CardFooter({ className, ...rest }: ComponentPropsWithRef<"div">) {
  return <div {...rest} className={cx("av-card__footer", className)} />;
}

/* ---------------- Alert / Note ---------------- */

export type AlertTone = "warning" | "quiet" | "success" | "info" | "danger";
export type AlertProps = AgentProps &
  Omit<ComponentPropsWithRef<"div">, "title"> & {
    tone?: AlertTone;
    title?: ReactNode;
    icon?: ReactNode;
    /** Announce it to screen readers when it appears. Use for messages that arrive after page load. */
    live?: boolean;
    onDismiss?: () => void;
  };

const ALERT_ICON: Record<AlertTone, string> = { warning: "!", quiet: "i", success: "✓", info: "i", danger: "!" };

export function Alert(props: AlertProps) {
  const [agent, { tone = "warning", title, icon, live, onDismiss, className, children, ...rest }] = splitAgentProps(props);
  const role = live ? (tone === "danger" ? "alert" : "status") : undefined;
  return (
    <div
      {...rest}
      {...agentAttrs("alert", agent, tone)}
      role={role}
      className={cx("av-note", tone !== "warning" && `av-note--${tone}`, className)}
    >
      <span className="av-note__icon" aria-hidden="true">
        {icon ?? ALERT_ICON[tone]}
      </span>
      <div className="av-note__content">
        {title && <span className="av-note__title">{title}</span>}
        <div>{children}</div>
      </div>
      {onDismiss && (
        <button type="button" className="av-icon-btn av-icon-btn--plain av-note__close" aria-label="Dismiss" onClick={onDismiss}>
          ×
        </button>
      )}
    </div>
  );
}
/** Alias that matches the design system's name for this component. */
export const Note = Alert;

/* ---------------- Avatar ---------------- */

export type AvatarProps = ComponentPropsWithRef<"span"> & {
  name: string;
  src?: string;
  size?: number;
  square?: boolean;
  tone?: "mint" | "periwinkle" | "marigold" | "blush";
};

export function Avatar({ name, src, size = 44, square, tone = "mint", className, style, ...rest }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span
      {...rest}
      data-av="avatar"
      role="img"
      aria-label={name}
      className={cx("av-avatar", square && "av-avatar--square", className)}
      style={{ ["--av-avatar-size" as string]: `${size}px`, background: `var(--av-${tone})`, color: ["surface", "sand", "paper"].includes(tone) ? "var(--av-ink)" : "var(--av-on-fill)", ...style } as CSSProperties}
    >
      {src && !failed ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <span aria-hidden="true">{initials}</span>}
    </span>
  );
}
export function AvatarGroup({ className, ...rest }: ComponentPropsWithRef<"div">) {
  return <div {...rest} data-av="avatar-group" className={cx("av-avatar-group", className)} />;
}

/* ---------------- Separator / Kbd / Skeleton ---------------- */

export function Separator({ orientation = "horizontal", hairline, decorative = true, className, ...rest }: ComponentPropsWithRef<"div"> & {
  orientation?: "horizontal" | "vertical";
  hairline?: boolean;
  decorative?: boolean;
}) {
  return (
    <div
      {...rest}
      role={decorative ? "none" : "separator"}
      aria-orientation={decorative ? undefined : orientation}
      data-av="separator"
      className={cx("av-separator", orientation === "vertical" && "av-separator--vertical", hairline && "av-separator--hairline", className)}
    />
  );
}

export function Kbd({ className, ...rest }: ComponentPropsWithRef<"kbd">) {
  return <kbd {...rest} className={cx("av-kbd", className)} />;
}

export function Skeleton({ width = "100%", height = 16, className, style, ...rest }: ComponentPropsWithRef<"span"> & { width?: number | string; height?: number | string }) {
  return <span {...rest} aria-hidden="true" data-av="skeleton" className={cx("av-skeleton", className)} style={{ inlineSize: width, blockSize: height, ...style }} />;
}

/* ---------------- Progress ---------------- */

export type ProgressProps = AgentProps & {
  /** 0 to max. Leave out for an indeterminate bar. */
  value?: number;
  max?: number;
  label: string;
  showValue?: boolean;
  className?: string;
};

export function Progress(props: ProgressProps) {
  const [agent, { value, max = 100, label, showValue = true, className }] = splitAgentProps(props);
  const pct = value === undefined ? undefined : Math.round((Math.min(Math.max(value, 0), max) / max) * 100);
  return (
    <div className={cx("av-progress", className)} {...agentAttrs("progress", agent, pct === 100 ? "complete" : value === undefined ? "indeterminate" : "loading")}>
      <div className="av-progress__label">
        <span>{label}</span>
        {showValue && pct !== undefined && <span aria-hidden="true">{pct}%</span>}
      </div>
      <div
        className="av-progress__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={pct === undefined ? undefined : `${pct}%`}
      >
        <div className="av-progress__bar" data-indeterminate={pct === undefined || undefined} style={{ inlineSize: `${pct ?? 0}%` }} />
      </div>
    </div>
  );
}

export function ProgressRing({ value, max = 100, size = 64, label }: { value: number; max?: number; size?: number; label: string }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.min(Math.max(value / max, 0), 1);
  return (
    <div className="av-progress-ring" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} data-av="progress-ring">
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="var(--av-surface)" stroke="var(--av-ink)" strokeWidth={2} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--av-accent)" strokeWidth={6} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="av-progress-ring__value" aria-hidden="true">
        {Math.round(pct * 100)}%
      </span>
    </div>
  );
}

/* ---------------- Empty / Statistic / Descriptions ---------------- */

export function Empty({ title = "Nothing here yet", children, action, mark = "○" }: { title?: ReactNode; children?: ReactNode; action?: ReactNode; mark?: ReactNode }) {
  return (
    <div className="av-empty" data-av="empty">
      <span className="av-empty__mark" aria-hidden="true">
        {mark}
      </span>
      <strong>{title}</strong>
      {children && <div>{children}</div>}
      {action}
    </div>
  );
}

export function Statistic({ label, value, delta, trend }: { label: ReactNode; value: ReactNode; delta?: ReactNode; trend?: "up" | "down" }) {
  return (
    <div className="av-stat" data-av="statistic">
      <span className="av-eyebrow">{label}</span>
      <span className="av-stat__value">{value}</span>
      {delta && (
        <span className="av-stat__delta" data-trend={trend}>
          {trend && <span className="av-visually-hidden">{trend === "up" ? "Up " : "Down "}</span>}
          {delta}
        </span>
      )}
    </div>
  );
}

export function Descriptions({ items, className }: { items: Array<{ term: ReactNode; detail: ReactNode }>; className?: string }) {
  return (
    <dl className={cx("av-descriptions", className)} data-av="descriptions">
      {items.map((it, i) => (
        <div key={i} style={{ display: "contents" }}>
          <dt>{it.term}</dt>
          <dd>{it.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ---------------- Brand pieces ---------------- */

export function Highlight({ className, ...rest }: ComponentPropsWithRef<"mark">) {
  return <mark {...rest} className={cx("av-highlight", className)} style={{ color: "inherit", ...rest.style }} />;
}

export function SectionHeading({ numeral, label, title, as: H = "h2", id }: { numeral?: string; label?: ReactNode; title: ReactNode; as?: "h2" | "h3"; id?: string }) {
  return (
    <div className="av-section-head" data-av="section-heading">
      {numeral && (
        <span className="av-numeral" aria-hidden="true">
          {numeral}
        </span>
      )}
      <div className="av-section-head__text">
        {label && <Badge tone="accent" label>{label}</Badge>}
        <H id={id}>{title}</H>
      </div>
    </div>
  );
}

export function Seal({ className, label = "Avirat Labs" }: { className?: string; label?: string }) {
  return (
    <span className={cx("av-seal", className)} role="img" aria-label={label}>
      <span aria-hidden="true">अ</span>
    </span>
  );
}

export function SealStamp({ className }: { className?: string }) {
  return (
    <span className={cx("av-seal-stamp", className)} role="img" aria-label="अविरत, Avirat">
      {["अ", "वि", "र", "त"].map((g) => (
        <span key={g} aria-hidden="true">
          {g}
        </span>
      ))}
    </span>
  );
}

export function Logo({ href = "/", sub = "LABS", name = "Avirat" }: { href?: string; sub?: string; name?: string }) {
  return (
    <a className="av-logo" href={href} aria-label={`${name} ${sub.toLowerCase()}, home`} data-av="logo">
      <span className="av-seal" aria-hidden="true">
        अ
      </span>
      <span className="av-wordmark" aria-hidden="true">
        <span className="av-wordmark__name">{name}</span>
        <span className="av-wordmark__sub">{sub}</span>
      </span>
    </a>
  );
}

/** The tools strip. Pauses on hover and focus, and stops for reduced motion. The list is read once by screen readers. */
export function Marquee({ items, label = "Tools we work with" }: { items: string[]; label?: string }) {
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  return (
    <section className="av-marquee" aria-label={label} data-av="marquee" data-paused={paused || undefined}>
      <ul className="av-visually-hidden">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <div className="av-marquee__track" aria-hidden="true">
        {(reduced ? items : [...items, ...items]).map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
      {!reduced && (
        <button type="button" className="av-visually-hidden" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          Pause the moving strip
        </button>
      )}
    </section>
  );
}

/* ---------------- Steps / Flow / Timeline ---------------- */

export type StepStatus = "done" | "current" | "todo" | "error";
export function Steps({ items, orientation = "horizontal", label = "Progress" }: {
  items: Array<{ title: ReactNode; description?: ReactNode; status?: StepStatus }>;
  orientation?: "horizontal" | "vertical";
  label?: string;
}) {
  return (
    <ol className={cx("av-steps", orientation === "vertical" && "av-steps--vertical")} aria-label={label} data-av="steps">
      {items.map((s, i) => (
        <li key={i} className="av-steps__item" data-status={s.status ?? "todo"} aria-current={s.status === "current" ? "step" : undefined}>
          <span className="av-steps__num" aria-hidden="true">
            {s.status === "done" ? "✓" : i + 1}
          </span>
          <span className="av-steps__text">
            <span className="av-steps__title">{s.title}</span>
            {s.description && <span>{s.description}</span>}
            {s.status && s.status !== "todo" && <span className="av-visually-hidden">({s.status === "done" ? "completed" : s.status === "current" ? "current step" : "has a problem"})</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The design system's flow: Start → step → Done, arrows turn ↓ on phones. */
export function FlowSteps({ steps, label = "How it works" }: { steps: Array<{ title: ReactNode; caption?: ReactNode }>; label?: string }) {
  return (
    <ol className="av-flow" aria-label={label} data-av="flow-steps">
      {steps.map((s, i) => (
        <li key={i} style={{ display: "contents" }}>
          <div className={cx("av-flow__step", i === 0 && "av-flow__step--start", i === steps.length - 1 && "av-flow__step--end")}>
            {s.caption && <small>{s.caption}</small>}
            <span>{s.title}</span>
          </div>
          {i < steps.length - 1 && (
            <span className="av-flow__arrow" aria-hidden="true">
              →
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function Timeline({ items }: { items: Array<{ time: ReactNode; dateTime?: string; title: ReactNode; body?: ReactNode }> }) {
  return (
    <ol className="av-timeline" data-av="timeline">
      {items.map((it, i) => (
        <li key={i} className="av-timeline__item">
          <span className="av-timeline__dot" aria-hidden="true" />
          <time className="av-timeline__time" dateTime={it.dateTime}>
            {it.time}
          </time>
          <div style={{ fontWeight: 900 }}>{it.title}</div>
          {it.body && <div>{it.body}</div>}
        </li>
      ))}
    </ol>
  );
}
