import { REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE } from './sectionRelevance.js'
export const COMPATIBILITY_VERSION = 1
export const COMPATIBILITY_SOURCES = Object.freeze(['profile', 'skills', 'cv', 'goals'])
export const MATCH_VALUES = Object.freeze({ matched: 1, partial_match: 0.5, not_matched: 0 })
export const MATCH_STATUSES = Object.freeze([...Object.keys(MATCH_VALUES), 'unknown', 'not_assessed'])
export const COMPATIBILITY_WEIGHTS = Object.freeze({ required: 3, preferred: 1, unspecified: 1 })
export const MIN_COVERAGE = 70
const dimensions = Object.freeze({ qualification: 'other', technical: 'technical', soft: 'soft', education: 'education', experience: 'experience', language: 'language', certification: 'certification', research: 'other' })
export function compatibilityDimension(category) {
  return Object.hasOwn(dimensions, category) ? dimensions[category] : null
}
// Only a trusted caller may supply authorization and availability. Never derive them from provider output.
export function getCompatibilitySources(requested = [], trusted = {}) {
  return COMPATIBILITY_SOURCES.map(id => {
    const entry = Object.hasOwn(trusted, id) ? trusted[id] : null
    const selected = requested.includes(id)
    const authorized = selected && entry?.authorized === true && entry?.revoked !== true
    const available = authorized && entry?.available === true && entry?.verified === true
    return { id, requested: selected, authorized, available,
      status: !selected ? 'not_requested' : entry?.revoked === true ? 'revoked' : !authorized ? 'requested' : available ? 'available' : 'unavailable' }
  })
}
export function calculateCompatibility(requirements, comparisons) {
  if (!Array.isArray(requirements) || !Array.isArray(comparisons)) throw new TypeError('Invalid comparison input')
  const ids = new Set()
  const eligible = new Map()
  for (const item of requirements) {
    if (!item || typeof item.id !== 'string' || !item.id || ids.has(item.id) || !Object.hasOwn(REQUIREMENT_CATEGORIES, item.category) || !Object.hasOwn(REQUIREMENT_IMPORTANCE, item.importance)) throw new TypeError('Invalid requirement')
    ids.add(item.id)
    const dimension = compatibilityDimension(item.category)
    if (dimension) eligible.set(item.id, { ...item, dimension })
  }
  const matches = new Map()
  for (const comparison of comparisons) {
    if (!comparison || !eligible.has(comparison.requirementId) || matches.has(comparison.requirementId) || !MATCH_STATUSES.includes(comparison.status)) throw new TypeError('Invalid comparison')
    matches.set(comparison.requirementId, comparison.status)
  }
  const summarize = items => {
    let total = 0, assessed = 0, points = 0, assessedCount = 0
    for (const item of items) {
      const weight = COMPATIBILITY_WEIGHTS[item.importance]
      total += weight
      const status = matches.get(item.id)
      if (Object.hasOwn(MATCH_VALUES, status)) {
        assessed += weight
        points += weight * MATCH_VALUES[status]
        assessedCount++
      }
    }
    const coverage = total ? 100 * assessed / total : 0
    return { score: assessed && coverage >= MIN_COVERAGE && assessedCount >= Math.min(2, items.length) ? Math.round(100 * points / assessed) : null,
      coverage: Math.round(coverage * 100) / 100, assessedCount, totalCount: items.length }
  }
  const items = [...eligible.values()]
  return { ...summarize(items), dimensions: Object.fromEntries([...new Set(items.map(item => item.dimension))].map(id => [id, summarize(items.filter(item => item.dimension === id))])) }
}
