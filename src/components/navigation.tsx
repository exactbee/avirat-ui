import { createContext, useContext, useEffect, useId, useMemo, useState, type ComponentPropsWithRef, type ReactNode } from "react";
import { cx } from "../lib/cx";
import { agentAttrs, splitAgentProps, type AgentProps } from "../lib/agent";
import { seasonFor, themes, type ColorMode, type ThemeName } from "../tokens/tokens";
import { usePrefersReducedMotion } from "../lib/hooks";
import type { CustomTheme } from "../theme/create-theme";
import { Segmented } from "./forms";

/* ---------------- Root + theme + colour mode ---------------- */

/** A built-in theme, "season" (picks sakura, summer, autumn or snow from today's date), or a custom theme's name. */
export type ThemeId = ThemeName | "season" | (string & {});

/** "system" follows the device's reduced-motion setting; "reduce" turns motion off for the whole app. */
export type MotionPreference = "system" | "reduce";

export interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
  /** What the person chose: light, dark or system. */
  mode: ColorMode;
  setMode: (m: ColorMode) => void;
  /** What is showing now, after "system" is resolved. */
  resolvedMode: "light" | "dark";
  /** The theme that is showing, after "season" is resolved to a seasonal theme. */
  resolvedTheme: string;
  motion: MotionPreference;
  setMotion: (m: MotionPreference) => void;
  /** True when motion should be calm and minimal: the device asks for it, or motion is "reduce". */
  reducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
export const useTheme = () => {
  const c = useContext(ThemeContext);
  if (!c) throw new Error("useTheme must be used inside <AviratRoot>");
  return c;
};
/** Like useTheme, but returns null outside an AviratRoot instead of throwing. */
export const useOptionalTheme = () => useContext(ThemeContext);

/** True when animations should be minimal: the device asks for reduced motion, or AviratRoot has motion="reduce". */
export function useReducedMotion(): boolean {
  const os = usePrefersReducedMotion();
  const ctx = useContext(ThemeContext);
  return os || ctx?.motion === "reduce";
}

function useSystemDark() {
  const query = "(prefers-color-scheme: dark)";
  const [dark, setDark] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setDark(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return dark;
}

function readStored(key: string | undefined): ColorMode | undefined {
  if (!key || typeof localStorage === "undefined") return undefined;
  try {
    const v = localStorage.getItem(key);
    return v === "light" || v === "dark" || v === "system" ? v : undefined;
  } catch {
    return undefined;
  }
}

export type AviratRootProps = ComponentPropsWithRef<"div"> & {
  /** washi, pastel, sky, or the name of a theme made with createTheme. */
  theme?: ThemeId;
  /** light, dark, or system (follows the device). Default: system. */
  mode?: ColorMode;
  /** Remember the person's light/dark choice in localStorage under this key. */
  storageKey?: string;
  /** Themes made with createTheme. Their CSS is added to the page for you. */
  themes?: CustomTheme[];
  /** With theme="season": which hemisphere's seasons to follow. Default: north. */
  hemisphere?: "north" | "south";
  /** "reduce" turns animations off for the whole app, whatever the device says. Default: system. */
  motion?: MotionPreference;
  /** Puts the theme and mode on <html> so the page background and top-layer UI match. */
  applyToDocument?: boolean;
  /** Paint the graph-paper grid behind the content. */
  gridPaper?: boolean;
};

/** Wrap your app once. Sets fonts, colours, the theme and light or dark mode. */
export function AviratRoot({
  theme: initialTheme = "washi",
  mode: initialMode = "system",
  storageKey,
  themes: customThemes,
  hemisphere = "north",
  motion: initialMotion = "system",
  applyToDocument = true,
  gridPaper = true,
  className,
  children,
  ...rest
}: AviratRootProps) {
  const [theme, setTheme] = useState<ThemeId>(initialTheme);
  const [mode, setModeState] = useState<ColorMode>(() => readStored(storageKey) ?? initialMode);
  const systemDark = useSystemDark();
  useEffect(() => setTheme(initialTheme), [initialTheme]);
  useEffect(() => setModeState(readStored(storageKey) ?? initialMode), [initialMode, storageKey]);
  const setMode = (m: ColorMode) => {
    setModeState(m);
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, m);
      } catch {
        /* storage can be blocked */
      }
    }
  };
  const resolvedMode = mode === "system" ? (systemDark ? "dark" : "light") : mode;
  const resolvedTheme = theme === "season" ? seasonFor(new Date(), hemisphere) : theme;
  const [motion, setMotion] = useState<MotionPreference>(initialMotion);
  useEffect(() => setMotion(initialMotion), [initialMotion]);
  const osReduced = usePrefersReducedMotion();
  const reducedMotion = osReduced || motion === "reduce";
  useEffect(() => {
    if (!applyToDocument || typeof document === "undefined") return;
    const html = document.documentElement;
    html.dataset.theme = resolvedTheme;
    html.dataset.mode = mode;
    html.dataset.motion = motion;
  }, [resolvedTheme, mode, motion, applyToDocument]);
  const css = useMemo(() => customThemes?.map((t) => t.css).join("\n"), [customThemes]);
  return (
    <ThemeContext.Provider value={{ theme, setTheme, mode, setMode, resolvedMode, resolvedTheme, motion, setMotion, reducedMotion }}>
      <div
        {...rest}
        data-theme={resolvedTheme}
        data-theme-choice={theme === resolvedTheme ? undefined : theme}
        data-mode={mode}
        data-resolved-mode={resolvedMode}
        data-motion={motion}
        data-av="root"
        className={cx("av-root", gridPaper && "av-grid-paper", className)}
      >
        {css && <style data-av="custom-themes">{css}</style>}
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

/** A Light / Dark / System switch wired to the nearest AviratRoot. */
export function ModeToggle(props: AgentProps & { label?: string; showSystem?: boolean }) {
  const [agent, { label = "Colour mode", showSystem = true }] = splitAgentProps(props);
  const { mode, setMode } = useTheme();
  const name = `av-color-mode-${useId()}`;
  const options = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    ...(showSystem ? [{ value: "system", label: "System" }] : []),
  ];
  return (
    <Segmented
      name={name}
      label={label}
      options={options}
      value={mode}
      onValueChange={(v) => setMode(v as ColorMode)}
      agentId={agent.agentId ?? "color-mode"}
      agentDescription={agent.agentDescription ?? "Switches between light, dark and system colour mode"}
    />
  );
}

/** A theme picker wired to the nearest AviratRoot. Pass your own theme names to include custom themes. */
export function ThemePicker(props: AgentProps & { label?: string; options?: Array<{ value: string; label: ReactNode }> }) {
  const [agent, { label = "Theme", options = themes.map((t) => ({ value: t, label: t[0]!.toUpperCase() + t.slice(1) })) }] = splitAgentProps(props);
  const { theme, setTheme } = useTheme();
  const name = `av-theme-${useId()}`;
  return (
    <Segmented
      name={name}
      label={label}
      options={options}
      value={theme}
      onValueChange={setTheme}
      agentId={agent.agentId ?? "theme-picker"}
      agentDescription={agent.agentDescription ?? "Switches the page theme"}
    />
  );
}
export const availableThemes = themes;

/** Picks a seasonal theme, or "Today" to follow the date. Wired to the nearest AviratRoot. */
export function SeasonPicker(props: AgentProps & { label?: string; hemisphere?: "north" | "south" }) {
  const [agent, { label = "Season", hemisphere = "north" }] = splitAgentProps(props);
  const today = seasonFor(new Date(), hemisphere);
  return (
    <ThemePicker
      label={label}
      options={[
        { value: "season", label: `Today (${today[0]!.toUpperCase()}${today.slice(1)})` },
        { value: "sakura", label: "Sakura" },
        { value: "summer", label: "Summer" },
        { value: "autumn", label: "Autumn" },
        { value: "snow", label: "Snow" },
      ]}
      agentId={agent.agentId ?? "season-picker"}
      agentDescription={agent.agentDescription ?? "Switches to a seasonal theme, or to the one for today's date"}
    />
  );
}

/** Lets people turn animations down for this app, on top of their device setting. */
export function MotionToggle(props: AgentProps & { label?: string }) {
  const [agent, { label = "Motion" }] = splitAgentProps(props);
  const { motion, setMotion } = useTheme();
  const name = `av-motion-${useId()}`;
  return (
    <Segmented
      name={name}
      label={label}
      options={[
        { value: "system", label: "Calm" },
        { value: "reduce", label: "Off" },
      ]}
      value={motion}
      onValueChange={(v) => setMotion(v as MotionPreference)}
      agentId={agent.agentId ?? "motion-toggle"}
      agentDescription={agent.agentDescription ?? "Turns calm animations on, or off for the whole app"}
    />
  );
}

/* ---------------- Layout helpers ---------------- */

export function Container({ className, ...rest }: ComponentPropsWithRef<"div">) {
  return <div {...rest} className={cx("av-container", className)} />;
}

export function Band({ tone = 1, grid = true, className, ...rest }: ComponentPropsWithRef<"section"> & { tone?: 1 | 2 | 3 | "indigo" | "accent"; grid?: boolean }) {
  return <section {...rest} data-av="band" className={cx("av-band", `av-band--${tone}`, grid && tone !== "indigo" && "av-grid-paper", className)} />;
}

export function SkipLink({ href = "#main", children = "Skip to content" }: { href?: string; children?: ReactNode }) {
  return (
    <a className="av-btn av-btn--dark av-skip-link" href={href}>
      {children}
    </a>
  );
}

/* ---------------- Navigation ---------------- */

export type NavItem = { label: ReactNode; href: string; current?: boolean };

export function Nav(props: AgentProps & { items: NavItem[]; label?: string; className?: string }) {
  const [agent, { items, label = "Main", className }] = splitAgentProps(props);
  return (
    <nav aria-label={label} className={cx("av-nav", className)} {...agentAttrs("nav", agent)}>
      {items.map((it) => (
        <a key={it.href} href={it.href} aria-current={it.current ? "page" : undefined}>
          {it.label}
        </a>
      ))}
    </nav>
  );
}

export function Breadcrumb({ items, label = "Breadcrumb" }: { items: Array<{ label: ReactNode; href?: string }>; label?: string }) {
  return (
    <nav aria-label={label} className="av-breadcrumb" data-av="breadcrumb">
      <ol>
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i}>
              {last || !it.href ? <span aria-current={last ? "page" : undefined}>{it.label}</span> : <a href={it.href}>{it.label}</a>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Page numbers with gaps, e.g. 1 … 4 5 6 … 20. */
export function pageRange(page: number, total: number, siblings = 1): Array<number | "gap"> {
  const out: Array<number | "gap"> = [];
  const start = Math.max(2, page - siblings);
  const end = Math.min(total - 1, page + siblings);
  out.push(1);
  if (start > 2) out.push("gap");
  for (let i = start; i <= end; i++) out.push(i);
  if (end < total - 1) out.push("gap");
  if (total > 1) out.push(total);
  return out;
}

export function Pagination(props: AgentProps & {
  page: number;
  totalPages: number;
  onPageChange?: (p: number) => void;
  /** Render links instead of buttons. */
  hrefFor?: (p: number) => string;
  label?: string;
}) {
  const [agent, { page, totalPages, onPageChange, hrefFor, label = "Pages" }] = splitAgentProps(props);
  const go = (p: number) => onPageChange?.(Math.min(totalPages, Math.max(1, p)));
  const item = (p: number, children: ReactNode, aria?: string) => {
    const current = p === page;
    const disabled = p < 1 || p > totalPages;
    if (hrefFor && !disabled)
      return (
        <a className="av-pagination__item" href={hrefFor(p)} aria-current={current ? "page" : undefined} aria-label={aria}>
          {children}
        </a>
      );
    return (
      <button type="button" className="av-pagination__item" aria-current={current ? "page" : undefined} aria-label={aria} disabled={disabled} onClick={() => go(p)}>
        {children}
      </button>
    );
  };
  return (
    <nav aria-label={label} className="av-pagination" {...agentAttrs("pagination", agent, String(page))}>
      <ul>
        <li>
          {item(page - 1, "←", "Previous page")}
        </li>
        {pageRange(page, totalPages).map((p, i) => (
          <li key={i}>
            {p === "gap" ? (
              <span className="av-pagination__gap" aria-hidden="true">
                …
              </span>
            ) : (
              item(p, p, `Page ${p}`)
            )}
          </li>
        ))}
        <li>
          {item(page + 1, "→", "Next page")}
        </li>
      </ul>
    </nav>
  );
}

/* ---------------- Page chrome ---------------- */

export function UtilityBar({ start, end }: { start: ReactNode; end?: ReactNode }) {
  return (
    <div className="av-utility-bar" data-av="utility-bar">
      <div className="av-container av-utility-bar__inner">
        <span>{start}</span>
        {end && <span className="av-utility-bar__end">{end}</span>}
      </div>
    </div>
  );
}

export function Header({ logo, nav, cta, menuLabel = "Menu" }: { logo: ReactNode; nav?: ReactNode; cta?: ReactNode; menuLabel?: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <header className="av-header av-grid-paper" data-av="header" data-state={open ? "open" : "closed"}>
      <div className="av-container av-header__inner">
        {logo}
        {nav && (
          <button
            type="button"
            className="av-btn av-btn--sm av-header__menu-btn"
            aria-expanded={open}
            aria-controls={panelId}
            data-av="header-menu-button"
            data-testid="header-menu-button"
            onClick={() => setOpen((o) => !o)}
          >
            {menuLabel}
            <span aria-hidden="true">{open ? "×" : "≡"}</span>
          </button>
        )}
        {nav && (
          <div id={panelId} className="av-header__nav" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
            {nav}
          </div>
        )}
        {cta && <div className="av-header__cta">{cta}</div>}
      </div>
    </header>
  );
}

export function Footer({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <footer className={cx("av-footer", className)} data-av="footer">
      <div className="av-container">{children}</div>
    </footer>
  );
}
