// Provisional client contract. Confirm the content and methodology with the backend.
export const resultsSchemaVersion = '1'

const analysisStatuses = new Set(['unavailable', 'pending', 'processing', 'ready', 'failed'])
const riasecTraits = ['realistic', 'investigative', 'artistic', 'social', 'enterprising', 'conventional']
const isText = value => typeof value === 'string' && value.trim().length > 0
const isTextList = value => Array.isArray(value) && Array.from(value).every(isText)

function isRecord(value) {
  return value !== null && typeof value === 'object' &&
    [Object.prototype, null].includes(Object.getPrototypeOf(value))
}

function hasFields(value, fields) {
  return isRecord(value) &&
    Object.keys(value).every(key => Object.hasOwn(fields, key) && fields[key](value[key]))
}

function isTimestamp(value) {
  if (typeof value !== 'string') return false
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/.exec(value)
  const time = match && Date.parse(value)
  return Boolean(match && Number.isFinite(time) &&
    new Date(time).toISOString() === `${match[1]}.${(match[2] ?? '').padEnd(3, '0')}Z`)
}

function isRiasecScores(value) {
  return hasFields(value, Object.fromEntries(riasecTraits.map(trait => [trait, Number.isFinite])))
}

function isScoreScale(value) {
  return hasFields(value, { min: Number.isFinite, max: Number.isFinite }) && value.min < value.max
}

function isRecommendation(value) {
  return hasFields(value, {
    careerId: isText,
    title: isText,
    shortDescription: isText,
    explanations: isTextList,
    compatibility: item => hasFields(item, {
      value: Number.isFinite, interpretation: isText,
      unit: unit => unit === 'percent' || unit === 'score',
      scale: isScoreScale
    }) &&
      Number.isFinite(item.value) && isText(item.interpretation),
    relevantSkills: isTextList,
    developmentAreas: isTextList
  }) && isText(value.careerId) && isText(value.title)
}

const sections = {
  careerPersonality: value => hasFields(value, {
    summary: isText,
    characteristics: isTextList,
    behavioralTendencies: isTextList,
    explanations: isTextList
  }),
  riasecProfile: value => hasFields(value, {
    scores: isRiasecScores,
    methodology: isText,
    interpretation: isText
  }),
  interestsAndStrengths: value => hasFields(value, {
    interests: isTextList,
    strengths: isTextList,
    explanations: isTextList
  }),
  workPreferences: value => hasFields(value, {
    environments: isTextList,
    values: isTextList,
    collaboration: isTextList,
    motivations: isTextList
  }),
  aiInsights: value => hasFields(value, {
    summary: isText,
    interpretations: isTextList,
    developmentSuggestions: isTextList,
    limitations: isTextList
  }),
  careerRecommendations: value => Array.isArray(value) && Array.from(value).every(isRecommendation) &&
    new Set(value.map(item => item.careerId)).size === value.length
}

function validateAnalysisMetadata(payload, session) {
  if (!isRecord(payload) ||
    payload.sessionId !== session.id || payload.schemaVersion !== resultsSchemaVersion ||
    payload.frameworkVersion !== session.frameworkVersion || payload.questionSetVersion !== session.questionSetVersion ||
    !analysisStatuses.has(payload.status)) {
    throw new Error('Invalid assessment results status.')
  }

  const { status, resultId, methodologyVersion, createdAt, completedAt, retryable } = payload
  const hasAnalysis = status !== 'unavailable'
  if ((hasAnalysis && (!isText(resultId) || !isText(methodologyVersion) || !isTimestamp(createdAt))) ||
    (!hasAnalysis && [resultId, methodologyVersion, createdAt, completedAt].some(value => value !== undefined)) ||
    (status === 'ready' && completedAt === undefined) ||
    (completedAt !== undefined && (!isTimestamp(completedAt) || Date.parse(completedAt) < Date.parse(createdAt))) ||
    (retryable !== undefined && (status !== 'failed' || typeof retryable !== 'boolean'))) {
    throw new Error('Invalid assessment analysis metadata.')
  }

  return payload
}

export function validateResultsStatus(payload, session) {
  const status = validateAnalysisMetadata(payload, session)
  if (status.sections !== undefined) throw new Error('Unexpected assessment results sections.')
  return status
}

export function validateAssessmentResults(payload, session) {
  const result = validateAnalysisMetadata(payload, session)
  if (result.status !== 'ready' || (result.sections !== undefined && !hasFields(result.sections, sections))) {
    throw new Error('Invalid assessment results.')
  }
  return result
}
