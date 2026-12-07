export const optimizationCategories = Object.freeze({
  ats: 'ATS Compatibility',
  content: 'Content Quality',
  writing: 'Professional Writing',
  grammar: 'Grammar & Spelling',
  clarity: 'Clarity & Readability',
  skills: 'Skills Presentation',
  achievements: 'Achievements & Impact',
  structure: 'Structure & Organization',
  relevance: 'Professional Relevance',
  international: 'International Standards',
})

export const optimizationPriorities = Object.freeze({
  high: 'High',
  medium: 'Medium',
  low: 'Low',
})

export const optimizationSectionIds = Object.freeze([
  'summary',
  'experience',
  'education',
  'technical',
  'soft',
  'projects',
  'certifications',
  'languages',
  'volunteering',
  'awards',
  'publications',
  'other',
])

const isObject = value =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value)

const isText = value =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.length <= 10000

const isScore = value =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100

const optionalScore = value =>
  value === null || isScore(value)

const validPair = value =>
  isObject(value) &&
  optionalScore(value.original) &&
  optionalScore(value.projected)

const validList = (items, validator) =>
  Array.isArray(items) &&
  items.length <= 500 &&
  Array.from(items).every(validator) &&
  new Set(items.map(item => item.id)).size === items.length

export function getPotentialImprovement(scores) {
  if (
    !validPair(scores) ||
    scores.original === null ||
    scores.projected === null
  ) {
    return null
  }

  return Math.round(
    (scores.projected - scores.original) * 10
  ) / 10
}

export function validateOptimizationResult(result, context) {
  if (!isObject(result) || !isObject(context)) {
    return null
  }

  if (
    result.schemaVersion !== 1 ||
    !isText(context.workspaceId) ||
    !isText(context.sourceId) ||
    !isText(context.operationId) ||
    result.workspaceId !== context.workspaceId ||
    result.sourceId !== context.sourceId ||
    result.operationId !== context.operationId ||
    !['completed', 'partial'].includes(result.status) ||
    !['demo', 'live'].includes(result.provenance) ||
    (result.provenance === 'demo' &&
      context.allowDemo !== true) ||
    !validPair(result.overall)
  ) {
    return null
  }

  if (
    !Array.isArray(context.sectionIds) ||
    !Array.from(context.sectionIds).every(
      id => optimizationSectionIds.includes(id)
    )
  ) {
    return null
  }

  const allowedSections = new Set(context.sectionIds)

  if (
    !validList(
      result.categories,
      item =>
        isObject(item) &&
        Object.hasOwn(optimizationCategories, item.id) &&
        validPair(item)
    )
  ) {
    return null
  }

  if (
    !validList(
      result.sections,
      item =>
        isObject(item) &&
        allowedSections.has(item.id) &&
        validPair(item) &&
        [
          'evaluated',
          'needs_improvement',
          'no_changes',
          'unavailable',
        ].includes(item.status) &&
        (
          item.status !== 'unavailable' ||
          (
            item.original === null &&
            item.projected === null
          )
        ) &&
        (item.summary == null || isText(item.summary))
    )
  ) {
    return null
  }

  const evaluatedSections = new Set(
    result.sections
      .filter(item => item.status !== 'unavailable')
      .map(item => item.id)
  )

  if (
    !validList(
      result.findings,
      item =>
        isObject(item) &&
        isText(item.id) &&
        ['strength', 'improvement'].includes(item.type) &&
        evaluatedSections.has(item.sectionId) &&
        isText(item.title) &&
        isText(item.description) &&
        isText(item.evidence) &&
        (
          item.type === 'strength'
            ? item.priority == null
            : Object.hasOwn(
                optimizationPriorities,
                item.priority
              )
        )
    )
  ) {
    return null
  }

  if (result.summary != null && !isText(result.summary)) {
    return null
  }

  return result
}

export function getOptimizationSummary(result, context) {
  const validated = validateOptimizationResult(result, context)

  if (!validated) return null

  const recommendations = validated.findings.filter(
    item => item.type === 'improvement'
  )

  return {
    totalRecommendations: recommendations.length,

    high: recommendations.filter(
      item => item.priority === 'high'
    ).length,

    medium: recommendations.filter(
      item => item.priority === 'medium'
    ).length,

    low: recommendations.filter(
      item => item.priority === 'low'
    ).length,

    sectionsEvaluated: validated.sections.filter(
      item => item.status !== 'unavailable'
    ).length,

    sectionsNeedingImprovement: validated.sections.filter(
      item => item.status === 'needs_improvement'
    ).length,

    sectionsWithoutChanges: validated.sections.filter(
      item => item.status === 'no_changes'
    ).length,

    partial: validated.status === 'partial',
  }
}
