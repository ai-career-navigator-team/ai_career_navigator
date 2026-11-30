import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restoreAssessmentConfiguration } from '../src/components/my-skills/assessment/assessmentConfiguration.js'

test('setup keeps a legacy draft’s type and difficulty within the server question limit', () => {
  const draft = {
    version: 1, skillId: '24', type: 'practical', difficulty: 'Advanced', questionCount: 15,
    estimatedMinutes: 45, updatedAt: '2026-11-30T08:00:00.000Z',
  }
  assert.deepEqual(restoreAssessmentConfiguration('24', draft), {
    ...draft, questionCount: 8, estimatedMinutes: 24,
  })
  assert.equal(restoreAssessmentConfiguration('24', { ...draft, questionCount: 5 }).questionCount, 5)
  assert.equal(restoreAssessmentConfiguration('24', { ...draft, questionCount: 99 }), null)
  assert.equal(restoreAssessmentConfiguration('25', draft), null)
})
