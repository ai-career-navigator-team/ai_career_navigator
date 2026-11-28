import { availabilityLabels, findingTypes, rubricVersion, scoreCategories, scoreClassification } from './analysisScoreCatalog.js'

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const text = value => typeof value === 'string' && Boolean(value.trim())
const range = (value, max = 100) => Number.isFinite(value) && value >= 0 && value <= max
const unique = items => new Set(items.map(item => item.id)).size === items.length
const scored = result => object(result) && typeof result.availability === 'string' && Object.hasOwn(availabilityLabels, result.availability) &&
  (result.availability === 'available' ? range(result.score) && result.classification === scoreClassification(result.score).id
    : result.score == null && result.classification == null)

function validCategory(result) {
  if (!scored(result)) return false
  const category = scoreCategories.find(item => item.id === result.id)
  if (!category || result.nominalWeight !== category.weight ||
      (result.effectiveWeight != null && (!range(result.effectiveWeight) ||
        (result.availability !== 'available' && result.effectiveWeight !== 0)))) return false
  if (result.criteria == null) return true
  return result.availability === 'available' && Array.isArray(result.criteria) &&
    result.criteria.every(criterion => {
      if (!object(criterion)) return false
      const definition = category.criteria.find(item => item.id === criterion.id)
      return definition && range(criterion.points, definition.max)
    }) && unique(result.criteria)
}

function validFindings(findings) {
  return findings == null || (object(findings) &&
    ['complete', 'incomplete', 'unavailable'].includes(findings.status) &&
    (findings.records == null ? findings.status !== 'complete' :
      findings.status !== 'unavailable' && Array.isArray(findings.records) &&
      findings.records.every(item => object(item) && text(item.id) && findingTypes.some(type => type.id === item.type)) &&
      unique(findings.records)))
}

export function getFindingCounts(findings) {
  if (!validFindings(findings) || findings?.status !== 'complete') return null
  return Object.fromEntries(findingTypes.map(({ id }) => [id, findings.records.filter(item => item.type === id).length]))
}

// This validates the score payload. Document metadata and settings are captured locally by the lifecycle.
export function validateAnalysisResult(result, operationId, status) {
  if (!object(result) || result.schemaVersion !== 1 || result.rubricVersion !== rubricVersion ||
      !text(operationId) || result.operationId !== operationId || result.status !== status ||
      !['completed', 'partial'].includes(status) || !['demo', 'live'].includes(result.provenance) ||
      (result.completedAt != null && (typeof result.completedAt !== 'string' ||
        !Number.isFinite(Date.parse(result.completedAt)) || new Date(result.completedAt).toISOString() !== result.completedAt)) ||
      !scored(result.overall) || !Array.isArray(result.categories) || result.categories.length !== scoreCategories.length ||
      !result.categories.every(validCategory) || !unique(result.categories) ||
      !validFindings(result.findings) ||
      [result.summary, result.overall.summary].some(value => value != null && !text(value))) return null

  const completeCategories = result.categories.every(({ availability }) => ['available', 'not_applicable'].includes(availability))
  if (status === 'completed' && !completeCategories) return null
  if (result.overall.availability === 'available' &&
      (status !== 'completed' || result.overall.authoritative !== true ||
        !result.categories.some(({ availability }) => availability === 'available'))) return null
  if (result.overall.authoritative != null && typeof result.overall.authoritative !== 'boolean') return null
  return result
}
