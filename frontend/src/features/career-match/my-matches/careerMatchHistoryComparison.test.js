import test from 'node:test'
import assert from 'node:assert/strict'

import {
  compareMatchHistory,
  getScoreDifference,
  toggleHistorySelection,
  resolveHistoryComparison
} from './careerMatchHistoryComparison.js'

function career(id, score, skills = score) {
  return {
    id,
    name: id,
    category: 'Technology',
    demoCompatibilityPercent: score,
    matchBreakdown: {
      skills,
      personality: score,
      interests: score,
      careerGoals: score
    }
  }
}

function generation(id, date, matches) {
  return {
    id,
    generatedAt: date,
    source: 'connected',
    matches
  }
}

const previous = generation(
  'previous',
  '2026-11-15T10:00:00Z',
  [
    career('AI Product Manager', 80),
    career('AI Engineer', 75),
    career('UI Designer', 90),
    career('Data Analyst', 70),
    career('Unavailable Career', null)
  ]
)

const current = generation(
  'current',
  '2026-12-07T10:00:00Z',
  [
    career('AI Product Manager', 92),
    career('AI Engineer', 85),
    career('UI Designer', 86),
    career('ML Engineer', 88),
    career('Unavailable Career', 80)
  ]
)

const records = [current, previous]

test('comparison always follows chronological order', () => {
  const result = compareMatchHistory(current, previous)
  assert.equal(result.previous.id, 'previous')
  assert.equal(result.current.id, 'current')
})

test('selection order does not change comparison results', () => {
  assert.deepEqual(
    compareMatchHistory(previous, current),
    compareMatchHistory(current, previous)
  )
})

test('career score differences are accurate', () => {
  const result = compareMatchHistory(previous, current)
  assert.deepEqual(
    result.sharedCareers.map(item => item.difference),
    [12, 10, -4, null]
  )
})

test('new and removed careers are identified by stable ID', () => {
  const result = compareMatchHistory(previous, current)
  assert.deepEqual(
    result.newCareers.map(item => item.id),
    ['ML Engineer']
  )
  assert.deepEqual(
    result.removedCareers.map(item => item.id),
    ['Data Analyst']
  )
})

test('comparison counts are accurate', () => {
  const result = compareMatchHistory(previous, current)
  assert.equal(result.improvedCount, 2)
  assert.equal(result.declinedCount, 1)
  assert.equal(result.unchangedCount, 0)
  assert.equal(result.unavailableCount, 1)
  assert.equal(result.totalDifference, 0)
})

test('all four dimensions are compared', () => {
  const result = compareMatchHistory(previous, current)
  const dimensions = result.sharedCareers[0].dimensions

  assert.equal(dimensions.length, 4)
  assert.ok(dimensions.every(item => item.difference === 12))
})

test('missing and invalid scores remain unavailable', () => {
  assert.equal(getScoreDifference(null, 90), null)
  assert.equal(getScoreDifference(80, undefined), null)
  assert.equal(getScoreDifference(-1, 90), null)
  assert.equal(getScoreDifference(80, 101), null)
  assert.equal(getScoreDifference(NaN, 80), null)
})

test('zero is a valid score', () => {
  assert.equal(getScoreDifference(0, 20), 20)
  assert.equal(getScoreDifference(20, 0), -20)
  assert.equal(getScoreDifference(0, 0), 0)
})

test('decimal score differences are supported', () => {
  assert.equal(getScoreDifference(80.1, 85.3), 5.2)
})

test('identical historical IDs are rejected', () => {
  assert.throws(() => compareMatchHistory(previous, previous))
})

test('identical generation dates are rejected', () => {
  assert.throws(() => compareMatchHistory(
    previous,
    { ...current, generatedAt: previous.generatedAt }
  ))
})

test('comparison never mutates historical records', () => {
  const before = JSON.stringify(records)
  compareMatchHistory(previous, current)
  assert.equal(JSON.stringify(records), before)
})

test('selection supports adding and removing records', () => {
  const first = toggleHistorySelection([], 'previous', records)
  assert.deepEqual(first.ids, ['previous'])

  const second = toggleHistorySelection(
    first.ids, 'current', records
  )
  assert.deepEqual(second.ids, ['previous', 'current'])

  const removed = toggleHistorySelection(
    second.ids, 'previous', records
  )
  assert.deepEqual(removed.ids, ['current'])
})

test('selection enforces a maximum of two records', () => {
  const third = { ...current, id: 'third' }

  const result = toggleHistorySelection(
    ['previous', 'current'],
    'third',
    [...records, third]
  )

  assert.equal(result.reason, 'selection-limit')
  assert.equal(result.ids.length, 2)
})

test('unknown and stale historical IDs are rejected', () => {
  const result = toggleHistorySelection(
    ['missing'], 'unknown', records
  )

  assert.equal(result.reason, 'invalid-history')
  assert.deepEqual(result.ids, [])
})

test('comparison requires two distinct available records', () => {
  assert.equal(resolveHistoryComparison([], records), null)
  assert.equal(resolveHistoryComparison(['previous'], records), null)
  assert.equal(resolveHistoryComparison(
    ['previous', 'previous'], records
  ), null)
  assert.equal(resolveHistoryComparison(
    ['previous', 'missing'], records
  ), null)

  assert.ok(resolveHistoryComparison(
    ['previous', 'current'], records
  ))
})

test('empty historical generations are supported', () => {
  const result = compareMatchHistory(
    { ...previous, matches: [] },
    { ...current, matches: [] }
  )

  assert.equal(result.sharedCareers.length, 0)
  assert.equal(result.newCareers.length, 0)
  assert.equal(result.removedCareers.length, 0)
  assert.equal(result.averageDifference, null)
})

test('demonstration results cannot enter historical comparison', () => {
  assert.throws(() => compareMatchHistory(
    previous,
    { ...current, source: 'demonstration' }
  ))
})
