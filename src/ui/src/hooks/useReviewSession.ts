import { useCallback, useEffect, useState } from 'react'

// Utils
import {
  askQuestion as apiAskQuestion,
  connectEvents,
  fetchSession,
  setHunkComment as apiSetHunkComment,
  setHunkEditedContent as apiSetHunkEditedContent,
  setHunkStatus as apiSetHunkStatus,
  submitReview as apiSubmitReview,
} from '../lib/api'

// Types
import type {
  Hunk,
  HunkStatus,
  ReviewFile,
  ReviewSessionSummary,
} from '../types'

export interface FlatHunk {
  file: ReviewFile
  hunk: Hunk
}

// The agent's routine hunks are left out unless `showAll`.
export function flattenHunks(
  session: ReviewSessionSummary | null,
  showAll = true,
): FlatHunk[] {
  if (!session) return []
  return session.files.flatMap((file) =>
    file.hunks
      .filter((hunk) => showAll || hunk.tier !== 'routine')
      .map((hunk) => ({ file, hunk })),
  )
}

// The walkthrough's steps, each with its hunks in step order. Hidden routine
// hunks are dropped, then the steps left empty.
export function flattenSteps(
  session: ReviewSessionSummary | null,
  showAll = true,
): FlatHunk[][] {
  const flat = flattenHunks(session, showAll)
  if (!session?.steps) return flat.map((entry) => [entry])
  const byId = new Map(flat.map((entry) => [entry.hunk.id, entry]))
  return session.steps
    .map((step) => step.hunkIds.flatMap((id) => byId.get(id) ?? []))
    .filter((entries) => entries.length > 0)
}

export function useReviewSession() {
  const [session, setSession] = useState<ReviewSessionSummary | null>(null)
  const [focusedHunkId, setFocusedHunkId] = useState<string | null>(null)
  // Questions sent but not yet in `session`; they're open questions too.
  const [sendingQuestions, setSendingQuestions] = useState(0)

  const refresh = useCallback(async () => {
    const next = await fetchSession()
    setSession(next)
    setFocusedHunkId((current) => {
      const flat = flattenHunks(next)
      if (current && flat.some((entry) => entry.hunk.id === current)) {
        return current
      }
      return flat[0]?.hunk.id ?? null
    })
  }, [])

  useEffect(() => {
    // Intentional: fetch on mount, then re-fetch on every SSE bus event.
    // There's no data-fetching library in play here (diffmate skips
    // react-query to stay dependency-light for a small local tool), so the
    // initial load is a direct call rather than a `.then`-wrapped one.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
    const source = connectEvents(() => refresh())
    return () => source.close()
  }, [refresh])

  const setHunkStatus = useCallback(
    async (hunkId: string, status: HunkStatus) => {
      await apiSetHunkStatus(hunkId, status)
      await refresh()
    },
    [refresh],
  )

  const setHunkComment = useCallback(
    async (hunkId: string, comment: string | null) => {
      await apiSetHunkComment(hunkId, comment)
      await refresh()
    },
    [refresh],
  )

  const setHunkEditedContent = useCallback(
    async (hunkId: string, editedContent: string | null) => {
      await apiSetHunkEditedContent(hunkId, editedContent)
      await refresh()
    },
    [refresh],
  )

  const askQuestion = useCallback(
    async (hunkId: string | null, text: string) => {
      setSendingQuestions((count) => count + 1)
      try {
        await apiAskQuestion(hunkId, text)
        await refresh()
      } finally {
        setSendingQuestions((count) => count - 1)
      }
    },
    [refresh],
  )

  // The review goes back to the agent's chat, so the tab has nothing left
  // to do. Browsers may refuse to close a tab they didn't open by script;
  // the submitted screen covers that case.
  const submitReview = useCallback(async () => {
    await apiSubmitReview()
    window.close()
    await refresh()
  }, [refresh])

  return {
    session,
    focusedHunkId,
    setFocusedHunkId,
    setHunkStatus,
    setHunkComment,
    setHunkEditedContent,
    askQuestion,
    sendingQuestions,
    submitReview,
  }
}
