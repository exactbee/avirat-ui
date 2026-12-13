import { expect, test, type Locator, type Page } from "@playwright/test";

// The data grid at every screen size: menus stay on screen, nothing pushes the page
// sideways, and columns can be resized by dragging and from the Columns menu.
// Screenshots go to test-results/ so a person can look at each size.

const grid = (page: Page) => page.locator('[data-agent-id="projects"]');

async function openDemo(page: Page) {
  await page.goto("/#big-data");
  await grid(page).scrollIntoViewIfNeeded();
  await expect(grid(page)).toHaveAttribute("data-state", "ready");
}

async function inViewport(page: Page, el: Locator) {
  const box = await el.boundingBox();
  const vp = page.viewportSize()!;
  expect(box, "panel has a box").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5);
}

test("the toolbar is one slim row: search, Filter and View", async ({ page }) => {
  await openDemo(page);
  const bar = grid(page).locator(".av-grid__toolbar");
  const box = (await bar.boundingBox())!;
  expect(box.height).toBeLessThan(100);
  await expect(bar.locator('button[data-grid-menu]')).toHaveCount(2);
});

test("the page never scrolls sideways because of the grid", async ({ page }) => {
  await openDemo(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // every toolbar control sits inside the screen
  for (const el of await grid(page).locator(".av-grid__toolbar :is(button, input, select)").all()) {
    if (!(await el.isVisible())) continue;
    const b = (await el.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize()!.width + 0.5);
  }
  await grid(page).screenshot({ path: test.info().outputPath("grid.png") });
});

for (const name of ["filters", "view"]) {
  test(`the ${name} menu opens fully on screen`, async ({ page }) => {
    await openDemo(page);
    const button = grid(page).locator(`button[data-grid-menu="${name}"]`);
    await button.click();
    const panel = page.locator(`[role="dialog"][data-grid-menu="${name}"]`);
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute("data-placement", /below|above|sheet/);
    await inViewport(page, panel);
    await page.screenshot({ path: test.info().outputPath(`menu-${name}.png`) });
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  });
}

test("a menu opened near the bottom of the screen flips above its button", async ({ page }) => {
  await openDemo(page);
  const button = grid(page).locator('button[data-grid-menu="view"]');
  // scroll so the button sits near the bottom edge
  await page.evaluate(() => {
    const b = document.querySelector('[data-agent-id="projects"] button[data-grid-menu="view"]')!;
    window.scrollBy(0, b.getBoundingClientRect().bottom - window.innerHeight + 24);
  });
  await button.click();
  const panel = page.locator('[role="dialog"][data-grid-menu="view"]');
  await expect(panel).toHaveAttribute("data-placement", /above|sheet/);
  await inViewport(page, panel);
});

test("columns resize by dragging the header edge", async ({ page, hasTouch }) => {
  test.skip(!!hasTouch, "touch drag is covered by the menu test");
  await openDemo(page);
  const th = grid(page).locator('th[data-col-id="client"]');
  const before = (await th.boundingBox())!.width;
  const edge = th.locator(".av-grid__resizer");
  await th.hover();
  await expect(edge).toBeVisible();
  const e = (await edge.boundingBox())!;
  await page.mouse.move(e.x + e.width / 2, e.y + e.height / 2);
  await page.mouse.down();
  await page.mouse.move(e.x + e.width / 2 + 80, e.y + e.height / 2, { steps: 8 });
  await page.mouse.up();
  const after = (await th.boundingBox())!.width;
  expect(after - before).toBeGreaterThan(60);
  // and shrinking really shrinks it
  const e2 = (await edge.boundingBox())!;
  await page.mouse.move(e2.x + e2.width / 2, e2.y + e2.height / 2);
  await page.mouse.down();
  await page.mouse.move(e2.x + e2.width / 2 - 100, e2.y + e2.height / 2, { steps: 8 });
  await page.mouse.up();
  expect((await th.boundingBox())!.width).toBeLessThan(after - 80);
});

test("columns resize from the Columns menu and with Alt+Arrow keys", async ({ page }) => {
  await openDemo(page);
  const th = grid(page).locator('th[data-col-id="client"]');
  const before = (await th.boundingBox())!.width;
  await grid(page).locator('button[data-grid-menu="view"]').click();
  const panel = page.locator('[role="dialog"][data-grid-menu="view"]');
  await panel.getByLabel("Adjust Client").click();
  await panel.getByRole("button", { name: "Make Client wider" }).click();
  await panel.getByRole("button", { name: "Make Client wider" }).click();
  await expect(panel.locator("output").filter({ hasText: "222px" })).toBeVisible();
  await page.keyboard.press("Escape");
  expect((await th.boundingBox())!.width).toBeCloseTo(before + 32, 0);
  await th.getByRole("button").focus();
  await page.keyboard.press("Alt+ArrowLeft");
  expect((await th.boundingBox())!.width).toBeCloseTo(before + 16, 0);
});

test("the View menu sorts on a touch screen with no Shift key", async ({ page }) => {
  await openDemo(page);
  await grid(page).locator('button[data-grid-menu="view"]').click();
  const panel = page.locator('[role="dialog"][data-grid-menu="view"]');
  await panel.getByLabel("Sort by").selectOption("amount");
  await panel.getByLabel("Order").first().selectOption("desc");
  await panel.getByLabel("Then by").selectOption("city");
  await expect(grid(page)).toHaveAttribute("data-sort", "amount:desc,city:asc");
});

test("a row's details stay readable on a narrow screen", async ({ page }) => {
  await openDemo(page);
  await grid(page).getByRole("button", { name: /^Show details for/ }).first().click();
  const detail = grid(page).locator(".av-grid__detail .av-grid__spanned").first();
  await expect(detail).toBeVisible();
  const box = (await detail.boundingBox())!;
  expect(box.x + Math.min(box.width, 200)).toBeLessThanOrEqual(page.viewportSize()!.width);
});
