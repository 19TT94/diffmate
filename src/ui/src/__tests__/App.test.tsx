import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Contexts
import { SettingsProvider } from '../contexts/SettingsContext'

// Components
import App from '../App'

// Utils
import * as api from '../lib/api'

// Types
import type { Hunk, HunkStatus, Question, ReviewSessionSummary } from '../types'

vi.mock('../lib/api', () => ({
  fetchSession: vi.fn(),
  connectEvents: vi.fn(),
  askQuestion: vi.fn(),
  submitReview: vi.fn(),
  setHunkStatus: vi.fn(),
  setHunkComment: vi.fn(),
  setHunkEditedContent: vi.fn(),
  fetchFileContent: vi.fn(),
  fetchSettings: vi.fn(),
  patchSettings: vi.fn(),
}))

function fixtureSession(
  overrides: Partial<ReviewSessionSummary> = {},
): ReviewSessionSummary {
  return {
    id: 's1',
    mode: 'mcp',
    scope: {},
    title: null,
    summary: null,
    reviewComplete: false,
    reviewEnded: false,
    readOnly: false,
    questions: [],
    files: [
      {
        path: 'a.ts',
        oldPath: null,
        status: 'modified',
        binary: false,
        notes: null,
        hunks: [
          {
            id: 'a.ts@@1',
            header: '@@ -1,1 +1,1 @@',
            oldStart: 1,
            oldLines: 1,
            newStart: 1,
            newLines: 1,
            lines: [
              {
                type: 'context',
                content: 'same',
                oldLineNumber: 1,
                newLineNumber: 1,
              },
            ],
            status: 'pending',
            summary: null,
            comment: null,
            editedContent: null,
          },
        ],
      },
    ],
    ...overrides,
  }
}

function question(overrides: Partial<Question> = {}): Question {
  return {
    id: 'q1',
    hunkId: 'a.ts@@1',
    text: 'Why?',
    askedAt: 1,
    answer: null,
    answeredAt: null,
    ...overrides,
  }
}

let onServerEvent: () => void = () => {}

// Serves `next` from now on and replays an SSE event, as the server would
// after a question is answered.
async function pushSession(next: ReviewSessionSummary): Promise<void> {
  vi.mocked(api.fetchSession).mockResolvedValue(next)
  await act(async () => onServerEvent())
}

async function renderApp(session: ReviewSessionSummary) {
  vi.mocked(api.fetchSession).mockResolvedValue(session)
  render(
    <SettingsProvider>
      <App />
    </SettingsProvider>,
  )
  await screen.findByRole('toolbar', { name: 'Hunk actions' })
}

const conversationButton = () =>
  screen.getByRole('button', { name: /^Conversation/ })
const drawer = () =>
  screen.queryByRole('complementary', { name: 'Conversation' })

beforeEach(() => {
  vi.clearAllMocks()
  // jsdom really closes its window, tearing down the document.
  vi.spyOn(window, 'close').mockImplementation(() => {})
  vi.mocked(api.connectEvents).mockImplementation((onEvent) => {
    onServerEvent = onEvent
    return { close: () => {} } as EventSource
  })
  vi.mocked(api.fetchSettings).mockResolvedValue({})
  vi.mocked(api.patchSettings).mockResolvedValue({})
  vi.mocked(api.fetchFileContent).mockResolvedValue({ content: 'same' })
  vi.mocked(api.submitReview).mockResolvedValue()
  vi.mocked(api.askQuestion).mockResolvedValue()
})

describe('App conversation', () => {
  it('toggles a drawer beside the review from the "?" button, starting closed', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession())
    expect(drawer()).toBeNull()

    await user.click(conversationButton())
    expect(drawer()).not.toBeNull()
    expect(conversationButton()).toHaveAttribute('aria-expanded', 'true')
    // Beside the review, not over it: same layout row as the file view.
    expect(drawer()!.parentElement).toBe(screen.getByRole('main').parentElement)
    expect(screen.queryByRole('dialog')).toBeNull()

    await user.click(conversationButton())
    expect(drawer()).toBeNull()
  })

  it('has no conversation button in a CLI review', async () => {
    await renderApp(fixtureSession({ mode: 'cli' }))

    expect(screen.queryByRole('button', { name: /^Conversation/ })).toBeNull()
  })

  it('sends a question from the drawer to the server', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession())

    await user.click(conversationButton())
    await user.type(
      screen.getByRole('textbox', { name: 'Question' }),
      'Why?{Enter}',
    )

    expect(api.askQuestion).toHaveBeenCalledWith('a.ts@@1', 'Why?')
  })

  it('badges unseen answers and dots waiting questions without opening the drawer', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession({ questions: [question()] }))
    expect(
      within(conversationButton()).getByTitle('Waiting for answers'),
    ).toBeTruthy()

    await pushSession(
      fixtureSession({
        questions: [question({ answer: 'Because.', answeredAt: 2 })],
      }),
    )
    await waitFor(() => {
      expect(
        within(conversationButton()).getByTitle('1 new answer'),
      ).toHaveTextContent('1')
    })
    expect(
      within(conversationButton()).queryByTitle('Waiting for answers'),
    ).toBeNull()
    expect(drawer()).toBeNull()

    await user.click(conversationButton())
    await user.click(conversationButton())
    expect(within(conversationButton()).queryByTitle('1 new answer')).toBeNull()
  })

  it('marks the hunk and its file row while a question waits', async () => {
    await renderApp(fixtureSession({ questions: [question()] }))

    const marker = 'Waiting on an answer from the agent'
    expect(
      within(screen.getByRole('toolbar', { name: 'Hunk actions' })).getByTitle(
        marker,
      ),
    ).toBeTruthy()
    expect(
      within(
        screen.getByRole('navigation', { name: 'Changed files' }),
      ).getByTitle(marker),
    ).toBeTruthy()
  })
})

describe('App submit', () => {
  it('confirms before submitting with unanswered questions', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession({ questions: [question()] }))

    await user.click(screen.getByRole('button', { name: /Submit review/ }))
    const confirm = screen.getByRole('alertdialog')
    expect(confirm).toHaveTextContent(
      "1 question hasn't been answered. The agent will answer it in its summary.",
    )

    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(api.submitReview).not.toHaveBeenCalled()

    await user.keyboard('{Meta>}{Enter}{/Meta}')
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Submit anyway',
      }),
    )
    expect(api.submitReview).toHaveBeenCalledTimes(1)
  })

  it('counts a question the server has not confirmed yet', async () => {
    const user = userEvent.setup()
    vi.mocked(api.askQuestion).mockReturnValue(new Promise(() => {}))
    await renderApp(fixtureSession())

    await user.click(conversationButton())
    await user.type(
      screen.getByRole('textbox', { name: 'Question' }),
      'Why?{Enter}',
    )
    await user.click(screen.getByRole('button', { name: /Submit review/ }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      "1 question hasn't been answered.",
    )
    expect(api.submitReview).not.toHaveBeenCalled()
  })

  it('keeps focus where the reviewer put it while the confirm is open', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession({ questions: [question()] }))

    await user.click(screen.getByRole('button', { name: /Submit review/ }))
    const cancel = within(screen.getByRole('alertdialog')).getByRole('button', {
      name: 'Cancel',
    })
    cancel.focus()
    await pushSession(
      fixtureSession({ questions: [question(), question({ id: 'q2' })] }),
    )

    await waitFor(() => {
      expect(screen.getByRole('alertdialog')).toHaveTextContent('2 questions')
    })
    expect(cancel).toHaveFocus()
  })

  it('closes the confirm without submitting once the last answer arrives', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession({ questions: [question()] }))

    await user.click(screen.getByRole('button', { name: /Submit review/ }))
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    await pushSession(
      fixtureSession({
        questions: [question({ answer: 'Because.', answeredAt: 2 })],
      }),
    )

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })
    expect(api.submitReview).not.toHaveBeenCalled()
    expect(screen.getByRole('toolbar', { name: 'Hunk actions' })).toBeTruthy()
  })

  it('submits straight away with no open questions', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession())

    await user.click(screen.getByRole('button', { name: /Submit review/ }))

    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(api.submitReview).toHaveBeenCalledTimes(1)
  })

  it('closes the tab after submitting, or says it can be closed', async () => {
    const user = userEvent.setup()
    await renderApp(fixtureSession())
    vi.mocked(api.fetchSession).mockResolvedValue(
      fixtureSession({ reviewComplete: true }),
    )

    await user.click(screen.getByRole('button', { name: /Submit review/ }))

    await waitFor(() => expect(window.close).toHaveBeenCalled())
    expect(
      await screen.findByText(
        'Review sent to the agent. You can close this tab.',
      ),
    ).toBeTruthy()
    expect(screen.queryByRole('toolbar', { name: 'Hunk actions' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Submit review/ })).toBeNull()
  })
})

describe('App branch review', () => {
  it('shows the branch against its base, plus its worktree', async () => {
    await renderApp(
      fixtureSession({
        scope: { branch: 'feat/x', base: 'main', worktree: '/repos/x-wt' },
      }),
    )

    const banner = screen.getByRole('banner')
    expect(banner).toHaveTextContent('feat/x → main')
    expect(banner).toHaveTextContent('/repos/x-wt')
  })

  it('shows no branch for a review of the current changes', async () => {
    await renderApp(fixtureSession())

    expect(screen.getByRole('banner')).not.toHaveTextContent('→')
  })

  it('still takes decisions on a read-only review', async () => {
    const user = userEvent.setup()
    await renderApp(
      fixtureSession({
        scope: { branch: 'feat/x', base: 'main', worktree: null },
        readOnly: true,
      }),
    )

    await user.click(screen.getByRole('button', { name: /^Approve/ }))
    expect(api.setHunkStatus).toHaveBeenCalledWith('a.ts@@1', 'approved')
  })
})

describe('App dark mode', () => {
  it('The explanation and summary cards stay light in dark mode', async () => {
    vi.mocked(api.fetchSettings).mockResolvedValue({ mode: 'dark' })
    const session = fixtureSession({
      title: 'Rework',
      summary: 'Renamed `load`.',
    })
    session.files[0]!.hunks[0]!.summary = 'Keeps `same` as it was.'
    await renderApp(session)

    const styles = (element: Element) => getComputedStyle(element)
    // The nearest text color set on the element or an ancestor.
    const textColor = (element: Element): string =>
      styles(element).color || textColor(element.parentElement!)
    // The review around the cards is dark.
    expect(
      styles(screen.getByRole('navigation', { name: 'Changed files' }))
        .backgroundColor,
    ).toBe('rgb(13, 17, 23)')

    for (const [name, word] of [
      ['agent Rework', 'load'],
      ['agent Explanation', 'same'],
    ] as const) {
      const card = screen.getByRole('region', { name })
      const code = within(card).getByText(word, { selector: 'code' })
      const body = code.closest('[id]')!
      expect(styles(card).backgroundColor).toBe('rgb(255, 255, 255)')
      expect(styles(card).getPropertyValue('color-scheme')).toBe('light')
      expect(styles(body).backgroundColor).toBe('rgb(246, 248, 250)')
      expect(styles(code).backgroundColor).toBe('rgb(246, 248, 250)')
      expect(textColor(code.parentElement!)).toBe('rgb(31, 35, 40)')
      // Text that sets no color of its own, like the body around the prose.
      expect(textColor(body)).toBe('rgb(31, 35, 40)')
    }
  })
})

// Three hunks over two files. The first step groups a.ts's hunk with b.ts's
// first one; b.ts's second hunk is a step of its own.
function groupedSession(
  overrides: Partial<ReviewSessionSummary> = {},
  statuses: Record<string, HunkStatus> = {},
  notes: Record<string, string> = {},
): ReviewSessionSummary {
  const base = fixtureSession()
  const file = base.files[0]!
  const hunk = (id: string, what?: string): Hunk => {
    const note = notes[id] ?? what
    return {
      ...file.hunks[0]!,
      id,
      status: statuses[id] ?? 'pending',
      commentary: note
        ? { what: note, context: null, why: null, tests: null }
        : null,
    }
  }
  return {
    ...base,
    files: [
      { ...file, path: 'a.ts', hunks: [hunk('a1', 'Adds the loader.')] },
      {
        ...file,
        path: 'b.ts',
        hunks: [hunk('b1'), hunk('b2', 'Unrelated fix.')],
      },
    ],
    steps: [{ hunkIds: ['a1', 'b1'] }, { hunkIds: ['b2'] }],
    ...overrides,
  }
}

const stepBar = () =>
  within(screen.getByRole('toolbar', { name: 'Hunk actions' }))
const diffOf = (path: string) =>
  within(screen.getByRole('region', { name: path }))
const explanation = () =>
  screen.getByRole('region', { name: 'agent Explanation' })
const fileRow = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Changed files' })).getByText(
    name,
  )

describe('App grouped steps', () => {
  it('A grouped step shows one explanation above each diff and its file path', async () => {
    await renderApp(groupedSession())

    expect(
      screen.getAllByRole('region', { name: 'agent Explanation' }),
    ).toHaveLength(1)
    expect(explanation()).toHaveTextContent('Adds the loader.')
    for (const path of ['a.ts', 'b.ts']) {
      expect(
        explanation().compareDocumentPosition(
          screen.getByRole('region', { name: path }),
        ),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    }
  })

  it("A later entry's explanation shows above its own diff", async () => {
    await renderApp(groupedSession({}, {}, { b1: 'Calls it.' }))

    const [first, later] = screen.getAllByRole('region', {
      name: 'agent Explanation',
    })
    expect(first).toHaveTextContent('Adds the loader.')
    expect(later).toHaveTextContent('Calls it.')
    const follows = (before: Element, after: Element) =>
      expect(before.compareDocumentPosition(after)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    follows(screen.getByRole('region', { name: 'a.ts' }), later!)
    follows(later!, screen.getByRole('region', { name: 'b.ts' }))
  })

  it('Approving a step approves every hunk in it', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession())

    await user.click(stepBar().getByRole('button', { name: 'Approve' }))

    expect(vi.mocked(api.setHunkStatus).mock.calls).toEqual([
      ['a1', 'approved'],
      ['b1', 'approved'],
    ])
  })

  it('Rejecting one diff leaves the rest of its step alone', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession())

    await user.click(diffOf('b.ts').getByRole('button', { name: 'Reject' }))

    expect(vi.mocked(api.setHunkStatus).mock.calls).toEqual([
      ['b1', 'rejected'],
    ])
    // Still on the same step.
    expect(explanation()).toHaveTextContent('Adds the loader.')
  })

  it('Prev, Next and the counter move by step', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession())
    const next = () => stepBar().getByRole('button', { name: 'Next hunk' })

    expect(stepBar().getByText('Step 1 of 2')).toBeTruthy()
    await user.click(next())
    expect(stepBar().getByText('Step 2 of 2')).toBeTruthy()
    expect(explanation()).toHaveTextContent('Unrelated fix.')
    expect(next()).toBeDisabled()

    await user.click(stepBar().getByRole('button', { name: 'Previous hunk' }))
    expect(stepBar().getByText('Step 1 of 2')).toBeTruthy()

    await user.keyboard('{Meta>}{ArrowRight}{/Meta}')
    expect(stepBar().getByText('Step 2 of 2')).toBeTruthy()
  })

  it('Selecting a file opens the step with its first visible hunk', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession())

    // b.ts's first hunk is in the first step, though b.ts has a later one.
    await user.click(stepBar().getByRole('button', { name: 'Next hunk' }))
    await user.click(fileRow('b.ts'))

    expect(stepBar().getByText('Step 1 of 2')).toBeTruthy()
    expect(explanation()).toHaveTextContent('Adds the loader.')
  })

  it('The a and r keys decide the whole step', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession({ steps: [{ hunkIds: ['a1', 'b1'] }] }))

    await user.keyboard('a')
    await user.keyboard('r')

    expect(vi.mocked(api.setHunkStatus).mock.calls).toEqual([
      ['a1', 'approved'],
      ['b1', 'approved'],
      ['a1', 'rejected'],
      ['b1', 'rejected'],
    ])
  })

  it('Deciding a step moves to the next step with pending hunks', async () => {
    const user = userEvent.setup()
    await renderApp(groupedSession())

    await user.click(stepBar().getByRole('button', { name: 'Approve' }))

    // Not b1: it's part of the step just decided.
    expect(stepBar().getByText('Step 2 of 2')).toBeTruthy()
  })
})
