import assert from 'node:assert/strict'
import test from 'node:test'
import { ASSESSMENT_QUESTION_COUNTS } from '../src/components/my-skills/assessment/assessmentConfiguration.js'
import {
  createPreviewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import {
  applyAssessmentAction, createAssessmentSessionInitializer, getAssessmentElapsedMs, getAssessmentProgress,
  isAssessmentSession, updateAssessmentAnswer,
} from '../src/components/my-skills/assessment/assessmentSession.js'

function start(count = 5) {
  return createAssessmentSessionInitializer().initialize({
    profile: previewProfile, scope: previewScope, skillId: previewSkill.id, skills: previewSkills,
    configuration: createPreviewConfiguration(count), confirmed: true, source: previewSource,
  }).session
}

function context(session, delta = 1) {
  return {
    sessionId: session.id, scope: session.scope,
    questionId: session.questionRefs[session.currentQuestionIndex],
    updatedAt: new Date(Date.parse(session.updatedAt) + delta).toISOString(),
  }
}

function action(session, type, options = {}) {
  return applyAssessmentAction(session, { ...context(session), type, ...options })
}

function answer(session, value) {
  return updateAssessmentAnswer(session, { ...context(session), value }).session
}

test('calculates progress for every supported count independently of question position', () => {
  for (const count of ASSESSMENT_QUESTION_COUNTS) {
    let session = start(count)
    assert.ok(isAssessmentSession(session))
    assert.equal(new Set(session.questionRefs).size, count)
    const initial = getAssessmentProgress(session)
    assert.equal(initial.unanswered, count)
    assert.equal(initial.percentage, 0)

    session = answer(session, 'risk-register')
    session = answer(session, 'milestone-plan')
    session = action(session, 'jump', { targetId: session.questionRefs.at(-1) })
    const progress = getAssessmentProgress(session)
    assert.equal(progress.total, count)
    assert.equal(progress.answered, 1)
    assert.equal(progress.unanswered, count - 1)
    assert.equal(progress.percentage, Math.round(100 / count))
    assert.equal(progress.questions.at(-1).current, true)

    session = action(session, 'jump', { targetId: session.questionRefs[0] })
    session = answer(session, null)
    assert.equal(getAssessmentProgress(session).percentage, 0)
  }
})

test('preserves valid answers and enforces first, final and direct-navigation boundaries', () => {
  let session = start()
  assert.equal(action(session, 'previous'), session)
  session = answer(session, 'risk-register')
  assert.equal(action(session, 'skip'), session)
  assert.equal(action(session, 'jump', { targetId: 2 }), session)
  assert.equal(action(session, 'jump', { targetId: 'other-session-question' }), session)
  session = action(session, 'next')
  assert.equal(session.currentQuestionIndex, 1)
  session = action(session, 'previous')
  assert.equal(session.currentQuestionIndex, 0)
  assert.equal(session.answers[0].selectedOptionId, 'risk-register')
  session = action(session, 'jump', { targetId: session.questionRefs.at(-1) })
  assert.equal(action(session, 'next'), session)
  session = action(session, 'skip')
  assert.equal(session.currentQuestionIndex, 4)
  assert.equal(session.status, 'active')
  assert.equal(getAssessmentProgress(session).skipped, 1)
})

test('tracks skips once and flags independently, including for the current and answered question', () => {
  let session = start()
  const id = session.questionRefs[0]
  session = action(session, 'toggle-review')
  session = action(session, 'skip')
  assert.equal(session.currentQuestionIndex, 1)
  session = action(session, 'previous')
  assert.deepEqual(getAssessmentProgress(session).questions[0], { id, current: true, status: 'skipped', flagged: true })
  session = action(session, 'skip')
  assert.deepEqual(session.skippedQuestionIds, [id])
  assert.equal(getAssessmentProgress(session).unanswered, 5)
  session = action(session, 'previous')
  session = answer(session, 'risk-register')
  assert.deepEqual(getAssessmentProgress(session).questions[0], { id, current: true, status: 'answered', flagged: true })
  assert.equal(getAssessmentProgress(session).skipped, 0)
  session = answer(session, null)
  assert.deepEqual(getAssessmentProgress(session).questions[0], { id, current: true, status: 'unanswered', flagged: true })
  session = action(session, 'toggle-review')
  assert.deepEqual(session.flaggedQuestionIds, [])
  assert.ok(isAssessmentSession(session))
})

test('rejects stale, cross-session and cross-workspace actions and invalid navigation records', () => {
  const session = start()
  const id = session.questionRefs[0]
  for (const options of [
    { scope: '["id","another-profile","development-preview"]' },
    { scope: '["id","assessment-session-fixture","other"]' },
    { sessionId: start().id }, { questionId: session.questionRefs[1] }, { updatedAt: '2000-01-01' },
  ]) assert.equal(action(session, 'skip', options), session)
  for (const changes of [
    { skippedQuestionIds: ['unknown'] }, { flaggedQuestionIds: [id, id] }, { flaggedQuestionIds: Array(1) },
  ]) assert.equal(isAssessmentSession({ ...session, ...changes }), false)
  assert.equal(isAssessmentSession({ ...answer(session, 'risk-register'), skippedQuestionIds: [id] }), false)
})

test('derives elapsed time from timestamps and excludes paused intervals', () => {
  let session = start()
  const startMs = Date.parse(session.startedAt)
  session = action(session, 'next', context(session, 1100))
  assert.equal(getAssessmentElapsedMs(session, startMs + 3375), 3375)
  session = action(session, 'pause', context(session, 2275))
  assert.equal(getAssessmentElapsedMs(session, startMs + 10000), 3375)
  assert.equal(action(session, 'next'), session)
  assert.equal(action(session, 'toggle-review'), session)
  assert.ok(updateAssessmentAnswer(session, { ...context(session), value: [] }).error)
  session = action(session, 'resume', context(session, 6000))
  assert.equal(getAssessmentElapsedMs(session, startMs + 10000), 4000)
  assert.equal(getAssessmentElapsedMs(session, startMs), 3375)
  assert.equal(action(session, 'resume'), session)
})
