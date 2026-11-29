import { createAnalysisNotification } from '../../cvNotificationEvents.js'
import { validateAnalysisResult } from '../analysisResultValidation.js'

export function isAuthoritativeAnalysis(result, attemptId) {
  return result?.provenance === 'live' && !result.context?.syntheticApplication &&
    result.findings?.status !== 'incomplete' && result.sections?.coverage !== 'incomplete' &&
    result.recommendations?.status !== 'incomplete' &&
    result.overall?.availability === 'available' && result.overall.authoritative === true &&
    Boolean(validateAnalysisResult(result, attemptId, 'completed'))
}

function publishIfCurrent(type, id, result, { workspaceId, authorize, isCurrent, publish }) {
  try {
    if (!authorize(workspaceId) || !isCurrent() || !isAuthoritativeAnalysis(result, result?.operationId)) return
    const event = createAnalysisNotification(type, id)
    if (event) Promise.resolve(publish(event)).catch(() => {})
  } catch {
    // The result or save has already succeeded. Feed availability cannot change it.
  }
}

export function notifyAnalysisCompleted(result, scope) {
  publishIfCurrent('cv.analysis.completed', result?.operationId, result, scope)
}

export async function saveAnalysisAndNotify(repository, result, scope) {
  const { record, created } = await repository.saveAnalysisWithOutcome(scope.workspaceId, result)
  if (result?.provenance === 'live' && result.status === 'completed' && !result.context?.syntheticApplication &&
      created && record?.workspaceId === scope.workspaceId &&
      record.identity === result.operationId && record.report?.operationId === result.operationId) {
    publishIfCurrent('cv.analysis.saved', record.id, record.report, scope)
  }
  return record
}
