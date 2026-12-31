import { useState } from 'react'
import type { ReactNode } from 'react'
import styled from 'styled-components'

// Components
import { Button } from './ui/Button'
import { Panel } from './ui/Panel'
import { ViewModeToggle } from './ui/ViewModeToggle'
import { FileEditor } from './FileEditor'
import { HunkDiff } from './HunkDiff'

// Utils
import { isAddOnlyHunk } from '../lib/cmReview'

// Types
import type { DiffLayout, Hunk } from '../types'

export interface HunkDiffPanelProps {
  title: string
  hunk: Hunk
  filePath: string
  fileContent: string | null
  fileContentError: string | null
  fileContentLoading: boolean
  layout: DiffLayout
  onLayoutChange: (layout: DiffLayout) => void
  // Extra header controls, before the layout toggle.
  controls?: ReactNode
  className?: string
}

// One hunk's diff, old vs new, or the whole file. A hunk that only adds lines
// opens on the file; others offer it from the larger view.
export function HunkDiffPanel({
  title,
  hunk,
  filePath,
  fileContent,
  fileContentError,
  fileContentLoading,
  layout,
  onLayoutChange,
  controls,
  className,
}: HunkDiffPanelProps) {
  // The view picked by hand, for that hunk only.
  const [choice, setChoice] = useState<{
    hunkId: string
    view: 'diff' | 'file'
  } | null>(null)
  // Without the file's content there is nothing to open on, so show the diff.
  const addOnly =
    isAddOnlyHunk(hunk) && (fileContentLoading || fileContent !== null)
  const diffView =
    choice?.hunkId === hunk.id ? choice.view : addOnly ? 'file' : 'diff'
  // The whole file: read-only, scrolled to the hunk.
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

  // In the header of an add-only hunk; other hunks keep it in the larger view.
  const viewToggle = (
    <Button
      size="sm"
      variant="secondary"
      aria-pressed={diffView === 'file'}
      title="Switch between this hunk's diff and the whole file, opened at the hunk"
      onClick={() =>
        setChoice({
          hunkId: hunk.id,
          view: diffView === 'file' ? 'diff' : 'file',
        })
      }
    >
      {diffView === 'file' ? 'Show diff' : 'View full file'}
    </Button>
  )

  return (
    <Panel
      className={className}
      title={
        <Path title={title}>
          <bdi dir="ltr">{title}</bdi>
        </Path>
      }
      name="diff"
      expandable
      actions={
        <>
          {controls}
          {addOnly && viewToggle}
          {!(addOnly && diffView === 'file') && (
            <ViewModeToggle layout={layout} onLayoutChange={onLayoutChange} />
          )}
        </>
      }
      expandedActions={!addOnly && viewToggle}
    >
      {(expanded) =>
        diffView === 'file' && (addOnly || expanded) ? (
          <FullFile>{fullFile}</FullFile>
        ) : (
          <HunkDiff hunk={hunk} filePath={filePath} layout={layout} />
        )
      }
    </Panel>
  )
}

// Style Overrides
// A long path is cut at the front, so the file name stays readable: the box
// runs right to left to put the ellipsis there, and the <bdi> keeps the path
// itself left to right.
const Path = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
`

const FullFile = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
`

const Placeholder = styled.div`
  flex: 1;
  height: 100%;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing[4]};
  color: ${({ theme }) => theme.colors.muted};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`
