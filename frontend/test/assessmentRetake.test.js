import assert from 'node:assert/strict'
import test from 'node:test'
import { compareAssessmentScores, selectAssessmentTrend, selectComparableAssessment } from '../src/components/my-skills/assessment/assessmentComparison.js'
import { createAssessmentConfiguration } from '../src/components/my-skills/assessment/assessmentConfiguration.js'
import { createPreviewEvaluationProvider } from '../src/components/my-skills/assessment/assessmentEvaluationFixtures.js'
import { createPreviewRetakeSource, previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource } from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer, isAssessmentSession, updateAssessmentAnswer } from '../src/components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission } from '../src/components/my-skills/assessment/assessmentSubmission.js'

const input = {
  profile: previewProfile, scope: previewScope, skills: previewSkills, skillId: previewSkill.id,
  configuration: previewConfiguration, confirmed: true, source: previewSource,
}

async function evaluated(session, mode = 'completed') {
  session = checkpointAssessmentSession(session, Date.parse(session.updatedAt) + 1000, 'paused')
  const snapshot = createAssessmentSubmission(session)
  const provider = createPreviewEvaluationProvider(mode)
  const { result } = await provider.evaluate(snapshot)
  return {
    id: session.id, scope: session.scope, skillId: session.skillId, session,
    submission: { status: 'submitted', snapshot, evaluationStatus: 'awaiting-evaluation' },
    evaluation: {
      schemaVersion: 1, status: 'completed', providerId: provider.id, providerVersion: provider.version,
      updatedAt: snapshot.submittedAt, result,
    },
  }
}

test('initializes a fresh retake and supplies the source with a new-question preference', async () => {
  const original = createAssessmentSessionInitializer().initialize(input).session
  const answered = updateAssessmentAnswer(original, {
    sessionId: original.id, scope: original.scope, questionId: original.questionRefs[0],
    value: 'milestone-plan', updatedAt: original.updatedAt,
  }).session
  const previous = await evaluated({ ...answered, flaggedQuestionIds: [answered.questionRefs[0]] })
  const source = createPreviewRetakeSource()
  let request
  const initializer = createAssessmentSessionInitializer()
  const retake = initializer.initialize({
    ...input, previousRecord: previous, source: {
      ...source,
      getQuestionRefs(configuration, options) {
        request = options
        return source.getQuestionRefs(configuration, options)
      },
    },
  }).session
  assert.ok(isAssessmentSession(retake))
  assert.equal(retake.retakeOf, previous.id)
  assert.notEqual(retake.id, previous.id)
  assert.equal(retake.elapsedMs, 0)
  assert.deepEqual(retake.answers, [])
  assert.deepEqual(retake.skippedQuestionIds, [])
  assert.deepEqual(retake.flaggedQuestionIds, [])
  assert.equal(request.preferNewQuestions, true)
  assert.deepEqual(request.previousQuestionRefs, previous.session.questionRefs)
  assert.ok(retake.questionRefs.every(id => !previous.session.questionRefs.includes(id)))
  assert.equal(previous.session.answers.length, 1)
  assert.equal(initializer.initialize({ ...input, previousRecord: previous }).status, 'duplicate')
  assert.equal(createAssessmentSessionInitializer().initialize({
    ...input, previousRecord: { ...previous, session: { ...previous.session, scope: '["guest","other"]' } },
  }).status, 'invalid-retake')
})

test('supports customized formats and counts when the finite fixture pool repeats', async () => {
  const previousRecord = await evaluated(createAssessmentSessionInitializer().initialize(input).session)
  const configuration = createAssessmentConfiguration(input.skillId, { type: 'scenario', difficulty: 'Expert', questionCount: 30 })
  const { session } = createAssessmentSessionInitializer().initialize({
    ...input, configuration, source: createPreviewRetakeSource(), previousRecord,
  })
  assert.ok(isAssessmentSession(session))
  assert.equal(new Set(session.questionRefs).size, 30)
  assert.ok(session.questions.every(question => question.kind === 'scenario'))
  assert.equal(session.configuration.difficulty, 'Expert')
})

test('requires matching provider comparison metadata, settings, and scope before showing score changes', async () => {
  const previousRecord = await evaluated(createAssessmentSessionInitializer().initialize(input).session)
  const previous = selectComparableAssessment(previousRecord)
  const session = createAssessmentSessionInitializer().initialize({ ...input, previousRecord }).session
  const currentRecord = await evaluated(session, 'higher')
  const current = selectComparableAssessment(currentRecord)
  assert.deepEqual(compareAssessmentScores(previous, current), { status: 'higher', difference: 12 })
  assert.deepEqual(compareAssessmentScores(previous, selectComparableAssessment(await evaluated(session, 'lower'))), { status: 'lower', difference: -12 })
  assert.deepEqual(compareAssessmentScores(previous, selectComparableAssessment(await evaluated(session, 'unchanged'))), { status: 'unchanged', difference: 0 })
  assert.deepEqual(compareAssessmentScores(previous, null), { status: 'missing', difference: null })
  assert.deepEqual(compareAssessmentScores(previous, { ...current, result: { ...current.result, overallScore: null } }), { status: 'missing', difference: null })
  assert.equal(compareAssessmentScores(previous, selectComparableAssessment(await evaluated(session, 'non-comparable'))).difference, null)
  for (const change of [
    { scope: 'other' }, { configuration: { ...current.configuration, difficulty: 'Expert' } },
    { result: { ...current.result, comparisonKey: undefined } },
    { result: { ...current.result, providerVersion: 2 } },
  ]) assert.deepEqual(compareAssessmentScores(previous, { ...current, ...change }), { status: 'incompatible', difference: null })
  assert.equal(selectAssessmentTrend([previousRecord, currentRecord, { ...currentRecord, submission: null }], current).length, 2)
})
