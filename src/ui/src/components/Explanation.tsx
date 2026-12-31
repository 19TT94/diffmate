import styled from 'styled-components'

// Components
import { Panel, PanelProse } from './ui/Panel'
import { Markdown } from './Markdown'

// Types
import type { Hunk } from '../types'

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

// The agent's bubble about a hunk; nothing when it wrote nothing.
export function Explanation({
  hunk,
  className,
}: {
  hunk: Hunk
  className?: string
}) {
  if (!hunk.commentary && hunk.summary === null) return null

  return (
    <ExplanationPanel
      className={className}
      tone="agent"
      badge="agent"
      name="explanation"
      title="Explanation"
    >
      <PanelProse>
        <Markdown>{commentaryMarkdown(hunk)}</Markdown>
      </PanelProse>
    </ExplanationPanel>
  )
}

// Style Overrides
// Shrinks before the code panels but never to a sliver; its body scrolls.
const ExplanationPanel = styled(Panel)`
  flex: 0 1 auto;
  min-height: 7rem;
  max-height: 40%;
`
