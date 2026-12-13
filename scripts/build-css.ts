// Generates dist/styles.css (tokens + base + components) and dist/tokens.json from src/tokens/tokens.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import tokens, { themes } from "../src/tokens/tokens";

const root = join(import.meta.dir, "..");
const out = join(root, "dist");
mkdirSync(out, { recursive: true });

const v = (name: string, value: string) => `  --av-${name}: ${value};`;
const lines: string[] = [];
lines.push(`@layer avirat.tokens, avirat.themes, avirat.base, avirat.components;`);
lines.push(`@layer avirat.tokens {`);
lines.push(`:root, .av-root {`);
for (const [k, val] of Object.entries(tokens.colors)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.fonts)) lines.push(v(`font-${k}`, val));
for (const [k, val] of Object.entries(tokens.space)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.radius)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.shadows)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.strokes)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.motion)) lines.push(v(k, val));
for (const [k, val] of Object.entries(tokens.zIndex)) lines.push(v(k, val));
for (const [k, s] of Object.entries(tokens.typeScale)) {
  lines.push(v(`text-${k}`, `${s.weight} ${s.size}/${s.lineHeight} var(--av-font-${s.family})`));
}
lines.push(`  color-scheme: light;`);
lines.push(`}`);
// Theme colours live on :root only, so a data-theme on <html> is never reset by .av-root.
lines.push(`:root {`);
for (const [k, val] of Object.entries(tokens.themedColors)) lines.push(v(k, val.washi));
lines.push(v("motif", tokens.motifColors.light.washi));
lines.push(`}`);
for (const t of themes) {
  lines.push(`[data-theme="${t}"] {`);
  for (const [k, val] of Object.entries(tokens.themedColors)) lines.push(v(k, val[t]));
  lines.push(v("motif", tokens.motifColors.light[t]));
  lines.push(`}`);
}
// Dark mode: [data-mode="dark"], or [data-mode="system"] when the device asks for dark.
const darkBlock = (sel: string) => {
  lines.push(`${sel} {`);
  for (const [k, val] of Object.entries(tokens.darkColors)) lines.push(v(k, val));
  lines.push(`  color-scheme: dark;`);
  lines.push(`}`);
  for (const t of themes) {
    lines.push(`${sel.split(",").map((s) => `${s.trim()}[data-theme="${t}"], [data-theme="${t}"] ${s.trim()}:not([data-theme])`).join(", ")} {`);
    for (const [k, val] of Object.entries(tokens.darkThemedColors)) lines.push(v(k, val[t]));
    lines.push(v("motif", tokens.motifColors.dark[t]));
    lines.push(`}`);
  }
};
lines.push(`[data-mode="light"] { color-scheme: light; }`);
darkBlock(`[data-mode="dark"]`);
lines.push(`@media (prefers-color-scheme: dark) {`);
darkBlock(`[data-mode="system"]`);
lines.push(`}`);
lines.push(`@media (max-width: 720px) { :root, .av-root { --av-shadow-xl: 5px 5px 0 var(--av-ink); } }`);
lines.push(`}`);

const fontsImport = `@import url("https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@600;700;800&family=Zen+Kaku+Gothic+New:wght@400;500;700;900&family=Noto+Serif+Devanagari:wght@600;700&display=swap");`;
const tokensCss = lines.join("\n") + "\n";
const base = readFileSync(join(root, "src/styles/base.css"), "utf8");
const comps = readFileSync(join(root, "src/styles/components.css"), "utf8");
const effects = readFileSync(join(root, "src/styles/effects.css"), "utf8");
const grid = readFileSync(join(root, "src/styles/grid.css"), "utf8");

writeFileSync(join(out, "tokens.css"), tokensCss);
writeFileSync(join(out, "fonts.css"), fontsImport + "\n");
// styles.css: everything except the font import, so apps can self-host fonts.
writeFileSync(join(out, "styles.css"), `/* @exactbee/avirat-ui — tokens, base and components */\n${tokensCss}\n${base}\n${comps}\n${effects}\n${grid}`);
writeFileSync(join(out, "tokens.json"), JSON.stringify(tokens, null, 2));
console.log("css: wrote dist/styles.css, tokens.css, fonts.css, tokens.json");
