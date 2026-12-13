import { GlobalRegistrator } from "@happy-dom/global-registrator";
GlobalRegistrator.register({ url: "https://localhost/" });

// Some tests read the built files in dist/. A fresh clone has none, so build once here,
// before any test runs and outside any test's time limit.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
const root = join(import.meta.dir, "..");
if (!existsSync(join(root, "dist", "manifest.json")) || !existsSync(join(root, "dist", "styles.css")) || !existsSync(join(root, "dist", "mcp.js"))) {
  console.log("Building dist/ for the tests…");
  const built = spawnSync(process.execPath, [join(root, "scripts", "build.ts")], { cwd: root, stdio: "inherit" });
  if (built.status !== 0) throw new Error("The build failed, so the tests that read dist/ can't run. Run `bun run build` to see why.");
}
