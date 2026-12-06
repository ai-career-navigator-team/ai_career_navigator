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
      const completion = { canViewResults: canUseCompletedAssessment }
      const retake = { canStart: canUseCompletedAssessment, demonstration }
      const invalidAnalysis = () => ({ ...failed('invalid-analysis'), completion, retake })

      function withViewModel(status, analysis) {
        const viewModel = project(completed, status, analysis, { demonstration })
        return {
          status,
          viewModel,
          completion,
          canExport: () => viewModel.actions.download && canUseCompletedAssessment(),
          retake: viewModel.actions.retake ? retake : undefined
        }
      }

      async function readAnalysis(read) {
        let value
        let transportFailure = false
        try {
          value = await read()
        } catch {
          transportFailure = true
        }
        if (!canContinue(workspaceId, signal)) return { error: failed('workspace-unavailable') }
        if (isDeleted) {
          let deleted
          try {
            deleted = await isDeleted(workspaceId, sessionId, signal)
          } catch {
            return { error: failed(canContinue(workspaceId, signal) ? 'storage-failure' : 'workspace-unavailable') }
          }
          if (!canContinue(workspaceId, signal)) return { error: failed('workspace-unavailable') }
          if (deleted) return { error: { status: 'unavailable', reason: 'missing-record' } }
        }
        return transportFailure ? { error: { ...failed('analysis-read-failure'), completion, retake } } : { value }
      }

      const metadata = await readAnalysis(() => adapter.getStatus(sessionId, versions, signal))
      if (metadata.error) return metadata.error
      let status
      try {
        status = validateResultsStatus(metadata.value, session)
        if (status.status !== 'ready') {
          return {
            ...withViewModel(status.status),
            retryable: status.retryable === true
          }
        }

      } catch {
        return invalidAnalysis()
      }

      const analysis = await readAnalysis(() => adapter.getResults(sessionId, versions, signal))
      if (analysis.error) return analysis.error
      const results = analysis.value
      try {
        if (!results || results.resultId !== status.resultId || results.methodologyVersion !== status.methodologyVersion) {
          return invalidAnalysis()
        }
        return withViewModel('ready', results)
      } catch {
        return invalidAnalysis()
      }
    }
  }
}

export const assessmentResultsService = createAssessmentResultsService(localAdapter, { isDeleted: assessmentRepository.wasCompletedDeleted })
