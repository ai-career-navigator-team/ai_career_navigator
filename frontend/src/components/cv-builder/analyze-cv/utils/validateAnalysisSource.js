import { validateCVFile } from '../input/cvFileValidation'
import { isEligibleSavedCV } from './analysisSnapshot'

export async function validateAnalysisSource(selection, repository) {
  if (!selection) return 'unavailable'

  if (selection.source === 'upload') {
    const result = await validateCVFile(selection.file)
    return result.error ? 'invalid-upload' : null
  }

  const { error } = await resolveAnalyzedSavedCV(selection.record, repository)
  return error
}

export async function resolveAnalyzedSavedCV(selected, repository) {
  if (!selected) return { error: 'unavailable' }
  try {
    const record = await repository.get(selected.id)
    if (!isEligibleSavedCV(record)) return { error: 'unavailable' }
    // Legacy records may lack a revision. Compare complete renderer input, including photos.
    const revision = item => item.updatedAt ?? item.createdAt ?? null
    return record.title === selected.title && revision(record) === revision(selected) &&
      JSON.stringify(record.data) === JSON.stringify(selected.data)
      ? { error: null, record } : { error: 'changed' }
  } catch {
    return { error: 'unavailable' }
  }
}

export async function resolveHistoricalSource(document, repository) {
  if (document?.source !== 'saved' || !document.id || !document.revision) return null
  try {
    const record = await repository.get(document.id)
    return record &&
      (record.updatedAt ?? record.createdAt) === document.revision && isEligibleSavedCV(record) ? record : null
  } catch {
    return null
  }
}
