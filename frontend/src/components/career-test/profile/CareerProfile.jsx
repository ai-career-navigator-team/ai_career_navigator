import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, ClipboardList, History, Home } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import AssessmentResultsRetake from '../assessment/results/AssessmentResultsRetake'

import CareerProfileAssessmentHistory from './CareerProfileAssessmentHistory'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileCompare from './CareerProfileCompare'
import CareerProfileEvolution from './CareerProfileEvolution'
import CareerProfileHistory from './CareerProfileHistory'
import CareerProfileSections from './CareerProfileSections'

function ProfileBreadcrumb({ historyOpen, assessmentsOpen, compareOpen, evolutionOpen, profileView, historyView }) {
  return (
    <nav className="career-test-breadcrumb career-profile-breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li><Link to="/dashboard"><Home size={16} aria-hidden="true" /> <span>Home</span></Link></li>
        <li><ChevronRight size={14} aria-hidden="true" /><Link to="/career-test">AI Career Test</Link></li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          {historyOpen || assessmentsOpen || compareOpen || evolutionOpen ? <Link to={profileView}>My Career Profile</Link> : <span aria-current="page">My Career Profile</span>}
        </li>
        {(assessmentsOpen || compareOpen || evolutionOpen) && <li><ChevronRight size={14} aria-hidden="true" /><Link to={historyView}>History &amp; Evolution</Link></li>}
        {assessmentsOpen && <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Assessment History</span></li>}
        {compareOpen && <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Compare Results</span></li>}
        {evolutionOpen && <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Profile Evolution</span></li>}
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
  const view = query.get('view')
  const evolutionOpen = view === 'evolution'
  const compareId = query.get('compare')
  const compareOpen = view === 'compare' || (view === 'history' && Boolean(compareId))
  const historyOpen = view === 'history' && !compareOpen
  const assessmentsOpen = view === 'assessments'
  const target = new URLSearchParams(query)
  target.delete('compare')
  target.delete('sort')
  target.delete('view')
  const profileView = `?${target}`
  target.set('view', 'history')
  const historyView = `?${target}`
  target.set('view', 'assessments')
  const assessmentsView = `?${target}`
  target.set('view', 'compare')
  const compareView = `?${target}`
  target.set('view', 'evolution')
  const evolutionView = `?${target}`

  return (
    <>
      <ProfileBreadcrumb historyOpen={historyOpen} assessmentsOpen={assessmentsOpen} compareOpen={compareOpen} evolutionOpen={evolutionOpen}
        profileView={profileView} historyView={historyView} />
      {assessmentsOpen ? (
        <CareerProfileAssessmentHistory key={props.workspaceId} {...props} historyView={historyView} />
      ) : evolutionOpen ? (
        <CareerProfileEvolution key={props.workspaceId} {...props} historyView={historyView} compareView={compareView} />
      ) : compareOpen ? (
        <CareerProfileCompare key={JSON.stringify([props.workspaceId, compareId])} {...props}
          historyView={historyView} assessmentsView={assessmentsView} initialId={compareId} />
      ) : (
        <ProfileRequest key={JSON.stringify([props.workspaceId, sessionId])} {...props} sessionId={sessionId}
          historyOpen={historyOpen} otherView={historyOpen ? profileView : historyView}
          assessmentsView={assessmentsView} compareView={compareView} evolutionView={evolutionView} />
      )}
    </>
  )
}

function ProfileRequest({ workspaceId, service = careerProfileService, retakeRepository, children, sessionId, historyOpen, otherView,
  assessmentsView, compareView, evolutionView, deletionRepository = assessmentRepository, demonstration = false
}) {
  const [query, setQuery] = useSearchParams()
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

  useEffect(() => {
    if (!service.isAuthorized(workspaceId)) return
    const controller = new AbortController()
    async function checkDeleted(id) {
      if (!id) return
      const { signal } = controller
      try {
        if (!await deletionRepository.wasCompletedDeleted(workspaceId, id, signal) || signal.aborted) return
      } catch { return }
      if (id === sessionId) {
        const target = new URLSearchParams(query)
        target.delete('assessment')
        setQuery(target, { replace: true })
      }
      if (id !== sessionId) {
        request.current?.controller.abort()
        request.current = null
        setReceived(null)
        setAttempt(value => value + 1)
      }
    }
    const checkVisible = () => checkDeleted(sessionId ?? response?.selected?.sessionId)
    checkVisible()
    const unsubscribe = demonstration ? undefined : subscribeAssessmentDeletion(workspaceId, id => {
      if (id === sessionId || id === response?.selected?.sessionId || !response) checkDeleted(id)
    })
    window.addEventListener('focus', checkVisible)
    window.addEventListener('pageshow', checkVisible)
    return () => {
      controller.abort()
      unsubscribe?.()
      window.removeEventListener('focus', checkVisible)
      window.removeEventListener('pageshow', checkVisible)
    }
  }, [workspaceId, service, demonstration, deletionRepository, sessionId, response, query, setQuery])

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
          <time dateTime={selected.completedAt}>{assessmentHistoryDate.format(new Date(selected.completedAt))}</time> (UTC)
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
        <CareerProfileHistory assessmentsView={assessmentsView} compareView={compareView} evolutionView={evolutionView} />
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
