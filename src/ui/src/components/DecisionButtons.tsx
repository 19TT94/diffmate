import styled from 'styled-components'

// Components
import { Button } from './ui/Button'

// Types
import type { HunkStatus } from '../types'

interface DecisionButtonsProps {
  // A step whose hunks disagree is 'pending': neither decision is shown.
  status: HunkStatus
  onSetStatus: (status: HunkStatus) => void
  // Quieter buttons, for one hunk inside a step.
  secondary?: boolean
}

// Approve, Reject and Reset. A decided hunk shows its status in place of that
// button, so the only action left is flipping it (or Reset).
export function DecisionButtons({
  status,
  onSetStatus,
  secondary = false,
}: DecisionButtonsProps) {
  return (
    <>
      {status === 'approved' ? (
        <Decision $status="approved">✓ Approved</Decision>
      ) : (
        <Button
          size="sm"
          variant={secondary ? 'ghost' : 'primary'}
          onClick={() => onSetStatus('approved')}
        >
          Approve
        </Button>
      )}
      {status === 'rejected' ? (
        <Decision $status="rejected">✗ Rejected</Decision>
      ) : (
        <Button
          size="sm"
          variant={secondary ? 'ghost' : 'secondary'}
          onClick={() => onSetStatus('rejected')}
        >
          Reject
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => onSetStatus('pending')}>
        Reset
      </Button>
    </>
  )
}

// Style Overrides
// Matches a small button's box so the toolbar doesn't shift on decide.
const Decision = styled.span<{ $status: 'approved' | 'rejected' }>`
  flex: none;
  padding: 2px ${({ theme }) => theme.spacing[2]};
  border: 1px solid currentColor;
  border-radius: ${({ theme }) => theme.radii.md};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  white-space: nowrap;
  color: ${({ $status, theme }) =>
    $status === 'approved' ? theme.colors.success : theme.colors.danger};
  background: color-mix(in srgb, currentColor 12%, transparent);
`
