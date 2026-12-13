# Responsive behaviour

Breakpoints: phone ≤ 720px, small phone ≤ 360px, tablet ≤ 1024px. Components also use container queries, so a card in a narrow column adapts even on a wide screen.

| Component | On small screens |
| --- | --- |
| Header | Nav collapses behind a Menu button (Esc closes); the call-to-action moves to its own row under 400px. |
| Container | Side padding shrinks from 24px to 16px. |
| Card | Tighter padding and smaller title when its container is under 320px wide. |
| Dialog | Width is `min(560px, 100vw - 32px)`; height never exceeds the viewport. |
| Drawer | Width is `min(420px, 92vw)`. |
| Popover, Tooltip, Menu | Width capped to the viewport; anchor positioning flips them to fit. |
| Table, DataTable | Table scrolls sideways in a labelled region, or with `stackOnPhone` turns rows into label/value cards under 720px. DataTable always stacks. |
| Tabs, Nav | The list scrolls sideways instead of wrapping. |
| Steps | Horizontal steps stack under 560px. |
| Descriptions | Term and detail stack under 480px. |
| FormTable | Label and control stack when there's no room. |
| Calendar | Day cells shrink from 44px to fit 320px screens. |
| Segmented | Options wrap. |
| Toasts | Width is `min(380px, 100vw - 32px)`. |
| Carousel | Slides take 85% of the width and snap. |
| Touch screens | Small buttons, tabs, menu items, options and pagination grow to 44px targets. |

## Checking it

`@exactbee/avirat-ui/testing` has `viewports` and `checkLayout(page)`, which reports page overflow, components that stick out of the viewport, and targets smaller than 24px. See AGENT_TESTING.md.
