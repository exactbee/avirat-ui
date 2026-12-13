# Testing Avirat UI with agents and Playwright

Avirat UI is built so that a test runner or an AI agent can find, read and drive every component without guessing from CSS classes or layout.

## 1. Selectors, in order of preference

1. **Role and accessible name**: `page.getByRole("button", { name: "Get a fixed quote" })`. Every component uses native elements or the right ARIA role, with a real label.
2. **Test id**: pass `agentId="checkout"` to any component. It renders `data-testid="checkout"` (Playwright's `getByTestId`) and `data-agent-id="checkout"`.
3. **Component type**: every component root has `data-av="<component>"`, e.g. `[data-av="dialog"]`.
4. **State**: `data-state` holds open, closed, checked, unchecked, indeterminate, loading, or the current value.

## 2. The agent bridge

Mount `<AgentInspector />` once. It registers read-only WebMCP tools where the browser supports them, and adds `window.__avirat` everywhere:

```ts
await page.evaluate(() => window.__avirat.describe());      // labelled elements: role, name, state, value, visible
await page.evaluate(() => window.__avirat.describe({ all: true })); // every Avirat component
await page.evaluate(() => window.__avirat.find("checkout"));
await page.evaluate(() => window.__avirat.inventory());     // { button: 12, dialog: 1, ... }
await page.evaluate(() => window.__avirat.appearance());    // { theme, mode, resolvedMode }
```

Password values are never returned.

## 3. Helpers: `@exactbee/avirat-ui/testing`

```ts
import { test, expect } from "@playwright/test";
import { av, checkLayout, viewports, setColorMode } from "@exactbee/avirat-ui/testing";

test("quote form works on every screen size", async ({ page }) => {
  for (const [name, size] of Object.entries(viewports)) {
    await page.setViewportSize(size);
    await page.goto("/");
    expect(await checkLayout(page), name).toEqual([]);
  }
});

test("dialog opens and closes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Book a free call" });
  await expect(dialog).toBeVisible();
  expect(await av(page).state(av(page).component("dialog"))).toBe("open");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect((await av(page).appearance())?.resolvedMode).toBe("dark");
});
```

`checkLayout(page, { minTarget: 44 })` raises the target size to the 44px the design system aims for.

## 4. Accessibility checks

```ts
import AxeBuilder from "@axe-core/playwright";
const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
expect(violations).toEqual([]);
```

## 5. For coding agents

- `@exactbee/avirat-ui/manifest.json`: every component with its import line, props and types, `data-av` values, roles, keyboard support and test notes.
- `@exactbee/avirat-ui/llms.txt`: the same as short Markdown.
- MCP server: `npx -y -p @exactbee/avirat-ui avirat-ui-mcp` (stdio). Tools: `list_components`, `get_component`, `search_components`, `get_guide`, `get_tokens`. Add it to Claude Code with
  `claude mcp add avirat-ui -- npx -y -p @exactbee/avirat-ui avirat-ui-mcp`.

## 6. WebMCP (in-browser agents)

`<Form toolName="request-quote" toolDescription="…">` turns a form into a WebMCP tool; `Field agentHint` describes each parameter. `onAgentSubmit` returns the result to the agent, and the form shows a banner while an agent fills it. With `AgentInspector allowActions`, agents can also press and fill labelled elements by agent id.
