// sRGB conversions of the web app's OKLCH tokens in apps/web/app/assets/css/tailwind.css.

export const lightColors = {
  background: '#ffffff',
  foreground: '#0a0a0a',
  card: '#ffffff',
  muted: '#f5f5f5',
  mutedForeground: '#737373',
  border: '#e5e5e5',
  destructive: '#e7000b',
  amber: '#d97706',
  /** Hairline between rows inside a glass panel (foreground at 6%). */
  divider: 'rgba(10, 10, 10, 0.06)',
  /** Inset well inside a glass panel, e.g. the link and rating cards. */
  well: 'rgba(10, 10, 10, 0.025)',
  wellBorder: 'rgba(10, 10, 10, 0.05)',
  /** Tag and thing chips. */
  chip: 'rgba(255, 255, 255, 0.7)',
  chipBorder: 'rgba(10, 10, 10, 0.06)',
  /** An attachment toggle that is switched on. */
  pillOn: 'rgba(10, 10, 10, 0.07)',
  /** Translucent list surface, e.g. a timeline day (web `bg-card/70`). */
  surface: 'rgba(255, 255, 255, 0.7)',
  mesh: [
    'rgba(233, 228, 250, 0.6)',
    'rgba(248, 232, 219, 0.55)',
    'rgba(221, 239, 245, 0.55)',
    'rgba(228, 243, 234, 0.45)',
    'rgba(245, 230, 239, 0.4)',
  ],
  glass: {
    from: 'rgba(255, 255, 255, 0.62)',
    to: 'rgba(255, 255, 255, 0.32)',
    border: 'rgba(255, 255, 255, 0.75)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 0 0 1px rgba(30, 27, 40, 0.05), 0 2px 6px rgba(30, 27, 40, 0.04), 0 16px 40px -16px rgba(50, 40, 75, 0.22)',
  },
  /** The web `.reply-sheet`: the composer over a dark scrim, nearly opaque so it doesn't go muddy. */
  sheet: {
    /** Solid base so nothing behind the scrim reads through the panel. */
    base: '#fbfbfd',
    from: 'rgba(253, 253, 255, 0.96)',
    to: 'rgba(249, 250, 253, 0.94)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 0 0 1px rgba(30, 27, 40, 0.06), 0 28px 80px -24px rgba(30, 25, 55, 0.55)',
  },
}

export const darkColors: ThemeColors = {
  background: '#0a0a0a',
  foreground: '#fafafa',
  card: '#171717',
  muted: '#262626',
  mutedForeground: '#a1a1a1',
  border: 'rgba(255, 255, 255, 0.1)',
  destructive: '#ff6467',
  amber: '#fbbf24',
  divider: 'rgba(250, 250, 250, 0.06)',
  well: 'rgba(255, 255, 255, 0.04)',
  wellBorder: 'rgba(255, 255, 255, 0.06)',
  chip: 'rgba(255, 255, 255, 0.1)',
  chipBorder: 'rgba(255, 255, 255, 0.1)',
  pillOn: 'rgba(250, 250, 250, 0.1)',
  surface: 'rgba(255, 255, 255, 0.04)',
  mesh: [
    'rgba(53, 46, 74, 0.45)',
    'rgba(61, 40, 32, 0.3)',
    'rgba(22, 50, 62, 0.4)',
    'rgba(28, 48, 41, 0.3)',
    'rgba(57, 35, 50, 0.25)',
  ],
  glass: {
    from: 'rgba(255, 255, 255, 0.09)',
    to: 'rgba(255, 255, 255, 0.03)',
    border: 'rgba(255, 255, 255, 0.12)',
    shadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 18px 44px -16px rgba(0, 0, 0, 0.65)',
  },
  sheet: {
    base: '#1d1e29',
    from: 'rgba(44, 45, 56, 0.96)',
    to: 'rgba(29, 30, 41, 0.94)',
    shadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 28px 80px -16px rgba(0, 0, 0, 0.75)',
  },
}

export type ThemeColors = typeof lightColors

export const regularWidth = 768
export const columnMaxWidth = 720
/** The web home column is `max-w-xl`. */
export const composeMaxWidth = 576
