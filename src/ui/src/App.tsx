import { useState } from 'react'
import styled from 'styled-components'

// Components
import { AgentContext } from './components/AgentContext'
import { ConversationDrawer } from './components/ConversationDrawer'
import { FileList } from './components/FileList'
import { HunkStepper } from './components/HunkStepper'
import { SubmitConfirm } from './components/SubmitConfirm'
import { TopBar } from './components/TopBar'

// Hooks
import {
  flattenHunks,
  flattenSteps,
  useReviewSession,
} from './hooks/useReviewSession'
import { useSettings } from './hooks/useSettings'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'

// Utils
import { adjacentHunkIds, findNextPendingHunkId } from './lib/hunkNav'
import { isOpen, openQuestionHunkIds, openQuestionPaths } from './lib/questions'

// Types
import type { DiffLayout, HunkStatus, ReviewFile } from './types'

const App = () => {
  const {
    session,
    focusedHunkId,
    setFocusedHunkId,
    setHunkStatus,
    askQuestion,
    sendingQuestions,
    submitReview,
  } = useReviewSession()
  const [diffLayout, setDiffLayout] = useState<DiffLayout>('side-by-side')
  const [conversationOpen, setConversationOpen] = useState(false)
  const [confirmingSubmit, setConfirmingSubmit] = useState(false)
  // Agent-led reviews hide the agent's routine hunks until asked.
  const [showAll, setShowAll] = useState(false)
  // Answers the reviewer has had the drawer open for; the rest are unseen.
  const [seenAnswerIds, setSeenAnswerIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  )
  const { settings, updateSettings } = useSettings()

  const questions = session?.questions ?? []
  const answeredIds = questions
    .filter((question) => !isOpen(question))
    .map((question) => question.id)
  const unseen = answeredIds.filter((id) => !seenAnswerIds.has(id)).length
  // While the drawer is open every answer is in view, so mark it seen.
  if (conversationOpen && unseen > 0) {
    setSeenAnswerIds(new Set(answeredIds))
  }
  const openQuestions = questions.filter(isOpen).length + sendingQuestions
  const allHunks = flattenHunks(session)
  const routineHunks = allHunks.filter((entry) => entry.hunk.tier === 'routine')
  const unreviewedRoutine = routineHunks.filter(
    (entry) => entry.hunk.status === 'pending',
  ).length
  // The confirm asks about open questions and unreviewed routine hunks;
  // once neither is left there's nothing to confirm.
  if (confirmingSubmit && openQuestions === 0 && unreviewedRoutine === 0) {
    setConfirmingSubmit(false)
  }

  const flatHunks = flattenHunks(session, showAll)
  const visibleFiles = (session?.files ?? [])
    .map((file) => ({
      ...file,
      hunks: file.hunks.filter((hunk) => showAll || hunk.tier !== 'routine'),
    }))
    .filter((file) => file.hunks.length > 0)
  const hunkIdsByFile = visibleFiles.map((file) =>
    file.hunks.map((hunk) => hunk.id),
  )
  const steps = flattenSteps(session, showAll)
  const focusedStep = steps.findIndex((step) =>
    step.some((entry) => entry.hunk.id === focusedHunkId),
  )
  // A focus on a hunk that just got hidden falls back to the first visible.
  const stepIndex = focusedStep === -1 ? 0 : focusedStep
  const currentStep = steps[stepIndex] ?? []
  const currentEntry = currentStep[0] ?? null
  // The focused hunk's file, which may not be the step's first.
  const currentPath =
    currentStep.find((entry) => entry.hunk.id === focusedHunkId)?.file.path ??
    currentEntry?.file.path ??
    null
  const { prev: prevHunkId, next: nextHunkId } = currentEntry
    ? adjacentHunkIds(
        steps.map((step) => step[0]!.hunk),
        currentEntry.hunk.id,
      )
    : { prev: null, next: null }

  function onSelectFile(index: number): void {
    const firstHunkId = hunkIdsByFile[index]?.[0]
    if (firstHunkId) setFocusedHunkId(firstHunkId)
  }

  function onFocusComment(hunkId: string): void {
    document.getElementById(`comment-${hunkId}`)?.focus()
  }

  // Decides every hunk of the step holding `hunkId`, then moves to the next
  // step with pending work, wrapping around. Setting the focus before the
  // writes land is safe: the re-fetch keeps it while it names a real hunk.
  function handleSetStatus(hunkId: string, status: HunkStatus): void {
    const step =
      steps.find((entries) =>
        entries.some((entry) => entry.hunk.id === hunkId),
      ) ?? currentStep
    // Each step stands in as its first hunk, pending if any of its hunks is.
    const next = findNextPendingHunkId(
      steps.map((entries) => ({
        ...entries[0]!.hunk,
        status: entries.some((entry) => entry.hunk.status === 'pending')
          ? 'pending'
          : entries[0]!.hunk.status,
      })),
      step[0]?.hunk.id ?? null,
    )
    if (next) setFocusedHunkId(next)
    for (const entry of step) setHunkStatus(entry.hunk.id, status)
  }

  function handleBulkSetStatus(file: ReviewFile, status: HunkStatus): void {
    const lastHunkId = file.hunks.at(-1)?.id ?? null
    const next = findNextPendingHunkId(
      flatHunks.map((entry) => entry.hunk),
      lastHunkId,
    )
    if (next) setFocusedHunkId(next)
    for (const hunk of file.hunks) setHunkStatus(hunk.id, status)
  }

  // Open questions get one confirm step; the agent answers them in its
  // summary instead.
  function requestSubmit(): void {
    if (openQuestions > 0 || unreviewedRoutine > 0) setConfirmingSubmit(true)
    else submitReview()
  }

  function confirmSubmit(): void {
    setConfirmingSubmit(false)
    submitReview()
  }

  useKeyboardShortcuts({
    hunkIdsByFile,
    stepHunkIds: steps.map((step) => step.map((entry) => entry.hunk.id)),
    focusedHunkId,
    onFocusHunk: setFocusedHunkId,
    onSetStatus: handleSetStatus,
    onFocusComment,
    onSubmit: requestSubmit,
  })

  if (!session) {
    return <Loading>Loading…</Loading>
  }

  // Submit tries to close the tab; this is what's left if the browser won't.
  if (session.reviewComplete) {
    return <Loading>Review sent to the agent. You can close this tab.</Loading>
  }

  const hasAgent = session.mode === 'mcp'
  const agentLed =
    hasAgent && allHunks.some((entry) => entry.hunk.tier === 'routine')

  return (
    <Shell>
      <TopBar
        hunks={flatHunks}
        scope={session.scope}
        reviewComplete={session.reviewComplete}
        onSubmit={requestSubmit}
        conversation={
          hasAgent
            ? {
                open: conversationOpen,
                unseen,
                waiting: openQuestions > 0 && !session.reviewEnded,
                onToggle: () => setConversationOpen((open) => !open),
              }
            : null
        }
        routine={
          agentLed
            ? {
                count: routineHunks.length,
                showAll,
                onToggle: () => setShowAll((value) => !value),
              }
            : null
        }
      />
      <Layout>
        <FileList
          files={visibleFiles}
          currentPath={currentPath}
          onSelectFile={onSelectFile}
          onBulkSetStatus={handleBulkSetStatus}
          width={settings.fileListWidth}
          onWidthChange={(width) => updateSettings({ fileListWidth: width })}
          openQuestionPaths={openQuestionPaths(session.files, questions)}
        />
        <FileView>
          <>
            <AgentContext
              mode={session.mode}
              title={session.title}
              summary={session.summary}
            />
            {session.files.length === 0 ? (
              <EmptyState>No changes to review.</EmptyState>
            ) : currentEntry ? (
              <HunkStepper
                file={currentEntry.file}
                hunk={currentEntry.hunk}
                others={currentStep.slice(1)}
                position={{ index: stepIndex, total: steps.length }}
                onPrev={prevHunkId ? () => setFocusedHunkId(prevHunkId) : null}
                onNext={nextHunkId ? () => setFocusedHunkId(nextHunkId) : null}
                onSetStatus={handleSetStatus}
                onSetHunkStatus={setHunkStatus}
                layout={diffLayout}
                onLayoutChange={setDiffLayout}
                hasOpenQuestions={currentStep.some((entry) =>
                  openQuestionHunkIds(questions).has(entry.hunk.id),
                )}
              />
            ) : (
              <EmptyState>
                Nothing to review — see the file list for status.
              </EmptyState>
            )}
          </>
        </FileView>
        {hasAgent && conversationOpen && (
          <ConversationDrawer
            questions={questions}
            files={session.files}
            focusedHunkId={focusedHunkId}
            ended={session.reviewEnded}
            onAsk={askQuestion}
            onSelectHunk={setFocusedHunkId}
            width={settings.conversationWidth}
            onWidthChange={(width) =>
              updateSettings({ conversationWidth: width })
            }
          />
        )}
      </Layout>
      {confirmingSubmit && (
        <SubmitConfirm
          openQuestions={openQuestions}
          unreviewedRoutine={unreviewedRoutine}
          onCancel={() => setConfirmingSubmit(false)}
          onConfirm={confirmSubmit}
        />
      )}
    </Shell>
  )
}

// Style Overrides
const Shell = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
`

const Layout = styled.div`
  flex: 1;
  display: flex;
  min-height: 0;
`

// The side panels shrink first; this keeps the diff readable when they can't.
const FileView = styled.main`
  flex: 1;
  min-width: 360px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: ${({ theme }) => theme.spacing[4]};
  /* Panels keep a minimum height; on a short window the column scrolls
     instead of crushing the code. */
  overflow-y: auto;
`

const EmptyState = styled.div`
  color: ${({ theme }) => theme.colors.muted};
  padding: ${({ theme }) => theme.spacing[8]};
  text-align: center;
`

const Loading = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: ${({ theme }) => theme.colors.muted};
`

export default App
