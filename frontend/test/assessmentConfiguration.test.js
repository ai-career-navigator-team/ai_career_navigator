import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ASSESSMENT_CONFIGURATION_VERSION,
  ASSESSMENT_DIFFICULTIES,
  ASSESSMENT_QUESTION_COUNTS,
  DEFAULT_ASSESSMENT_PREFERENCES,
  createAssessmentConfiguration,
  restoreAssessmentConfiguration,
} from '../src/components/my-skills/assessment/assessmentConfiguration.js'

const skillId = 'skill-42'
const timestamp = '2026-11-29T00:00:00.000Z'

test('produces a versioned default configuration for the selected skill', () => {
  assert.deepEqual(createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES, timestamp), {
    version: ASSESSMENT_CONFIGURATION_VERSION,
    skillId,
    type: 'mixed',
    difficulty: 'Adaptive',
    questionCount: 10,
    estimatedMinutes: 15,
    updatedAt: timestamp,
  })
})

test('estimates duration across every supported preference combination', () => {
  const rates = { knowledge: 1, practical: 3, scenario: 2, mixed: 1.5 }
  for (const [type, rate] of Object.entries(rates)) {
    for (const questionCount of ASSESSMENT_QUESTION_COUNTS) {
      for (const difficulty of ASSESSMENT_DIFFICULTIES) {
        const configuration = createAssessmentConfiguration(skillId, { type, questionCount, difficulty })
        assert.equal(configuration.estimatedMinutes, Math.ceil(rate * questionCount))
      }
    }
  }
})

test('rejects unsupported preferences and malformed draft metadata', () => {
  for (const changes of [{ type: 'custom' }, { questionCount: 25 }, { questionCount: '10' }, { difficulty: 'Easy' }]) {
    assert.equal(createAssessmentConfiguration(skillId, { ...DEFAULT_ASSESSMENT_PREFERENCES, ...changes }), null)
  }
  const draft = createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES, timestamp)
  assert.equal(restoreAssessmentConfiguration(skillId, { ...draft, version: 999 }), null)
  assert.equal(restoreAssessmentConfiguration('different-id', draft), null)
  assert.equal(restoreAssessmentConfiguration(skillId, { ...draft, updatedAt: 'invalid' }), null)
  assert.deepEqual(restoreAssessmentConfiguration(skillId, { ...draft, estimatedMinutes: 999 }), draft)
})
