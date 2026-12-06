import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EVALUATION_VERSION, getAssessmentEvaluation, getSubmissionMetrics, PREVIEW_EVALUATION_PROVIDER,
  requestAssessmentEvaluation, validateEvaluationEntry, validateEvaluationResult,
} from '../src/components/my-skills/assessment/assessmentEvaluation.js'
import { createPreviewEvaluationProvider } from '../src/components/my-skills/assessment/assessmentEvaluationFixtures.js'
import {
  previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer, updateAssessmentAnswer } from '../src/components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission } from '../src/components/my-skills/assessment/assessmentSubmission.js'
import { SKILL_PROFICIENCY_LEVELS } from '../src/components/my-skills/profile/skillDefinitions.js'

function submittedRecord() {
  let { session } = createAssessmentSessionInitializer().initialize({
    profile: previewProfile, scope: previewScope, skillId: previewSkill.id, skills: previewSkills,
    configuration: previewConfiguration, confirmed: true, source: previewSource,
  })
  for (const [index, value] of [[0, 'milestone-plan'], [2, 'Confirm dependencies with both teams.']]) {
    session = { ...session, currentQuestionIndex: index }
    session = updateAssessmentAnswer(session, {
      sessionId: session.id, scope: session.scope, questionId: session.questionRefs[index], value, updatedAt: session.updatedAt,
    }).session
  }
  session = checkpointAssessmentSession(session, Date.parse(session.updatedAt) + 1000, 'paused')
  return {
    scope: session.scope, id: session.id, revision: 3, session,
    submission: { status: 'submitted', snapshot: createAssessmentSubmission(session), evaluationStatus: 'awaiting-evaluation' },
  }
}

async function fixture(record) {
  return (await createPreviewEvaluationProvider('completed').evaluate(record.submission.snapshot)).result
}

test('requires matching IDs, scope, source version and submission metrics', async () => {
  const record = submittedRecord()
  const result = await fixture(record)
  assert.ok(validateEvaluationResult(result, record))
  for (const change of [
    { submissionId: 'other' }, { sessionId: 'other' }, { skillId: 'other' }, { scope: '["guest","other"]' },
    { questionSourceVersion: 2 }, { providerId: '' }, { providerVersion: 0 }, { evaluatedAt: '2000-01-01' },
    { metrics: { ...result.metrics, answered: 5 } },
  ]) assert.equal(validateEvaluationResult({ ...result, ...change }, record), null)
  assert.equal(validateEvaluationResult(result, { ...record, submission: null }), null)
  assert.deepEqual(getSubmissionMetrics(record.submission.snapshot), { total: 5, answered: 2, unanswered: 3, elapsedMs: 1000 })
})

test('uses provider scores and shared proficiency independently and supports missing values', async () => {
  const record = submittedRecord()
  const result = await fixture(record)
  for (const value of [0, 78.5, 100, null]) assert.equal(validateEvaluationResult({ ...result, overallScore: value }, record).overallScore, value)
  for (const value of [-1, NaN, Infinity, 100.01, '78']) assert.equal(validateEvaluationResult({ ...result, overallScore: value }, record), null)
  for (const { label } of SKILL_PROFICIENCY_LEVELS) {
    assert.equal(validateEvaluationResult({ ...result, assessedProficiency: label, overallScore: 0 }, record).assessedProficiency, label)
  }
  assert.equal(validateEvaluationResult({ ...result, assessedProficiency: 'Master' }, record), null)
  assert.equal(validateEvaluationResult({ ...result, assessedProficiency: null }, record).assessedProficiency, null)
})

test('only classifies answered questions and requires explicit subjective classification support', async () => {
  const record = submittedRecord()
  const result = await fixture(record)
  assert.equal(result.metrics.classifications.length, 1)
  const classifications = [{ questionId: 'fixture-3', outcome: 'partiallyCorrect' }]
  assert.equal(validateEvaluationResult({ ...result, metrics: { ...result.metrics, classifications } }, record), null)
  assert.ok(validateEvaluationResult({ ...result, metrics: { ...result.metrics, classifications, classifiesSubjective: true } }, record))
  for (const entries of [
    [{ questionId: 'fixture-2', outcome: 'correct' }],
    [{ questionId: 'fixture-1', outcome: 'unknown' }],
    [...result.metrics.classifications, ...result.metrics.classifications],
  ]) assert.equal(validateEvaluationResult({ ...result, metrics: { ...result.metrics, classifications: entries } }, record), null)
})

test('validates optional public breakdown, feedback and recommendations without copying private data', async () => {
  const record = submittedRecord()
  const result = await fixture(record)
  assert.equal(validateEvaluationResult({ ...result, dimensions: [...result.dimensions, result.dimensions[0]] }, record), null)
  assert.equal(validateEvaluationResult({ ...result, feedback: { status: 'available', origin: 'unknown' } }, record), null)
  assert.equal(validateEvaluationResult({ ...result, recommendations: [{ ...result.recommendations[0], destination: 'https://example.com' }] }, record), null)
  const normalized = validateEvaluationResult({
    ...result, rubric: 'private',
    feedback: { ...result.feedback, origin: 'ai', observations: ['<b>Plain text</b>'] },
    recommendations: [{ ...result.recommendations[0], url: 'https://example.com' }],
  }, record)
  assert.equal(Object.hasOwn(normalized, 'rubric'), false)
  assert.equal(Object.hasOwn(normalized.recommendations[0], 'url'), false)
  assert.equal(normalized.feedback.origin, 'ai')
  assert.equal(normalized.feedback.observations[0], '<b>Plain text</b>')
  assert.equal(normalized.dimensions.at(-1).score, null)
})

test('stores validated lifecycle transitions using the latest revision and isolates malformed results', async () => {
  const record = submittedRecord()
  assert.equal(getAssessmentEvaluation(record).status, 'awaiting-evaluation')
  assert.equal(getAssessmentEvaluation({ ...record, evaluation: { status: 'completed' } }).status, 'invalid')
  const calls = []
  const repository = {
    async saveEvaluation(scope, id, revision, candidate) {
      assert.equal(scope, record.scope)
      assert.equal(id, record.id)
      assert.ok(validateEvaluationEntry(candidate, record))
      calls.push([revision, candidate.status])
      return { ...record, revision: revision + 1, evaluation: candidate }
    },
  }
  for (const mode of ['awaiting-evaluation', 'evaluating', 'completed', 'failed', 'unavailable', 'invalid']) {
    const saved = await requestAssessmentEvaluation(repository, record, createPreviewEvaluationProvider(mode))
    assert.equal(getAssessmentEvaluation(saved).status, mode)
    assert.deepEqual(calls.slice(-2), [[3, 'evaluating'], [4, mode]])
    assert.equal(Boolean(getAssessmentEvaluation(saved).result), mode === 'completed')
  }
  const update = {
    schemaVersion: EVALUATION_VERSION, status: 'evaluating', updatedAt: record.submission.snapshot.submittedAt,
    providerId: PREVIEW_EVALUATION_PROVIDER.id, providerVersion: 99,
  }
  assert.equal(validateEvaluationEntry(update, record), null)
})

test('validates public per-question explanations and mistakes against the submitted attempt', async () => {
  const record = submittedRecord()
  const result = await fixture(record)
  const note = { questionId: 'fixture-1', explanation: '<b>Plain text</b>', mistakes: ['Add approval dates.'] }
  assert.deepEqual(validateEvaluationResult({ ...result, answerFeedback: [{ ...note, rubric: 'private' }] }, record).answerFeedback, [note])
  for (const answerFeedback of [
    [{ ...note, questionId: 'foreign' }], [note, note], [{ ...note, explanation: '' }],
    [{ ...note, mistakes: [''] }], [{ ...note, questionId: 'fixture-2' }],
  ]) assert.equal(validateEvaluationResult({ ...result, answerFeedback }, record), null)
  assert.ok(validateEvaluationResult({
    ...result, answerFeedback: [{ ...note, questionId: 'fixture-2', mistakes: [] }],
  }, record))
  const { answerFeedback, ...olderResult } = result
  assert.ok(answerFeedback.length > 0)
  assert.deepEqual(validateEvaluationResult(olderResult, record).answerFeedback, [])
})
