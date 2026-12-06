import { restoreAssessmentConfiguration } from '../components/my-skills/assessment/assessmentConfiguration.js'
import { validateEvaluationEntry } from '../components/my-skills/assessment/assessmentEvaluation.js'
import { getAssessmentAnswerError, isEmptyAssessmentAnswer, validateAssessmentQuestion } from '../components/my-skills/assessment/assessmentQuestionModel.js'
import {
  ASSESSMENT_SERVICE_VERSION, createQuestionGenerationRequest, isAssessmentId, isAssessmentRevision, normalizeServiceRecord,
  validateAdaptiveStep, validateEvaluationStatus, validateQuestionGenerationResponse, validateSubmissionReceipt,
} from './assessmentServiceContracts.js'
import { isPreviewAssessmentSession } from './assessmentSessionRepository.js'

const capabilityNames = [
  'questionGeneration', 'adaptive', 'submission', 'evaluation', 'answerReview',
  'remotePersistence', 'history', 'retake', 'questionUniqueness',
]

export function validateAssessmentCapabilities(value) {
  if (value?.schemaVersion !== ASSESSMENT_SERVICE_VERSION || !value.capabilities ||
      typeof value.capabilities !== 'object' || Array.isArray(value.capabilities) ||
      Object.entries(value.capabilities).some(([key, enabled]) => !capabilityNames.includes(key) || typeof enabled !== 'boolean')) return null
  const capabilities = Object.fromEntries(capabilityNames.map(key => [key, value.capabilities[key] === true]))
  if ((!capabilities.questionGeneration && (capabilities.adaptive || capabilities.retake || capabilities.questionUniqueness)) ||
      (capabilities.answerReview && !capabilities.evaluation)) return null
  return Object.freeze(capabilities)
}

const disabledCapabilities = validateAssessmentCapabilities({ schemaVersion: ASSESSMENT_SERVICE_VERSION, capabilities: {} })
const statusCodes = {
  0: 'network', 401: 'unauthenticated', 403: 'forbidden', 404: 'missing', 408: 'timeout',
  409: 'conflict', 412: 'conflict', 422: 'invalid-request', 429: 'rate-limited',
  501: 'unavailable', 502: 'unavailable', 503: 'unavailable', 504: 'timeout',
}

export const assessmentServiceMessages = Object.freeze({
  unavailable: 'The assessment provider or operation is unavailable.',
  offline: 'You are offline. Check your connection and try again.',
  network: 'The assessment provider could not be reached.',
  timeout: 'The assessment request timed out.',
  unauthenticated: 'Sign in again to continue.',
  forbidden: 'You do not have access to this assessment.',
  missing: 'The assessment is unavailable in this workspace.',
  'invalid-request': 'The assessment request could not be validated.',
  'invalid-response': 'The provider returned an invalid assessment response.',
  conflict: 'The assessment changed. Reload its latest revision before retrying.',
  'rate-limited': 'The assessment provider is temporarily limiting requests.',
  cancelled: 'The assessment request was cancelled.',
  'evaluation-failed': 'The assessment evaluation failed.',
})

export class AssessmentServiceError extends Error {
  constructor(code, { uncertain = false } = {}) {
    super(assessmentServiceMessages[code])
    this.name = 'AssessmentServiceError'
    this.code = code
    this.uncertain = uncertain
  }
}

function classifyError(error, { operation, aborted, timedOut, dispatched }) {
  const code = timedOut ? 'timeout' : aborted || error?.name === 'AbortError' ? 'cancelled'
    : error instanceof AssessmentServiceError ? error.code
    : statusCodes[error?.status] ?? (error instanceof TypeError ? 'network' : 'unavailable')
  // Only a validated rejection receipt makes replay of an interrupted submission unnecessary.
  return new AssessmentServiceError(code, {
    uncertain: operation === 'submitAssessment' && dispatched &&
      !['unauthenticated', 'forbidden', 'missing', 'invalid-request', 'rate-limited'].includes(code),
  })
}

// An adapter binds application authentication to the transport. The service's scope
// only checks that returned data belongs to the active frontend partition.
export function createAssessmentService({
  mode = 'production', adapter, scope, signal, timeoutMs = 15_000, isOnline = () => globalThis.navigator?.onLine !== false,
} = {}) {
  const capabilities = ['production', 'development'].includes(mode) && adapter?.mode === mode &&
    typeof adapter.request === 'function' && isAssessmentId(scope)
    ? validateAssessmentCapabilities(adapter) ?? disabledCapabilities : disabledCapabilities
  const preview = mode === 'development'
  const lifetime = new AbortController()
  const requests = new Map()
  const availability = Object.freeze({ mode, available: Object.values(capabilities).some(Boolean), capabilities })

  function dispose() {
    lifetime.abort()
    signal?.removeEventListener('abort', dispose)
  }

  if (signal?.aborted) dispose()
  else signal?.addEventListener('abort', dispose, { once: true })

  async function request(operation, capability, input, validate, idempotencyKey) {
    if (lifetime.signal.aborted) throw new AssessmentServiceError('cancelled')
    if (!capabilities[capability]) throw new AssessmentServiceError('unavailable')
    if (!input) throw new AssessmentServiceError('invalid-request')
    if (!isOnline()) throw new AssessmentServiceError('offline')

    const fingerprint = JSON.stringify(input)
    const key = JSON.stringify([operation, idempotencyKey ?? fingerprint])
    const existing = requests.get(key)
    if (existing) {
      if (existing.fingerprint !== fingerprint) throw new AssessmentServiceError('conflict')
      return existing.promise
    }

    const promise = exchange(operation, input, validate, idempotencyKey).finally(() => requests.delete(key))
    requests.set(key, { fingerprint, promise })
    return promise
  }

  async function exchange(operation, input, validate, idempotencyKey) {
    const controller = new AbortController()
    const cancel = () => controller.abort()
    lifetime.signal.addEventListener('abort', cancel, { once: true })
    let timedOut = false
    let dispatched = false
    const timer = setTimeout(() => { timedOut = true; cancel() }, timeoutMs)
    let onAbort
    try {
      const abort = new Promise((_, reject) => {
        onAbort = () => reject(new AssessmentServiceError('cancelled'))
        controller.signal.addEventListener('abort', onAbort, { once: true })
      })
      const response = await Promise.race([abort, Promise.resolve().then(() => {
        if (controller.signal.aborted) throw new AssessmentServiceError('cancelled')
        dispatched = true
        return adapter.request(operation, input, { signal: controller.signal, idempotencyKey })
      })])
      if (controller.signal.aborted) throw new AssessmentServiceError('cancelled')
      const data = validate(response)
      if (data == null) throw new AssessmentServiceError('invalid-response')
      return data
    } catch (error) {
      throw classifyError(error, { operation, aborted: controller.signal.aborted, timedOut, dispatched })
    } finally {
      clearTimeout(timer)
      controller.signal.removeEventListener('abort', onAbort)
      lifetime.signal.removeEventListener('abort', cancel)
    }
  }

  function questions(operation, capability, { skill, configuration, previous, assessmentId, requestId } = {}) {
    const old = previous && normalizeServiceRecord(previous, scope, preview, previous.id, skill?.id)
    const generation = createQuestionGenerationRequest(skill, configuration, old)
    const retrieval = operation === 'getQuestions'
    const valid = generation && (!previous || old) && (capability !== 'retake' || old) &&
      (generation.configuration.difficulty !== 'Adaptive' || capabilities.adaptive) &&
      (retrieval ? isAssessmentId(assessmentId) : isAssessmentId(requestId)) &&
      (capability === 'retake' || !previous)
    const input = valid ? { ...generation, scope, ...(retrieval ? { assessmentId } : { requestId }) } : null
    return request(operation, capability, input, response =>
      validateQuestionGenerationResponse(response, input, { scope, preview, adaptive: capabilities.adaptive, assessmentId }),
    retrieval ? undefined : requestId)
  }

  function advanceAdaptive({ assessmentId, configuration, sourceId, sourceVersion, cursor, position, question, answer, skipped } = {}) {
    const restored = restoreAssessmentConfiguration(configuration?.skillId, configuration)
    const validated = validateAssessmentQuestion(question, question?.id, restored?.type)
    const responseValid = validated && (skipped === true ? answer === undefined : skipped === false &&
      !getAssessmentAnswerError(validated, answer) && !isEmptyAssessmentAnswer(validated.kind, answer))
    const input = responseValid && restored?.difficulty === 'Adaptive' && isAssessmentId(assessmentId) &&
      isAssessmentId(sourceId) && preview === isPreviewAssessmentSession({ sourceId }) && isAssessmentRevision(sourceVersion) &&
      isAssessmentId(cursor) && isAssessmentRevision(position) && position <= restored.questionCount
      ? { schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, assessmentId, configuration: restored,
        sourceId, sourceVersion, cursor, position, questionId: validated.id, skipped,
        ...(skipped === false && { answer: Array.isArray(answer) ? [...answer] : answer }) }
      : null
    return request('advanceAdaptive', 'adaptive', input, response => validateAdaptiveStep(response, input, scope),
      JSON.stringify([assessmentId, cursor]))
  }

  function synchronizeProgress(record, expectedRevision) {
    const normalized = normalizeServiceRecord(record, scope, preview)
    const input = normalized && !['submitting', 'submitted'].includes(normalized.submission?.status) &&
      isAssessmentRevision(expectedRevision) ? {
        schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, assessmentId: normalized.id, expectedRevision,
        progress: {
          currentQuestionId: normalized.session.questionRefs[normalized.session.currentQuestionIndex],
          answers: normalized.session.answers, skippedQuestionIds: normalized.session.skippedQuestionIds,
          flaggedQuestionIds: normalized.session.flaggedQuestionIds, elapsedMs: normalized.session.elapsedMs,
          status: normalized.session.status, savedAt: normalized.savedAt,
        },
      } : null
    return request('synchronizeProgress', 'remotePersistence', input, response => {
      const updated = normalizeServiceRecord(response, scope, preview, normalized.id, normalized.skillId)
      if (updated && updated.revision <= expectedRevision) throw new AssessmentServiceError('conflict')
      return updated?.session.sourceId === normalized.session.sourceId &&
        updated.session.sourceVersion === normalized.session.sourceVersion &&
        updated.session.retakeOf === normalized.session.retakeOf &&
        JSON.stringify(updated.session.configuration) === JSON.stringify(normalized.session.configuration) &&
        JSON.stringify(updated.session.questionRefs) === JSON.stringify(normalized.session.questionRefs) ? updated : null
    }, input && JSON.stringify([input.assessmentId, expectedRevision]))
  }

  function submission(operation, capability, record, validate) {
    const normalized = normalizeServiceRecord(record, scope, preview)
    const writing = operation === 'submitAssessment'
    const status = normalized?.submission?.status
    const eligible = writing ? status === 'submitting' : capability === 'evaluation' ? status === 'submitted'
      : ['submitting', 'submitted'].includes(status)
    const snapshot = eligible ? normalized.submission.snapshot : null
    const input = snapshot ? {
      schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, assessmentId: normalized.id, submissionId: snapshot.id,
      ...(writing && { snapshot }),
    } : null
    return request(operation, capability, input, response => validate(response, normalized), writing ? snapshot?.id : undefined)
  }

  return Object.freeze({
    availability,
    dispose,
    createAssessment: input => questions('createAssessment', 'questionGeneration', input),
    getQuestions: input => questions('getQuestions', 'questionGeneration', input),
    retakeAssessment: input => questions('retakeAssessment', 'retake', input),
    advanceAdaptive,
    getSession: (assessmentId, skillId) => request('getSession', 'remotePersistence',
      isAssessmentId(assessmentId) && isAssessmentId(skillId) ? { schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, assessmentId, skillId } : null,
      response => normalizeServiceRecord(response, scope, preview, assessmentId, skillId)),
    synchronizeProgress,
    submitAssessment: record => submission('submitAssessment', 'submission', record, validateSubmissionReceipt),
    getSubmissionStatus: record => submission('getSubmissionStatus', 'submission', record, validateSubmissionReceipt),
    getEvaluationStatus: record => submission('getEvaluationStatus', 'evaluation', record, validateEvaluationStatus),
    getEvaluationResult: record => submission('getEvaluationResult', 'evaluation', record, (response, normalized) =>
      response?.status === 'completed' ? validateEvaluationEntry(response, normalized)?.result ?? null : null),
    getHistory: ({ cursor, skillId } = {}) => request('getHistory', 'history',
      (cursor === undefined || isAssessmentId(cursor)) && (skillId === undefined || isAssessmentId(skillId))
        ? { schemaVersion: ASSESSMENT_SERVICE_VERSION, scope, cursor, skillId } : null,
      response => {
        if (response?.schemaVersion !== ASSESSMENT_SERVICE_VERSION || response.scope !== scope || !Array.isArray(response.records) ||
            !(response.nextCursor === null || (isAssessmentId(response.nextCursor) && response.nextCursor !== cursor))) return null
        const records = Array.from(response.records, record => normalizeServiceRecord(record, scope, preview, undefined, skillId))
        if (records.includes(null) || new Set(records.map(record => record.id)).size !== records.length) return null
        return { records, nextCursor: response.nextCursor }
      }),
  })
}

// No authenticated, compatible adapter has been enabled for Skill Assessment.
export const productionAssessmentService = createAssessmentService()
