import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { av, checkLayout, setMotion } from "../src/testing";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-av='root']")).toBeVisible();
});

test("nothing overflows and targets are big enough", async ({ page }) => {
  expect(await checkLayout(page)).toEqual([]);
});

test("no WCAG 2.2 AA violations, contrast included", async ({ page }) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude("canvas").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
});

test("colour mode follows the device and the switch", async ({ page }, info) => {
  const expected = info.project.name.endsWith("dark") ? "dark" : "light";
  expect((await av(page).appearance())?.resolvedMode).toBe(expected);
  await page.getByTestId("color-mode").getByText("Dark").click();
  expect((await av(page).appearance())?.mode).toBe("dark");
});

test("header nav works at this size", async ({ page }, info) => {
  if (info.project.name === "phone") {
    await page.getByTestId("header-menu-button").click();
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  } else {
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
  }
});

test("quote form submits", async ({ page }) => {
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByRole("button", { name: "Get a fixed quote" }).click();
  await expect(page.getByText("Thanks, Asha")).toBeVisible();
});

test("dialog opens with focus inside and closes with Escape", async ({ page }) => {
  await page.getByRole("button", { name: "Open dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Book a free call" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("agent bridge sees the labelled UI", async ({ page }) => {
  const ui = await av(page).snapshot();
  expect(ui?.some((e) => e.agentId === "show-agent-view" && e.role === "button")).toBe(true);
});

test("the agent playground books a call on its own", async ({ page }) => {
  await setMotion(page, "reduce"); // instant steps, no cursor glide
  await page.getByTestId("playground-run").click();
  await expect(page.getByTestId("playground")).toHaveAttribute("data-state", "done", { timeout: 15000 });
  await expect(page.getByRole("log").locator('li[data-state="done"]')).toHaveCount(9);
  await expect(page.getByTestId("call-confirmation")).toContainText("Asha Rawat");
});

test("the chosen playground speed stays readable in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const fast = page.getByTestId("playground-speed").getByText("Fast");
  await fast.click();
  const [fg, bg] = await fast.evaluate((el) => {
    const s = getComputedStyle(el);
    return [s.color, s.backgroundColor];
  });
  expect(fg).not.toBe(bg);
  const results = await new AxeBuilder({ page }).include('[data-testid="playground-speed"]').withRules(["color-contrast"]).analyze();
  expect(results.violations).toEqual([]);
});

test("every seasonal theme passes contrast in this mode", async ({ page }) => {
  await setMotion(page, "reduce");
  for (const season of ["Sakura", "Summer", "Autumn", "Snow"]) {
    await page.getByTestId("season-picker").getByText(season, { exact: true }).click();
    const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).exclude("canvas").analyze();
    expect(violations.map((v) => `${season} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  }
});

test("reduced motion removes the moving decorations", async ({ page }) => {
  await setMotion(page, "reduce");
  await expect(page.locator(".av-ambience__layer").first()).toBeHidden();
});

test("origami card opens with the keyboard", async ({ page }) => {
  const btn = page.getByRole("button", { name: "Open the card" });
  await btn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("origami-invite")).toHaveAttribute("data-state", "open");
  await expect(page.getByText("You're invited")).toBeVisible();
});

test("the data grid scrolls 5,000 rows and keeps every row reachable", async ({ page }) => {
  const { dataGrid } = await import("../src/testing");
  const g = dataGrid(page, "projects");
  await page.locator("#big-data").scrollIntoViewIfNeeded();
  const s = await g.state();
  expect(s!.total).toBe(5000);
  expect(s!.virtual).toBe(true);
  expect(s!.rendered).toBeLessThan(120);
  await expect(page.locator('[data-agent-id="projects"] table')).toHaveAttribute("aria-rowcount", "5001");
  expect(await g.scrollToRow("AV-04321", { focus: true })).toBe(true);
  await expect(g.row("AV-04321")).toBeVisible();
  // keyboard: Ctrl+End lands on the last row, which wasn't drawn at first
  await page.keyboard.press("Control+End");
  await expect(page.locator(':focus').locator("xpath=ancestor-or-self::tr")).toHaveAttribute("aria-rowindex", "5001");
});

test("the data grid passes contrast in dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#big-data");
  const results = await new AxeBuilder({ page }).include('[data-agent-id="projects"]').withRules(["color-contrast"]).analyze();
  expect(results.violations).toEqual([]);
});
