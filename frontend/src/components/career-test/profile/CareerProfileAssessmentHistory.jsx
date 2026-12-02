import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ClipboardCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import AssessmentDeleteControl from '../assessment/AssessmentDeleteControl'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import { assessmentHistoryDate } from './assessmentHistoryDate'

const unavailable = { status: 'failed', reason: 'workspace-unavailable' }
const formatDate = date => assessmentHistoryDate.format(new Date(date))
const oldestFirst = (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) ||
  (a.sessionId < b.sessionId ? -1 : Number(a.sessionId !== b.sessionId))

export default function CareerProfileAssessmentHistory({
  workspaceId, service = careerProfileService, deletionRepository = assessmentRepository,
  historyView, demonstration = false
}) {
  const [listing, setListing] = useState(null)
  const [refresh, setRefresh] = useState(0)
  const [query, setQuery] = useSearchParams()
  const heading = useRef(null)
  const selectedId = query.get('assessment')
  const oldest = query.get('sort') === 'oldest'
  const response = service.isAuthorized(workspaceId) ? listing : unavailable

  useEffect(() => { heading.current?.focus() }, [])

  useEffect(() => {
    let controller
    let active = true
    let loaded = false
    async function load() {
      loaded = false
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      try {
        const next = await service.history(workspaceId, signal)
        if (!signal.aborted) {
          loaded = next.status !== 'failed'
          setListing(next)
        }
      } catch {
        if (!signal.aborted) setListing({ status: 'failed', reason: 'storage-failure' })
      }
    }
    queueMicrotask(() => { if (active && !controller) load() })
    const onFocus = () => { if (loaded) load() }
    const onPageShow = event => { if (event.persisted) load() }
    const unsubscribe = demonstration ? undefined : subscribeAssessmentDeletion(workspaceId, load)
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      active = false
      controller?.abort()
      unsubscribe?.()
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [workspaceId, service, refresh, demonstration])

  useEffect(() => {
    if (!selectedId || !response?.entries || response.entries.some(entry => entry.sessionId === selectedId)) return
    const controller = new AbortController()
    deletionRepository.wasCompletedDeleted(workspaceId, selectedId, controller.signal).then(deleted => {
      if (deleted && !controller.signal.aborted) {
        const target = new URLSearchParams(query)
        target.delete('assessment')
        setQuery(target, { replace: true })
      }
    }).catch(() => {})
    return () => controller.abort()
  }, [selectedId, response, deletionRepository, workspaceId, query, setQuery])

  const entries = response?.entries ?? []
  const latest = entries[0]
  const ordered = oldest ? [...entries].sort(oldestFirst) : entries

  function reload() {
    setRefresh(value => value + 1)
  }

  return (
    <section className="career-profile-panel" aria-labelledby="career-profile-title">
      <header className="career-profile-heading">
        <h1 id="career-profile-title" ref={heading} tabIndex={-1}>Assessment History</h1>
        <p>View and manage your previous career assessments.</p>
      </header>
      <Link to={historyView} className="career-profile-history-link"><ArrowLeft size={17} aria-hidden="true" /> History &amp; Evolution</Link>
      {!response && <p className="career-profile-status" role="status">Loading assessment history…</p>}
      {response?.status === 'failed' && (
        <div className="career-profile-status" role="alert">
          {response.reason === 'workspace-unavailable'
            ? 'This assessment history is unavailable in the current workspace.'
            : <><p>Your completed assessments could not be read.</p><button type="button" onClick={reload}>Try Again</button></>}
        </div>
      )}
      {response?.status === 'incompatible' && <p className="career-profile-status">Your completed assessments are incompatible with this version.</p>}
      {response?.status === 'empty' && (
        <section className="career-profile-card career-profile-assessment-empty">
          <h2>No Assessments Yet</h2>
          <p>Complete a career assessment to start building your career profile history.</p>
          <Link className="career-test-completion-button" to="/career-test/assessment">Start Assessment</Link>
        </section>
      )}
      {latest && (
        <>
          <div className="career-profile-assessment-summaries">
            <div><h2>Total Assessments</h2><p>{entries.length}</p></div>
            <div><h2>Latest Assessment</h2><time dateTime={latest.completedAt}>{formatDate(latest.completedAt)} (UTC)</time></div>
          </div>
          {response.incompatibleCount > 0 && <p className="career-profile-status">Some completed assessments could not be verified.</p>}
          <div className="career-profile-assessment-list-heading">
            <h2>Previous Assessments</h2>
            <label>Sort by <select value={oldest ? 'oldest' : 'newest'} onChange={event => {
              const target = new URLSearchParams(query)
              if (event.target.value === 'oldest') target.set('sort', 'oldest')
              else target.delete('sort')
              setQuery(target, { replace: true })
            }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select></label>
          </div>
          <ul className="career-profile-assessment-list">
            {ordered.map(entry => {
              const date = formatDate(entry.completedAt)
              const compare = new URLSearchParams(historyView.slice(1))
              compare.set('compare', entry.sessionId)
              return (
                <li className="career-profile-card career-profile-assessment-row" key={entry.sessionId}>
                  <ClipboardCheck size={22} aria-hidden="true" />
                  <div className="career-profile-assessment-details">
                    <h3>Career Assessment</h3>
                    <time dateTime={entry.completedAt}>{date} (UTC)</time>
                    <span className="career-profile-assessment-completed">Completed</span>
                    {latest.sessionId === entry.sessionId && <span className="career-profile-assessment-latest">Latest</span>}
                  </div>
                  <div className="career-profile-assessment-actions">
                    {demonstration ? <button type="button" className="career-profile-assessment-demo" disabled
                      aria-label="View Results unavailable in preview" title="View Results unavailable in preview">View Results</button> :
                      <Link to={assessmentResultsPath(entry.sessionId)}>View Results</Link>}
                    <Link to={`?${compare}`}>Compare</Link>
                    <AssessmentDeleteControl workspaceId={workspaceId} sessionId={entry.sessionId} completion={entry}
                      completionDate={date} repository={deletionRepository} isAuthorized={service.isAuthorized}
                      onRefresh={reload} onDeleted={() => {
                        setListing(previous => {
                          if (!previous?.entries) return previous
                          const remaining = previous.entries.filter(item => item.sessionId !== entry.sessionId)
                          return { ...previous, entries: remaining,
                            status: remaining.length ? 'ready' : previous.incompatibleCount ? 'incompatible' : 'empty' }
                        })
                        heading.current?.focus()
                        if (selectedId === entry.sessionId) {
                          const target = new URLSearchParams(query)
                          target.delete('assessment')
                          setQuery(target, { replace: true })
                        }
                        reload()
                      }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </section>
  )
}
