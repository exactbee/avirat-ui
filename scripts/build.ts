// Builds the package: ESM JavaScript (Bun bundler), type declarations (tsc) and CSS.
// Works the same on macOS, Linux and Windows (cmd.exe or PowerShell), from any folder.
import { chmodSync, rmSync } from "node:fs";
import { join } from "node:path";
import { $ } from "bun";

// Bun picks the production JSX runtime from NODE_ENV when it starts, so run again with it set.
// (Setting it with `NODE_ENV=production bun ...` doesn't work in cmd.exe.)
if (process.env.NODE_ENV !== "production") {
  const again = Bun.spawnSync([process.execPath, import.meta.path], { env: { ...process.env, NODE_ENV: "production" }, stdio: ["inherit", "inherit", "inherit"] });
  process.exit(again.exitCode ?? 1);
}
process.chdir(join(import.meta.dir, ".."));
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
// Windows has no executable bit; npm makes the bin runnable there on install.
if (process.platform !== "win32") chmodSync("dist/mcp.js", 0o755);
console.log("mcp: dist/mcp.js");
