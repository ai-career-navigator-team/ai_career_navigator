import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, ClipboardList, History, Home } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import AssessmentResultsRetake from '../assessment/results/AssessmentResultsRetake'

import CareerProfileHistory from './CareerProfileHistory'
import CareerProfileSections from './CareerProfileSections'

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' })

function ProfileBreadcrumb({ historyOpen, otherView }) {
  return (
    <nav className="career-test-breadcrumb career-profile-breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li><Link to="/dashboard"><Home size={16} aria-hidden="true" /> <span>Home</span></Link></li>
        <li><ChevronRight size={14} aria-hidden="true" /><Link to="/career-test">AI Career Test</Link></li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          {historyOpen ? <Link to={otherView}>My Career Profile</Link> : <span aria-current="page">My Career Profile</span>}
        </li>
        {historyOpen && <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">History &amp; Evolution</span></li>}
      </ol>
    </nav>
  )
}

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
  return <CareerProfileRequest workspaceId={cvWorkspace} />
}

export function CareerProfileRequest(props) {
  const [query] = useSearchParams()
  const sessionId = query.get('assessment') ?? undefined
  const historyOpen = query.get('view') === 'history'
  const target = new URLSearchParams(query)
  if (historyOpen) target.delete('view')
  else target.set('view', 'history')

  const otherView = `?${target.toString()}`

  return (
    <>
      <ProfileBreadcrumb historyOpen={historyOpen} otherView={otherView} />
      <ProfileRequest key={JSON.stringify([props.workspaceId, sessionId])} {...props}
        sessionId={sessionId} historyOpen={historyOpen} otherView={otherView} />
    </>
  )
}

function ProfileRequest({ workspaceId, service = careerProfileService, retakeRepository, children, sessionId, historyOpen, otherView }) {
  const [attempt, setAttempt] = useState(0)
  const [received, setReceived] = useState(null)
  const request = useRef(null)
  const response = service.isAuthorized(workspaceId) ? received?.response : unauthorized
  const status = response?.status ?? 'loading'
  const heading = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    request.current ??= { controller, promise: service.current(workspaceId, controller.signal, sessionId) }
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
  }, [attempt, service, sessionId, workspaceId])

  useEffect(() => {
    heading.current?.focus()
  }, [historyOpen])

  useEffect(() => {
    if (!historyOpen && response) heading.current?.focus()
  }, [historyOpen, response])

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
  const canViewResults = selected && !['missing-record', 'incompatible-record'].includes(response.reason)
  return (
    <section className="career-profile-panel" aria-labelledby="career-profile-title">
      <header className="career-profile-heading">
        <h1 id="career-profile-title" ref={heading} tabIndex={-1}>{historyOpen ? 'History & Evolution' : 'My Career Profile'}</h1>
        <p>{historyOpen
          ? 'Review your assessments and see how your career profile develops over time.'
          : 'Understand who you are and discover how your career profile evolves.'}</p>
      </header>
      <div className="career-profile-information">
        {canViewResults && <p>{sessionId === undefined ? 'Last assessment: ' : 'Selected assessment: '}
          <time dateTime={selected.completedAt}>{dateFormat.format(new Date(selected.completedAt))}</time> (UTC)
        </p>}
        <Link to={otherView} className="career-profile-history-link">
          {historyOpen
            ? <><ArrowLeft size={17} aria-hidden="true" /> My Profile</>
            : <><History size={17} aria-hidden="true" /> History &amp; Evolution</>}
        </Link>
      </div>
      {status !== 'ready' && <p role={status === 'loading' ? 'status' : undefined} className="career-profile-status">
        {failures[response?.reason] ?? messages[status]}
      </p>}
      {canRetry && <button type="button" className="career-test-completion-button career-profile-secondary" onClick={retry}>
        {status === 'failed' ? 'Try Again' : 'Check Status'}
      </button>}
      {historyOpen ? (
        <CareerProfileHistory />
      ) : (
        <>
          {profile?.partial && <p className="career-profile-status">Some profile sections are unavailable.</p>}
          <CareerProfileSections key={selected?.sessionId} sections={profile?.sections} riasec={profile?.riasec} />
          <footer className="career-profile-actions">
            {status === 'empty' && !children && <Link className="career-test-completion-button" to="/career-test/assessment">Start Assessment</Link>}
            {canViewResults && (children ? (
              <button type="button" className="career-test-completion-button career-profile-secondary" disabled>
                <ClipboardList size={16} aria-hidden="true" /> View Results
              </button>
            ) : (
              <Link className="career-test-completion-button career-profile-secondary" to={assessmentResultsPath(selected.sessionId)}>
                <ClipboardList size={16} aria-hidden="true" /> View Results
              </Link>
            ))}
            {selected && canRetake && (
              <AssessmentResultsRetake workspaceId={workspaceId} sessionId={selected.sessionId}
                canRetake={retake.canStart} repository={retakeRepository} demonstration={retake.demonstration} />
            )}
          </footer>
          {children?.(response, received?.signal)}
        </>
      )}
    </section>
  )
}
