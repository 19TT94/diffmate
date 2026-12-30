import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

// Components
import { HunkView } from '../HunkView'

// Utils
import { renderWithTheme } from '../../test/render'

// Types
import type { Hunk } from '../../types'

function fixtureHunk(overrides: Partial<Hunk> = {}): Hunk {
  return {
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
    summary: null,
    comment: null,
    editedContent: null,
    ...overrides,
  }
}

function renderHunkView(
  overrides: Partial<Parameters<typeof HunkView>[0]> = {},
) {
  return renderWithTheme(
    <HunkView
      hunk={fixtureHunk()}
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
      {...overrides}
    />,
  )
}

describe('HunkView', () => {
  it('shows the file name in the toolbar with the full path on hover', () => {
    renderHunkView({ filePath: 'src/ui/src/components/ui/Button.tsx' })

    const name = document.querySelector(
      '[title="src/ui/src/components/ui/Button.tsx"]',
    )
    expect(name?.textContent).toBe('Button.tsx')
  })

  it('calls onSetStatus when Approve is clicked', async () => {
    const user = userEvent.setup()
    const onSetStatus = vi.fn()
    renderHunkView({ onSetStatus })

    const approveBtn = Array.from(document.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Approve',
    )!
    await user.click(approveBtn)

    expect(onSetStatus).toHaveBeenCalledWith('approved')
  })

  it('shows an approved hunk as a status, with Reject to flip it and Reset', async () => {
    const user = userEvent.setup()
    const onSetStatus = vi.fn()
    renderHunkView({ hunk: fixtureHunk({ status: 'approved' }), onSetStatus })

    const toolbar = screen.getByRole('toolbar', { name: 'Hunk actions' })
    expect(toolbar.textContent).toContain('✓ Approved')
    expect(screen.queryByRole('button', { name: /approve/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Reject' }))
    expect(onSetStatus).toHaveBeenCalledWith('rejected')
  })

  it('shows a rejected hunk as a status, with Approve to flip it and Reset', async () => {
    const user = userEvent.setup()
    const onSetStatus = vi.fn()
    renderHunkView({ hunk: fixtureHunk({ status: 'rejected' }), onSetStatus })

    const toolbar = screen.getByRole('toolbar', { name: 'Hunk actions' })
    expect(toolbar.textContent).toContain('✗ Rejected')
    expect(screen.queryByRole('button', { name: /reject/i })).toBeNull()
    expect(screen.getByRole('button', { name: 'Reset' })).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(onSetStatus).toHaveBeenCalledWith('approved')
  })

  it('keeps Approve, Reject and Reset buttons on a pending hunk', () => {
    renderHunkView()

    for (const name of ['Approve', 'Reject', 'Reset']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('renders the diff panel with removed rows on the old side and added rows on the new', async () => {
    renderHunkView({
      hunk: fixtureHunk({
        lines: [
          {
            type: 'del',
            content: 'removed',
            oldLineNumber: 1,
            newLineNumber: null,
          },
          {
            type: 'add',
            content: 'added',
            oldLineNumber: null,
            newLineNumber: 1,
          },
          {
            type: 'context',
            content: 'kept',
            oldLineNumber: 2,
            newLineNumber: 2,
          },
        ],
      }),
    })

    await waitFor(() => {
      expect(document.querySelectorAll('.cm-content').length).toBe(2)
    })
    const [oldColumn, newColumn] = document.querySelectorAll('.cm-content')
    expect(oldColumn!.textContent).toContain('removed')
    expect(oldColumn!.textContent).not.toContain('added')
    expect(newColumn!.textContent).toContain('added')
    expect(newColumn!.textContent).not.toContain('removed')
    expect(document.querySelector('.cm-diff-gutter-add')).not.toBeNull()
    expect(document.querySelector('.cm-diff-gutter-del')).not.toBeNull()
  })

  it('offers the whole file, read-only, from the diff in its larger view', async () => {
    const user = userEvent.setup()
    renderHunkView({ fileContent: 'one\ntwo\nthree' })

    expect(screen.queryByRole('region', { name: 'File' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'View full file' })).toBeNull()

    await user.click(
      screen.getByRole('button', { name: 'Open diff in a larger view' }),
    )
    await user.click(screen.getByRole('button', { name: 'View full file' }))

    const editor = await screen.findByTestId('cm-editable')
    await waitFor(() => {
      expect(editor.querySelector('.cm-content')).toHaveAttribute(
        'contenteditable',
        'false',
      )
    })
    expect(editor.textContent).toContain('one')
    expect(editor.textContent).toContain('three')
  })

  it('renders the hunk summary as the Explanation when present', () => {
    renderHunkView({
      hunk: fixtureHunk({
        summary:
          'Added size prop so toolbar buttons can stay compact without a one-off override.',
      }),
    })

    expect(document.body.textContent).toContain('Explanation')
    expect(document.body.textContent).toContain(
      'Added size prop so toolbar buttons can stay compact without a one-off override.',
    )
  })

  it('renders the Explanation as Markdown', () => {
    renderHunkView({
      hunk: fixtureHunk({ summary: 'Feeds `useGroups` into **Page**.' }),
    })

    const explanation = screen.getByRole('region', { name: /Explanation/ })
    expect(explanation.querySelector('code')).toHaveTextContent('useGroups')
    expect(explanation.querySelector('strong')).toHaveTextContent('Page')
  })

  it('marks a hunk with an unanswered question in its toolbar', () => {
    const { rerender } = renderHunkView({ hasOpenQuestions: true })
    const toolbar = () => screen.getByRole('toolbar', { name: 'Hunk actions' })
    expect(
      within(toolbar()).getByTitle('Waiting on an answer from the agent'),
    ).toHaveTextContent('?')

    rerender(
      <HunkView
        hunk={fixtureHunk()}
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
      />,
    )
    expect(
      within(toolbar()).queryByTitle('Waiting on an answer from the agent'),
    ).toBeNull()
    // Asking isn't a decision: the hunk is still pending.
    expect(
      within(toolbar()).getByRole('button', { name: 'Approve' }),
    ).toBeTruthy()
  })

  it('hides the summary block when summary is null', () => {
    renderHunkView({ hunk: fixtureHunk({ summary: null }) })

    expect(document.body.textContent).not.toContain('Summary')
  })

  it('keeps the toolbar outside the bordered diff panel', () => {
    renderHunkView()

    const toolbar = document.querySelector('[role="toolbar"]')!
    const diff = screen.getByRole('region', { name: 'Diff' })
    expect(diff.contains(toolbar)).toBe(false)
  })

  it('puts the side-by-side/inline toggle in the diff panel', () => {
    renderHunkView()

    const diff = screen.getByRole('region', { name: 'Diff' })
    expect(
      diff.querySelector('[role="group"][aria-label="Diff view"]'),
    ).not.toBeNull()
    expect(
      document
        .querySelector('[role="toolbar"]')!
        .querySelector('[aria-label="Diff view"]'),
    ).toBeNull()
  })

  it('scrolls both side-by-side columns together in one container', async () => {
    renderHunkView({ layout: 'side-by-side' })

    const scroll = screen.getByTestId('diff-scroll')
    await waitFor(() => {
      expect(scroll.querySelectorAll('.cm-editor')).toHaveLength(2)
    })
  })

  it('shows a single inline diff pane in the inline view', async () => {
    renderHunkView({ layout: 'inline' })

    const scroll = screen.getByTestId('diff-scroll')
    await waitFor(() => {
      expect(scroll.querySelectorAll('.cm-editor')).toHaveLength(1)
    })
  })

  it('reports layout changes from the view toggle', async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    renderHunkView({ layout: 'inline', onLayoutChange })

    await user.click(
      document.querySelector('button[title="Show old and new side by side"]')!,
    )
    await user.click(
      document.querySelector('button[title="Show one inline diff"]')!,
    )

    expect(onLayoutChange).toHaveBeenNthCalledWith(1, 'side-by-side')
    expect(onLayoutChange).toHaveBeenNthCalledWith(2, 'inline')
  })

  it('gives the diff panel its own collapse and larger-view buttons', () => {
    renderHunkView()

    expect(screen.getByRole('button', { name: 'Collapse diff' })).toBeTruthy()
    expect(
      screen.getByRole('button', { name: 'Open diff in a larger view' }),
    ).toBeTruthy()
  })
})
