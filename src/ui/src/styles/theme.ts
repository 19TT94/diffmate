// Utils
import { readableOnWhite, readableTextOn } from '../lib/color'
import { DEFAULT_DIFF_INTENSITY, diffTint } from '../lib/settingsTheme'

// Styles
import type { CardLookStyle } from './cardLooks'

const slate = '#f6f8fa'
const black = '#1f2328'
const white = '#ffffff'
const green = '#1a7f37'
const red = '#cf222e'
const blue = '#0969da'
const amber = '#9a6700'
const coral = '#f06543'
const mutedGray = '#59636e'
const borderGray = '#d0d7de'

// The colors a theme picks; buildTheme derives the rest from them.
export interface Palette {
  background: string
  primary: string
  secondary: string
  tertiary: string
  muted: string
  border: string
  success: string
  danger: string
  accent: string
  agent: string
  // The wash behind a dialog, and the shadows under dialogs and popovers.
  overlay: string
  shadow: string
  shadowSoft: string
}

export const defaultColors: Palette = {
  background: slate,
  primary: blue,
  secondary: black,
  tertiary: white,
  muted: mutedGray,
  border: borderGray,
  success: green,
  danger: red,
  accent: amber,
  agent: coral,
  overlay: 'rgb(31 35 40 / 0.45)',
  shadow: 'rgb(31 35 40 / 0.3)',
  shadowSoft: 'rgb(31 35 40 / 0.12)',
}

// GitHub dark. The agent color is shared with the light palette.
export const darkColors: Palette = {
  background: '#0d1117',
  primary: '#4493f8',
  secondary: '#e6edf3',
  tertiary: '#161b22',
  muted: '#9198a1',
  border: '#3d444d',
  success: '#3fb950',
  danger: '#f85149',
  accent: '#d29922',
  agent: coral,
  overlay: 'rgb(1 4 9 / 0.65)',
  shadow: 'rgb(1 4 9 / 0.6)',
  shadowSoft: 'rgb(1 4 9 / 0.4)',
}

const tokens = {
  fonts: {
    body: 'system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
  fontSizes: {
    xs: '0.75rem',
    sm: '0.8125rem',
    base: '1rem',
  },
  fontWeights: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  radii: {
    sm: '2px',
    md: '0.375rem',
    lg: '0.5rem',
    full: '9999px',
  },
  spacing: {
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.25rem',
    6: '1.5rem',
    8: '2rem',
  },
} as const

export function buildTheme(colors: Palette) {
  return {
    colors: {
      ...colors,
      // Text drawn on primary/agent fills; recomputed when a user picks a fill.
      onPrimary: readableTextOn(colors.primary),
      onAgent: readableTextOn(colors.agent),
      // Agent-colored text on a white pill (the AGENT badge).
      agentOnWhite: readableOnWhite(colors.agent),
      diffAddBg: diffTint('add', DEFAULT_DIFF_INTENSITY),
      diffDelBg: diffTint('del', DEFAULT_DIFF_INTENSITY),
    },
    ...tokens,
  }
}

export const theme = buildTheme(defaultColors)

export const darkTheme = {
  ...buildTheme(darkColors),
  scheme: 'dark' as const,
}

// Widened from the literal `as const` values so user settings can swap in
// any color at runtime.
type Widen<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends number
      ? number
      : Widen<T[K]>
}

export type AppTheme = Widen<ReturnType<typeof buildTheme>> & {
  // Set on dark themes only; native controls are light without it.
  scheme?: 'dark'
  // Set inside agent cards wearing a look other than Light.
  cardLook?: CardLookStyle
}
