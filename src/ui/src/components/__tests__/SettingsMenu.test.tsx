import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import styled, { useTheme } from 'styled-components'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Contexts
import { SettingsProvider } from '../../contexts/SettingsContext'

// Components
import { AgentContext } from '../AgentContext'
import { HunkView } from '../HunkView'
import { SettingsMenu } from '../SettingsMenu'

// Utils
import * as api from '../../lib/api'
import { diffTint } from '../../lib/settingsTheme'
import { stubSystemScheme } from '../../test/systemScheme'

// Styles
import { theme } from '../../styles/theme'

// Types
import type { Hunk, Settings } from '../../types'

vi.mock('../../lib/api', () => ({
  fetchSettings: vi.fn(),
  patchSettings: vi.fn(),
}))

function ThemeProbe() {
  const { colors } = useTheme()
  return (
    <output data-testid="probe">
      {colors.agent}|{colors.primary}|{colors.diffAddBg}
    </output>
  )
}

async function renderMenu(saved: Settings = {}) {
  vi.mocked(api.fetchSettings).mockResolvedValue(saved)
  render(
    <SettingsProvider>
      <button>outside</button>
      <SettingsMenu />
      <ThemeProbe />
    </SettingsProvider>,
  )
  await waitFor(() => expect(api.fetchSettings).toHaveBeenCalled())
  // Let the fetched settings land.
  await act(async () => {})
}

function cog(): HTMLElement {
  return screen.getByRole('button', { name: 'Settings' })
}

function dialog(): HTMLElement | null {
  return screen.queryByRole('dialog', { name: 'Display settings' })
}

describe('SettingsMenu', () => {
  beforeEach(() => {
    vi.mocked(api.fetchSettings).mockReset()
    vi.mocked(api.patchSettings).mockReset()
    vi.mocked(api.patchSettings).mockImplementation(async () => ({}))
  })

  it('opens from the cog and closes on a second click, Escape, or an outside click', async () => {
    const user = userEvent.setup()
    await renderMenu()
    expect(dialog()).toBeNull()

    await user.click(cog())
    expect(dialog()).not.toBeNull()
    expect(cog()).toHaveAttribute('aria-expanded', 'true')
    await user.click(cog())
    expect(dialog()).toBeNull()

    await user.click(cog())
    await user.keyboard('{Escape}')
    expect(dialog()).toBeNull()

    await user.click(cog())
    await user.click(screen.getByText('outside'))
    expect(dialog()).toBeNull()
  })

  it('shows the current colors and recolors live, saving once when the picker closes', async () => {
    const user = userEvent.setup()
    await renderMenu({ colors: { primary: '#222244' } })
    await user.click(cog())

    const agent = screen.getByLabelText('Agent card') as HTMLInputElement
    const primary = screen.getByLabelText('Primary') as HTMLInputElement
    expect(agent.value).toBe(theme.colors.agent)
    expect(primary.value).toBe('#222244')

    fireEvent.input(agent, { target: { value: '#123456' } })
    expect(screen.getByTestId('probe').textContent).toContain('#123456')
    expect(api.patchSettings).not.toHaveBeenCalled()

    fireEvent.change(agent, { target: { value: '#123456' } })
    expect(api.patchSettings).toHaveBeenCalledTimes(1)
    expect(api.patchSettings).toHaveBeenCalledWith({
      colors: { agent: '#123456' },
    })
  })

  it('has intensity sliders that recolor live and save once on release', async () => {
    const user = userEvent.setup()
    await renderMenu({ colors: { diffDelIntensity: 0.8 } })
    await user.click(cog())

    const added = screen.getByLabelText('Added lines') as HTMLInputElement
    const removed = screen.getByLabelText('Removed lines') as HTMLInputElement
    expect(added.value).toBe('30')
    expect(removed.value).toBe('80')

    fireEvent.input(added, { target: { value: '60' } })
    fireEvent.input(added, { target: { value: '70' } })
    expect(screen.getByTestId('probe').textContent).toContain(
      diffTint('add', 0.7),
    )
    expect(api.patchSettings).not.toHaveBeenCalled()

    const preview = screen.getByTestId('Added lines preview')
    expect(preview).toHaveAttribute('aria-hidden', 'true')
    expect(
      (preview.firstElementChild as HTMLElement).style.backgroundColor,
    ).toBe(diffTint('add', 0.7))

    fireEvent.change(added, { target: { value: '70' } })
    expect(api.patchSettings).toHaveBeenCalledTimes(1)
    expect(api.patchSettings).toHaveBeenCalledWith({
      colors: { diffAddIntensity: 0.7 },
    })
  })

  it('resets every color in one save and leaves the sidebar width alone', async () => {
    const user = userEvent.setup()
    await renderMenu({
      colors: { agent: '#123456', diffAddIntensity: 0.9 },
      fileListWidth: 360,
    })
    await user.click(cog())

    await user.click(screen.getByRole('button', { name: 'Reset colors' }))

    expect(api.patchSettings).toHaveBeenCalledTimes(1)
    expect(api.patchSettings).toHaveBeenCalledWith({ colors: null })
    expect(
      (screen.getByLabelText('Agent card') as HTMLInputElement).value,
    ).toBe(theme.colors.agent)
    expect(
      (screen.getByLabelText('Added lines') as HTMLInputElement).value,
    ).toBe('30')
  })

  it('moves focus into the popover on open and back to the cog on Escape', async () => {
    const user = userEvent.setup()
    await renderMenu()

    await user.click(cog())
    expect(document.activeElement).toBe(screen.getByLabelText('Agent card'))

    await user.keyboard('{Escape}')
    expect(document.activeElement).toBe(cog())
  })

  it('says the settings are saved for every review on this computer', async () => {
    const user = userEvent.setup()
    await renderMenu()
    await user.click(cog())

    expect(dialog()?.textContent).toMatch(
      /saved for every review on this computer/i,
    )
  })
})

const Surface = styled.div`
  background-color: ${({ theme }) => theme.colors.background};
`

describe('SettingsMenu mode', () => {
  it('Choosing Light or Dark overrides the system without remounting the app', async () => {
    const user = userEvent.setup()
    const system = stubSystemScheme(true)
    vi.mocked(api.fetchSettings).mockResolvedValue({})
    vi.mocked(api.patchSettings).mockResolvedValue({})
    render(
      <SettingsProvider>
        <Surface data-testid="surface">
          <input aria-label="draft" />
        </Surface>
        <SettingsMenu />
      </SettingsProvider>,
    )
    await act(async () => {})
    const background = () =>
      getComputedStyle(screen.getByTestId('surface')).backgroundColor
    const draft = screen.getByLabelText('draft')
    await user.type(draft, 'kept')
    await user.click(cog())
    const choice = (name: string) => screen.getByRole('radio', { name })
    expect(choice('System')).toBeChecked()

    await user.click(choice('Light'))
    expect(choice('Light')).toBeChecked()
    expect(background()).toBe('rgb(246, 248, 250)')
    expect(api.patchSettings).toHaveBeenLastCalledWith({ mode: 'light' })
    act(() => system.setDark(false))
    act(() => system.setDark(true))
    expect(background()).toBe('rgb(246, 248, 250)')

    act(() => system.setDark(false))
    await user.click(choice('Dark'))
    expect(background()).toBe('rgb(13, 17, 23)')
    expect(api.patchSettings).toHaveBeenLastCalledWith({ mode: 'dark' })

    await user.click(choice('System'))
    expect(background()).toBe('rgb(246, 248, 250)')
    expect(api.patchSettings).toHaveBeenLastCalledWith({ mode: 'system' })

    expect(screen.getByLabelText('draft')).toBe(draft)
    expect(draft).toHaveValue('kept')
    system.restore()
  })
})

const HUNK: Hunk = {
  id: 'a.txt@@hunk1',
  header: '@@ -1,1 +1,1 @@',
  oldStart: 1,
  oldLines: 1,
  newStart: 1,
  newLines: 1,
  lines: [
    { type: 'context', content: 'same', oldLineNumber: 1, newLineNumber: 1 },
  ],
  status: 'pending',
  summary: 'Why this hunk changed.',
  comment: null,
  editedContent: null,
}

describe('SettingsMenu card look', () => {
  it('Choosing a look in settings restyles both agent cards and saves it', async () => {
    const user = userEvent.setup()
    vi.mocked(api.fetchSettings).mockReset()
    vi.mocked(api.fetchSettings).mockResolvedValue({})
    vi.mocked(api.patchSettings).mockReset()
    vi.mocked(api.patchSettings).mockResolvedValue({})
    render(
      <SettingsProvider>
        <AgentContext mode="mcp" title="Title" summary="The summary." />
        <HunkView
          hunk={HUNK}
          filePath="a.ts"
          isFocused={false}
          onFocus={() => {}}
          onSetStatus={() => {}}
          fileContent={null}
          fileContentError={null}
          fileContentLoading={false}
          layout="side-by-side"
          onLayoutChange={() => {}}
          onPrev={null}
          onNext={null}
          position={{ index: 0, total: 1 }}
          hasOpenQuestions={false}
        />
        <input aria-label="draft" />
        <SettingsMenu />
      </SettingsProvider>,
    )
    await act(async () => {})
    const cards = () =>
      ['agent Title', 'agent Explanation'].map((name) =>
        screen.getByRole('region', { name }),
      )
    const styles = () =>
      cards().map((card) => {
        const { border, background } = getComputedStyle(card)
        return { border, background }
      })
    const before = styles()
    const summaryCard = cards()[0]
    const draft = screen.getByLabelText('draft')
    await user.type(draft, 'kept')
    await user.click(cog())
    const picker = screen.getByRole('combobox', { name: 'Card look' })
    expect(picker).toHaveValue('light')

    await user.selectOptions(picker, 'Blueprint')

    expect(picker).toHaveValue('blueprint')
    styles().forEach((style, index) => {
      expect(style).not.toEqual(before[index])
    })
    expect(api.patchSettings).toHaveBeenCalledTimes(1)
    expect(api.patchSettings).toHaveBeenCalledWith({ cardLook: 'blueprint' })

    await user.selectOptions(picker, 'Light')
    expect(styles()).toEqual(before)
    expect(cards()[0]).toBe(summaryCard)
    expect(screen.getByLabelText('draft')).toBe(draft)
    expect(draft).toHaveValue('kept')
  })
})
