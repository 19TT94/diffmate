import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'

// Contexts
import { SettingsProvider } from '../../contexts/SettingsContext'

// Components
import { SettingsMenu } from '../SettingsMenu'
import { SubmitConfirm } from '../SubmitConfirm'
import { Panel } from '../ui/Panel'

// Styles
import { buildTheme, defaultColors } from '../../styles/theme'

vi.mock('../../lib/api', () => ({
  fetchSettings: vi.fn(async () => ({})),
  patchSettings: vi.fn(),
}))

const themed = buildTheme({
  ...defaultColors,
  overlay: 'rgb(1, 2, 3)',
  shadow: 'rgb(4, 5, 6)',
  shadowSoft: 'rgb(7, 8, 9)',
})

describe('themed backdrops and shadows', () => {
  it('Dialog backdrops and popup shadows take their color from the theme', async () => {
    const user = userEvent.setup()
    render(
      <SettingsProvider>
        <ThemeProvider theme={themed}>
          <Panel title="Diff" name="diff" expandable>
            body
          </Panel>
          <SubmitConfirm
            openQuestions={1}
            onCancel={() => {}}
            onConfirm={() => {}}
          />
          <SettingsMenu />
        </ThemeProvider>
      </SettingsProvider>,
    )
    // Let the fetched settings land.
    await act(async () => {})

    await user.click(
      screen.getByRole('button', { name: 'Open diff in a larger view' }),
    )
    const panelBackdrop = screen.getByTestId('panel-backdrop')
    const panel = screen.getByRole('dialog', { name: 'Diff' })
    expect(getComputedStyle(panelBackdrop).background).toContain('rgb(1, 2, 3)')
    expect(getComputedStyle(panel).boxShadow).toContain('rgb(4, 5, 6)')

    const confirm = screen.getByRole('alertdialog')
    // The backdrop has no role; it sits just before its dialog.
    const confirmBackdrop = confirm.previousElementSibling as Element
    expect(getComputedStyle(confirmBackdrop).background).toContain(
      'rgb(1, 2, 3)',
    )
    expect(getComputedStyle(confirm).boxShadow).toContain('rgb(4, 5, 6)')

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const popover = screen.getByRole('dialog', { name: 'Display settings' })
    expect(getComputedStyle(popover).boxShadow).toContain('rgb(7, 8, 9)')
  })
})
