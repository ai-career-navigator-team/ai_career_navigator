import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useUser } from '../../../../context/UserContext'
import { subscribeAssessmentDeletion } from '../../../../services/assessment/assessmentDeletionEvents'
import { assessmentResultsService } from '../../../../services/assessment/assessmentResultsService'
import { assessmentResultsSessionId } from '../assessmentResultsRoute'
import { profileResultsReturn } from '../../profile/profileResultsNavigation'
import AssessmentResultsDashboard from './AssessmentResultsDashboard'
import AssessmentRetake from '../AssessmentRetake'
import AssessmentResultsStatus from './AssessmentResultsStatus'

const unauthorizedResponse = { status: 'failed', reason: 'workspace-unavailable' }

export default function AssessmentResults() {
  const { cvWorkspace: workspaceId } = useUser()
  return <RoutedResults workspaceId={workspaceId} />
}

export function RoutedResults({ workspaceId, previewProfilePath, ...props }) {
  const location = useLocation()
  const sessionId = assessmentResultsSessionId(location.pathname)
  const profileReturn = profileResultsReturn(location.state?.profileResults, sessionId, previewProfilePath)
  return <ResultsRequest key={JSON.stringify([workspaceId, sessionId])} {...props}
    workspaceId={workspaceId} sessionId={sessionId} profileReturn={profileReturn} />
}

export function ResultsRequest({
  workspaceId, sessionId, service = assessmentResultsService, retakeRepository, retakeGenerate, careerIntegration, profileReturn
}) {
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

  useEffect(() => {
    if (!authorized || !service.isDeleted) return
    const controller = new AbortController()
    async function check() {
      try {
        if (!await service.isDeleted(workspaceId, sessionId, controller.signal) || controller.signal.aborted) return
        request.current?.controller.abort()
        setResponse({ status: 'unavailable', reason: 'missing-record' })
      } catch {
        // An advisory notification does not prove deletion. Actions verify storage separately.
      }
    }
    const unsubscribe = subscribeAssessmentDeletion(workspaceId, id => { if (id === sessionId) check() })
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    check()
    return () => {
      controller.abort()
      unsubscribe()
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
    }
  }, [authorized, service, workspaceId, sessionId])

  const verifyExport = useCallback(async () => {
    if (!response?.canExport?.()) return false
    if (!service.isDeleted) return true
    if (await service.isDeleted(workspaceId, sessionId)) {
      request.current?.controller.abort()
      setResponse({ status: 'unavailable', reason: 'missing-record' })
      return false
    }
    return response.canExport()
  }, [response, service, workspaceId, sessionId])

  function retry() {
    if (!request.current || !response || !authorized) return
    request.current.controller.abort()
    request.current = null
    setResponse(null)
    setAttempt(previous => previous + 1)
  }

  const retake = response?.retake
  const retakeAction = retake?.canStart() && (!retake.demonstration || retakeRepository) && (
    <AssessmentRetake
      workspaceId={workspaceId}
      sessionId={sessionId}
      isAuthorized={service.isAuthorized}
      repository={retakeRepository}
      generateSession={retakeGenerate}
      demonstration={retake.demonstration}
    />
  )

  if (response?.status === 'ready') {
    return (
      <AssessmentResultsDashboard
        viewModel={response.viewModel}
        headingRef={heading}
        canExport={response.canExport}
        verifyExport={service.isDeleted ? verifyExport : undefined}
        retakeAction={retakeAction}
        careerIntegration={careerIntegration}
        canExplore={response.canExport}
        profileReturn={profileReturn}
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
      verifyExport={service.isDeleted ? verifyExport : undefined}
      retakeAction={retakeAction}
      profileReturn={profileReturn}
      onRetry={authorized && (response?.retryable ||
        (response?.viewModel && ['pending', 'processing', 'unavailable'].includes(response.status))) ? retry : undefined}
    />
  )
}
