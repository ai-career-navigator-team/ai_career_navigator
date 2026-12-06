import { getProficiencyDefinition } from '../profile/skillDefinitions.js'
import { createAssessmentSubmission, isAssessmentSubmission } from './assessmentSubmission.js'

export const EVALUATION_VERSION = 1
export const evaluationLabels = Object.freeze({
  'awaiting-evaluation': 'Awaiting Evaluation',
  evaluating: 'Evaluating',
  completed: 'Evaluation Completed',
  failed: 'Evaluation Failed',
  unavailable: 'Evaluation Unavailable',
  invalid: 'Invalid Result',
})

export const PREVIEW_EVALUATION_PROVIDER = Object.freeze({ id: 'development-evaluation-fixture', version: 1 })
const recommendationKinds = ['learning-resource', 'skill-improvement', 'exercise', 'project', 'competency']
const destinations = ['skill-development', 'learning-hub']
const outcomes = ['correct', 'partiallyCorrect', 'incorrect']
const objectiveKinds = ['single-choice', 'multiple-choice']
const text = value => typeof value === 'string' && Boolean(value.trim())
const version = value => Number.isSafeInteger(value) && value > 0
const score = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
const optionalScore = value => value == null || score(value)
const textList = items => Array.isArray(items) && Array.from(items).every(text)
const timestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value))

export function getSubmissionMetrics(snapshot) {
  return {
    total: snapshot.questionRefs.length,
    answered: snapshot.answers.length,
    unanswered: snapshot.unansweredQuestionRefs.length,
    elapsedMs: snapshot.elapsedMs,
  }
}

function normalizeMetrics(metrics, snapshot) {
  const expected = getSubmissionMetrics(snapshot)
  if (!metrics || Object.keys(expected).some(key => metrics[key] !== expected[key])) return null
  const { classifications, classifiesSubjective = false } = metrics
  if (typeof classifiesSubjective !== 'boolean') return null
  if (classifications === undefined) return expected
  if (!Array.isArray(classifications)) return null

  const answers = new Map(snapshot.answers.map(answer => [answer.questionId, answer.kind]))
  const used = new Set()
  const normalized = []
  for (const item of classifications) {
    const kind = answers.get(item?.questionId)
    if (!kind || used.has(item.questionId) || !outcomes.includes(item.outcome) ||
        (!classifiesSubjective && !objectiveKinds.includes(kind))) return null
    used.add(item.questionId)
    normalized.push({ questionId: item.questionId, outcome: item.outcome })
  }
  return { ...expected, classifications: normalized, classifiesSubjective }
}

export function validateEvaluationResult(result, record) {
  const { session, submission } = record ?? {}
  const snapshot = submission?.snapshot
  if (submission?.status !== 'submitted' || !isAssessmentSubmission(snapshot, session) ||
      !result || result.schemaVersion !== EVALUATION_VERSION || result.status !== 'completed') return null
  const {
    id, submissionId, sessionId, scope, skillId, providerId, providerVersion, questionSourceVersion, status,
    overallScore, assessedProficiency, comparisonKey, evaluatedAt, dimensions = [], strengths = [], improvements = [],
    answerFeedback = [], feedback = { status: 'unavailable' }, recommendations = [],
  } = result
  if (!text(id) || submissionId !== snapshot.id || sessionId !== snapshot.sessionId || scope !== snapshot.scope ||
      skillId !== snapshot.skillId || questionSourceVersion !== snapshot.sourceVersion ||
      !text(providerId) || !version(providerVersion) || !optionalScore(overallScore) ||
      (comparisonKey !== undefined && !text(comparisonKey)) ||
      (assessedProficiency != null && !getProficiencyDefinition(assessedProficiency)) ||
      !timestamp(evaluatedAt) || Date.parse(evaluatedAt) < Date.parse(snapshot.submittedAt)) return null

  const metrics = normalizeMetrics(result.metrics, snapshot)
  if (!metrics || !textList(strengths) || !textList(improvements) ||
      !Array.isArray(dimensions) ||
      !Array.from(dimensions).every(item => text(item?.id) && text(item.label) && optionalScore(item.score)) ||
      new Set(dimensions.map(item => item.id)).size !== dimensions.length ||
      !Array.isArray(recommendations) ||
      !Array.from(recommendations).every(item => recommendationKinds.includes(item?.kind) && text(item.title) &&
        text(item.description) && (item.destination == null || destinations.includes(item.destination))) ||
      !Array.isArray(answerFeedback) ||
      !Array.from(answerFeedback).every(item => snapshot.questionRefs.includes(item?.questionId) &&
        text(item.explanation) && textList(item.mistakes ?? []) &&
        (!(item.mistakes?.length) || snapshot.answers.some(answer => answer.questionId === item.questionId))) ||
      new Set(answerFeedback.map(item => item.questionId)).size !== answerFeedback.length ||
      !['available', 'unavailable'].includes(feedback?.status)) return null

  let normalizedFeedback = { status: 'unavailable' }
  if (feedback.status === 'available') {
    const { origin, summary, observations = [], suggestions = [] } = feedback
    if (!['provider', 'ai'].includes(origin) || !text(summary) || !textList(observations) || !textList(suggestions)) return null
    normalizedFeedback = { status: 'available', origin, summary, observations: [...observations], suggestions: [...suggestions] }
  }

  // The view and storage receive only validated public fields.
  return {
    schemaVersion: EVALUATION_VERSION, id, submissionId, sessionId, scope, skillId, providerId, providerVersion,
    questionSourceVersion, status, overallScore: overallScore ?? null,
    assessedProficiency: getProficiencyDefinition(assessedProficiency)?.label ?? null,
    ...(comparisonKey !== undefined && { comparisonKey }),
    evaluatedAt, metrics,
    dimensions: dimensions.map(({ id, label, score }) => ({ id, label, score: score ?? null })),
    answerFeedback: answerFeedback.map(({ questionId, explanation, mistakes = [] }) => ({
      questionId, explanation, mistakes: [...(mistakes ?? [])],
    })),
    strengths: [...strengths], improvements: [...improvements], feedback: normalizedFeedback,
    recommendations: recommendations.map(({ kind, title, description, destination }) => ({
      kind, title, description, destination: destination ?? null,
    })),
  }
}

export function validateEvaluationEntry(entry, record) {
  const snapshot = record?.submission?.snapshot
  if (record?.submission?.status !== 'submitted' || !snapshot || !record.session ||
      !entry || entry.schemaVersion !== EVALUATION_VERSION || !Object.hasOwn(evaluationLabels, entry.status) ||
      !text(entry.providerId) || !version(entry.providerVersion) || !timestamp(entry.updatedAt) ||
      !timestamp(snapshot.submittedAt) || Date.parse(entry.updatedAt) < Date.parse(snapshot.submittedAt)) return null

  const { schemaVersion, status, providerId, providerVersion, updatedAt } = entry
  const fixture = record.session.sourceId === 'development-fixture'
  if (fixture !== (providerId === PREVIEW_EVALUATION_PROVIDER.id) ||
      (fixture && providerVersion !== PREVIEW_EVALUATION_PROVIDER.version)) return null
  const result = status === 'completed' ? validateEvaluationResult(entry.result, record) : null
  if (status === 'completed' && (!result || result.providerId !== providerId || result.providerVersion !== providerVersion ||
      Date.parse(result.evaluatedAt) > Date.parse(updatedAt))) return null
  if (status !== 'completed' && entry.result != null) return null
  return { schemaVersion, status, providerId, providerVersion, updatedAt, result }
}

export function getAssessmentEvaluation(record) {
  if (record.evaluation === undefined) return { status: 'awaiting-evaluation', result: null }
  return validateEvaluationEntry(record.evaluation, record) ?? { status: 'invalid', result: null }
}

// Providers receive the accepted submission snapshot and return a lifecycle
// status plus an optional result. Only validated public data reaches storage.
export async function requestAssessmentEvaluation(repository, record, provider) {
  const { scope, id, revision } = record
  if (record.submission?.status !== 'submitted' || !text(provider?.id) ||
      !version(provider.version) || typeof provider.evaluate !== 'function') throw new Error('Evaluation unavailable')
  const entry = status => ({
    schemaVersion: EVALUATION_VERSION, status, providerId: provider.id, providerVersion: provider.version,
    updatedAt: new Date(Math.max(Date.now(), Date.parse(record.submission.snapshot.submittedAt))).toISOString(),
  })
  const evaluating = await repository.saveEvaluation(scope, id, revision, entry('evaluating'))
  let outcome
  try {
    outcome = await provider.evaluate(createAssessmentSubmission(evaluating.session))
  } catch {
    outcome = { status: 'failed' }
  }
  const status = Object.hasOwn(evaluationLabels, outcome?.status) ? outcome.status : 'invalid'
  const candidate = { ...entry(status), result: outcome?.result ?? null }
  const next = validateEvaluationEntry(candidate, evaluating) ?? entry('invalid')
  return repository.saveEvaluation(scope, id, evaluating.revision, next)
}
