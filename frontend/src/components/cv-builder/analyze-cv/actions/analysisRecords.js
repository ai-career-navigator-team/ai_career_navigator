import { validateAnalysisResult } from '../analysisResultValidation.js'
import { normalizeAnalysisSettings } from '../utils/analysisSettingsValidation.js'

export const storageVersion = 1
const pick = (value, keys) => Object.fromEntries(keys.split(' ').filter(key => Object.hasOwn(value, key)).map(key => [key, value[key]]))
const text = value => typeof value === 'string' && Boolean(value.trim())
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value
const map = (collection, key, project) => collection && ({
  [key]: collection[key], ...(collection.records && { records: collection.records.map(project) })
})
const evidence = records => records?.map(item => pick(item, 'excerpt explanation sectionId sectionLabel page criterionId'))
const score = item => pick(item, 'availability score classification')
const finding = item => ({
  ...pick(item, 'id type categoryId title description sectionId sectionLabel criterionId priority recommendation'),
  evidence: evidence(item.evidence)
})
const insight = item => ({ ...pick(item, 'text priority'), evidence: evidence(item.evidence) })
const section = item => ({
  ...score(item), ...pick(item, 'id label presence sectionType sectionId assessment explanation recommendation findingIds recommendationIds'),
  evidence: evidence(item.evidence), strengths: item.strengths?.map(insight), improvements: item.improvements?.map(insight)
})
const recommendation = item => ({
  ...pick(item, 'id attemptId title description explanation original suggested priority type applicability categoryId sectionIds findingIds'),
  evidence: evidence(item.evidence),
  target: item.target && pick(item.target, 'operation attemptId documentId revision sectionId field expected entryId')
})

export function cleanReport(result, provenance) {
  if (result?.provenance !== provenance || !validateAnalysisResult(result, result?.operationId, result?.status)) return null
  const { document, settings } = result.context ?? {}
  if (!document || !text(document.name) || !settings) return null
  const normalized = normalizeAnalysisSettings(settings)
  if (!normalized) return null
  let source
  if (document.source === 'saved' && text(document.id) &&
      (document.revision == null || text(document.revision))) {
    source = { source: 'saved', id: document.id, name: document.name, revision: document.revision ?? null }
  } else if (document.source === 'upload' && ['pdf', 'docx'].includes(document.format)) {
    source = pick(document, 'source name format')
  } else return null
  return structuredClone({
    ...pick(result, 'schemaVersion rubricVersion operationId status provenance completedAt summary'),
    overall: { ...score(result.overall), ...pick(result.overall, 'summary authoritative') },
    categories: result.categories.map(item => ({
      ...score(item), ...pick(item, 'id nominalWeight effectiveWeight'),
      criteria: item.criteria?.map(criterion => pick(criterion, 'id points'))
    })),
    findings: map(result.findings, 'status', finding),
    sections: map(result.sections, 'coverage', section),
    recommendations: map(result.recommendations, 'status', recommendation),
    context: { document: source, settings: normalized }
  })
}

export function analysisRecord(report, workspaceId, savedAt, id) {
  return { version: storageVersion, workspaceId, id, identity: report.operationId, savedAt, report }
}

export function readAnalysis(row, workspaceId, provenance) {
  if (row?.version !== storageVersion || row.workspaceId !== workspaceId || !date(row.savedAt) ||
      !text(row.id) || row.identity !== row.report?.operationId) return null
  const report = cleanReport(row.report, provenance)
  return report && analysisRecord(report, workspaceId, row.savedAt, row.id)
}

export function suggestionRecord(report, recordId, edited, workspaceId, savedAt, id) {
  const record = report.recommendations?.records?.find(item => item.id === recordId)
  if (!record || (edited != null && (!record.suggested || !text(edited)))) return null
  const labels = (report.sections?.records ?? []).filter(item => record.sectionIds?.includes(item.sectionId ?? item.id))
    .map(item => ({ id: item.sectionId ?? item.id, label: item.label }))
  return structuredClone({
    version: storageVersion, workspaceId, id, identity: JSON.stringify([report.operationId, record.id]), savedAt,
    attemptId: report.operationId, provenance: report.provenance, source: report.context.document, sections: labels,
    recommendation: { ...pick(record, 'id title description explanation original suggested priority type'), edited: edited ?? null }
  })
}

export function readSuggestion(row, workspaceId, provenance) {
  if (row?.version !== storageVersion || row.workspaceId !== workspaceId || row.provenance !== provenance ||
      !date(row.savedAt) || !text(row.id) || !text(row.attemptId) || !text(row.source?.name) ||
      !['saved', 'upload'].includes(row.source.source) || !Array.isArray(row.sections) ||
      !row.sections.every(item => text(item?.id) && text(item.label)) ||
      new Set(row.sections.map(item => item.id)).size !== row.sections.length) return null
  const item = row.recommendation
  if (!item || row.identity !== JSON.stringify([row.attemptId, item.id]) ||
      !text(item.id) || !text(item.title) || !text(item.explanation) ||
      (item.description != null && !text(item.description)) ||
      (item.priority != null && !['high', 'medium', 'low'].includes(item.priority)) ||
      (item.edited != null && (!text(item.edited) || !text(item.suggested)))) return null
  if (item.type === 'guidance' ? item.suggested != null || item.original != null :
    !text(item.suggested) || (item.type === 'addition' ? item.original != null :
      item.type !== 'replacement' || !text(item.original))) return null
  if (row.source.source === 'saved' ? !text(row.source.id) ||
      (row.source.revision != null && !text(row.source.revision)) :
    !['pdf', 'docx'].includes(row.source.format)) return null
  return {
    ...pick(row, 'version workspaceId id identity savedAt attemptId provenance'),
    source: pick(row.source, row.source.source === 'saved' ? 'source id name revision' : 'source name format'),
    sections: row.sections.map(section => pick(section, 'id label')),
    recommendation: pick(item, 'id title description explanation original suggested priority type edited')
  }
}
