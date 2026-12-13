import { describe, expect, test } from "bun:test";
import { colors, darkColors, darkThemedColors, themedColors, themes } from "../src/tokens/tokens";

function lum(hex: string) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

describe("WCAG contrast of token pairs (4.5:1 text)", () => {
  const fills = ["surface", "sand", "accent", "marigold", "mint", "periwinkle", "blush", "white"] as const;
  for (const f of fills) test(`ink on ${f}`, () => expect(contrast(colors.ink, colors[f])).toBeGreaterThanOrEqual(4.5));
  for (const t of themes)
    for (const k of Object.keys(themedColors) as Array<keyof typeof themedColors>)
      test(`ink on ${k} (${t})`, () => expect(contrast(colors.ink, themedColors[k][t])).toBeGreaterThanOrEqual(4.5));
  test("on-indigo on indigo", () => expect(contrast(colors["on-indigo"], colors.indigo)).toBeGreaterThanOrEqual(4.5));
  test("on-indigo-muted on indigo", () => expect(contrast(colors["on-indigo-muted"], colors.indigo)).toBeGreaterThanOrEqual(4.5));
  test("paper on ink (dark button)", () => expect(contrast(themedColors.paper.washi, colors.ink)).toBeGreaterThanOrEqual(4.5));
  test("white on danger", () => expect(contrast(colors.white, colors.danger)).toBeGreaterThanOrEqual(4.5));
  test("danger text on blush and danger-tint", () => {
    expect(contrast(colors.danger, colors.blush)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colors.danger, colors["danger-tint"])).toBeGreaterThanOrEqual(4.5);
  });
  test("link-hover on paper", () => expect(contrast(colors["link-hover"], themedColors.paper.washi)).toBeGreaterThanOrEqual(4.5));
  test("placeholder text on white", () => expect(contrast("#5f5a50", colors.white)).toBeGreaterThanOrEqual(4.5));
  test("ink focus ring vs paper (3:1 non-text)", () => expect(contrast(colors.ink, themedColors.paper.sky)).toBeGreaterThanOrEqual(3));
});

describe("WCAG contrast in dark mode", () => {
  const ink = darkColors.ink;
  for (const t of themes)
    for (const k of Object.keys(darkThemedColors) as Array<keyof typeof darkThemedColors>)
      test(`ink on ${k} (${t}, dark)`, () => expect(contrast(ink, darkThemedColors[k][t])).toBeGreaterThanOrEqual(4.5));
  for (const f of ["surface", "sand", "field"] as const) test(`ink on ${f} (dark)`, () => expect(contrast(ink, darkColors[f])).toBeGreaterThanOrEqual(4.5));
  for (const f of ["accent", "marigold", "mint", "periwinkle", "blush"] as const)
    test(`on-fill on ${f} (both modes)`, () => expect(contrast(colors["on-fill"], colors[f])).toBeGreaterThanOrEqual(4.5));
  test("danger text on dark paper", () => {
    for (const t of themes) expect(contrast(darkColors.danger, darkThemedColors.paper[t])).toBeGreaterThanOrEqual(4.5);
  });
  test("on-danger on danger (dark)", () => expect(contrast(darkColors["on-danger"], darkColors.danger)).toBeGreaterThanOrEqual(4.5));
  test("ink on danger-tint (dark invalid input)", () => expect(contrast(ink, darkColors["danger-tint"])).toBeGreaterThanOrEqual(4.5));
  test("muted text on field, both modes", () => {
    expect(contrast(colors.muted, colors.field)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkColors.muted, darkColors.field)).toBeGreaterThanOrEqual(4.5);
  });
  test("link-hover on dark paper", () => {
    for (const t of themes) expect(contrast(darkColors["link-hover"], darkThemedColors.paper[t])).toBeGreaterThanOrEqual(4.5);
  });
  test("dark button: paper text on light ink", () => {
    for (const t of themes) expect(contrast(darkThemedColors.paper[t], ink)).toBeGreaterThanOrEqual(4.5);
  });
  test("ink lines vs dark paper (3:1 non-text)", () => {
    for (const t of themes) expect(contrast(ink, darkThemedColors.paper[t])).toBeGreaterThanOrEqual(3);
  });
});
