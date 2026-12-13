# Paper, seasons and calm motion

Everything on this page is optional. If you don't use a component, its CSS does nothing and its JavaScript is tree-shaken away.

## Washi paper

```tsx
import { WashiPaper, TornPaper, InkBleed, trackInkBleed, Button } from "@exactbee/avirat-ui";

<WashiPaper grain="soft" tone="surface" style={{ padding: 24 }}>Soft paper grain and long fibres.</WashiPaper>

<TornPaper edge="bottom" tone="blush" washi>A note torn from a pad.</TornPaper>

<InkBleed color="marigold">Ink spreads from where the pointer enters, and on keyboard focus.</InkBleed>
<Button className="av-ink-bleed" onPointerEnter={trackInkBleed}>Works on buttons too</Button>
```

- The grain and fibres are decoration layers; text contrast is unchanged. In dark mode they turn into a faint light grain.
- `TornPaper`'s ink outline and hard shadow follow the torn edge. In Windows high-contrast mode it becomes a plain bordered box.
- Plain classes work without React: `av-washi`, `av-torn av-torn--bottom` with an inner `av-torn__paper`, and `av-ink-bleed`.

## Seasonal themes

Four themes, each with light and dark: `sakura` (spring), `summer`, `autumn` and `snow` (winter).

```tsx
<AviratRoot theme="autumn">…</AviratRoot>          // pick one
<AviratRoot theme="season">…</AviratRoot>          // follow today's date
<AviratRoot theme="season" hemisphere="south">…</AviratRoot>

import { seasonFor } from "@exactbee/avirat-ui";
seasonFor(new Date("2026-04-02")); // "sakura"
```

`<SeasonPicker />` lets people choose (Today, Sakura, Summer, Autumn, Snow). Each theme sets `--av-motif`, the decoration colour that `<SeasonalAmbience />` uses:

```tsx
<div style={{ position: "relative" }}>
  <SeasonalAmbience />   {/* petals, fireflies, leaves or snow for the current theme */}
  <h1>Spring launch</h1>
</div>
```

The ambience is hidden from assistive tech, has a Pause button (anything that moves for more than five seconds needs one, WCAG 2.2.2), and disappears when motion is reduced.

## Calm motion

```tsx
import { Reveal, InkTransition, startInkTransition, BrushStroke, MotionToggle } from "@exactbee/avirat-ui";

<Reveal delay={80}><Card>Rises gently into view.</Card></Reveal>

<InkTransition transitionKey={tab}>{panels[tab]}</InkTransition>   // brush wipe on change

startInkTransition(() => setPage("pricing"));                     // whole-page wipe (View Transitions API)

<h2>Our work<BrushStroke /></h2>
```

- Everything respects `prefers-reduced-motion`: content just appears.
- `<AviratRoot motion="reduce">` turns all motion off for the app, including other components' animations. `<MotionToggle />` gives people that switch.
- `Reveal` content starts visible and only hides after mounting if it is below the fold, so server rendering, crawlers and agents always see it.

## Agent playground

```tsx
import { AgentPlayground, type AgentStep } from "@exactbee/avirat-ui";

const steps: AgentStep[] = [
  { do: "say", text: "I'll ask for a quote" },
  { do: "fill", target: "quote-name", value: "Asha" },
  { do: "click", target: { component: "button", name: "Get a fixed quote" } },
  { do: "check", target: "quote-status", expect: { visible: true } },
];

<AgentPlayground steps={steps}><QuoteForm /></AgentPlayground>
```

The agent finds elements by agent id or by component and accessible name, the same handles a real browser agent or Playwright test uses. A cursor shows where it is acting and each step is written to a log that screen readers announce. It never fills password fields. `createAgentDriver()` runs the same steps without the UI, for tours or smoke tests.

## 3D paper scenes

From `@exactbee/avirat-ui/three` (needs `three` and `@react-three/fiber`):

```tsx
import { OrigamiCard, LanternHero } from "@exactbee/avirat-ui/three";

<OrigamiCard label="Invitation to the spring launch" cover="accent">
  <p>Join us on 20 March.</p>
</OrigamiCard>

<LanternHero>
  <h1>Light up your workflows</h1>
</LanternHero>
```

- `OrigamiCard`: the fold is 3D, the message is real HTML behind a disclosure button (`aria-expanded`), so keyboard, screen reader and agent users get the same content. Without WebGL it is a normal disclosure.
- `LanternHero`: lanterns are decorative, pause when off screen, stand still when motion is reduced, and have a Pause button.

## Testing

```ts
import { setMotion, setTheme } from "@exactbee/avirat-ui/testing";
await setMotion(page, "reduce");   // stable screenshots
await setTheme(page, "snow");
```

## Contrast checks

`bun run audit:contrast` reads the real CSS, pairs each text colour with the background it sits on (selected, hover, focus and disabled states included) and checks it in every theme, light and dark, against WCAG AA (4.5:1). `test/contrast-matrix.test.ts` runs the same audit in `bun test`, plus the effects that mix colours: ink-bleed at its strongest, torn edges, washi grain and the lantern hero veil.

Two rules keep new styles safe:

- Text on a bright fill (accent, marigold, mint, periwinkle, blush) uses `var(--av-on-fill)`. Add the selector to the on-fill list in `components.css`.
- Never paint `var(--av-white)` behind `var(--av-ink)`: in dark mode the ink is cream. Use `--av-surface`, `--av-field` or `--av-paper`.
