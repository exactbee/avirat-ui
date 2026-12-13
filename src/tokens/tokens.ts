/**
 * Avirat Labs design tokens. Single source of truth: the CSS variables in
 * `styles.css` are generated from this file by `scripts/build-css.ts`.
 */
export const themes = ["washi", "pastel", "sky", "sakura", "summer", "autumn", "snow"] as const;
export type ThemeName = (typeof themes)[number];

/** The four seasonal themes, in calendar order from spring. */
export const seasons = ["sakura", "summer", "autumn", "snow"] as const;
export type Season = (typeof seasons)[number];

/**
 * The seasonal theme for a date. Spring (March to May) is sakura, then summer,
 * autumn and snow. In the southern hemisphere the seasons are flipped.
 */
export function seasonFor(date: Date = new Date(), hemisphere: "north" | "south" = "north"): Season {
  const m = date.getMonth(); // 0 = January
  const idx = m >= 2 && m <= 4 ? 0 : m >= 5 && m <= 7 ? 1 : m >= 8 && m <= 10 ? 2 : 3;
  return seasons[hemisphere === "south" ? (idx + 2) % 4 : idx]!;
}

/** Colour modes. "system" follows the device's light or dark setting. */
export const modes = ["light", "dark", "system"] as const;
export type ColorMode = (typeof modes)[number];

/** Colours that change with the page theme. */
export const themedColors = {
  paper: { washi: "#F7F3EA", pastel: "#FFF3E4", sky: "#E6EFFF", sakura: "#FFF1F3", summer: "#EEFAF5", autumn: "#FBF0E2", snow: "#F4F7FB" },
  "band-1": { washi: "#EFE8D8", pastel: "#CDEFDC", sky: "#D2F2E2", sakura: "#FFDDE5", summer: "#C9EFDF", autumn: "#F7DCC0", snow: "#E1EAF5" },
  "band-2": { washi: "#FFFDF8", pastel: "#FFF0B8", sky: "#FFF6CC", sakura: "#FFF8F1", summer: "#FFF2C2", autumn: "#FFF5E6", snow: "#FFFFFF" },
  "band-3": { washi: "#EFE8D8", pastel: "#E3D9FA", sky: "#FFE1EC", sakura: "#F2E1F1", summer: "#D3EAFF", autumn: "#EBD9C6", snow: "#E8E5F4" },
} as const satisfies Record<string, Record<ThemeName, string>>;

/** The same theme colours in dark mode: deep paper, the theme's hue kept as a tint. */
export const darkThemedColors = {
  paper: { washi: "#15130F", pastel: "#17120F", sky: "#0F1420", sakura: "#1B1216", summer: "#0E1916", autumn: "#1A130D", snow: "#10141A" },
  "band-1": { washi: "#1F1C16", pastel: "#12231B", sky: "#11221B", sakura: "#2A1720", summer: "#11261E", autumn: "#2A1B10", snow: "#18202A" },
  "band-2": { washi: "#1A1814", pastel: "#26200C", sky: "#241F0E", sakura: "#1F1714", summer: "#25210D", autumn: "#1F1810", snow: "#141920" },
  "band-3": { washi: "#1F1C16", pastel: "#1D1828", sky: "#2A1520", sakura: "#251A25", summer: "#0F1F2B", autumn: "#241B14", snow: "#1B1A26" },
} as const satisfies Record<keyof typeof themedColors, Record<ThemeName, string>>;

/**
 * Decoration colour for each theme: petals, leaves, snowflakes, paper fibres.
 * Never used for text, so it has no contrast requirement.
 */
export const motifColors = {
  light: { washi: "#C9B994", pastel: "#F2A9BE", sky: "#8FB4EE", sakura: "#F2A0B4", summer: "#3FB58A", autumn: "#D9622B", snow: "#9FB7D6" },
  dark: { washi: "#6B6150", pastel: "#9C6A7B", sky: "#4E6C9E", sakura: "#C97C8E", summer: "#4FC79A", autumn: "#E0773F", snow: "#B8CCE6" },
} as const satisfies Record<"light" | "dark", Record<ThemeName, string>>;

/** Colours that stay the same in every theme. */
export const colors = {
  ink: "#111111",
  surface: "#FFFDF8",
  sand: "#EFE8D8",
  hairline: "#CFC7B5",
  accent: "#FF6B4A",
  marigold: "#FFC94D",
  mint: "#A9D6C2",
  periwinkle: "#C9D3F0",
  blush: "#FFE3DB",
  indigo: "#1F2F4F",
  "on-indigo": "#F1ECE0",
  "on-indigo-muted": "#C3C9D6",
  "link-hover": "#B3261E",
  "grid-line": "rgba(17,17,17,0.075)",
  white: "#FFFFFF",
  /** Error colour (same as link-hover). White on it is 6.6:1; as text on blush it is 5:1. */
  danger: "#B3261E",
  "danger-tint": "#FFE3DB",
  /** Text on the bright fills (accent, marigold, mint, periwinkle, blush). Dark in both modes. */
  "on-fill": "#111111",
  /** Background of inputs, checkboxes and switches. */
  field: "#FFFFFF",
  /** Text on the danger fill. */
  "on-danger": "#FFFFFF",
  /** Secondary text: placeholders, hints. */
  muted: "#5F5A50",
} as const;

/**
 * Dark mode overrides. Lines, shadows and text ("ink") turn light; the bright
 * fills stay bright like stickers on dark paper, with dark text on them.
 */
export const darkColors = {
  ink: "#F1ECE0",
  surface: "#1E1C17",
  sand: "#2A2620",
  hairline: "#4A4438",
  "link-hover": "#FF9A85",
  "grid-line": "rgba(241,236,224,0.06)",
  danger: "#FF8A7A",
  "danger-tint": "#3A1A14",
  field: "#23201A",
  "on-danger": "#111111",
  muted: "#B3AB9B",
} as const satisfies Partial<Record<keyof typeof colors, string>>;

export const fonts = {
  display: '"Shippori Mincho", "Hiragino Mincho ProN", serif',
  body: '"Zen Kaku Gothic New", system-ui, sans-serif',
  deva: '"Noto Serif Devanagari", serif',
  mono: 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace',
} as const;

export const typeScale = {
  "display-hero": { size: "clamp(40px, 5.6vw, 74px)", lineHeight: 1.25, weight: 800, family: "display" },
  "display-numeral": { size: "clamp(56px, 8vw, 96px)", lineHeight: 0.8, weight: 800, family: "display" },
  "heading-section": { size: "clamp(28px, 3.6vw, 46px)", lineHeight: 1.3, weight: 800, family: "display" },
  "heading-card": { size: "25px", lineHeight: 1.4, weight: 800, family: "display" },
  price: { size: "30px", lineHeight: 1.2, weight: 800, family: "display" },
  "body-lg": { size: "17px", lineHeight: 2, weight: 500, family: "body" },
  body: { size: "15px", lineHeight: 1.8, weight: 500, family: "body" },
  "body-sm": { size: "14px", lineHeight: 1.7, weight: 500, family: "body" },
  label: { size: "12px", lineHeight: 1.4, weight: 900, family: "body", letterSpacing: "0.16em" },
  badge: { size: "11px", lineHeight: 1.4, weight: 900, family: "body", letterSpacing: "0.18em" },
  button: { size: "15px", lineHeight: 1.2, weight: 900, family: "body" },
} as const;

export const space = {
  "space-1": "4px",
  "space-2": "8px",
  "space-3": "12px",
  "space-4": "16px",
  "space-5": "24px",
  "space-6": "32px",
  "space-7": "48px",
  "space-8": "72px",
  "space-9": "96px",
  "content-max": "1240px",
} as const;

export const radius = { "radius-base": "5px", "radius-round": "50%" } as const;

export const shadows = {
  "shadow-xs": "3px 3px 0 var(--av-ink)",
  "shadow-sm": "4px 4px 0 var(--av-ink)",
  "shadow-md": "5px 5px 0 var(--av-ink)",
  "shadow-lg": "6px 6px 0 var(--av-ink)",
  "shadow-xl": "8px 8px 0 var(--av-ink)",
  "shadow-lift": "9px 9px 0 var(--av-ink)",
  "shadow-accent": "4px 4px 0 var(--av-accent)",
} as const;

export const strokes = { "stroke-bold": "2px", "stroke-thin": "1px", "stroke-seal": "3px" } as const;

export const breakpoints = { tablet: 1024, phone: 720, small: 360 } as const;

export const motion = {
  "duration-fast": "120ms",
  "duration-base": "150ms",
  "duration-slow": "240ms",
  "ease-out": "cubic-bezier(.2,.8,.2,1)",
  "marquee-loop": "32s",
  /** Calm motion: slow, soft movements for reveals and page transitions. */
  "duration-calm": "640ms",
  "duration-ink": "900ms",
  "ease-calm": "cubic-bezier(.33,0,.15,1)",
} as const;

export const zIndex = { "z-sticky": "10", "z-overlay": "50", "z-toast": "60" } as const;

export const tokens = {
  themes,
  seasons,
  modes,
  themedColors,
  darkThemedColors,
  motifColors,
  colors,
  darkColors,
  fonts,
  typeScale,
  space,
  radius,
  shadows,
  strokes,
  breakpoints,
  motion,
  zIndex,
} as const;
export default tokens;
