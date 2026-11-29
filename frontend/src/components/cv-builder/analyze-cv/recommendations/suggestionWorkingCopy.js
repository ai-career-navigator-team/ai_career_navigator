import { editableFields, hasText } from './recommendationValidation.js'

function fieldOwner(data, target) {
  if (target.field === 'summary' && target.sectionId === 'summary' && target.entryId == null) {
    return [data.basicInformation, 'summary']
  }
  if (target.field === 'experience_description' && target.sectionId === 'experience' && target.entryId && Array.isArray(data.workExperience)) {
    const matches = data.workExperience.filter(entry => entry?.id === target.entryId)
    if (matches?.length === 1) return [matches[0], 'description']
  }
  return []
}

function matchTarget({ state, recommendation, replacement, attemptId,
  workspaceId, authorized, source, snapshot }) {
  const target = recommendation.target
  if (!authorized(workspaceId) || recommendation.applicability !== 'structured' ||
      recommendation.attemptId !== attemptId || target?.attemptId !== attemptId ||
      target.operation !== 'replace_text' || !hasText(replacement) ||
      typeof target.field !== 'string' || !Object.hasOwn(editableFields, target.field) || replacement.length > editableFields[target.field] ||
      source?.id !== target.documentId || !source.data || source.workspaceId !== workspaceId ||
      snapshot?.localCVId !== target.documentId || snapshot.revision !== target.revision ||
      (source.updatedAt ?? source.createdAt) !== target.revision ||
      source.data.sections?.settings?.[target.sectionId]?.hidden ||
      !Array.isArray(snapshot.sections) || !snapshot.sections.some(section => section?.id === target.sectionId) ||
      (state && (state.attemptId !== attemptId || state.workspaceId !== workspaceId || state.sourceId !== source.id)) ||
      state?.applied.has(recommendation.id)) return null

  const key = JSON.stringify([target.sectionId, target.entryId ?? null, target.field])
  if (state?.targets.has(key)) return null
  const [original, field] = fieldOwner(source.data, target)
  const [current] = fieldOwner(state?.data ?? source.data, target)
  if (!original || !current || original[field] !== target.expected || current[field] !== target.expected) return null

  return { key, field }
}

export function canApplySuggestion(options) {
  return Boolean(matchTarget(options))
}

export function applyReviewedSuggestion(options) {
  if (!options.confirmed) return null
  const match = matchTarget(options)
  if (!match) return null
  const { state, recommendation, replacement, attemptId, workspaceId, source } = options
  const { key, field } = match
  const target = recommendation.target
  const data = structuredClone(state?.data ?? source.data)
  const [owner] = fieldOwner(data, target)
  owner[field] = replacement
  return { attemptId, workspaceId, sourceId: source.id, data,
    applied: new Set([...(state?.applied ?? []), recommendation.id]),
    targets: new Set([...(state?.targets ?? []), key]),
    reviewed: [...(state?.reviewed ?? []), { id: recommendation.id, replacement }] }
}
