import { getAnalysisNotificationTarget, isAnalysisNotification } from './cvNotificationEvents.js'
import { isAuthoritativeAnalysis } from './analyze-cv/actions/analysisNotifications.js'

export const unavailableCVMessage = 'This CV is no longer available.'
export const unavailableAnalysisMessage = 'This analysis is no longer available.'

export function getCVNotificationTarget(item) {
  if (isAnalysisNotification(item?.type)) return getAnalysisNotificationTarget(item)
  const target = item?.target
  if (item?.type === 'cv.deleted' || target?.kind !== 'cv') return null
  return typeof target.id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(target.id) ? { kind: target.kind, id: target.id } : null
}

export const unavailableNotificationMessage = target =>
  target.kind === 'cv' ? unavailableCVMessage : unavailableAnalysisMessage

export async function resolveCVNotificationTarget(target, workspaceId, { authorize, getCV, getAnalysis, getCurrent }) {
  if (!authorize(workspaceId)) return null
  let record
  if (target.kind === 'analysis-result') {
    record = getCurrent?.(target.id)
    if (!isAuthoritativeAnalysis(record, target.id)) return null
  } else if (target.kind === 'saved-analysis') {
    record = await getAnalysis(workspaceId, target.id)
    if (record?.workspaceId !== workspaceId || record.id !== target.id ||
        !isAuthoritativeAnalysis(record.report, record.identity)) return null
  } else if (target.kind === 'cv') {
    record = await getCV(workspaceId, target.id)
    if (record?.workspaceId !== workspaceId || record.id !== target.id || !record.data) return null
  } else return null
  return authorize(workspaceId) ? record : null
}
