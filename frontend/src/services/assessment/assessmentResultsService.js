import { isCVWorkspaceActive } from '../cvWorkspace'
import { assessmentRepository } from './assessmentRepository'
import { resultsSchemaVersion, validateAssessmentResults, validateResultsStatus } from './assessmentResultsData'

const localAdapter = {
  async getStatus(sessionId, { frameworkVersion, questionSetVersion }) {
    return { sessionId, schemaVersion: resultsSchemaVersion, frameworkVersion, questionSetVersion, status: 'unavailable' }
  }
}

export function createAssessmentResultsService(adapter) {
  return {
    async retrieve(workspaceId, sessionId, signal) {
      signal?.throwIfAborted()
      const completed = await assessmentRepository.getCompleted(workspaceId, sessionId)
      signal?.throwIfAborted()
      if (!completed) return { status: 'unavailable' }

      const { session } = completed
      const versions = { frameworkVersion: session.frameworkVersion, questionSetVersion: session.questionSetVersion }
      const statusPayload = await adapter.getStatus(sessionId, versions, signal)
      signal?.throwIfAborted()
      requireActiveWorkspace(workspaceId)
      const status = validateResultsStatus(statusPayload, session)
      if (status.status !== 'ready') return { status: status.status, retryable: status.retryable === true }

      const resultsPayload = await adapter.getResults(sessionId, versions, signal)
      signal?.throwIfAborted()
      requireActiveWorkspace(workspaceId)
      const results = validateAssessmentResults(resultsPayload, session)
      if (results.resultId !== status.resultId || results.methodologyVersion !== status.methodologyVersion) {
        throw new Error('Assessment analysis identity changed during retrieval.')
      }
      return { status: 'ready', results }
    }
  }
}

function requireActiveWorkspace(workspaceId) {
  if (!isCVWorkspaceActive(workspaceId)) throw new Error('Assessment workspace is unavailable.')
}

export const assessmentResultsService = createAssessmentResultsService(localAdapter)
