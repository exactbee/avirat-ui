// Builds the package: ESM JavaScript (Bun bundler), type declarations (tsc) and CSS.
import { rmSync } from "node:fs";
import { $ } from "bun";

rmSync("dist", { recursive: true, force: true });

const result = await Bun.build({
  entrypoints: ["src/index.ts", "src/three/index.tsx", "src/tokens/index.ts", "src/agent/index.tsx", "src/testing/index.ts", "src/table/index.tsx"],
  outdir: "dist",
  root: "src",
  target: "browser",
  format: "esm",
  splitting: true,
  minify: false,
  sourcemap: "linked",
  external: ["react", "react-dom", "react/jsx-runtime", "three", "three/*", "@react-three/fiber", "use-webmcp-tool", "@tanstack/react-table", "@tanstack/react-virtual"],
  // Components use hooks, so mark them as client components for React Server Components.
  banner: '"use client";',
  naming: { entry: "[dir]/[name].js", chunk: "chunks/[name]-[hash].js" },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}
console.log(`js: ${result.outputs.length} files`);

await $`bunx tsc -p tsconfig.json`;
console.log("types: done");
await $`bun scripts/build-css.ts`;
await $`bun scripts/build-manifest.ts`;

// The MCP server runs in Node or Bun, outside the browser bundle.
const mcp = await Bun.build({
  entrypoints: ["src/mcp/server.ts"],
  outdir: "dist",
  target: "node",
  format: "esm",
  naming: "mcp.js",
  banner: "#!/usr/bin/env node",
});
if (!mcp.success) {
  for (const log of mcp.logs) console.error(log);
  process.exit(1);
}
await $`chmod +x dist/mcp.js`;
console.log("mcp: dist/mcp.js");
