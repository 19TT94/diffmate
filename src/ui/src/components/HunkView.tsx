import { useState } from 'react'
import styled from 'styled-components'

// Components
import { Button } from './ui/Button'
import { Panel, PanelProse } from './ui/Panel'
import { ViewModeToggle } from './ui/ViewModeToggle'
import { FileEditor } from './FileEditor'
import { HunkDiff } from './HunkDiff'
import { Markdown } from './Markdown'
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
  // Zero-based position of this hunk within its file.
  position: { index: number; total: number }
  // An unanswered question is about this hunk.
  hasOpenQuestions: boolean
}

// The agent's structured notes as labelled paragraphs, else its free-form
// summary.
function commentaryMarkdown(hunk: Hunk): string {
  const c = hunk.commentary
  if (!c) return hunk.summary ?? ''
  return [
    ['What', c.what],
    ['Context', c.context],
    ['Why', c.why],
    ['Tests', c.tests],
  ]
    .filter((part): part is [string, string] => part[1] !== null)
    .map(([label, text]) => `**${label}.** ${text}`)
    .join('\n\n')
}

// A borderless toolbar over the agent's explanation, then the diff panel
// (old vs new, one scrollbar). Its larger view can switch to the whole file.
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
}: HunkViewProps) {
  const [diffView, setDiffView] = useState<'diff' | 'file'>('diff')
  // The whole file in the larger diff view: read-only, scrolled to the hunk.
  const fullFile = fileContentLoading ? (
    <Placeholder>Loading file…</Placeholder>
  ) : fileContent === null ? (
    <Placeholder>{fileContentError ?? 'No content available.'}</Placeholder>
  ) : (
    <FileEditor
      content={fileContent}
      filePath={filePath}
      hunk={hunk}
      onDocChanged={() => {}}
      readOnly
    />
  )

  return (
    <Container id={`hunk-${hunk.id}`} $focused={isFocused} onClick={onFocus}>
      <Toolbar role="toolbar" aria-label="Hunk actions">
        <FileName title={filePath}>{splitPath(filePath).name}</FileName>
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
          {position.index + 1} of {position.total}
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
        {/* A decided hunk shows its status in place of that button, so the
            only action left is flipping it (or Reset). */}
        {hunk.status === 'approved' ? (
          <Decision $status="approved">✓ Approved</Decision>
        ) : (
          <Button
            size="sm"
            variant="primary"
            onClick={() => onSetStatus('approved')}
          >
            Approve
          </Button>
        )}
        {hunk.status === 'rejected' ? (
          <Decision $status="rejected">✗ Rejected</Decision>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onSetStatus('rejected')}
          >
            Reject
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onSetStatus('pending')}
        >
          Reset
        </Button>
      </Toolbar>

      {(hunk.commentary || hunk.summary !== null) && (
        <ExplanationPanel
          tone="agent"
          badge="agent"
          name="explanation"
          title="Explanation"
        >
          <PanelProse>
            <Markdown>{commentaryMarkdown(hunk)}</Markdown>
          </PanelProse>
        </ExplanationPanel>
      )}

      <DiffPanel
        title="Diff"
        name="diff"
        expandable
        actions={
          <ViewModeToggle layout={layout} onLayoutChange={onLayoutChange} />
        }
        expandedActions={
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={diffView === 'file'}
            title="Switch between this hunk's diff and the whole file, opened at the hunk"
            onClick={() => setDiffView(diffView === 'file' ? 'diff' : 'file')}
          >
            {diffView === 'file' ? 'Show diff' : 'View full file'}
          </Button>
        }
      >
        {(expanded) =>
          expanded && diffView === 'file' ? (
            <FullFile>{fullFile}</FullFile>
          ) : (
            <HunkDiff hunk={hunk} filePath={filePath} layout={layout} />
          )
        }
      </DiffPanel>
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

// Matches a small button's box so the toolbar doesn't shift on decide.
const Decision = styled.span<{ $status: 'approved' | 'rejected' }>`
  flex: none;
  padding: 2px ${({ theme }) => theme.spacing[2]};
  border: 1px solid currentColor;
  border-radius: ${({ theme }) => theme.radii.md};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  white-space: nowrap;
  color: ${({ $status, theme }) =>
    $status === 'approved' ? theme.colors.success : theme.colors.danger};
  background: color-mix(in srgb, currentColor 12%, transparent);
`

// Shrinks before the code panels but never to a sliver; its body scrolls.
const ExplanationPanel = styled(Panel)`
  flex: 0 1 auto;
  min-height: 7rem;
  max-height: 40%;
`

const FullFile = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
`

// Takes the column's remaining height; the panel's body scrolls.
const DiffPanel = styled(Panel)`
  flex: 1 1 auto;
  min-height: 10rem;
`

const Placeholder = styled.div`
  flex: 1;
  height: 100%;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.muted};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`
