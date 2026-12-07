import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronRight, ClipboardList, History, Home } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import AssessmentRetake from '../assessment/AssessmentRetake'

import CareerProfileAssessmentHistory from './CareerProfileAssessmentHistory'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileCompare from './CareerProfileCompare'
import CareerProfileEvolution from './CareerProfileEvolution'
import CareerProfileHistory from './CareerProfileHistory'
import CareerProfileResultsLink from './CareerProfileResultsLink'
import CareerProfileSections from './CareerProfileSections'
import CareerProfileStatus from './CareerProfileStatus'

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

const unauthorized = { status: 'failed', reason: 'workspace-unavailable' }
const missingAssessment = { status: 'unavailable', reason: 'missing-record' }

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

function ProfileRequest({ workspaceId, service = careerProfileService, retakeRepository, retakeGenerate, sessionId, historyOpen, otherView,
  assessmentsView, compareView, evolutionView, deletionRepository = assessmentRepository, demonstration = false
}) {
  const [query, setQuery] = useSearchParams()
  const [load, setLoad] = useState({ id: sessionId })
  const [received, setReceived] = useState(null)
  const request = useRef(null)
  const authorized = service.isAuthorized(workspaceId)
  const response = authorized ? (received?.load === load ? received.response : undefined) : unauthorized
  const activeWorkspace = authorized && response?.reason !== 'workspace-unavailable'
  const status = response?.status ?? 'loading'
  const heading = useRef(null)

  useEffect(() => {
    if (!authorized) return
    const controller = new AbortController()
    const { signal } = controller
    const current = { controller, completedId: undefined }
    request.current = current
    queueMicrotask(async () => {
      if (signal.aborted) return
      let data
      try {
        data = await service.current(workspaceId, signal, load.id)
      } catch {
        data = { status: 'failed', retryable: true }
      }
      if (!signal.aborted && request.current === current) {
        const response = service.isAuthorized(workspaceId) ? data : unauthorized
        current.completedId = response.completion?.canViewResults() ? response.selected?.sessionId : undefined
        setReceived({ load, response })
      }
    })
    return () => {
      controller.abort()
      if (request.current === current) request.current = null
    }
  }, [authorized, load, service, workspaceId])

  useEffect(() => {
    heading.current?.focus()
  }, [historyOpen])

  useEffect(() => {
    if (response && document.activeElement === document.body) heading.current?.focus()
  }, [response])

  function retry() {
    if (!response || !request.current || !service.isAuthorized(workspaceId)) return
    request.current.controller.abort()
    request.current = null
    heading.current?.focus()
    setLoad({ id: response.selected?.sessionId ?? received?.retryId ?? load.id })
  }

  const visibleId = response?.completion?.canViewResults() ? response.selected?.sessionId : undefined
  const watchedId = visibleId ?? (status === 'loading' ? load.id : undefined)
  useEffect(() => {
    const current = request.current
    if (!watchedId || !activeWorkspace || !current) return
    const requestSignal = current.controller.signal
    let check
    async function checkDeleted() {
      const wasVisible = current.completedId === watchedId
      check?.abort()
      check = new AbortController()
      const { signal } = check
      let deleted
      try {
        deleted = await deletionRepository.wasCompletedDeleted(workspaceId, watchedId, signal)
      } catch {
        if (!signal.aborted && !requestSignal.aborted) {
          current.controller.abort()
          setReceived({ load, retryId: watchedId, response: service.isAuthorized(workspaceId)
            ? { status: 'failed', reason: 'storage-failure', retryable: true }
            : unauthorized })
        }
        return
      }
      if (signal.aborted || requestSignal.aborted) return
      if (!service.isAuthorized(workspaceId)) {
        current.controller.abort()
        setReceived({ load, response: unauthorized })
        return
      }
      if (!deleted) return
      current.controller.abort()
      if (!wasVisible) {
        setReceived({ load, response: missingAssessment })
      } else if (watchedId === sessionId) {
        const target = new URLSearchParams(query)
        target.delete('assessment')
        setQuery(target, { replace: true })
      } else {
        setLoad({ id: undefined })
      }
    }
    const unsubscribe = demonstration ? undefined : subscribeAssessmentDeletion(workspaceId, id => {
      if (id === watchedId) void checkDeleted()
    })
    window.addEventListener('focus', checkDeleted)
    window.addEventListener('pageshow', checkDeleted)
    return () => {
      check?.abort()
      unsubscribe?.()
      window.removeEventListener('focus', checkDeleted)
      window.removeEventListener('pageshow', checkDeleted)
    }
  }, [activeWorkspace, workspaceId, service, demonstration, deletionRepository, sessionId, watchedId, load, query, setQuery])

  const { profile, retake, selected } = response ?? {}
  const canRetry = response?.retryable || ['pending', 'processing', 'unavailable'].includes(status)
  const canRetake = activeWorkspace && retake?.canStart() &&
    (!retake.demonstration || retakeRepository)
  const canViewResults = activeWorkspace && Boolean(visibleId)
  const latestSelected = sessionId === undefined && response?.history?.entries?.[0]?.sessionId === visibleId
  return (
    <section className="career-profile-panel" aria-labelledby="career-profile-title">
      <header className="career-profile-heading">
        <h1 id="career-profile-title" ref={heading} tabIndex={-1}>{historyOpen ? 'History & Evolution' : 'My Career Profile'}</h1>
        <p>{historyOpen
          ? 'Review your assessments and see how your career profile develops over time.'
          : 'Understand who you are and discover how your career profile evolves.'}</p>
      </header>
      <div className="career-profile-information">
        {canViewResults && <p>{latestSelected ? 'Last assessment: ' : 'Selected assessment: '}
          <time dateTime={selected.completedAt}>{assessmentHistoryDate.format(new Date(selected.completedAt))}</time> (UTC)
        </p>}
        {activeWorkspace && <Link to={otherView} className="career-profile-history-link">
          {historyOpen
            ? <><ArrowLeft size={17} aria-hidden="true" /> My Profile</>
            : <><History size={17} aria-hidden="true" /> History &amp; Evolution</>}
        </Link>}
      </div>
      <CareerProfileStatus
        status={status}
        reason={response?.reason}
        partial={!historyOpen && profile?.partial}
        onRetry={activeWorkspace && canRetry ? retry : undefined}
      />
      {!activeWorkspace ? null : historyOpen ? (
        <CareerProfileHistory assessmentsView={assessmentsView} compareView={compareView} evolutionView={evolutionView} />
      ) : (
        <>
          <CareerProfileSections key={selected?.sessionId} sections={profile?.sections} riasec={profile?.riasec} />
          <footer className="career-profile-actions">
            {status === 'empty' && !demonstration && <Link className="career-test-completion-button" to="/career-test/assessment">Start Assessment</Link>}
            {canViewResults && (
              <CareerProfileResultsLink className="career-test-completion-button career-profile-secondary" sessionId={selected.sessionId}>
                <ClipboardList size={16} aria-hidden="true" /> View Results
              </CareerProfileResultsLink>
            )}
            {selected && canRetake && (
              <AssessmentRetake key={selected.sessionId} workspaceId={workspaceId} sessionId={selected.sessionId}
                isAuthorized={service.isAuthorized} repository={retakeRepository}
                generateSession={retakeGenerate} demonstration={retake.demonstration} />
            )}
          </footer>
        </>
      )}
    </section>
  )
}
