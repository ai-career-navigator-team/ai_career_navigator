// Provisional client contract. The backend owns generation, validation, and scoring.
/**
 * @typedef {{id: string, label: string}} AnswerOption
 * @typedef {'career-personality'|'career-interests'|'skills-strengths'|'work-values'|'work-preferences'} AssessmentDimension
 * @typedef {{id: string, dimension: AssessmentDimension, constructId: string,
 * statement: string, instructions?: string, required: boolean}} QuestionFields
 * @typedef {QuestionFields & ({type: 'likert-5'|'single-choice'|'multiple-choice'|'situational',
 * options: AnswerOption[]} | {type: 'open_ended', maxResponseLength?: number, options?: []})} AssessmentQuestion
 * @typedef {{id: string, schemaVersion: string, frameworkVersion: string, questionSetVersion: string,
 * createdAt: string, totalQuestionCount: number, questions: AssessmentQuestion[]}} AssessmentSession
 *
 * Options have stable IDs unique within a question. Situational questions use one
 * predefined option. Likert options arrive in display order. Timestamps are ISO 8601.
 * Open-ended questions have no options and use a positive integer character limit.
 */

export const dimensions = [
  'career-personality',
  'career-interests',
  'skills-strengths',
  'work-values',
  'work-preferences'
]
export const questionsPerDimension = 4
export const totalQuestionCount = dimensions.length * questionsPerDimension
export const defaultMaxResponseLength = 2000
export const previewAssessmentVersion = 'preview-1'

export const questionInputTypes = new Map([
  ['likert-5', 'radio'],
  ['single-choice', 'radio'],
  ['multiple-choice', 'checkbox'],
  ['situational', 'radio']
])
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0
const uniqueIds = items => new Set(items.map(({ id }) => id)).size === items.length

export function isAssessmentTimestamp(value) {
  if (!nonEmpty(value) || !Number.isFinite(Date.parse(value))) return false

  const date = /^(\d{4}-\d{2}-\d{2})T/.exec(value)?.[1]
  if (!date) return false

  // Date.parse can normalize impossible calendar dates such as February 30.
  const midnight = new Date(`${date}T00:00:00.000Z`)
  return Number.isFinite(midnight.getTime()) && midnight.toISOString().startsWith(`${date}T`)
}

export function hasPreviewAssessmentVersions(session) {
  return [session?.schemaVersion, session?.frameworkVersion, session?.questionSetVersion]
    .every(version => version === previewAssessmentVersion)
}

function isQuestion(question) {
  if (!question ||
    !nonEmpty(question.id) ||
    !dimensions.includes(question.dimension) ||
    !nonEmpty(question.constructId) ||
    !nonEmpty(question.statement) ||
    (question.instructions !== undefined && !nonEmpty(question.instructions)) ||
    typeof question.required !== 'boolean') {
    return false
  }

  if (question.type === 'open_ended') {
    return (question.options === undefined || (Array.isArray(question.options) && question.options.length === 0)) &&
      (question.maxResponseLength === undefined ||
        (Number.isSafeInteger(question.maxResponseLength) && question.maxResponseLength > 0))
  }

  return questionInputTypes.has(question.type) &&
    Array.isArray(question.options) &&
    (question.type === 'likert-5' ? question.options.length === 5 : question.options.length >= 2) &&
    Array.from(question.options).every(option => option && nonEmpty(option.id) && nonEmpty(option.label)) &&
    uniqueIds(question.options)
}

/** @returns {AssessmentSession} */
export function validateAssessmentSession(session) {
  if (!session ||
    ![session.id, session.schemaVersion, session.frameworkVersion, session.questionSetVersion].every(nonEmpty) ||
    !isAssessmentTimestamp(session.createdAt) ||
    session.totalQuestionCount !== totalQuestionCount ||
    !Array.isArray(session.questions) ||
    session.questions.length !== totalQuestionCount ||
    !session.questions.every(isQuestion) ||
    !uniqueIds(session.questions) ||
    !dimensions.every(dimension =>
      session.questions.filter(question => question.dimension === dimension).length === questionsPerDimension)) {
    throw new Error('Invalid assessment session data.')
  }

  return session
}
