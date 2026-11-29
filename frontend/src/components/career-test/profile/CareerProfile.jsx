import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import AssessmentResultsRetake from '../assessment/results/AssessmentResultsRetake'

const messages = {
  loading: 'Loading career profile…',
  empty: 'No Assessments Yet',
  incompatible: 'Your completed assessments are incompatible with this version.',
  pending: 'Your assessment analysis is pending.',
  processing: 'Your assessment analysis is in progress.',
  unavailable: 'Your assessment analysis is unavailable.',
  failed: 'Unable to load your career profile.'
}
const failures = {
  'workspace-unavailable': 'This career profile is unavailable in the current workspace.',
  'storage-failure': 'Your completed assessments could not be read.',
  'incompatible-record': 'This completed assessment is incompatible with this version.',
  'missing-record': 'This completed assessment is unavailable.',
  'invalid-analysis': 'Your assessment analysis could not be verified.'
}
const unauthorized = { status: 'failed', reason: 'workspace-unavailable' }

export default function CareerProfile() {
  const { cvWorkspace } = useUser()
  return <CareerProfileRequest key={cvWorkspace} workspaceId={cvWorkspace} />
}

export function CareerProfileRequest({ workspaceId, service = careerProfileService, retakeRepository, children }) {
  const [attempt, setAttempt] = useState(0)
  const [received, setReceived] = useState(null)
  const request = useRef(null)
  const response = service.isAuthorized(workspaceId) ? received?.response : unauthorized
  const status = response?.status ?? 'loading'
  const heading = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    request.current ??= { controller, promise: service.current(workspaceId, controller.signal) }
    const current = request.current
    current.active = true
    let active = true
    current.promise.then(
      data => {
        if (active && !current.controller.signal.aborted) setReceived({ response: data, signal: current.controller.signal })
      },
      () => {
        if (active && !current.controller.signal.aborted) setReceived({ response: { status: 'failed', retryable: true } })
      }
    )
    return () => {
      active = false
      current.active = false
      queueMicrotask(() => { if (!current.active) current.controller.abort() })
    }
  }, [attempt, service, workspaceId])

  useEffect(() => { if (response) heading.current?.focus() }, [response])

  function retry() {
    if (!request.current || !response || !service.isAuthorized(workspaceId)) return
    request.current.controller.abort()
    request.current = null
    setReceived(null)
    setAttempt(value => value + 1)
  }

  const { profile, retake, selected } = response ?? {}
  const canRetry = response?.retryable || ['pending', 'processing', 'unavailable'].includes(status)
  const canRetake = retake?.canStart() && (!retake.demonstration || retakeRepository)
  return (
    <section className="career-test-area" aria-labelledby="career-profile-title">
      <h1 id="career-profile-title" ref={heading} tabIndex={-1}>My Career Profile</h1>
      {status !== 'ready' && <p role={status === 'loading' ? 'status' : undefined}>{failures[response?.reason] ?? messages[status]}</p>}
      {status === 'ready' && <p>{profile.partial ? 'Some profile sections are unavailable.' : 'Your career profile is available.'}</p>}
      {selected && <p>Assessment completed <time dateTime={selected.completedAt}>{selected.completedAt.slice(0, 10)}</time> (UTC)</p>}
      {status === 'empty' && !children && <Link to="/career-test/assessment">Start Assessment</Link>}
      {selected && !children && !['missing-record', 'incompatible-record'].includes(response.reason) &&
        <Link to={assessmentResultsPath(selected.sessionId)}>View Results</Link>}
      {canRetry && <button type="button" className="career-test-completion-button" onClick={retry}>
        {status === 'failed' ? 'Try Again' : 'Check Status'}
      </button>}
      {selected && canRetake && (
        <AssessmentResultsRetake workspaceId={workspaceId} sessionId={selected.sessionId}
          canRetake={retake.canStart} repository={retakeRepository} demonstration={retake.demonstration} />
      )}
      {children?.(response, received?.signal)}
    </section>
  )
}
