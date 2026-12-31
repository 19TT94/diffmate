import type { ReactNode } from 'react'
import styled from 'styled-components'

// Components
import { Button } from './ui/Button'
import { DecisionButtons } from './DecisionButtons'
import { Explanation } from './Explanation'
import { HunkDiffPanel } from './HunkDiffPanel'
import { QuestionMarker } from './QuestionMarker'

// Utils
import { splitPath } from '../lib/summary'

// Types
import type { DiffLayout, Hunk, HunkStatus } from '../types'

interface HunkViewProps {
  hunk: Hunk
  filePath: string
  isFocused: boolean
  onFocus: () => void
  onSetStatus: (status: HunkStatus) => void
  fileContent: string | null
  fileContentError: string | null
  fileContentLoading: boolean
  // Side-by-side columns or one inline diff.
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
  onPrev: (() => void) | null
  onNext: (() => void) | null
  // Zero-based position of this step in the walkthrough.
  position: { index: number; total: number }
  // An unanswered question is about this step.
  hasOpenQuestions: boolean
  // Replaces the single diff panel, for a step of several hunks.
  diffs?: ReactNode
  // What the decision buttons show; defaults to the hunk's own status.
  status?: HunkStatus
}

// A borderless toolbar over the agent's explanation, then the diff panel
// (old vs new, one scrollbar, or the whole file), headed by the file's path.
export function HunkView({
  hunk,
  filePath,
  isFocused,
  onFocus,
  onSetStatus,
  fileContent,
  fileContentError,
  fileContentLoading,
  layout,
  onLayoutChange,
  onPrev,
  onNext,
  position,
  hasOpenQuestions,
  diffs,
  status = hunk.status,
}: HunkViewProps) {
  return (
    <Container id={`hunk-${hunk.id}`} $focused={isFocused} onClick={onFocus}>
      <Toolbar role="toolbar" aria-label="Hunk actions">
        {diffs ? (
          <FileName>Grouped change</FileName>
        ) : (
          <FileName title={filePath}>{splitPath(filePath).name}</FileName>
        )}
        {hasOpenQuestions && <QuestionMarker />}
        <Button
          size="sm"
          variant="ghost"
          aria-label="Previous hunk"
          title="Previous hunk"
          disabled={!onPrev}
          onClick={() => onPrev?.()}
        >
          ‹
        </Button>
        <Position>
          Step {position.index + 1} of {position.total}
        </Position>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Next hunk"
          title="Next hunk"
          disabled={!onNext}
          onClick={() => onNext?.()}
        >
          ›
        </Button>
        <DecisionButtons status={status} onSetStatus={onSetStatus} />
      </Toolbar>

      <Explanation hunk={hunk} />

      {diffs ?? (
        <DiffPanel
          title={filePath}
          hunk={hunk}
          filePath={filePath}
          fileContent={fileContent}
          fileContentError={fileContentError}
          fileContentLoading={fileContentLoading}
          layout={layout}
          onLayoutChange={onLayoutChange}
        />
      )}
    </Container>
  )
}

// Style Overrides
const Container = styled.div<{ $focused: boolean }>`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing[3]};
  outline: ${({ $focused, theme }) => ($focused ? `2px solid ${theme.colors.primary}` : 'none')};
  outline-offset: 2px;
`

// No border or fill: it spans the column and reads as the hunk's header.
const Toolbar = styled.div`
  flex: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[2]};
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: ${({ theme }) => theme.fontSizes.xs};
`

const FileName = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  color: ${({ theme }) => theme.colors.secondary};
`

const Position = styled.span`
  flex: none;
  color: ${({ theme }) => theme.colors.muted};
  white-space: nowrap;
`

// Takes the column's remaining height; the panel's body scrolls.
const DiffPanel = styled(HunkDiffPanel)`
  flex: 1 1 auto;
  min-height: 10rem;
`
