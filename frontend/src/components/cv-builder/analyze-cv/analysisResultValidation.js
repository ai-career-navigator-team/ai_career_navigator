import { validateRecommendations } from './recommendations/recommendationValidation.js'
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
    Array.from(result.criteria).every(criterion => {
      if (!object(criterion)) return false
      const definition = category.criteria.find(item => item.id === criterion.id)
      return definition && range(criterion.points, definition.max)
    }) && unique(result.criteria)
}

export const findingPriorities = { high: 'High', medium: 'Medium', low: 'Low' }

const optionalText = value => value == null || text(value)
const identifier = value => text(value) && !/\s/u.test(value)
const validSection = item => (item.sectionId == null || identifier(item.sectionId)) && optionalText(item.sectionLabel)
const validCriterion = (id, category) => id == null || (category ? [category] : scoreCategories).some(group => group.criteria.some(criterion => criterion.id === id))

function validEvidence(item, category) {
  return object(item) && validSection(item) && validCriterion(item.criterionId, category) &&
    optionalText(item.excerpt) && optionalText(item.explanation) &&
    (item.page == null || (Number.isSafeInteger(item.page) && item.page > 0)) &&
    [item.excerpt, item.explanation, item.sectionId, item.sectionLabel, item.page, item.criterionId].some(value => value != null)
}

const validEvidenceList = (evidence, category) => evidence == null ||
  (Array.isArray(evidence) && Array.from(evidence).every(entry => validEvidence(entry, category)))

const validPriority = priority => priority == null ||
  (typeof priority === 'string' && Object.hasOwn(findingPriorities, priority))

function validFinding(item) {
  if (!object(item) || !identifier(item.id) || !findingTypes.some(type => type.id === item.type) ||
      !text(item.title) || !text(item.description) || !validSection(item) || !optionalText(item.recommendation) ||
      !validPriority(item.priority)) return false
  const category = scoreCategories.find(category => category.id === item.categoryId)
  return Boolean(category && validCriterion(item.criterionId, category) &&
    validEvidenceList(item.evidence, category))
}

function validFindings(findings) {
  return findings == null || (object(findings) &&
    ['complete', 'incomplete', 'unavailable'].includes(findings.status) &&
    (findings.records == null ? findings.status !== 'complete' :
      findings.status !== 'unavailable' && Array.isArray(findings.records) &&
      Array.from(findings.records).every(validFinding) &&
      unique(findings.records)))
}

export function getFindingCounts(findings) {
  if (!validFindings(findings) || findings?.status !== 'complete') return null
  return Object.fromEntries(findingTypes.map(({ id }) => [id, findings.records.filter(item => item.type === id).length]))
}

export const sectionAssessmentLabels = {
  analyzed: 'Analyzed',
  needs_improvement: 'Needs Improvement',
  missing_recommended: 'Missing Recommended Section'
}

function validReferences(ids, isValid = identifier) {
  return ids == null || (Array.isArray(ids) && Array.from(ids).every(isValid) && new Set(ids).size === ids.length)
}

function validSectionInsights(items, allowPriority) {
  return items == null || (Array.isArray(items) && Array.from(items).every(item =>
    object(item) && text(item.text) && validEvidenceList(item.evidence) &&
    (allowPriority ? validPriority(item.priority) : item.priority == null)
  ))
}

function validSectionAnalysis(record, findingIds, visibleSectionIds) {
  if (!scored(record) || !identifier(record.id) || !text(record.label) ||
      !['present', 'absent'].includes(record.presence) ||
      (record.sectionType != null && !identifier(record.sectionType)) ||
      (record.sectionId != null && (!identifier(record.sectionId) || (visibleSectionIds && !visibleSectionIds.has(record.sectionId)))) ||
      !optionalText(record.explanation) || !optionalText(record.recommendation) ||
      !validEvidenceList(record.evidence) || !validReferences(record.findingIds, id => findingIds.has(id)) ||
      !validReferences(record.recommendationIds) || !validSectionInsights(record.strengths, false) ||
      !validSectionInsights(record.improvements, true)) return false

  if (visibleSectionIds && [record, ...(record.strengths ?? []), ...(record.improvements ?? [])].some(item =>
    item.evidence?.some(entry => entry.sectionId != null && !visibleSectionIds.has(entry.sectionId))
  )) return false

  if (record.presence === 'absent') {
    return record.sectionId == null && record.availability === 'not_applicable' &&
      (record.assessment == null || (record.assessment === 'missing_recommended' && text(record.explanation))) &&
      !record.strengths?.length && !record.improvements?.length
  }
  if (record.availability === 'available') {
    return record.assessment == null || ['analyzed', 'needs_improvement'].includes(record.assessment)
  }
  return record.assessment == null && !record.strengths?.length && !record.improvements?.length
}

function validSectionCoverage(sections, findings, visibleSectionIds) {
  if (sections == null) return true
  if (!object(sections) || !['complete', 'incomplete', 'unavailable'].includes(sections.coverage)) return false
  if (sections.coverage === 'unavailable') return sections.records == null
  if (!Array.isArray(sections.records)) return false

  const findingIds = new Set(findings?.records?.map(item => item.id))
  const records = Array.from(sections.records)
  if (!records.every(record => validSectionAnalysis(record, findingIds, visibleSectionIds)) || !unique(records)) return false

  const documentIds = records.flatMap(record => record.sectionId == null ? [] : [record.sectionId])
  if (new Set(documentIds).size !== documentIds.length) return false
  return sections.coverage !== 'complete' ||
    records.every(record => ['available', 'not_applicable'].includes(record.availability))
}

// The results view calls this only with validated section analysis.
export function getSectionCounts(sections) {
  if (!sections || sections.coverage === 'unavailable') return null
  const scoredSections = sections.records.filter(record => record.availability === 'available')
  if (!scoredSections.length && sections.coverage === 'incomplete') return null
  const strong = scoredSections.filter(record => Math.round(record.score) >= 80).length
  return { analyzed: scoredSections.length, strong, needImprovement: scoredSections.length - strong }
}

// Document metadata and settings are captured by the lifecycle. A future saved-CV evaluator
// can supply the visible instance IDs from the authorized snapshot. Demo IDs are synthetic.
export function validateAnalysisResult(result, operationId, status, visibleSectionIds) {
  if (!object(result) || result.schemaVersion !== 1 || result.rubricVersion !== rubricVersion ||
      !text(operationId) || result.operationId !== operationId || result.status !== status ||
      !['completed', 'partial'].includes(status) || !['demo', 'live'].includes(result.provenance) ||
      (result.completedAt != null && (typeof result.completedAt !== 'string' ||
        !Number.isFinite(Date.parse(result.completedAt)) || new Date(result.completedAt).toISOString() !== result.completedAt)) ||
      !scored(result.overall) || !Array.isArray(result.categories) || result.categories.length !== scoreCategories.length ||
      !Array.from(result.categories).every(validCategory) || !unique(result.categories) ||
      !validFindings(result.findings) ||
      !validSectionCoverage(result.sections, result.findings, visibleSectionIds) ||
      !validateRecommendations(result, validEvidenceList, findingPriorities) ||
      [result.summary, result.overall.summary].some(value => value != null && !text(value))) return null

  const completeCategories = result.categories.every(({ availability }) => ['available', 'not_applicable'].includes(availability))
  if (status === 'completed' && !completeCategories) return null
  if (result.overall.availability === 'available' &&
      (status !== 'completed' || result.overall.authoritative !== true ||
        !result.categories.some(({ availability }) => availability === 'available'))) return null
  if (result.overall.authoritative != null && typeof result.overall.authoritative !== 'boolean') return null
  return result
}
