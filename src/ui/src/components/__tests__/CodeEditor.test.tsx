import { act, render } from '@testing-library/react'
import styled, { ThemeProvider } from 'styled-components'
import { describe, expect, it, vi } from 'vitest'

// Contexts
import { SettingsProvider } from '../../contexts/SettingsContext'

// Components
import { CodeEditor } from '../CodeEditor'
import { Markdown } from '../Markdown'

// Styles
import { theme } from '../../styles/theme'

// Types
import type { DiffLine } from '../../types'

vi.mock('../../lib/api', () => ({
  fetchSettings: vi.fn(),
  patchSettings: vi.fn(),
}))

// The text color editors inherit from the page (GlobalStyle's body rule).
const Page = styled.div`
  color: ${({ theme }) => theme.colors.secondary};
`

// The nearest value set on the element or an ancestor, as a browser would
// inherit it.
function inherited(element: Element | null, property: string): string {
  if (!element) return ''
  return (
    getComputedStyle(element).getPropertyValue(property) ||
    inherited(element.parentElement, property)
  )
}

// How every part of every editor on the page looks, in one mode.
async function editorLook(mode: 'light' | 'dark') {
  window.__DIFFMATE_SETTINGS__ = { mode }
  const { container, unmount } = render(
    <SettingsProvider>
      <Page data-testid="page">
        <CodeEditor
          filePath="a.ts"
          mode="diff"
          diffLines={lines}
          diffNumberSide="old"
        />
        <CodeEditor
          filePath="a.ts"
          mode="editable"
          content="const a = 1"
          hunkSpan={{ kind: 'span', startLine: 1, endLine: 1 }}
        />
        <Markdown>{'```\nplain\n```'}</Markdown>
      </Page>
    </SettingsProvider>,
  )
  await act(async () => {})
  const parts = Array.from(
    container.querySelectorAll('.cm-editor, .cm-editor *'),
  ).map((element) => ({
    // Without CodeMirror's generated class names, which differ per mount.
    part: element.className.replace(/\s*ͼ\S+/g, ''),
    background: getComputedStyle(element).backgroundColor,
    color: inherited(element, 'color'),
    scheme: inherited(element, 'color-scheme'),
  }))
  const pageText = inherited(
    container.querySelector('[data-testid="page"]'),
    'color',
  )
  unmount()
  delete window.__DIFFMATE_SETTINGS__
  return { parts, pageText }
}

const lines: DiffLine[] = [
  { type: 'del', content: 'old', oldLineNumber: 1, newLineNumber: null },
  { type: 'add', content: 'new', oldLineNumber: null, newLineNumber: 1 },
]

// CodeMirror mounts its theme rules as <style> text in jsdom.
function injectedCss(): string {
  return Array.from(document.querySelectorAll('style'))
    .map((style) => style.textContent ?? '')
    .join('\n')
}

describe('CodeEditor', () => {
  it('recolors diff rows when the theme diff colors change, without remounting', () => {
    const withColors = (diffAddBg: string, diffDelBg: string) => (
      <ThemeProvider
        theme={{ ...theme, colors: { ...theme.colors, diffAddBg, diffDelBg } }}
      >
        <CodeEditor
          filePath="a.ts"
          mode="diff"
          diffLines={lines}
          diffNumberSide="old"
        />
      </ThemeProvider>
    )
    const { container, rerender } = render(withColors('#aaffaa', '#ffaaaa'))
    const editor = container.querySelector('.cm-editor')

    rerender(withColors('#123456', '#654321'))

    expect(container.querySelector('.cm-editor')).toBe(editor)
    expect(injectedCss()).toContain('#123456')
    expect(injectedCss()).toContain('#654321')
  })

  it('Code panes look the same in light and dark mode', async () => {
    const light = await editorLook('light')
    const dark = await editorLook('dark')

    // The modes did differ around the editors.
    expect(dark.pageText).not.toBe(light.pageText)
    expect(light.parts.length).toBeGreaterThan(10)
    expect(dark.parts).toEqual(light.parts)
  })
})
