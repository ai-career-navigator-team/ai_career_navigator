import { isCVWorkspaceActive } from '../cvWorkspace'
import { isAssessmentTimestamp } from './assessmentData'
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
  demonstration = false,
  isDeleted
} = {}) {
  function canContinue(workspaceId, signal) {
    signal?.throwIfAborted()
    return isWorkspaceActive(workspaceId)
  }

  return {
    isAuthorized: isWorkspaceActive,
    isDeleted,
    async retrieve(workspaceId, sessionId, signal, project = createAssessmentResultsViewModel) {
      if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable', Boolean(workspaceId))
      if (typeof sessionId !== 'string' || !sessionId.trim()) return { status: 'unavailable', reason: 'missing-record' }
      let completed
      try {
        completed = await readCompleted(workspaceId, sessionId, signal)
      } catch (error) {
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        return failed(error instanceof IncompatibleAssessmentCompletionError ? 'incompatible-record' : 'storage-failure')
      }

      if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
      if (!completed) return { status: 'unavailable', reason: 'missing-record' }
      const { session } = completed
      if (session.id !== sessionId) return failed('incompatible-record')
      const versions = { frameworkVersion: session.frameworkVersion, questionSetVersion: session.questionSetVersion }

      const canUseCompletedAssessment = () => !signal?.aborted &&
        isAssessmentTimestamp(completed.completedAt) && isWorkspaceActive(workspaceId)
      const retake = { canStart: canUseCompletedAssessment, demonstration }
      const invalidAnalysis = () => ({ ...failed('invalid-analysis'), retake })

      function withViewModel(status, analysis) {
        const viewModel = project(completed, status, analysis, { demonstration })
        return {
          status,
          viewModel,
          canExport: () => viewModel.actions.download && canUseCompletedAssessment(),
          retake: viewModel.actions.retake ? retake : undefined
        }
      }

      let reading = true
      try {
        const statusPayload = await adapter.getStatus(sessionId, versions, signal)
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        if (isDeleted && await isDeleted(workspaceId, sessionId, signal)) return { status: 'unavailable', reason: 'missing-record' }
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        reading = false
        const status = validateResultsStatus(statusPayload, session)
        if (status.status !== 'ready') {
          return {
            ...withViewModel(status.status),
            retryable: status.retryable === true
          }
        }

        reading = true
        const results = await adapter.getResults(sessionId, versions, signal)
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        if (isDeleted && await isDeleted(workspaceId, sessionId, signal)) return { status: 'unavailable', reason: 'missing-record' }
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        reading = false
        if (!results || results.resultId !== status.resultId || results.methodologyVersion !== status.methodologyVersion) {
          return invalidAnalysis()
        }
        return withViewModel('ready', results)
      } catch {
        if (!canContinue(workspaceId, signal)) return failed('workspace-unavailable')
        return reading ? { ...failed('analysis-read-failure'), retake } : invalidAnalysis()
      }
    }
  }
}

export const assessmentResultsService = createAssessmentResultsService(localAdapter, { isDeleted: assessmentRepository.wasCompletedDeleted })
