import { isCVWorkspaceActive } from '../cvWorkspace'
import { assessmentRepository, IncompatibleAssessmentCompletionError } from './assessmentRepository'
import { resultsSchemaVersion, validateResultsStatus } from './assessmentResultsData'
import { createAssessmentResultsViewModel } from './assessmentResultsViewModel'

const localAdapter = {
  async getStatus(sessionId, { frameworkVersion, questionSetVersion }) {
    return { sessionId, schemaVersion: resultsSchemaVersion, frameworkVersion, questionSetVersion, status: 'unavailable' }
  }
}

function failed(reason, retryable = true) {
  return { status: 'failed', reason, retryable }
}

export function createAssessmentResultsService(adapter, {
  readCompleted = assessmentRepository.getCompleted,
  isWorkspaceActive = isCVWorkspaceActive,
  demonstration = false
} = {}) {
  function canContinue(workspaceId, signal) {
    signal?.throwIfAborted()
    return isWorkspaceActive(workspaceId)
  }

  return {
    async retrieve(workspaceId, sessionId, signal) {
      if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable', Boolean(workspaceId))
      let completed
      try {
        completed = await readCompleted(workspaceId, sessionId)
      } catch (error) {
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        return failed(error instanceof IncompatibleAssessmentCompletionError ? 'incompatible-record' : 'storage-failure')
      }

      if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
      if (!completed) return { status: 'unavailable', reason: 'missing-record' }
      const { session } = completed
      if (session.id !== sessionId) return failed('incompatible-record')
      const versions = { frameworkVersion: session.frameworkVersion, questionSetVersion: session.questionSetVersion }

      let reading = true
      try {
        const statusPayload = await adapter.getStatus(sessionId, versions, signal)
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        reading = false
        const status = validateResultsStatus(statusPayload, session)
        if (status.status !== 'ready') {
          return {
            status: status.status,
            retryable: status.retryable === true,
            viewModel: createAssessmentResultsViewModel(completed, status.status, undefined, { demonstration })
          }
        }

        reading = true
        const results = await adapter.getResults(sessionId, versions, signal)
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        reading = false
        if (!results || results.resultId !== status.resultId || results.methodologyVersion !== status.methodologyVersion) {
          return failed('invalid-analysis')
        }
        return { status: 'ready', viewModel: createAssessmentResultsViewModel(completed, 'ready', results, { demonstration }) }
      } catch {
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        return failed(reading ? 'analysis-read-failure' : 'invalid-analysis')
      }
    }
  }
}

export const assessmentResultsService = createAssessmentResultsService(localAdapter)
