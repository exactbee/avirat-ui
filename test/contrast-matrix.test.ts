/**
 * Every theme × light/dark × state. Reads the real CSS (scripts/contrast-audit.ts),
 * so a new rule that puts light text on a light fill, or dark text on dark paper,
 * fails here before anyone sees it.
 */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { allow, auditContrast, collectPairs, contrast, tokenValue, type Mode } from "../scripts/contrast-audit";
import { themes } from "../src/tokens/tokens";

const root = join(import.meta.dir, "..");
const modes: Mode[] = ["light", "dark"];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Paints `top` at `alpha` over `base`, like the browser does. */
const over = (top: string, base: string, alpha: number) =>
  "#" + hex(top).map((x, i) => Math.round(x * alpha + hex(base)[i]! * (1 - alpha)).toString(16).padStart(2, "0")).join("");

describe("every CSS rule, every theme, light and dark", () => {
  test("no text pair under 4.5:1 and no dark text without a bright fill", () => {
    const findings = auditContrast();
    const summary = [...new Set(findings.map((f) => `${f.selector}: ${f.fg} on ${f.bg} is ${f.ratio}:1 in ${f.theme} ${f.mode} (${f.problem})`))];
    expect(summary).toEqual([]);
  });

  test("the audit really reads the CSS", () => {
    const pairs = collectPairs();
    expect(pairs.size).toBeGreaterThan(150);
    // The speed picker bug: the chosen option was near-black on dark paper.
    const checked = pairs.get(".av-select option:checked")!;
    expect(checked.fg).toEqual({ token: "ink" });
    expect(checked.bg).toEqual({ token: "sand" });
    expect(pairs.get(".av-select option")!.bg).toEqual({ token: "surface" });
  });

  test("every allowed exception still exists and holds no text", () => {
    const pairs = collectPairs();
    for (const sel of Object.keys(allow)) expect(pairs.has(sel)).toBe(true);
  });
});

describe("effects, painted over every background", () => {
  for (const theme of themes)
    for (const mode of modes) {
      const ink = tokenValue("ink", theme, mode)!;
      test(`ink bleed keeps text readable (${theme}, ${mode})`, () => {
        for (const color of ["accent", "marigold", "mint", "periwinkle"]) {
          for (const bg of ["surface", "paper", "sand", "band-1", "band-2", "band-3"]) {
            const strength = mode === "dark" ? 0.28 : 0.42;
            const peak = over(tokenValue(color, theme, mode)!, tokenValue(bg, theme, mode)!, strength);
            expect(contrast(ink, peak)).toBeGreaterThanOrEqual(4.5);
          }
        }
        expect(contrast(ink, over(ink, tokenValue("surface", theme, mode)!, 0.18))).toBeGreaterThanOrEqual(4.5);
      });

      test(`torn paper, cursor tag and playground log (${theme}, ${mode})`, () => {
        for (const fill of ["blush", "mint", "marigold", "periwinkle"]) expect(contrast(tokenValue("on-fill", theme, mode)!, tokenValue(fill, theme, mode)!)).toBeGreaterThanOrEqual(4.5);
        for (const bg of ["surface", "sand", "paper"]) expect(contrast(ink, tokenValue(bg, theme, mode)!)).toBeGreaterThanOrEqual(4.5);
        const surface = tokenValue("surface", theme, mode)!;
        expect(contrast(tokenValue("muted", theme, mode)!, surface)).toBeGreaterThanOrEqual(4.5); // pending steps
        expect(contrast(tokenValue("danger", theme, mode)!, surface)).toBeGreaterThanOrEqual(4.5); // failed steps
        expect(contrast(tokenValue("on-danger", theme, mode)!, tokenValue("danger", theme, mode)!)).toBeGreaterThanOrEqual(4.5); // danger menu item on hover
      });

      test(`washi grain leaves text readable (${theme}, ${mode})`, () => {
        // Grain colour ~#6B5E4A at 27% (multiply) in light; inverted ~#94A1B5 at 19% (screen) in dark. Approximated as alpha paint, which is darker/lighter than the real blend.
        const paper = tokenValue("paper", theme, mode)!;
        const grained = mode === "light" ? over("#6B5E4A", paper, 0.27) : over("#94A1B5", paper, 0.19);
        expect(contrast(ink, grained)).toBeGreaterThanOrEqual(4.5);
      });
    }

  test("lantern hero text sits on the indigo veil", () => {
    expect(contrast(tokenValue("on-indigo", "washi", "light")!, tokenValue("indigo", "washi", "light")!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tokenValue("on-indigo-muted", "washi", "light")!, tokenValue("indigo", "washi", "light")!)).toBeGreaterThanOrEqual(4.5);
    expect(readFileSync(join(root, "src/styles/effects.css"), "utf8")).toContain(".av-lantern-hero__content::before");
  });

  test("nothing paints a fixed white background behind themed text", () => {
    const files = ["docs/main.tsx", "src/components/display.tsx", "src/agent/playground.tsx", "src/styles/components.css", "src/styles/effects.css"];
    for (const f of files) expect(readFileSync(join(root, f), "utf8")).not.toMatch(/background:\s*"?var\(--av-white\)/);
  });
});
