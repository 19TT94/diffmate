import { render, screen } from '@testing-library/react'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it } from 'vitest'

// Components
import { QuestionMarker } from '../QuestionMarker'

// Utils
import { contrastRatio } from '../../lib/color'

// Styles
import { darkTheme } from '../../styles/theme'

function toHex(rgb: string): string {
  const channels = rgb.match(/\d+/g) ?? []
  return `#${channels.map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`
}

describe('QuestionMarker', () => {
  it('The question marker stays readable in dark mode', () => {
    render(
      <ThemeProvider theme={darkTheme}>
        <QuestionMarker />
      </ThemeProvider>,
    )

    const marker = screen.getByTitle('Waiting on an answer from the agent')
    const text = toHex(getComputedStyle(marker).color)

    // WCAG's 4.5:1 for text, against the dark panel behind the marker.
    expect(
      contrastRatio(text, darkTheme.colors.tertiary),
    ).toBeGreaterThanOrEqual(4.5)
  })
})
