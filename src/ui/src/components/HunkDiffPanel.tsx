import { useState } from 'react'
import type { ReactNode } from 'react'
import styled from 'styled-components'

// Components
import { Button } from './ui/Button'
import { Panel } from './ui/Panel'
import { ViewModeToggle } from './ui/ViewModeToggle'
import { FileEditor } from './FileEditor'
import { HunkDiff } from './HunkDiff'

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

// One hunk's diff, old vs new. Its larger view can switch to the whole file.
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
    <Panel
      className={className}
      title={title}
      name="diff"
      expandable
      actions={
        <>
          {controls}
          <ViewModeToggle layout={layout} onLayoutChange={onLayoutChange} />
        </>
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
    </Panel>
  )
}

// Style Overrides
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
