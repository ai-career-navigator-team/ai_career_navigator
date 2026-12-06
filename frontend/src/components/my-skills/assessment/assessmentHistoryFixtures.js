import { createAssessmentConfiguration } from './assessmentConfiguration.js'
import { createPreviewEvaluationProvider } from './assessmentEvaluationFixtures.js'
import { requestAssessmentEvaluation } from './assessmentEvaluation.js'
import { previewSource } from './assessmentPreviewFixtures.js'
import { applyAssessmentAction, checkpointAssessmentSession, createAssessmentSessionInitializer, updateAssessmentAnswer } from './assessmentSession.js'

const fixtures = [
  ['planning', 'Rollout Planning', 'management', 'mixed', 'Intermediate', 'completed'],
  ['planning', 'Rollout Planning', 'management', 'mixed', 'Advanced', 'no-score'],
  ['documentation', 'Project Documentation', 'technical', 'knowledge', 'Beginner', 'active'],
  ['coordination', 'Team Coordination', 'soft', 'scenario', 'Intermediate', 'paused'],
  ['scheduling', 'Project Scheduling', 'management', 'practical', 'Adaptive', 'awaiting-evaluation'],
  ['risk', 'Risk Assessment', 'management', 'mixed', 'Expert', 'failed'],
  ['communication', 'Stakeholder Communication', 'soft', 'scenario', 'Intermediate', 'submission-failed'],
  ['delivery', 'Delivery Planning', 'management', 'mixed', 'Advanced', 'submitting'],
]

const profileFixtures = [
  ['planning', 'Rollout Planning', 'management', 'mixed', 'Advanced', 'retake'],
  ['analysis', 'Data Analysis', 'technical', 'mixed', 'Intermediate', 'invalid'],
  ['removed', 'Removed Sample Skill', 'technical', 'mixed', 'Intermediate', 'completed'],
  ['review', 'Code Review', 'technical', 'mixed', 'Intermediate', 'completed'],
]

export const historyPreviewSkills = [...new Map([...fixtures, ...profileFixtures.filter(([id]) => id !== 'removed')].map(([id, name, category]) => [
  id, { id: `history-skill-${id}`, name, category },
])).values()]

const eligibleKinds = {
  mixed: null,
  knowledge: ['single-choice', 'multiple-choice', 'written'],
  practical: ['written', 'practical'],
  scenario: ['scenario'],
}

export function seedHistoryPreview(repository, profile, scope) {
  return seedAttempts(repository, profile, scope, fixtures, [1, 2, 3, 4, 5, 6, 7, 0], 'history-fixture')
}

export async function seedProfileAssessmentPreview(repository, profile, scope) {
  await seedHistoryPreview(repository, profile, scope)
  await seedAttempts(repository, profile, scope, profileFixtures, [1, 2, 3, 0], 'profile-fixture')
}

async function seedAttempts(repository, profile, scope, examples, order, prefix) {
  const existing = await repository.list(scope)
  // A completed seed has permanent receipts. Subsequent visits preserve user discards.
  if (existing.records.some(record => record.id === `${prefix}-1` && record.evaluation)) return

  // The receipt used as the seed marker is created last.
  for (const index of order) {
    const [skillKey, name, category, type, difficulty, state] = examples[index]
    const id = `${prefix}-${index + 1}`
    let record = await repository.get(scope, id)
    if (!record) {
      const skillId = `history-skill-${skillKey}`
      const startedAt = new Date(Date.UTC(2026, 0, index + (prefix === 'profile-fixture' ? 20 : 8), 10)).toISOString()
      const configuration = createAssessmentConfiguration(skillId, { type, difficulty, questionCount: 5 }, startedAt)
      const source = {
        ...previewSource,
        getQuestionRefs: () => previewSource.getQuestionRefs({ questionCount: 30 })
          .filter(ref => !eligibleKinds[type] || eligibleKinds[type].includes(previewSource.getQuestion(ref).kind)).slice(0, 5),
      }
      const result = createAssessmentSessionInitializer().initialize({
        profile, scope, skillId, skills: [{ id: skillId, name, category }], configuration, confirmed: true, source,
        previousRecord: state === 'retake' ? await repository.get(scope, 'history-fixture-1') : undefined,
      })
      if (!result.session) throw new Error('Invalid history fixture')
      let session = { ...result.session, id, startedAt, updatedAt: startedAt }
      for (let position = 0; position < (index % 3) + 1; position++) {
        session = { ...session, currentQuestionIndex: position }
        const question = session.questions[position]
        const value = question.kind === 'single-choice' ? question.options[0].id
          : question.kind === 'multiple-choice' ? [question.options[0].id] : 'Confirm the dependencies and update the plan.'
        session = updateAssessmentAnswer(session, { sessionId: id, scope, questionId: question.id, value, updatedAt: startedAt }).session
      }
      if (state !== 'active') session = checkpointAssessmentSession(session, Date.parse(startedAt) + 61_000 + index * 1000, 'paused')
      else session = applyAssessmentAction(session, {
        type: 'next', sessionId: id, scope, questionId: session.questionRefs[session.currentQuestionIndex],
        updatedAt: new Date(Date.parse(startedAt) + 38_000).toISOString(),
      })
      record = await repository.create(scope, session)
    }

    if (['active', 'paused'].includes(state)) continue
    if (!record.submission) record = await repository.beginSubmission(scope, id, record.revision)
    if (state === 'submitting') continue
    if (record.submission.status === 'submitting') {
      record = await repository.resolveSubmission(scope, id, record.revision, state === 'submission-failed' ? 'rejected' : 'accepted')
    }
    if (['awaiting-evaluation', 'submission-failed'].includes(state)) continue
    if (!record.evaluation || record.evaluation.status === 'evaluating') {
      const provider = createPreviewEvaluationProvider(['invalid', 'failed'].includes(state) ? state : 'completed')
      await requestAssessmentEvaluation(repository, record, ['no-score', 'retake'].includes(state) ? {
        ...provider,
        async evaluate(snapshot) {
          const outcome = await provider.evaluate(snapshot)
          return {
            ...outcome,
            result: { ...outcome.result, ...(state === 'retake' ? { assessedProficiency: 'Advanced' } : { overallScore: null }) },
          }
        },
      } : provider)
    }
  }
}
