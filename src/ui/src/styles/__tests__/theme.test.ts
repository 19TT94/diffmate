import { describe, expect, it } from 'vitest'

// Styles
import { buildTheme, theme } from '../theme'

describe('theme', () => {
  it('The default theme keeps every value it has today', () => {
    expect(theme).toEqual({
      colors: {
        background: '#f6f8fa',
        primary: '#0969da',
        onPrimary: '#ffffff',
        secondary: '#1f2328',
        tertiary: '#ffffff',
        muted: '#59636e',
        border: '#d0d7de',
        success: '#1a7f37',
        danger: '#cf222e',
        accent: '#9a6700',
        agent: '#f06543',
        onAgent: '#1f2328',
        agentOnWhite: '#1f2328',
        overlay: 'rgb(31 35 40 / 0.45)',
        shadow: 'rgb(31 35 40 / 0.3)',
        shadowSoft: 'rgb(31 35 40 / 0.12)',
        diffAddBg: 'rgba(46, 160, 67, 0.22)',
        diffDelBg: 'rgba(248, 81, 73, 0.22)',
      },
      fonts: {
        body: 'system-ui, -apple-system, sans-serif',
        mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
      },
      fontSizes: { xs: '0.75rem', sm: '0.8125rem', base: '1rem' },
      fontWeights: { normal: 400, medium: 500, semibold: 600, bold: 700 },
      radii: { sm: '2px', md: '0.375rem', lg: '0.5rem', full: '9999px' },
      spacing: {
        1: '0.25rem',
        2: '0.5rem',
        3: '0.75rem',
        4: '1rem',
        5: '1.25rem',
        6: '1.5rem',
        8: '2rem',
      },
    })
  })

  it('A theme built from another palette uses its colors and picks readable text for its fills', () => {
    const palette = {
      background: '#101010',
      primary: '#ffd500',
      secondary: '#eeeeee',
      tertiary: '#181818',
      muted: '#999999',
      border: '#333333',
      success: '#33cc66',
      danger: '#ff6666',
      accent: '#ffaa00',
      agent: '#3b0764',
      overlay: 'rgb(1 2 3 / 0.5)',
      shadow: 'rgb(4 5 6 / 0.6)',
      shadowSoft: 'rgb(7 8 9 / 0.2)',
    }

    expect(buildTheme(palette).colors).toEqual({
      ...palette,
      // A light fill takes dark text, a dark one white.
      onPrimary: '#1f2328',
      onAgent: '#ffffff',
      agentOnWhite: '#3b0764',
      diffAddBg: 'rgba(46, 160, 67, 0.22)',
      diffDelBg: 'rgba(248, 81, 73, 0.22)',
    })
  })
})
