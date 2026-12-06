import assert from 'node:assert/strict'
import test from 'node:test'
import { getSkillWorkspace } from '../src/services/skillWorkspace.js'
import { createPreviewEvaluationProvider } from '../src/components/my-skills/assessment/assessmentEvaluationFixtures.js'
import { previewConfiguration, previewProfile, previewSkill, previewSource } from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer } from '../src/components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission } from '../src/components/my-skills/assessment/assessmentSubmission.js'
import { buildAIInsightsInput, getAIInsightsState } from '../src/components/my-skills/profile/aiInsightsModel.js'
import { projectSkillAssessments } from '../src/components/my-skills/profile/skillAssessmentProfile.js'
import { DEFAULT_SKILL_QUERY, selectVisibleSkills } from '../src/components/my-skills/profile/skillListQuery.js'
import { getSkillProficiency, getSkillStatistics } from '../src/components/my-skills/profile/skillModel.js'

const profile = { id: 'profile-a', workspaceId: 'workspace-a' }
const scope = getSkillWorkspace(profile)
const skill = { ...previewSkill, assessment: { status: 'completed', proficiency: 'Expert' } }
const otherSkill = { ...skill, id: 'other-skill', proficiency: 'Advanced' }

async function attempt(id, {
  owner = profile, day = 1, level = 'Intermediate', status = 'completed', preview = false, evaluatedDay = day,
} = {}) {
  const ownerScope = getSkillWorkspace(owner)
  const startedAt = new Date(Date.UTC(2026, 0, day)).toISOString()
  const source = preview ? previewSource : { ...previewSource, id: 'test-assessment-source' }
  const initialized = createAssessmentSessionInitializer().initialize({
    profile: owner, scope: ownerScope, skills: [skill], skillId: skill.id,
    configuration: previewConfiguration, confirmed: true, source,
  }).session
  const session = checkpointAssessmentSession({ ...initialized, id, startedAt, updatedAt: startedAt },
    Date.parse(startedAt) + 1000, status === 'active' ? 'active' : 'paused')
  const record = { schemaVersion: 1, id, scope: ownerScope, skillId: skill.id, session, revision: 1, savedAt: session.updatedAt }
  if (['active', 'paused'].includes(status)) return record
  const snapshot = createAssessmentSubmission(session)
  record.submission = { status: 'submitted', snapshot, evaluationStatus: 'awaiting-evaluation' }
  if (status === 'pending') return record

  const provider = createPreviewEvaluationProvider('completed')
  const providerId = preview ? provider.id : 'test-evaluator'
  const { result } = await provider.evaluate(snapshot)
  const evaluatedAt = new Date(Math.max(Date.UTC(2026, 0, evaluatedDay, 23), Date.parse(snapshot.submittedAt))).toISOString()
  record.evaluation = {
    schemaVersion: 1, status: status === 'failed' ? 'failed' : 'completed', providerId, providerVersion: 1,
    updatedAt: evaluatedAt,
    result: status === 'failed' ? null : { ...result, providerId, assessedProficiency: level, evaluatedAt, overallScore: 20 },
  }
  return record
}

test('latest valid completed evaluation supplies the assessed level while a newer attempt supplies status', async () => {
  const first = await attempt('first', { evaluatedDay: 5, level: 'Expert' })
  const retake = await attempt('retake', { day: 2, evaluatedDay: 4, level: 'Advanced' })
  const pending = await attempt('pending', { day: 6, status: 'pending' })
  const invalid = await attempt('invalid', { day: 7, level: 'Unsupported' })
  const failed = await attempt('failed', { day: 8, status: 'failed' })
  const [projected] = projectSkillAssessments([skill], [pending, retake, first], scope)
  assert.deepEqual(getSkillProficiency(projected), { level: 'Expert', source: 'Assessed' })
  assert.equal(projected.proficiency, 'Elementary')
  assert.equal(projected.assessmentActivity.status, 'awaiting-evaluation')
  assert.equal(projected.assessmentActivity.evaluationDate, first.evaluation.result.evaluatedAt)
  assert.equal(projected.assessmentActivity.resultId, first.id)
  const [withInvalid] = projectSkillAssessments([skill], [invalid, first], scope)
  assert.equal(withInvalid.assessmentActivity.status, 'invalid')
  assert.equal(getSkillProficiency(withInvalid).level, 'Expert')
  const [withFailed] = projectSkillAssessments([skill], [failed, first], scope)
  assert.equal(withFailed.assessmentActivity.status, 'failed')
  assert.equal(getSkillProficiency(withFailed).level, 'Expert')
  assert.equal(getSkillStatistics([withFailed]).assessed, 1)
  const [pendingOnly] = projectSkillAssessments([skill], [pending], scope)
  assert.deepEqual(getSkillProficiency(pendingOnly), { level: 'Elementary', source: 'Self-reported' })
  assert.equal(getSkillStatistics([pendingOnly]).assessed, 0)
})

test('ties are stable, and updated assessed proficiency drives statistics, lists and insights revisions', async () => {
  const earlier = await attempt('a-attempt', { level: 'Intermediate' })
  const revised = await attempt('z-attempt', { level: 'Expert' })
  revised.evaluation.result.evaluatedAt = earlier.evaluation.result.evaluatedAt
  revised.evaluation.updatedAt = earlier.evaluation.updatedAt
  const before = projectSkillAssessments([otherSkill, skill], [earlier], scope)
  const after = projectSkillAssessments([otherSkill, skill], [revised, earlier], scope)
  assert.deepEqual(projectSkillAssessments([otherSkill, skill], [earlier, revised], scope), after)
  assert.deepEqual(getSkillStatistics(after), { total: 2, assessed: 1, advanced: 2 })
  assert.deepEqual(selectVisibleSkills(after, { ...DEFAULT_SKILL_QUERY, proficiency: 'Expert', assessment: 'assessed' }), [after[1]])
  assert.deepEqual(selectVisibleSkills(after, { ...DEFAULT_SKILL_QUERY, sort: 'proficiency-desc' }), [after[1], after[0]])
  const oldInput = buildAIInsightsInput(scope, before)
  const response = { scope, skillCollectionRevision: oldInput.skillCollectionRevision, status: 'succeeded' }
  assert.equal(getAIInsightsState(buildAIInsightsInput(scope, after), response, {}).state, 'outdated')
})

test('removal, invalid record identity, foreign scopes and preview data cannot alter genuine profile skills', async () => {
  const foreignProfile = await attempt('foreign-profile', { owner: { ...profile, id: 'different' } })
  const foreignWorkspace = await attempt('foreign-workspace', { owner: { ...profile, workspaceId: 'different' } })
  const simulated = await attempt('simulated', { owner: profile, preview: true, level: 'Expert' })
  const invalidIdentity = { ...await attempt('corrupt'), id: 'mismatched-id' }
  const [projected] = projectSkillAssessments([skill], [foreignProfile, foreignWorkspace, simulated, invalidIdentity], scope)
  assert.equal(projected.assessmentActivity.status, 'not-assessed')
  assert.equal(projected.assessment, null)
  assert.deepEqual(projectSkillAssessments([], [await attempt('deleted')], scope), [])
  const preview = await attempt('preview', { owner: previewProfile, preview: true })
  const [sample] = projectSkillAssessments([skill], [preview], preview.scope, { preview: true })
  assert.equal(getSkillProficiency(sample).source, 'Assessed')
})

test('active, paused, failed and unavailable states remain independent of evaluated proficiency', async () => {
  for (const status of ['active', 'paused', 'failed']) {
    const record = await attempt(status, { status })
    const [projected] = projectSkillAssessments([skill], [record], scope)
    assert.equal(projected.assessmentActivity.status, status)
    assert.equal(projected.assessmentActivity.unfinished?.id, status === 'failed' ? undefined : status)
    assert.equal(projected.assessment, null)
  }
  const [unavailable] = projectSkillAssessments([skill], [await attempt('saved')], scope, { unavailable: true })
  assert.equal(unavailable.assessmentActivity.status, 'unavailable')
  assert.equal(getSkillProficiency(unavailable).source, 'Assessed')
})
