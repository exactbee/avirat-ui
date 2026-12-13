import { defineConfig, devices } from "@playwright/test";

// Runs the demo page (docs-dist) at 360, 412, 768, 1024, 1280 and 1440 pixels wide, in light and dark mode.
// First time: bunx playwright install chromium
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: "http://localhost:4173" },
  webServer: { command: "bun run docs && bunx serve docs-dist -l 4173", url: "http://localhost:4173", reuseExistingServer: true, timeout: 180_000 },
  projects: [
    { name: "small-phone", use: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "tablet", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "laptop", use: { viewport: { width: 1024, height: 768 } } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "wide", use: { viewport: { width: 1440, height: 900 } } },
    { name: "desktop-dark", use: { viewport: { width: 1280, height: 800 }, colorScheme: "dark" } },
  ],
});
