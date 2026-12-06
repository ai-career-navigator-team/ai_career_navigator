import { ASSESSMENT_DIFFICULTIES, restoreAssessmentConfiguration } from '../components/my-skills/assessment/assessmentConfiguration.js'
import { getAssessmentEvaluation, validateEvaluationEntry } from '../components/my-skills/assessment/assessmentEvaluation.js'
import { getAssessmentQuestionKinds, validateAssessmentQuestion } from '../components/my-skills/assessment/assessmentQuestionModel.js'
import { createAssessmentSubmission } from '../components/my-skills/assessment/assessmentSubmission.js'
import { getSkillCategory } from '../components/my-skills/profile/skillDefinitions.js'
import { isAssessmentSessionRecord, isPreviewAssessmentSession, snapshotAssessmentSession } from './assessmentSessionRepository.js'

export const ASSESSMENT_SERVICE_VERSION = 1

export const isAssessmentId = value => typeof value === 'string' && Boolean(value.trim())
export const isAssessmentRevision = value => Number.isSafeInteger(value) && value > 0
const isTimestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const isFixedDifficulty = value => value !== 'Adaptive' && ASSESSMENT_DIFFICULTIES.includes(value)

export function createQuestionGenerationRequest(skill, configuration, previous) {
  const restored = restoreAssessmentConfiguration(skill?.id, configuration)
  const category = getSkillCategory(skill?.category)
  if (!restored || (previous && (!isAssessmentId(previous.id) || previous.skillId !== skill.id ||
      previous.submission?.status !== 'submitted' || getAssessmentEvaluation(previous).status !== 'completed'))) return null

  return {
    schemaVersion: ASSESSMENT_SERVICE_VERSION,
    skill: { id: skill.id, ...(isAssessmentId(skill.name) && { name: skill.name }), ...(category && { category: category.id }) },
    configuration: restored,
    context: previous ? { kind: 'retake', previousAssessmentId: previous.id } : { kind: 'new' },
    supportedQuestionFormats: getAssessmentQuestionKinds(restored.type),
  }
}

export function validateQuestionGenerationResponse(response, request, { scope, preview, adaptive, assessmentId } = {}) {
  const { configuration, skill } = request
  if (response?.schemaVersion !== ASSESSMENT_SERVICE_VERSION || response.scope !== scope ||
      !isAssessmentId(response.assessmentId) || (assessmentId && response.assessmentId !== assessmentId) ||
      response.assessmentId === request.context.previousAssessmentId ||
      response.skillId !== skill.id || !isAssessmentId(response.sourceId) || !isAssessmentRevision(response.sourceVersion) ||
      preview !== isPreviewAssessmentSession(response) || !Array.isArray(response.questions)) return null

  const { delivery, questions, cursor, difficulty } = response
  if (delivery === 'fixed') {
    if (configuration.difficulty === 'Adaptive' || cursor !== undefined || questions.length !== configuration.questionCount) return null
  } else if (delivery !== 'adaptive' || configuration.difficulty !== 'Adaptive' || !adaptive ||
      !isAssessmentId(cursor) || !isFixedDifficulty(difficulty) || questions.length !== 1) return null

  const validated = Array.from(questions, question => validateAssessmentQuestion(question, question?.id, configuration.type))
  if (validated.includes(null) || new Set(validated.map(question => question.id)).size !== validated.length) return null
  return Object.freeze({
    schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, skillId: skill.id, assessmentId: response.assessmentId,
    sourceId: response.sourceId, sourceVersion: response.sourceVersion, delivery,
    questions: Object.freeze(validated), ...(delivery === 'adaptive' && { cursor, difficulty, position: 1 }),
  })
}

// The existing fixed-session initializer can consume an already validated bundle.
export function questionSourceFromBundle(bundle) {
  if (bundle?.delivery !== 'fixed') return null
  const byId = new Map(bundle.questions.map(question => [question.id, question]))
  return Object.freeze({
    id: bundle.sourceId,
    version: bundle.sourceVersion,
    getQuestionRefs: () => [...byId.keys()],
    getQuestion: reference => byId.get(reference),
  })
}

export function validateAdaptiveStep(response, request, scope) {
  if (response?.schemaVersion !== ASSESSMENT_SERVICE_VERSION || response.scope !== scope ||
      response.assessmentId !== request.assessmentId || response.sourceId !== request.sourceId ||
      response.sourceVersion !== request.sourceVersion || response.previousCursor !== request.cursor ||
      !isAssessmentRevision(response.position) || response.position !== request.position + 1 ||
      response.position > request.configuration.questionCount + 1 || typeof response.complete !== 'boolean') return null

  const base = {
    schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, assessmentId: response.assessmentId, sourceId: response.sourceId,
    sourceVersion: response.sourceVersion, position: response.position, complete: response.complete,
  }
  if (response.complete) return response.question == null && response.cursor == null ? base : null
  if (response.position > request.configuration.questionCount || !isAssessmentId(response.cursor) ||
      response.cursor === request.cursor || !isFixedDifficulty(response.difficulty)) return null
  const question = validateAssessmentQuestion(response.question, response.question?.id, request.configuration.type)
  return question ? { ...base, cursor: response.cursor, difficulty: response.difficulty, question } : null
}

export function normalizeServiceRecord(record, scope, preview, assessmentId, skillId) {
  if (!isAssessmentSessionRecord(record, scope) || preview !== isPreviewAssessmentSession(record.session) ||
      (assessmentId && assessmentId !== record.id) || (skillId && skillId !== record.skillId)) return null

  const { schemaVersion, id, revision, savedAt } = record
  const session = snapshotAssessmentSession(record.session)
  const submission = record.submission
  const evaluation = record.evaluation === undefined ? undefined : validateEvaluationEntry(record.evaluation, record)
  if (evaluation === null) return null
  return {
    schemaVersion, id, scope, skillId: record.skillId, revision, savedAt, session,
    ...(submission && {
      submission: submission.status === 'failed' ? { status: 'failed' } : {
        status: submission.status, evaluationStatus: submission.evaluationStatus, snapshot: createAssessmentSubmission(session),
      },
    }),
    ...(evaluation && { evaluation }),
  }
}

export function validateSubmissionReceipt(response, record) {
  const { snapshot } = record.submission
  if (response?.schemaVersion !== ASSESSMENT_SERVICE_VERSION || response.scope !== record.scope ||
      response.sessionId !== record.id || response.submissionId !== snapshot.id ||
      !['accepted', 'rejected', 'pending'].includes(response.status)) return null
  return {
    schemaVersion: ASSESSMENT_SERVICE_VERSION, scope: record.scope, sessionId: record.id,
    submissionId: snapshot.id, status: response.status,
  }
}

export function validateEvaluationStatus(response, record) {
  const receipt = validateSubmissionReceipt({ ...response, status: 'accepted' }, record)
  if (!receipt || !['awaiting-evaluation', 'evaluating', 'completed', 'failed', 'unavailable', 'invalid'].includes(response.status) ||
      !isTimestamp(response.updatedAt) || Date.parse(response.updatedAt) < Date.parse(record.submission.snapshot.submittedAt)) return null
  return { ...receipt, status: response.status, updatedAt: response.updatedAt }
}
