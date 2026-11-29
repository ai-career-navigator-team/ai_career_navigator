import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useUser } from '../../../../context/UserContext'
import { assessmentResultsService } from '../../../../services/assessment/assessmentResultsService'
import AssessmentResultsDashboard from './AssessmentResultsDashboard'
import AssessmentResultsRetake from './AssessmentResultsRetake'
import AssessmentResultsStatus from './AssessmentResultsStatus'

export default function AssessmentResults() {
  const { cvWorkspace: workspaceId } = useUser()
  const { sessionId } = useParams()
  return <ResultsRequest key={JSON.stringify([workspaceId, sessionId])} workspaceId={workspaceId} sessionId={sessionId} />
}

export function ResultsRequest({ workspaceId, sessionId, service = assessmentResultsService, retakeRepository, careerIntegration }) {
  const [attempt, setAttempt] = useState(0)
  const [response, setResponse] = useState(null)
  const request = useRef(null)
  const heading = useRef(null)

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
      result => { if (active) setResponse(result) },
      () => { if (active) setResponse({ status: 'failed', retryable: Boolean(workspaceId) }) }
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
      headingRef={heading}
      viewModel={response?.viewModel}
      canExport={response?.canExport}
      retakeAction={retakeAction}
      onRetry={response?.retryable ? retry : undefined}
    />
  )
}
