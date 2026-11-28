import { applyReviewedSuggestion } from '../recommendations/suggestionWorkingCopy.js'

export function prepareEditableCopy({ result, source, snapshot, workingCopy, title, workspaceId, authorized, simulated = false }) {
  const document = result.context.document
  const provenance = simulated ? 'demo' : 'live'
  const revision = source?.updatedAt ?? source?.createdAt
  if (!authorized(workspaceId) || result.provenance !== provenance ||
      document.source !== 'saved' || !document.revision || revision !== document.revision ||
      source?.id !== document.id || source.workspaceId !== workspaceId ||
      typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      snapshot?.localCVId !== source.id || snapshot.revision !== revision) return null

  let replay = null
  if (workingCopy) {
    if (workingCopy.workspaceId !== workspaceId || workingCopy.sourceId !== source.id ||
        workingCopy.attemptId !== result.operationId || !Array.isArray(workingCopy.reviewed) ||
        !workingCopy.reviewed.length) return null
    for (const { id, replacement } of workingCopy.reviewed) {
      const recommendation = result.recommendations?.records?.find(item => item.id === id)
      if (!recommendation) return null
      replay = applyReviewedSuggestion({ state: replay, recommendation, replacement, confirmed: true,
        attemptId: result.operationId, workspaceId, authorized, source, snapshot })
      if (!replay) return null
    }
    if (JSON.stringify(replay.data) !== JSON.stringify(workingCopy.data) ||
        replay.applied.size !== workingCopy.applied?.size ||
        [...replay.applied].some(id => !workingCopy.applied.has(id))) return null
  }
  const id = crypto.randomUUID()
  if (id === source.id) return null
  return { id, createdAt: new Date().toISOString(), title: title.trim(), data: structuredClone(replay?.data ?? source.data) }
}
