import { Fragment } from 'react'
import styled from 'styled-components'

// Components
import { DecisionButtons } from './DecisionButtons'
import { Explanation } from './Explanation'
import { HunkDiffPanel } from './HunkDiffPanel'
import { HunkView } from './HunkView'

// Hooks
import { useFileContent } from '../hooks/useFileContent'
import type { FlatHunk } from '../hooks/useReviewSession'

// Types
import type { DiffLayout, Hunk, HunkStatus, ReviewFile } from '../types'

interface HunkStepperProps {
  // The step's first hunk, whose commentary heads the step.
  file: ReviewFile
  hunk: Hunk
  // The step's other hunks, in order.
  others?: FlatHunk[]
  // Zero-based position of the step in the walkthrough.
  position: { index: number; total: number }
  onPrev: (() => void) | null
  onNext: (() => void) | null
  // Decides the whole step.
  onSetStatus: (hunkId: string, status: HunkStatus) => void
  // Decides one hunk of a step of several.
  onSetHunkStatus?: (hunkId: string, status: HunkStatus) => void
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
  hasOpenQuestions: boolean
}

export function HunkStepper({
  file,
  hunk,
  others = [],
  position,
  onPrev,
  onNext,
  onSetStatus,
  onSetHunkStatus,
  layout,
  onLayoutChange,
  hasOpenQuestions,
}: HunkStepperProps) {
  const {
    content: fileContent,
    error: fileContentError,
    loading: fileContentLoading,
  } = useFileContent(file.path)
  const entries = [{ file, hunk }, ...others]
  // The step is only decided once all its hunks agree.
  const status = entries.every((entry) => entry.hunk.status === hunk.status)
    ? hunk.status
    : 'pending'

  return (
    <Wrap>
      {/* Keyed by file, not hunk: the whole-file editor must survive hunk
          stepping. The old-side strip remounts per hunk on its own. */}
      <HunkView
        key={file.path}
        hunk={hunk}
        filePath={file.path}
        isFocused={false}
        onFocus={() => {}}
        status={status}
        onSetStatus={(next) => onSetStatus(hunk.id, next)}
        fileContent={fileContent}
        fileContentError={fileContentError}
        fileContentLoading={fileContentLoading}
        layout={layout}
        onLayoutChange={onLayoutChange}
        onPrev={onPrev}
        onNext={onNext}
        hasOpenQuestions={hasOpenQuestions}
        diffs={
          others.length > 0 ? (
            <Diffs>
              {entries.map((entry, index) => (
                <Fragment key={entry.hunk.id}>
                  {index > 0 && <StepExplanation hunk={entry.hunk} />}
                  <StepDiff
                    {...entry}
                    layout={layout}
                    onLayoutChange={onLayoutChange}
                    onSetStatus={onSetHunkStatus}
                  />
                </Fragment>
              ))}
            </Diffs>
          ) : null
        }
        position={position}
      />
    </Wrap>
  )
}

function StepDiff({
  file,
  hunk,
  layout,
  onLayoutChange,
  onSetStatus,
}: FlatHunk & {
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
  onSetStatus?: (hunkId: string, status: HunkStatus) => void
}) {
  const { content, error, loading } = useFileContent(file.path)

  return (
    <StepDiffPanel
      title={file.path}
      hunk={hunk}
      filePath={file.path}
      fileContent={content}
      fileContentError={error}
      fileContentLoading={loading}
      layout={layout}
      onLayoutChange={onLayoutChange}
      controls={
        onSetStatus && (
          <DecisionButtons
            secondary
            status={hunk.status}
            onSetStatus={(status) => onSetStatus(hunk.id, status)}
          />
        )
      }
    />
  )
}

// Style Overrides
const Diffs = styled.div`
  flex: 1 1 auto;
  min-height: 10rem;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  overflow-y: auto;
`

// Keeps its own height in the scrolling stack.
const StepExplanation = styled(Explanation)`
  flex: none;
  min-height: 0;
  max-height: 12rem;
`

// Each takes its diff's height, up to a point; the stack scrolls.
const StepDiffPanel = styled(HunkDiffPanel)`
  flex: none;
  max-height: 24rem;

  /* In a narrow column the controls wrap below the path, not over it. */
  > div:first-of-type {
    flex-wrap: wrap;
  }

  h3 {
    min-width: min(12rem, 100%);
  }
`

const Wrap = styled.div`
  flex: 1;
  min-height: 0;
  max-width: 100%;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
`
