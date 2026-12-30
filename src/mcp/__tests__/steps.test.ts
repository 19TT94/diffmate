import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'

// MCP
import {
  callStructured,
  connectLinked,
  reviewHelpers,
  withRepoChange,
} from './helpers.js'
import type { StartedReview } from './helpers.js'

// Types
import type { ReviewFile } from '../../engine/types.js'

const execFileAsync = promisify(execFile)

interface Served {
  files: ReviewFile[]
  steps: { hunkIds: string[] }[]
}

interface Started {
  sessionId: string
  url: string
  unmatchedSummaries: unknown[]
}

const lines = (changed: number[]) =>
  Array.from(
    { length: 30 },
    (_, i) => `line ${i + 1}${changed.includes(i + 1) ? ' changed' : ''}\n`,
  ).join('')

// long.txt has two hunks; tracked.txt, new-a.txt and new-b.txt one each.
async function withGroupedReview(
  hunkSummaries: unknown[],
  fn: (
    review: StartedReview,
    served: Served,
    started: Started,
  ) => Promise<void>,
): Promise<void> {
  await withRepoChange(async (dir, uiDir) => {
    await writeFile(path.join(dir, 'long.txt'), lines([]))
    await execFileAsync('git', ['add', 'long.txt'], { cwd: dir })
    await execFileAsync('git', ['commit', '-q', '-m', 'long'], { cwd: dir })
    await writeFile(path.join(dir, 'long.txt'), lines([2, 28]))
    await writeFile(path.join(dir, 'new-a.txt'), 'a\n')
    await writeFile(path.join(dir, 'new-b.txt'), 'b\n')
    const linked = await connectLinked(uiDir)
    try {
      const started = await callStructured<Started>(
        linked.client,
        'start_review',
        { hunkSummaries },
      )
      const review = reviewHelpers(linked, started)
      const served = (await (await review.api('/api/session')).json()) as Served
      await fn(review, served, started)
    } finally {
      await linked.close()
    }
  })
}

// Each step as "path#position" labels, so expectations don't depend on ids.
function stepLabels(served: Served): string[][] {
  const labels = new Map(
    served.files.flatMap((file) =>
      file.hunks.map((hunk, i) => [hunk.id, `${file.path}#${i + 1}`] as const),
    ),
  )
  return served.steps.map((step) => step.hunkIds.map((id) => labels.get(id)!))
}

test('entries sharing a group form one step, in the order the agent listed them', async () => {
  await withGroupedReview(
    [
      { path: 'long.txt', hunk: 2, group: 'g' },
      { path: 'new-b.txt', hunk: 1 },
      { path: 'new-a.txt', hunk: 1, group: 'g' },
      { path: 'long.txt', hunk: 1, group: 'g' },
    ],
    async (_review, served) => {
      assert.deepEqual(stepLabels(served), [
        ['long.txt#2', 'new-a.txt#1', 'long.txt#1'],
        ['new-b.txt#1'],
        ['tracked.txt#1'],
      ])
    },
  )
})

test("a step's commentary comes from the group's first matched entry", async () => {
  await withGroupedReview(
    [
      { path: 'missing.txt', hunk: 1, group: 'g', what: 'unmatched' },
      { path: 'new-b.txt', hunk: 1, group: 'g', what: 'first matched' },
      { path: 'new-a.txt', hunk: 1, group: 'g', what: 'later' },
    ],
    async (_review, served) => {
      const firstId = served.steps[0]!.hunkIds[0]
      const first = served.files
        .flatMap((file) => file.hunks)
        .find((hunk) => hunk.id === firstId)
      assert.equal(first?.commentary?.what, 'first matched')
    },
  )
})

test('an entry with a non-string group is reported as unmatched', async () => {
  const entry = { path: 'new-a.txt', hunk: 1, group: 7 }
  await withGroupedReview([entry], async (_review, _served, started) => {
    assert.deepEqual(started.unmatchedSummaries, [entry])
  })
})

test('a routine flag inside a group is ignored', async () => {
  await withGroupedReview(
    [
      { path: 'new-a.txt', hunk: 1, group: 'g' },
      { path: 'new-b.txt', hunk: 1, group: 'g', routine: true },
    ],
    async (_review, served) => {
      const tiers = served.files.flatMap((file) =>
        file.path.startsWith('new-') ? file.hunks.map((hunk) => hunk.tier) : [],
      )
      assert.deepEqual(tiers, ['key', 'key'])
    },
  )
})

test('without groups, each hunk is its own step in the current order', async () => {
  await withGroupedReview(
    [
      { path: 'new-b.txt', hunk: 1 },
      { path: 'long.txt', hunk: 2 },
      { path: 'long.txt', hunk: 1, group: '' },
    ],
    async (_review, served) => {
      assert.deepEqual(stepLabels(served), [
        ['new-b.txt#1'],
        ['long.txt#1'],
        ['long.txt#2'],
        ['tracked.txt#1'],
        ['new-a.txt#1'],
      ])
    },
  )
})

test("a group's step comes after the steps the agent listed before it", async () => {
  await withGroupedReview(
    [
      { path: 'long.txt', hunk: 1 },
      { path: 'new-a.txt', hunk: 1 },
      { path: 'new-b.txt', hunk: 1, group: 'g' },
      { path: 'long.txt', hunk: 2, group: 'g' },
    ],
    async (_review, served) => {
      assert.deepEqual(stepLabels(served), [
        ['long.txt#1'],
        ['new-a.txt#1'],
        ['new-b.txt#1', 'long.txt#2'],
        ['tracked.txt#1'],
      ])
    },
  )

  // The group's first hunk is in a file the agent had already listed.
  await withGroupedReview(
    [
      { path: 'long.txt', hunk: 1 },
      { path: 'new-a.txt', hunk: 1 },
      { path: 'long.txt', hunk: 2, group: 'g' },
      { path: 'new-b.txt', hunk: 1, group: 'g' },
    ],
    async (_review, served) => {
      assert.deepEqual(stepLabels(served), [
        ['long.txt#1'],
        ['new-a.txt#1'],
        ['long.txt#2', 'new-b.txt#1'],
        ['tracked.txt#1'],
      ])
    },
  )
})
