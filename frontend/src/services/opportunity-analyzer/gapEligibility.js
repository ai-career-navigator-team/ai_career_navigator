import { REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE } from './sectionRelevance.js'
export const GAP_ELIGIBILITY_VERSION = 1
const skillCategories = ['technical', 'soft', 'language']
const eligibilityCategories = ['qualification', 'education', 'experience', 'language', 'certification', 'eligibility', 'documents', 'mobility', 'commitment', 'registration', 'team', 'research']
export function relevantRequirements(kind, requirements) {
  if (!['skillGaps', 'eligibility'].includes(kind) || !Array.isArray(requirements)) throw new TypeError('Invalid input')
  const ids = new Set()
  for (const r of requirements) {
    if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id) || !Object.hasOwn(REQUIREMENT_CATEGORIES,r.category) || !Object.hasOwn(REQUIREMENT_IMPORTANCE,r.importance)) throw new TypeError('Invalid requirement')
    ids.add(r.id)
  }
  return requirements.filter(r => kind === 'skillGaps' ? skillCategories.includes(r.category) : r.importance === 'required' && eligibilityCategories.includes(r.category))
}
// No profile access: only an inventory of criteria, never a personal conclusion.
export function buildUnassessedReview(kind, requirements) {
  return { schemaVersion: GAP_ELIGIBILITY_VERSION, items: relevantRequirements(kind, requirements).map(r => ({ requirementId: r.id, status: 'unknown' })) }
}
export function validateUnassessedReview(kind, data, requirements) {
  try {
    const expected = buildUnassessedReview(kind, requirements)
    if (!data || Object.keys(data).length !== 2 || data.schemaVersion !== GAP_ELIGIBILITY_VERSION || !Array.isArray(data.items) || data.items.length !== expected.items.length) return false
    const ids = new Set(expected.items.map(r => r.requirementId))
    return data.items.every(r => r && Object.keys(r).length === 2 && r.status === 'unknown' && ids.delete(r.requirementId)) && ids.size === 0
  } catch { return false }
}
// Priority is based on declared importance, not inferred proficiency.
export function skillPriority(requirement) {
  return requirement.importance === 'required' ? 'high' : requirement.importance === 'preferred' ? 'normal' : 'unspecified'
}
