import { getSkillWorkspace } from '../../../services/skillWorkspace.js'
import { restoreAssessmentConfiguration } from './assessmentConfiguration.js'

import {
  assessmentAnswerField, getAssessmentAnswerError, isEmptyAssessmentAnswer, validateAssessmentQuestion,
} from './assessmentQuestionModel.js'

export const ASSESSMENT_SESSION_VERSION = 4

const isId = value => typeof value === 'string' && Boolean(value.trim())
const isTimestamp = value => typeof value === 'string' && Number.isFinite(Date.parse(value))

function validScope(scope) {
  if (typeof scope !== 'string') return false
  try {
    const parts = JSON.parse(scope)
    return Array.isArray(parts) && (
      (parts.length === 2 && parts[0] === 'guest' && typeof parts[1] === 'string') ||
      (parts.length === 3 && ['id', 'email', 'username'].includes(parts[0]) &&
        isId(parts[1]) && typeof parts[2] === 'string')
    )
  } catch {
    return false
  }
}

function validReferences(references, count) {
  return Array.isArray(references) && references.length === count &&
    Array.from(references).every(isId) && new Set(references).size === count
}

function validQuestionIds(ids, references) {
  return Array.isArray(ids) && new Set(ids).size === ids.length &&
    Array.from(ids).every(id => references.includes(id))
}

export function isAssessmentSession(session) {
  const configuration = restoreAssessmentConfiguration(session?.skillId, session?.configuration)
  if (!configuration || session.version !== ASSESSMENT_SESSION_VERSION || !validScope(session.scope) ||
      !isId(session.id) || !isId(session.sourceId) ||
      (session.retakeOf !== undefined && (!isId(session.retakeOf) || session.retakeOf === session.id)) ||
      !Number.isSafeInteger(session.sourceVersion) || session.sourceVersion < 1 ||
      !['active', 'paused'].includes(session.status) ||
      !validReferences(session.questionRefs, configuration.questionCount) ||
      !Number.isInteger(session.currentQuestionIndex) || session.currentQuestionIndex < 0 ||
      session.currentQuestionIndex >= session.questionRefs.length ||
      !isTimestamp(session.startedAt) || !isTimestamp(session.updatedAt) ||
      Date.parse(session.updatedAt) < Date.parse(session.startedAt) ||
      !Number.isSafeInteger(session.elapsedMs) || session.elapsedMs < 0 ||
      configuration.estimatedMinutes !== session.configuration.estimatedMinutes ||
      !Array.isArray(session.answers) || !Array.isArray(session.questions) ||
      session.questions.length !== session.questionRefs.length ||
      !validQuestionIds(session.skippedQuestionIds, session.questionRefs) ||
      !validQuestionIds(session.flaggedQuestionIds, session.questionRefs)) return false

  const questions = new Map()
  for (const [index, ref] of session.questionRefs.entries()) {
    const question = validateAssessmentQuestion(session.questions[index], ref, configuration.type)
    if (!question) return false
    questions.set(ref, question)
  }

  const answered = new Set()
  for (const answer of session.answers) {
    const question = questions.get(answer?.questionId)
    if (!question || answer.kind !== question.kind || answered.has(question.id) ||
        !isTimestamp(answer.updatedAt) || Date.parse(answer.updatedAt) < Date.parse(session.startedAt) ||
        Date.parse(answer.updatedAt) > Date.parse(session.updatedAt)) return false
    const field = assessmentAnswerField(question.kind)
    const value = answer[field]
    if (!Object.hasOwn(answer, field) || Object.keys(answer).length !== 4 ||
        getAssessmentAnswerError(question, value) || isEmptyAssessmentAnswer(question.kind, value)) return false
    answered.add(question.id)
  }
  return !session.skippedQuestionIds.some(id => answered.has(id))
}

export function getAssessmentSessionState(session, scope, skills) {
  if (!isAssessmentSession(session)) return 'invalid-session'
  if (session.scope !== scope) return 'workspace-mismatch'
  if (!skills) return 'loading'
  if (!skills.some(skill => skill.id === session.skillId)) return 'removed-skill'
  return session.status
}

// The host owns this controller's lifetime. Reserve a scope synchronously before
// invoking the source so repeat submissions cannot initialize the same session twice.
export function createAssessmentSessionInitializer() {
  const reservedScopes = new Set()

  function initialize({ profile, scope, skillId, skills, configuration, confirmed, source, previousRecord }) {
    if (!profile || typeof profile !== 'object' || Array.isArray(profile) || !validScope(scope) || getSkillWorkspace(profile) !== scope) {
      return { status: 'workspace-mismatch' }
    }
    if (!skills) return { status: 'loading' }
    if (!isId(skillId)) return { status: 'invalid-session' }
    if (!skills.some(skill => skill.id === skillId)) return { status: 'removed-skill' }
    const snapshot = restoreAssessmentConfiguration(skillId, configuration)
    if (!snapshot || confirmed !== true) return { status: 'invalid-session' }
    const sourceVersion = source?.version ?? 1
    if (!isId(source?.id) || !Number.isSafeInteger(sourceVersion) || sourceVersion < 1 || typeof source.getQuestionRefs !== 'function' || typeof source.getQuestion !== 'function') {
      return { status: 'unavailable-source' }
    }
    const previous = previousRecord?.session
    if (previousRecord && (previous?.scope !== scope || previous.skillId !== skillId ||
        previousRecord.submission?.status !== 'submitted' || !isAssessmentSession(previous))) return { status: 'invalid-retake' }
    if (reservedScopes.has(scope)) return { status: 'duplicate' }

    reservedScopes.add(scope)
    try {
      const questionRefs = source.getQuestionRefs(Object.freeze(snapshot), previous && Object.freeze({
        retakeOf: previous.id, previousQuestionRefs: Object.freeze([...previous.questionRefs]), preferNewQuestions: true,
      }))
      if (!validReferences(questionRefs, snapshot.questionCount)) throw new Error('Invalid question references')
      const questions = questionRefs.map(ref => validateAssessmentQuestion(source.getQuestion(ref), ref, snapshot.type))
      if (questions.includes(null)) {
        reservedScopes.delete(scope)
        return { status: 'invalid-question' }
      }
      const timestamp = new Date().toISOString()
      return {
        status: 'active',
        session: {
          version: ASSESSMENT_SESSION_VERSION,
          id: globalThis.crypto.randomUUID(),
          scope,
          ...(previous && { retakeOf: previous.id }),
          sourceId: source.id,
          sourceVersion,
          skillId,
          configuration: snapshot,
          status: 'active',
          questionRefs: Object.freeze([...questionRefs]),
          questions: Object.freeze(questions),
          currentQuestionIndex: 0,
          answers: [],
          skippedQuestionIds: [],
          flaggedQuestionIds: [],
          startedAt: timestamp,
          updatedAt: timestamp,
          elapsedMs: 0,
        },
      }
    } catch {
      reservedScopes.delete(scope)
      return { status: 'initialization-failure' }
    }
  }

  return { initialize, release: scope => reservedScopes.delete(scope) }
}

export function updateAssessmentAnswer(session, { sessionId, scope, questionId, value, updatedAt }) {
  if (!session || session.id !== sessionId || session.scope !== scope || session.status !== 'active' ||
      session.questionRefs?.[session.currentQuestionIndex] !== questionId || !isTimestamp(updatedAt) ||
      Date.parse(updatedAt) < Date.parse(session.updatedAt)) {
    return { error: 'This question is no longer active.' }
  }

  const question = validateAssessmentQuestion(
    session.questions?.[session.currentQuestionIndex], questionId, session.configuration?.type,
  )
  if (!question) return { error: 'This question is no longer available.' }

  const error = getAssessmentAnswerError(question, value)
  if (error) return { error }

  const answers = session.answers.filter(answer => answer.questionId !== questionId)
  const answered = !isEmptyAssessmentAnswer(question.kind, value)
  if (answered) {
    answers.push({
      questionId,
      kind: question.kind,
      [assessmentAnswerField(question.kind)]: Array.isArray(value) ? [...value] : value,
      updatedAt,
    })
  }
  return {
    session: {
      ...session,
      answers,
      skippedQuestionIds: answered ? session.skippedQuestionIds.filter(id => id !== questionId) : session.skippedQuestionIds,
      updatedAt,
      elapsedMs: getAssessmentElapsedMs(session, Date.parse(updatedAt)),
    },
  }
}

// Progress and navigator state are derived from the validated in-memory session.
export function getAssessmentProgress(session) {
  const answeredIds = new Set(session.answers.map(answer => answer.questionId))
  const skippedIds = new Set(session.skippedQuestionIds)
  const flaggedIds = new Set(session.flaggedQuestionIds)
  const total = session.questionRefs.length
  const answered = answeredIds.size
  return {
    total,
    answered,
    unanswered: total - answered,
    skipped: skippedIds.size,
    percentage: Math.round(answered * 100 / total),
    questions: session.questionRefs.map((id, index) => ({
      id,
      current: index === session.currentQuestionIndex,
      status: answeredIds.has(id) ? 'answered' : skippedIds.has(id) ? 'skipped' : 'unanswered',
      flagged: flaggedIds.has(id),
    })),
  }
}

export function getAssessmentElapsedMs(session, nowMs) {
  const activeMs = session.status === 'active' ? Math.max(0, nowMs - Date.parse(session.updatedAt)) : 0
  return session.elapsedMs + activeMs
}

export function applyAssessmentAction(session, { sessionId, scope, questionId, type, targetId, updatedAt }) {
  if (!session || session.id !== sessionId || session.scope !== scope ||
      !isId(questionId) || session.questionRefs?.[session.currentQuestionIndex] !== questionId ||
      !isTimestamp(updatedAt) || Date.parse(updatedAt) < Date.parse(session.updatedAt)) return session

  if (session.status !== (type === 'resume' ? 'paused' : 'active')) return session

  const index = session.currentQuestionIndex
  const lastIndex = session.questionRefs.length - 1
  let changes

  switch (type) {
    case 'previous':
      if (index === 0) return session
      changes = { currentQuestionIndex: index - 1 }
      break
    case 'next':
      if (index === lastIndex) return session
      changes = { currentQuestionIndex: index + 1 }
      break
    case 'jump': {
      const target = session.questionRefs.indexOf(targetId)
      if (target < 0 || target === index) return session
      changes = { currentQuestionIndex: target }
      break
    }
    case 'skip':
      if (session.answers.some(answer => answer.questionId === questionId) ||
          (index === lastIndex && session.skippedQuestionIds.includes(questionId))) return session
      changes = {
        currentQuestionIndex: Math.min(index + 1, lastIndex),
        skippedQuestionIds: session.skippedQuestionIds.includes(questionId)
          ? session.skippedQuestionIds : [...session.skippedQuestionIds, questionId],
      }
      break
    case 'toggle-review':
      changes = {
        flaggedQuestionIds: session.flaggedQuestionIds.includes(questionId)
          ? session.flaggedQuestionIds.filter(id => id !== questionId) : [...session.flaggedQuestionIds, questionId],
      }
      break
    case 'pause':
      changes = { status: 'paused' }
      break
    case 'resume':
      changes = { status: 'active' }
      break
    default:
      return session
  }
  return { ...session, ...changes, updatedAt, elapsedMs: getAssessmentElapsedMs(session, Date.parse(updatedAt)) }
}

export function checkpointAssessmentSession(session, nowMs, status = session.status) {
  const time = Math.max(nowMs, Date.parse(session.updatedAt))
  return {
    ...session, status, updatedAt: new Date(time).toISOString(), elapsedMs: getAssessmentElapsedMs(session, time),
  }
}

export function restoreAssessmentSessionClock(session, nowMs, resume = false) {
  const time = Math.max(nowMs, Date.parse(session.updatedAt))
  return { ...session, status: resume ? 'active' : session.status, updatedAt: new Date(time).toISOString() }
}

export const productionAssessmentQuestionSource = null

export function supportsSavedAssessment(source, session) {
  return source?.id === session.sourceId && (source.version ?? 1) === session.sourceVersion
}

export function formatAssessmentElapsed(elapsedMs) {
  const seconds = Math.floor(elapsedMs / 1000)
  const hours = Math.floor(seconds / 3600)
  const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0')
  const remainder = String(seconds % 60).padStart(2, '0')
  return hours ? `${hours}:${minutes}:${remainder}` : `${minutes}:${remainder}`
}
