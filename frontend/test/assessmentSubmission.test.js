import assert from 'node:assert/strict'
import test from 'node:test'
import {
  previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import {
  checkpointAssessmentSession, createAssessmentSessionInitializer, updateAssessmentAnswer,
} from '../src/components/my-skills/assessment/assessmentSession.js'
import {
  createAssessmentSubmission, isAssessmentSubmission, isAssessmentSubmissionState, submitAssessment,
} from '../src/components/my-skills/assessment/assessmentSubmission.js'

function setup() {
  const { session: initial } = createAssessmentSessionInitializer().initialize({
    profile: previewProfile, scope: previewScope, skillId: previewSkill.id, skills: previewSkills,
    configuration: previewConfiguration, confirmed: true, source: previewSource,
  })
  const { session } = updateAssessmentAnswer(initial, {
    sessionId: initial.id, scope: initial.scope, questionId: initial.questionRefs[0],
    updatedAt: initial.updatedAt, value: 'milestone-plan',
  })
  return checkpointAssessmentSession(session, Date.parse(initial.updatedAt) + 2300, 'paused')
}

test('creates a deeply immutable submission with validated answers and unanswered references', () => {
  const session = setup()
  const snapshot = createAssessmentSubmission(session)
  assert.equal(snapshot.id, session.id)
  assert.equal(snapshot.sessionId, session.id)
  assert.equal(snapshot.scope, session.scope)
  assert.equal(snapshot.elapsedMs, 2300)
  assert.equal(snapshot.answers[0].selectedOptionId, 'milestone-plan')
  assert.deepEqual(snapshot.unansweredQuestionRefs, session.questionRefs.slice(1))
  assert.ok(Object.isFrozen(snapshot.answers[0]))
  assert.ok(Object.isFrozen(snapshot.configuration))
  assert.equal(Object.hasOwn(snapshot, 'questions'), false)
  assert.equal(createAssessmentSubmission({ ...session, status: 'active' }), null)
  for (const mutation of [
    { scope: '["guest","wrong"]' }, { id: 'duplicate' }, { answers: [] },
    { unansweredQuestionRefs: [] }, { elapsedMs: 0 }, { rubric: 'private' }, { sourceVersion: 99 },
  ]) assert.equal(isAssessmentSubmission({ ...snapshot, ...mutation }, session), false)
  assert.ok(isAssessmentSubmission(structuredClone(snapshot), session))
  assert.ok(isAssessmentSubmissionState({ status: 'submitting', snapshot, evaluationStatus: null }, session))
  assert.ok(isAssessmentSubmissionState({ status: 'submitted', snapshot, evaluationStatus: 'awaiting-evaluation' }, session))
  assert.equal(isAssessmentSubmissionState({ status: 'submitted', snapshot, evaluationStatus: 'graded' }, session), false)
})

test('journals before provider execution and retries uncertain outcomes with the same immutable payload', async () => {
  const session = setup()
  let saved = { scope: session.scope, id: session.id, revision: 5, session }
  const calls = []
  const repository = {
    async beginSubmission(scope, id, revision) {
      assert.equal(scope, session.scope)
      assert.equal(id, session.id)
      assert.equal(revision, 5)
      saved = { ...saved, revision: 6, submission: {
        status: 'submitting', snapshot: createAssessmentSubmission(session), evaluationStatus: null,
      } }
      return saved
    },
    async get() { return saved },
    async resolveSubmission(scope, id, revision, outcome) {
      assert.equal(revision, 6)
      assert.equal(outcome, 'accepted')
      saved = { ...saved, revision: 7, submission: { ...saved.submission, status: 'submitted', evaluationStatus: 'awaiting-evaluation' } }
      return saved
    },
  }
  const provider = {
    async submit(snapshot) {
      assert.equal(saved.submission.status, 'submitting')
      calls.push(snapshot)
      if (calls.length === 1) throw new Error('Connection interrupted')
      return 'accepted'
    },
  }
  const onRecord = () => {}
  await assert.rejects(submitAssessment({ repository, provider, record: saved, onRecord }), /interrupted/)
  const interrupted = saved
  assert.equal(interrupted.submission.status, 'submitting')
  const finished = await submitAssessment({ repository, provider, record: interrupted, onRecord })
  assert.equal(finished.submission.status, 'submitted')
  assert.deepEqual(calls[0], calls[1])
  assert.equal(await submitAssessment({ repository, provider, record: interrupted, onRecord }), finished)
  assert.equal(calls.length, 2)
})

test('prevents provider calls when the expected saved revision cannot be journaled', async () => {
  const session = setup()
  const record = { scope: session.scope, id: session.id, revision: 2, session }
  let called = false
  await assert.rejects(submitAssessment({
    record, onRecord() {},
    repository: { async beginSubmission() { throw Object.assign(new Error('Conflict'), { code: 'conflict' }) } },
    provider: { async submit() { called = true; return 'accepted' } },
  }), { code: 'conflict' })
  assert.equal(called, false)
})
