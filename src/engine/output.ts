// Engine
import type { ReviewSession } from './session.js'

// Types
import type { HunkStatus, Line, ReviewHunk } from './types.js'

const LINE_PREFIX: Record<Line['type'], string> = {
  add: '+',
  del: '-',
  context: ' ',
}

const NO_COMMENT = '(no comment provided)'

export interface Counts {
  approved: number
  rejected: number
  commented: number
  pending: number
  total: number
}

export interface ReviewEntry {
  hunkId: string
  filePath: string
  hunkHeader: string
  status: HunkStatus
  comment: string | null
  // A user-proposed rewrite of the hunk's code, attached as feedback for
  // the agent to read and apply itself — diffmate never writes it to disk.
  editedContent: string | null
  // The hunk's lines rendered back as unified-diff text, so consumers
  // (the CLI's markdown, the MCP agent reading JSON) see the code itself
  // without needing the original diff text.
  diff: string
}

// Reviewer edits that fell outside every hunk's new-side range, keyed by
// file. The per-hunk `editedContent` contract can't carry them, so they ride
// here as a formatted block the agent can read and apply itself.
export interface FileNote {
  filePath: string
  notes: string
}

// A routine hunk (one the agent left out of its walkthrough) that the
// reviewer never decided on or commented on. It was not looked at, which is
// not the same as approved.
export interface UnreviewedHunk {
  hunkId: string
  filePath: string
  hunkHeader: string
}

export interface Report {
  counts: Counts
  // Phase-1 rules partition hunks into these three sections. Approved
  // without a comment and pending without a comment are intentionally
  // omitted — the former carries no feedback, the latter none either.
  approvedWithNotes: ReviewEntry[]
  rejected: ReviewEntry[]
  comments: ReviewEntry[]
  // Files carrying reviewer edits outside any reviewed hunk.
  fileNotes: FileNote[]
  unreviewedRoutine: UnreviewedHunk[]
}

export function buildReport(session: ReviewSession): Report {
  const approvedWithNotes: ReviewEntry[] = []
  const rejected: ReviewEntry[] = []
  const comments: ReviewEntry[] = []
  const unreviewedRoutine: UnreviewedHunk[] = []

  let approved = 0
  let rejectedCount = 0
  let pending = 0
  let commented = 0

  for (const file of session.files) {
    for (const hunk of file.hunks) {
      if (hunk.status === 'approved') approved++
      else if (hunk.status === 'rejected') rejectedCount++
      else pending++
      if (hunk.comment !== null) commented++

      const hasFeedback = hunk.comment !== null || hunk.editedContent !== null
      if (
        hunk.tier === 'routine' &&
        hunk.status === 'pending' &&
        !hasFeedback
      ) {
        unreviewedRoutine.push({
          hunkId: hunk.id,
          filePath: file.path,
          hunkHeader: hunk.header,
        })
      }
      if (hunk.status === 'approved' && !hasFeedback) continue

      const entry = toEntry(file.path, hunk)
      if (hunk.status === 'rejected') {
        rejected.push(entry)
      } else if (hasFeedback) {
        if (hunk.status === 'approved') approvedWithNotes.push(entry)
        else comments.push(entry)
      }
    }
  }

  const total = approved + rejectedCount + pending

  const fileNotes: FileNote[] = []
  for (const file of session.files) {
    if (file.notes !== null)
      fileNotes.push({ filePath: file.path, notes: file.notes })
  }

  return {
    counts: { approved, rejected: rejectedCount, commented, pending, total },
    approvedWithNotes,
    rejected,
    comments,
    fileNotes,
    unreviewedRoutine,
  }
}

function renderDiff(hunk: ReviewHunk): string {
  return hunk.lines
    .map((line) => `${LINE_PREFIX[line.type]}${line.content}`)
    .join('\n')
}

function toEntry(filePath: string, hunk: ReviewHunk): ReviewEntry {
  return {
    hunkId: hunk.id,
    filePath,
    hunkHeader: hunk.header,
    status: hunk.status,
    comment: hunk.comment,
    editedContent: hunk.editedContent,
    diff: renderDiff(hunk),
  }
}

function renderEntry(entry: ReviewEntry): string {
  const parts = [
    `### ${entry.filePath} (${entry.hunkHeader})`,
    '',
    '```diff',
    entry.diff,
    '```',
  ]
  if (entry.editedContent !== null) {
    parts.push(
      '',
      '**Suggested rewrite:**',
      '',
      '```',
      entry.editedContent,
      '```',
    )
  }
  parts.push('', `> ${entry.comment ?? NO_COMMENT}`)
  return parts.join('\n')
}

function renderSection(
  parts: string[],
  title: string,
  entries: ReviewEntry[],
): void {
  if (entries.length === 0) return
  parts.push('', `## ${title}`, '')
  for (const entry of entries) parts.push(renderEntry(entry), '')
}

// A question the agent never answered before the review was submitted, with
// the hunk it's about (all null for a question about the whole review), so
// the agent can still answer it in its summary.
export interface UnansweredQuestion {
  questionId: string
  questionText: string
  hunkId: string | null
  filePath: string | null
  hunkHeader: string | null
}

export function unansweredQuestions(
  session: ReviewSession,
): UnansweredQuestion[] {
  return session.questions
    .filter((question) => question.answer === null)
    .map((question) => {
      const location =
        question.hunkId === null ? null : session.findHunk(question.hunkId)
      return {
        questionId: question.id,
        questionText: question.text,
        hunkId: question.hunkId,
        filePath: location?.file.path ?? null,
        hunkHeader: location?.hunk.header ?? null,
      }
    })
}

export function renderMarkdown(
  report: Report,
  unanswered: UnansweredQuestion[] = [],
): string {
  const parts: string[] = [
    '# diffmate review',
    '',
    '## Summary',
    '',
    `- **Approved:** ${report.counts.approved}`,
    `- **Rejected:** ${report.counts.rejected}`,
    `- **Commented:** ${report.counts.commented}`,
    `- **Pending:** ${report.counts.pending}`,
  ]
  if (report.unreviewedRoutine.length > 0) {
    parts.push(
      `- **Not reviewed (routine):** ${report.unreviewedRoutine.length}`,
    )
  }

  renderSection(parts, 'Approved (with notes)', report.approvedWithNotes)
  renderSection(parts, 'Rejected', report.rejected)
  renderSection(parts, 'Comments', report.comments)

  if (report.fileNotes.length > 0) {
    parts.push('', '## Additional file edits (outside reviewed hunks)', '')
    for (const note of report.fileNotes) {
      parts.push(`### ${note.filePath}`, '', '```diff', note.notes, '```', '')
    }
  }

  if (report.unreviewedRoutine.length > 0) {
    parts.push(
      '',
      '## Not reviewed (routine)',
      '',
      'You left these out of your walkthrough and the reviewer did not open ' +
        'them. Treat them as unreviewed, never as approved.',
      '',
    )
    for (const hunk of report.unreviewedRoutine) {
      parts.push(`- ${hunk.filePath} \`${hunk.hunkHeader}\``)
    }
  }

  if (unanswered.length > 0) {
    parts.push('', '## Unanswered questions', '')
    for (const question of unanswered) {
      const about =
        question.filePath === null
          ? 'the whole review'
          : `${question.filePath} \`${question.hunkHeader}\``
      parts.push(`- About ${about}: ${question.questionText}`)
    }
  }

  return `${parts.join('\n').trimEnd()}\n`
}

export function renderJson(report: Report): string {
  return `${JSON.stringify(report, null, 2)}\n`
}

export function buildMarkdown(session: ReviewSession): string {
  return renderMarkdown(buildReport(session))
}

export function buildJson(session: ReviewSession): string {
  return renderJson(buildReport(session))
}
