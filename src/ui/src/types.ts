// Mirrors the JSON shape served by engine/httpServer.ts (engine/types.ts on
// the server side). Duplicated rather than imported: the UI is a separate
// Vite package from the Node engine and only ever sees this data as JSON.

export type LineType = 'context' | 'add' | 'del'

export interface DiffLine {
  type: LineType
  content: string
  oldLineNumber: number | null
  newLineNumber: number | null
}

export type HunkStatus = 'pending' | 'approved' | 'rejected'

// How the diff panel shows a hunk: old/new columns, or one inline diff.
export type DiffLayout = 'side-by-side' | 'inline'

// One entry in the review's conversation; a null hunkId asks about the
// whole review rather than one hunk.
export interface Question {
  id: string
  hunkId: string | null
  text: string
  askedAt: number
  answer: string | null
  answeredAt: number | null
}

export interface Commentary {
  what: string | null
  context: string | null
  why: string | null
  tests: string | null
}

export interface Hunk {
  id: string
  // Absent on CLI reviews and older servers; treat as 'key'.
  tier?: 'key' | 'routine'
  commentary?: Commentary | null
  header: string
  oldStart: number
  oldLines: number
  newStart: number
  newLines: number
  lines: DiffLine[]
  status: HunkStatus
  // Agent-authored rationale for this hunk (context + decision). Distinct
  // from `comment` (reviewer feedback).
  // TODO: wire generation/population from the agent or CLI session.
  summary: string | null
  comment: string | null
  editedContent: string | null
}

export type FileStatus =
  'modified' | 'added' | 'deleted' | 'renamed' | 'unsupported'

export interface ReviewFile {
  path: string
  oldPath: string | null
  status: FileStatus
  binary: boolean
  hunks: Hunk[]
  // Reviewer edits outside any hunk's new-side range, formatted as a diff
  // block. Mirrors engine/types.ts's ReviewFile.notes.
  notes: string | null
}

export type SessionMode = 'cli' | 'mcp'

export interface DiffScope {
  staged?: boolean
  base?: string
  // A branch review: the branch, and the worktree it's checked out in (null
  // when it isn't).
  branch?: string
  worktree?: string | null
}

// One stop in the walkthrough: a single hunk, or the hunks of one group.
export interface ReviewStep {
  hunkIds: string[]
}

export interface ReviewSessionSummary {
  id: string
  mode: SessionMode
  scope: DiffScope
  files: ReviewFile[]
  // In walkthrough order. Absent (older servers) means one step per hunk.
  steps?: ReviewStep[]
  // Agent framing of the review, supplied by MCP's start_review: what the
  // change is and why. Both null for CLI sessions.
  title: string | null
  summary: string | null
  // In the order asked.
  questions: Question[]
  reviewComplete: boolean
  // The agent called end_review; open questions won't be answered.
  reviewEnded: boolean
  // A branch that isn't checked out: no files to edit against.
  readOnly: boolean
}

// Mirrors engine/settings.ts: user preferences saved outside the repo and
// served at /api/settings.
export interface SettingsColors {
  agent?: string
  primary?: string
  // 0 (subtlest) to 1 (strongest); the hue stays green/red.
  diffAddIntensity?: number
  diffDelIntensity?: number
}

export type ModeSetting = 'light' | 'dark' | 'system'

export type CardLookId = 'light' | 'dark' | 'pop' | 'blueprint' | 'editorial'

export interface Settings {
  // Absent means system.
  mode?: ModeSetting
  // The agent cards' style; absent means light.
  cardLook?: CardLookId
  colors?: SettingsColors
  fileListWidth?: number
  conversationWidth?: number
}

// null removes a field, as with PATCH /api/settings.
export interface SettingsPatch {
  mode?: ModeSetting | null
  cardLook?: CardLookId | null
  colors?: { [K in keyof SettingsColors]?: SettingsColors[K] | null } | null
  fileListWidth?: number | null
  conversationWidth?: number | null
}

declare global {
  interface Window {
    // Written into the page by engine/httpServer.ts; absent under Vite dev.
    __DIFFMATE_SETTINGS__?: Settings
  }
}
