import { assessmentRepository } from '../assessment/assessmentRepository'
import { careerProfileService } from '../careerProfile/careerProfileService'
import { createCareerGuidanceViewModel, validateCareerGuidance } from './careerGuidanceData'

const unauthorized = { status: 'unavailable', reason: 'workspace-unavailable' }
const missing = { status: 'unavailable', reason: 'missing-source' }
const incompatible = { status: 'unavailable', reason: 'incompatible-source' }
const failed = reason => ({ status: 'failed', reason })

export function createCareerGuidanceService({
  source = careerProfileService,
  isDeleted = assessmentRepository.wasCompletedDeleted,
  provider
} = {}) {
  async function retrieve(workspaceId, requestedId, signal) {
    function canContinue() {
      signal?.throwIfAborted()
      return source.isAuthorized(workspaceId)
    }

    async function verifyDeletion(sessionId) {
      try {
        const deleted = await isDeleted(workspaceId, sessionId, signal)
        if (!canContinue()) return unauthorized
        if (deleted) return missing
      } catch {
        return canContinue() ? failed('storage-failure') : unauthorized
      }
    }

    if (!canContinue()) return unauthorized
    const history = await source.history(workspaceId, signal)
    if (!canContinue() || history.reason === 'workspace-unavailable') return unauthorized
    if (history.status === 'failed') return failed('storage-failure')
    if (history.status === 'incompatible') return incompatible

    const selected = requestedId === undefined
      ? history.entries?.[0]
      : history.entries?.find(entry => entry.sessionId === requestedId)
    if (!selected) return requestedId === undefined ? { status: 'empty' } : missing

    const { sessionId } = selected
    const invalidSource = await verifyDeletion(sessionId)
    if (!canContinue()) return unauthorized
    if (invalidSource) return invalidSource
    if (!provider) return { status: 'unavailable', reason: 'provider-unavailable', sourceAssessmentId: sessionId }

    const analysis = await source.retrieve(workspaceId, sessionId, signal)
    if (!canContinue() || analysis.reason === 'workspace-unavailable') return unauthorized
    if (analysis.reason === 'missing-record') return missing
    if (analysis.reason === 'incompatible-record') return incompatible
    if (analysis.reason === 'storage-failure') return failed('storage-failure')

    const { status, profile } = analysis
    if (status !== 'ready') return {
      status, reason: 'source-analysis', sourceAssessmentId: sessionId
    }
    if (profile?.sessionId !== sessionId || !profile.versions?.methodology) return incompatible

    const identity = {
      sessionId,
      frameworkVersion: profile.versions.framework,
      questionSetVersion: profile.versions.questions,
      methodologyVersion: profile.versions.methodology
    }
    let payload
    try {
      payload = await provider.retrieve(workspaceId, identity, signal)
    } catch {
      return canContinue() ? failed('guidance-read-failure') : unauthorized
    }
    if (!canContinue()) return unauthorized
    const deletedDuringRead = await verifyDeletion(sessionId)
    if (!canContinue()) return unauthorized
    if (deletedDuringRead) return deletedDuringRead
    try {
      return createCareerGuidanceViewModel(validateCareerGuidance(payload, identity))
    } catch {
      return failed('invalid-guidance')
    }
  }

  return { isAuthorized: source.isAuthorized, retrieve }
}

export const careerGuidanceService = createCareerGuidanceService()
