import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assessmentSeries, assessmentVersion, traitChange, traitScore } from '../src/components/career-test/profile/assessmentHistory.js'

const legacy = {
  session_id: 1, completed_at: '2026-01-01T00:00:00Z', trait_scores: { analytics: 0, people: 101 }
}
const older = {
  session_id: 2, completed_at: '2026-03-01T00:00:00Z', assessment_version: 2, trait_scores: { analytics: 48, people: null }
}
const newer = {
  session_id: 3, completed_at: '2026-05-01T00:00:00Z', assessment_version: 2, trait_scores: { analytics: 61, people: 74 }
}

test('career profile differences require valid scores from the same scoring version', () => {
  assert.equal(assessmentVersion(legacy), 1)
  assert.equal(traitScore(legacy, 'analytics'), 0)
  assert.equal(traitScore(legacy, 'people'), null)
  assert.equal(traitScore(older, 'creativity'), null)
  assert.equal(traitChange(legacy, newer, 'analytics'), null)
  assert.equal(traitChange(older, newer, 'people'), null)
  assert.equal(traitChange(older, newer, 'analytics'), 13)
})

test('career profile evolution orders comparable records in the selected period ending at the latest result', () => {
  const records = [newer, legacy, older, { ...newer, completed_at: 'invalid date' }]
  assert.deepEqual(assessmentSeries(records, 2, 90), [older, newer])
  assert.deepEqual(assessmentSeries(records, 2, 30), [newer])
  assert.deepEqual(assessmentSeries(records, 1, 0), [legacy])
  assert.deepEqual(assessmentSeries(records, 3, 0), [])
  assert.equal(records[0], newer)
})
