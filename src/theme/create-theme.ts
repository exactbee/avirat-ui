import type { CSSProperties } from "react";
import { colors, darkColors, darkThemedColors, themedColors, type ThemeName } from "../tokens/tokens";

/** Every colour token a theme can set, by name without the `--av-` prefix. */
export type ColorTokenName = keyof typeof colors | keyof typeof themedColors;
export type ThemeColors = Partial<Record<ColorTokenName, string>>;
/** Any token: colours plus spacing, radius, shadows, fonts, motion ("radius-base", "font-display", ...). */
export type TokenOverrides = Partial<Record<ColorTokenName, string>> & Record<string, string | undefined>;

export interface ThemeDefinition {
  /** Start from one of the built-in themes. Defaults to "washi". */
  extends?: ThemeName;
  /** Colours in light mode. */
  light?: ThemeColors;
  /** Colours in dark mode. Anything left out uses the built-in dark value. */
  dark?: ThemeColors;
  /** Non-colour tokens that apply in both modes, such as "radius-base" or "font-display". */
  tokens?: Record<string, string>;
}

export interface CustomTheme {
  name: string;
  /** Ready-to-use CSS. AviratRoot injects it for you; you can also put it in your own stylesheet. */
  css: string;
  definition: ThemeDefinition;
}

const safeName = /^[a-z][a-z0-9-]*$/;
const safeValue = (v: string) => !/[;{}<>]/.test(v);

function block(selector: string, vars: Record<string, string | undefined>, scheme?: "light" | "dark") {
  const body = Object.entries(vars)
    .filter((e): e is [string, string] => typeof e[1] === "string" && safeName.test(e[0]) && safeValue(e[1]))
    .map(([k, v]) => `  --av-${k}: ${v};`);
  if (scheme) body.push(`  color-scheme: ${scheme};`);
  return `${selector} {\n${body.join("\n")}\n}`;
}

/**
 * Create a named theme. Use it with `<AviratRoot theme={myTheme.name} themes={[myTheme]}>`,
 * or copy `myTheme.css` into your own stylesheet.
 *
 * ```ts
 * const forest = createTheme("forest", {
 *   light: { paper: "#EEF4EC", accent: "#2F7D4F" },
 *   dark: { paper: "#0E1510" },
 *   tokens: { "radius-base": "8px" },
 * });
 * ```
 */
export function createTheme(name: string, def: ThemeDefinition = {}): CustomTheme {
  if (!safeName.test(name)) throw new Error(`Theme names use lower-case letters, digits and hyphens: "${name}"`);
  const base = def.extends ?? "washi";
  const pick = (src: Record<string, Record<ThemeName, string>>) => Object.fromEntries(Object.entries(src).map(([k, v]) => [k, v[base]]));
  const light = { ...pick(themedColors), ...def.light };
  const dark = { ...pick(darkThemedColors), ...darkColors, ...def.dark };
  const t = `[data-theme="${name}"]`;
  const css = [
    `@layer avirat.themes {`,
    block(t, def.tokens ?? {}),
    block(`${t}:is([data-mode="light"], :not([data-mode]))`, light, "light"),
    `@media (prefers-color-scheme: light) {\n${block(`${t}[data-mode="system"]`, light, "light")}\n}`,
    block(`${t}[data-mode="dark"]`, dark, "dark"),
    `@media (prefers-color-scheme: dark) {\n${block(`${t}[data-mode="system"]`, dark, "dark")}\n}`,
    `}`,
  ].join("\n");
  return { name, css, definition: def };
}

/**
 * Inline overrides for one part of the page: `<Card style={tokenVars({ accent: "#2F7D4F" })}>`.
 * Inline values win in both light and dark mode, so prefer createTheme for colours that should change with the mode.
 */
export function tokenVars(overrides: TokenOverrides): CSSProperties {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(overrides)) if (typeof v === "string" && safeName.test(k) && safeValue(v)) out[`--av-${k}`] = v;
  return out as CSSProperties;
}
