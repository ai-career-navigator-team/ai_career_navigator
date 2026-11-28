import { cvRepository } from '../../../../services/cvRepository'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'
import { validateCVFile } from '../input/cvFileValidation'
import { createAnalysisSnapshot } from './analysisSnapshot'

export async function validateAnalysisSource(selection, workspaceId) {
  if (!selection || !isCVWorkspaceActive(workspaceId)) return 'unavailable'

  if (selection.source === 'upload') {
    const result = await validateCVFile(selection.file)
    return result.error ? 'invalid-upload' : null
  }

  const { error } = await resolveAnalyzedSavedCV(selection.record, workspaceId)
  return error
}

export async function resolveAnalyzedSavedCV(selected, workspaceId) {
  if (!selected || !isCVWorkspaceActive(workspaceId)) return { error: 'unavailable' }
  try {
    const record = await cvRepository.get(workspaceId, selected.id)
    if (!isCVWorkspaceActive(workspaceId) || !createAnalysisSnapshot(record)) return { error: 'unavailable' }
    // Legacy records may lack a revision. Compare complete renderer input, including photos.
    const revision = item => item.updatedAt ?? item.createdAt ?? null
    return record.title === selected.title && revision(record) === revision(selected) &&
      JSON.stringify(record.data) === JSON.stringify(selected.data)
      ? { error: null, record } : { error: 'changed' }
  } catch {
    return { error: 'unavailable' }
  }
}

export async function resolveHistoricalSource(document, workspaceId) {
  if (!isCVWorkspaceActive(workspaceId) || document?.source !== 'saved' || !document.id || !document.revision) return null
  try {
    const record = await cvRepository.get(workspaceId, document.id)
    return isCVWorkspaceActive(workspaceId) && record &&
      (record.updatedAt ?? record.createdAt) === document.revision && createAnalysisSnapshot(record) ? record : null
  } catch {
    return null
  }
}
