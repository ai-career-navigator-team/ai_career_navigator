import { createAssessmentService } from '../../../services/assessmentService.js'
import { ASSESSMENT_SERVICE_VERSION } from '../../../services/assessmentServiceContracts.js'
import { createAssessmentConfiguration } from './assessmentConfiguration.js'
import { createPreviewEvaluationProvider } from './assessmentEvaluationFixtures.js'
import { getPreviewAssessmentProfile, previewSkill, previewSource } from './assessmentPreviewFixtures.js'
import { checkpointAssessmentSession, createAssessmentSessionInitializer } from './assessmentSession.js'
import { createAssessmentSubmission } from './assessmentSubmission.js'
import { getSkillWorkspace } from '../../../services/skillWorkspace.js'

export const servicePreviewScenarios = Object.freeze({
  unavailable: 'Provider unavailable',
  invalid: 'Invalid response',
  network: 'Network failure',
  authentication: 'Authentication failure',
  conflict: 'Revision conflict',
  interruption: 'Submission interruption',
  pending: 'Pending evaluation',
  completed: 'Completed evaluation',
})

export function createAssessmentServicePreview(activeScope, scenario, options = {}) {
  const profile = getPreviewAssessmentProfile(activeScope)
  const scope = getSkillWorkspace(profile)
  const time = '2026-01-01T00:00:00.000Z'
  const configuration = createAssessmentConfiguration(previewSkill.id, { type: 'mixed', difficulty: 'Intermediate', questionCount: 5 }, time)
  const created = createAssessmentSessionInitializer().initialize({
    profile, scope, skills: [previewSkill], skillId: previewSkill.id, configuration, confirmed: true, source: previewSource,
  }).session
  const session = checkpointAssessmentSession({ ...created, id: 'service-fixture', startedAt: time, updatedAt: time },
    Date.parse(time) + 1000, 'paused')
  const snapshot = createAssessmentSubmission(session)
  const draft = { schemaVersion: 1, id: session.id, scope, skillId: session.skillId, revision: 1, savedAt: session.updatedAt, session }
  const submission = { ...draft, submission: { status: 'submitting', snapshot, evaluationStatus: null } }
  const submitted = { ...draft, submission: { status: 'submitted', snapshot, evaluationStatus: 'awaiting-evaluation' } }
  const provider = createPreviewEvaluationProvider('completed')
  const identity = { schemaVersion: ASSESSMENT_SERVICE_VERSION, scope }
  const service = createAssessmentService({
    ...options, mode: 'development', scope, isOnline: () => true,
    adapter: {
      mode: 'development', ...identity,
      capabilities: scenario === 'unavailable' ? {} : {
        questionGeneration: true, remotePersistence: true, submission: true, evaluation: true, answerReview: true,
      },
      async request(operation) {
        if (scenario === 'conflict') throw { status: 409 }
        if (scenario === 'authentication') throw { status: 401 }
        if (scenario === 'network' || scenario === 'interruption') throw new TypeError('Fixture network interruption')
        if (operation === 'createAssessment') return {
          ...identity, assessmentId: session.id, skillId: session.skillId, sourceId: session.sourceId, sourceVersion: session.sourceVersion,
          delivery: 'fixed', questions: scenario === 'invalid' ? [] : session.questions,
        }
        if (operation === 'getEvaluationStatus') return {
          ...identity, sessionId: session.id, submissionId: snapshot.id, updatedAt: snapshot.submittedAt,
          status: scenario === 'pending' ? 'awaiting-evaluation' : 'completed',
        }
        if (operation === 'getEvaluationResult') {
          const { result } = await provider.evaluate(snapshot)
          return {
            ...identity, providerId: provider.id, providerVersion: provider.version,
            status: 'completed', updatedAt: result.evaluatedAt, result,
          }
        }
        return null
      },
    },
  })
  async function run() {
    if (scenario === 'conflict') return service.synchronizeProgress(draft, draft.revision)
    if (scenario === 'interruption') return service.submitAssessment(submission)
    if (scenario === 'pending') return service.getEvaluationStatus(submitted)
    if (scenario === 'completed') return service.getEvaluationResult(submitted)
    return service.createAssessment({ skill: previewSkill, configuration, requestId: 'service-create-fixture' })
  }

  return { service, run }
}
