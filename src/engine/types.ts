export type LineType = 'context' | 'add' | 'del'

export interface Line {
  type: LineType
  content: string
  oldLineNumber: number | null
  newLineNumber: number | null
}

// A contiguous block of changed lines within a file's diff (one `@@ ... @@`
// section). This is the unit of review: decisions are per-hunk, not per-file.
export interface Hunk {
  id: string
  header: string
  oldStart: number
  oldLines: number
  newStart: number
  newLines: number
  lines: Line[]
}

export type FileStatus =
  'modified' | 'added' | 'deleted' | 'renamed' | 'unsupported'

export interface ParsedFile {
  path: string
  oldPath: string | null
  status: FileStatus
  binary: boolean
  hunks: Hunk[]
}

export type HunkStatus = 'pending' | 'approved' | 'rejected'

// One message in the review's conversation. `hunkId` is the hunk it's
// about, or null for a question about the whole review.
export interface Question {
  id: string
  hunkId: string | null
  text: string
  askedAt: number
  answer: string | null
  answeredAt: number | null
}

// Review state attaches to the hunk, not the file, so a file with mixed
// approved/rejected hunks is representable without a separate diffing pass.
// The agent's structured walkthrough notes for a hunk: what it does, what to
// know from elsewhere, why it's done this way, and what tests cover it.
export interface Commentary {
  what: string | null
  context: string | null
  why: string | null
  tests: string | null
}

// 'key' hunks are the agent's walkthrough steps; 'routine' ones (renames,
// imports, mechanical edits) are hidden unless the reviewer shows all.
export type HunkTier = 'key' | 'routine'

export interface ReviewHunk extends Hunk {
  tier: HunkTier
  // Hunks the agent gave the same group are reviewed as one step.
  groupId: string | null
  commentary: Commentary | null
  status: HunkStatus
  // Agent-authored rationale for this hunk: relevant context and the
  // decision that led to the change. Distinct from `comment`, which is
  // reviewer feedback for the agent.
  // Supplied by the agent through start_review's hunkSummaries; null
  // otherwise (and always for CLI reviews).
  summary: string | null
  comment: string | null
  // A user-proposed rewrite of the hunk's new-side code, attached as review
  // feedback for the agent to read and apply itself — never written to
  // disk, same as `comment`.
  editedContent: string | null
}

// One stop in the walkthrough: a single hunk, or the hunks of one group.
export interface ReviewStep {
  hunkIds: string[]
}

export interface ReviewFile {
  path: string
  oldPath: string | null
  status: FileStatus
  binary: boolean
  hunks: ReviewHunk[]
  // Edits the reviewer made outside any hunk's new-side range, formatted as
  // a small diff block. Per-hunk rewrites live on `editedContent`; this is
  // the overflow the per-hunk contract can't carry. Written by the UI during
  // submit flush, surfaced in the structured output.
  notes: string | null
}

export type SessionMode = 'cli' | 'mcp'
