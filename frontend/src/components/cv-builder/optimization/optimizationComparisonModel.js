import {
  validateOptimizationResult,
  getPotentialImprovement,
} from './optimizationResultValidation.js'

import {
  getOptimizationSuggestions,
  filterSuggestions,
} from './optimizationSuggestionsModel.js'

export function getComparisonModel(result, context) {
  const validated = validateOptimizationResult(result, context)
  if (!validated) return null

  const suggestions = getOptimizationSuggestions(result, context)
  if (!suggestions) return null

  const changes = suggestions.filter(
    item => item.status === 'proposed'
  )

  return {
    originalScore: validated.overall.original,
    projectedScore: validated.overall.projected,
    improvement: getPotentialImprovement(validated.overall),
    categories: validated.categories,
    sections: validated.sections,
    changes,
    guidanceCount: suggestions.length - changes.length,
    partial: validated.status === 'partial',
    demo: validated.provenance === 'demo',
  }
}

export function getVisibleChanges(model, filters = {}) {
  if (!model) return []
  return filterSuggestions(model.changes, filters)
}

export function getTextDifference(original, suggested) {
  if (typeof original !== 'string' ||
      typeof suggested !== 'string') {
    return null
  }

  if (original.length > 10000 || suggested.length > 10000) {
    return null
  }

  const before = Array.from(original)
  const after = Array.from(suggested)

  let prefix = 0
  let suffix = 0

  while (
    prefix < before.length &&
    prefix < after.length &&
    before[prefix] === after[prefix]
  ) {
    prefix++
  }

  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] ===
      after[after.length - 1 - suffix]
  ) {
    suffix++
  }

  const leading = before.slice(0, prefix).join('')
  const trailing = suffix
    ? before.slice(before.length - suffix).join('')
    : ''

  return {
    leading,
    removed: before.slice(
      prefix, before.length - suffix
    ).join(''),
    added: after.slice(
      prefix, after.length - suffix
    ).join(''),
    trailing,
  }
}
