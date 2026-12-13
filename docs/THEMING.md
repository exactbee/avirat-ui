# Theming Avirat UI

## Light and dark mode

Every theme (washi, pastel, sky, the seasonal sakura, summer, autumn and snow, and your own) has a light and a dark version. `theme="season"` picks the seasonal theme for today's date; see EFFECTS.md.

```tsx
<AviratRoot theme="washi" mode="system" storageKey="color-mode">
  <ModeToggle />   {/* Light / Dark / System */}
  <ThemePicker />  {/* Washi / Pastel / Sky */}
</AviratRoot>
```

- `mode="system"` (the default) follows the device setting and changes live when it changes.
- `mode="light"` or `mode="dark"` forces one.
- `storageKey` remembers the person's choice in localStorage.
- `useTheme()` returns `{ theme, setTheme, mode, setMode, resolvedMode }`.
- The root element carries `data-theme`, `data-mode` and `data-resolved-mode`. With `applyToDocument` (default) they are also set on `<html>`, so the page background and dialogs match.

In dark mode the paper turns deep, ink lines and text turn cream, and the bright fills (coral, marigold, mint, periwinkle, blush) stay bright with dark text on them, like stickers on dark paper.

## Change tokens with CSS

All tokens are CSS variables named `--av-*`. The library's CSS sits in cascade layers (`avirat.tokens`, `avirat.themes`, `avirat.base`, `avirat.components`), so any unlayered CSS you write wins without `!important`.

```css
:root { --av-radius-base: 10px; --av-font-display: "Fraunces", serif; }
[data-mode="dark"] { --av-paper: #0B0B0B; }
```

## Create a theme

```ts
import { createTheme } from "@exactbee/avirat-ui";

export const forest = createTheme("forest", {
  extends: "washi",                         // start from a built-in theme
  light: { paper: "#EEF4EC", accent: "#2F7D4F", "band-1": "#DCEBD8" },
  dark:  { paper: "#0E1510", accent: "#5FBF86" },
  tokens: { "radius-base": "8px" },         // non-colour tokens, both modes
});

<AviratRoot theme="forest" themes={[forest]}>…</AviratRoot>
```

`forest.css` is plain CSS if you'd rather put it in your own stylesheet. Anything you leave out of `dark` uses the built-in dark value.

## Change one part of the page

```tsx
import { tokenVars } from "@exactbee/avirat-ui";
<Card style={tokenVars({ accent: "#2F7D4F", "shadow-md": "none" })}>…</Card>
```

Inline values apply in both modes.

## Style hooks for one component

- Every component passes `className` through.
- Every component root has a stable `data-av` attribute, and many have `data-state`:
  `[data-av="dialog"][data-state="open"] { … }`
- Parts use stable class names: `.av-card__bar`, `.av-dialog__header`, `.av-tabs__tab[aria-selected="true"]`.
- Text on bright fills uses `--av-on-fill`; inputs use `--av-field`; secondary text uses `--av-muted`.

## Token list

Colours: paper, band-1, band-2, band-3 (per theme), ink, surface, sand, hairline, accent, marigold, mint, periwinkle, blush, indigo, on-indigo, on-indigo-muted, link-hover, grid-line, white, danger, danger-tint, on-fill, field, on-danger, muted.
Also: space-1…9, content-max, radius-base, radius-round, shadow-xs…xl, shadow-lift, shadow-accent, stroke-bold, stroke-thin, stroke-seal, font-display, font-body, font-deva, font-mono, text-* shorthands, duration-*, ease-out, z-*.
