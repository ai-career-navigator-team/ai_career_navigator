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

  try {
    const record = await cvRepository.get(workspaceId, selection.record.id)
    const snapshot = createAnalysisSnapshot(record)
    if (!snapshot) return 'unavailable'

    const selected = createAnalysisSnapshot(selection.record)
    // Compare both revision and visible content for older records without revision metadata.
    return record.title === selection.record.title && JSON.stringify(snapshot) === JSON.stringify(selected)
      ? null : 'changed'
  } catch {
    return 'unavailable'
  }
}
