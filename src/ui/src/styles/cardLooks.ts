import { css } from 'styled-components'

// Styles
import type { AppTheme } from './theme'

// Types
import type { CardLookId } from '../types'

type Css = ReturnType<typeof css>

// What a look adds to an agent card's parts, over the panel's own styles.
export interface CardLookStyle {
  card: Css
  header: Css
  badge: Css
  title: Css
  body: Css
}

interface CardLook {
  label: string
  // Theme colors swapped inside the card, so its text, links and inline code
  // follow the look. `background` is the inline-code chip; `tertiary` the
  // card's own surface.
  colors?: Partial<AppTheme['colors']>
  // Absent for Light, which is the card as the panel draws it.
  style?: CardLookStyle
}

const MONO = css`
  font-family: ${({ theme }) => theme.fonts.mono};
`
const SERIF = "Georgia, 'Times New Roman', serif"

// The agent color muted toward another, for accents on the Dark look: toward
// a light slate even a very dark pick still shows on its surface.
const agentMix =
  (percent: number, other: string) =>
  ({ theme }: { theme: AppTheme }) =>
    `color-mix(in srgb, ${theme.colors.agent} ${percent}%, ${other})`
const DARK_ACCENT = agentMix(40, '#e2e8f0')

// Listed in the order the picker shows them.
export const cardLooks: Record<CardLookId, CardLook> = {
  light: { label: 'Light' },

  // Dark study card: ink stock, with the agent color as its accent.
  dark: {
    label: 'Dark',
    colors: {
      tertiary: '#1a2332',
      background: '#111927',
      secondary: '#eef2f7',
      muted: '#94a3b8',
      border: 'rgba(148, 163, 184, 0.3)',
      primary: '#93c5fd',
    },
    style: {
      card: css`
        border: 1px solid ${agentMix(45, 'transparent')};
        border-radius: ${({ theme }) => theme.radii.lg};
        background: radial-gradient(
          circle at 100% 0%,
          ${agentMix(35, '#1a2332')} 0%,
          ${({ theme }) => theme.colors.tertiary} 60%
        );
        box-shadow: 0 8px 24px rgb(17 25 39 / 0.3);
        color-scheme: dark;
      `,
      header: css`
        background: transparent;
        color: ${DARK_ACCENT};
      `,
      badge: css`
        background: ${({ theme }) => theme.colors.background};
        color: ${DARK_ACCENT};
        border: 1px solid currentColor;
      `,
      title: MONO,
      body: css`
        background: transparent;
      `,
    },
  },

  // Bright yellow study card with an ink outline.
  pop: {
    label: 'Pop',
    colors: {
      tertiary: '#fde68a',
      background: '#fffbeb',
      secondary: '#1a2332',
      muted: '#4b3f2a',
      border: '#1a2332',
      primary: '#1d4ed8',
    },
    style: {
      card: css`
        border: 3px solid ${({ theme }) => theme.colors.secondary};
        border-radius: 1.25rem;
        box-shadow:
          0 2px 4px rgb(26 35 50 / 0.12),
          0 10px 20px rgb(26 35 50 / 0.16);
      `,
      header: css`
        background: transparent;
        color: ${({ theme }) => theme.colors.secondary};
        padding: ${({ theme }) => theme.spacing[2]};
      `,
      badge: css`
        background: ${({ theme }) => theme.colors.secondary};
        color: ${({ theme }) => theme.colors.tertiary};
      `,
      title: css`
        /* Tilted, so a long title would ride out of the header. */
        max-width: 24rem;
        padding: 1px ${({ theme }) => theme.spacing[3]};
        border: 2px solid ${({ theme }) => theme.colors.secondary};
        border-radius: ${({ theme }) => theme.radii.full};
        background: #fcd34d;
        transform: rotate(-3deg);
      `,
      body: css`
        background: ${({ theme }) => theme.colors.tertiary};
      `,
    },
  },

  // Technical drawing: blue grid, white mono type, dashed inner frame.
  blueprint: {
    label: 'Blueprint',
    colors: {
      tertiary: '#1e4f8f',
      background: '#163d70',
      secondary: '#f0f7ff',
      muted: '#bfdbfe',
      border: 'rgba(255, 255, 255, 0.5)',
      primary: '#fde68a',
    },
    style: {
      card: css`
        border: 1px solid ${({ theme }) => theme.colors.border};
        border-radius: ${({ theme }) => theme.radii.md};
        background:
          linear-gradient(rgb(255 255 255 / 0.1) 1px, transparent 1px) 0 0 /
            100% 1.5rem,
          linear-gradient(90deg, rgb(255 255 255 / 0.1) 1px, transparent 1px) 0
            0 / 1.5rem 100%,
          ${({ theme }) => theme.colors.tertiary};
        outline: 1px dashed ${({ theme }) => theme.colors.border};
        outline-offset: -5px;
        font-family: ${({ theme }) => theme.fonts.mono};
        color-scheme: dark;
      `,
      header: css`
        background: transparent;
        color: ${({ theme }) => theme.colors.secondary};
        padding: ${({ theme }) => theme.spacing[2]};
      `,
      badge: css`
        background: transparent;
        color: ${({ theme }) => theme.colors.secondary};
        border: 1px solid currentColor;
      `,
      title: css`
        ${MONO}
        letter-spacing: 0.2em;
      `,
      body: css`
        background: transparent;
      `,
    },
  },

  // Magazine page: white, a thick bar in the agent color, serif text.
  editorial: {
    label: 'Editorial',
    style: {
      card: css`
        border: 1px solid ${({ theme }) => theme.colors.border};
        border-top: 6px solid ${({ theme }) => theme.colors.agent};
        border-radius: ${({ theme }) => theme.radii.md};
        font-family: ${SERIF};
      `,
      header: css`
        background: ${({ theme }) => theme.colors.tertiary};
        color: ${({ theme }) => theme.colors.secondary};
      `,
      badge: css`
        background: ${({ theme }) => theme.colors.tertiary};
        color: ${({ theme }) => theme.colors.agentOnWhite};
        border: 1px solid currentColor;
      `,
      title: css`
        letter-spacing: 0.04em;
      `,
      body: css`
        background: ${({ theme }) => theme.colors.tertiary};
      `,
    },
  },
}

// The theme inside an agent card. `base` is the light theme with the user's
// colors, whatever the app's mode, so a look never changes with it.
export function applyCardLook(base: AppTheme, id: CardLookId): AppTheme {
  const { colors, style } = cardLooks[id]
  return { ...base, colors: { ...base.colors, ...colors }, cardLook: style }
}
