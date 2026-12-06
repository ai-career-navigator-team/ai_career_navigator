import assert from 'node:assert/strict'
import test from 'node:test'
import {
  previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import {
  checkpointAssessmentSession, createAssessmentSessionInitializer,
  getAssessmentElapsedMs, restoreAssessmentSessionClock, supportsSavedAssessment,
} from '../src/components/my-skills/assessment/assessmentSession.js'
import {
  createAssessmentSessionSaver, isAssessmentSaveConflict,
} from '../src/components/my-skills/assessment/assessmentSessionSaver.js'
import {
  ASSESSMENT_RECORD_VERSION, assessmentSessionRepository, isAssessmentSessionRecord, previewSessionRepository,
} from '../src/services/assessmentSessionRepository.js'

function makeRecord() {
  const { session } = createAssessmentSessionInitializer().initialize({
    profile: previewProfile, scope: previewScope, skills: previewSkills, skillId: previewSkill.id,
    configuration: previewConfiguration, confirmed: true, source: previewSource,
  })
  return {
    schemaVersion: ASSESSMENT_RECORD_VERSION, id: session.id, scope: session.scope,
    skillId: session.skillId, revision: 1, savedAt: session.startedAt, session,
  }
}

test('record validation requires compatible version, scope, revision, timestamp and session data', async () => {
  const record = makeRecord()
  assert.ok(isAssessmentSessionRecord(record, previewScope))
  for (const change of [
    { schemaVersion: 99 }, { revision: 0 }, { id: 'wrong-id' }, { skillId: 'wrong-skill' },
    { savedAt: '2000-01-01' }, { session: { ...record.session, sourceVersion: 0 } },
  ]) assert.equal(isAssessmentSessionRecord({ ...record, ...change }, previewScope), false)
  assert.equal(isAssessmentSessionRecord(record, '["guest","foreign"]'), false)
  await assert.rejects(assessmentSessionRepository.create(previewScope, record.session), { code: 'invalid-session' })
  await assert.rejects(previewSessionRepository.create('["guest","foreign"]', record.session), { code: 'invalid-session' })
  await assert.rejects(previewSessionRepository.create(previewScope, { ...record.session, sourceId: 'production' }), { code: 'invalid-session' })
})

test('clock recovery retains accumulated time without adding offline or paused time', () => {
  const { session } = makeRecord()
  const started = Date.parse(session.startedAt)
  const saved = checkpointAssessmentSession(session, started + 2300, 'paused')
  const reopened = restoreAssessmentSessionClock(saved, started + 60000)
  assert.equal(reopened.status, 'paused')
  assert.equal(getAssessmentElapsedMs(reopened, started + 61000), 2300)
  const resumed = restoreAssessmentSessionClock(saved, started + 60000, true)
  assert.equal(getAssessmentElapsedMs(resumed, started + 61000), 3300)
  assert.equal(resumed.questions, session.questions)
  assert.equal(resumed.configuration, session.configuration)
  assert.equal(supportsSavedAssessment(previewSource, resumed), true)
  assert.equal(supportsSavedAssessment({ ...previewSource, version: 2 }, resumed), false)
  assert.equal(supportsSavedAssessment(null, resumed), false)
})

test('debounces updates, serializes writes and flushes the newest pending snapshot', async () => {
  const record = makeRecord()
  const writes = []
  const saver = createAssessmentSessionSaver({
    save(scope, session, revision) {
      return new Promise(resolve => writes.push({ scope, session, revision, resolve }))
    },
  }, record, { delay: 10_000 })
  const applied = []
  const unsubscribe = saver.subscribe(() => applied.push(saver.getStatus().phase))
  const sessionAt = currentQuestionIndex => ({ ...record.session, currentQuestionIndex })
  saver.queue(sessionAt(1))
  saver.queue(sessionAt(2))
  assert.equal(writes.length, 0)
  assert.equal(saver.getStatus().phase, 'unsaved')
  const pending = saver.flush()
  await Promise.resolve()
  assert.equal(writes[0].session.currentQuestionIndex, 2)
  assert.equal(saver.getStatus().phase, 'saving')
  assert.equal(saver.getStatus().record.revision, 1)
  saver.queue(sessionAt(3))
  const final = { ...sessionAt(4), status: 'paused' }
  assert.equal(saver.flush(final), pending)
  writes[0].resolve({ ...record, revision: 2 })
  await Promise.resolve()
  assert.equal(writes.length, 2)
  assert.equal(writes[1].session, final)
  assert.equal(writes[1].revision, 2)
  writes[1].resolve({ ...record, revision: 3 })
  assert.equal(await pending, true)
  assert.equal(saver.getStatus().record.revision, 3)
  assert.equal(applied.at(-1), 'saved')
  unsubscribe()
})

test('failed saves preserve newer edits and explicit retry can succeed', async () => {
  const record = makeRecord()
  const snapshots = []
  const saver = createAssessmentSessionSaver({
    async save(scope, session) {
      snapshots.push(session)
      if (snapshots.length === 1) throw new Error('unavailable')
      return { ...record, revision: 2 }
    },
  }, record, { delay: 10_000 })
  assert.equal(await saver.flush(record.session), false)
  assert.equal(saver.getStatus().phase, 'error')
  assert.equal(saver.getStatus().record, record)
  const latest = { ...record.session, currentQuestionIndex: 2 }
  saver.queue(latest)
  assert.equal(await saver.flush(), true)
  assert.equal(snapshots[1], latest)
  assert.equal(saver.getStatus().phase, 'saved')
  assert.ok(isAssessmentSaveConflict({ code: 'conflict' }))
  assert.ok(isAssessmentSaveConflict({ code: 'missing' }))
})
