import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useUser } from '../../../../context/UserContext'
import { assessmentResultsService } from '../../../../services/assessment/assessmentResultsService'
import AssessmentResultsDashboard from './AssessmentResultsDashboard'
import AssessmentResultsRetake from './AssessmentResultsRetake'
import AssessmentResultsStatus from './AssessmentResultsStatus'

const unauthorizedResponse = { status: 'failed', reason: 'workspace-unavailable' }

export default function AssessmentResults() {
  const { cvWorkspace: workspaceId } = useUser()
  const { sessionId } = useParams()
  return <ResultsRequest key={JSON.stringify([workspaceId, sessionId])} workspaceId={workspaceId} sessionId={sessionId} />
}

export function ResultsRequest({ workspaceId, sessionId, service = assessmentResultsService, retakeRepository, careerIntegration }) {
  const [attempt, setAttempt] = useState(0)
  const [retrieved, setResponse] = useState(null)
  const request = useRef(null)
  const heading = useRef(null)
  const authorized = service.isAuthorized?.(workspaceId) !== false
  const response = authorized ? retrieved : unauthorizedResponse

  useEffect(() => {
    let active = true
    // Reuse the promise if React replays the effect for the same attempt.
    if (!request.current) {
      const controller = new AbortController()
      request.current = {
        controller,
        promise: service.retrieve(workspaceId, sessionId, controller.signal)
      }
    }
    const current = request.current
    current.active = true
    current.promise.then(
      result => { if (active && !current.controller.signal.aborted) setResponse(result) },
      () => { if (active && !current.controller.signal.aborted) setResponse({ status: 'failed', retryable: true }) }
    )
    return () => {
      active = false
      current.active = false
      // Give a replayed effect a chance to reuse the in-flight request.
      queueMicrotask(() => {
        if (!current.active) current.controller.abort()
      })
    }
  }, [workspaceId, sessionId, attempt, service])

  useEffect(() => {
    if (response) heading.current?.focus()
  }, [response])

  function retry() {
    if (!request.current || !response || !authorized) return
    request.current.controller.abort()
    request.current = null
    setResponse(null)
    setAttempt(previous => previous + 1)
  }

  const retakeAction = response?.viewModel?.actions.retake && response.canExport &&
    (!response.viewModel.demonstration || retakeRepository) && (
    <AssessmentResultsRetake
      workspaceId={workspaceId}
      sessionId={sessionId}
      canRetake={response.canExport}
      repository={retakeRepository}
      demonstration={response.viewModel.demonstration}
    />
  )

  if (response?.status === 'ready') {
    return (
      <AssessmentResultsDashboard
        viewModel={response.viewModel}
        headingRef={heading}
        canExport={response.canExport}
        retakeAction={retakeAction}
        careerIntegration={careerIntegration}
        canExplore={response.canExport}
      />
    )
  }

  return (
    <AssessmentResultsStatus
      status={response?.status ?? 'loading'}
      reason={response?.reason}
      headingRef={heading}
      viewModel={response?.viewModel}
      canExport={response?.canExport}
      retakeAction={retakeAction}
      onRetry={authorized && (response?.retryable ||
        (response?.viewModel && ['pending', 'processing', 'unavailable'].includes(response.status))) ? retry : undefined}
    />
  )
}
