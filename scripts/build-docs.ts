// Builds the demo page into docs-dist/ (React, the package, three.js all bundled in).
import { cp, mkdir, rm } from "node:fs/promises";

const out = "docs-dist";
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const result = await Bun.build({
  entrypoints: ["docs/main.tsx"],
  outdir: out,
  target: "browser",
  format: "esm",
  minify: true,
  splitting: false,
  naming: "[name].js",
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
await cp("docs/index.html", `${out}/index.html`);
await cp("dist/styles.css", `${out}/styles.css`);
await cp("dist/fonts.css", `${out}/fonts.css`);
console.log("docs built:", result.outputs.map((o) => `${o.path.split(/[\\/]/).pop()} ${(o.size / 1024).toFixed(0)}KB`).join(", "));
