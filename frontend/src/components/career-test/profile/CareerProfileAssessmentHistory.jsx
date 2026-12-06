import { useEffect, useRef } from 'react'
import { ArrowLeft, ClipboardCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { careerProfileService } from '../../../services/careerProfile/careerProfileService'
import AssessmentDeleteControl from '../assessment/AssessmentDeleteControl'
import AssessmentRetake from '../assessment/AssessmentRetake'
import { assessmentHistoryDate } from './assessmentHistoryDate'
import CareerProfileResultsLink from './CareerProfileResultsLink'

import { useVerifiedAssessmentHistory } from './useVerifiedAssessmentHistory'
const formatDate = date => assessmentHistoryDate.format(new Date(date))
const oldestFirst = (a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) ||
  (a.sessionId < b.sessionId ? -1 : Number(a.sessionId !== b.sessionId))

export default function CareerProfileAssessmentHistory({
  workspaceId, service = careerProfileService, deletionRepository = assessmentRepository,
  historyView, demonstration = false, retakeRepository, retakeGenerate
}) {
  const { response, setListing, reload } = useVerifiedAssessmentHistory(workspaceId, service, demonstration)
  const [query, setQuery] = useSearchParams()
  const heading = useRef(null)
  const selectedId = query.get('assessment')
  const oldest = query.get('sort') === 'oldest'

  useEffect(() => { heading.current?.focus() }, [])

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
              setQuery(target, { replace: true, preventScrollReset: true, flushSync: true })
            }}>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select></label>
          </div>
          <ul className="career-profile-assessment-list">
            {ordered.map(entry => {
              const date = formatDate(entry.completedAt)
              const compare = new URLSearchParams(historyView.slice(1))
              compare.set('view', 'compare')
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
                    <CareerProfileResultsLink sessionId={entry.sessionId} />
                    <Link to={`?${compare}`}>Compare</Link>
                    {(!demonstration || retakeRepository) && (
                      <AssessmentRetake workspaceId={workspaceId} sessionId={entry.sessionId}
                        isAuthorized={service.isAuthorized} repository={retakeRepository}
                        generateSession={retakeGenerate} demonstration={demonstration} />
                    )}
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
