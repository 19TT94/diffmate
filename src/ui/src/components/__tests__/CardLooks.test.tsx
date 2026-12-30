import { render, screen } from '@testing-library/react'
import styled from 'styled-components'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Contexts
import { SettingsProvider } from '../../contexts/SettingsContext'

// Components
import { AgentContext } from '../AgentContext'
import { CodeEditor } from '../CodeEditor'
import { Markdown } from '../Markdown'
import { Button } from '../ui/Button'
import { Panel, PanelProse } from '../ui/Panel'

// Types
import type { CardLookId, Settings } from '../../types'

vi.mock('../../lib/api', () => ({
  fetchSettings: vi.fn(),
  patchSettings: vi.fn(),
}))

const LOOKS: CardLookId[] = ['light', 'dark', 'pop', 'blueprint', 'editorial']

const PAINT = [
  'color',
  'background',
  'border',
  'border-top',
  'border-bottom',
  'border-radius',
  'box-shadow',
  'outline',
  'font-family',
  'letter-spacing',
  'transform',
  'color-scheme',
]

function paint(elements: Iterable<Element>) {
  return Array.from(elements, (element) => {
    const style = getComputedStyle(element)
    return PAINT.map((property) => style.getPropertyValue(property))
  })
}

const Surface = styled.div`
  color: ${({ theme }) => theme.colors.secondary};
  background: ${({ theme }) => theme.colors.background};
`

// The settings are handed over as the served page does, so the first render
// already has them.
function renderCard(saved: Settings) {
  window.__DIFFMATE_SETTINGS__ = saved
  return render(
    <SettingsProvider>
      <AgentContext mode="mcp" title="Title" summary="Some `code`." />
    </SettingsProvider>,
  )
}

// The painted parts of the summary card.
function card() {
  const section = screen.getByRole('region', { name: 'agent Title' })
  const badge = screen.getByText('agent')
  const header = section.firstElementChild as HTMLElement
  const body = header.nextElementSibling as HTMLElement
  return { section, header, badge, body }
}

afterEach(() => {
  delete window.__DIFFMATE_SETTINGS__
})

describe('agent card looks', () => {
  it('With no saved look, the cards look as they do today', () => {
    renderCard({})

    const { section, header, badge, body } = card()
    expect(getComputedStyle(section).border).toBe('3px solid rgb(240, 101, 67)')
    expect(getComputedStyle(section).background).toBe('rgb(255, 255, 255)')
    expect(getComputedStyle(section).color).toBe('rgb(31, 35, 40)')
    expect(getComputedStyle(section).boxShadow).toBe('')
    expect(getComputedStyle(header).background).toBe('rgb(240, 101, 67)')
    expect(getComputedStyle(header).color).toBe('rgb(31, 35, 40)')
    expect(getComputedStyle(badge).background).toBe('rgb(255, 255, 255)')
    expect(getComputedStyle(badge).color).toBe('rgb(31, 35, 40)')
    expect(getComputedStyle(body).background).toBe('rgb(246, 248, 250)')
  })

  it('A look changes nothing outside the agent cards', () => {
    const outside = (cardLook: CardLookId) => {
      window.__DIFFMATE_SETTINGS__ = { cardLook }
      const view = render(
        <SettingsProvider>
          <Surface data-testid="outside">
            <Panel title="Diff" name="diff" badge="file">
              <PanelProse>
                <Markdown>
                  {'Some `code` and a [link](https://a.test).'}
                </Markdown>
              </PanelProse>
            </Panel>
            <Button variant="primary">Approve</Button>
            <CodeEditor filePath="a.ts" mode="editable" content="const a = 1" />
          </Surface>
          <AgentContext mode="mcp" title="Title" summary="Summary." />
        </SettingsProvider>,
      )
      const root = screen.getByTestId('outside')
      const painted = paint([root, ...root.querySelectorAll('*')])
      view.unmount()
      return painted
    }

    const usual = outside('light')
    for (const look of LOOKS) expect(outside(look)).toEqual(usual)
  })

  it('Light, Dark and Editorial follow the agent card color; Pop and Blueprint keep their own', () => {
    const painted = (cardLook: CardLookId, agent: string) => {
      const view = renderCard({ cardLook, colors: { agent } })
      const parts = paint(Object.values(card()))
      view.unmount()
      return parts
    }
    const follows = (look: CardLookId) =>
      JSON.stringify(painted(look, '#123456')) !==
      JSON.stringify(painted(look, '#abcdef'))

    expect(LOOKS.filter(follows)).toEqual(['light', 'dark', 'editorial'])
  })

  it('A chosen look stays the same in light and dark mode', () => {
    const painted = (cardLook: CardLookId, mode: 'light' | 'dark') => {
      const view = renderCard({ cardLook, mode })
      const { section, header, badge, body } = card()
      const code = screen.getByText('code')
      const parts = paint([section, header, badge, body, code])
      view.unmount()
      return parts
    }

    for (const look of LOOKS) {
      expect(painted(look, 'dark')).toEqual(painted(look, 'light'))
    }
  })
})
