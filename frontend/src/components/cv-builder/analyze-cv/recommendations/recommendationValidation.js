import { scoreCategories } from '../analysisScoreCatalog.js'

const object = value => value && typeof value === 'object' && !Array.isArray(value)
export const hasText = value => typeof value === 'string' && Boolean(value.trim())
const id = value => hasText(value) && !/\s/u.test(value)
const optional = value => value == null || hasText(value)
const references = (values, valid) => values == null || (
  Array.isArray(values) && Array.from(values).every(valid) && new Set(values).size === values.length
)

export const editableFields = Object.freeze({ summary: 500, experience_description: 1000 })

function validTarget(target, attempt) {
  return object(target) && target.operation === 'replace_text' && target.attemptId === attempt &&
    id(target.documentId) && hasText(target.revision) && id(target.sectionId) &&
    typeof target.field === 'string' && Object.hasOwn(editableFields, target.field) && hasText(target.expected) &&
    (target.field === 'summary' ? target.sectionId === 'summary' && target.entryId == null :
      target.sectionId === 'experience' && id(target.entryId))
}

export function validateRecommendations(result, validEvidence, priorities) {
  const { recommendations, operationId } = result
  if (recommendations == null) return !(result.sections?.records ?? []).some(section => section.recommendationIds?.length)
  if (!object(recommendations) || !['complete', 'incomplete', 'unavailable'].includes(recommendations.status)) return false
  const records = recommendations.records
  if (recommendations.status === 'unavailable' ? records != null : !Array.isArray(records)) return false
  const sections = result.sections?.records ?? []
  const sectionIds = new Set(sections.map(section => section.sectionId ?? section.id))
  const findingIds = new Set(result.findings?.records?.map(finding => finding.id))
  const recommendationIds = new Set()
  for (const record of records ?? []) {
    if (!object(record) || !id(record.id) || recommendationIds.has(record.id) ||
        record.attemptId !== operationId || !hasText(record.title) || !hasText(record.explanation) ||
        !optional(record.description) || !optional(record.original) || !optional(record.suggested) ||
        !['guidance', 'replacement', 'addition'].includes(record.type) ||
        !['manual', 'structured', 'unsupported'].includes(record.applicability) ||
        (record.priority != null && (typeof record.priority !== 'string' || !Object.hasOwn(priorities, record.priority))) ||
        !references(record.sectionIds, value => sectionIds.has(value)) ||
        !references(record.findingIds, value => findingIds.has(value))) return false
    const category = scoreCategories.find(item => item.id === record.categoryId)
    if ((record.categoryId != null && !category) || !validEvidence(record.evidence, category)) return false
    if (record.type === 'guidance' ? record.original != null || record.suggested != null :
      !hasText(record.suggested) || (record.type === 'replacement' ? !hasText(record.original) : record.original != null)) return false
    if (record.applicability === 'structured' ?
      record.type !== 'replacement' || !validTarget(record.target, operationId) ||
        record.original !== record.target.expected || !record.sectionIds?.includes(record.target.sectionId) :
      record.target != null) return false
    recommendationIds.add(record.id)
  }
  return sections.every(section => (section.recommendationIds ?? []).every(id =>
    records?.some(record => record.id === id && record.sectionIds?.includes(section.sectionId ?? section.id))))
}

export function recommendationView(collection, saved, priority, section) {
  const records = collection?.records ?? []
  const known = collection?.status === 'complete' || records.length > 0
  return {
    total: known ? records.length : null,
    high: known ? records.filter(record => record.priority === 'high').length : null,
    saved: records.filter(record => saved.has(record.id)).length,
    visible: records.filter(record =>
      (priority === 'all' || (priority === 'saved' ? saved.has(record.id) : record.priority === priority)) &&
      (!section || record.sectionIds?.includes(section)))
  }
}

// The lifecycle owns the validated payload. Review text stays in independent component state.
export function freezeRecommendationData(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(freezeRecommendationData)
  }
  return value
}
