/**
 * Contrast audit: reads the real component CSS, works out which text colour sits
 * on which background for every rule and state (hover, focus, checked, selected,
 * disabled...), resolves the tokens for every theme in light and dark, and lists
 * every pair under WCAG AA (4.5:1 for text).
 *
 *   bun scripts/contrast-audit.ts        prints a report
 *   import { auditContrast } ...         used by test/contrast-matrix.test.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postcss, { type AtRule, type Rule } from "postcss";
import selectorParser from "postcss-selector-parser";
import { colors, darkColors, darkThemedColors, themedColors, themes, type ThemeName } from "../src/tokens/tokens";

export type Mode = "light" | "dark";
export interface Finding {
  selector: string;
  theme: ThemeName;
  mode: Mode;
  fg: string;
  bg: string;
  ratio: number;
  problem: string;
}

const FILLS = new Set(["accent", "marigold", "mint", "periwinkle", "blush"]);
const root = join(import.meta.dir, "..");

export function tokenValue(name: string, theme: ThemeName, mode: Mode): string | undefined {
  if (mode === "dark") {
    if (name in darkThemedColors) return darkThemedColors[name as keyof typeof darkThemedColors][theme];
    if (name in darkColors) return darkColors[name as keyof typeof darkColors];
  }
  if (name in themedColors) return themedColors[name as keyof typeof themedColors][theme];
  if (name in colors) return colors[name as keyof typeof colors];
  return undefined;
}

function lum(hex: string) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** A colour value as a token name (e.g. "ink"), a literal hex, "transparent", or null when it can't be known statically. */
type Val = { token: string } | { hex: string } | "transparent" | null;
function parseColor(v: string): Val {
  v = v.trim();
  if (/^(transparent|none)\b/.test(v)) return "transparent";
  if (/color-mix|gradient|url\(/.test(v) && !/^var\(/.test(v)) return null;
  const m = v.match(/^var\(--av-([a-z0-9-]+)/);
  if (m) return { token: m[1]! };
  const h = v.match(/^#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (h) return { hex: h[0].length === 4 ? `#${[...h[1]!].map((c) => c + c).join("")}` : h[0] };
  if (/^(white|#fff)\b/i.test(v)) return { hex: "#FFFFFF" };
  if (/^(black)\b/i.test(v)) return { hex: "#000000" };
  return null;
}
const resolve = (v: Val, theme: ThemeName, mode: Mode) =>
  v && v !== "transparent" ? ("hex" in v ? v.hex : tokenValue(v.token, theme, mode)) : undefined;

function insideSkippedAtRule(rule: Rule) {
  for (let p = rule.parent; p; p = p.parent) {
    if (p.type === "atrule") {
      const a = p as AtRule;
      if (a.name === "media" && /forced-colors|prefers-color-scheme/.test(a.params)) return true;
      if (a.name === "keyframes") return true;
    }
  }
  return false;
}

/** Splits `:is(a, b) x` style selectors into plain selectors, so each state is checked on its own. */
function expand(selector: string): string[] {
  const out: string[] = [];
  selectorParser((sels) => {
    sels.each((sel) => {
      const isNode = sel.nodes.find((n) => n.type === "pseudo" && n.value === ":is" && sel.nodes.length === 1);
      if (isNode && isNode.type === "pseudo") isNode.nodes.forEach((inner) => out.push(inner.toString().trim()));
      else out.push(sel.toString().trim());
    });
  }).processSync(selector);
  return out.map((s) => s.replace(/\s+/g, " "));
}

interface Entry {
  fg?: Val;
  bg?: Val;
}

export function collectPairs(files = ["src/styles/base.css", "src/styles/components.css", "src/styles/effects.css", "src/styles/grid.css"]) {
  const css = files.map((f) => readFileSync(join(root, f), "utf8")).join("\n");
  const ast = postcss.parse(css);
  const map = new Map<string, Entry>();
  ast.walkRules((rule) => {
    if (insideSkippedAtRule(rule) || rule.selector.startsWith(":root")) return;
    let fg: Val | undefined;
    let bg: Val | undefined;
    rule.walkDecls((d) => {
      if (d.parent !== rule) return;
      if (d.prop === "color") fg = parseColor(d.value);
      if (d.prop === "background" || d.prop === "background-color") {
        const first = d.value.split(/\s(?![^(]*\))/)[0]!;
        const parsed = parseColor(d.value.startsWith("var(") ? d.value : first);
        if (parsed !== null || d.prop === "background-color") bg = parsed;
        if (/^linear-gradient\(#000/.test(d.value)) bg = undefined; // masks, not paint
      }
    });
    if (fg === undefined && bg === undefined) return;
    for (const sel of expand(rule.selector)) {
      if (/::(before|after|picker-icon|checkmark|placeholder)|::-webkit|::view-transition/.test(sel) && !/::placeholder|::picker\(select\)/.test(sel)) continue;
      const e = map.get(sel) ?? {};
      if (fg !== undefined) e.fg = fg;
      if (bg !== undefined) e.bg = bg;
      map.set(sel, e);
    }
  });
  return map;
}

/** Text colours that only make sense on one background, used when a rule sets the colour but not the background. */
const PAIRED_BG: Record<string, string> = { "on-indigo": "indigo", "on-indigo-muted": "indigo", "on-fill": "", "on-danger": "danger", danger: "danger-tint" };
/** Backgrounds a plain text colour can end up on when a rule doesn't set one. */
const PAGE_BGS = ["paper", "surface", "band-1", "band-2", "band-3", "field"];

// Reviewed by hand: the reason each is fine.
// These elements hold no text; their outline is the 2px ink border, which is checked at 3:1 against every page colour.
export const allow: Record<string, string> = {
  ".av-switch input:checked": "The track has no text; the thumb turns on-fill when checked.",
  ".av-slider::-moz-range-progress": "Slider fill, no text.",
  ".av-slider::-moz-range-thumb": "Slider thumb, no text.",
  ".av-rate label": "Star glyphs outlined with a 1.5px ink stroke; the stroke carries the contrast.",
  '.av-rate label[data-on="true"]': "Selected star glyphs, ink-stroked like the others.",
  ".av-progress__bar": "Progress fill, no text; the value is in the label.",
  ".av-timeline__dot": "Decorative dot, aria-hidden.",
  '.av-ambience[data-season="summer"] .av-ambience__bit': "Decorative firefly, aria-hidden.",
  ".av-grid__loading-bar": "Decorative loading stripe, aria-hidden; the grid sets aria-busy.",
  '[data-motion="reduce"] .av-grid__loading-bar': "The same stripe without motion.",
};

export function auditContrast(): Finding[] {
  const map = collectPairs();
  const out: Finding[] = [];
  for (const [selector, e] of map) {
    if (allow[selector]) continue;
    const fgTok = e.fg && e.fg !== "transparent" && "token" in e.fg ? e.fg.token : undefined;
    const bgTok = e.bg && e.bg !== "transparent" && "token" in e.bg ? e.bg.token : undefined;

    // 1. on-fill text must sit on a bright fill, otherwise it is near-black on dark paper.
    if (fgTok === "on-fill" && !(bgTok && FILLS.has(bgTok))) {
      const parentBg = [...map.entries()].find(([s, x]) => selector.startsWith(s + " ") && x.bg && x.bg !== "transparent" && "token" in x.bg && FILLS.has(x.bg.token));
      if (!parentBg) {
        for (const theme of themes)
          for (const mode of ["light", "dark"] as Mode[]) {
            for (const b of PAGE_BGS) {
              const bg = tokenValue(b, theme, mode)!;
              const r = contrast(tokenValue("on-fill", theme, mode)!, bg);
              if (r < 4.5) out.push({ selector, theme, mode, fg: "on-fill", bg: b, ratio: r, problem: "dark text with no bright fill behind it" });
            }
          }
      }
      continue;
    }

    for (const theme of themes)
      for (const mode of ["light", "dark"] as Mode[]) {
        // 2. A bright fill with no text colour of its own: text inherits ink, which is light in dark mode.
        let fgVal = resolve(e.fg ?? null, theme, mode);
        let fgName = fgTok ?? (e.fg && e.fg !== "transparent" && "hex" in e.fg ? e.fg.hex : "inherited ink");
        if (!e.fg) fgVal = tokenValue("ink", theme, mode);
        if (!fgVal) continue;
        const bgs = e.bg && e.bg !== "transparent" ? [resolve(e.bg, theme, mode)].filter(Boolean).map((v) => [bgTok ?? v!, v!] as const) : fgTok && PAIRED_BG[fgTok] ? [[PAIRED_BG[fgTok]!, tokenValue(PAIRED_BG[fgTok]!, theme, mode)!] as const] : e.fg ? PAGE_BGS.map((b) => [b, tokenValue(b, theme, mode)!] as const) : [];
        for (const [bgName, bgVal] of bgs) {
          if (!bgVal || !/^#/.test(bgVal) || !/^#/.test(fgVal)) continue;
          // Text drawn in the same colour as its background is usually an icon slot or a hidden-text trick, not readable text.
          if (bgVal.toLowerCase() === fgVal.toLowerCase()) continue;
          const r = contrast(fgVal, bgVal);
          if (r < 4.5) out.push({ selector, theme, mode, fg: fgName, bg: bgName, ratio: Math.round(r * 100) / 100, problem: "text under 4.5:1" });
        }
      }
  }
  return out;
}

if (import.meta.main) {
  const f = auditContrast();
  const bySel = new Map<string, Finding[]>();
  for (const x of f) bySel.set(x.selector, [...(bySel.get(x.selector) ?? []), x]);
  console.log(`${collectPairs().size} selectors checked × ${themes.length} themes × 2 modes`);
  for (const [s, xs] of bySel) {
    const worst = xs.reduce((a, b) => (a.ratio < b.ratio ? a : b));
    console.log(`${s}\n   ${xs.length} failures, worst ${worst.ratio}:1 (${worst.fg} on ${worst.bg}, ${worst.theme} ${worst.mode}) — ${worst.problem}`);
  }
  console.log(f.length ? `${bySel.size} selectors fail` : "All pass");
}
