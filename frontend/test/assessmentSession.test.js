import assert from 'node:assert/strict'
import test from 'node:test'
import { createAssessmentConfiguration } from '../src/components/my-skills/assessment/assessmentConfiguration.js'
import {
  previewConfiguration, previewProfile, previewScope, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import {
  ASSESSMENT_SESSION_VERSION, createAssessmentSessionInitializer, getAssessmentSessionState, isAssessmentSession,
} from '../src/components/my-skills/assessment/assessmentSession.js'
import { getSkillWorkspace } from '../src/services/skillWorkspace.js'

const profile = { id: 'user-one', workspaceId: 'workspace-one' }
const scope = getSkillWorkspace(profile)
const skillId = 'sql'
const skills = [{ id: skillId }]
const configuration = createAssessmentConfiguration(skillId, { type: 'knowledge', difficulty: 'Expert', questionCount: 5 })
const references = ['one', 'two', 'three', 'four', 'five']
const source = {
  id: 'test-source',
  getQuestionRefs: () => references,
  getQuestion: reference => ({ version: 1, id: reference, kind: 'written', prompt: reference }),
}
const input = { profile, scope, skillId, skills, configuration, confirmed: true, source }

test('initialization captures an independent versioned configuration and question reference snapshot', () => {
  const draft = { ...configuration }
  const questionRefs = [...references]
  const { session, status } = createAssessmentSessionInitializer().initialize({
    ...input, configuration: draft, source: { ...source, getQuestionRefs: () => questionRefs },
  })
  draft.type = 'mixed'
  questionRefs[0] = 'updated-ref'

  assert.equal(status, 'active')
  assert.ok(isAssessmentSession(session))
  assert.equal(session.version, ASSESSMENT_SESSION_VERSION)
  assert.match(session.id, /^[\da-f-]{36}$/)
  assert.deepEqual(session.configuration, configuration)
  assert.deepEqual(session.questionRefs, references)
  assert.equal(session.elapsedMs, 0)
  assert.equal(session.currentQuestionIndex, 0)
  assert.deepEqual(session.answers, [])
})

test('initialization rejects invalid scope, skill, configuration, confirmation and unsupported sources', () => {
  const { initialize } = createAssessmentSessionInitializer()
  for (const [change, expected] of [
    [{ profile: null }, 'workspace-mismatch'],
    [{ profile: { ...profile, workspaceId: 'other' } }, 'workspace-mismatch'],
    [{ profile: { ...profile, id: 'other' } }, 'workspace-mismatch'],
    [{ skills: null }, 'loading'],
    [{ skillId: null }, 'invalid-session'],
    [{ skills: [] }, 'removed-skill'],
    [{ configuration: { ...configuration, questionCount: 7 } }, 'invalid-session'],
    [{ configuration: { ...configuration, skillId: 'foreign' } }, 'invalid-session'],
    [{ confirmed: false }, 'invalid-session'],
    [{ confirmed: 'true' }, 'invalid-session'],
    [{ source: null }, 'unavailable-source'],
    [{ source: { ...source, getQuestion: null } }, 'unavailable-source'],
  ]) {
    assert.deepEqual(initialize({ ...input, ...change }), { status: expected })
  }
  assert.equal(initialize(input).status, 'active')
})

test('initialization blocks duplicate and reentrant requests and supports safe retry and exit', () => {
  const { initialize, release } = createAssessmentSessionInitializer()
  let reentrantStatus
  const brokenSource = {
    ...source,
    getQuestionRefs() {
      reentrantStatus = initialize(input).status
      return ['same', 'same', 'same', 'same', 'same']
    },
  }
  assert.deepEqual(initialize({ ...input, source: brokenSource }), { status: 'initialization-failure' })
  assert.equal(reentrantStatus, 'duplicate')
  assert.deepEqual(initialize({ ...input, source: { ...source, getQuestion: () => undefined } }), {
    status: 'invalid-question',
  })
  const first = initialize(input)
  assert.equal(first.status, 'active')
  assert.deepEqual(initialize(input), { status: 'duplicate' })
  release(scope)
  assert.notEqual(initialize(input).session.id, first.session.id)
})

test('session validation rejects corrupt models and distinguishes loading, removal and scope mismatch', () => {
  const { session } = createAssessmentSessionInitializer().initialize(input)
  for (const change of [
    { version: 0 }, { status: 'scored' }, { startedAt: null },
    { startedAt: '2099-01-01' }, { currentQuestionIndex: 5 }, { elapsedMs: -1 },
    { questionRefs: Array(5) }, { configuration: { ...configuration, estimatedMinutes: 1 } },
    { answers: [{ questionId: 'unknown', kind: 'written', response: 'answer', updatedAt: session.updatedAt }] },
    { answers: [
      { questionId: 'one', kind: 'written', response: 'answer', updatedAt: session.updatedAt },
      { questionId: 'one', kind: 'written', response: 'duplicate', updatedAt: session.updatedAt },
    ] },
  ]) {
    assert.equal(getAssessmentSessionState({ ...session, ...change }, scope, skills), 'invalid-session')
  }
  assert.equal(getAssessmentSessionState(null, scope, skills), 'invalid-session')
  assert.equal(getAssessmentSessionState(session, scope, null), 'loading')
  assert.equal(getAssessmentSessionState(session, scope, []), 'removed-skill')
  assert.equal(getAssessmentSessionState(session, getSkillWorkspace({ ...profile, workspaceId: 'other' }), skills), 'workspace-mismatch')
  assert.equal(getAssessmentSessionState(session, getSkillWorkspace({ ...profile, id: 'other' }), skills), 'workspace-mismatch')
  assert.equal(getAssessmentSessionState({ ...session, status: 'paused' }, scope, skills), 'paused')
})

test('fixture source produces deterministic references and its session is isolated from profile data', () => {
  const { initialize } = createAssessmentSessionInitializer()
  const fixtureInput = {
    profile: previewProfile, scope: previewScope, skills: previewSkills, skillId: previewConfiguration.skillId,
    configuration: previewConfiguration, confirmed: true, source: previewSource,
  }
  const first = initialize(fixtureInput).session
  const second = createAssessmentSessionInitializer().initialize(fixtureInput).session
  assert.deepEqual(first.questionRefs, second.questionRefs)
  assert.equal(getAssessmentSessionState(first, scope, previewSkills), 'workspace-mismatch')
  assert.equal(initialize(input).status, 'active')
})
