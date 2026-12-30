import { useEffect, useId, useRef } from 'react'
import styled from 'styled-components'

// Components
import { Button } from './ui/Button'

interface SubmitConfirmProps {
  openQuestions: number
  // Routine hunks the reviewer never opened; reported as unreviewed.
  unreviewedRoutine?: number
  onCancel: () => void
  onConfirm: () => void
}

// Asked before submitting while questions still wait on the agent; the
// agent answers them in its summary instead.
export function SubmitConfirm({
  openQuestions,
  unreviewedRoutine = 0,
  onCancel,
  onConfirm,
}: SubmitConfirmProps) {
  const messageId = useId()
  const confirmRef = useRef<HTMLButtonElement>(null)

  // Only on open: a later re-render mustn't pull focus off Cancel.
  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  const parts: string[] = []
  if (openQuestions > 0) {
    parts.push(
      openQuestions === 1
        ? "1 question hasn't been answered. The agent will answer it in its summary."
        : `${openQuestions} questions haven't been answered. The agent will answer them in its summary.`,
    )
  }
  if (unreviewedRoutine > 0) {
    parts.push(
      `${unreviewedRoutine} routine ${unreviewedRoutine === 1 ? 'hunk was' : 'hunks were'} never reviewed. They go back to the agent as unreviewed, not approved.`,
    )
  }
  const message = parts.join(' ')

  return (
    <>
      <Backdrop onClick={onCancel} />
      <Dialog role="alertdialog" aria-modal="true" aria-describedby={messageId}>
        <Message id={messageId}>{message}</Message>
        <Actions>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button ref={confirmRef} variant="primary" onClick={onConfirm}>
            Submit anyway
          </Button>
        </Actions>
      </Dialog>
    </>
  )
}

// Style Overrides
const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 40;
  background: ${({ theme }) => theme.colors.overlay};
`

const Dialog = styled.div`
  position: fixed;
  top: 30%;
  left: 50%;
  z-index: 50;
  width: min(28rem, 90vw);
  transform: translateX(-50%);
  padding: ${({ theme }) => theme.spacing[4]};
  border-radius: ${({ theme }) => theme.radii.md};
  background: ${({ theme }) => theme.colors.tertiary};
  box-shadow: 0 16px 48px ${({ theme }) => theme.colors.shadow};
`

const Message = styled.p`
  margin: 0 0 ${({ theme }) => theme.spacing[4]};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  color: ${({ theme }) => theme.colors.secondary};
`

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: ${({ theme }) => theme.spacing[2]};
`
