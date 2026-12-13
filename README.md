# Avirat UI

**A warm, neo-brutalist React design system that people and AI agents can both use.**

[![npm](https://img.shields.io/npm/v/@exactbee/avirat-ui?color=f26b3a&label=npm)](https://www.npmjs.com/package/@exactbee/avirat-ui)
[![license: MIT](https://img.shields.io/badge/license-MIT-111111)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![WCAG 2.2 AA](https://img.shields.io/badge/WCAG-2.2%20AA-2f7d4f)

Washi paper, 2px ink borders, hard offset shadows and Shippori Mincho headings, in about 60 components that cover what shadcn/ui and Ant Design offer. It ships with:

- **Light and dark mode** for every theme, plus `createTheme` for your own.
- **A data grid** for tens of thousands of rows, built on TanStack Table and TanStack Virtual.
- **Optional 3D** views with React Three Fiber, keyboard-controllable and with a text fallback.
- **Accessibility built in:** WCAG 2.2 AA contrast in every theme, full keyboard support, axe-checked.
- **Agent support:** WebMCP tools, an MCP server, a component manifest and Playwright helpers.
- **Responsive layouts** from 320px up, using container queries.

## Install

```sh
bun add @exactbee/avirat-ui
# or
npm install @exactbee/avirat-ui
```

Bun installs from the npm registry, so the same package works with Bun, npm, pnpm and Yarn. You need React 19.

Optional parts bring their own peer dependencies, so you only install what you use:

```sh
bun add @tanstack/react-table@8 @tanstack/react-virtual@3   # data grid: @exactbee/avirat-ui/table
bun add three @react-three/fiber@9                      # 3D: @exactbee/avirat-ui/three
```

## Quick start

```tsx
import "@exactbee/avirat-ui/fonts.css";   // Google Fonts (skip if you self-host them)
import "@exactbee/avirat-ui/styles.css";  // tokens, base and components, in CSS cascade layers
import { AviratRoot, Button, Card, CardBody, CardTitle } from "@exactbee/avirat-ui";

export function App() {
  return (
    <AviratRoot theme="washi" mode="system">
      <Card>
        <CardBody>
          <CardTitle>Hello, Avirat</CardTitle>
          <Button variant="primary" iconEnd="→">Free consultation</Button>
        </CardBody>
      </Card>
    </AviratRoot>
  );
}
```

`theme` is `washi`, `pastel`, `sky`, a season (`sakura`, `summer`, `autumn`, `snow`, or `season` to follow the date) or your own. `mode` is `light`, `dark` or `system`.

Entry points:

| Import | What |
| --- | --- |
| `@exactbee/avirat-ui` | all components, hooks, tokens |
| `@exactbee/avirat-ui/three` | `Scene3D`, `Turntable`, `BrutalBox`, `SealTile`, `Model` (needs three + @react-three/fiber) |
| `@exactbee/avirat-ui/agent` | `AgentInspector`, `useAgentTool`, `describeUI`, `exposeAgentBridge` |
| `@exactbee/avirat-ui/testing` | Playwright helpers: `av(page)`, `checkLayout`, `viewports`, `setColorMode` |
| `@exactbee/avirat-ui/manifest.json`, `/llms.txt` | every component's import, props, selectors, roles and keyboard support, for agents |
| `avirat-ui-mcp` (bin) | MCP server for coding agents |
| `@exactbee/avirat-ui/tokens`, `/tokens.json`, `/tokens.css` | design tokens as TS, JSON and CSS variables (`--av-*`) |

Styles live in `@layer avirat.tokens, avirat.themes, avirat.base, avirat.components`, so your own unlayered CSS always wins.

Styles live in `@layer avirat.tokens, avirat.themes, avirat.base, avirat.components`, so your own unlayered CSS always wins.

## Theming

```tsx
<AviratRoot theme="washi" mode="system" storageKey="color-mode">
  <ModeToggle />   {/* Light / Dark / System */}
  <ThemePicker />
</AviratRoot>
```

Every theme has a dark version. `mode="system"` follows the device live; `storageKey` remembers the person's choice; `useTheme()` gives `mode`, `setMode` and `resolvedMode`.

Customize at three levels:

- **CSS variables:** `:root { --av-radius-base: 10px; }` — your CSS beats the library's layers.
- **A new theme:** `createTheme("forest", { light: { accent: "#2F7D4F" }, dark: { paper: "#0E1510" }, tokens: { "radius-base": "8px" } })`, then `<AviratRoot theme="forest" themes={[forest]}>`.
- **One part of the page:** `<Card style={tokenVars({ accent: "#2F7D4F" })}>`.

Every component passes `className` and has stable `data-av`, `data-state` and part classes to style against. Full guide: [docs/THEMING.md](docs/THEMING.md).

## Data grid

```tsx
import { DataGrid, createColumnHelper } from "@exactbee/avirat-ui/table";

type Invoice = { id: string; client: string; status: string; amount: number };
const col = createColumnHelper<Invoice>();
const columns = [
  col.accessor("id", { header: "Invoice" }),
  col.accessor("client", { header: "Client", meta: { filter: "text" } }),
  col.accessor("status", { header: "Status", meta: { filter: "select" } }),
  col.accessor("amount", { header: "Amount", meta: { align: "end", filter: "range" } }),
];

<DataGrid data={invoices} columns={columns} getRowId={(r) => r.id} caption="Invoices" selectable agentId="invoices" />;
```

`DataGrid` handles hundreds to tens of thousands of rows:

- **Find:** multi-column sort, search, and text, list or range filters shown as removable chips.
- **Scroll or page:** virtual scroll turns on by itself above 100 rows; below that, pages.
- **Columns:** hide, pin, move and resize, by dragging or from the View menu.
- **Rows:** selection with bulk actions, expandable details, grouping with totals, inline editing and CSV export.
- **Calm toolbar:** one row with search, Filter and View. Its menus always stay on screen and become bottom sheets on phones.
- **Everyone can use it:** a keyboard grid with true row counts for screen readers, and WebMCP tools so agents can read, sort, filter and find rows.

Full guide: [docs/TABLES.md](docs/TABLES.md).

## 3D

```tsx
import { Scene3D, SealTile, BrutalBox } from "@exactbee/avirat-ui/three";

<Scene3D label="Avirat seal in 3D" description="An orange tile with ink edges">
  <SealTile />
  <BrutalBox color="marigold" position={[1.4, -0.6, 0]} />
</Scene3D>
```

Each scene is a labelled, focusable region with a text description: arrow keys rotate, R resets, a visible Reset button does the same, auto-rotate stops for reduced motion, and a text fallback shows when WebGL isn't available.

## Paper, seasons and calm motion

All optional, and tree-shaken away when unused. Full guide: [docs/EFFECTS.md](docs/EFFECTS.md).

- **Washi paper:** `<WashiPaper>` adds soft grain and fibres, `<TornPaper edge="bottom">` gives torn edges whose ink outline follows the tear, and `<InkBleed>` spreads ink from the pointer on hover and focus.
- **Seasonal themes:** `sakura`, `summer`, `autumn` and `snow`, each with light and dark. `theme="season"` follows the date (`hemisphere="south"` flips it), `<SeasonPicker />` lets people choose, and `<SeasonalAmbience />` adds petals, fireflies, leaves or snow with a pause button.
- **Calm motion:** `<Reveal>`, `<InkTransition>` (brush-stroke wipe), `startInkTransition()` (whole-page View Transition) and `<BrushStroke>`. All follow `prefers-reduced-motion`; `<AviratRoot motion="reduce">` or `<MotionToggle />` turns every animation off.
- **Agent playground:** `<AgentPlayground steps={…}>` shows an agent using your UI with a visible cursor and an announced step log. `createAgentDriver()` runs the same steps without the UI.
- **3D paper:** `OrigamiCard` and `LanternHero` from `@exactbee/avirat-ui/three`.

Every theme, light and dark, is checked for readable text with `bun run audit:contrast`, which also runs inside `bun test`.

## Built for agents

Agent-friendliness is the core principle: an AI agent or a test runner should be able to find, read, drive and test any component without guessing.

- **Roles and names first.** Native elements and real labels, so `getByRole("button", { name })` works everywhere.
- **Stable selectors.** `agentId="save"` renders `data-testid="save"` (Playwright `getByTestId`) and `data-agent-id`. Every component root has `data-av="<component>"`; stateful ones have `data-state`.
- **`window.__avirat`.** Mount `<AgentInspector />` and one `page.evaluate(() => window.__avirat.describe())` returns every labelled element with role, name, state, value and visibility (passwords hidden). Also `find(id)`, `inventory()` and `appearance()`.
- **`@exactbee/avirat-ui/testing`.** `av(page)` locators, `checkLayout(page)` (overflow and target-size checks), `viewports` (320 to 1920px) and `setColorMode`.
- **For coding agents.** `@exactbee/avirat-ui/manifest.json` and `llms.txt` list every component's import, props and types, selectors, roles, keyboard support and how to test it. The MCP server serves the same: `claude mcp add avirat-ui -- npx -y -p @exactbee/avirat-ui avirat-ui-mcp` (tools: `list_components`, `get_component`, `search_components`, `get_guide`, `get_tokens`).
- **WebMCP in the browser.** `<Form toolName toolDescription>` becomes a declarative WebMCP tool; `Field agentHint` sets `toolparamdescription`; `onAgentSubmit` answers through `respondWith`; a banner shows while an agent fills the form. `useAgentTool` registers custom tools, and `<AgentInspector allowActions>` adds `press-ui-element` and `fill-ui-field` (never password fields). All of it feature-detects `document.modelContext`.

Full guide with Playwright examples: [docs/AGENT_TESTING.md](docs/AGENT_TESTING.md).

## Accessibility

- Native elements and real labels first; ARIA only where HTML has no element (tabs, tree, combobox, grid calendar, menu).
- Full keyboard support: roving tabindex, arrow keys, Home/End, typeahead, Esc.
- 44px targets, a 3px ink focus ring, colour pairs checked to 4.5:1 or better (see `test/contrast.test.ts`).
- Live regions for toasts, table counts and form results; motion stops for `prefers-reduced-motion`.
- Tests run axe-core against the components.

## Responsive

Breakpoints at 720px (phone), 360px (small phone) and 1024px (tablet), plus container queries. The header nav folds behind a Menu button, tables become cards, steps and description lists stack, the calendar fits 320px screens, and touch screens get 44px targets. Per-component details: [docs/RESPONSIVE.md](docs/RESPONSIVE.md).

## Modern web platform

Built from Google Chrome's [Modern Web Guidance](https://www.npmjs.com/package/modern-web-guidance) agent skill (`npx modern-web-guidance`). Components use the platform first and fall back where it's missing:

- native `<dialog>` with `closedby`, the Popover API (`auto`, `manual`, `hint`)
- CSS anchor positioning for popovers, menus and tooltips (JS fallback)
- customizable `<select>` (`appearance: base-select`), `field-sizing: content`, `:user-invalid`
- `::details-content` + `interpolate-size` for animated accordions, `@starting-style` for enter animations
- container queries, `:has()`, forced colors and reduced motion support

## Components

- **Actions:** Button, IconButton, ButtonGroup, Icon, Spinner
- **Display:** Badge, Tag, BadgeCount, Card (+Bar/Body/Title/Footer), Alert, Avatar, AvatarGroup, Separator, Kbd, Skeleton, Progress, ProgressRing, Empty, Statistic, Descriptions, Highlight, SectionHeading, Seal, SealStamp, Logo, Marquee, Steps, FlowSteps, Timeline
- **Forms:** Form, Field, Input, Textarea, InputGroup, InputNumber, Select, Checkbox, RadioGroup, Switch, Slider, Segmented, Rate, FormTable, Upload, Combobox, AutoComplete, Calendar, DatePicker
- **Overlays:** Dialog, Drawer, Popover, Tooltip, DropdownMenu, CommandPalette, Toast (`ToastProvider` + `useToast`)
- **Disclosure:** Accordion, Tabs
- **Data:** Table, DataTable (sort, filter, paging, selection), Tree, Carousel, Pagination
- **Layout:** AviratRoot, ModeToggle, ThemePicker, Container, Band, Header (collapses on phones), Footer, Nav, Breadcrumb, UtilityBar, SkipLink
- **3D:** Tilt3D (CSS only), Scene3D and friends (WebGL)

## Demo

Every component, theme and the data grid are on one demo page. To run it yourself:

```sh
bun install
bun run docs:serve   # builds docs-dist/ and serves it
```

## Contributing

Issues and pull requests are welcome on [GitHub](https://github.com/exactbee/avirat-ui). See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up, test and send a change.

```sh
git clone https://github.com/exactbee/avirat-ui.git && cd avirat-ui
bun install
bun run build       # dist/: ESM, .d.ts and CSS
bun test            # behaviour, axe, contrast (every theme, light and dark), manifest and MCP tests
bunx playwright install chromium && bun run test:e2e   # real-browser checks from 360px to 1440px, light and dark
```

## License

[MIT](LICENSE). Free to use, change and share, in personal and commercial projects.
