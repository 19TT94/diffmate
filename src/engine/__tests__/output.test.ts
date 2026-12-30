import assert from 'node:assert/strict'
import { test } from 'node:test'

// Engine
import {
  buildMarkdown,
  buildReport,
  renderJson,
  renderMarkdown,
  unansweredQuestions,
} from '../output.js'
import { ReviewSession } from '../session.js'

// Types
import type { Hunk, ParsedFile } from '../types.js'

// Fixture: one approved-no-comment, one approved-with-comment, two rejected
// (one commented), one pending-no-comment, one pending-with-comment — every
// status/comment combination the phase-1 rules have to distinguish.
function fixtureFiles(): ParsedFile[] {
  const hunk = (id: string): Hunk => ({
    id,
    header: `@@ ${id} @@`,
    oldStart: 1,
    oldLines: 2,
    newStart: 1,
    newLines: 2,
    lines: [
      {
        type: 'context',
        content: 'alpha',
        oldLineNumber: 1,
        newLineNumber: 1,
      },
      { type: 'add', content: 'beta', oldLineNumber: null, newLineNumber: 2 },
    ],
  })
  const file = (path: string, hunks: Hunk[]): ParsedFile => ({
    path,
    oldPath: null,
    status: 'modified',
    binary: false,
    hunks,
  })

  return [
    file('a.txt', [hunk('a1'), hunk('a2')]),
    file('b.ts', [hunk('b1'), hunk('b2')]),
    file('c.js', [hunk('c1'), hunk('c2')]),
  ]
}

function reviewedSession(): ReviewSession {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setHunkStatus('a1', 'approved')
  session.setHunkStatus('a2', 'approved')
  session.setHunkComment('a2', 'keep')
  session.setHunkStatus('b1', 'rejected')
  session.setHunkStatus('b2', 'rejected')
  session.setHunkComment('b2', 'rework')
  session.setHunkComment('c2', 'clarify?')
  return session
}

test('buildReport counts every category across all hunks', () => {
  const report = buildReport(reviewedSession())

  assert.deepEqual(report.counts, {
    approved: 2,
    rejected: 2,
    commented: 3,
    pending: 2,
    total: 6,
  })
})

test('buildReport partitions hunks per the phase-1 rules', () => {
  const report = buildReport(reviewedSession())

  assert.deepEqual(
    report.approvedWithNotes.map((entry) => entry.hunkId),
    ['a2'],
  )
  assert.deepEqual(
    report.rejected.map((entry) => entry.hunkId),
    ['b1', 'b2'],
  )
  assert.deepEqual(
    report.comments.map((entry) => entry.hunkId),
    ['c2'],
  )
})

test('buildReport omits approved-no-comment and pending-no-comment hunks', () => {
  const report = buildReport(reviewedSession())

  const seen = report.approvedWithNotes
    .concat(report.rejected, report.comments)
    .map((entry) => entry.hunkId)
  assert.ok(!seen.includes('a1'))
  assert.ok(!seen.includes('c1'))
})

test('entries carry the rendered unified-diff body', () => {
  const report = buildReport(reviewedSession())
  const [entry] = report.approvedWithNotes

  assert.equal(entry!.filePath, 'a.txt')
  assert.equal(entry!.hunkHeader, '@@ a2 @@')
  assert.equal(entry!.comment, 'keep')
  assert.equal(entry!.diff, ' alpha\n+beta')
})

test('renderMarkdown emits the summary header with counts', () => {
  const markdown = buildMarkdown(reviewedSession())

  assert.ok(markdown.startsWith('# diffmate review\n'))
  assert.ok(markdown.includes('## Summary'))
  assert.ok(markdown.includes('- **Approved:** 2'))
  assert.ok(markdown.includes('- **Rejected:** 2'))
  assert.ok(markdown.includes('- **Commented:** 3'))
  assert.ok(markdown.includes('- **Pending:** 2'))
})

test('renderMarkdown renders a commented entry with its diff and quote', () => {
  const markdown = buildMarkdown(reviewedSession())

  assert.ok(markdown.includes('## Approved (with notes)'))
  assert.ok(markdown.includes('### a.txt (@@ a2 @@)'))
  assert.ok(markdown.includes('```diff\n alpha\n+beta\n```'))
  assert.ok(markdown.includes('> keep'))
  assert.ok(markdown.includes('## Comments'))
  assert.ok(markdown.includes('### c.js (@@ c2 @@)'))
})

test("renderMarkdown shows '(no comment provided)' for bare rejections", () => {
  const markdown = buildMarkdown(reviewedSession())

  assert.ok(markdown.includes('## Rejected'))
  assert.ok(markdown.includes('> (no comment provided)'))
  assert.ok(markdown.includes('> rework'))
})

test('renderMarkdown never leaks an omitted hunk', () => {
  const markdown = buildMarkdown(reviewedSession())

  assert.ok(!markdown.includes('@@ a1 @@'))
  assert.ok(!markdown.includes('@@ c1 @@'))
})

test('renderMarkdown handles a session with no hunks', () => {
  const session = new ReviewSession('cli', {}, [])
  const markdown = buildMarkdown(session)

  assert.ok(markdown.includes('## Summary'))
  assert.ok(markdown.includes('- **Pending:** 0'))
  assert.ok(!markdown.includes('## Approved'))
  assert.ok(!markdown.includes('## Rejected'))
  assert.ok(!markdown.includes('## Comments'))
})

test('buildReport does not drop an approved hunk that only has edited content', () => {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setHunkStatus('a1', 'approved')
  session.setHunkEditedContent('a1', 'gamma')
  const report = buildReport(session)

  assert.deepEqual(
    report.approvedWithNotes.map((entry) => entry.hunkId),
    ['a1'],
  )
  assert.equal(report.approvedWithNotes[0]!.comment, null)
  assert.equal(report.approvedWithNotes[0]!.editedContent, 'gamma')
})

test('renderMarkdown includes a Suggested rewrite block for edited content', () => {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setHunkStatus('a1', 'approved')
  session.setHunkEditedContent('a1', 'gamma')
  const markdown = buildMarkdown(session)

  assert.ok(markdown.includes('**Suggested rewrite:**'))
  assert.ok(markdown.includes('```\ngamma\n```'))
  assert.ok(markdown.includes('> (no comment provided)'))
})

test('renderJson emits counts and the same three sections', () => {
  const json = JSON.parse(renderJson(buildReport(reviewedSession()))) as {
    counts: unknown
    approvedWithNotes: { hunkId: string }[]
    rejected: { hunkId: string }[]
    comments: { hunkId: string }[]
  }

  assert.deepEqual(json.counts, {
    approved: 2,
    rejected: 2,
    commented: 3,
    pending: 2,
    total: 6,
  })
  assert.deepEqual(
    json.approvedWithNotes.map((entry) => entry.hunkId),
    ['a2'],
  )
  assert.deepEqual(
    json.rejected.map((entry) => entry.hunkId),
    ['b1', 'b2'],
  )
  assert.deepEqual(
    json.comments.map((entry) => entry.hunkId),
    ['c2'],
  )
})

test('buildReport collects per-file notes for out-of-hunk edits', () => {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setFileNotes('a.txt', '@@ -3,2 +3,2 @@\n-1\n-2\n+11\n+22')

  const report = buildReport(session)

  assert.deepEqual(report.fileNotes, [
    { filePath: 'a.txt', notes: '@@ -3,2 +3,2 @@\n-1\n-2\n+11\n+22' },
  ])
})

test('buildReport omits files that have no notes', () => {
  assert.deepEqual(buildReport(reviewedSession()).fileNotes, [])
})

test('renderMarkdown renders an Additional file edits section', () => {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setFileNotes('b.ts', '@@ -5,1 +5,1 @@\n-alpha\n+beta')
  const markdown = buildMarkdown(session)

  assert.ok(
    markdown.includes('## Additional file edits (outside reviewed hunks)'),
  )
  assert.ok(markdown.includes('### b.ts'))
  assert.ok(markdown.includes('```diff\n@@ -5,1 +5,1 @@\n-alpha\n+beta\n```'))
})

test('renderJson includes fileNotes', () => {
  const session = new ReviewSession('cli', {}, fixtureFiles())
  session.setFileNotes('c.js', '@@ -1,1 +1,1 @@\n-old\n+new')
  const report = buildReport(session)

  const json = JSON.parse(renderJson(report)) as {
    fileNotes: { filePath: string }[]
  }
  assert.deepEqual(json.fileNotes, [
    { filePath: 'c.js', notes: '@@ -1,1 +1,1 @@\n-old\n+new' },
  ])
})

test('unansweredQuestions lists open questions in order, with hunk context when tagged', () => {
  const session = new ReviewSession('mcp', {}, fixtureFiles())
  const hunkId = session.files[0]!.hunks[0]!.id
  const tagged = session.askQuestion(hunkId, 'why here?')
  const answered = session.askQuestion(hunkId, 'answered already')
  session.answerQuestion(answered.id, 'yes')
  const overall = session.askQuestion(null, 'why at all?')

  assert.deepEqual(unansweredQuestions(session), [
    {
      questionId: tagged.id,
      questionText: 'why here?',
      hunkId,
      filePath: session.files[0]!.path,
      hunkHeader: session.files[0]!.hunks[0]!.header,
    },
    {
      questionId: overall.id,
      questionText: 'why at all?',
      hunkId: null,
      filePath: null,
      hunkHeader: null,
    },
  ])
})

test('renderMarkdown adds an Unanswered questions section only when there are some', () => {
  const session = new ReviewSession('mcp', {}, fixtureFiles())
  const report = buildReport(session)
  assert.doesNotMatch(renderMarkdown(report, []), /Unanswered questions/)

  const hunk = session.files[0]!.hunks[0]!
  session.askQuestion(hunk.id, 'why here?')
  session.askQuestion(null, 'why at all?')
  const markdown = renderMarkdown(report, unansweredQuestions(session))

  assert.match(markdown, /## Unanswered questions/)
  assert.match(markdown, /why here\?/)
  assert.match(markdown, new RegExp(session.files[0]!.path))
  assert.match(markdown, /why at all\?/)
})

// The agent lists a1 and b1 as key, so every other hunk is routine.
function agentLedSession(): ReviewSession {
  return new ReviewSession('mcp', {}, fixtureFiles(), {
    title: null,
    summary: null,
    hunkSummaries: [
      { path: 'a.txt', hunk: 1, why: 'core change' },
      { path: 'b.ts', hunk: 1, why: 'caller' },
    ],
  })
}

test('buildReport lists routine hunks the reviewer never touched as unreviewed, not approved', () => {
  const session = agentLedSession()
  // c1 was reviewed and a2 carries a comment: neither is unreviewed.
  session.setHunkStatus('c1', 'approved')
  session.setHunkComment('a2', 'rename this')

  const report = buildReport(session)

  assert.deepEqual(
    report.unreviewedRoutine.map((entry) => entry.hunkId),
    ['b2', 'c2'],
  )
  assert.equal(report.counts.approved, 1)
})

test('renderMarkdown has a Not reviewed section that says unreviewed is not approved', () => {
  const markdown = renderMarkdown(buildReport(agentLedSession()))

  assert.match(markdown, /\*\*Not reviewed \(routine\):\*\* 4/)
  assert.match(markdown, /## Not reviewed \(routine\)/)
  assert.match(markdown, /never as approved/)
  assert.match(markdown, /c\.js/)
})

test('a review with no agent-picked key hunks reports nothing as unreviewed', () => {
  const report = buildReport(new ReviewSession('cli', {}, fixtureFiles()))

  assert.deepEqual(report.unreviewedRoutine, [])
  assert.doesNotMatch(renderMarkdown(report), /Not reviewed/)
})
