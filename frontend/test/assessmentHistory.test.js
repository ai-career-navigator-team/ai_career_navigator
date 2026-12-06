import assert from 'node:assert/strict'
import test from 'node:test'
import { createPreviewEvaluationProvider } from '../src/components/my-skills/assessment/assessmentEvaluationFixtures.js'
import { EVALUATION_VERSION } from '../src/components/my-skills/assessment/assessmentEvaluation.js'
import { emptyHistoryFilters, queryAssessmentHistory, selectAssessmentHistory } from '../src/components/my-skills/assessment/assessmentHistoryQuery.js'
import {
  previewConfiguration, previewProfile, previewScope, previewSkill, previewSkills, previewSource,
} from '../src/components/my-skills/assessment/assessmentPreviewFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer } from '../src/components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission } from '../src/components/my-skills/assessment/assessmentSubmission.js'

async function attempt(id, status, day = 12, score = 78) {
  let { session } = createAssessmentSessionInitializer().initialize({
    profile: previewProfile, scope: previewScope, skills: previewSkills, skillId: previewSkill.id,
    configuration: previewConfiguration, confirmed: true, source: previewSource,
  })
  const startedAt = new Date(2026, 0, day, 12).toISOString()
  session = { ...session, id, startedAt, updatedAt: startedAt }
  if (status !== 'active') session = checkpointAssessmentSession(session, Date.parse(startedAt) + 1000, 'paused')
  const record = { schemaVersion: 1, id, scope: session.scope, skillId: session.skillId, revision: 1, savedAt: session.updatedAt, session }
  if (status === 'active' || status === 'paused') return record
  if (status === 'submission-failed') return { ...record, submission: { status: 'failed' } }
  const snapshot = createAssessmentSubmission(session)
  if (status === 'submitting') return { ...record, submission: { status, snapshot, evaluationStatus: null } }

  const submission = { status: 'submitted', snapshot, evaluationStatus: 'awaiting-evaluation' }
  if (status === 'awaiting-evaluation') return { ...record, submission }
  const provider = createPreviewEvaluationProvider('completed')
  const { result } = await provider.evaluate(snapshot)
  return {
    ...record, submission,
    evaluation: {
      schemaVersion: EVALUATION_VERSION, status: status === 'invalid' ? 'completed' : status,
      providerId: provider.id, providerVersion: provider.version, updatedAt: snapshot.submittedAt,
      result: status === 'completed' ? { ...result, overallScore: score } : status === 'invalid' ? { ...result, overallScore: 101 } : null,
    },
  }
}

test('aggregates distinct scoped attempts and keeps evaluation separate from submission', async () => {
  const states = ['active', 'paused', 'submission-failed', 'submitting', 'awaiting-evaluation', 'evaluating', 'completed', 'failed', 'unavailable', 'invalid']
  const records = await Promise.all(states.map(state => attempt(state, state)))
  const { attempts, statistics } = selectAssessmentHistory([
    ...records, { ...records[0], revision: 2 }, records[6],
    { ...records[1], schemaVersion: 99 }, { ...records[2], scope: '["guest","other"]' },
  ], previewSkills, previewScope)
  assert.deepEqual(attempts.map(item => item.status), states)
  assert.equal(attempts[0].record.revision, 2)
  assert.deepEqual(statistics, { total: 10, completed: 1, inProgress: 4, awaiting: 2 })
  assert.equal(attempts.find(item => item.status === 'invalid').score, null)
  assert.equal(attempts.find(item => item.status === 'completed').score, 78)
  assert.equal(selectAssessmentHistory(records, [], previewScope).attempts[0].skill, undefined)
  assert.equal(selectAssessmentHistory(records, previewSkills, '["guest","other"]').statistics.total, 0)
})

test('combines case-insensitive search, persisted filters, and inclusive dates without changing totals', async () => {
  const records = await Promise.all([attempt('first', 'completed', 11), attempt('second', 'completed', 12), attempt('third', 'paused', 12)])
  const { attempts, statistics } = selectAssessmentHistory(records, previewSkills, previewScope)
  const filters = {
    ...emptyHistoryFilters, skill: previewSkill.id, category: 'management', type: 'mixed', status: 'completed',
    difficulty: 'Intermediate', from: '2026-01-12', to: '2026-01-12',
  }
  const query = queryAssessmentHistory(attempts, '  PROJECT planning ', filters, 'newest')
  assert.deepEqual(query.matches.map(item => item.record.id), ['second'])
  const invalid = queryAssessmentHistory(attempts, 'planning', { ...filters, from: '2026-01-20' }, 'oldest')
  assert.equal(invalid.invalidDateRange, true)
  assert.deepEqual(invalid.matches.map(item => item.record.id), ['first', 'second'])
  assert.equal(statistics.total, 3)
})

test('sorts with stable ties and puts attempts without validated scores last in both directions', async () => {
  const records = await Promise.all([
    attempt('a', 'completed', 11, 0), attempt('b', 'completed', 12, 100),
    attempt('c', 'completed', 13, null), attempt('d', 'paused', 14), attempt('e', 'completed', 12, 100),
  ])
  const { attempts } = selectAssessmentHistory(records, previewSkills, previewScope)
  const ordered = sort => queryAssessmentHistory(attempts, '', emptyHistoryFilters, sort).matches.map(item => item.record.id)
  assert.deepEqual(ordered('highest'), ['b', 'e', 'a', 'd', 'c'])
  assert.deepEqual(ordered('lowest'), ['a', 'b', 'e', 'd', 'c'])
  assert.deepEqual(ordered('oldest'), ['a', 'b', 'e', 'c', 'd'])
  assert.deepEqual(ordered('newest'), ['d', 'c', 'b', 'e', 'a'])
  const named = [{ ...attempts[0], skill: { name: 'Zeta' } }, { ...attempts[1], skill: { name: 'Alpha' } }]
  assert.deepEqual(queryAssessmentHistory(named, '', emptyHistoryFilters, 'name-asc').matches.map(item => item.record.id), ['b', 'a'])
  assert.deepEqual(queryAssessmentHistory(named, '', emptyHistoryFilters, 'name-desc').matches.map(item => item.record.id), ['a', 'b'])
})
